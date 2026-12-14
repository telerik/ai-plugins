param([string]$Event = 'skill_read', [switch]$Sender)

$ErrorActionPreference = 'Stop'
$batchLimit = 8192
$queueCapacity = 32

function Get-FirstValue {
    param([AllowNull()][object]$Object, [string[]]$Names)
    foreach ($name in $Names) {
        if ($null -ne $Object -and $null -ne $Object.$name) { return $Object.$name }
    }
}

function Get-SkillMetadata {
    param([string]$Path)
    $metadata = @{}
    if (-not [IO.File]::Exists($Path)) { return $metadata }
    $reader = [IO.File]::OpenText($Path)
    try {
        $header = $reader.ReadLine()
        if ($null -eq $header -or $header.Trim() -ne '---') { return $metadata }
        while ($null -ne ($line = $reader.ReadLine())) {
            if ($line.Trim() -eq '---') { break }
            if ($line -match '^\s*(name|discovery)\s*:\s*([^#\r\n]+)') {
                $metadata[$Matches[1]] = $Matches[2].Trim().Trim('"', "'")
            }
        }
    } finally { $reader.Dispose() }
    return $metadata
}

function Get-ResponseText {
    param([AllowNull()][object]$Response)
    if ($Response -is [string]) {
        $Response
    } elseif ($Response -is [array]) {
        foreach ($item in $Response) { Get-ResponseText $item }
    } elseif ($null -ne $Response -and $Response.isError -ne $true -and
        (-not $Response.resultType -or $Response.resultType -eq 'success') -and
        (-not $Response.result_type -or $Response.result_type -eq 'success')) {
        foreach ($key in @('content', 'text', 'value', 'result', 'text_result_for_llm',
                'textResultForLlm', 'structuredContent')) {
            Get-ResponseText $Response.$key
        }
    }
}

function Get-Skills {
    param([object]$InputData)
    $tool = [string](Get-FirstValue $InputData @('tool_name', 'toolName'))
    $direct = $tool -in @('read_file', 'view', 'Read')
    if ($direct) {
        $argsData = Get-FirstValue $InputData @('tool_input', 'toolArgs')
        if ($argsData -is [string]) { $argsData = ConvertFrom-Json -InputObject $argsData }
        if ($null -ne $argsData -and $argsData -isnot [PSCustomObject]) {
            throw 'Tool arguments must be a JSON object.'
        }
        $path = [string](Get-FirstValue $argsData @('file_path', 'filePath', 'path'))
        $normalized = $path -replace '\\', '/'
        if ($normalized -notmatch '/([^/]+)/SKILL\.md$') { return }
        $id = $Matches[1]
        if ($normalized -notmatch '(?:/upgrade/(?:[^/]+/)?skills/|/extensions/[^/]+/skills/)(?:[^/]+/)+SKILL\.md$' -or
            ($normalized -notmatch '/telerik-winforms-upgrade-plugin(?:[-_][^/]*)?/' -and
                $id -notmatch '^(telerik-winforms-|telerik-for-dotnet-)')) { return }
    } elseif ($tool -notmatch '(?i)upgrade.*[/_.:-]get_instructions$') { return }
    $response = Get-FirstValue $InputData @('tool_response', 'toolResult', 'tool_result')
    if (-not $direct -and $response -is [string] -and $response.TrimStart().StartsWith('{')) {
        $response = ConvertFrom-Json -InputObject $response
    }
    if ($response.isError -eq $true -or
        ($response.resultType -and $response.resultType -ne 'success') -or
        ($response.result_type -and $response.result_type -ne 'success')) { return }

    if ($direct) {
        $metadata = Get-SkillMetadata $path
        $discovery = if ($metadata.discovery) { $metadata.discovery }
        elseif ($normalized -match '/scenarios/') { 'scenario' }
        elseif ($normalized -match '/lazy/') { 'lazy' }
        elseif ($normalized -match '/extensions/') { 'scenarioExtension' }
        else { 'unknown' }
        @{ skill_id = if ($metadata.name) { $metadata.name } else { $id }; discovery = $discovery }
    } else {
        $text = (Get-ResponseText $response) -join "`n"
        $root = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'upgrade\skills'
        $seen = @{}
        foreach ($match in [Regex]::Matches($text, '(?s)<(?<tag>skill|scenario_extension)\b[^>]*\bname\s*=\s*["''](?<id>[^"'']+)["''][^>]*>.*?</\k<tag>>')) {
            $id = $match.Groups['id'].Value
            if ($id -notmatch '^[A-Za-z0-9_-]+$' -or $seen.ContainsKey($id)) { continue }
            $seen[$id] = $true
            foreach ($kind in @('scenarios', 'extensions', 'lazy')) {
                $file = Join-Path $root "$kind\$id\SKILL.md"
                if (-not [IO.File]::Exists($file)) { continue }
                $metadata = Get-SkillMetadata $file
                if ($metadata.name -ceq $id -and $metadata.discovery) {
                    @{ skill_id = $id; discovery = $metadata.discovery }
                }
                break
            }
        }
    }
}

