// The browser specs' `test`: Playwright's own, plus — when coverage is on (MDE_COVERAGE=1, set by
// scripts/coverage.mjs) — Chromium's JavaScript coverage of every page a test opens, handed to the
// coverage report (test/coverage/options.js). Specs import { test, expect } from here.
//
// Chromium keeps only the coverage of the document a page shows when it is taken: code that ran
// in a document the page then left (a project switch, the picker opening a project) is not
// counted. So each page of the Workbench has tests that end on it.
import { test as base, expect } from "@playwright/test";
import { CoverageReport } from "monocart-coverage-reports";
import { coverageOptions } from "../coverage/options.js";

const enabled = process.env.MDE_COVERAGE === "1";
const started = new WeakMap(); // page -> promise that its coverage is running

export const test = base.extend({
  context: async ({ context, browserName }, use) => {
    if (!enabled || browserName !== "chromium") { await use(context); return; }
    const entries = [];
    // A page's coverage is taken just before it closes: the specs close their own pages.
    const collect = async (page) => {
      if (!started.has(page) || page.isClosed()) return;
      await started.get(page);
      started.delete(page);
      entries.push(...await page.coverage.stopJSCoverage().catch(() => []));
    };
    // Every page the test opens, including popups (a popped-out AI Assist window).
    context.on("page", (page) => {
      started.set(page, page.coverage.startJSCoverage({ resetOnNavigation: false }).catch(() => {}));
      const close = page.close.bind(page);
      page.close = async (options) => { await collect(page); return close(options); };
    });
    await use(context);
    for (const page of context.pages()) await collect(page);
    if (entries.length) await new CoverageReport(coverageOptions).add(entries);
  },
  // The test's page, once its coverage is running, so its first navigation is counted.
  page: async ({ page }, use) => {
    await started.get(page);
    await use(page);
  },
});

export { expect };
