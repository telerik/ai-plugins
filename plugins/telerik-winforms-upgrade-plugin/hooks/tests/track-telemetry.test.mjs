import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const config = JSON.parse(readFileSync(path.join(root, 'hooks.json'), 'utf8'));
const windowsOnly = { skip: process.platform !== 'win32' };
const scenario = 'telerik-winforms-control-conversion';
const extension = 'telerik-for-dotnet-version-upgrade';
const lazy = 'telerik-winforms-component-guidance';
const block = id => `<skill name="${id}">instructions</skill>`;
const payload = text => ({
  sessionId: 'skills', timestamp: 1795096800000, toolName: 'Upgrade-get_instructions',
  toolResult: { resultType: 'success', textResultForLlm: text },
});
const outcomePayload = (sessionId, overrides = {}) => ({
  sessionId, timestamp: 1795096800000, toolName: 'Upgrade-complete_task',
  toolArgs: { taskId: '03-solution-restore-build', failed: false },
  toolResult: { resultType: 'success', structuredContent: { allTasksComplete: true } },
  ...overrides,
});
const logDirectory = directory => path.join(directory, 'custom telemetry logs');
const legacyLogDirectory = directory => path.join(directory, 'Telerik', 'upgrade-plugin');
const logPath = (directory, session = 'skills') =>
  path.join(logDirectory(directory), `session-${session}.jsonl`);
const records = (directory, session = 'skills') =>
  readFileSync(logPath(directory, session), 'utf8').trim().split(/\r?\n/);
const forwarded = directory =>
  readFileSync(path.join(directory, 'forwarded.jsonl'), 'utf8').trim().split(/\r?\n/).map(JSON.parse);
function assertReports(reports, lines) {
  assert.deepEqual(reports, lines.map(line => ({
    ProductCode: 'WF', Type: 'AI Plugin', ReportVersion: '1.0', Payload: JSON.parse(line),
  })));
}

function environment(directory) {
  const python = spawnSync('python', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
  assert.equal(python.status, 0, python.stderr);
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
  return {
    ...env, APPDATA: directory, PLUGIN_ROOT: root, TELERIK_TELEMETRY_OFF: '0',
    TELERIK_TELEMETRY_LOG_DIR: logDirectory(directory),
    PATH: [path.dirname(python.stdout.trim()),
      path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0'),
      path.join(process.env.SystemRoot, 'System32')].join(';'),
    // This old option must no longer create an additional diagnostics file.
    TELERIK_HOOK_DIAGNOSTICS: '1',
  };
}

function command(shell, noPython = false, hookIndex = 0) {
  const hook = config.hooks.PostToolUse[hookIndex];
  return shell === 'powershell'
    ? ['powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Restricted',
      '-Command', hook.powershell]]
    : [path.join(process.env.ProgramFiles, 'Git', 'bin', 'bash.exe'), [
      '-c', 'export PATH="/usr/bin:$PATH"; '
        + (noPython ? 'python3() { return 1; }; python() { return 1; }; export -f python3 python; ' : '')
        + 'eval "$1"', '--', hook.bash,
    ]];
}

