# Questions

For the user. Answered questions move into the specs they decide.

1. **Where MDE's own specs live.** They are now at the repository's root, `specs/` beside `work/`, in the Method's layers (requirements, architecture, design). Keep them there, or under `tools/specs/` with the code?
2. **The Goal.** There is no `work/goal.md`. Proposed: "A Workbench of a thin core and separate components, customizable for every project it serves." Write it?
3. **The other documents in `work/current/`.** About 22 proposals and reviews (the navigation model, the Workbench review, the Method modernization review, …) are not what the Method allows in `work/`. Move each one's decisions into `specs/` (or the Method's own files) and then delete it, area by area as it is worked on, or all now?
4. **`work/workbench enhancements.md` and `work/to-do.txt`** at `work/`'s root: the same question.
5. **Customizer, named profiles** (requirement C10): wanted, or not?
6. **`work/current/workbench-separation-plan.md`** is superseded: its content is now in `specs/` (architecture and design) and `status.md`. It is not in Git, so deleting it leaves no copy. Delete it?
7. **Pages by convention, its open decisions:**
   - the default design system (Carbon, a neutral theme, or a choice at `mde init`);
   - whether the profile page replaces separate list and detail pages everywhere, or is only the default.
