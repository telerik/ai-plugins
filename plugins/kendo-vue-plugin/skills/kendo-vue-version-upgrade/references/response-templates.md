# Safe Response Templates — Kendo UI for Vue Version Upgrade

Paraphrase to fit the developer's situation.

---

## "Should I upgrade?"

```text
It depends on your motivation and current setup. A few questions first:

1. What Kendo UI for Vue version are you currently on?
2. Is your project on Vue 3? (npm list vue)
3. What's driving the upgrade — a specific bug fix, a new feature, compliance policy, or a theme change?
4. How many Kendo UI for Vue components does your project use, and do you have custom CSS or tests that target Kendo class names?

If you need a specific fix that's available in a minor or patch release within your current major,
upgrade within the major first — that's zero-risk under semver.

If you need features from a newer major, I can walk you through the breaking and rendering changes at
each version boundary so you know exactly what's involved before you commit.
```

---

## "Is it safe to go from vX to vY?"

```text
Kendo UI for Vue follows semver, so minor and patch upgrades within the same major are always safe.

Crossing a major version boundary introduces breaking changes, and often rendering changes that affect
custom CSS and tests. The docs have breaking-changes and rendering-changes articles for 8.0.0, 9.0.0,
10.0.0, and 11.0.0.

Going from v[X] to v[Y] crosses [N] major boundaries. I'd recommend walking through each one
sequentially rather than jumping directly. Commit your work first, then use the Kendo CLI:

  npx @progress/kendo-cli migrate @progress/kendo-vue-<package> --from=[X] --to=[X+1] --ai-mode

--ai-mode prints the instructions of the instruction-only codemods and applies code-updating codemods
without a review, so review the result in source control.

Or, if you have an active Subscription or trial license, the Upgrade Assistant in the Kendo UI for Vue
MCP server can drive each consecutive-major migration end-to-end with AI assistance. Review and test each
boundary before continuing to the next.

Would you like me to summarize the breaking changes for each step?
```

---

## "What broke in v11?"

```text
v11.0.0 (11 November 2026) has a narrow but notable set of changes:

1. Grid — exportAsPdf() was removed from the Grid template ref (GridHandle); it did not export the Grid.
   Wrap the Grid in GridPdfExport from @progress/kendo-vue-pdf and call save() on its template ref.

2. Badge / BadgeContainer — position now accepts only 'edge' | 'outside' | 'inside' | 'inline'.
   Values typed as string fail type checking in TypeScript and vue-tsc.

3. Scheduler — the eventOverview and quickCreate popovers are on by default, so clicking an event or an
   empty slot opens a popover instead of the full editor. Set :event-overview="false" and
   :quick-create="false" to keep the previous behavior. recurrenceButtonTextTemplate is replaced by
   recurrenceSummaryTemplate (renamed automatically by a codemod), and custom views must read the
   onDataAction prop instead of onDataaction.

Rendering changes affect the Menu/ContextMenu classes, Scheduler event colors (now a CSS variable), and
custom items in the TreeView, DropDownTree, and MultiSelectTree.

Run: npx @progress/kendo-cli migrate @progress/kendo-vue-<package> --from=10 --to=11 --ai-mode

For the full list, see:
https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/11-0-0
https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes/11-0-0
```

---

## "What broke in v9?"

```text
v9.0.0 (20 May 2026) narrows the supported themeColor values of several components:

1. 'dark' and 'light' were removed from Button (and SmartPasteButton, SpeechToTextButton), DropDownButton,
   SplitButton, FontIcon/Icon/SvgIcon, Badge, and BadgeContainer. FloatingActionButton, Loader, Avatar,
   AppBar, and BottomNavigation now accept a smaller set, and several defaults changed (for example
   AppBar 'light' → 'base', BadgeContainer and BottomNavigation 'primary' → 'base').

2. Dialog and Window no longer have a themeColor property. Use dialogClass or windowClass instead.

3. Many components render new default icons (mostly chevron-* instead of caret-alt-*), which affects
   CSS selectors and tests.

Some components have no runtime validator, so stale values are not reported — review your code rather
than rely on errors. Themes also move from 13.x to 14.x, and the Meridian theme is supported.

Run: npx @progress/kendo-cli migrate @progress/kendo-vue-<package> --from=8 --to=9 --ai-mode

For the full list, see:
https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/9-0-0
```

