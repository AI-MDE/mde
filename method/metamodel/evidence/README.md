# Evidence

Evidence concepts describe the proof of what an application is at a given commit: test results, requirements and code coverage, documentation status, and the architectural review. A reviewer reads Evidence instead of reading the code.

Evidence is distinct from Work: Work records how the job was done; Evidence shows the result. Each piece of evidence states which commit it describes and whether a tool generated it or the agent wrote it, and evidence older than the code it covers does not count.

- [Evidence](evidence.md) — the base: provenance (commit, generated or written) and freshness, shared by every kind below.
- [Evidence Package](evidence-package.md) — `evidence/README.md`, the reviewer's entry page.
- [Test Report](test-report.md) — `evidence/tests/`, results per suite with logs and screenshots.
- [Test Coverage](test-coverage.md) — `evidence/coverage/tests.md`, which requirements are proven by tests.
- [Code Coverage](code-coverage.md) — `evidence/coverage/code.md`, how much of the code the tests executed.
- [Documentation](documentation.md) — `evidence/docs/`, the user, administrator, and operations guides.
- [Architecture Review](architecture-review.md) — `evidence/architecture/review.md`, decisions mapped to code and conformance.
- [Finding](finding.md) — `evidence/findings.md`, failures, gaps, and violations with their dispositions.
- [Verification](verification.md) — the activity of checking that requirements and design are complete and consistent.
