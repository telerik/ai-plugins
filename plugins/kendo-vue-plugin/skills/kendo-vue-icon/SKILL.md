---
name: kendo-vue-icon
description: Searches for icons in the Kendo UI for Vue icon library. Use when the user needs an icon for a specific action, concept, or UI element, or asks about available icons. Trigger on "find icon", "what icon", "icon for", "search icons", "Kendo icons", "SVG icon", "icon library", or when implementing icon-only buttons, decorative icons, or navigation icons.
---

## Kendo UI for Vue — Icon Assistant

### Calling the Icon Assistant

Use the `kendo_icon_assistant` MCP tool to search for icons by name, purpose, or keyword.

**Tool call:**
```
kendo_icon_assistant({
    query="<Description of the icon purpose or keyword>",
    limit=0.3  // Adjust based on expected count: 0.1 for ~1 icon, 0.3 for a few icons, 1.0 for many
})
```

**Examples:**
```
kendo_icon_assistant({
    query="save document",
    limit=0.3
})
```

```
kendo_icon_assistant({
    query="user profile avatar account",
    limit=0.3
})
```

```
kendo_icon_assistant({
    query="navigation arrow chevron",
    limit=0.5
})
```

### Using Icons in Vue

**Prioritize SVG icons over font icons.**

#### SVG Icons (Recommended)

Ensure the required packages are installed (`@progress/kendo-vue-common` contains the `SvgIcon` component):

```bash
npm install @progress/kendo-svg-icons @progress/kendo-vue-common
```

```vue
<script setup lang="ts">
import { SvgIcon } from '@progress/kendo-vue-common';
import { paperclipIcon } from '@progress/kendo-svg-icons';
</script>

<template>
  <SvgIcon :icon="paperclipIcon" />
</template>
```

To get the SVG export name for an icon value returned by the tool, append `-icon` to the value and convert the result from kebab case to camel case (e.g., `paperclip` → `paperclipIcon`). Import it from `@progress/kendo-svg-icons`.

Kendo UI for Vue components that accept an SVG icon take it through their `svgIcon` prop (`:svg-icon="..."` in templates). Check the component's API with `kendo_component_assistant` before wiring an icon.

You can also call `kendo_component_assistant` for the `SvgIcon` component for full API reference and docs.

#### Font Icons (Fallback)

If SVG is not an option, add the font icons CSS reference:

```html
<link rel="stylesheet" href="https://unpkg.com/@progress/kendo-font-icons/dist/index.css" />
```

```vue
<script setup lang="ts">
import { Icon } from '@progress/kendo-vue-common';
</script>

<template>
  <Icon name="paperclip" />
</template>
```

To form a font icon CSS class name, prepend `k-i-` to the icon value and keep it in kebab case (e.g., `k-i-paperclip`).

You can call `kendo_component_assistant` for the `Icon` component for font icon API reference.

### Common Icon Reference

Frequently used icons from `@progress/kendo-svg-icons`:

| Purpose | Import name |
|---|---|
| Add/create | `plusIcon` |
| Remove | `minusIcon` |
| Edit | `pencilIcon` |
| Delete | `trashIcon` |
| Save | `saveIcon` |
| Search | `searchIcon` |
| Filter | `filterIcon` |
| Sort ascending | `sortAscIcon` |
| Sort descending | `sortDescIcon` |
| Navigate up/down/left/right | `chevronUpIcon`, `chevronDownIcon`, `chevronLeftIcon`, `chevronRightIcon` |
| Confirm | `checkIcon` |
| Cancel | `xIcon` |
