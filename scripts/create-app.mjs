#!/usr/bin/env node

import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';

const STRATEGIES = ['greenfield', 'brownfield'];
const WORKFLOWS = ['simple', 'enhanced'];
const STACKS = ['web-default', 'web-pug', 'cloudflare'];

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--yes') {
      options.yes = true;
      continue;
    }
    if (!argument.startsWith('--')) {
      throw new Error(`Unexpected argument: ${argument}`);
    }
    const key = argument.slice(2);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for ${argument}`);
    }
    options[key] = value;
    index += 1;
  }
  return options;
}

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function yamlString(value) {
  return JSON.stringify(value);
}

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function promptRequired(rl, label, supplied) {
  if (supplied?.trim()) return supplied.trim();
  while (true) {
    const answer = (await rl.question(`${label}: `)).trim();
    if (answer) return answer;
    console.log(`${label} is required.`);
  }
}

async function promptDefault(rl, label, defaultValue, supplied, allowed) {
  const answer = supplied?.trim() || (await rl.question(`${label} [${defaultValue}]: `)).trim() || defaultValue;
  const normalized = answer.toLowerCase();
  if (allowed && !allowed.includes(normalized)) {
    throw new Error(`${label} must be one of: ${allowed.join(', ')}`);
  }
  return normalized;
}

async function write(targetRoot, relativePath, content) {
  const target = path.join(targetRoot, relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content, 'utf8');
}

function projectDocument({ name, objective }) {
  return `---
type: project
title: ${name}
description: Project objective, scope, constraints, and assumptions.
---

# ${name}

## Objective

${objective}

## Scope

To be refined as requirements are discovered.

## Constraints

No project-specific constraints recorded yet.

## Assumptions

No project-specific assumptions recorded yet.
`;
}

function techStackDocument({ stack }) {
  return `---
type: project-technology
title: Technology Stack
description: Selected implementation stack for this project.
---

# Technology Stack

## Preset

\`${stack}\`, configured in \`configuration/project.yaml\` and defined by \`mde/method/defaults/stacks/${stack}.yaml\`.

## Overrides

No project-specific stack overrides recorded yet.
`;
}

function goalDocument({ objective, strategy, workflow, goal }) {
  return `# Work Package

This file defines the active Work Package. Append-only status and trace records provide supporting history.

## Goal

${goal}

## Advances Project Objectives

${objective}

## Scope

Establish the smallest coherent scope needed to achieve the first Goal. Refine this boundary as evidence is discovered.

## Strategy

\`mde/method/strategies/${strategy}.md\`

## Workflow

${workflow[0].toUpperCase()}${workflow.slice(1)} (\`mde/method/workflow/profiles/${workflow}.md\`)

## Initial Vertical Slice

Define and deliver the smallest end-to-end slice that produces useful evidence toward the Goal.

## Completion

- The Goal is achieved within the agreed Scope.
- Specifications, implementation, and verification evidence are materially consistent.
`;
}

