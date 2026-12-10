// The document editor, whichever it is: CodeMirror (#docEditorCm, once `npm run vendor:codemirror` has bundled it)
// or the plain text box (#docEditor). Tests type into and read it through these, not one of the two.
import { expect } from "./fixtures.js";

/** The editor on screen: { kind: "cm" | "plain", locator }. */
export async function docEditor(page) {
  const cm = page.locator("#docEditorCm .cm-content"), plain = page.locator("#docEditor");
  await expect(cm.or(plain)).toBeVisible();
  return (await cm.isVisible()) ? { kind: "cm", locator: cm } : { kind: "plain", locator: plain };
}

/** Its text replaced by `text`. */
export async function fillDocEditor(page, text) {
  const e = await docEditor(page);
  if (e.kind === "plain") return e.locator.fill(text);
  await e.locator.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

/** Its text now. */
export async function docEditorText(page) {
  const e = await docEditor(page);
  if (e.kind === "plain") return e.locator.inputValue();
  return page.evaluate(() => [...document.querySelectorAll("#docEditorCm .cm-line")].map((l) => l.textContent).join("\n"));
}

/** No editor on screen. */
export async function expectNoDocEditor(page) {
  await expect(page.locator("#docEditor")).toBeHidden();
  await expect(page.locator("#docEditorCm")).toBeHidden();
}
