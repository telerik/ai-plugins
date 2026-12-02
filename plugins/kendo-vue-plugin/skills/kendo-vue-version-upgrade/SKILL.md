---
name: kendo-vue-version-upgrade
description: "Guides Kendo UI for Vue version upgrades, including breaking changes, rendering changes, and safe migration paths. Use when a developer asks whether an upgrade is safe, what changed between versions, how to plan a multi-version upgrade path, or how to prepare before running migration tools. Provides guidance only; for execution it bridges to the Kendo CLI (`kendo migrate`) and the Upgrade Assistant in the Kendo UI for Vue MCP server. Do NOT use for first-time install (route to kendo-vue-getting-started) or licensing failures unrelated to version coverage (route to kendo-vue-product-licensing). Trigger on 'Should I upgrade Kendo UI for Vue?', 'What broke in v11?', 'How do I upgrade Kendo Vue?', 'kendo migrate', 'breaking changes between versions', 'my components broke after npm update', 'upgrade path', 'Upgrade Assistant', 'kendo_upgrade_assistant', 'AI migration Kendo UI for Vue', 'Vue 2 support', 'Vue Wrappers end of support'."
---

# Kendo UI for Vue Version Upgrade Skill

## Purpose

This skill teaches agents how to **reason about Kendo UI for Vue version upgrades** — what changed, what to watch out for, and how to approach upgrades safely.

It helps agents explain why an upgrade might be risky or beneficial and what preparation is needed, rather than executing migrations directly. The skill provides guidance, not execution: actual code changes are handled by the Kendo CLI (`kendo migrate`) and the **Upgrade Assistant** in the Kendo UI for Vue MCP server, which combines codemods with AI-powered code analysis for end-to-end migration guidance.

This skill does not replace release notes, migration guides, or the official breaking changes documentation. It teaches agents how to interpret and apply that information in context. Never infer Kendo UI for Vue breaking changes from other Kendo product lines.

## Reference files

- `references/breaking-changes-by-version.md` — Per-version summaries of breaking changes, rendering changes, and codemods for v8 through v11. Read when the developer asks about a specific version or a specific version-to-version upgrade path.
- `references/version-history-map.md` — Major-version timeline (v3 through v11) with release dates, framework milestones, and theme lines. Read when placing a project's version on the timeline.
- `references/response-templates.md` — Ready-made response text for common upgrade scenarios.

---

## Scope Boundaries

This skill covers:

- Explaining the Kendo UI for Vue versioning model (semver, suite releases, theme alignment)
- Helping developers decide whether to upgrade, when, and how aggressively
- Identifying which versions introduce breaking and rendering changes and what kind
- Recommending safe upgrade paths (consecutive majors vs. version skipping)
- Flagging the Vue 2 end of support and the Vue Wrappers end of support as gating factors
- Flagging common upgrade pitfalls that lead to support tickets
- Explaining license implications of upgrading (perpetual coverage windows, TKL102)
- Bridging to the Kendo CLI and the Upgrade Assistant MCP tool for execution once the decision is made

This skill does not cover:

