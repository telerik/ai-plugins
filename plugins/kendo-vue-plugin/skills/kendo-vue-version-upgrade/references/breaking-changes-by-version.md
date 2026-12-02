# Breaking Changes by Version — Kendo UI for Vue

Read this file when the developer asks about a specific version or a specific version-to-version upgrade path. Each section covers one major version boundary.

For the complete, authoritative breaking changes list, always defer to:
- Breaking changes index: https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes
- Rendering changes index: https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes
- Available codemods: https://www.telerik.com/kendo-vue-ui/components/migration/available-codemods
- Changelog: https://www.telerik.com/kendo-vue-ui/components/changelogs/ui-for-vue

Codemods scan `.vue` single-file components (template, script, and style blocks), `.ts`/`.js` (also `.tsx`/`.jsx`) files, and `.css`/`.scss`/`.sass`/`.less` stylesheets. Dynamic template bindings (`v-bind="obj"`, `:[name]`), `lang="pug"` templates, and components registered globally with `app.component()` are not analyzed — review them manually. Most codemods from v8 onward are instruction-only and run only with `--ai-mode`.

---

## v11.0.0 (11 November 2026) — MODERATE IMPACT

Source: `updates/breaking-changes/11-0-0.md`, `updates/rendering-changes/11-0-0.md`. **Codemods available** for Dropdowns, Grid, Indicators, Layout, Scheduler, and TreeView via `kendo migrate @progress/kendo-vue-<package> --from=10 --to=11 --ai-mode`. All v11 codemods are instruction-only except the Scheduler recurrence-template rename.

### Grid

- `GridHandle` — `exportAsPdf()` is removed from the Grid template ref type (it did not export the Grid). Wrap the Grid in `GridPdfExport` from `@progress/kendo-vue-pdf` and call the `save()` method of its template ref. Codemod: `grid-handle-export-as-pdf` (flags calls and declarations, including composables). Calls that build the method name dynamically (`gridRef.value[name]()`) are not detected.

### Indicators

- `Badge`, `BadgeContainer` — `position` is now `'edge' | 'outside' | 'inside' | 'inline'` (same as `BadgePosition`). A value typed as `string` fails type checking in TypeScript and `vue-tsc`. The new `'inline'` value renders without the `k-badge-<position>` and alignment classes. Codemod: `badge-position-type`.

### Scheduler

- `SchedulerFormEditor` — `recurrenceButtonTextTemplate` is deprecated and ignored; use `recurrenceSummaryTemplate` (and `RecurrenceSummaryTemplateProps`). The `scheduler-recurrence-template-deprecation` codemod renames the prop and type automatically; review templates that customized the button label.
- `Scheduler` — the new `eventOverview` and `quickCreate` popovers are enabled by default. While enabled, <kbd>Enter</kbd> no longer opens the full editor directly. To keep the previous behavior, set `:event-overview="false"` and `:quick-create="false"`.
- `Scheduler` — editing or removing the master event of a recurring series with custom exceptions shows `KeepResetCustomEventsDialog` and may report extra deleted or updated items in the `datachange` event.
- `DayView`, `WeekView`, `WorkWeekView` — multi-day timed events render in the all-day row.
- `SchedulerView` — the callback passed to views is renamed from `onDataaction` to `onDataAction`. Custom views must read `onDataAction`; `@dataaction` listeners on built-in components keep working. Codemod: `scheduler-data-action-prop-rename`.

### Rendering changes

- `Menu`, `ContextMenu` — removed `k-widget`, `k-first`, `k-last`, `k-group`, and hardcoded `k-menu-group-md` classes; new `size` property; changed ContextMenu root markup. Codemod: `menu-rendering-changes`.
- `Scheduler` — `k-scheduler-mobile` removed; resource color is set through the `--kendo-scheduler-event-color` CSS variable instead of inline `borderColor`/`backgroundColor`.
- `TreeView`, `DropDownTree`, `MultiSelectTree` — custom items (`item` prop) render without the `span.k-treeview-leaf-text` wrapper. Codemods: `treeview-item-rendering-changes`, `dropdowns-tree-item-rendering-changes`.

Full lists: https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/11-0-0 and https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes/11-0-0

---

## v10.0.0 (8 September 2026) — LOW TO MODERATE IMPACT