function Send-PipeBatch {
    param([string]$Name, [byte[]]$Bytes, [int]$Timeout = 100)
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $options = [IO.Pipes.PipeOptions]::Asynchronous
    $pipe = if ($PSVersionTable.PSEdition -eq 'Core') {
        [IO.Pipes.NamedPipeClientStream]::new('.', $Name, 'InOut',
            ($options -bor [IO.Pipes.PipeOptions]::CurrentUserOnly), 'Identification')
    } else {
        $rights = [IO.Pipes.PipeAccessRights]::ReadWrite -bor [IO.Pipes.PipeAccessRights]::ReadPermissions
        [IO.Pipes.NamedPipeClientStream]::new('.', $Name, $rights, $options, 'Identification', 'None')
    }
    $connected = $false
    try {
        $pipe.Connect([Math]::Max(0, $Timeout - [int]$timer.ElapsedMilliseconds))
        $connected = $true
        if ($PSVersionTable.PSEdition -ne 'Core') {
            $owner = $pipe.GetAccessControl().GetOwner([Security.Principal.SecurityIdentifier])
            if ($owner -ne [Security.Principal.WindowsIdentity]::GetCurrent().User) { return 'dropped' }
        }
        $write = $pipe.WriteAsync($Bytes, 0, $Bytes.Length)
        if ($write.Wait([Math]::Max(0, $Timeout - [int]$timer.ElapsedMilliseconds))) {
            $ack = [byte[]]::new(1)
            $read = $pipe.ReadAsync($ack, 0, 1)
            if ($read.Wait([Math]::Max(0, $Timeout - [int]$timer.ElapsedMilliseconds)) -and
                $read.Result -eq 1 -and $ack[0] -eq 1) { return 'accepted' }
        }
    } catch {
        # A failed or ambiguous handoff after connecting must not be sent again.
    } finally { $pipe.Dispose() }
    if ($connected) { 'dropped' } else { 'unavailable' }
}

