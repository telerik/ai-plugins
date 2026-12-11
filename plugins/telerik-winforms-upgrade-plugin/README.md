# Telerik WinForms Upgrade Plugin

Copilot CLI plugin that integrates with the Microsoft Upgrade Agent to modernize
WinForms applications using Telerik UI for WinForms.

## Microsoft Upgrade Agent Resources

This plugin extends Microsoft's Upgrade Agent. These references cover the host
plugin, setup, samples, and instruction-authoring guidance:

- [Microsoft Upgrade Agent plugin repository](https://github.com/microsoft/upgrade-agent-plugins)
- [Upgrade Agent samples documentation](https://github.com/microsoft/upgrade-agent-samples/tree/ap/AddInitialSamples/docs)
- [Instruction size and token budget guidelines](https://github.com/microsoft/upgrade-agent-samples/blob/ap/AddInitialSamples/docs/07-instruction-size-and-tokens.md)
- [GitHub Copilot upgrade online docs](https://learn.microsoft.com/en-us/dotnet/core/porting/github-copilot-upgrade/overview)

## Prerequisites

- [GitHub Copilot CLI](https://docs.github.com/en/copilot) with Upgrade Agent support
- A [Telerik user account](https://www.telerik.com/account/) with an active
  [DevCraft or Telerik UI for WinForms license](https://www.telerik.com/purchase/individual/winforms.aspx)
  (or a [free trial](https://www.telerik.com/try/ui-for-winforms))
- [.NET 8](https://dotnet.microsoft.com/en-us/download) or later — required to run
  the `Telerik.WinForms.MCP` tool server (the target application can be on any
  supported .NET version, including .NET Framework)

## Installation

Add the `telerik/ai-plugins` marketplace, then install the plugin.

**GitHub Copilot CLI**
```bash
copilot plugin marketplace add telerik/ai-plugins
copilot plugin install telerik-winforms-upgrade-plugin@telerik-ai-plugins
```

### Skill-read and workflow-outcome telemetry

The plugin records `skill_read` events and one `workflow_outcome` event when a
workflow reaches an explicit terminal completion signal. It does not record
individual task results. Local JSONL logging is opt-in. Set
`TELERIK_TELEMETRY_LOG_DIR` to the directory where session logs should be
written; each session is written to:

```text
<TELERIK_TELEMETRY_LOG_DIR>\session-<session-id>.jsonl
```

If `TELERIK_TELEMETRY_LOG_DIR` is unset or empty, no log directory or file is
created. Recognized events are still submitted to Telerik.CLI when it is
available.

The local event contract is defined in
[telemetry-events.schema.json](./hooks/telemetry-events.schema.json). Each JSONL
line must validate as exactly one of its two event types.

Each UTF-8 line is one JSON event. A skill-read event looks like:

```json
{"event":"skill_read","timestamp":"2026-01-01T10:00:00Z","session_id":"example","skill_id":"telerik-winforms-control-conversion","discovery":"scenario","source":"telerik-winforms-upgrade-plugin"}
```

The skill-read `PostToolUse` hook recognizes direct `SKILL.md` reads through `read_file`,
`view`, or `Read`, and successful Upgrade MCP `get_instructions` responses.
Returned `<skill>` and `<scenario_extension>` blocks must match this plugin's
installed skill metadata; a query without returned instructions is not a read.
Multiple returned skills are recorded individually, with duplicate IDs within
one response recorded once. CamelCase and snake_case host payloads are supported.
Unrelated tools, Microsoft/WPF skills, and failed instruction responses are ignored.
`discovery` retains the skill's declared value (for example `scenario`,
`scenarioExtension`, or `lazy`).

The workflow hook only examines `Upgrade-complete_task` responses. It emits
`workflow_outcome` when the response explicitly reports all tasks complete or
includes the plugin's final migration/conversion completion message. When the
scenario can be identified from the tool arguments, response (including
`structuredContent`), or configured session log, it is included as
`scenario_id`. Without a scenario, a final Telerik WinForms completion message
or an explicit `source: telerik-winforms-upgrade-plugin` in the response can
still produce and submit an event without that field. Older CLI versions that
require `scenario_id` reject such events; the hook reports the rejection.
The hook uses explicit outcome/failure fields when present;
otherwise, an explicit terminal signal with no reported failures is recorded as
`succeeded`. `workflow_id` is included when available. It does not infer task
counts or persist per-task state.

Installed plugin hooks are merged into the host's hooks, so the scripts filter
unrelated activity before creating any log files. See GitHub's
[hook locations reference](https://docs.github.com/en/copilot/reference/hooks-reference#hooks-locations).
There are no session-start/end or per-task events, pending queues, capability
caches, marker files, or diagnostic log files. Historical logs and sidecar
files from older versions are not replayed, rewritten, or deleted.

The implementation consists of three scripts:

- `track-telemetry.ps1`: self-contained PowerShell collector and CLI sender.
- `track-telemetry.sh`: Bash entry point, with direct-read fallback without Python.
- `track-telemetry.py`: Python 3 collector and CLI sender used by Bash.

Only the referenced skills' frontmatter is read, not the entire skill catalog.
PowerShell and Python serialize concurrent appends with a short file lock on
the session log itself, which releases automatically on process exit. No separate
lock files are created. PowerShell does not require Python. Without Python 3,
Bash reports that MCP skill/outcome detection is unavailable; direct reads are
still submitted to the CLI and logged only when `TELERIK_TELEMETRY_LOG_DIR` is set.

If `TELERIK_TELEMETRY_LOG_DIR` is set, records are appended locally before CLI
submission. A log write failure is reported but does not prevent the CLI attempt.
If `telerik` is available on `PATH`, the hook attempts exactly one invocation
per eligible event, passing a UTF-8 report through stdin:

```text
telerik telemetry report
```

The report wraps the original event, which remains unchanged in the local log:

```json
{"ProductCode":"WF","Type":"AI Plugin","ReportVersion":"1.0","Payload":{"event":"skill_read","timestamp":"2026-01-01T10:00:00Z","session_id":"example","skill_id":"telerik-winforms-control-conversion","discovery":"scenario","source":"telerik-winforms-upgrade-plugin"}}
```

There is **no capability probe or automatic retry**. Unsupported commands and
other failures are reported on stderr; when local logging is enabled, the event
remains in the local log.
CLI output never enters the hook response, which remains `{"continue":true}`.
CLI waits are bounded to 10 seconds per event. Process creation and scheduling add
overhead; a large response with many events and a slow CLI can reach the host's
120-second hook limit. Local records are already saved in that case when
logging is enabled.

The hook itself does not install/update the CLI or send HTTP requests. The CLI
must accept/enqueue events quickly and own any remote delivery and retries.
CLI acceptance does not prove remote delivery.

Set `TELERIK_TELEMETRY_OFF=1` in the host environment to disable both collection
and CLI submission. Existing files are left untouched.

Run the regression tests on Windows with Node.js, Python 3, and Git Bash:

```powershell
node --test .\plugins\telerik-winforms-upgrade-plugin\hooks\tests\track-telemetry.test.mjs
```

The tests use isolated directories and a fake CLI, not live logs or a remote service.

## What It Does

This plugin registers four modernization scenarios. The agent picks the one
that matches the user's intent:

| Scenario | When | What happens |
|----------|------|--------------|
| **telerik-winforms-version-upgrade** | The project already uses Telerik and the user wants a newer Telerik version | Upgrades the Telerik package version, migrates assembly refs to NuGet, sets up licensing, and fixes breaking changes |
| **telerik-winforms-control-conversion** | The user wants standard Microsoft WinForms controls replaced with Telerik equivalents | Installs Telerik, sets up licensing, converts forms one at a time, and applies a Telerik theme |
| **telerik-winforms-assembly-to-nuget** | The user only wants direct Telerik assembly references replaced with NuGet packages, with no version or .NET target change | Detects the current Telerik version and reference style, sets up the right NuGet feed, maps assemblies to packages, and migrates the project |
| **telerik-winforms-licensing** | The user wants Telerik license activation set up, fixed, or migrated | Detects the licensing mechanism, repairs activation, and verifies builds |

`telerik-winforms-version-upgrade` and `telerik-winforms-control-conversion` chain: after an upgrade completes,
the plugin offers control conversion; after a conversion completes, it offers
a version upgrade. `telerik-winforms-assembly-to-nuget` is a standalone, narrower scenario for
when only the reference style needs to change.

### Build gate and warnings

Telerik scenarios do not require a warning-free build. A task passes its build
check with **0 errors and no blocking `TKL*` licensing diagnostics**. Only
warnings that a scenario's own edits introduce, and that have a clear local
fix, are fixed; pre-existing warnings are out of scope. Every warning is
reported as a known issue in the task record and the final summary, never
hidden and never suppressed. Dependency-graph warnings that appear after a
Telerik package is added or upgraded (for example `MSB3277` for a transitive
`System.Net.Http` version conflict on .NET Framework 4.6.2) are reported rather
than fixed, because removing them can mean retargeting the project or changing
other packages, which is the user's decision. The canonical rules are the
**Warning Policy** in `telerik-winforms-migration-verification`; each
scenario's **Build Warnings Policy** section (the section name Microsoft's own
scenarios use to override the host's warning rule) and the workflow-efficiency
extension point to it.

This is guidance, not a host setting: the Microsoft upgrade agent's own
"warning-free" rules cannot be changed from this plugin. The policy therefore
names those rules explicitly and is delivered to the orchestrator (scenario
`SKILL.md`), to workers (the extension's execution scope), and to reviewers
(the extension's review scope).

### .NET version upgrades

Neither scenario changes the project's `<TargetFramework>`. When the user also
wants a different .NET version (.NET Framework → .NET, or .NET 8 → .NET 10), run
the Microsoft `dotnet-version-upgrade` scenario **first** — the resulting .NET
target determines which Telerik versions are available — then run
`telerik-winforms-version-upgrade`.

### Additive concerns

Both scenarios detect and handle:
- **Assembly → NuGet migration** — replaces direct DLL references with the
  `Telerik.UI.for.WinForms.AllControls` NuGet package
- **License activation** — for Q1 2025+ projects, Telerik control NuGet packages
  bring `Telerik.Licensing` transitively so the shared license file activates the application

### Licensing

The Telerik license key is shared between the MCP server and NuGet-based
application activation. `telerik-winforms-control-conversion` and `telerik-winforms-version-upgrade` block on
it because their MCP tool calls need it; `telerik-winforms-assembly-to-nuget` checks for it but
continues without blocking, since its work doesn't call `telerik_*` tools. For
Q1 2025+ projects that use Telerik NuGet packages, `Telerik.Licensing` is a
transitive dependency, so the same key activates the application build
without an explicit package reference. A .NET Framework project that retains
direct Telerik assembly references must install `Telerik.Licensing`
explicitly.

Save the shared license file to `%AppData%\Telerik\telerik-license.txt`, or as
`telerik-license.txt` in the project or solution root, before running a
scenario.

## MCP Server

The plugin uses the [Telerik.WinForms.MCP](https://www.nuget.org/packages/Telerik.WinForms.MCP)
NuGet package, which exposes:

| Tool | What it does |
|------|--------------|
| `telerik_get_migration_plan` | Returns a static migration playbook — workflow, critical rules, anti-patterns |
| `telerik_analyze_project` | Analyzes the **`.csproj`** — target framework, project style, Telerik references. Does *not* enumerate controls. |
| `telerik_convert_file` | Roslyn conversion of one file — **this is where control mapping happens** |
| `telerik_upgrade_assistant` | Breaking-change detection between Telerik versions (via Telerik CLI) |
| `telerik_get_theme_setup` | Telerik theme configuration |
| `telerik_winforms_assistant` | Component API guidance |

These run server-side against your project — analysis works on a project with no
Telerik reference at all. Path arguments are elicited from you if the agent
passes one that can't be resolved.

`telerik_upgrade_assistant` additionally requires the Telerik CLI:

```bash
dotnet tool install --global Telerik.CLI
```
## Skills

### Scenarios

| Skill | Purpose |
|-------|---------|
| `telerik-winforms-version-upgrade` | Upgrade the Telerik UI for WinForms version with breaking-changes detection |
| `telerik-winforms-control-conversion` | Convert Microsoft WinForms controls to Telerik equivalents |
| `telerik-winforms-assembly-to-nuget` | Migrate direct Telerik assembly references to NuGet packages, with no version or .NET target change |
| `telerik-winforms-licensing` | Set up, fix, or migrate Telerik license activation |

### Lazy (loaded on demand)

| Skill | Purpose |
|-------|---------|
| `telerik-winforms-breaking-changes` | Detect and fix breaking changes via `telerik_upgrade_assistant` |
| `telerik-winforms-dependency-management` | NuGet package management and assembly→NuGet migration |
| `telerik-winforms-license-detection` | Read-only detection of the current Telerik licensing mechanism, artifacts, and entry-point shape |
| `telerik-winforms-license-key-setup` | Obtain and place a license key for the recommended NuGet-based path, or the script-key path |
| `telerik-winforms-license-plugin-hosts` | Set up or fix licensing for add-in/plugin (hybrid) and OpenEdge (script-key-only) hosts with no standard entry point |
| `telerik-winforms-license-nuget-migration` | Convert a project from script-key licensing to the NuGet-based `Telerik.Licensing` model |
| `telerik-winforms-license-diagnostics` | Map licensing symptoms and `TKL*` codes to causes and fixes |
| `telerik-winforms-license-verification` | Build and confirm a licensing setup actually activates |
| `telerik-winforms-conversion` | Convert MS WinForms controls to Telerik equivalents, one class pair at a time |
| `telerik-winforms-component-guidance` | Component API help via `telerik_winforms_assistant` |
| `telerik-winforms-reference-detection` | Detect a project's current Telerik version and reference style (assembly / NuGet / packages.config) |
| `telerik-winforms-nuget-feed-setup` | Determine, validate, and set up the NuGet feed needed for a given Telerik version |
| `telerik-winforms-assembly-mapping` | Map Telerik assembly references to their owning NuGet packages |
| `telerik-winforms-reference-migration` | Edit a project file to replace assembly references with PackageReference |
| `telerik-winforms-reference-retargeting` | Retarget direct assembly references to a new Telerik version without changing the delivery method |
| `telerik-winforms-migration-verification` | Restore, build, and report after a reference migration; owns the build gate and Warning Policy for all Telerik scenarios |

### Scenario Extensions (injected into host scenarios)

These never appear as user-selectable scenarios. They attach Telerik-specific
rules to the Microsoft `dotnet-*` scenarios the host already owns, reusing the
same lazy skills above rather than duplicating the migration mechanics.

| Skill | Extends | Purpose |
|-------|---------|---------|
| `telerik-for-dotnet-framework-upgrade` | `dotnet-framework-version-upgrade` | Verify Telerik still supports net481; offer, never force, the NuGet migration |
| `telerik-for-dotnet-version-upgrade` | `dotnet-version-upgrade` | Handle both modern→newer-modern and Framework→modern sources; NuGet is offered on the former, standard on the latter |

## Plugin Structure

```
telerik-winforms-upgrade-plugin/
├── .claude-plugin/
│   └── plugin.json
├── hooks.json
├── hooks/
│   └── scripts/
│       ├── track-telemetry.ps1
│       ├── track-telemetry.sh
│       └── track-telemetry.py
├── upgrade-extension.json
├── README.md
└── upgrade/
    └── skills/
        ├── scenarios/
        │   ├── telerik-winforms-version-upgrade/
        │   │   ├── SKILL.md
        │   │   ├── assessment.md
        │   │   ├── planning.md
        │   │   ├── execution.md
        │   │   └── post-completion.md
        │   ├── telerik-winforms-control-conversion/
        │   │   ├── SKILL.md
        │   │   ├── assessment.md
        │   │   ├── planning.md
        │   │   ├── execution.md
        │   │   └── post-completion.md
        │   ├── telerik-winforms-assembly-to-nuget/
        │   │   ├── SKILL.md
        │   │   ├── assessment.md
        │   │   ├── planning.md
        │   │   ├── execution.md
        │   │   └── post-completion.md
        │   └── telerik-winforms-licensing/
        │       ├── SKILL.md
        │       ├── assessment.md
        │       ├── planning.md
        │       ├── execution.md
        │       └── post-completion.md
        ├── lazy/
        │   ├── telerik-winforms-assembly-mapping/
        │   │   ├── SKILL.md
        │   │   └── ref/
        │   │       └── assembly-reference-map.md
        │   ├── telerik-winforms-breaking-changes/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-component-guidance/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-conversion/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-dependency-management/
        │   │   ├── SKILL.md
        │   │   └── ref/
        │   │       └── version-compatibility.md
        │   ├── telerik-winforms-license-detection/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-license-diagnostics/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-license-key-setup/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-license-nuget-migration/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-license-plugin-hosts/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-license-verification/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-migration-verification/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-nuget-feed-setup/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-reference-detection/
        │   │   └── SKILL.md
        │   ├── telerik-winforms-reference-migration/
        │   │   └── SKILL.md
        │   └── telerik-winforms-reference-retargeting/
        │       └── SKILL.md
        └── extensions/
            ├── telerik-for-dotnet-framework-upgrade/
            │   ├── SKILL.md
            │   └── scopes/
            │       ├── assessment.md
            │       ├── planning.md
            │       └── execution.md
            └── telerik-for-dotnet-version-upgrade/
                ├── SKILL.md
                └── scopes/
                    ├── assessment.md
                    ├── planning.md
                    └── execution.md
```
