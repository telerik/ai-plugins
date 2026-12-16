import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import yaml from 'js-yaml';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

function readSkill(file) {
  const text = readFileSync(file, 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  assert.ok(frontmatter, `Missing frontmatter: ${file}`);
  return { ...yaml.load(frontmatter[1]), body: text.slice(frontmatter[0].length) };
}

for (const product of ['winforms', 'wpf']) {
  const skills = path.join(repoRoot, 'plugins', `telerik-${product}-upgrade-plugin`,
    'upgrade', 'skills');
  const extension = path.join(skills, 'extensions', `telerik-${product}-workflow-efficiency`);

  test(`${product}: efficiency guidance reaches execution and review for every standalone scenario`, () => {
    const skill = readSkill(path.join(extension, 'SKILL.md'));
    const metadata = skill.metadata;
    assert.equal(metadata.discovery, 'scenarioExtension');
    const scenarios = readdirSync(path.join(skills, 'scenarios'), { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => readSkill(path.join(skills, 'scenarios', entry.name, 'SKILL.md')).name);
    assert.deepEqual([...metadata['extends-scenario']].sort(), scenarios.sort());
    assert.deepEqual(metadata.scope, ['Execution', 'IntegrityReview']);
    assert.equal(typeof metadata.order, 'number');

    for (const scope of metadata.scope) {
      const instructionFile = metadata.scopeInstructions?.[scope] ?? 'SKILL.md';
      const fullPath = path.resolve(extension, instructionFile);
      assert.ok(fullPath.startsWith(`${extension}${path.sep}`), 'Scope path escapes extension');
      assert.ok(existsSync(fullPath), `Missing instructions for ${scope}`);
      const instructions = readFileSync(fullPath, 'utf8');
      assert.ok(instructions.trim().length > 0);
    }

    assert.match(skill.body, /initial verdict[\s\S]*clean PASS[\s\S]*review\.md/);
    assert.match(skill.body, /one bounded, unresolved question/);
    assert.ok(existsSync(path.join(skills, 'lazy',
      `telerik-${product}-component-guidance`, 'SKILL.md')));
  });

  test(`${product}: evidence reuse retains licensing and changed-input safeguards`, () => {
    const execution = readFileSync(path.join(extension, 'scopes', 'execution.md'), 'utf8');
    assert.match(execution, /configuration, toolchain,[\s\S]*build-relevant inputs/);
    assert.match(execution, /license inputs[\s\S]*TKL results/);
    assert.match(execution, /do not dispatch a second review while one is[\s\S]*active/);

    const licensing = readSkill(path.join(skills, 'lazy',
      `telerik-${product}-license-verification`, 'SKILL.md')).body;
    assert.match(licensing, /Reuse it only when[\s\S]*license inputs are unchanged/);
    assert.match(licensing, /preflight[\s\S]*alone is insufficient/);
  });

  test(`${product}: warnings are reported as known issues and never gate a task`, () => {
    const verification = readSkill(path.join(skills, 'lazy',
      `telerik-${product}-migration-verification`, 'SKILL.md')).body;
    assert.match(verification, /\*\*Build gate\*\*[\s\S]*?0 errors[\s\S]*?no\s+blocking `TKL\*` diagnostics/);
    assert.match(verification, /Report only[\s\S]*Dependency-graph[\s\S]*MSB3277/);
    assert.match(verification, /\*\*Known issues\*\*/);

    const execution = readFileSync(path.join(extension, 'scopes', 'execution.md'), 'utf8');
    assert.match(execution, /not a warning-free\s+build/);
    assert.match(execution, /never return `STATUS: blocked`/);
    const review = readSkill(path.join(extension, 'SKILL.md')).body;
    assert.match(review, /Do not raise a finding, or return CHANGES NEEDED, because the build has\s+warnings/);

    for (const entry of readdirSync(path.join(skills, 'scenarios'), { withFileTypes: true })
      .filter(candidate => candidate.isDirectory())) {
      const scenario = readFileSync(path.join(skills, 'scenarios', entry.name, 'SKILL.md'), 'utf8');
      assert.match(scenario, /^## Build Warnings Policy$/m,
        `${entry.name} is missing a Build Warnings Policy section`);
      assert.match(scenario, /\*\*Override for this scenario:\*\*/, entry.name);
      assert.match(scenario, /`complete_task`\s+without `failed`/, entry.name);
    }
  });

  const versionScenario = path.join(skills, 'scenarios', `telerik-${product}-version-upgrade`);
  const readLazy = name => readSkill(path.join(skills, 'lazy', `telerik-${product}-${name}`, 'SKILL.md')).body;

  test(`${product}: an executor timeout preserves an active review without accepting a stale verdict`, () => {
    const handoff = readFileSync(path.join(extension, 'scopes', 'execution.md'), 'utf8');
    assert.match(handoff, /Before TaskExecutor dispatches[\s\S]*`progress-details\.md`[\s\S]*Review: pending[\s\S]*reviewer ID/);
    assert.match(handoff, /Without Git, before editing[\s\S]*task-local originals/);
    if (product === 'winforms') {
      assert.match(handoff, /converter modifies, use its `\.bak` files from this conversion/);
    }

    const lifecycle = readSkill(path.join(versionScenario, 'SKILL.md')).body;
    assert.match(lifecycle, /times out,[\s\S]*`progress-details\.md` for a pending[\s\S]*without cancelling or duplicating a live review/);
    assert.match(lifecycle, /reuse a completed `review\.md` verdict only\s+if its reviewed state matches the current change set and decisions/);
  });

  test(`${product}: file fixes reuse matching findings and still validate the final project`, () => {
    const execution = readFileSync(path.join(versionScenario, 'execution.md'), 'utf8');
    assert.match(execution, /A fix task starts from those\s+findings, not a fresh project-wide analysis/);
    assert.match(execution, /### Final Validation[\s\S]*final project-wide analysis[\s\S]*required build and tests/);
    const planning = readFileSync(path.join(versionScenario, 'planning.md'), 'utf8');
    assert.ok(planning.split(/\r?\n/).some(line =>
      line.startsWith('| N |') && line.includes(`telerik-${product}-breaking-changes`)));

    const breaking = readLazy('breaking-changes');
    assert.match(breaking, /\*\*Fix:\*\* reuse the detection task's findings[\s\S]*in-scope source and relevant reference inputs\s+still match/);
    assert.match(breaking, /\*\*Final validation:\*\* run one project-wide analysis per supported project/);
    assert.match(breaking, /After retargeting, pass the recorded original\s+`fromVersion` explicitly/);
    assert.match(breaking, /later-task error[\s\S]*focused compile or test[\s\S]*final build must still pass/);
    if (product === 'winforms') {
      assert.match(breaking, /`projectPath`[\s\S]*`\.csproj` \*\*or `\.vbproj`\*\*/);
    }
  });

  test(`${product}: Document Processing lookups use resolved package docs without assuming runtime compatibility`, () => {
    const guidance = readLazy('component-guidance');
    assert.match(guidance, /Document Processing APIs[\s\S]*installed XML API documentation for the resolved\s+package version and TFM/);
    const assistant = product === 'winforms' ? 'WinForms' : 'WPF';
    assert.match(guidance, new RegExp(`not the\\s+${assistant}\\s+component assistant`));
    assert.match(guidance, /empty or\s+unsupported, switch to installed XML and official docs/);
    if (product === 'winforms') {
      assert.match(guidance, /converter `itemsToReview`, keep the playbook's required sequential\s+per-item calls/);
    }

    const breaking = readLazy('breaking-changes');
    assert.match(breaking, /behavior-sensitive changes, use a focused runtime check[\s\S]*signatures and analyzer results\s+do not prove compatibility/);
  });

  const versionExtension = path.join(skills, 'extensions',
    product === 'winforms' ? 'telerik-for-dotnet-version-upgrade' : 'telerik-wpf-for-dotnet-version-upgrade');
  const readScope = scope => readFileSync(path.join(versionExtension, 'scopes', `${scope}.md`), 'utf8');

  test(`${product}: unavailable assessment tools defer feed evidence without inventing a failure`, () => {
    const assessment = readScope('assessment');
    assert.match(assessment, /record `feedStatus: unverified`/);
    assert.match(assessment, /Do not mark the feed unavailable,[\s\S]*fail assessment solely because this\s+worker cannot verify it/);
    assert.match(assessment, /Only a completed check can establish `auth-required`, `unreachable`, or\s+`not-found`/);
    assert.match(assessment, /\*\*Pending validation\*\*/);

    const planning = readScope('planning');
    assert.match(planning, /Never claim the feed\s+was confirmed when assessment recorded `unverified`/);
    assert.match(planning, /shell\/network-capable preflight,\s+before any project edits/);
    assert.match(readScope('execution'), /Proceed only with `feedStatus: available`/);
  });

  test(`${product}: feed checks require exact mapped releases, not source registration or search`, () => {
    const feed = readSkill(path.join(skills, 'lazy',
      `telerik-${product}-nuget-feed-setup`, 'SKILL.md')).body;
    assert.match(feed, /candidate target (?:UI )?version/);
    assert.match(feed, /For \*\*both feeds\*\*[\s\S]*every\s+mapped package ID at (?:the|its) \*\*exact candidate version\*\*/);
    assert.match(feed, /registration or PackageBaseAddress\s+metadata/);
    assert.match(feed, /generic\s+package search alone is never sufficient|generic package search alone is never sufficient/);
    assert.match(feed, /Do not install packages or edit project files until status is `available`/);
    if (product === 'wpf') {
      assert.match(feed, /including required\s+theme and flavor-neutral packages/);
      assert.match(feed, /different version or flavor does not validate the plan/);
    }
  });

  test(`${product}: target-release licensing routes setup, migration and verification separately`, () => {
    const execution = readScope('execution');
    const decision = execution.split('## Licensing Decision (Both Paths)')[1];
    assert.ok(decision, 'Execution must define the licensing decision');
    assert.match(decision, /\*\*resolved target Telerik version\*\*/);
    assert.match(decision, /\*\*Before Q1 2025[\s\S]*?`not-applicable`[\s\S]*?Do not add `Telerik\.Licensing`/);
    assert.match(decision, /MCP server's own license prerequisite is separate/);
    assert.match(decision, new RegExp('with `none` or incomplete activation[\\s\\S]*?`telerik-' + product + '-license-key-setup`'));
    assert.match(decision, /with `script-key`[\s\S]*?only after\s+explicit\s+consent is recorded/);
    assert.match(decision, /If declined, preserve the supported script-key mechanism/);
    assert.match(decision, /with `nuget-file` or `nuget-envvar`[\s\S]*?do not re-run script-key migration/);
    assert.match(decision, /hybrid-manual-registration[\s\S]*?preserve the required\s+`EvidenceAttribute` and manual `Register\(\)` call/);

    const planning = readScope('planning');
    assert.match(planning, /Licensing consent is separate/);
    assert.doesNotMatch(execution, /Run, in order, unconditionally/);
    const review = readSkill(path.join(versionExtension, 'SKILL.md')).body;
    assert.match(review, /script-key migration has explicit\s+consent/);
    assert.match(review, /host-required hybrid registration is preserved/);
  });
}

test('WinForms: feed probes and mapping use the target release package naming', () => {
  const lazy = path.join(repoRoot, 'plugins', 'telerik-winforms-upgrade-plugin',
    'upgrade', 'skills', 'lazy');
  const feed = readSkill(path.join(lazy, 'telerik-winforms-nuget-feed-setup', 'SKILL.md')).body;
  assert.match(feed, /before `2026\.3\.812`,\s+feature IDs use `UI\.for\.WinForms\.\*`/);
  assert.match(feed, /pre-`2026\.3\.812` Common package probe uses\s+`UI\.for\.WinForms\.Common` at the selected exact version/);
  assert.doesNotMatch(feed, /dotnet package search Telerik\.UI\.for\.WinForms\.Common/);

  const mapping = readSkill(path.join(lazy, 'telerik-winforms-assembly-mapping', 'SKILL.md')).body;
  assert.match(mapping, /inside a \.NET or Telerik version upgrade, use the candidate target version,\s+not the old assembly version/);
  assert.match(mapping, /Keep the detected version only for a\s+reference-only migration/);
});

test('WinForms: every package-helper contract identifies mutation before restore', () => {
  const skills = path.join(repoRoot, 'plugins', 'telerik-winforms-upgrade-plugin',
    'upgrade', 'skills');
  const scenario = path.join(skills, 'scenarios', 'telerik-winforms-control-conversion');
  for (const file of [
    path.join(scenario, 'SKILL.md'),
    path.join(skills, 'lazy', 'telerik-winforms-conversion', 'SKILL.md'),
  ]) {
    const text = readFileSync(file, 'utf8');
    const row = text.split(/\r?\n/).find(line => line.startsWith('| `telerik_add_package_reference`'));
    assert.match(row, /Adds the missing[\s\S]*csprojModified[\s\S]*Does not restore/);
    assert.doesNotMatch(row, /[Ii]nstall instructions/);
  }
  const execution = readFileSync(path.join(scenario, 'execution.md'), 'utf8');
  assert.match(execution, /finish research and enrich `task\.md`[\s\S]*before calling it/);
  assert.match(execution, /Pin an inserted wildcard to the confirmed[\s\S]*version before restoring/);
});

test('WinForms: conversion plans group checkpoints without dropping per-class validation', () => {
  const scenario = path.join(repoRoot, 'plugins', 'telerik-winforms-upgrade-plugin',
    'upgrade', 'skills', 'scenarios', 'telerik-winforms-control-conversion');
  const planning = readFileSync(path.join(scenario, 'planning.md'), 'utf8');
  assert.match(planning, /One setup task per project[\s\S]*activation verification, and the baseline build/);
  assert.match(planning, /One task per class pair/);
  assert.match(planning, /One finalization task per project[\s\S]*full build before theming, theme setup,[\s\S]*final build/);

  const execution = readFileSync(path.join(scenario, 'execution.md'), 'utf8');
  assert.match(execution, /initial `\.cs` \/ `\.vb` control[\s\S]*conversion/);
  assert.match(execution, /narrowly scoped compiler\/API fixes[\s\S]*are allowed/);
  assert.match(execution, /A mapping cannot be confirmed[\s\S]*do not[\s\S]*guessed type\/property/);
  assert.match(execution, /Warnings only, no errors[\s\S]*Do not return\s+`blocked`/);

  assert.doesNotMatch(planning, /builds clean/);
  assert.match(planning, /Done when:[^\n]*0 errors and no blocking `TKL\*` diagnostics/);
});
