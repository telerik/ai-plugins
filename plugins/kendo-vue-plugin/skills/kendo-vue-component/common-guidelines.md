# Kendo UI for Vue — Common Component Guidelines

## Application Architecture

Follow the project's existing Vue and Kendo UI for Vue setup.

**Implementation Patterns:**
- **Vue 3 Single File Components with the Composition API (Recommended):** Use `<script setup lang="ts">` for new pages and components
- **Declarative templates:** Prefer markup in the component's `<template>` over a render function using Vue's `h()`
- **Avoid VNode cloning:** Do not clone VNodes with `cloneVNode` or `vNodeClone` when templates, slots, props, or supported component APIs can achieve the same result

## Package Installation

Always use minimal, targeted package installation.

**Process:**
1. Identify the required components
2. Confirm whether each component's required Kendo UI for Vue package and documented dependencies are already declared in the project
3. Install only missing, required packages using the project's approved package-management workflow

**Example:**
```bash
npm install @progress/kendo-vue-grid
```

Do not install the entire Kendo UI for Vue suite unless the user explicitly requests a full setup. Install only the packages needed for the components being implemented. Preserve the application's existing Kendo theme import and license setup.

## Implementation Rules

- Keep component imports named and limited to the components actually used.
- Use the installed component's documented props, slots, and events. Use `v-model` only when that component supports it; otherwise bind its state and update it through the documented events.
- Omit Kendo component props when their default values provide the desired behavior, unless explicitly showcasing a specific prop.
- Keep data flow predictable, use stable `:key` values with `v-for`, and handle loading, errors, and empty data in data-driven views where appropriate.
- When using TypeScript, type source data and handlers using the component's exported types where available; avoid `any` and unsafe casts.

## Component Naming Awareness

Whenever a component name is mentioned — regardless of how it's written (all lowercase, all uppercase, mixed case, separate words, or with minor typos) — always look up the correct component documentation.

**Key points:**
- Match component names case-insensitively and robustly to minor variations
- If someone refers to a component (e.g., "button", "BUTTON", "BuTtOn"), match it to the correct component (`Button`)
- After matching, use the example or information associated with that component
