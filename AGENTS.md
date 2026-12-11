# Working on mde (the Method and the tools)

This repository holds the MDE Method ([method/](method/)) and the tools that apply it ([tools/](tools/): the `mde` CLI
and the Workbench). Its development policy, like OWF's:

**With every change, mandatory:**

1. **Read first**: the code or the Method's page, its tests, and [tools/features.yml](tools/features.yml) and
   [tools/rules.yml](tools/rules.yml), before changing anything.
2. **Test scenarios**: add or update an automated test for each behaviour of the tools you change. A test's title names
   the rule it proves: `@holds:<id>` (the rule holds) and `@never:<id>` (what the rule forbids doesn't happen).
   (`@rule:<id>` is an application's business rule, the Method's tag; not ours.) A check of an application is one of
   its tests, never a command or a Method step of its own.
3. **[tools/features.yml](tools/features.yml)**: what the tools do, a feature each: its area, what it does, and where it
   is coded, documented and tested.
4. **[tools/rules.yml](tools/rules.yml)**: how they behave, one rule each, its features, and its status: `holds`
   (proved: a `@holds` test, and a `@never` test when it says `never`), `decision`, or `open`.
5. **Version and changelog**: the tools' `package.json` version and [tools/CHANGELOG.md](tools/CHANGELOG.md); a change
   to the Method, its [VERSION.md](method/VERSION.md) and [CHANGELOG.md](method/CHANGELOG.md). Each version once.
6. **Specs**: a decision goes into [specs/](specs/) with the change that makes it.
7. **Check**: `npm test` in tools/ (it includes `src/workbench/test/catalog.test.js`, which fails on a broken catalog
   reference, a rule that holds with no test, or a test naming no rule), and the typecheck (`npx tsc --noEmit -p
   tools`). Node runs the TypeScript by stripping its types: no `enum`, namespace or parameter property. Never start a
   second Workbench to check one: the person's own runs on its port.
8. **Report** what was run and its result: PASS, FAIL, or NOT RUN. Never claim a check that wasn't run.
9. **Commit and push only when asked.**

The framework the applications run on (the runtime and its pages) is in the mdex repository, with its own
[AGENTS.md](../mdex/AGENTS.md) and catalogs.