Source: `updates/breaking-changes/10-0-0.md`, `updates/rendering-changes/10-0-0.md`. Redesigns the layout and flows of the Scheduler create and edit form. **No public properties, events, or exports are removed or renamed** — the migration requires reviewing code, CSS, and tests. **Codemods available** for Scheduler only via `kendo migrate @progress/kendo-vue-scheduler --from=9 --to=10 --ai-mode`. All are instruction-only except `scheduler-editor-title-message`, which updates code.

- `MonthView` — the **more** button opens the new `MoreEventsPopover` (`.k-scheduler-popover`) instead of switching to the Day view; review `showmoreitems` handlers and tests.
- `SchedulerForm` — dialog title comes from `scheduler.editorNewEvent` and `scheduler.editorEditEvent`; `scheduler.editorTitle` is no longer used. The `scheduler-editor-title-message` codemod migrates localization messages and keeps customized text.
- `SchedulerForm` — footer buttons are aligned to the end in the order **Delete**, **Cancel**, **Save**.
- `SchedulerFormEditor` — default `startEditor`/`endEditor` are `ZonedSplitDateTime`; custom editors receive extra props (`isAllDay`, `connector`, `fieldError`, `ariaLabel`, `timeAriaLabel`, `timezone`). The `recurrenceEditor` renders inside `SchedulerRecurrenceDialog`.
- `SchedulerItem` (and edit/view/proportional variants) — events no longer render the inline delete icon (`.k-event-delete`); deletion goes through the form's **Delete** button and the `onDelete` event of `SchedulerForm`. Task components are not affected.
- Default `selectedDateFormat` / `selectedShortDateFormat` of the views changed (for example `DayView` `'{0:D}'` → `'{0:M}'`). Set them explicitly to keep the previous label.
- Rendering: redesigned toolbar (view selector, collapsed toolbar, `BusinessHours` button), edit form markup, and `AgendaView` table roles.

Full lists: https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/10-0-0 and https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes/10-0-0

---

## v9.0.0 (20 May 2026) — MODERATE-HIGH IMPACT

Source: `updates/breaking-changes/9-0-0.md`, `updates/rendering-changes/9-0-0.md`. Narrows the supported `themeColor` values of several components and removes `themeColor` from Dialog and Window. Stale values are not always reported at runtime, and TypeScript flags them only where the type was narrowed. **Codemods available** for 16 packages via `kendo migrate @progress/kendo-vue-<package> --from=8 --to=9 --ai-mode`. All are instruction-only except `dialog-window-theme-color-removed` and `app-bar-theme-color-values`, which update code. Removed `themeColor` values are detected only as string literals.

### themeColor value changes

| Component | Change | Codemod |
|---|---|---|
| `Button` (also `SmartPasteButton`, `SpeechToTextButton`) | `'dark'`, `'light'` removed. No runtime validator. | `button-theme-color` |
| `DropDownButton`, `SplitButton` | `'dark'`, `'light'` removed; fail the prop validator. | `drop-down-button-split-button-theme-color` |
| `FloatingActionButton` | Only `'base'`, `'primary'`, `'secondary'`, `'tertiary'`. No default applied. | `floating-action-button-theme-color` |
| `FontIcon`, `Icon`, `SvgIcon` | `'dark'`, `'light'` removed. | `icon-theme-color` |
| `Badge` | Validator accepts only `'base'`, `'primary'`, `'secondary'`, `'tertiary'`, `'info'`, `'success'`, `'warning'`, `'error'`. | `badge-theme-color` |
| `BadgeContainer` | `'dark'`, `'light'` removed; default changed from `'primary'` to `'base'`. | `badge-theme-color` |
| `Loader` | Only `'base'`, `'primary'`, `'secondary'`, `'tertiary'`; default `'primary'` removed. | `loader-theme-color` |
| `AppBar` | Values are `'base'`, `'primary'`, `'secondary'`, `'tertiary'`, `'inverse'`; default `'light'` → `'base'`. Codemod replaces static `'light'` → `'base'`, `'dark'` → `'inverse'`. | `app-bar-theme-color-values`, `app-bar-theme-color` |
| `Avatar` | Only `null`, `'base'`, `'primary'`, `'secondary'`, `'tertiary'`; default `'primary'` removed. | `avatar-theme-color` |
| `BottomNavigation` | Only `'base'`, `'primary'`, `'secondary'`, `'tertiary'`, `'inverse'`; default `'primary'` → `'base'`. | `bottom-navigation-theme-color` |

