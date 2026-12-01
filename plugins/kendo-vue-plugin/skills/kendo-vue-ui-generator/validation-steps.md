# Kendo UI for Vue — Code Validation & Quality Assurance

## Comprehensive Code Validation Checklist

Execute these validation steps systematically to ensure high-quality, maintainable code.

> **Note:** There is no automated validator tool for Kendo UI for Vue. Use `npm run build` to check compilation and manually review each section below.

---

## Build Check

Run the build before considering the task complete:

```bash
npm run build
```

Fix **all** TypeScript (`vue-tsc`) and build errors before proceeding. If a component API is unclear, use `kendo_component_assistant` to look up the correct props, events, and slots.

---

## Vue Component Validation

**Component Structure:**
- Use Vue 3 single-file components with `<script setup lang="ts">` and the Composition API
- Correct component naming convention (PascalCase)
- Appropriate file organization (components, composables, utils)
- Props and emits typed with `defineProps` / `defineEmits` where needed
- `v-model` used only where the Kendo UI for Vue component documents it; otherwise bind state through documented props and events

---

## Kendo UI for Vue Setup Validation

**UI Library Setup:**
- Kendo UI for Vue components imported as named imports from the correct `@progress/kendo-vue-*` packages
- Kendo theme properly loaded and applied (one theme only — never mix theme packages)
- Kendo license properly configured (`npx kendo-ui-license activate` has been run)
- Globalization and localization properly configured for Kendo UI for Vue components
- Required Kendo UI for Vue dependencies installed and up-to-date

---

## Grid-Specific Validation

- Grid has an explicit height (e.g., `:style="{ height: '500px' }"`) — the default `scrollable` scroll mode requires it; without it, the Grid renders all rows and expands the page indefinitely
- Grid features (sorting, filtering, paging, grouping) enabled only when the workflow requires them

---

## Performance Optimization

**Performance Best Practices:**
- `computed` for derived state instead of recomputing in the template
- Stable `:key` values for `v-for` list rendering with Kendo UI for Vue components
- Efficient rendering patterns to prevent unnecessary re-renders
- Lazy loading of routes or heavy components when appropriate
- Virtualization enabled for large datasets in Kendo UI for Vue components
- Only required Kendo UI for Vue packages imported and tree-shaken

---

## Theme & Styling Validation

**Kendo UI for Vue Theme & Styling:**
- Prioritize the Kendo Design System utilities
- Avoid custom CSS or other framework classes
- Do not use inline styles
- Consistent Kendo theme application across all components
- Custom theme variables properly defined and scoped
- Brand colors integrated with Kendo UI for Vue component themes
- Proper theme switching functionality (if implemented)
- Only ONE theme import exists across the application
- Theme import mechanism is consistent with existing project setup
- Dark theme completeness: `html, body` styled with `var(--kendo-body-bg)` and `var(--kendo-body-text)`

---

## Accessibility Validation

- Accessibility guidelines retrieved and applied to all components
- All components meet WCAG 2.2 Level AA standards
- ARIA attributes present where needed
- Keyboard navigation works for all interactive elements
- Visible focus indicators on all focusable elements
- Color contrast meets minimum ratios (4.5:1 body text, 3:1 large text/UI)

---

## General Code Quality

**File Organization:**
- Files properly named using appropriate conventions
- Components logically grouped in appropriate directories
- Clear separation of concerns between files

**Performance Best Practices:**
- Optimized rendering patterns
- Minimal unnecessary re-renders
- Efficient data handling
