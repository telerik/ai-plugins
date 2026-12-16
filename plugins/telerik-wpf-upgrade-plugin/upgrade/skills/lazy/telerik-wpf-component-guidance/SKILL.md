---
name: telerik-wpf-component-guidance
description: >
  Get Telerik UI for WPF component API guidance by calling the
  telerik-wpf-assistant MCP tool. Use when fixing breaking changes,
  implementing new controls, or answering questions about Telerik component
  usage and configuration.
metadata:
  discovery: lazy
  importance: medium
  traits: .NET|CSharp|VisualBasic|DotNetCore|WPF
---

# Telerik WPF Component Guidance

Use the `telerik-wpf-assistant` MCP tool for Telerik UI for WPF component
APIs, usage patterns, and configuration. For Document Processing APIs (such
as Zip), start with the installed XML API documentation for the resolved
package version and TFM and the official docs for that library, not the WPF
component assistant. XML signatures do not establish runtime behavior.

## When to Use

- Fixing breaking changes and unsure about the replacement API
- Implementing a Telerik control for the first time
- Questions about component properties, events, or methods
- Troubleshooting control behavior or rendering issues
- Looking for code examples (XAML or code-behind) with specific Telerik components

## How to Call

Call `telerik-wpf-assistant` with a clear, specific query and the matching
`component` value:

```
telerik-wpf-assistant(query="How to configure RadGridView column sorting in .NET 8", component="gridview")
```

Include:
- The `component` value for the control (e.g., `gridview`, `richtextbox`,
  `docking`); use `general` for questions not tied to one control
- The specific **component name** in the query (e.g., RadGridView,
  RadRichTextBox, RadDocking)
- The **task or question** (e.g., "add column sorting", "handle SelectionChanged event")
- The **.NET version** if relevant to the API

## When NOT to Use

- **Do NOT use for breaking changes detection** — use `telerik-upgrade-assistant`
  to analyze projects for breaking changes.
- **Do NOT use as a substitute for validation** — follow the caller's build
  and validation requirements even after confirming the API.

## Tips

- The tool has authoritative knowledge of Telerik APIs — prefer its responses
  over general training data, which may be outdated.
- Include the installed Telerik version, Xaml/NoXaml flavor, failing
  statement/diagnostic, and required behavior. Ask for the exact XAML member,
  namespace, event signature, or replacement statement rather than a tutorial.
- Use one focused call for related unknowns in a component. Clarify at most
  once if the response leaves a specific ambiguity. If it is empty or
  unsupported, switch to installed XML and official docs; do not rephrase
  the same query. Reuse evidence for the same API/version/flavor/usage.
- If still unconfirmed, record the exact unresolved question and tool response.
  Do not guess, rephrase skill searches indefinitely, load/decompile Telerik
  DLLs, or start a dependency-wide investigation to answer one member question.
  Installed XML API documentation may confirm signatures, not runtime behavior.
- An unanswered question does not establish that an API is absent. Report an
  unresolved required fix as blocked rather than claiming that migration is
  complete or silently removing behavior.