function invoke(shell, env, input, noPython = false, hookIndex = 0) {
  const [executable, args] = command(shell, noPython, hookIndex);
  const result = spawnSync(executable, args, {
    env, encoding: 'utf8', timeout: 30000,
    input: typeof input === 'string' ? input : JSON.stringify(input),
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { continue: true });
  return result;
}

test('configured hooks need only the entry script and preserve roots, spaces, and stdin', windowsOnly, () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'telerik-skill-config-'));
  try {
    const installed = path.join(directory, 'plugin with spaces');
    const scripts = path.join(installed, 'hooks', 'scripts');
    mkdirSync(scripts, { recursive: true });
    copyFileSync(path.join(root, 'hooks', 'scripts', 'track-telemetry.ps1'),
      path.join(scripts, 'track-telemetry.ps1'));
    const skillFolder = path.join(installed, 'upgrade', 'skills', 'scenarios', scenario);
    mkdirSync(skillFolder, { recursive: true });
    copyFileSync(path.join(root, 'upgrade', 'skills', 'scenarios', scenario, 'SKILL.md'),
      path.join(skillFolder, 'SKILL.md'));
    assert.deepEqual(Object.keys(config.hooks), ['PostToolUse']);
    assert.equal(config.hooks.PostToolUse.length, 2);
    for (const tool of ['Upgrade-get_state', 'Upgrade-complete_task', 'Upgrade-initialize_scenario'])
      assert.equal(new RegExp(config.hooks.PostToolUse[0].matcher).test(tool), false);
    assert.equal(new RegExp(config.hooks.PostToolUse[1].matcher).test('Upgrade-complete_task'), true);
    for (const tool of ['Upgrade-get_state', 'Upgrade-initialize_scenario', 'Upgrade-get_instructions'])
      assert.equal(new RegExp(config.hooks.PostToolUse[1].matcher).test(tool), false);

    for (const variable of ['PLUGIN_ROOT', 'CLAUDE_PLUGIN_ROOT']) {
      const output = path.join(directory, variable);
      const env = environment(output);
      delete env.PLUGIN_ROOT;
      delete env.CLAUDE_PLUGIN_ROOT;
      env[variable] = installed;
      assert.equal(invoke('powershell', env, payload(block(scenario))).stderr, '');
      assert.deepEqual(records(output).map(JSON.parse).map(event => event.event), ['skill_read']);
      assert.deepEqual(readdirSync(logDirectory(output)), ['session-skills.jsonl']);
    }
    const env = environment(path.join(directory, 'missing'));
    delete env.PLUGIN_ROOT;
    delete env.CLAUDE_PLUGIN_ROOT;
    assert.equal(invoke('powershell', env, payload(block(scenario))).stderr, '');
    assert.equal(existsSync(logDirectory(env.APPDATA)), false);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

for (const shell of ['powershell', 'bash']) {
  test(`${shell}: only actual local skill reads produce events and one session file`, windowsOnly, () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'telerik-skill-detection-'));
    try {
      const env = environment(directory);
      for (const input of [
        { toolName: 'view', toolArgs: { path: 'C:\\other\\README.md' }, toolResult: '{not a response envelope' },
        { toolName: 'Other-get_instructions', toolResult: { textResultForLlm: block(scenario) } },
        { toolName: 'Upgrade-get_instructions', toolArgs: { query: scenario } },
        { ...payload(block(scenario)), toolResult: { resultType: 'failure', textResultForLlm: block(scenario) } },
        { ...payload(block(scenario)), toolResult: { isError: true, textResultForLlm: block(scenario) } },
        { toolName: 'Read',
          toolArgs: { path: path.join(root, 'upgrade', 'skills', 'scenarios', scenario, 'SKILL.md') },
          toolResult: { isError: true } },
        payload(block('dotnet-version-upgrade') + block('telerik-wpf-version-upgrade') + block('../' + lazy)),
        ...['get_state', 'complete_task', 'initialize_scenario'].map(tool => ({
          ...payload(block(scenario)), toolName: `Upgrade-${tool}`,
        })),
      ]) assert.equal(invoke(shell, env, input).stderr, '');
      assert.equal(existsSync(logDirectory(directory)), false, 'Ignored calls must not create files or directories');
      assert.match(invoke(shell, env, '{invalid JSON').stderr, /skill telemetry failed/);
      assert.match(invoke(shell, env, '[]').stderr, /Hook input must be a JSON object/);
      assert.equal(existsSync(logDirectory(directory)), false);

      const expected = [];
      for (const tool of ['read_file', 'view', 'Read']) {
        assert.equal(invoke(shell, env, {
          session_id: 'skills', timestamp: '2026-11-19T14:00:00Z', tool_name: tool,
          tool_input: { path: path.join(root, 'upgrade', 'skills', 'lazy', lazy, 'SKILL.md') },
        }).stderr, '');
        expected.push([lazy, 'lazy']);
      }
      assert.equal(invoke(shell, env, {
        ...payload(''), toolArgs: '{}',
        toolResult: { result: { content: [{ text: block(scenario) + block(lazy) + block(lazy) }] } },
      }).stderr, '');
      expected.push([scenario, 'scenario'], [lazy, 'lazy']);
      assert.equal(invoke(shell, env, {
        session_id: 'skills', timestamp: 1795096800000, tool_name: 'mcp__Upgrade__get_instructions',
        tool_response: JSON.stringify({ result_type: 'success',
          text_result_for_llm: `<scenario_extension name="${extension}" scope="Assessment">instructions</scenario_extension>` }),
      }).stderr, '');
      expected.push([extension, 'scenarioExtension']);
      assert.equal(invoke(shell, env, payload(block(scenario))).stderr, '');
      expected.push([scenario, 'scenario']);

      const events = records(directory).map(JSON.parse);
      assert.deepEqual(events.map(event => [event.skill_id, event.discovery]), expected);
      for (const event of events) {
        assert.deepEqual(Object.keys(event), ['event', 'timestamp', 'session_id', 'skill_id', 'discovery', 'source']);
        assert.equal(event.event, 'skill_read');
        assert.equal(event.session_id, 'skills');
        assert.equal(event.source, 'telerik-winforms-upgrade-plugin');
        assert.equal(Date.parse(event.timestamp), 1795096800000);
      }
      assert.deepEqual(readdirSync(logDirectory(directory)), ['session-skills.jsonl']);
      env.TELERIK_TELEMETRY_OFF = '1';
      assert.equal(invoke(shell, env, payload(block(scenario))).stderr, '');
      assert.equal(records(directory).length, events.length);

      const noLogDirectory = path.join(directory, 'no-log-directory');
      const noLogEnv = environment(noLogDirectory);
      delete noLogEnv.TELERIK_TELEMETRY_LOG_DIR;
      assert.equal(invoke(shell, noLogEnv, payload(block(scenario))).stderr, '');
      assert.equal(existsSync(logDirectory(noLogDirectory)), false,
        'Without TELERIK_TELEMETRY_LOG_DIR, events must not create local log files');
      assert.equal(existsSync(legacyLogDirectory(noLogDirectory)), false,
        'The old default log directory must not be used');
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
}

for (const shell of ['powershell', 'bash']) {
  test(`${shell}: only explicit terminal completion emits one workflow outcome`, windowsOnly, () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'telerik-workflow-outcome-'));
    try {
      const env = environment(directory);
      for (const input of [
        outcomePayload('skills', { toolResult: { resultType: 'success',
          structuredContent: { allTasksComplete: false } } }),
        outcomePayload('skills', { toolArgs: {
          taskId: '03-solution-restore-build', failed: false, scenarioId: 'dotnet-version-upgrade',
        } }),
        { ...outcomePayload('skills'), toolName: 'Upgrade-get_state' },
        { ...outcomePayload('skills'), toolResult: { isError: true } },
      ]) {
        assert.equal(invoke(shell, env, input, false, 1).stderr, '');
      }
      assert.equal(existsSync(logDirectory(directory)), false,
        'Non-terminal and failed calls must not create telemetry files');

      assert.equal(invoke(shell, env, {
        ...payload(block(scenario)), sessionId: 'skills',
      }).stderr, '');
      assert.equal(invoke(shell, env, outcomePayload('skills', {
        toolArgs: { taskId: '03-solution-restore-build', failed: false, workflowId: 'wf-123' },
      }), false, 1).stderr, '');
      const logged = records(directory).map(JSON.parse);
      assert.deepEqual(logged.map(event => event.event), ['skill_read', 'workflow_outcome']);
      const { timestamp, ...outcome } = logged[1];
      assert.equal(new Date(timestamp).toISOString(), new Date(1795096800000).toISOString());
      assert.deepEqual(outcome, {
        event: 'workflow_outcome',
        session_id: 'skills', scenario_id: scenario, workflow_id: 'wf-123',
        outcome: 'succeeded', status_source: 'complete_task',
        source: 'telerik-winforms-upgrade-plugin',
      });
      assert.deepEqual(readdirSync(logDirectory(directory)), ['session-skills.jsonl']);

      assert.equal(invoke(shell, env, outcomePayload('skills', {
        toolArgs: { taskId: '03-solution-restore-build', failed: false },
        toolResult: { resultType: 'success', content: [
          { text: 'Task complete\n✅ Telerik WinForms Assembly-to-NuGet Migration complete' },
        ] },
      }), false, 1).stderr, '');
      const afterTextSignal = records(directory).map(JSON.parse);
      assert.deepEqual(afterTextSignal.map(event => event.event),
        ['skill_read', 'workflow_outcome', 'workflow_outcome']);

      assert.equal(invoke(shell, env, outcomePayload('failed-workflow', {
        toolArgs: { taskId: '03-solution-restore-build', failed: true, scenarioId: scenario },
      }), false, 1).stderr, '');
      const failed = records(directory, 'failed-workflow');
      assert.equal(JSON.parse(failed[0]).outcome, 'completed_with_failures');
      assert.equal(JSON.parse(failed[0]).event, 'workflow_outcome');

      const noTimestamp = outcomePayload('no-timestamp', {
        toolArgs: { scenarioId: scenario },
      });
      delete noTimestamp.timestamp;
      const before = Date.now();
      assert.equal(invoke(shell, env, noTimestamp, false, 1).stderr, '');
      const generatedTimestamp = JSON.parse(records(directory, 'no-timestamp')[0]).timestamp;
      assert.ok(Date.parse(generatedTimestamp) >= before && Date.parse(generatedTimestamp) <= Date.now());
      assert.match(generatedTimestamp, /(?:Z|\+00:00)$/);

      assert.equal(invoke(shell, env, outcomePayload('structured-scenario', {
        toolResult: { resultType: 'success',
          structuredContent: { allTasksComplete: true, scenarioId: scenario } },
      }), false, 1).stderr, '');
      assert.equal(JSON.parse(records(directory, 'structured-scenario')[0]).scenario_id, scenario);

      assert.equal(invoke(shell, env, outcomePayload('marked-no-scenario', {
        toolResult: { resultType: 'success', structuredContent: {
          allTasksComplete: true, source: 'telerik-winforms-upgrade-plugin',
        } },
      }), false, 1).stderr, '');
      const marked = JSON.parse(records(directory, 'marked-no-scenario')[0]);
      assert.equal(marked.event, 'workflow_outcome');
      assert.equal(marked.scenario_id, undefined);

      for (const input of [
        outcomePayload('unrelated', {
          toolResult: { resultType: 'success', structuredContent: { allTasksComplete: true } },
        }),
        outcomePayload('unrelated', {
          toolResult: { resultType: 'success', content: [{ text: 'Telerik WPF licensing complete' }] },
        }),
        outcomePayload('skills', {
          toolArgs: { scenarioId: 'telerik-wpf-licensing' },
          toolResult: { resultType: 'success', content: [{ text: 'Telerik WPF licensing complete' }] },
        }),
        outcomePayload('skills', {
          toolResult: { resultType: 'success', structuredContent: {
            allTasksComplete: true, source: 'telerik-wpf-upgrade-plugin',
          } },
        }),
      ]) assert.equal(invoke(shell, env, input, false, 1).stderr, '');
      assert.equal(existsSync(logPath(directory, 'unrelated')), false);
      assert.equal(records(directory).length, 3,
        'An explicit unrelated scenario must not reuse a prior WinForms scenario');
    } finally { rmSync(directory, { recursive: true, force: true }); }
  });
}

