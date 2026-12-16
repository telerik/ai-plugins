# Migration Tooling and Pitfalls — Kendo UI for Vue

## Additional pitfalls

```yaml
pitfalls:
    vue2_project:
        symptom: A current Kendo UI for Vue version fails to install or run in a Vue 2 project.
        cause: Vue 2 support ended in November 2024 (v6.0.0 lists it as a breaking change).
        resolution: Migrate the project to Vue 3 first, or stay on a version released before the deprecation.

    perpetual_license_version_wall:
        symptom: TKL102 'Your perpetual license is invalid.' after upgrading.
        cause: The product version was released outside the validity period of the perpetual license.
        resolution: Renew and install a new license key, or downgrade to a covered version. Route to kendo-vue-product-licensing.

    skipped_version_compound_errors:
        symptom: Multiple unrelated errors after a multi-major jump.
        cause: Developer upgraded several majors at once, compounding breaking and rendering changes.
        resolution: Roll back and upgrade one major at a time, using 'kendo migrate --from' or the Upgrade Assistant at each boundary.

    rendering_changes_not_checked:
        symptom: Subtle visual or test differences after upgrade despite no API errors.
        cause: Rendering changes are documented separately from breaking changes.
        resolution: Check https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes for the target version.
```

## Upgrade Assistant tool details

```
kendo_upgrade_assistant({
    workingDirectory: "<absolute path to the project root>",
    packageNames: ["@progress/kendo-vue-grid"],   // optional
    skipInstall: true | false,                   // optional
})
```

- `workingDirectory` — absolute path to the project root (required).
- `packageNames` — `@progress/kendo-vue-*` packages to run codemods for. When set, installation is skipped and only codemods run, so the packages must already be installed at the target version. Omit to process all installed Kendo UI packages.
- `skipInstall` — `true` to skip package installation and only run codemods (use after installing the target version manually).

The tool runs `kendo migrate [packageNames] --codemods --force --ai-mode` (adding `--no-install` when `skipInstall` is `true` or `packageNames` is set). It does not pass `--from` or `--to`:

- Without `packageNames` and `skipInstall`, it updates the installed Kendo UI packages to their latest versions.
- To stop at a specific major, first set all `@progress/kendo-vue-*` versions in `package.json` to the target version, run `npm install`, then call the tool with `skipInstall: true`.
- Because `--from` is not passed, instructions from older migrations may be reported again; ignore those already completed.

## Codemod list discrepancy (v10 → v11)

The available-codemods article lists Dropdowns, Grid, Indicators, Layout, Scheduler, and TreeView; the summary table in assisted-migration lists only Grid, Layout, and Scheduler. Prefer the per-package list.

## Theme milestones

```yaml
theme_milestones:
    themes_v14:
        paired_with: Kendo UI for Vue v9.0.0+
        change: >
            The v9.0.0 breaking-changes article notes that the themes moved from the
            13.x to the 14.x line and the docs use the Meridian theme
            (@progress/kendo-theme-meridian).
    themes_v13:
        paired_with: Kendo UI for Vue v8.0.0 – v8.3.0
        change: >
            Paired with the v8.0.0 removal of appearance defaults. Components no longer
            render the size/rounded/fillMode/themeColor classes unless set, and some
            combined classes changed (for example the Badge renders k-badge-<themeColor>
            instead of k-badge-<fillMode>-<themeColor>). See Rendering Changes in 8.0.0.
    themes_v8:
        paired_with: Kendo UI for Vue v5.0.0
        change: >
            v5.0.0 is no longer compatible with Kendo Themes v7. Starting with Kendo
            Themes v8.0.0, the new Color System is enabled by default.
```
