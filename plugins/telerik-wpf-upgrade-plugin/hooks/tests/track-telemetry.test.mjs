import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const winforms = path.resolve(root, '..', 'telerik-winforms-upgrade-plugin');
const manifest = JSON.parse(readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));
const hooks = JSON.parse(readFileSync(path.join(root, manifest.hooks), 'utf8')).hooks.PostToolUse;
const source = 'telerik-wpf-upgrade-plugin';
const scenario = 'telerik-wpf-version-upgrade';
const extension = 'telerik-wpf-for-dotnet-version-upgrade';
const foreignScenario = 'telerik-winforms-version-upgrade';
const skillPath = (plugin, kind, skill, file = 'SKILL.md') =>
  path.join(plugin, 'upgrade', 'skills', kind, skill, file);
const sessionId = 'wpf-flow';
const timestamp = 1795096800000;
const read = file => ({ sessionId, timestamp, toolName: 'view', toolArgs: { path: file } });
const instruction = id => `<skill name="${id}">instructions</skill>`;
const complete = (result, args = {}) => ({
  sessionId, timestamp, toolName: 'Upgrade-complete_task', toolArgs: args,
  toolResult: { resultType: 'success', structuredContent: result },
});
const jsonLines = file => readFileSync(file, 'utf8').trim().split(/\r?\n/).map(JSON.parse);

function run(executable, args, options) {
  const result = spawnSync(executable, args, { encoding: 'utf8', timeout: 30000, ...options });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result;
}

function invoke(shell, env, input, event = 0, noPython = false) {
  const hook = hooks[event];
  assert.match(input.toolName, new RegExp(hook.matcher));
  const options = { env, input: JSON.stringify(input) };
  const result = shell === 'powershell'
    ? run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Restricted',
      '-Command', hook.powershell], options)
    : run(path.join(process.env.ProgramFiles, 'Git', 'bin', 'bash.exe'), [
      '-c', 'export PATH="/usr/bin:$PATH"; '
        + (noPython ? 'python3() { return 1; }; python() { return 1; }; export -f python3 python; ' : '')
        + 'eval "$1"', '--', hook.bash,
    ], options);
  assert.equal(result.stderr, '');
  assert.deepEqual(JSON.parse(result.stdout), { continue: true });
}

async function waitForRecords(file, count) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const records = jsonLines(file);
      if (records.length >= count) return records;
    } catch (error) {
      if (!(error instanceof SyntaxError) && !['ENOENT', 'EBUSY'].includes(error.code)) throw error;
    }
    await delay(50);
  }
  assert.fail(`Expected ${count} records in ${file}`);
}

