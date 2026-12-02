# Getting Started with Kendo UI for Vue — Existing Project

This guide walks you through adding Kendo UI for Vue to an existing Vue project.

Execute the following steps **in order**. Run all provided commands automatically.

---

## Prerequisites

Before you begin, ensure you have:

- **Node.js 18 or later** installed on your machine
- An existing Vue project open in your editor

---

## Step 1: Install Kendo UI for Vue Packages

Install the Kendo UI for Vue packages and dependencies:

```bash
npm i @progress/kendo-data-query @progress/kendo-licensing @progress/kendo-svg-icons @progress/kendo-drawing @progress/kendo-vue-animation @progress/kendo-vue-buttons @progress/kendo-vue-charts @progress/kendo-vue-common @progress/kendo-vue-dateinputs @progress/kendo-vue-dialogs @progress/kendo-vue-dropdowns @progress/kendo-vue-form @progress/kendo-vue-grid @progress/kendo-vue-indicators @progress/kendo-vue-inputs @progress/kendo-vue-intl @progress/kendo-vue-labels @progress/kendo-vue-layout @progress/kendo-vue-popup @progress/kendo-vue-spreadsheet @progress/kendo-vue-pivotgrid @progress/kendo-vue-taskboard
```

Install additional Kendo UI for Vue packages only for the components the application actually uses.

---

## Step 2: Install and Import the Theme

Install the `<theme-display>` theme package:

```bash
npm i <theme-package>
```

Import the CSS file in your main entry file (e.g., `src/main.ts` or `src/main.js`) **before** your existing CSS imports:

```typescript
import '<theme-package>/dist/all.css';
```

Also add the Kendo CSS utilities CDN link in your `index.html` `<head>`:

```html
<link rel="stylesheet" href="https://unpkg.com/@progress/kendo-theme-utils/dist/all.css" />
```

Remove any default dark color-scheme rules from the generated global stylesheet, and keep only the light theme configuration. Then add global body/html styles to prevent dark theme on a white page. Add to your global CSS file (e.g., `src/index.css`):

```css
html, body {
  background-color: var(--kendo-color-app-surface);
  color: var(--kendo-color-on-app-surface);
}
```

---

## Step 3: Activate Kendo License

This step is required to use Kendo UI for Vue components without watermarks and with access to all features:

```bash
npx kendo-ui-license activate
```

---

## Step 4: Run the Application

Build and run the application:

**Verification:** Automatically run the application. Do not just inform the user — execute the following command and keep the application running:

```bash
npm run dev
```

The application should start and open in your browser. Verify that the Kendo UI for Vue components are rendering correctly with the `<theme-display>` theme applied.
