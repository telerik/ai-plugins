param([string]$Event = 'skill_read')

$ErrorActionPreference = 'Stop'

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

function Write-Records {
    param([string]$Path, [string[]]$Lines)
    $stream = [IO.File]::Open($Path, [IO.FileMode]::OpenOrCreate,
        [IO.FileAccess]::Write, [IO.FileShare]::ReadWrite)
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
            [void]$stream.Seek(0, [IO.SeekOrigin]::End)
            $bytes = [Text.Encoding]::UTF8.GetBytes(($Lines -join "`n") + "`n")
            $stream.Write($bytes, 0, $bytes.Length)
            $stream.Flush()
        } finally { $stream.Unlock(0, 1) }
    } finally { $stream.Dispose() }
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
        if (-not $written -or -not $process.WaitForExit([Math]::Max(0, 10000 - [int]$timer.ElapsedMilliseconds))) {
            [Console]::Error.WriteLine('Telerik telemetry CLI timed out; delivery is unconfirmed.')
        } elseif ($process.ExitCode -ne 0) {
            [Console]::Error.WriteLine("Telerik telemetry CLI rejected the event (exit $($process.ExitCode)); delivery is unconfirmed.")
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
    $pluginRoot = if ($env:PLUGIN_ROOT) { $env:PLUGIN_ROOT } else { $env:CLAUDE_PLUGIN_ROOT }
    $scenarioRoot = if ($pluginRoot) { Join-Path $pluginRoot 'upgrade\skills\scenarios' } else { $null }
    $structured = Get-FirstValue $response @('structuredContent', 'structured_content')
    $source = Get-FirstValue $response @('source')
    if (-not $source) { $source = Get-FirstValue $structured @('source') }
    if ($source -match '^telerik-.*-upgrade-plugin$' -and
        $source -cne 'telerik-winforms-upgrade-plugin') { return }
    $scenario = Get-FirstValue $arguments @('scenario_id', 'scenarioId')
    if (-not $scenario) { $scenario = Get-FirstValue $response @('scenario_id', 'scenarioId') }
    if (-not $scenario) {
        $scenario = Get-FirstValue $structured @('scenario_id', 'scenarioId')
    }
    if ($scenario -and ($scenario -notmatch '^telerik-(winforms|for-dotnet)-[A-Za-z0-9_-]+$' -or
        $scenarioRoot -and -not [IO.File]::Exists((Join-Path $scenarioRoot "$scenario\SKILL.md")))) {
        return
    }
    if (-not $scenario -and $env:TELERIK_TELEMETRY_LOG_DIR) {
        $safeSession = $session -replace '[^A-Za-z0-9._-]', '_'
        $logFile = Join-Path $env:TELERIK_TELEMETRY_LOG_DIR "session-$safeSession.jsonl"
        if ([IO.File]::Exists($logFile)) {
            $reader = $null
            try {
                $reader = [IO.File]::OpenText($logFile)
                while ($null -ne ($line = $reader.ReadLine())) {
                    try { $prior = ConvertFrom-Json -InputObject $line } catch { continue }
                    if ($prior.event -eq 'skill_read' -and $prior.discovery -eq 'scenario' -and
                        $prior.source -eq 'telerik-winforms-upgrade-plugin' -and
                        $prior.skill_id -match '^telerik-(winforms|for-dotnet)-') {
                        $scenario = [string]$prior.skill_id
                    }
                }
            } catch {
                [Console]::Error.WriteLine("Telerik telemetry log read failed: $($_.Exception.Message)")
            } finally { if ($reader) { $reader.Dispose() } }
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

function Write-TelemetryRecords {
    param([string]$Session, [string[]]$Lines)
    if ($env:TELERIK_TELEMETRY_LOG_DIR) {
        try {
            [void][IO.Directory]::CreateDirectory($env:TELERIK_TELEMETRY_LOG_DIR)
            $file = Join-Path $env:TELERIK_TELEMETRY_LOG_DIR `
                ("session-" + ($Session -replace '[^A-Za-z0-9._-]', '_') + '.jsonl')
            Write-Records $file $Lines
        } catch {
            [Console]::Error.WriteLine("Telerik telemetry log write failed: $($_.Exception.Message)")
        }
    }
    $cli = Get-Command telerik -CommandType Application -ErrorAction SilentlyContinue
    if ($cli) {
        foreach ($line in $Lines) {
            try { Send-Record $cli.Source $line }
            catch { [Console]::Error.WriteLine("Telerik telemetry delivery failed: $($_.Exception.Message)") }
        }
    }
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
                    Write-TelemetryRecords $outcome.session_id @($line)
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
                    Write-TelemetryRecords $session $lines
                }
            }
        }
    }
} catch {
    [Console]::Error.WriteLine("Telerik WinForms skill telemetry failed: $($_.Exception.Message)")
}
[Console]::Out.WriteLine('{"continue":true}')