---

## "What broke in v8?"

```text
v8.0.0 (10 February 2026) has the widest visual impact of the recent majors. Most components no longer
apply default values to size, rounded, fillMode, and themeColor, so their default classes are not
rendered unless you set the props. The types also no longer accept null or arbitrary strings.

To keep the previous look, set size="medium", rounded="medium", fillMode="solid", and themeColor="base"
explicitly where the component supports them, and replace null with undefined or omit the prop.

Other changes:
- The shape prop was removed from Button, DropDownButton, FloatingActionButton, and SplitButton — use rounded.
- Grid: the boolean loader is replaced by showLoader; custom row renders read props.item.dataItem; the
  Grid template ref exposes only GridHandle members (use the columns property instead of getColumns()).

Codemods remove literal null values and rename the literal Grid loader and getColumns() calls; the rest
flag files for manual review.

Run: npx @progress/kendo-cli migrate @progress/kendo-vue-<package> --from=7 --to=8 --ai-mode

For the full list, see:
https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/8-0-0
```

---

## "My app broke after upgrading"

```text
Let's figure out what happened. A few things to check:

1. Did you cross a major version boundary? Compare package.json in source control with what's installed
   now (npm ls @progress/kendo-vue-grid).

2. Are ALL @progress/kendo-vue-* packages on the same version? Mixed versions cause unpredictable failures.

3. Did you also update the @progress/kendo-theme-* packages to the changelog's "Supported Themes" block?
   Mismatched themes are a common cause of post-upgrade styling issues.

4. Did you check the rendering changes for the target version? Custom CSS and tests that target Kendo
   class names or default icons are often affected even when there are no API errors.

5. Do you use v-bind="obj", dynamic :[name] bindings, lang="pug" templates, or components registered
   globally with app.component()? Codemods don't analyze those, so stale props can remain there.

If you crossed a major boundary, I can walk you through the breaking changes for that version so we can
identify which change caused the issue.
```

---

## "I have a perpetual license — can I upgrade?"

```text
A perpetual license covers product versions released within its validity period. If you upgrade to a
version released outside that period, you'll see TKL102 ("Your perpetual license is invalid.").

Before upgrading, compare your license coverage with the target version's release date in the
changelog. If the target is outside your coverage, you'll need to either:
  - Renew your license, download a new license key, and install it
  - Stay on (or downgrade to) a version included in your perpetual license

Note that perpetual licenses don't grant access to the AI Tools, so the Upgrade Assistant isn't
available — the Kendo CLI (kendo migrate) works without it.

I can help you find the right version boundary for your coverage window.
```

---

## "How do I use kendo migrate?"

```text
The Kendo CLI updates your Kendo UI for Vue packages and runs codemods for the breaking changes of each
major release:

  # Install the CLI
  npm i -g @progress/kendo-cli

  # Migrate a specific package between specific versions and print the manual instructions
  npx @progress/kendo-cli migrate @progress/kendo-vue-grid --from=10 --to=11 --ai-mode

  # Only run the codemods (packages already updated)
  npx @progress/kendo-cli migrate @progress/kendo-vue-grid --from=10 --no-install --ai-mode

  # Only install updates, no codemods
  npx @progress/kendo-cli migrate @progress/kendo-vue-grid --no-codemods

Tips:
- Commit first. --ai-mode (Kendo CLI 1.17.0+) applies code-updating codemods without asking and is
  required to see the instructions of the instruction-only codemods.
- Always set --from, and use --to with exactly one package.
- The codemods scan .vue files (template, script, and style blocks), .ts/.js files, and
  .css/.scss/.sass/.less stylesheets. Review dynamic bindings, pug templates, and globally registered
  components manually.

Codemods are available for v7→v8, v8→v9, v9→v10, and v10→v11.

For the full CLI reference, see:
https://www.telerik.com/kendo-vue-ui/components/migration/assisted-migration
```

---

## "How do I use the Upgrade Assistant?"