- First-time install or onboarding — route to `kendo-vue-getting-started`
- Licensing failures unrelated to version coverage — route to `kendo-vue-product-licensing`
- MCP entitlement failures — route to `kendo-vue-mcp-licensing`
- Executing code changes — defer to `kendo migrate` or the Upgrade Assistant MCP tool
- Upgrading the Vue framework itself — defer to the Vue 3 Migration Guide (https://v3-migration.vuejs.org/)
- Migrating Vue Wrapper (jQuery-based) components — defer to the Vue Wrappers End of Support articles
- Detailed component API changes — defer to the official breaking changes docs

---

## Kendo UI for Vue Versioning Model

Agents must understand these rules before giving upgrade advice.

Source: `project-setup/up-to-date/index.md` (Keeping Up to Date) and the changelog (https://www.telerik.com/kendo-vue-ui/components/changelogs/ui-for-vue).

```yaml
versioning_rules:
    suite_versions: >
        The changelog publishes one Kendo UI for Vue version per release (for
        example v11.0.0), and the breaking-changes and rendering-changes articles
        are per release. Keep all @progress/kendo-vue-* packages on the same
        version — the Kendo CLI also updates the @progress peer dependencies that
        are already installed when it migrates a package.
    semver:
        major: Breaking change in the API. Application code or dependencies may need updates.
        minor: New features. Existing code continues to work.
        patch: Bug fixes only. No code changes needed.
    theme_alignment: >
        Every changelog entry lists a 'Supported Themes' block. When upgrading
        Kendo UI for Vue packages, update the @progress/kendo-theme-* packages
        to the version listed there.
    vue_framework:
        supported: 'Vue ^3.0.0 — all current Kendo UI for Vue versions (project-setup/requirements.md)'
        deprecated: 'Vue ^2.6.0 — legacy versions only, no new features'
        rule: Confirm the project is on Vue 3 BEFORE planning a Kendo UI for Vue major upgrade.
    package_json_range: >
        package.json references a major version range (for example
        "@progress/kendo-vue-grid": "^3.0.0"). Running 'npm update' fetches the
        latest compatible minor or patch release. Crossing a major requires
        explicit version changes.
```

---

## Theme Compatibility

The `@progress/kendo-theme-*` packages (Default, Bootstrap, Material, Fluent, and from v9.0.0 also Meridian, plus `@progress/kendo-theme-utils`) follow their own version numbering. Kendo UI for Vue and theme major versions do not track each other (for example, Kendo UI for Vue v11 uses themes v14). The changelog's "Supported Themes" block is the authoritative source.

### Kendo UI for Vue-to-Theme Compatibility Matrix

Extracted from the Kendo UI for Vue changelog (https://www.telerik.com/kendo-vue-ui/components/changelogs/ui-for-vue).

```yaml
theme_matrix:
    # Kendo UI for Vue version → theme version listed in 'Supported Themes'
    v11.0.0:            '^14.9.0'
    v10.1.0:            '^14.6.1'
    v10.0.0:            '14.5.0'
    v9.0.0_to_v9.2.0:   '14.1.0'     # Meridian theme supported from v9.0.0
    v8.1.0_to_v8.3.0:   '13.1.1'
    v8.0.0_to_v8.0.1:   '13.0.0'     # v8.0.2 lists 13.0.0-dev.5
    v7.0.1_to_v7.0.2:   '^12.2.3'
    v7.0.0:             '^11.3.2'
    v6.4.0_to_v6.4.1:   '^11.0.2'
    v6.1.0_to_v6.3.0:   '^10.2.0'
    v6.0.0_to_v6.0.1:   '^10.0.1'
    v5.0.0:             'Kendo Themes v8 (no longer compatible with v7)'
    v4.0.0:             '^7.0.0'

theme_compatibility_rules:
    version_mismatch_warning: >
        Kendo UI for Vue and theme major versions DO NOT track each other.
        Always check the matrix or the changelog's 'Supported Themes' block.
    upgrade_rule: >
        After every Kendo UI for Vue upgrade, check the 'Supported Themes' block
        for your target version and upgrade themes to match.
        Command: npx npm-check-updates --upgrade --filter "/@progress/kendo-theme.*/"
    downgrade_risk: >
        Do NOT upgrade themes without also upgrading Kendo UI for Vue packages —
        newer themes may expect rendering changes from newer component versions.
    cdn_rule: >
        If using a CDN link for themes, pin the theme version explicitly.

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

    practical_impact: >
        A developer upgrading Kendo UI for Vue from v7 to v11 is also crossing from
        themes ^12 to ^14. Theme and rendering changes are SEPARATE from the API
        breaking changes and must be reviewed independently.
```

---

## Version History Map

The major-version timeline is in `references/version-history-map.md`. Read it when you need release dates or framework milestones, then consult `references/breaking-changes-by-version.md` for the specific changes.

```yaml
breaking_change_versions:
    v8:  {date: '10 February 2026', risk: high,          codemods: true,  focus: 'Appearance defaults removed, null no longer accepted, button shape removed, Grid loader/showLoader, Grid row props item, Grid ref exposes only GridHandle'}
    v9:  {date: '20 May 2026',      risk: moderate_high, codemods: true,  focus: 'themeColor values narrowed (dark/light removed), Dialog/Window themeColor removed, new default icons, themes 14.x + Meridian'}
    v10: {date: '8 September 2026', risk: low_moderate,  codemods: true,  focus: 'Scheduler create/edit form redesign — no public API removed or renamed'}
    v11: {date: '11 November 2026', risk: moderate,      codemods: true,  focus: 'Grid exportAsPdf() removed, Badge position narrowed, Scheduler popovers on by default, Menu/TreeView rendering'}
```

---

## Upgrade Decision Framework

When a developer asks "should I upgrade?", the agent should work through this checklist rather than defaulting to "always upgrade to latest."

```yaml
upgrade_decision:
    1_check_vue_framework_and_wrappers:
        questions:
            - Is the project on Vue 3? (run 'npm list vue')
            - Does the project use Kendo UI for Vue Wrapper (jQuery-based) components?
        guidance: >
            Vue 2 and Nuxt 2 support ended in November 2024; v6.0.0 lists the
            deprecation of Vue 2 support as its breaking change. A Vue 2 project
            must migrate to Vue 3 before moving to a current Kendo UI for Vue major.
            The Vue Wrappers reached end of support at the end of May 2025 and are
            not migrated by the Kendo CLI codemods.

    2_why_upgrade:
        questions:
            - What motivates the upgrade? (new feature, bug fix, security, policy, theme)
            - Is there a specific component fix or feature in the target version?
            - Is the team being asked to stay current for compliance or support reasons?
        guidance: >
            If the motivation is a specific bug fix available in a patch or minor,
            upgrade within the current major first — that's zero-risk under semver.

    3_what_version_are_they_on:
        questions:
            - What is their current @progress/kendo-vue-* version?
            - How many major versions behind are they?
        guidance: >
            A developer on v8 wanting v11 is crossing 3 major boundaries.
            Each boundary has breaking changes. Do not skip — walk through
            each major sequentially.

    4_how_big_is_the_surface:
        questions:
            - How many Kendo UI for Vue components are used in the project?
            - Are any of the components in the "affected" list for each version boundary?
            - Does the project rely on default appearance (size, rounded, fillMode, themeColor), pass null to these props, or set themeColor to 'dark'/'light'?
            - Does custom CSS or do tests target Kendo class names or default icons?
            - Does the project use the Grid template ref, a custom Grid rowRender, or a customized Scheduler?
        guidance: >
            v8 changes the default look of most components and the Grid API.
            v9 removes themeColor values and changes default icons.
            v10 and v11 mostly affect the Scheduler; v11 also affects Grid
            exportAsPdf(), Badge position, Menu/ContextMenu, and TreeView custom items.

    5_license_implications:
        questions:
            - Does the developer have a perpetual license?
            - If so, what is the coverage window?
        guidance: >
            A product version released outside the validity period of a perpetual
            license triggers TKL102 ('Your perpetual license is invalid.'). The
            developer must renew and install a new key, or stay on a covered
            version. Route to kendo-vue-product-licensing if TKL102 appears.

    6_recommend_path:
        output: >
            Based on the answers, recommend one of:
            (a) Stay on current version — the risk/effort isn't justified.
            (b) Migrate the framework first (Vue 2 → Vue 3) or replace Wrapper components.
            (c) Upgrade within current major (minor/patch) — zero breaking changes.
            (d) Upgrade one major at a time using 'kendo migrate --from=X --to=X+1 --ai-mode'.
            (e) Use the Upgrade Assistant MCP tool for AI-driven, end-to-end
                migration at each consecutive major boundary.
            (f) Upgrade directly to latest — only if current version is one major behind.
```

---

## Safe Upgrade Path Logic

```yaml
upgrade_path_rules:
    within_same_major:
        risk: none
        action: 'npm update (within caret range) or npx npm-check-updates --upgrade --filter "/@progress/kendo-vue.*/"'
        notes: No breaking changes. Always safe.

    one_major_ahead:
        risk: low to high (depends on version)
        action: >
            1. Commit or back up current work.
            2. Read the breaking and rendering changes for the target version (references/breaking-changes-by-version.md).
            3. Run 'kendo migrate <package> --from=X --to=X+1 --ai-mode'.
            4. Apply the instructions the CLI prints for each flagged file.
            5. Update theme packages to the changelog's 'Supported Themes' block.
            6. Run the project and its tests.
        notes: This is the recommended upgrade unit.

    multiple_majors_ahead:
        risk: high
        action: >
            Do NOT jump directly. Walk through each major boundary one at a time.
            For example, v8 → v9 → v10 → v11. At each step, use 'kendo migrate'
            or the Upgrade Assistant, resolve breaking changes, and test before
            proceeding to the next.
        notes: >
            Always pass --from. Without it the Kendo CLI runs the codemods of every
            version up to the installed one, and instructions for migrations already
            completed can be reported again.

    skipping_versions:
        risk: very high
        do_not_recommend: true
        notes: >
            Skipping versions (e.g., v7 straight to v11) compounds breaking
            changes and makes it impossible to isolate which change broke what.
            v8's appearance-defaults change alone has wide visual impact and
            should be reviewed in isolation.

    vue2_constraint:
        action: >
            If the project is still on Vue 2, migrate the framework first
            (https://v3-migration.vuejs.org/). Kendo UI for Vue packages released
            before the Vue 2 deprecation date support both Vue 2 and Vue 3.

    theme_package_rule: >
        After every major upgrade, run:
        npx npm-check-updates --upgrade --filter "/@progress/kendo-theme.*/"
        npm install
        Mismatched themes are a top cause of "upgrade broke my styling" tickets.
```

---

## Assisted Migration Tooling

The Kendo CLI provides automated codemods for major version migrations.

Source: `migration/assisted-migration.md`, `migration/available-codemods.md`.

```yaml
kendo_migrate:
    command: 'kendo migrate'
    alternative: 'npx @progress/kendo-cli migrate'
    ai_mode_requires: Kendo CLI 1.17.0 or later
    what_it_does:
        - Checks for available updates of the package, including the @progress peer dependencies already present
        - Installs the updates and runs the codemods for the versions from --from up to the installed version
        - Codemods that update code rename/remove props, update imports, and change prop values
        - Instruction-only codemods flag affected files and print manual migration instructions (only with --ai-mode)
    files_scanned:
        - '.vue single-file components — template, script, and style blocks'
        - '.ts and .js files (also .tsx and .jsx)'
        - '.css, .scss, .sass, and .less stylesheets'
    not_analyzed: >
        Dynamic template bindings (v-bind="obj", :[name]), lang="pug" templates,
        and components registered globally with app.component() are not analyzed.
        Review them manually.
    codemods_available:
        v7_to_v8: Buttons, Data Tools, Date Inputs, Dropdowns, Grid, Indicators, Inputs, Layout, ListBox, TreeList
        v8_to_v9: Buttons, Common, Conversational UI, Data Tools, Date Inputs, Dialogs, Dropdowns, Grid, Indicators, Inputs, Layout, ListBox, Notification, Popup, Scheduler, TreeList
        v9_to_v10: Scheduler
        v10_to_v11: Dropdowns, Grid, Indicators, Layout, Scheduler, TreeView
    note_v10_to_v11: >
        The available-codemods article lists Dropdowns, Grid, Indicators, Layout,
        Scheduler, and TreeView; the summary table in assisted-migration lists only
        Grid, Layout, and Scheduler. Prefer the per-package list.
    note_instruction_only: >
        Most v8–v11 codemods are instruction-only, so --ai-mode is required to see
        their instructions. --ai-mode also applies code-updating codemods without a
        review — commit first and review the changes in source control afterwards.
        Do not run once without --ai-mode and then again with it; the second run
        re-applies changes you rejected.
    best_practices:
        - Migrate between consecutive major versions.
        - Always set --from.
        - Migrate one package at a time; --to works only with exactly one package.
        - Review the changes in source control after each run and run tests before moving on.
        - Use --no-codemods to only install updates, or --no-install to only run codemods.
    docs_url: 'https://www.telerik.com/kendo-vue-ui/components/migration/assisted-migration'
    codemods_reference: 'https://www.telerik.com/kendo-vue-ui/components/migration/available-codemods'
```

---

## Upgrade Assistant (MCP)

Kendo UI for Vue has two assisted migration paths: the Kendo CLI for direct codemods, and the Upgrade Assistant in the MCP server for AI-driven end-to-end migration.

Available via the Kendo UI for Vue MCP server (`@progress/kendo-vue-mcp`), the Upgrade Assistant is a two-phase hybrid tool: it invokes the Kendo CLI to update packages and run all codemods for the migration path, then reviews the results with AI and either applies further fixes automatically or guides the developer through any remaining manual steps (Vue template changes, prop updates, project-specific edge cases).

Recommend the Upgrade Assistant when the developer is upgrading between major versions and wants end-to-end guidance, when codemods alone leave residual compilation errors, or when the developer wants to reduce manual effort across a large codebase. For a multi-major upgrade, invoke it separately for each consecutive major boundary and test before continuing. If the developer only wants the automated codemods without AI assistance, point them to the Kendo CLI directly.

Prerequisites:
- An MCP-compatible client with MCP server support (VS Code, Cursor, etc.)
- An active Subscription or trial license — perpetual licenses do not grant access to the AI Tools
- The Kendo UI for Vue MCP server (`@progress/kendo-vue-mcp`) installed and configured

Invoke it with a natural-language prompt describing the migration path:

```
#kendo_upgrade_assistant Upgrade my Kendo UI for Vue project from v10 to v11
```

To target a specific package instead of the entire project:

```
#kendo_upgrade_assistant Upgrade @progress/kendo-vue-grid from v10 to v11
```

The tool behind the handle takes these inputs:

```
kendo_upgrade_assistant({
    workingDirectory: "<absolute path to the project root>",
    packageNames: ["@progress/kendo-vue-grid"],   // optional
    skipInstall: true | false,                   // optional
})
```

- `workingDirectory` — absolute path to the project root (required).
- `packageNames` — array of `@progress/kendo-vue-*` packages to run codemods for. When set, installation is skipped and only codemods run, so the packages must already be installed at the target version. Omit to process all installed Kendo UI packages.
- `skipInstall` — `true` to skip package installation and only run codemods (use after installing the target version manually).

The tool runs `kendo migrate [packageNames] --codemods --force --ai-mode` (adding `--no-install` when `skipInstall` is `true` or `packageNames` is set). It does not pass `--from` or `--to`:
- Without `packageNames` and `skipInstall`, it updates the installed Kendo UI packages to their latest versions.
- To stop at a specific major (consecutive-major migration), first set all `@progress/kendo-vue-*` versions in `package.json` to the target version, run `npm install`, then call the tool with `skipInstall: true`.
- Because `--from` is not passed, instructions from older migrations may be reported again; ignore those already completed.

After the assistant runs:
1. Review the changes applied to `.vue`, `.ts`, `.js`, and stylesheet files.
2. Address any remaining manual steps, including dynamic bindings, `lang="pug"` templates, and globally registered components that codemods do not analyze.
3. Run the build to confirm all errors are resolved, then run the tests.

Docs: https://www.telerik.com/kendo-vue-ui/components/migration/ai-migration

---

## MCP Bridge

Once the developer has decided to upgrade and understands the scope, the MCP server can assist with execution.

```yaml
mcp_upgrade_assistance:
    upgrade_assistant:
        use_for: End-to-end automated migration with AI-powered error resolution.
        handle: '#kendo_upgrade_assistant'
        license: Subscription or trial only.
    kendo_component_assistant:
        use_for: >
            Help updating specific component usage after a major version upgrade.
            The Component Assistant knows the current API and can suggest correct
            prop names, events, slots, and imports for the target version.
        handle: '#kendo_component_assistant'
    kendo_ui_generator:
        use_for: >
            Regenerating a page or component from scratch using the latest API
            when the upgrade delta is too large to patch incrementally.
        handle: '#kendo_ui_generator'
    kendo_getting_started_assistant:
        use_for: Setting up a project or the MCP server if the developer doesn't have it configured.
        handle: '#kendo_getting_started_assistant'
    requirement: >
        The MCP tools require an active Subscription or trial license.
        Perpetual licenses do not grant access to the AI Tools.
```

---

## Common Upgrade Pitfalls

```yaml
pitfalls:
    theme_version_mismatch:
        symptom: Components look broken or unstyled after upgrade.
        cause: Kendo UI for Vue packages upgraded but @progress/kendo-theme-* left on the old version.
        resolution: Upgrade theme packages to the changelog's 'Supported Themes' block for the target version.
        frequency: Very common.

    appearance_defaults_removed_v8:
        symptom: Components look smaller, flatter, or uncolored after upgrading to v8 without code changes.
        cause: >
            v8.0.0 removed the default size, rounded, fillMode, and themeColor values of
            many components; the classes they produced are no longer rendered.
        resolution: >
            Set size="medium", rounded="medium", fillMode="solid", and themeColor="base"
            (where supported) explicitly where the previous look is needed. Replace null
            with undefined or omit the prop. Update CSS and tests that target removed classes.

    theme_color_values_removed_v9:
        symptom: Validator warnings, type errors, or missing colors on Button, Badge, Loader, Avatar, AppBar, etc.
        cause: v9.0.0 narrowed themeColor values ('dark'/'light' removed, more on some components) and removed themeColor from Dialog and Window.
        resolution: >
            Run the v8→v9 codemods with --ai-mode. Several components have no runtime
            validator, so stale values are not reported — review code rather than rely on errors.

    default_icon_changes_v9:
        symptom: Tests or CSS selectors targeting caret-alt-* or *-outline icons no longer match.
        cause: v9.0.0 rendering changes replaced many default icons (mostly chevron-* icons).
        resolution: Check Rendering Changes in 9.0.0 and update the selectors for the affected components only.

    grid_ref_and_export_changes:
        symptom: gridRef.value.getColumns is undefined (v8) or exportAsPdf() throws a TypeError (v11).
        cause: The Grid template ref exposes only GridHandle members from v8; exportAsPdf() was removed in v11.
        resolution: Use the columns property; wrap the Grid in GridPdfExport from @progress/kendo-vue-pdf and call save().

    scheduler_behavior_changes_v11:
        symptom: Tests that click an event or slot fail; the full editor no longer opens directly.
        cause: eventOverview and quickCreate popovers are enabled by default in v11.0.0.
        resolution: Wait for the popover in tests, or set :event-overview="false" and :quick-create="false".

    codemod_blind_spots:
        symptom: Stale props remain after a codemod run that reported success.
        cause: >
            Codemods do not analyze v-bind="obj", :[name] dynamic bindings, lang="pug"
            templates, or components registered globally with app.component(), and detect
            many values only as string literals.
        resolution: Search those places manually for the props and values named in the codemod output.

    vue2_project:
        symptom: A current Kendo UI for Vue version fails to install or run in a Vue 2 project.
        cause: Vue 2 support ended in November 2024 (v6.0.0 lists it as a breaking change).
        resolution: Migrate the project to Vue 3 first, or stay on a version released before the deprecation.

    perpetual_license_version_wall:
        symptom: TKL102 'Your perpetual license is invalid.' after upgrading.
        cause: The product version was released outside the validity period of the perpetual license.
        resolution: Renew and install a new license key, or downgrade to a covered version. Route to kendo-vue-product-licensing.

    mixed_versions:
        symptom: Peer dependency warnings, runtime errors, missing props, broken renders.
        cause: Some @progress/kendo-vue-* packages on one major, others on another.
        resolution: Align all packages. Run 'npx npm-check-updates --upgrade --filter "/@progress/kendo-vue.*/"'.

    skipped_version_compound_errors:
        symptom: Multiple unrelated errors after a multi-major jump.
        cause: Developer upgraded several majors at once, compounding breaking and rendering changes.
        resolution: Roll back and upgrade one major at a time, using 'kendo migrate --from' or the Upgrade Assistant at each boundary.

    rendering_changes_not_checked:
        symptom: Subtle visual or test differences after upgrade despite no API errors.
        cause: Rendering changes are documented separately from breaking changes.
        resolution: Check https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes for the target version.
```

---

## Routing Rules

```yaml
route_to_kendo_vue_getting_started_when:
    - Developer is installing Kendo UI for Vue for the first time (not upgrading)
    - Developer asks about trial or onboarding

route_to_kendo_vue_product_licensing_when:
    - TKL102 appears (version not covered by perpetual license)
    - Any licensing issue unrelated to version coverage

route_to_kendo_vue_mcp_licensing_when:
    - MCP tools (including the Upgrade Assistant) return PERMISSION_DENIED (entitlement, not version)

stay_in_this_skill_when:
    - Developer asks "should I upgrade?"
    - Developer asks what broke in a specific version
    - Developer asks how to approach a multi-version jump
    - Developer reports errors after an upgrade and needs to understand what changed
    - Developer asks about the Kendo CLI migrate command or the Upgrade Assistant MCP tool
    - Developer asks about safe upgrade paths
    - Developer asks about theme compatibility for a specific Kendo UI for Vue version
    - Developer asks how Vue 2 or Vue Wrappers end of support affects upgrading
```

---

## Security

This skill is a static, read-only knowledge layer. It does not execute commands, modify code, or access the developer's file system. All migration execution is deferred to the Kendo CLI, the Upgrade Assistant MCP tool, and the developer's own terminal.

```yaml
security_model:
    skill_is_read_only: true
    skill_does_not_execute: true
    skill_does_not_phone_home: true
    skill_does_not_access_code: true
    skill_does_not_modify_package_json: true
```

---

## Anti-Patterns

```yaml
avoid:
    - Recommending "always upgrade to latest" without assessing the developer's situation.
    - Recommending a Kendo UI for Vue upgrade without first confirming the project is on Vue 3.
    - Recommending a multi-major jump (e.g., v7 → v11) without sequential migration.
    - Running 'kendo migrate' without --from, or recommending --ai-mode without committing first.
    - Listing all breaking changes from all versions when the developer only needs one boundary.
    - Running or suggesting 'npm update' when a major version boundary is involved.
    - Treating TKL102 as a setup bug — it is a license coverage boundary.
    - Suggesting the developer suppress TypeScript or vue-tsc errors caused by API changes rather than fixing them.
    - Providing upgrade guidance without confirming the developer's current version first.
    - Recommending the Upgrade Assistant MCP tool to a perpetual license holder (it's entitlement-gated).
    - Claiming codemods covered everything without checking dynamic bindings, pug templates, and global components.
    - Copying breaking changes from other Kendo product lines into Kendo UI for Vue advice.
    - Assuming Kendo UI for Vue and theme major versions track each other — they don't.
```