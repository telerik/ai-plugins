# Getting Started with Kendo UI for Vue — New Project

This guide walks you through creating a new Vue project using the Kendo CLI and setting up Kendo UI for Vue.

Execute the following steps **in order**. Run all provided commands automatically.

---

## Prerequisites

Before you begin, ensure you have:

- **Node.js 20.19 or later** installed on your machine
- If Node.js is not available, install the latest Node.js automatically as a preliminary step before running any `npm` or `kendo` commands

---

## Step 1: Ensure Kendo CLI is Installed

Install the Kendo CLI tool globally:

```bash
npm i -g @progress/kendo-cli@latest
```

This CLI handles the entire project setup including all necessary dependencies and configurations.

---

## Step 2: Create the Project

Create a new Kendo UI for Vue project using the CLI:

```bash
kendo create vue vite <project-name> --theme=<theme>
```

This command creates a complete Kendo UI for Vue project with Vite and TypeScript, including:
- All necessary Kendo UI for Vue packages
- Theme packages (`<theme-display>` theme)
- A sample page (`src/App.vue`) and a global stylesheet (`src/index.css`) that imports the theme and `@progress/kendo-theme-utils`
- Project structure

Navigate to the project directory and install dependencies:

```bash
cd <project-name>
npm install
```

---

## Step 3: Activate Kendo License

This step is required to use Kendo UI for Vue components without watermarks and with access to all features:

```bash
npx kendo-ui-license activate
```

---

## Step 4: Run the Application

The Kendo CLI has set up everything you need. Start the development server:

**Verification:** Automatically run the application. Do not just inform the user — execute the following command and keep the application running:

```bash
cd <project-name> && npm run dev
```

The application should start and open your browser to see your Kendo UI for Vue application.

---

## Step 5: Create Sample Page

Before adding new content to the homepage, clear all existing CSS on the page. Remove or reset any custom styles that might conflict with the new content.

Replace the content of `src/App.vue` with the following to showcase Kendo UI for Vue features and verify components are working correctly:

```vue
<script setup lang="ts">
import { Card, CardHeader, CardTitle, CardBody } from '@progress/kendo-vue-layout';
</script>

<template>
  <div class="k-d-flex k-flex-col k-gap-5 k-p-6 k-container">
    <div class="k-d-flex k-flex-col k-align-items-center k-gap-3 k-py-4">
      <h1 class="k-h2 k-text-center">Kendo UI for Vue</h1>
      <p class="k-h5 k-text-center k-color-subtle k-font-weight-normal k-max-w-3xl">
        Create sophisticated Vue UIs with AI-powered agents using natural language prompts
      </p>
    </div>

    <div class="k-text-center k-py-2">
      <p class="k-font-size-lg k-font-weight-bold k-mb-4">
        😊 Ready to build? Copy any prompt below directly into your coding agent to get started
      </p>
      <div class="k-d-grid k-grid-cols-3 k-gap-4 k-max-w-screen-xl k-mx-auto">
        <div class="prompt-box k-p-4 k-rounded-md">
          <p class="k-font-family-monospace k-text-base k-m-0">
            '#kendo_ui_generator Create a dashboard with sales charts, revenue KPIs, and a recent orders grid'
          </p>
        </div>
        <div class="prompt-box k-p-4 k-rounded-md">
          <p class="k-font-family-monospace k-text-base k-m-0">
            '#kendo_ui_generator Create an ecommerce product details page with product images, specifications, reviews, and an add to cart button'
          </p>
        </div>
        <div class="prompt-box k-p-4 k-rounded-md">
          <p class="k-font-family-monospace k-text-base k-m-0">
            '#kendo_ui_generator Build a registration form with email and password inputs, where did you learn about us text area, and agreement checkbox'
          </p>
        </div>
      </div>
    </div>

    <div class="k-text-center">
      <p class="k-font-size-lg k-font-weight-bold k-mb-0 k-mt-4">
        🛠 Explore the tools available to help you build faster
      </p>
    </div>

    <div class="k-d-grid k-grid-cols-3 k-gap-5 k-max-w-screen-xl k-mx-auto">
      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">🎨 UI Generator</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Build complete pages and sections from a plain-language description, combining the right tools automatically.</p>
          <p class="k-font-size-lg"><strong>Examples:</strong> Dashboards, landing pages, admin panels</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">🧩 Component Assistant</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Generate Vue components with the necessary configuration tailored to your specific requirements.</p>
          <p class="k-font-size-lg"><strong>Components:</strong> Grid, Chart, Scheduler, Form, Navigation</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">📐 Layout Assistant</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Build and arrange layouts, spacing your UI elements precisely for any screen size without writing custom CSS.</p>
          <p class="k-font-size-lg"><strong>Utilities:</strong> Flexbox, Grid, Spacing, Typography</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">🎯 Icon Assistant</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Find the right icon for any action or concept and get it wired up with the correct Vue syntax.</p>
          <p class="k-font-size-lg"><strong>Features:</strong> Suggests the best icons based on your scenario</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">♿ Accessibility Assistant</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Ensure your components meet modern accessibility standards and best practices for inclusive design.</p>
          <p class="k-font-size-lg"><strong>Checks:</strong> ARIA attributes, keyboard navigation, color contrast, screen reader support</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader class="k-py-2">
          <CardTitle><span class="card-title k-font-weight-bold">🎨 Style Assistant</span></CardTitle>
        </CardHeader>
        <CardBody>
          <p class="k-mb-3 k-font-size-lg">Apply a custom color scheme or brand identity consistently across all components in one step.</p>
          <p class="k-font-size-lg"><strong>Customization:</strong> Color schemes, branding, appearance</p>
        </CardBody>
      </Card>
    </div>
  </div>
</template>

<style scoped>
.prompt-box {
  position: relative;
  border-radius: var(--kendo-border-radius-lg, 0.375rem);
  border: 2px solid transparent;
  background: linear-gradient(#fff, #fff) padding-box,
    linear-gradient(105deg, #c158e4 11.99%, #0bf 49.33%, #001dff 88.12%) border-box;
  box-shadow: var(--kendo-elevation-4);
}

.card-title {
  font-size: 1.2rem;
  letter-spacing: 0.01em;
}
</style>
```