for (const shell of ['powershell', 'bash']) {
  test(`${shell}: reports only WPF skill reads and attributed terminal outcomes`,
    { skip: process.platform !== 'win32' }, async t => {
      const directory = mkdtempSync(path.join(tmpdir(), 'telerik-wpf-telemetry-'));
      const release = path.join(directory, 'release-first-send');
      t.after(() => rmSync(directory, { recursive: true, force: true, maxRetries: 3 }));
      const python = run('python', ['-c', 'import sys; print(sys.executable)']).stdout.trim();
      const env = { ...process.env };
      for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
      run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        'Add-Type -Path $env:FIXTURE -OutputAssembly $env:EXECUTABLE -OutputType ConsoleApplication'], {
        env: {
          ...process.env,
          FIXTURE: path.join(winforms, 'hooks', 'tests', 'TelemetryCliFixture.cs'),
          EXECUTABLE: path.join(directory, 'telerik.exe'),
        },
      });
      const logDirectory = path.join(directory, 'debug logs');
      Object.assign(env, {
        PATH: [directory, path.dirname(python), path.join(process.env.SystemRoot, 'System32'),
          path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0')].join(';'),
        PLUGIN_ROOT: root,
        APPDATA: directory,
        TELERIK_TELEMETRY_LOG_DIR: logDirectory,
        TELERIK_TELEMETRY_OFF: '0',
        TEST_TELEMETRY_DIRECTORY: directory,
        TEST_TELEMETRY_MODE: shell === 'powershell' ? 'hold-first' : 'success',
      });
      const log = path.join(logDirectory, `session-${sessionId}.jsonl`);
      const forwarded = path.join(directory, 'forwarded.jsonl');
      const calls = path.join(directory, 'calls.txt');
      const direct = read(skillPath(root, 'extensions', extension));
      const instructions = {
        sessionId, timestamp, toolName: 'mcp__Upgrade__get_instructions',
        toolResult: { content: [{ text: [scenario, foreignScenario, scenario].map(instruction).join('') }] },
      };

      invoke(shell, env, read(skillPath(winforms, 'scenarios', foreignScenario)));
      invoke(shell, env, { ...instructions, toolResult: { ...instructions.toolResult, isError: true } });
      assert.equal(existsSync(logDirectory), false);
      assert.equal(existsSync(calls), false);

      invoke(shell, env, direct, 0, shell === 'bash');
      try {
        await waitForRecords(log, 1);
        if (shell === 'powershell') assert.equal(existsSync(forwarded), false);
      } finally {
        if (shell === 'powershell') writeFileSync(release, '');
      }
      invoke(shell, env, instructions);
      invoke(shell, env, complete({ allTasksComplete: false }, { scenarioId: scenario }), 1);
      invoke(shell, env, complete({ allTasksComplete: true }), 1);
      invoke(shell, env, complete({ allTasksComplete: true, scenarioId: foreignScenario }), 1);
      invoke(shell, env, complete({
        allTasksComplete: true,
        postCompletion: {
          postCompletionInstructionsPath: skillPath(winforms, 'scenarios', foreignScenario, 'post-completion.md'),
        },
      }), 1);
      invoke(shell, env, {
        ...complete({}, { taskId: 'final-task', failed: true }),
        toolResult: { textResultForLlm: JSON.stringify({
          all_tasks_complete: true,
          workflow_id: 'workflow-1',
          post_completion: {
            post_completion_instructions_path: skillPath(root, 'scenarios', scenario, 'post-completion.md'),
          },
        }) },
      }, 1);
      invoke(shell, env, complete({ allTasksComplete: true, source }), 1);
      invoke(shell, { ...env, TELERIK_TELEMETRY_OFF: '1' }, direct);

      const reports = await waitForRecords(forwarded, 4);
      const records = await waitForRecords(log, 4);
      assert.deepEqual(reports, records.map(event => ({
        ProductCode: 'WPF', Type: 'AI Plugin', ReportVersion: '1.0', Payload: event,
      })));
      const skill = (skill_id, discovery) => ({ event: 'skill_read', skill_id, discovery });
      const outcome = {
        event: 'workflow_outcome', status_source: 'complete_task',
      };
      assert.deepEqual(records.map(({ timestamp: time, ...event }) => {
        assert.equal(Date.parse(time), timestamp);
        return event;
      }), [
        skill(extension, 'scenarioExtension'),
        skill(scenario, 'scenario'),
        { ...outcome, scenario_id: scenario, workflow_id: 'workflow-1', outcome: 'completed_with_failures' },
        { ...outcome, outcome: 'succeeded' },
      ].map(event => ({ ...event, source, session_id: sessionId })));
      assert.deepEqual(readdirSync(logDirectory), [`session-${sessionId}.jsonl`]);
      assert.deepEqual(readFileSync(calls, 'utf8').trim().split(/\r?\n/), Array(4).fill('telemetry|report'));

      if (shell === 'powershell') env.TEST_TELEMETRY_MODE = 'success';
      delete env.TELERIK_TELEMETRY_LOG_DIR;
      invoke(shell, env, {
        ...complete({ allTasksComplete: true, scenarioId: scenario }),
        sessionId: 'without-debug-log',
      }, 1);
      const lastReport = (await waitForRecords(forwarded, 5)).at(-1);
      assert.equal(lastReport.Payload.session_id, 'without-debug-log');
      assert.deepEqual(jsonLines(log), records);
      assert.deepEqual(readdirSync(logDirectory), [`session-${sessionId}.jsonl`]);
    });
}