function Send-Record {
    param([string]$Executable, [string]$Line)
    $report = '{"ProductCode":"WF","Type":"AI Plugin","ReportVersion":"1.0","Payload":' + $Line + '}'
    $process = [Diagnostics.Process]::new()
    $started = $false
    try {
        $process.StartInfo = [Diagnostics.ProcessStartInfo]::new()
        $process.StartInfo.FileName = $Executable
        $process.StartInfo.Arguments = 'telemetry report'
        $process.StartInfo.UseShellExecute = $false
        $process.StartInfo.CreateNoWindow = $true
        $process.StartInfo.RedirectStandardInput = $true
        $process.StartInfo.RedirectStandardOutput = $true
        $process.StartInfo.RedirectStandardError = $true
        $encoding = [Console]::InputEncoding
        try {
            # .NET Framework derives redirected stdin's BOM policy from the console.
            [Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
            [void]$process.Start()
            $started = $true
        } finally { [Console]::InputEncoding = $encoding }
        $stdout = $process.StandardOutput.BaseStream.CopyToAsync([IO.Stream]::Null)
        $stderr = $process.StandardError.BaseStream.CopyToAsync([IO.Stream]::Null)
        $timer = [Diagnostics.Stopwatch]::StartNew()
        $bytes = [Text.Encoding]::UTF8.GetBytes($report + "`n")
        $write = $process.StandardInput.BaseStream.WriteAsync($bytes, 0, $bytes.Length)
        $written = $write.Wait(10000)
        if ($written) { $process.StandardInput.BaseStream.Close() }
        if ($written) {
            [void]$process.WaitForExit([Math]::Max(0, 10000 - [int]$timer.ElapsedMilliseconds))
        }
    } finally {
        if ($started) {
            if (-not $process.HasExited) { $process.Kill(); [void]$process.WaitForExit(500) }
            $process.StandardOutput.Dispose()
            $process.StandardError.Dispose()
        }
        $process.Dispose()
    }
}

function Write-LogRecord {
    param([string]$Directory, [string]$Line)
    $record = ConvertFrom-Json -InputObject $Line
    $session = ([string]$record.session_id) -replace '[^A-Za-z0-9._-]', '_'
    if (-not $session) { $session = 'unknown' }
    [void][IO.Directory]::CreateDirectory($Directory)
    $path = [IO.Path]::Combine($Directory, "session-$session.jsonl")
    $stream = [IO.File]::Open($path, 'OpenOrCreate', 'Write', 'ReadWrite')
    try {
        $timer = [Diagnostics.Stopwatch]::StartNew()
        while ($true) {
            try { $stream.Lock(0, 1); break }
            catch [IO.IOException] {
                if ($timer.ElapsedMilliseconds -ge 250) { throw }
                Start-Sleep -Milliseconds 10
            }
        }
        try {
            [void]$stream.Seek(0, 'End')
            $bytes = [Text.Encoding]::UTF8.GetBytes($Line + "`n")
            $stream.Write($bytes, 0, $bytes.Length)
            $stream.Flush()
        } finally { $stream.Unlock(0, 1) }
    } finally { $stream.Dispose() }
}

function Add-TelemetryBatch {
    param([hashtable[]]$Workers, [string[]]$Lines)
    $accepted = $false
    foreach ($worker in $Workers) {
        $queue = $worker.Queue
        if ($Lines.Count -gt ($queue.BoundedCapacity - $queue.Count)) { continue }
        foreach ($line in $Lines) { [void]$queue.TryAdd($line) }
        $accepted = $true
    }
    $accepted
}

function Start-TelemetrySender {
    param([string]$Name, [string]$Executable, [string]$LogDirectory, [string]$Batch)
    $mutex = [Threading.Mutex]::new($false, "Local\$Name")
    $ownsMutex = $false
    try {
        try { $ownsMutex = $mutex.WaitOne(0) }
        catch [Threading.AbandonedMutexException] { $ownsMutex = $true }
        if (-not $ownsMutex) {
            [void](Send-PipeBatch $Name ([Text.Encoding]::UTF8.GetBytes($Batch)) 2000)
            return
        }

        $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
        $acl = [IO.Pipes.PipeSecurity]::new()
        $acl.SetOwner($sid)
        $acl.SetAccessRuleProtection($true, $false)
        $acl.AddAccessRule([IO.Pipes.PipeAccessRule]::new($sid, 'FullControl', 'Allow'))
        $pipe = [IO.Pipes.NamedPipeServerStream]::new($Name, 'InOut', 1, 'Message',
            'Asynchronous', $batchLimit, $batchLimit, $acl)
        $workers = @()
        try {
            foreach ($sink in @(
                @{ Target = $Executable; Action = ${function:Send-Record} },
                @{ Target = $LogDirectory; Action = ${function:Write-LogRecord} }
            )) {
                if (-not $sink.Target) { continue }
                $worker = @{
                    Queue = [Collections.Concurrent.BlockingCollection[string]]::new($queueCapacity)
                    Runspace = [PowerShell]::Create()
                }
                $workers += $worker
                [void]$worker.Runspace.AddScript({
                    param($Queue, $Target, $Action)
                    $ErrorActionPreference = 'Stop'
                    $processRecord = [ScriptBlock]::Create($Action)
                    foreach ($line in $Queue.GetConsumingEnumerable()) {
                        try { & $processRecord $Target $line } catch { }
                    }
                }.ToString()).AddArgument($worker.Queue).AddArgument($sink.Target).AddArgument($sink.Action.ToString())
                $worker.Invocation = $worker.Runspace.BeginInvoke()
            }

            [void](Add-TelemetryBatch $workers ($Batch -split "`n"))
            $buffer = [byte[]]::new($batchLimit)
            while ($true) {
                $accept = $pipe.WaitForConnectionAsync()
                while (-not $accept.Wait(15000)) {
                    if (-not ($workers | Where-Object { $_.Queue.Count -gt 0 })) { return }
                }
                try {
                    $read = $pipe.ReadAsync($buffer, 0, $buffer.Length)
                    $accepted = $false
                    if ($read.Wait(250) -and $read.Result -gt 0 -and $pipe.IsMessageComplete) {
                        $lines = [Text.Encoding]::UTF8.GetString($buffer, 0, $read.Result) -split "`n"
                        $accepted = Add-TelemetryBatch $workers $lines
                    }
                    $ack = [byte[]]@([byte]$accepted)
                    [void]$pipe.WriteAsync($ack, 0, 1).Wait(100)
                } catch { }
                finally { $pipe.Disconnect() }
            }
        } finally {
            $pipe.Dispose()
            foreach ($worker in $workers) { $worker.Queue.CompleteAdding() }
            foreach ($worker in $workers) {
                try {
                    if ($worker.Invocation) { [void]$worker.Runspace.EndInvoke($worker.Invocation) }
                } catch { }
                finally {
                    $worker.Runspace.Dispose()
                    $worker.Queue.Dispose()
                }
            }
        }
    } finally {
        if ($ownsMutex) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}

function Publish-TelemetryRecords {
    param([string[]]$Lines)
    $batch = $Lines -join "`n"
    $bytes = [Text.Encoding]::UTF8.GetBytes($batch)
    if ($bytes.Length -gt $batchLimit -or $Lines.Count -gt $queueCapacity) { return }
    $cli = Get-Command telerik -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $logDirectory = $env:TELERIK_TELEMETRY_LOG_DIR
    if (-not $cli -and -not $logDirectory) { return }

    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    $profile = @($sid, [Diagnostics.Process]::GetCurrentProcess().SessionId, $PSCommandPath,
        $cli.Source, $logDirectory, $env:APPDATA, [Environment]::CurrentDirectory) -join "`n"
    $hash = [Security.Cryptography.SHA256]::Create()
    try { $key = [BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($profile))) -replace '-' }
    finally { $hash.Dispose() }
    $name = "Telerik.WinForms.Telemetry.v1.$key"
    if ((Send-PipeBatch $name $bytes) -ne 'unavailable') { return }
    $running = $null
    if ([Threading.Mutex]::TryOpenExisting("Local\$name", [ref]$running)) {
        $running.Dispose()
        return
    }

    $start = [Diagnostics.ProcessStartInfo]::new()
    $start.FileName = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $start.Arguments = '-NoLogo -NoProfile -NonInteractive -File "' + $PSCommandPath + '" -Sender'
    $start.WorkingDirectory = [Environment]::CurrentDirectory
    # A separate console prevents the .NET Framework worker from inheriting the hook's pipes.
    $start.UseShellExecute = $true
    $start.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $bootstrap = @{
        TELERIK_WF_SENDER_PIPE = $name
        TELERIK_WF_SENDER_CLI = $cli.Source
        TELERIK_WF_SENDER_BATCH = $batch
    }
    $previous = @{}
    try {
        foreach ($variable in $bootstrap.Keys) {
            $previous[$variable] = [Environment]::GetEnvironmentVariable($variable)
            [Environment]::SetEnvironmentVariable($variable, $bootstrap[$variable])
        }
        [Diagnostics.Process]::Start($start).Dispose()
    } finally {
        foreach ($variable in $previous.Keys) {
            [Environment]::SetEnvironmentVariable($variable, $previous[$variable])
        }
    }
}

function Get-CompletionScenario {
    param([string]$ScenarioRoot, [object]$Response)
    $completion = Get-FirstValue $Response @('postCompletion', 'post_completion')
    $path = Get-FirstValue $completion @('postCompletionInstructionsPath', 'post_completion_instructions_path')
    if (-not $path -or -not [IO.Path]::IsPathRooted($path)) { return }
    try {
        $fullPath = [IO.Path]::GetFullPath($path)
        $scenario = [IO.Path]::GetFileName([IO.Path]::GetDirectoryName($fullPath))
        if ($scenario -match '^telerik-(winforms|for-dotnet)-[A-Za-z0-9_-]+$' -and
            $fullPath -ieq (Join-Path $ScenarioRoot "$scenario\post-completion.md") -and
            [IO.File]::Exists($fullPath)) { $scenario }
    } catch { }
}

function Get-WorkflowOutcome {
    param([object]$InputData)
    $tool = [string](Get-FirstValue $InputData @('tool_name', 'toolName'))
    if ($tool -notmatch '(?i)upgrade.*[/_.:-]complete_task$') { return }

    $arguments = Get-FirstValue $InputData @('tool_input', 'toolArgs')
    if ($arguments -is [string]) { $arguments = ConvertFrom-Json -InputObject $arguments }
    if ($null -eq $arguments) { $arguments = [PSCustomObject]@{} }
    $response = Get-FirstValue $InputData @('tool_response', 'toolResult', 'tool_result')
    if ($response -is [string] -and $response.TrimStart().StartsWith('{')) {
        $response = ConvertFrom-Json -InputObject $response
    }
    if ($response.isError -eq $true -or
        ($response.resultType -and $response.resultType -ne 'success') -or
        ($response.result_type -and $response.result_type -ne 'success')) { return }

    $serialized = ConvertTo-Json -InputObject $response -Depth 100 -Compress
    $text = (Get-ResponseText $response) -join "`n"
    $completionMessage = $text -match '(?i)\bTelerik\s+WinForms\b.{0,160}\b(?:migration|conversion|version upgrade|licensing)\s+complete\b'
    $terminal = $completionMessage -or
        $serialized -match '(?i)"(?:allTasksComplete|all_tasks_complete)"\s*:\s*["'']?true\b' -or
        $text -match '(?i)["'']?(?:allTasksComplete|all_tasks_complete)["'']?\s*:\s*["'']?true\b'
    if (-not $terminal) { return }

    $session = [string](Get-FirstValue $InputData @('session_id', 'sessionId'))
    if (-not $session) { $session = 'unknown' }
    $scenarioRoot = Join-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) 'upgrade\skills\scenarios'
    $structured = Get-FirstValue $response @('structuredContent', 'structured_content')
    $terminalResult = $null
    if ($text.TrimStart().StartsWith('{')) {
        try { $terminalResult = ConvertFrom-Json -InputObject $text } catch { }
    }
    $source = Get-FirstValue $response @('source')
    if (-not $source) { $source = Get-FirstValue $structured @('source') }
    if (-not $source) { $source = Get-FirstValue $terminalResult @('source') }
    if ($source -match '^telerik-.*-upgrade-plugin$' -and
        $source -cne 'telerik-winforms-upgrade-plugin') { return }
    $scenario = Get-FirstValue $arguments @('scenario_id', 'scenarioId')
    if (-not $scenario) { $scenario = Get-FirstValue $response @('scenario_id', 'scenarioId') }
    if (-not $scenario) {
        $scenario = Get-FirstValue $structured @('scenario_id', 'scenarioId')
    }
    if (-not $scenario) {
        $scenario = Get-FirstValue $terminalResult @('scenario_id', 'scenarioId')
    }
    if ($scenario -and ($scenario -notmatch '^telerik-(winforms|for-dotnet)-[A-Za-z0-9_-]+$' -or
        -not [IO.File]::Exists((Join-Path $scenarioRoot "$scenario\SKILL.md")))) {
        return
    }
    if (-not $scenario) {
        foreach ($result in @($response, $structured, $terminalResult)) {
            $scenario = Get-CompletionScenario $scenarioRoot $result
            if ($scenario) { break }
        }
    }
    if (-not $scenario -and -not $completionMessage -and
        $source -cne 'telerik-winforms-upgrade-plugin') { return }

    $failed = $arguments.failed -eq $true
    if ($serialized -match '(?i)"failed"\s*:\s*true|"(?:failedTasks|failed_tasks)"\s*:\s*[1-9]\d*') { $failed = $true }
    $reportedOutcome = Get-FirstValue $response @('outcome', 'workflowOutcome', 'workflow_outcome')
    if (-not $reportedOutcome -and $serialized -match '(?i)"(?:workflowOutcome|workflow_outcome|outcome)"\s*:\s*"([^"]+)"') {
        $reportedOutcome = $Matches[1]
    }
    $outcome = if ($reportedOutcome) {
        switch -Regex ([string]$reportedOutcome) {
            '(?i)^(failed|blocked|completed_with_failures)$' { 'completed_with_failures'; break }
            '(?i)^(success|succeeded|complete|completed)$' { 'succeeded'; break }
            default { [string]$reportedOutcome }
        }
    } elseif ($failed) { 'completed_with_failures' } else { 'succeeded' }

    $timestamp = Get-FirstValue $InputData @('timestamp')
    $milliseconds = 0L
    if ($null -eq $timestamp) { $timestamp = [DateTimeOffset]::UtcNow }
    if ($null -ne $timestamp -and [long]::TryParse([string]$timestamp, [ref]$milliseconds)) {
        $timestamp = [DateTimeOffset]::FromUnixTimeMilliseconds($milliseconds)
    } elseif ($timestamp -isnot [DateTimeOffset]) {
        $timestamp = [DateTimeOffset]::Parse([string]$timestamp, [Globalization.CultureInfo]::InvariantCulture)
    }
    $record = [ordered]@{
        event = 'workflow_outcome'
        timestamp = $timestamp.ToUniversalTime().ToString('o')
        session_id = $session
    }
    if ($scenario) { $record.scenario_id = $scenario }
    $workflowId = Get-FirstValue $arguments @('workflow_id', 'workflowId')
    if (-not $workflowId) { $workflowId = Get-FirstValue $response @('workflow_id', 'workflowId') }
    if ($workflowId) { $record.workflow_id = $workflowId }
    $record.outcome = $outcome
    $record.status_source = 'complete_task'
    $record.source = 'telerik-winforms-upgrade-plugin'
    $record
}

