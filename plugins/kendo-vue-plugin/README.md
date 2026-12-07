# Kendo UI for Vue Plugin

Plugin and [MCP server](https://modelcontextprotocol.io) that bring [Kendo UI for Vue](https://www.telerik.com/kendo-vue-ui) capabilities into AI coding assistants, including component documentation, API references, code generation, accessibility guidance, theming, and layout utilities. The plugin is powered by the Kendo UI for Vue MCP server.

## Prerequisites

- [Node.js](https://nodejs.org/) (for `npx`)
- A valid [Kendo UI for Vue license](https://www.telerik.com/kendo-vue-ui)

## MCP Server

The plugin registers the Kendo UI for Vue MCP server, distributed as [`@progress/kendo-vue-mcp`](https://www.npmjs.com/package/@progress/kendo-vue-mcp) on npm.

| Property | Value |
|----------|-------|
| npm package | `@progress/kendo-vue-mcp` |
| Transport | stdio |
| Launch command | `npx @progress/kendo-vue-mcp@latest` |

The plugin declares the server in [.mcp.json](.mcp.json) and [mcp.json](mcp.json) and starts it automatically, so no manual MCP configuration is needed. It requires an active Telerik license.

### Other setup options

The MCP server can also be set up individually with the Kendo CLI or manually in any [MCP-compatible client](https://modelcontextprotocol.io/clients). See [Agentic UI Generator Getting Started](https://www.telerik.com/kendo-vue-ui/components/ai-tools/agentic-ui-generator/getting-started) and the [AI Tools overview](https://www.telerik.com/kendo-vue-ui/components/ai-tools/agentic-ui-generator). Do not run the plugin and a separately configured MCP server together, as this can cause conflicts and increased token usage.

## Skills

| Skill | What it does |
|-------|-------------|
| `kendo-vue-getting-started` | Scaffolds a new Kendo UI for Vue project or adds Kendo UI for Vue to an existing one |
| `kendo-vue-ui-generator` | Builds or refines complete pages, dashboards, and UI features end-to-end |
| `kendo-vue-component` | Retrieves component docs, API reference, and code examples |
| `kendo-vue-accessibility` | Provides WCAG 2.2 Level AA guidance and component-specific ARIA/keyboard requirements |
| `kendo-vue-layout` | Retrieves Kendo Design System CSS utility classes for layout and spacing |
| `kendo-vue-style` | Generates CSS variables and custom themes using the Kendo Design System |
| `kendo-vue-icon` | Searches the Kendo UI for Vue icon library |
| `kendo-vue-version-upgrade` | Guides Kendo UI for Vue version upgrades, including breaking changes and safe migration paths |
| `kendo-vue-mcp-licensing` | Diagnoses and resolves MCP entitlement failures and `PERMISSION_DENIED` tool-access issues |
| `kendo-vue-product-licensing` | Diagnoses Kendo UI for Vue license activation issues, TKL errors, and watermark/banner failures |

## Usage

### Set up a project

```
Create a new Kendo UI for Vue project called my-app with the Material theme
```
```
Add Kendo UI for Vue to my existing Vue project
```

### Build UI

```
/kendo-vue-plugin:kendo-vue-ui-generator Build an admin dashboard with a data grid, charts, and a sidebar nav
```
```
/kendo-vue-plugin:kendo-vue-ui-generator Generate an order form with validation and a date picker
```

### Ask about a component

```
How do I use the Kendo UI for Vue Grid with server-side paging?
```
```
What props does the Kendo UI for Vue DatePicker accept?
```

Skills are triggered automatically from natural language. You can also invoke them explicitly with a slash command, e.g. `/kendo-vue-plugin:kendo-vue-ui-generator`.