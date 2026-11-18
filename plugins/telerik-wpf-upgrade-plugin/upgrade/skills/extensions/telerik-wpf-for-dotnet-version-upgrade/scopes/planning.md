# Planning — Telerik Rules for the .NET Version Upgrade

If Assessment recorded `Telerik UI for WPF: not present`, contribute
nothing here — stop immediately. Do not re-inspect the project; rely on the
Assessment record.

Otherwise, contribute Telerik-specific tasks. Read the recorded situation
(B1/B2) from assessment first — the two branches share every underlying
skill and differ only in how often each one actually needs the NuGet
migration: B2 always does; B1 normally doesn't, because the project should
already be NuGet-based. Neither branch has an upgrade option for Telerik's
delivery method — whenever assembly references are found, migration is
mandatory on both.

If Assessment recorded a **mixed or unknown flavor**, add no migration task
for the affected projects: report the blocker with every conflicting
reference and ask the user which flavor to converge on. Do not choose one,
and do not migrate part of the references in the meantime.

## Version Decision (Both Paths)

State plainly, as a prominent, early item in the plan — not left implicit or
folded into a later task:
- Current Telerik version, the exact target version (or clearly provisional
  candidate), and why a change is required (if it is).
- That breaking changes are possible at the new version.
- The recorded `feedStatus` and its actual evidence. Never claim the feed
  was confirmed when assessment recorded `unverified`.

If assessment lacked shell/network tools or an exact build, keep the plan's
candidate provisional and make package mapping, exact-version resolution,
and feed validation the host's first shell/network-capable preflight,
before any project edits (including SDK conversion). Planning may finish
with that prerequisite. Do not invent credentials or treat missing
capability as an unavailable package. Only finalize the version after the
exact mapped package set is `available` for the resulting flavor and TFM.

On B2 a version change is near-certain — treat it accordingly rather than as
a late surprise during execution.

## B1 — Modern → Newer Modern

- **Already NuGet, version already supports the target TFM**: nothing to
  add. This is the common case — often the whole contribution is "no action
  needed."
- **Already NuGet, version does not support the target TFM**: add one task —
  a Telerik version bump (`telerik-wpf-breaking-changes` for the API
  impact, `telerik-wpf-reference-migration` for the version string). No
  package-id changes are needed; the project is already on the right
  packages, in its flavor. For NoXaml projects with copied theme XAML, add
  the refresh from the new version's `Themes.Implicit` folder
  (`telerik-wpf-xaml-flavor` Step 4).
- **Unexpected direct assembly references found**: not a legitimate end
  state on modern .NET — add the same mandatory migration tasks described
  under *Mandatory NuGet Migration* below. There is no upgrade option and no
  consent gate for control-reference migration here either; this is the
  rare case where B1 needs the exact work B2 always needs. Licensing consent
  is handled separately below.

## Mandatory NuGet Migration (B2 Always; B1 When Assembly References Are Found)

There is **no delivery-method upgrade option** on either path when assembly
references are present — do not present control-reference migration as a
choice or add a consent gate for it. Licensing consent is separate (item 4).
Do not invoke `telerik-wpf-reference-retargeting` — that skill's "stay on
assembly references" outcome has no home in this extension. Migrating to
NuGet is a required part of reaching a working modern .NET project, exactly
like any other mandatory step the host scenario performs — not a
recommendation, not a question, not opt-in.

State the reason exactly once, in the plan, before any project edits are
made:

> Migrating your direct Telerik assembly references to NuGet packages is
> required, not optional: in modern .NET WPF projects, the Visual Studio
> Toolbox and the Telerik design-time support are available only for
> projects that reference the Telerik NuGet packages, and the packages also
> bring in the third-party dependencies several controls need on .NET
> (`System.Data.OleDb`, `System.Drawing.Common`, `System.ServiceModel.Http`).

Do not repeat this at every later task or in execution reporting — say it
once, here.

**Required plan contributions** (feed into the host's own task list at the
appropriate points; the licensing action in item 4 is conditional):
1. Resolve the minimal package set for the candidate version, flavor and the
   resulting TFM — `telerik-wpf-assembly-mapping`, following
   `telerik-wpf-dependency-management`'s package-selection policy
   (map-driven minimal set by default; the flavor-matching `AllControls`
   only under its own criteria — do not override that policy here). On B2
   this includes the .NET Framework-only replacements of the mapping
   skill's Step 2.
2. Verify the exact mapped IDs, versions, and target assets on the required
   sources — `telerik-wpf-nuget-feed-setup`. Reuse assessment evidence only
   if it covers this package set/version/flavor/TFM. If `unverified`, run
   the capable preflight before edits; confirmed failures follow the
   fallback policy in Assessment, not an assumed credential requirement.
3. Replace `packages.config`/assembly references with `PackageReference` —
   `telerik-wpf-reference-migration` (this also removes the superseded
   assembly references and `packages.config` entries).
4. Resolve application licensing by target release and current mechanism,
   using **Licensing Decision** in `scopes/execution.md`. Pre-Q1-2025
   targets need no application activation. For Q1 2025+ targets, plan setup
   for missing activation, verification for existing NuGet activation, or
   an approved script-key migration. Recommend the latter and record
   explicit consent with the plan; mandatory control-reference migration
   is not itself licensing consent. A declined migration may keep a
   supported script key, and add-in/plugin hosts retain their required
   hybrid registration. Do not require unconditional license-key removal.
5. **NoXaml with copied theme XAML (B2)**: replace the copied files with
   the ones from the `Themes.Implicit\NET` folder of the target version, from
   a folder the user supplies — `telerik-wpf-xaml-flavor` Step 4. On B1 with
   a version change, refresh them from the new version's `Themes.Implicit`
   folder the same way.
6. Fix API-level breaking changes for the resolved version —
   `telerik-wpf-breaking-changes`.
7. Verify — folded into the host's own restore/build verification (see
   Execution), including the NoXaml theming checks.

### If the Migration Cannot Be Completed

If no obtainable Telerik version supports the resulting TFM (assessment
Steps 3–4), a referenced assembly has no mapping and can't be resolved
another way, `Telerik.Windows.Controls.EntityFramework60` is referenced, or
the flavor is mixed, **stop and report** — include the Toolbox and
design-time-support consequence of not completing it. Do not fall back to
leaving assembly references in place, and do not partially migrate (e.g.
migrating some packages but not others, or switching delivery method
without resolving applicable licensing). A blocked migration is a reportable
failure for the user to resolve (e.g. supply Telerik NuGet server
credentials, confirm how to handle an unmapped assembly, decide on the EF 6
code migration, or pick the flavor to converge on) — it is not a reason to
downgrade the outcome to "kept assembly references."

`Telerik.Windows.Documents.Proofing.Dictionaries.En-US` with no .NET
package, and copied theme XAML the user has not yet supplied a folder for,
are reported as open items with their risk — they do not block the rest of
the migration.

## Contribute, Don't Compete

The host scenario is already performing a substantial migration here (TFM
change, project-style migration, package updates). Add Telerik tasks into
its plan at the appropriate points — do not propose a separate Telerik
migration phase that runs outside the host's own task list.
