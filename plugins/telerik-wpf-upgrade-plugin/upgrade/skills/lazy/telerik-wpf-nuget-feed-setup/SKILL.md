---
name: telerik-wpf-nuget-feed-setup
description: >
  Determine which NuGet feed can resolve Telerik UI for WPF packages for
  a given version, inspect existing NuGet configuration, validate that the
  feed actually resolves Telerik packages, and guide the user through
  Telerik NuGet server setup when required. Never handles or stores
  credentials.
metadata:
  discovery: lazy
  importance: high
  traits: .NET|CSharp|VisualBasic|DotNetCore|WPF
---

# Telerik WPF NuGet Feed Setup

Determine, validate, and — only when needed — help configure the NuGet feed a
Telerik UI for WPF package restore depends on.

## Step 1: Determine the Required Feed

Use the calling scenario's **candidate target UI version**, not the
installed source version when an upgrade is planned. For a reference-only
migration, keep the detected version. Resolve the actual package IDs with
`telerik-wpf-assembly-mapping` for the detected Xaml/NoXaml flavor and
resulting TFM before probing. Preserve independent versions for
flavor-neutral dependencies resolved from the UI package metadata.

- **Telerik version `2026.3.812` or later** → packages are available on
  [NuGet.org](https://www.nuget.org/); no special configuration is expected.
- **Telerik version before `2026.3.812`** → the Telerik NuGet server
  (`https://nuget.telerik.com/v3/index.json`) is required.

An unresolved release family such as `2024.4.x` is a provisional candidate,
not an exact version that has passed validation. Use the UI package version
for this feed decision, not a flavor-neutral Document Processing version;
verify those dependencies on their applicable sources too. A solution with
projects on different Telerik versions may need both feeds configured.

## Step 2: Inspect Existing Configuration

- Look for a `nuget.config`/`NuGet.Config` at the solution root, or any
  parent directory above it (project/solution-level scope).
- Inspect the global configuration: `%AppData%\NuGet\NuGet.Config` (Windows)
  or `~/.nuget/NuGet/NuGet.Config` (Mac/Linux).
- Enumerate every configured source, regardless of where it's defined:
  ```
  dotnet nuget list source
  ```

## Step 3: Validate Resolution

For **both feeds**, check that the source is enabled, then verify every
mapped package ID at its **exact candidate version**, including required
theme and flavor-neutral packages. Read the source's NuGet v3 service index
and its advertised registration or PackageBaseAddress metadata to confirm
those ID/version pairs exist. Use the candidate's package
framework/dependency metadata, not a newer release's map alone, to confirm
the required assets and dependencies for the resulting TFM.

Probe the matching flavor: `Telerik.Windows.Controls.for.Wpf.Xaml` is not
interchangeable with `Telerik.Windows.Controls.for.Wpf`. A registered/enabled
source or a generic package search alone is never sufficient, including on
NuGet.org; finding a different version or flavor does not validate the plan.

Record one status with the checked sources, IDs, versions, and evidence:
- `available`: the complete exact package set and target assets were verified.
- `unverified`: shell/network capability, an exact version, or required
  metadata is missing; record the reason and pending checks.
- `auth-required`: an actual request failed authentication.
- `unreachable`: an actual request failed to reach the source.
- `not-found`: a reachable, authenticated source has no required ID/version.

If this worker cannot run the checks, hand `unverified` and the pending
checks to the host's shell/network-capable pre-edit preflight. Do not infer
an authentication failure or demand credentials merely from a missing tool.
Do not install packages or edit project files until status is `available`.

## Step 4: Setup Guidance (Telerik NuGet Server Only)

When the Telerik NuGet server is required and not yet working, tell the user
explicitly **why**: their Telerik version predates `2026.3.812`, so NuGet.org
does not carry it.

- **Package source name**: any descriptive name (e.g. "Telerik NuGet Feed")
- **Package source URL**: `https://nuget.telerik.com/v3/index.json`
- **Authentication**: username `api-key`, password = their generated Telerik
  NuGet API key from the Telerik account **API Keys** page
  (<https://www.telerik.com/account/downloads/api-keys>)

**Never enter, fabricate, guess, or store the key on the user's behalf.**
Instruct the user to supply it themselves, and prefer the
environment-variable pattern over an inline credential: a `NuGet.Config`
`<packageSourceCredentials>` entry whose `ClearTextPassword` value is an
environment-variable placeholder (e.g. `%TELERIK_NUGET_API_KEY%`) rather than
the literal key, so the key is never written to a file that could reach
source control.

Reference for CI/CLI-specific setup:
<https://docs.telerik.com/devtools/wpf/installation/manual-setup-guides/nuget/nuget-keys>

## Step 5: Report

State the candidate/exact versions, mapped package set, flavor and resulting
TFM, required sources and their configuration, `feedStatus`, evidence, and
pending validation or user action. Keep an unverified candidate provisional;
only a completed check establishes that it is unavailable.

## Notes

- Detection and validation are read-only and safe to re-run at any time.
- Adding a package source that already exists should be a no-op — check
  first with `dotnet nuget list source` rather than adding a duplicate.