async function scaffold(targetRoot, values) {
  const now = new Date().toISOString();
  const methodName = values.workflow[0].toUpperCase() + values.workflow.slice(1);

  await mkdir(targetRoot);

  await write(targetRoot, 'README.md', `# ${values.name}\n\n${values.objective}\n\n## Repository areas\n\n- \`specs/\` - authoritative project and application knowledge\n- \`method/\` - project method selection and shared-method references\n- \`app/\` - implementation and implementation-side tests\n- \`verification/\` - scenarios, results, and reports\n- \`work/\` - current process and supporting work history\n`);
  await write(targetRoot, 'specs/project/project.md', projectDocument(values));
  await write(targetRoot, 'specs/project/techstack.md', techStackDocument(values));
  await write(targetRoot, 'specs/project/configuration/project.yaml', `name: ${yamlString(slugify(values.name))}\nstack: ${yamlString(values.stack)}\n`);
  await write(targetRoot, 'specs/project/integrations/README.md', '# Integrations\n\nNo external integrations recorded yet.\n');
  await write(targetRoot, 'specs/requirements/README.md', '# Requirements\n\nRecord authoritative application requirements here.\n');
  await write(targetRoot, 'specs/architecture/README.md', '# Architecture\n\nRecord project-specific architecture and decisions here.\n');
  await write(targetRoot, 'specs/design/README.md', '# Design\n\nRecord detailed application design here.\n');

  await write(targetRoot, 'app/src/README.md', '# Source\n\nApplication source code belongs here.\n');
  await write(targetRoot, 'app/tests/README.md', '# Tests\n\nImplementation-side test code, fixtures, hooks, and step definitions belong here.\n');
  await write(targetRoot, 'app/docs/README.md', '# Application Documentation\n\nImplementation and operational documentation belongs here.\n');

  await write(targetRoot, 'verification/scenarios/README.md', '# Scenarios\n\nExpected behavior scenarios, primarily Gherkin feature files, belong here.\n');
  await write(targetRoot, 'verification/scenarios/screenshots/README.md', '# Expected Screenshots\n\nExpected screens and visual references belong here. Actual captures belong in \`verification/results/\`.\n');
  await write(targetRoot, 'verification/results/README.md', '# Results\n\nActual outputs produced by verification belong here.\n');
  await write(targetRoot, 'verification/reports/README.md', '# Reports\n\nHuman-readable verification and traceability summaries belong here.\n');

  await write(targetRoot, 'work/goal.md', goalDocument(values));
  await write(targetRoot, 'work/status.jsonl', `${JSON.stringify({ type: 'progress', at: now, text: `Created project ${values.name} and established its first Goal.` })}\n${JSON.stringify({ type: 'next', at: now, text: 'Refine the first vertical slice and begin the selected workflow.', reason: `The ${methodName} workflow is selected.` })}\n`);
  await write(targetRoot, 'work/trace.jsonl', '');
  await write(targetRoot, 'work/questions.md', '# Questions\n\nNo open questions recorded yet.\n');
  await write(targetRoot, 'work/logs/README.md', '# Logs\n\nSession-oriented work logs belong here.\n');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    const name = await promptRequired(rl, 'Application name', options.name);
    const objective = await promptRequired(rl, 'Project objective', options.objective);
    const strategy = await promptDefault(rl, 'Strategy', 'greenfield', options.strategy || (options.yes ? 'greenfield' : undefined), STRATEGIES);
    const defaultGoal = `Deliver the first usable end-to-end slice of ${name}.`;
    const goal = options.goal?.trim() || (options.yes ? defaultGoal : (await rl.question(`First goal [${defaultGoal}]: `)).trim() || defaultGoal);
    const workflow = await promptDefault(rl, 'Workflow', 'simple', options.workflow || (options.yes ? 'simple' : undefined), WORKFLOWS);
    const stack = await promptDefault(rl, 'Stack', 'web-default', options.stack || (options.yes ? 'web-default' : undefined), STACKS);
    const defaultDirectory = slugify(name);
    if (!defaultDirectory) throw new Error('Application name must contain at least one letter or number.');
    const directory = options.directory?.trim() || (options.yes ? defaultDirectory : (await rl.question(`Directory [${defaultDirectory}]: `)).trim() || defaultDirectory);
    const targetRoot = path.resolve(process.cwd(), directory);

    if (await exists(targetRoot)) {
      throw new Error(`Target already exists: ${targetRoot}`);
    }

    await scaffold(targetRoot, { name, objective, strategy, goal, workflow, stack });
    console.log(`\nCreated ${name} at ${targetRoot}`);
    console.log(`Strategy: ${strategy}`);
    console.log(`Workflow: ${workflow}`);
    console.log(`Stack: ${stack}`);
    console.log(`First goal: ${goal}`);
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`create-app: ${error.message}`);
  process.exitCode = 1;
});
