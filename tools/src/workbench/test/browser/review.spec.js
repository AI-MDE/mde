// Reviewing in the Workbench (views/review.js): a review link opens the review on its first page
// in reading order, with its theme for the session and the tree limited to its pages. The header
// carries the review bar (previous/next, progress, options: Copy link, Export findings), the page
// opens with its takeaway, and the right panel takes the reviewer's feedback.
import { test, expect } from "./fixtures.js";
import { collectPageErrors } from "./support.js";
import { bootCore, bootMultiProject } from "./core.js";

const GLOSSARY = "specs/requirements/glossary.md";

test.describe("reviewing in the browser", () => {
  let wb, reviewId;
  test.beforeEach(async () => {
    wb = await bootCore();
    const res = await fetch(`${wb.baseUrl}/api/reviews`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Business review", purpose: "Does the glossary match our words?", scope: ["requirements"], baselineCommit: "HEAD", targetCommit: "HEAD" }),
    });
    reviewId = (await res.json()).id;
  });
  test.afterEach(async () => { await wb.close(); });

  test("a review link opens the first page: the header bar, the takeaway, the feedback panel, the theme, the scope filter", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.goto(`${wb.baseUrl}/?review=${encodeURIComponent(reviewId)}&scope=1&theme=review`);

    const bar = page.locator("header #reviewHeaderBar");
    await expect(bar).toBeVisible({ timeout: 10_000 });
    await expect(bar.locator(".review-bar-counter")).toHaveText("1 / 2");
    await expect(bar.locator(".review-bar-review-title")).toHaveText("Business review");
    await expect(bar.locator(".review-bar-review-purpose")).toHaveText("Does the glossary match our words?");
    await expect(page.locator(".review-picker-wrap")).toBeHidden(); // the bar replaces the picker
    await expect(bar.locator("[data-review-step='-1']")).toBeDisabled();
    await expect(bar.locator(".review-bar-progress-text")).toHaveText("0 of 2 assessed");
    await expect(page.locator("#doc > .review-takeaway")).toHaveText("Someone who buys.");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "review");
    expect(await page.evaluate(() => localStorage.getItem("mde-workbench:theme"))).toBeNull();

    // Only the review's pages stay in the tree.
    await expect(page.locator('[data-review-file-row$="requirements/overview.md"]')).toBeVisible();
    await expect(page.locator('[data-review-file-row$="design/screens.md"]')).toBeHidden();

    // The feedback, in the right panel, saves to the review.
    const panel = page.locator("#pageReview");
    await panel.locator("[data-review-choice='Needs change']").click();
    await expect(panel.locator("[data-review-choice='Needs change']")).toHaveAttribute("aria-checked", "true");
    await panel.locator("#pageReviewNote").fill("Customer also covers businesses.");
    await panel.locator("#pageReviewNote").blur();
    await expect(panel.locator("#pageReviewSaved")).toContainText("Saved");
    await expect.poll(async () => (await (await fetch(`${wb.baseUrl}/api/reviews/${reviewId}`)).json()).pages[GLOSSARY])
      .toMatchObject({ status: "Needs change", note: "Customer also covers businesses." });
    await expect(bar.locator(".review-bar-progress-text")).toHaveText("1 of 2 assessed");

    // Export findings, from the options menu, downloads the findings as Markdown.
    await bar.locator("[data-review-menu-toggle]").click();
    await expect(bar.locator("[data-review-menu='copy-link']")).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), bar.locator("[data-review-menu='export']").click()]);
    expect(download.suggestedFilename()).toBe(`${reviewId}-findings.md`);
    const exported = await (await fetch(`${wb.baseUrl}/api/reviews/${reviewId}/export`)).text();
    expect(exported).toContain("## Needs change (1)");
    expect(exported).toContain(`- **${GLOSSARY}**`);
    expect(exported).toContain("  Customer also covers businesses.");

    // Next page: the overview, with its own takeaway; nothing answered yet, and no "Saved".
    await panel.locator("#pageReviewNextPage").click();
    await expect(bar.locator(".review-bar-counter")).toHaveText("2 / 2");
    await expect(page.locator("#doc > .review-takeaway")).toHaveText("The application's requirements, in three parts.");
    await expect(panel.locator("[aria-checked='true']")).toHaveCount(0);
    await expect(panel.locator("#pageReviewSaved")).toHaveText("");
    await expect(panel.locator("#pageReviewNextPage")).toHaveText("Finish review ›");

    // Choosing the selected answer again clears it.
    await panel.locator("[data-review-choice='Looks correct']").click();
    await expect(panel.locator("[data-review-choice='Looks correct']")).toHaveAttribute("aria-checked", "true");
    await panel.locator("[data-review-choice='Looks correct']").click();
    await expect(panel.locator("[data-review-choice='Looks correct']")).toHaveAttribute("aria-checked", "false");

    // A page outside the review: the bar stays and says so; no takeaway; the feedback is off.
    await page.locator('#doc a[href="../design/screens.md"]').click();
    await expect(page.locator("#doc h2", { hasText: "Screens" })).toBeVisible();
    await expect(bar.locator(".review-bar-context")).toHaveText("Not part of this review");
    await expect(bar.locator(".review-bar-counter")).toHaveText("– / 2");
    await expect(page.locator("#doc > .review-takeaway")).toHaveCount(0);
    await expect(panel.locator("#pageReviewOutside")).toBeVisible();
    await expect(panel.locator("[data-review-choice='Looks correct']")).toBeDisabled();

    // Back to the last page; Finish review opens the review's page: the feedback by answer, and
    // Mark review complete.
    await page.goBack();
    await expect(bar.locator(".review-bar-counter")).toHaveText("2 / 2");
    await panel.locator("#pageReviewNextPage").click();
    const summary = page.locator("#doc .review-document");
    await expect(summary).toBeVisible();
    await expect(summary.locator(".review-document-purpose")).toHaveText("Does the glossary match our words?");
    await expect(summary.locator("[data-answer='Needs change']")).toHaveText("Needs change (1)");
    await expect(summary.locator(".review-document-note")).toContainText("Customer also covers businesses.");
    await summary.locator("[data-review-complete]").click();
    await expect(page.locator("#doc .review-document [data-review-reopen]")).toBeVisible();
    await expect.poll(async () => (await (await fetch(`${wb.baseUrl}/api/reviews/${reviewId}`)).json()).lifecycleStatus).toBe("closed");
    expect(errors).toEqual([]);
  });

  test("changes since the baseline show only when asked; Close review leaves it and undoes what the link set", async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.setViewportSize({ width: 1500, height: 900 });
    await page.goto(`${wb.baseUrl}/?review=${encodeURIComponent(reviewId)}&scope=1&theme=review`);
    const bar = page.locator("header #reviewHeaderBar");
    await expect(bar).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#doc > .review-takeaway")).toBeVisible();
    await expect(page.locator("#docReviewDiffBanner")).toHaveCount(0); // not asked for

    // Show changes since baseline: a remembered choice, checked in the menu.
    await bar.locator("[data-review-menu-toggle]").click();
    const changes = bar.locator("[data-review-menu='changes']");
    await expect(changes).toHaveAttribute("aria-checked", "false");
    await changes.click();
    expect(await page.evaluate(() => localStorage.getItem("mde-workbench:review-show-changes"))).toBe("1");
    await bar.locator("[data-review-menu-toggle]").click();
    await expect(changes).toHaveAttribute("aria-checked", "true");
    await changes.click();
    expect(await page.evaluate(() => localStorage.getItem("mde-workbench:review-show-changes"))).toBe("0");

    // Close review: the bar, takeaway and feedback panel go; the filter, the link and the session theme are undone.
    await bar.locator("[data-review-menu-toggle]").click();
    await bar.locator("[data-review-menu='close']").click();
    await expect(bar).toBeHidden();
    await expect(page.locator("#doc > .review-takeaway")).toHaveCount(0);
    await expect(page.locator("#pageReview")).toBeHidden();
    await expect(page.locator("#reviewOnlyScope")).not.toBeChecked();
    expect(new URL(page.url()).searchParams.has("review")).toBe(false);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "review");
    expect(await page.evaluate(() => localStorage.getItem("mde-workbench:active-review-id"))).toBeNull();
    expect(errors).toEqual([]);
  });

  test("the review prints with a table of contents, as findings or in full, and as a PDF", async () => {
    const pageUrl = (p) => `${wb.baseUrl}/api/reviews/${reviewId}/pages/${encodeURIComponent(p)}`;
    await fetch(pageUrl(GLOSSARY), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "Needs change", note: "Customer also covers businesses." }) });

    const full = await (await fetch(`${wb.baseUrl}/api/reviews/${reviewId}/print?kind=full`)).text();
    expect(full).toContain("<h2>Contents</h2>");
    expect(full.indexOf("<h2>Contents</h2>")).toBeLessThan(full.indexOf('<section class="page" id="p-1">'));
    expect(full).toContain('<a href="#p-1">');
    expect(full).toContain('<section class="page" id="p-2">');
    expect(full).toContain("Customer also covers businesses.");
    expect(full).toContain("Someone who buys."); // the page's own content
    expect(full).toMatch(/<a href="#p-1">Order term<\/a>|<a href="#p-1"[^>]*>/); // links between review pages stay inside the document
    expect(full).toContain("<span>screens</span>"); // a link outside the review becomes text

    const findings = await (await fetch(`${wb.baseUrl}/api/reviews/${reviewId}/print?kind=findings`)).text();
    expect(findings).toContain('<a href="#g-needs-change">Needs change (1)</a>');
    expect(findings).not.toContain('class="page"');

    const pdf = await fetch(`${wb.baseUrl}/api/reviews/${reviewId}/pdf?kind=full`);
    if (pdf.status === 501) return; // no Chrome or Edge on this machine: the print page is the fallback
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    expect(pdf.headers.get("content-disposition")).toContain(`${reviewId}-review.pdf`);
    expect((await pdf.arrayBuffer()).byteLength).toBeGreaterThan(1000);
  });

  test("the PDF is the review's, even when its project is not the Workbench's default", async () => {
    await wb.close();
    const multi = await bootMultiProject({ count: 2 });
    try {
      const other = multi.apps[1].appDir.replace(/\\/g, "/");
      const q = `folder=${encodeURIComponent(other)}`;
      const res = await fetch(`${multi.baseUrl}/api/reviews?${q}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Second project review", scope: ["requirements"], baselineCommit: "HEAD", targetCommit: "HEAD" }) });
      const id = (await res.json()).id;
      const pdf = await fetch(`${multi.baseUrl}/api/reviews/${id}/pdf?kind=findings&${q}`);
      if (pdf.status === 501) return; // no Chrome or Edge on this machine
      expect(pdf.status).toBe(200);
      const head = Buffer.from(await pdf.arrayBuffer()).subarray(0, 600).toString("latin1");
      // A PDF of an error page is titled with its URL; the review's print page has its own title.
      expect(head).not.toContain("/print?kind=");
    } finally {
      await multi.close();
      wb = await bootCore(); // afterEach closes it
    }
  });

  test("Next reveals the page in the tree, and hovering a concept there says what it is", async ({ page }) => {
    await wb.close();
    const cap = "specs/requirements/capabilities/sales";
    const filler = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`specs/requirements/aaa-filler/note-${String(i).padStart(2, "0")}.md`, `# Note ${i}\n`]));
    wb = await bootCore({ files: {
      ...filler,
      [`${cap}/overview.md`]: "---\ntype: capability\ntitle: Sales\n---\n# Sales\n\n## Purpose\n\nSell equipment to customers. More detail.\n",
      [`${cap}/order/order.md`]: "---\ntype: entity\ntitle: Order\n---\n# Order\n\n## Purpose\n\nA customer's request to buy.\n",
    } });
    const res = await fetch(`${wb.baseUrl}/api/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Sales", scope: ["requirements"], baselineCommit: "HEAD", targetCommit: "HEAD" }) });
    const id = (await res.json()).id;
    await page.setViewportSize({ width: 1500, height: 600 });
    await page.goto(`${wb.baseUrl}/?review=${encodeURIComponent(id)}&path=${encodeURIComponent(`${cap}/overview.md`)}`);
    const bar = page.locator("header #reviewHeaderBar");
    await expect(bar.locator(".review-bar-title")).toContainText("Sales", { timeout: 25_000 }); // slow under parallel browser runs

    const overviewLink = page.locator(`.file-link[data-path$="sales/overview.md"]`);
    await expect(overviewLink).toHaveAttribute("title", /^Sell equipment to customers\./);

    await bar.locator("[data-review-step='1']").click();
    const orderLink = page.locator(`.file-link[data-path$="order/order.md"]`);
    await expect(orderLink).toHaveClass(/selected/);
    await expect(orderLink).toBeInViewport();
    await expect(orderLink).toHaveAttribute("title", /^A customer's request to buy\./);
  });
});
