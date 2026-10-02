# Evidence

The Evidence area (`evidence/`) shows what the application is: the result of building it, testing it, measuring coverage, and reviewing it against the architecture. A reviewer reads one page, the [Evidence Package](evidence-package.md) (`evidence/README.md`), instead of reading the code; everything else in the folder is the detail that page links to.

Evidence is distinct from Work and from the product's own documents: open [Findings](../work/finding.md) are kept in Work, and the user, administrator, and operations guides ([Documentation](../documentation.md)) in the App area's `docs/` folder. The Evidence Package links to both.

- [Evidence Package](evidence-package.md) — `evidence/README.md`: verdict, provenance, a status table summarizing each detail below and linking to it, and the open findings.
- [Test Report](test-report.md) — `evidence/tests/`: each suite's results, scenario by scenario, with logs and screenshots.
- [Test Coverage](test-coverage.md) — `evidence/coverage/tests.md`: which requirements are proven by tests.
- [Code Coverage](code-coverage.md) — `evidence/coverage/code.md`: for each required operation, which layers are implemented and how much of each the tests executed.
- [Architecture Review](architecture-review.md) — `evidence/architecture/review.md`: each architecture decision, where it is realized, and whether the code conforms.

Only the Evidence Package records when it was produced and from which commit; the details it links to carry no provenance of their own.
