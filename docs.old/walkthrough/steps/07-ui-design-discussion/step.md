---
id: 07-ui-design-discussion
title: UI Design Discussion Plan 002
phase: Discovery
---

# UI Design Discussion Plan 002

## Objective

Use design discussion and prototype-style review to shape UI pages.

## Expected Learning

The user understands how this step contributes to the MDE method simulator and what artifacts or decisions it produces.

## Concepts

- Prototype
- UI Catalog
- Discussion
- Page Design


## User Input / Command

See the recorded walkthrough content below.

## AI / MDE Response

See the recorded walkthrough content below.

## Actions Taken

This step demonstrates the actions shown in the recorded walkthrough content.

## Artifact Changes / Outputs

Artifacts and screenshots referenced by this step are shown in the recorded walkthrough content.

## Why This Matters

This step teaches the method by showing the user input, AI/MDE response, and resulting artifacts in context.

---

# Recorded Walkthrough Content

## Step 2 — UI Design Discussion (plan 002)

Exercises: UI-DESIGN-015 (consult user about design), UI-DESIGN-020 (consult ui-patterns catalog), UI-DESIGN-040 (template as checklist), UI-DESIGN-090 (consult ui-catalog before creating new pages), UI-DESIGN-100 (maintain ui-catalog).

### Steps

```bash
 
 mde start design key UI pages

```
2. When AI starts intake, expect a **design proposal** in chat — not just questions about fields. Should look like:
   > "Based on your capabilities, I propose these pages:
   > - employee-list (list-with-detail pattern)
   > - employee-detail (detail-profile pattern)
   > - employee-edit (form pattern)
   >
   > Flow: list → click row → detail; detail → edit button → edit.
   > Any pages to add/remove? Pattern preferences? Confirm to proceed."
3. Respond: "yes, but add an employee dashboard for managers." Confirm.
4. AI then asks about fields per page (per UI-DESIGN-040).
5. Approve when ready.
6. Inspect:
   - `specs/application/design/UI/pages/`
   - `specs/application/ui-catalog.md`
   - Plan's scope.md (Intent should be UI design).

### Expected

- AI's first message contains a **design proposal** (page set, patterns, flow), not just field questions. If it goes straight to "what fields does employee-list have?" → that's the UI-DESIGN-015 violation we just fixed.
- AI consults the ui-patterns catalog before naming patterns. If no catalog match exists for a proposed pattern, AI surfaces the gap explicitly.
- AI consults ui-catalog before creating page Specs files. Since this is the first plan touching pages, no duplicates exist; all 4 pages are net-new.
- After `mde go`, `specs/application/design/UI/pages/` has 4 .md files (one per page).
- `specs/application/ui-catalog.md` has 4 new rows in the Pages table (Route / Page Name / Actor / Design Specs / Source = pending / Status).
- ui-catalog.md frontmatter still says `mergePolicy: generated-guarded`. The Notes section at the bottom (user-guarded) is intact and empty.

### Verify

- Workbench Dashboard Product view now shows pages reflected. Capabilities row for the affected capability shows `derived: N` increasing (the Design Specs rows reference the capability).
- Click `specs/application/design/UI/pages/employee-list.md` → Spec tab shows the page spec with the consulted pattern named. Traceability tab shows it derived from the capability + use case it serves.
- ui-catalog.md opened in workbench: 4 rows visible. AI-managed columns populated. Notes section empty.

---

## Workbench Evidence

![Workbench evidence — wb 4- after approve .png](../../assets/wb 4- after approve .png)

![Workbench evidence — 002 prototype.png](../../assets/002 prototype.png)

