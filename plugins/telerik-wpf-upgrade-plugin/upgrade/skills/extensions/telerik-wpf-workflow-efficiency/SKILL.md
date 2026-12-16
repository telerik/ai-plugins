---
name: telerik-wpf-workflow-efficiency
description: >
  Scoped execution handoffs and evidence-based review for Telerik WPF
  scenarios. Reuses valid checks without weakening error, licensing, or review
  gates; non-blocking warnings are reported as known issues, not a gate.
metadata:
  discovery: scenarioExtension
  extends-scenario: [telerik-wpf-version-upgrade, telerik-wpf-assembly-to-nuget, telerik-wpf-licensing]
  traits: .NET|CSharp|VisualBasic|DotNetCore|WPF
  order: 110
  scope: [Execution, IntegrityReview]
  scopeInstructions:
    Execution: scopes/execution.md
---

# Telerik WPF Review Scope

This body supplies the IntegrityReview scope. The host still owns review,
model selection, lifecycle, and continuation; this extension replaces none of
those rules.

- Review the actual changed source/XAML/configuration and its callers in one
  complete pass. Use supplied original backups when there is no Git repository;
  do not require Git initialization.
- Reuse recorded checks for matching scope and unchanged inputs. Check the
  changed references and resolved NuGet assets when package/version/TFM is
  in question. A restore proves resolution, not runtime behavior. Investigate
  concrete API, binding, licensing, or theme risks, not the whole dependency
  graph. A follow-up starts from `review.md` under the host's review rules.
- Preserve the recorded Xaml/NoXaml flavor. Check changed theme references
  and dictionaries, including copied XAML refresh/defer decisions.
- For an unresolved Telerik API question, use `telerik-wpf-component-guidance`.
  Do not delegate a lookup solely to re-prove restored metadata. If another
  investigator is necessary, give it one bounded, unresolved question.
- Review implementation correctness, not research-note ordering or handoff
  verbosity. Missing lookup evidence is not proof of an invented dependency.
- Do not raise a finding, or return CHANGES NEEDED, because the build has
  warnings. Under `telerik-wpf-migration-verification`'s **Warning Policy**,
  only errors (including XAML compile errors), blocking `TKL*` diagnostics, and
  an actual suppression (`NoWarn`, `#pragma`, a changed warning severity) are
  findings. A dependency-graph warning such as `MSB3277` recorded under
  **Known issues** is reported, not silenced; flag it only when it is missing
  from the record.
- Write the initial verdict, including a clean PASS, to the task's supplied
  `review.md` during this same review. The host permits a clean review record;
  creating it now avoids a second agent solely to record the verdict.
- Return all findings together and state runtime/Designer limits explicitly;
  a static PASS must not claim interactive checks were run.