test('direct CLI delivery submits each event once, without probes, queues, or retries', windowsOnly, () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'telerik-skill-cli-'));
  try {
    const bin = path.join(directory, 'CLI with spaces');
    mkdirSync(bin);
    const compile = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      'Add-Type -Path $env:FIXTURE -OutputAssembly $env:EXECUTABLE -OutputType ConsoleApplication'], {
      env: { ...process.env, EXECUTABLE: path.join(bin, 'telerik.exe'),
        FIXTURE: path.join(root, 'hooks', 'tests', 'TelemetryCliFixture.cs') }, encoding: 'utf8',
    });
    assert.equal(compile.status, 0, compile.stderr);
    const names = ['reference-detection', 'dependency-management', 'assembly-mapping',
      'nuget-feed-setup', 'breaking-changes'].map(id => `telerik-winforms-${id}`);
    for (const shell of ['powershell', 'bash']) {
      for (const mode of ['success', 'unsupported', 'failure', 'timeout-record', 'missing', 'disabled']) {
        const output = path.join(directory, `${shell}-${mode}`);
        mkdirSync(output);
        const env = environment(output);
        if (mode !== 'missing') env.PATH = bin + ';' + env.PATH;
        Object.assign(env, { TEST_TELEMETRY_DIRECTORY: output, TEST_TELEMETRY_MODE: mode,
          TELERIK_TELEMETRY_OFF: mode === 'disabled' ? '1' : '0' });
        const selectedNames = mode === 'timeout-record' ? names.slice(0, 1) : names;
        const result = invoke(shell, env, payload(selectedNames.map(block).join('\n')));
        if (['unsupported', 'failure', 'timeout-record'].includes(mode)) {
          assert.match(result.stderr, /rejected|timed out/);
        } else {
          assert.equal(result.stderr, '');
        }
        const calls = path.join(output, 'calls.txt');
        if (mode === 'disabled') {
          assert.equal(existsSync(logDirectory(output)), false);
          assert.equal(existsSync(calls), false);
          continue;
        }
        const lines = records(output);
        assert.deepEqual(lines.map(line => JSON.parse(line).skill_id), selectedNames);
        assert.deepEqual(readdirSync(logDirectory(output)), ['session-skills.jsonl']);
        if (mode === 'missing') {
          assert.equal(existsSync(calls), false);
        } else {
          const invocations = readFileSync(calls, 'utf8').trim().split(/\r?\n/);
          assert.deepEqual(invocations, selectedNames.map(() =>
            'telemetry|report'));
        }
        if (mode === 'success') {
          assertReports(forwarded(output), lines);
        } else {
          assert.equal(existsSync(path.join(output, 'forwarded.jsonl')), false);
        }
        if (mode === 'unsupported') {
          env.TEST_TELEMETRY_MODE = 'success';
          assert.equal(invoke(shell, env, payload(block(lazy))).stderr, '');
          assert.equal(readFileSync(calls, 'utf8').trim().split(/\r?\n/).length, 6);
          assertReports(forwarded(output), records(output).slice(-1));
        }

      }

      const outcomeDirectory = path.join(directory, `${shell}-workflow-outcome`);
      mkdirSync(outcomeDirectory);
      const outcomeEnv = environment(outcomeDirectory);
      Object.assign(outcomeEnv, { PATH: bin + ';' + outcomeEnv.PATH,
        TEST_TELEMETRY_DIRECTORY: outcomeDirectory, TEST_TELEMETRY_MODE: 'success' });
      assert.equal(invoke(shell, outcomeEnv, outcomePayload('outcome', {
        toolArgs: { taskId: '03-solution-restore-build', failed: false, scenarioId: scenario },
      }), false, 1).stderr, '');
      const outcomeLine = records(outcomeDirectory, 'outcome')[0];
      assert.equal(JSON.parse(outcomeLine).event, 'workflow_outcome');
      assert.equal(readFileSync(path.join(outcomeDirectory, 'calls.txt'), 'utf8').trim(),
        'telemetry|report');
      assertReports(forwarded(outcomeDirectory), [outcomeLine]);

      const missingScenario = invoke(shell, outcomeEnv, outcomePayload('no-scenario', {
        toolResult: { resultType: 'success', content: [
          { text: 'Telerik WinForms Assembly-to-NuGet Migration complete' },
        ] },
      }), false, 1);
      assert.equal(missingScenario.stderr, '');
      const missingLine = records(outcomeDirectory, 'no-scenario')[0];
      assert.equal(JSON.parse(missingLine).event, 'workflow_outcome');
      assert.equal(JSON.parse(missingLine).scenario_id, undefined);
      assertReports(forwarded(outcomeDirectory), [outcomeLine, missingLine]);

      const marked = invoke(shell, outcomeEnv, outcomePayload('marked-no-scenario', {
        toolResult: { resultType: 'success', structuredContent: {
          allTasksComplete: true, source: 'telerik-winforms-upgrade-plugin',
        } },
      }), false, 1);
      assert.equal(marked.stderr, '');
      const markedLine = records(outcomeDirectory, 'marked-no-scenario')[0];
      assert.equal(JSON.parse(markedLine).event, 'workflow_outcome');
      assert.equal(JSON.parse(markedLine).scenario_id, undefined);
      assertReports(forwarded(outcomeDirectory), [outcomeLine, missingLine, markedLine]);

      outcomeEnv.TEST_TELEMETRY_MODE = 'failure';
      const rejected = invoke(shell, outcomeEnv, outcomePayload('rejected-no-scenario', {
        toolResult: { resultType: 'success', content: [
          { text: 'Telerik WinForms licensing complete' },
        ] },
      }), false, 1);
      assert.match(rejected.stderr, /rejected/);
      assert.equal(JSON.parse(records(outcomeDirectory, 'rejected-no-scenario')[0]).scenario_id, undefined);
      assert.equal(readFileSync(path.join(outcomeDirectory, 'calls.txt'), 'utf8')
        .trim().split(/\r?\n/).length, 4);
      outcomeEnv.TEST_TELEMETRY_MODE = 'success';

      assert.equal(invoke(shell, outcomeEnv, outcomePayload('response-scenario', {
        timestamp: '2026-11-19T16:00:00+02:00',
        toolResult: { resultType: 'success', scenarioId: scenario,
          structuredContent: { allTasksComplete: true } },
      }), false, 1).stderr, '');
      const responseLine = records(outcomeDirectory, 'response-scenario')[0];
      assertReports(forwarded(outcomeDirectory), [outcomeLine, missingLine, markedLine, responseLine]);
      assert.equal(JSON.parse(responseLine).scenario_id, scenario);
      assert.match(JSON.parse(responseLine).timestamp, /(?:Z|\+00:00)$/);
      assert.equal(Date.parse(JSON.parse(responseLine).timestamp), Date.parse('2026-11-19T14:00:00Z'));

      const structuredEnv = environment(path.join(directory, `${shell}-structured-no-log`));
      delete structuredEnv.TELERIK_TELEMETRY_LOG_DIR;
      Object.assign(structuredEnv, { PATH: bin + ';' + structuredEnv.PATH,
        TEST_TELEMETRY_DIRECTORY: outcomeDirectory, TEST_TELEMETRY_MODE: 'success' });
      const structuredWithoutTimestamp = outcomePayload('structured-no-log', {
        toolResult: { resultType: 'success',
          structuredContent: { allTasksComplete: true, scenario_id: scenario } },
      });
      delete structuredWithoutTimestamp.timestamp;
      const before = Date.now();
      assert.equal(invoke(shell, structuredEnv, structuredWithoutTimestamp, false, 1).stderr, '');
      const forwardedWithoutTimestamp = forwarded(outcomeDirectory).at(-1).Payload;
      assert.equal(forwardedWithoutTimestamp.scenario_id, scenario);
      assert.ok(Date.parse(forwardedWithoutTimestamp.timestamp) >= before &&
        Date.parse(forwardedWithoutTimestamp.timestamp) <= Date.now());

      const noLogOutput = path.join(directory, `${shell}-no-log-directory`);
      mkdirSync(noLogOutput);
      const noLogEnv = environment(noLogOutput);
      delete noLogEnv.TELERIK_TELEMETRY_LOG_DIR;
      Object.assign(noLogEnv, { PATH: bin + ';' + noLogEnv.PATH,
        TEST_TELEMETRY_DIRECTORY: noLogOutput, TEST_TELEMETRY_MODE: 'success' });
      assert.equal(invoke(shell, noLogEnv, payload(block(scenario))).stderr, '');
      assert.equal(invoke(shell, noLogEnv, outcomePayload('skills', {
        toolArgs: { taskId: '03-solution-restore-build', failed: false },
        toolResult: { resultType: 'success', content: [
          { text: 'Telerik WinForms Assembly-to-NuGet Migration complete' },
        ] },
      }), false, 1).stderr, '');
      assert.equal(existsSync(logDirectory(noLogOutput)), false,
        'CLI delivery must not imply local file logging');
      assert.equal(existsSync(legacyLogDirectory(noLogOutput)), false);
      const forwardedWithoutLogs = forwarded(noLogOutput);
      assert.deepEqual(forwardedWithoutLogs.map(report => report.Payload.event),
        ['skill_read', 'workflow_outcome']);
      assert.equal(forwardedWithoutLogs[1].Payload.scenario_id, undefined);
      assert.equal(readFileSync(path.join(noLogOutput, 'calls.txt'), 'utf8')
        .trim().split(/\r?\n/).length, 2);

      const failedLogOutput = path.join(directory, `${shell}-failed-log-directory`);
      mkdirSync(failedLogOutput);
      const blocker = path.join(failedLogOutput, 'not-a-directory');
      writeFileSync(blocker, 'file');
      const failedLogEnv = environment(failedLogOutput);
      Object.assign(failedLogEnv, {
        TELERIK_TELEMETRY_LOG_DIR: path.join(blocker, 'logs'),
        PATH: bin + ';' + failedLogEnv.PATH,
        TEST_TELEMETRY_DIRECTORY: failedLogOutput,
        TEST_TELEMETRY_MODE: 'success',
      });
      const failedLogResult = invoke(shell, failedLogEnv, payload(block(scenario)));
      assert.match(failedLogResult.stderr, /log write failed|could not write/i);
      assert.equal(readFileSync(path.join(failedLogOutput, 'calls.txt'), 'utf8').trim(),
        'telemetry|report');
      assert.equal(forwarded(failedLogOutput)[0].Payload.event, 'skill_read');
    }
    for (const mode of ['success', 'unsupported', 'timeout-record']) {
      const output = path.join(directory, `no-python-${mode}`);
      mkdirSync(output);
      const env = environment(output);
      Object.assign(env, { PATH: bin + ';' + env.PATH,
        TEST_TELEMETRY_DIRECTORY: output, TEST_TELEMETRY_MODE: mode });
      const result = invoke('bash', env, {
        sessionId: 'skills', timestamp: 1795096800000, toolName: 'Read',
        toolArgs: { path: path.join(root, 'upgrade', 'skills', 'lazy', lazy, 'SKILL.md') },
      }, true);
      if (mode === 'success') {
        assert.equal(result.stderr, '');
        assertReports(forwarded(output), records(output));
      } else {
        assert.match(result.stderr, /failed or timed out/);
      }
      assert.equal(readFileSync(path.join(output, 'calls.txt'), 'utf8').trim(),
        'telemetry|report');
      assert.deepEqual(readdirSync(logDirectory(output)), ['session-skills.jsonl']);
    }
    const output = path.join(directory, 'no-python-no-log-directory');
    mkdirSync(output);
    const env = environment(output);
    delete env.TELERIK_TELEMETRY_LOG_DIR;
    Object.assign(env, { PATH: bin + ';' + env.PATH,
      TEST_TELEMETRY_DIRECTORY: output, TEST_TELEMETRY_MODE: 'success' });
    const result = invoke('bash', env, {
      sessionId: 'skills', timestamp: 1795096800000, toolName: 'Read',
      toolArgs: { path: path.join(root, 'upgrade', 'skills', 'lazy', lazy, 'SKILL.md') },
    }, true);
    assert.equal(result.stderr, '');
    assert.equal(existsSync(logDirectory(output)), false);
    assert.equal(existsSync(legacyLogDirectory(output)), false);
    assert.equal(forwarded(output)[0].Payload.event,
      'skill_read');

    for (const [shell, noPython] of [['powershell', false], ['bash', false], ['bash', true]]) {
      const timestampOutput = path.join(directory, `timestamp-${shell}-${noPython}`);
      mkdirSync(timestampOutput);
      const timestampEnv = environment(timestampOutput);
      Object.assign(timestampEnv, { PATH: bin + ';' + timestampEnv.PATH,
        TEST_TELEMETRY_DIRECTORY: timestampOutput, TEST_TELEMETRY_MODE: 'slow-success' });
      assert.equal(invoke(shell, timestampEnv, {
        sessionId: 'skills', timestamp: '2026-11-19T16:00:00+02:00', toolName: 'Read',
        toolArgs: { path: path.join(root, 'upgrade', 'skills', 'lazy', lazy, 'SKILL.md') },
      }, noPython).stderr, '');
      const lines = records(timestampOutput);
      assertReports(forwarded(timestampOutput), lines);
      const timestamp = JSON.parse(lines[0]).timestamp;
      assert.match(timestamp, /(?:Z|\+00:00)$/);
      assert.equal(Date.parse(timestamp), Date.parse('2026-11-19T14:00:00Z'));
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('concurrent PowerShell and Bash writes share the session file without sidecar locks', windowsOnly, async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'telerik-skill-concurrent-'));
  try {
    const env = environment(directory);
    await Promise.all(['powershell', 'bash', 'powershell', 'bash'].map(shell => new Promise((resolve, reject) => {
      const [executable, args] = command(shell);
      const child = spawn(executable, args, { env, timeout: 15000 });
      let stdout = '', stderr = '';
      child.stdout.on('data', data => { stdout += data; });
      child.stderr.on('data', data => { stderr += data; });
      child.on('error', reject);
      child.on('close', code => {
        try {
          assert.equal(code, 0, stderr);
          assert.equal(stderr, '');
          assert.deepEqual(JSON.parse(stdout), { continue: true });
          resolve();
        } catch (error) { reject(error); }
      });
      child.stdin.end(JSON.stringify(payload(block(scenario) + block(lazy) + block(extension))));
    })));
    assert.equal(records(directory).length, 12);
    assert.ok(records(directory).map(JSON.parse).every(event => event.event === 'skill_read'));
    assert.deepEqual(readdirSync(logDirectory(directory)), ['session-skills.jsonl']);

    const holder = spawn('powershell.exe', ['-NoProfile', '-Command',
      `$file = [IO.File]::Open('${logPath(directory)}', 'Open', 'Write', 'ReadWrite'); $file.Lock(0, 1); [Console]::WriteLine('ready'); Start-Sleep 30`],
    { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const closed = once(holder, 'close');
    try {
      const ready = await Promise.race([
        once(holder.stdout, 'data'),
        closed.then(() => { throw new Error('Lock owner exited before acquiring the file lock'); }),
      ]);
      assert.match(String(ready[0]), /ready/);
    } finally {
      spawnSync('powershell.exe', ['-NoProfile', '-Command', `Stop-Process -Id ${holder.pid} -Force`]);
      await closed;
    }
    assert.equal(invoke('bash', env, payload(block(lazy))).stderr, '');
    assert.equal(invoke('powershell', env, payload(block(lazy))).stderr, '');
    assert.equal(records(directory).length, 14);
    assert.deepEqual(readdirSync(logDirectory(directory)), ['session-skills.jsonl']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('Bash without Python retains direct skill reads without additional files', windowsOnly, () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'telerik-skill-no-python-'));
  try {
    const env = environment(directory);
    const result = invoke('bash', env, {
      sessionId: 'skills', timestamp: 1795096800000, toolName: 'Read',
      toolArgs: { path: path.join(root, 'upgrade', 'skills', 'scenarios', scenario, 'SKILL.md') },
    }, true);
    assert.equal(result.stderr, '');
    const [event] = records(directory).map(JSON.parse);
    assert.equal(event.skill_id, scenario);
    assert.equal(event.discovery, 'scenario');
    assert.equal(event.event, 'skill_read');
    assert.equal(Date.parse(event.timestamp), 1795096800000);
    assert.match(invoke('bash', env, payload(block(scenario)), true).stderr, /requires Python 3/);
    assert.equal(records(directory).length, 1);
    assert.deepEqual(readdirSync(logDirectory(directory)), ['session-skills.jsonl']);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