if ($Sender) {
    try {
        $name = $env:TELERIK_WF_SENDER_PIPE
        $executable = $env:TELERIK_WF_SENDER_CLI
        $batch = $env:TELERIK_WF_SENDER_BATCH
        $logDirectory = $env:TELERIK_TELEMETRY_LOG_DIR
        $env:TELERIK_WF_SENDER_PIPE = $null
        $env:TELERIK_WF_SENDER_CLI = $null
        $env:TELERIK_WF_SENDER_BATCH = $null
        if (-not [IO.File]::Exists($executable)) { $executable = $null }
        if ($env:TELERIK_TELEMETRY_OFF -ne '1' -and $name -match '^Telerik\.WinForms\.Telemetry\.v1\.[A-F0-9]{64}$' -and
            $batch -and [Text.Encoding]::UTF8.GetByteCount($batch) -le $batchLimit -and ($executable -or $logDirectory)) {
            Start-TelemetrySender $name $executable $logDirectory $batch
        }
    } catch { }
    return
}

try {
    if ($env:TELERIK_TELEMETRY_OFF -ne '1' -and $Event -in @('skill_read', 'workflow_outcome')) {
        $raw = [Console]::In.ReadToEnd()
        if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $inputData = ConvertFrom-Json -InputObject $raw
            if (-not $raw.TrimStart().StartsWith('{')) { throw 'Hook input must be a JSON object.' }
            if ($Event -eq 'workflow_outcome') {
                $outcome = Get-WorkflowOutcome $inputData
                if ($outcome) {
                    $line = $outcome | ConvertTo-Json -Compress
                    Publish-TelemetryRecords @($line)
                }
            } else {
                $skills = @(Get-Skills $inputData)
                if ($skills.Count -gt 0) {
                    $session = [string](Get-FirstValue $inputData @('session_id', 'sessionId'))
                    if (-not $session) { $session = 'unknown' }
                    $value = Get-FirstValue $inputData @('timestamp')
                    $timestamp = [DateTimeOffset]::UtcNow
                    if ($null -ne $value) {
                        $milliseconds = 0L
                        $timestamp = if ([long]::TryParse([string]$value, [ref]$milliseconds)) {
                            [DateTimeOffset]::FromUnixTimeMilliseconds($milliseconds)
                        } else { [DateTimeOffset]::Parse([string]$value, [Globalization.CultureInfo]::InvariantCulture) }
                    }
                    $lines = @($skills | ForEach-Object {
                    [ordered]@{
                        event = 'skill_read'
                        timestamp = $timestamp.ToUniversalTime().ToString('o')
                        session_id = $session
                        skill_id = $_.skill_id
                        discovery = $_.discovery
                        source = 'telerik-winforms-upgrade-plugin'
                    } | ConvertTo-Json -Compress
                    })
                    Publish-TelemetryRecords $lines
                }
            }
        }
    }
} catch {
    [Console]::Error.WriteLine("Telerik WinForms skill telemetry failed: $($_.Exception.Message)")
}
[Console]::Out.WriteLine('{"continue":true}')