### Dialog and Window

- `themeColor` is removed and `k-window-primary`, `k-window-dark`, `k-window-light` are no longer rendered. Style through `dialogClass` (Dialog) or `windowClass` (Window). The `dialog-window-theme-color-removed` codemod removes the attribute where it can locate it statically; review `v-bind="obj"`, dynamic components, and wrapper components that forward `themeColor`.

### Rendering changes (mostly new default icons)

- Many components switch from `caret-alt-*` / `*-outline` icons to `chevron-*` and other icons (SplitButton, toolbar scroll buttons, Pager, DateInput spinners, Dropdowns toggle, Grid, ListBox, Menu, Splitter, Stepper, Scheduler, TreeList, Notification).
- `DateTimePicker` Date/Time switcher is a `SegmentedControl` instead of a `ButtonGroup`; the Scheduler view selector is a `SegmentedControl`.
- Popup animation container and slide classes changed.
- Each package has a `<package>-rendering-changes` instruction-only codemod that flags the affected classes.

### Other changes (not breaking)

- The Upload no longer depends on `axios`; the `@progress/kendo-svg-icons` peer range of `@progress/kendo-vue-upload` is `^4.9.0 || ^5.0.0`.
- Themes moved from the 13.x to the 14.x line; the docs use the Meridian theme (`@progress/kendo-theme-meridian`).
- `size` of `Button`, `DropDownButton`, and `SplitButton` accepts `'xs'`.

Full lists: https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/9-0-0 and https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes/9-0-0

---

## v8.0.0 (10 February 2026) — HIGH IMPACT

Source: `updates/breaking-changes/8-0-0.md`, `updates/rendering-changes/8-0-0.md`. Removes the default values of the appearance properties (`size`, `rounded`, `fillMode`, `themeColor`, and related) of many components, narrows their types, removes the button `shape` property, and changes the Grid loader, row properties, and template ref. **Codemods available** for 10 packages via `kendo migrate @progress/kendo-vue-<package> --from=7 --to=8 --ai-mode`. Code-updating codemods: `<package>-appearance-null-props`, `grid-loader-show-loader`, `grid-ref-get-columns`; the rest are instruction-only.

### Appearance defaults removed (wide visual impact)

- Affected: Buttons (`Button`, `Chip`, `ChipList`, `DropDownButton`, `FloatingActionButton`, `SplitButton`, `SpeechToTextButton`, `Toolbar`), Data Tools (`Pager`, `FilterCell`), Date Inputs (`DateInput`, `DatePicker`, `DateRangePicker`, `DateTimePicker`, `TimePicker`), Dropdowns (`AutoComplete`, `ComboBox`, `DropDownList`, `DropDownTree`, `MultiSelect`, `MultiSelectTree`), `GridToolbar`, Indicators (`Badge`, `BadgeContainer`, `Loader`), Inputs (`Checkbox`, `ColorPalette`, `ColorPicker`, `FlatColorPicker`, `Input`, `MaskedTextBox`, `NumericTextBox`, `RadioButton`, `Signature`, `Switch`, `TextArea`, `TextBox`), Layout (`Avatar`, `TabStrip`, `Breadcrumb`), `ListBox`, `TreeList`.
- A class is rendered only for the properties that are set. To keep the previous look, set `size="medium"`, `rounded="medium"`, `fillMode="solid"`, and `themeColor="base"` explicitly where supported.
- Most types become strict unions: no `null`, no arbitrary strings; `'none'` is a valid `rounded` value. Replace `null` with `undefined` or omit the prop. The `<package>-appearance-null-props` codemods remove literal `null` values; review values that evaluate to `null` at runtime and wrapper components.
- Exceptions: the `themeColor` default (`'primary'`) is kept on `BadgeContainer`, `Loader`, and `Avatar`; the `Grid` keeps its default `size`; the `Badge` renders `k-badge-<themeColor>` instead of the combined `k-badge-<fillMode>-<themeColor>`.
- `Switch` — `'circle'` removed from `trackRounded` / `thumbRounded`; use `'full'`.

### Buttons — shape removed

- `shape` is removed from `Button`, `DropDownButton`, `FloatingActionButton`, and `SplitButton`; `FloatingActionButtonShape` is no longer exported. Use `rounded` (`'none'`, `'medium'`, `'full'`). Codemod: `button-shape-removed` (flags).

