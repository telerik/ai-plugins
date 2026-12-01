# Applying CSS Variables in Kendo UI for Vue

Apply generated CSS variables in your Vue application using one of these methods:

## Method 1: Global CSS (Recommended)

Add to the global stylesheet imported in `src/main.ts` (for example `src/index.css` in a Kendo CLI-generated app):

```css
:root {
  /* Add the CSS variables here */
}
```

## Method 2: Scoped Styles in a Single File Component

```vue
<template>
  <div class="themed-container">Content</div>
</template>

<style scoped>
.themed-container {
  color: var(--your-color-variable);
  background: var(--your-background-variable);
}
</style>
```

## Method 3: Dynamic Styles with v-bind in CSS

```vue
<script setup lang="ts">
import { ref } from 'vue';

const accent = ref('var(--kendo-color-primary)');
</script>

<template>
  <div class="themed-container">Content</div>
</template>

<style scoped>
.themed-container {
  border-color: v-bind(accent);
}
</style>
```

## Method 4: Dynamic Theme Switching

```vue
<script setup lang="ts">
import { ref, watchEffect } from 'vue';

const theme = ref<'light' | 'dark'>('light');

watchEffect(() => {
  const root = document.documentElement;
  if (theme.value === 'dark') {
    root.style.setProperty('--your-color-variable', '#ffffff');
    root.style.setProperty('--your-background-variable', '#1a1a1a');
  } else {
    root.style.setProperty('--your-color-variable', '#000000');
    root.style.setProperty('--your-background-variable', '#ffffff');
  }
});

const toggleTheme = () => {
  theme.value = theme.value === 'light' ? 'dark' : 'light';
};
</script>

<template>
  <button @click="toggleTheme">Toggle theme</button>
</template>
```

## Best Practices

- **One theme import only** — never import more than one Kendo theme package in the same application. Mixing themes (e.g., Default + Bootstrap) causes cascade conflicts and doubles CSS bundle weight.
- Always reference semantic colors through Kendo CSS variables rather than hardcoded hex values:
  - ✅ `var(--kendo-color-success)` not `#28a745`
  - ✅ `var(--kendo-color-error)` not `#dc3545`
- Custom content inside Grid cell templates and custom component templates must use CSS variables — never hardcoded light colors:
  - ✅ `color: var(--kendo-color-on-app-surface); background: var(--kendo-color-surface-alt)`
  - ❌ `color: #333; background: #ffffff`
