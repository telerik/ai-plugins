---
name: kendo-vue-getting-started
description: Creates a new Kendo UI for Vue project from scratch or adds Kendo UI for Vue to an existing project. Use when the user wants to set up, scaffold, bootstrap, or get started with a Vue application using Kendo UI for Vue. Trigger on "create new Vue project", "set up Kendo UI for Vue", "add Kendo UI for Vue to my app", "scaffold Vue with Kendo", "getting started with Kendo UI for Vue", "bootstrap Vue project", "install kendo-vue".
allowed-tools: Bash
---

# Kendo UI for Vue — Getting Started

## Arguments

Usage: `/kendo-vue-getting-started [mode] [project-name] [--theme=<theme>]`

- `[mode]`: `new` (default) — create a brand-new project with the Kendo CLI, or `existing` — add Kendo UI for Vue to an existing project
- `[project-name]`: The name for your project (default: `kendo-vue-app`). Only used in `new` mode.
- `[--theme=<theme>]`: One of `meridian` (default), `default`, `bootstrap`, `material`, `fluent`

## Instructions

1. Determine the mode from `$ARGUMENTS`:
   - If `$ARGUMENTS` contains `existing`, `add`, `existing-project`, or `add-to-existing` (case-insensitive) → read and follow [existing-project.md](existing-project.md)
   - Otherwise → read and follow [new-project.md](new-project.md) (this is the default)

2. Extract the project name from `$ARGUMENTS`. If no name is provided, use `kendo-vue-app`.

3. Extract the theme from `$ARGUMENTS` (e.g., `--theme=bootstrap`). If no theme is provided, use `meridian`.

4. Replace every placeholder in the loaded setup file:
   - `<project-name>` → the actual project name
   - `<theme>` → the chosen theme (`meridian`, `default`, `bootstrap`, `material`, or `fluent`)
   - `<theme-package>` → the npm package for the theme:
     - `meridian` → `@progress/kendo-theme-meridian`
     - `default` → `@progress/kendo-theme-default`
     - `bootstrap` → `@progress/kendo-theme-bootstrap`
     - `material` → `@progress/kendo-theme-material`
     - `fluent` → `@progress/kendo-theme-fluent`
   - `<theme-display>` → the human-readable name:
     - `meridian` → `Meridian`
     - `default` → `Default`
     - `bootstrap` → `Bootstrap`
     - `material` → `Material Design`
     - `fluent` → `Fluent UI`

5. Run all commands sequentially. **Do not skip any step.**

6. After completing all steps, run the application and keep it running.

In both modes, prefer Vue 3 SFCs with `<script setup lang="ts">`; use documented component props, slots, and events. Do not assume a component supports `v-model` without checking its API.