### Grid

- `loader` no longer accepts booleans; use the new `showLoader` (`show-loader`). For a custom template, keep `loader` and add `showLoader`. Codemods: `grid-loader-show-loader` (renames literal booleans), `grid-loader-binding` (flags dynamic bindings).
- Custom row render — `GridRowProps` / `GridRow` declare `item` instead of `dataItem`; read `props.item.dataItem`. `selectedField` is no longer passed to the row; use `isSelected`. Codemod: `grid-row-render-item` (flags).
- Template ref exposes only `GridHandle` members (`element`, `props`, `columns`, `scrollIntoView`, `fitColumns`). Replace `getColumns()` with the `columns` property. Codemods: `grid-ref-get-columns` (rewrites static refs), `grid-ref-api` (flags the rest).
- The v8.0.0 changelog entry also lists Grid deprecations tied to the new state management (for example `onExpandchange` in favor of `onDetailexpandchange` and `onGroupexpandchange`) — check the changelog.

Full lists: https://www.telerik.com/kendo-vue-ui/components/updates/breaking-changes/8-0-0 and https://www.telerik.com/kendo-vue-ui/components/updates/rendering-changes/8-0-0

---

## Earlier majors (changelog only)

These majors have no breaking-changes article or codemods; the changelog is the only Vue source.

- **v7.0.0 (12 August 2025)** — `k-alt` class removed from Grid row/detail-row and TreeList alternate rows; TextArea prefix and suffix templates are no longer wrapped in a `span`.
- **v6.0.0 (13 November 2024)** — Deprecation of the Vue 2 support.
- **v5.0.0 (14 May 2024)** — No longer compatible with Kendo Themes v7; Kendo Themes v8.0.0 enables the new Color System by default.
- **v4.0.0 (10 October 2023)** — The new `TextBox` replaces the previous `Input` with all its features; a new lighter `Input` is introduced; compatibility with Kendo Themes `^7.0.0`.
- **v3.0.0 (19 January 2022)** — New Theme Rendering Options.

---

## Upgrade path quick reference

| From → To | Codemod? | Risk | Key concern |
|---|---|---|---|
| Any minor/patch within same major | N/A | None | Always safe |
| v5 → v6 | No | Framework | **Vue 2 support deprecated — project must be on Vue 3** |
| v6 → v7 | No | Low | `k-alt` removal, TextArea prefix/suffix wrapper |
| v7 → v8 | Yes (10 packages) | **High** | **Appearance defaults removed — wide visual review**, Grid loader/rows/ref |
| v8 → v9 | Yes (16 packages) | Moderate-High | themeColor values narrowed, Dialog/Window themeColor removed, new default icons, themes 14.x |
| v9 → v10 | Yes (Scheduler) | Low-Moderate | Scheduler form redesign — CSS/tests/custom editors |
| v10 → v11 | Yes (6 packages) | Moderate | Grid `exportAsPdf()` removed, Badge `position`, Scheduler popovers on by default, Menu/TreeView rendering |
| Multi-major skip | Do not skip | Very high | Compound errors — walk each step |

---

## Framework and lifecycle reference

Sources: `project-setup/requirements.md`, `project-setup/vue2-deprecation/index.md`, `project-setup/vue-wrappers-summary/index.md`.

| Topic | Fact |
|---|---|
| Supported Vue | `^3.0.0` — all current Kendo UI for Vue versions |
| Vue 2 (`^2.6.0`) | Deprecated — legacy versions only, no new features |
| Vue 2 / Nuxt 2 end of support | November 2024. Packages released before the deprecation date support both Vue 2 and Vue 3 |
| Vue Wrappers end of support | End of May 2025. Wrapper docs moved to https://github.com/telerik/kendo-vue/tree/master/vue-wrappers-documentation |
| IE 11 | Not supported since the end of 2022 |

Components that were available as Wrappers but had no native Vue equivalent as of the Wrappers deprecation date: Barcode, QR code, Chat, Datasource, Diagram, MulticolumnCombobox, Gantt, Map, MediaPlayer, PivotGrid, TreeMap, Validator. Several of these now have native components (for example Barcode, QRCode, PivotGrid, and Spreadsheet) — check the current component list before advising a replacement. The Wrappers article shows how to use Kendo UI for jQuery components in a Vue project for the rest.