```text
The Upgrade Assistant is an AI-powered tool in the Kendo UI for Vue MCP server. It invokes the Kendo CLI
to update your packages and run all codemods for the migration path, then reviews the results and either
applies further fixes automatically or guides you through any remaining manual steps.

Requirements:
- An MCP-compatible client (VS Code, Cursor, etc.) with the Kendo UI for Vue MCP server configured
- An active Subscription or trial license (perpetual licenses don't grant access to the AI Tools)

Open a chat session in your IDE and describe your upgrade:

  #kendo_upgrade_assistant Upgrade my Kendo UI for Vue project from v10 to v11

To target a specific package instead of the whole project:

  #kendo_upgrade_assistant Upgrade @progress/kendo-vue-grid from v10 to v11

The tool updates packages to their latest versions unless you've already installed the target. To stop at
a specific major, set all @progress/kendo-vue-* versions in package.json to that version, run npm install,
and then ask the assistant to skip installation and only run the codemods.

For a multi-major upgrade, do this separately for each consecutive major and test before continuing.

After it runs, review the changes, re-run your build to confirm errors are resolved, and run your tests.

If you don't have an eligible license, use the Kendo CLI directly:

  npx @progress/kendo-cli migrate @progress/kendo-vue-grid --from=10 --to=11 --ai-mode

Both approaches use the same codemods. The Upgrade Assistant adds AI-driven resolution on top.
```

---

## "I'm still on Vue 2 — can I upgrade Kendo UI for Vue?"

```text
Kendo UI for Vue supports Vue 3. Vue 2 and Nuxt 2 support ended in November 2024 — v6.0.0 lists the
deprecation of Vue 2 support as its breaking change. Kendo UI for Vue packages released before the
deprecation date support both Vue 2 and Vue 3, but newer components, features, and fixes don't support
Vue 2.

To move to a current Kendo UI for Vue version, migrate the project to Vue 3 first:
  - Vue 3 Migration Guide: https://v3-migration.vuejs.org/
  - Breaking changes between Vue 2 and Vue 3: https://v3-migration.vuejs.org/breaking-changes/

The Kendo UI for Vue component configuration is nearly the same in Vue 2 and Vue 3, with minor
exceptions around Vue.set. After the framework migration, upgrade Kendo UI for Vue one major at a time.

If you have to stay on Vue 2 for now, stay on the Kendo UI for Vue version you have — don't upgrade past
the Vue 2 deprecation.
```

---

## "We use the Kendo UI for Vue Wrappers — what now?"

```text
The Vue Wrapper components (built on Kendo UI for jQuery) reached end of support at the end of May 2025.
The Kendo CLI codemods work on the native @progress/kendo-vue-* packages and don't migrate Wrappers.

Your options:
  - Replace each Wrapper with its native Kendo UI for Vue equivalent (see the Vue Wrappers Migration Guide
    in the Vue Wrappers End of Life article).
  - For components without a native equivalent, use the Kendo UI for jQuery component in your Vue project
    (the Vue Wrappers End of Support article has examples for Diagram, Gantt, PivotGrid, and TreeMap).

The archived Wrapper docs are at:
https://github.com/telerik/kendo-vue/tree/master/vue-wrappers-documentation
```

---

## "Which theme version goes with my Kendo UI for Vue version?"

```text
Kendo UI for Vue and theme version numbers don't track each other — for example, Kendo UI for Vue v11
uses themes v14.

From the changelog's "Supported Themes" blocks:

  Kendo UI for Vue v11.0.0        →  themes ^14.9.0
  Kendo UI for Vue v10.1.0        →  themes ^14.6.1
  Kendo UI for Vue v10.0.0        →  themes 14.5.0
  Kendo UI for Vue v9.0–v9.2      →  themes 14.1.0 (Meridian supported)
  Kendo UI for Vue v8.1–v8.3      →  themes 13.1.1
  Kendo UI for Vue v8.0.0–v8.0.1  →  themes 13.0.0
  Kendo UI for Vue v7.0.1–v7.0.2  →  themes ^12.2.3
  Kendo UI for Vue v7.0.0         →  themes ^11.3.2

After upgrading Kendo UI for Vue, check the "Supported Themes" block for your exact version, then:
  npx npm-check-updates --upgrade --filter "/@progress/kendo-theme.*/"
  npm install

Don't upgrade themes without also upgrading Kendo UI for Vue — newer themes may expect rendering changes
from newer component versions.
```
