# Execution — Telerik Rules for the .NET Version Upgrade

If Assessment recorded `Telerik UI for WinForms: not present`, there are no
Telerik tasks in the plan and nothing to execute here — stop immediately.

Otherwise, apply the plan's Telerik tasks inside the host's own execution
flow — do not run these as a separate pass. Skip whichever branch below
doesn't apply to the resolved situation rather than running it as a no-op.

## Version Bump (Either Path, When Required)

Use `telerik-winforms-breaking-changes` (`telerik_upgrade_assistant`) to
detect and fix API-level breaking changes for the new Telerik version. This
applies regardless of whether this is B1 (typically already NuGet, so this
is often the only work needed) or B2 (always migrating) — fix breaking
changes once the final NuGet-based version is in place.

## Mandatory NuGet Migration (B2 Always; B1 When Assembly References Are Found)

Control-reference migration is mandatory, but application licensing follows
the decision below rather than an unconditional script-key conversion.

Before any project edits, resolve the candidate's minimal package set with
`telerik-winforms-assembly-mapping`, then verify its exact IDs, versions,
and target assets with `telerik-winforms-nuget-feed-setup`. If assessment
recorded `feedStatus: unverified`, a shell/network-capable worker must
complete that preflight. Do not infer failed authentication from missing
capability; return pending checks to the host if this worker cannot run them.
Proceed only with `feedStatus: available`, in this order:

`telerik-winforms-reference-migration` (removes assembly references and
`packages.config` entries, adds `PackageReference`) → the applicable
**Licensing Decision** → `telerik-winforms-migration-verification`.

**Never invoke `telerik-winforms-reference-retargeting` from this
extension** — on either path, there is no assembly-reference outcome to
retarget into; that skill's fallback has no home here.

If any step reports it cannot complete — no obtainable version, an assembly
with no mapping, a feed that won't resolve — **stop and report**, including
the designer-support consequence (no Telerik design-time support in Visual
Studio) of not completing the migration. Do not leave the project on
assembly references and do not leave it partially migrated (mixed delivery
method, or NuGet packages without resolving applicable licensing).

## Licensing Decision (Both Paths)

Decide from the **resolved target Telerik version**, not just the old
project's `licenseRequired` result. Record the planned action and any
required consent before edits, using `telerik-winforms-license-detection`
for the existing artifacts/host shape; re-evaluate after target references
are in place.

- **Before Q1 2025 (`2025.1.x`)**: application activation is
  `not-applicable`. Do not add `Telerik.Licensing`, require an application
  key, or invoke script-key migration just because control references move
  to NuGet. The Telerik MCP server's own license prerequisite is separate
  and still applies when its tools are used.
- **Q1 2025+ with `none` or incomplete activation**: use
  `telerik-winforms-license-key-setup`; use license diagnostics for invalid
  activation. Do not invoke the script-key migration skill without a script
  key. Confirm the target packages' actual licensing dependency rather than
  assuming every historical NuGet package includes it.
- **Q1 2025+ with `script-key`**: recommend
  `telerik-winforms-license-nuget-migration`, and invoke it only after
  explicit consent is recorded. If consent is missing, return the decision
  to the host; do not infer consent from mandatory control-reference
  migration. If declined, preserve the supported script-key mechanism and
  verify it for the target rather than silently deleting it.
- **Q1 2025+ with `nuget-file` or `nuget-envvar`**: verify using
  `telerik-winforms-license-verification`; do not re-run script-key migration.
- **Add-in/plugin hosts, including `hybrid-manual-registration`**: follow
  `telerik-winforms-license-plugin-hosts` and preserve the required
  `EvidenceAttribute` and manual `Register()` call. OpenEdge cannot use
  NuGet; report that incompatibility rather than forcing migration.

Remove this product's obsolete `EvidenceAttribute` only as part of an
approved migration that no longer needs it; preserve other products' keys
and host-required registration. For Q1 2025+ targets, verify application
activation with the target packages. Package presence or the MCP preflight
alone does not prove activation.

## Either Path

Finish with `telerik-winforms-migration-verification`, which also confirms
the resolved Telerik version and delivery method match what was planned.
Report which situation (B1/B2) applied, which path was taken, and why — as
part of the host's own execution reporting, not a separate summary.
