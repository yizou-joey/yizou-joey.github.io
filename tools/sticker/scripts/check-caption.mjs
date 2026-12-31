import assert from "node:assert/strict";

// Both viewers: start with the long Sudal note open at the default text size.
export async function checkCaptionScroll(page) {
  const button = page.locator("dialog[open] .entry-focus button");
  const caption = page.locator("dialog[open] figcaption");
  assert.equal(await caption.getAttribute("tabindex"), null, "A fitting caption adds no tab stop");
  await page.setViewportSize({ width: 568, height: 320 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  for (const width of [568, 320]) {
    if (width === 320) await page.setViewportSize({ width, height: 200 });
    await page.waitForFunction(() => document.querySelector("dialog[open] figcaption")?.tabIndex === 0);
    await button.press("Tab");
    assert(await caption.evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"),
      "The reader can tab to the overflow with a visible focus ring");
    await page.keyboard.press("End");
    await page.waitForFunction(() => {
      const viewer = document.querySelector("dialog[open]");
      const caption = viewer.querySelector("figcaption");
      const scroller = caption.scrollHeight > caption.clientHeight + 1 ? caption : viewer;
      return scroller.scrollTop > 0 && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 1;
    });
    assert(await caption.evaluate(el => {
      const viewer = el.closest("dialog");
      const close = viewer.querySelector(".memory-close");
      const rect = close.getBoundingClientRect();
      const last = el.lastElementChild.getBoundingClientRect();
      return last.bottom <= rect.top && last.bottom > 0 && rect.bottom <= innerHeight &&
        close.contains(document.elementFromPoint(rect.x + 22, rect.y + 22)) &&
        viewer.scrollWidth <= viewer.clientWidth && el.scrollWidth <= el.clientWidth;
    }), "The last line and the fixed close control remain accessible together");
    assert((await button.boundingBox()).height >= 44, "The sticker keeps a usable target");
  }
  await page.setViewportSize({ width: 568, height: 320 });
  await page.waitForFunction(() => {
    const el = document.querySelector("dialog[open] figcaption");
    return el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0;
  });
}
