# Kendo UI for Vue Version History Map

Major versions with documented breaking changes, with release dates and theme lines from the Kendo UI for Vue changelog (https://www.telerik.com/kendo-vue-ui/components/changelogs/ui-for-vue). Agent should consult `references/breaking-changes-by-version.md` for the specific changes in each version.

```yaml
breaking_change_versions:
    v3:
        release_date: 19 January 2022
        risk_level: moderate
        summary: New Theme Rendering Options. Default TypeScript definitions updated to Vue 3.
    v4:
        release_date: 10 October 2023
        risk_level: moderate
        summary: >
            New TextBox replaces the previous Input with all its features; a new,
            lighter Input is introduced. Compatible with Kendo Themes ^7.0.0.
    v5:
        release_date: 14 May 2024
        risk_level: moderate
        summary: >
            Rendering changes for Kendo Themes v8; no longer compatible with Themes v7.
            Themes v8 enable the new Color System by default.
    v6:
        release_date: 13 November 2024
        risk_level: framework
        summary: Deprecation of the Vue 2 support. Themes ^10.0.1.
    v7:
        release_date: 12 August 2025
        risk_level: low
        summary: >
            k-alt class removed from Grid and TreeList alternate rows; TextArea
            prefix/suffix templates no longer wrapped in a span. Themes ^11.3.2.
    v8:
        release_date: 10 February 2026
        risk_level: high
        summary: >
            Appearance defaults (size, rounded, fillMode, themeColor) removed across
            many components, null no longer accepted, button shape removed, Grid
            loader/showLoader, Grid row props use item, Grid ref exposes only GridHandle.
            Themes 13.0.0. First major with Kendo CLI codemods (v7 → v8).
        codemods_available: true
        codemods_for: Buttons, Data Tools, Date Inputs, Dropdowns, Grid, Indicators, Inputs, Layout, ListBox, TreeList
    v9:
        release_date: 20 May 2026
        risk_level: moderate_high
        summary: >
            themeColor values narrowed ('dark'/'light' removed and more on some
            components), Dialog/Window themeColor removed, new default icons
            (Kendo UI Icons v5.0.0 support). Themes 14.1.0; Meridian theme supported.
        codemods_available: true
        codemods_for: Buttons, Common, Conversational UI, Data Tools, Date Inputs, Dialogs, Dropdowns, Grid, Indicators, Inputs, Layout, ListBox, Notification, Popup, Scheduler, TreeList
    v10:
        release_date: 8 September 2026
        risk_level: low_moderate
        summary: >
            Scheduler create/edit form layout and flows redesigned. No public
            properties, events, or exports removed or renamed. Themes 14.5.0.
        codemods_available: true
        codemods_for: Scheduler
    v11:
        release_date: 11 November 2026
        risk_level: moderate
        summary: >
            Grid exportAsPdf() removed from GridHandle, Badge position type narrowed,
            Scheduler eventOverview/quickCreate popovers on by default, Scheduler
            onDataaction → onDataAction for custom views, Menu/ContextMenu and
            TreeView custom-item rendering changes. Themes ^14.9.0.
        codemods_available: true
        codemods_for: Dropdowns, Grid, Indicators, Layout, Scheduler, TreeView

lifecycle_milestones:
    vue2_end_of_support: >
        November 2024 (Vue 2 and Nuxt 2). Packages released before the
        deprecation date support both Vue 2 and Vue 3.
    vue_wrappers_end_of_support: End of May 2025.
    ie11: Not supported since the end of 2022.

non_breaking_versions:
    v10_1_0: >
        7 October 2026. Minor release; the changelog lists "use v5 icons by default"
        as a feature. Themes ^14.6.1.
    note: >
        Minor and patch releases within any major are non-breaking under semver.
        The breaking-changes and rendering-changes articles in the docs cover
        v8.0.0 through v11.0.0; earlier majors are documented only in the changelog.
```
