// Playwright config for the Workbench's real-browser tests (test/browser/*.spec.js) — distinct
// from test/*.test.js (Node's built-in test runner, server-only/unit-level). These tests drive an
// actual Chromium page against a real Workbench server instance (see test/support/test-server.js,
// reused here) to catch what no server-side test can: client-side rendering/DOM/console-error
// bugs, including the class of bug that prompted adding this suite — a .png file causing the
// Workbench UI to hang for a while (FileService.ts's BINARY_EXTENSIONS guard fixes the server side
// of that; these tests prove the fix holds all the way through to what a real browser does with
// the response, and give real coverage for the Plan B client-side plugins.js refactor that
// couldn't be verified live without a browser).
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./test/browser",
  timeout: 30_000,
  // Each test boots its own server on an OS-assigned port (see test/browser/support.js) — no
  // shared webServer entry here, since "one app fixture per test" (the same isolation
  // test/support/test-server.js's other consumers rely on) needs a fresh server per test, not one
  // long-lived server the whole suite shares.
  fullyParallel: true,
  // Left uncapped (Playwright's own default, roughly cores/2) initially, on the assumption that
  // strong hardware would make that fine — it didn't: with each test independently launching a
  // full Chromium instance AND binding a fresh Node HTTP server (see support.js's bootWorkbench()/
  // bootWizard()), running ~10 of both at once is a burst of process/socket creation syscalls,
  // which is I/O-bound OS bookkeeping latency, not something more CPU cores or RAM helps with.
  // Confirmed by measurement, not guessed: every failure under full parallelism was a bare 30s
  // test-level timeout with NO recorded Playwright actions in its trace (the hang was before the
  // test body's first line ever ran, in bootWizard()/bootWorkbench() itself) — never a specific
  // assertion failure — and every one of those same tests passed in 1-3s run alone or in a small
  // batch. This cap trades wall-clock time for actually finishing the burst of startups
  // successfully instead of racing all of them at once.
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: {
    headless: true,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
