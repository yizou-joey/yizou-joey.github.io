// Serve the built site separately. BASE_URL points to the website root.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import news from "../contents/news.js";
import services from "../contents/services.js";

const baseUrl = new URL(process.env.BASE_URL || "http://127.0.0.1:5193/");
const engine = process.env.BROWSER || "chromium";
const browsers = { chromium, firefox, webkit };
assert(Object.hasOwn(browsers, engine), `Unknown BROWSER: ${engine}`);

const { logo: paired, certificate } = services.find(entry => entry.certificate);
const mascots = news.filter(entry => entry.mascot && !entry.photos?.length).map(entry => entry.mascot);
const singles = services.filter(entry => entry.logo && !entry.certificate).map(entry => entry.logo);
const samples = [paired, ...singles, ...mascots];
assert.equal(new Set(samples).size, 5, "Expected five distinct homepage stickers");
const finishes = {
  "IEEE VR 2027 Koala": "Iridescent Lenses",
  "IEEE VR 2026 Sudal": "Pearlescent Ink",
  "IEEE VR 2026 Wordmark": "Blue Foil",
  "ISMAR 2026 Rooster": "Ceramic Glaze",
  "MMSys 2026 Logo": "Brushed Silver",
};

const viewer = "dialog.entry-viewer[open]";
const turn = `${viewer} .entry-focus button.entry-sticker-turn`;
const sheet = `${turn} .entry-sticker-sheet`;
const caption = `${viewer} .entry-sticker-caption`;
const material = src => `/${src.replace(/\.webp$/, ".material.webp")}`;
const waitForResource = (page, path) => page.waitForFunction(path =>
  performance.getEntriesByType("resource").some(entry => new URL(entry.name).pathname.includes(path)), path);

async function waitForSide(page, back) {
  await page.waitForFunction(({ sheet, back }) => {
    const el = document.querySelector(sheet);
    if (el?.closest("button").getAttribute("aria-pressed") !== String(back)) return false;
    const transform = getComputedStyle(el).transform;
    const facing = transform === "none" ? 1 : new DOMMatrixReadOnly(transform).m11;
    return back ? facing < -0.95 : facing > 0.95;
  }, { sheet, back });
}

async function checkCredit(page, touch) {
  const label = page.locator(caption);
  const mark = label.getByRole("button", { name: "About this adaptation" });
  const tip = label.locator(".entry-sticker-credit");
  const finish = label.locator(".entry-sticker-finish");
  const before = await label.boundingBox();
  assert(await mark.evaluate(button => {
    const mark = button.getBoundingClientRect();
    const text = button.previousElementSibling.getBoundingClientRect();
    const line = button.closest(".entry-sticker-caption").getBoundingClientRect();
    const y = mark.top + mark.height / 2;
    const hits = x => button.contains(document.elementFromPoint(x, y));
    return !hits(text.right - 0.5) && hits(mark.left + mark.width / 2) &&
      Math.abs(y - line.top - line.height / 2) < 1;
  }), "The centered asterisk must leave the last letter outside its target");
  const shown = async () => {
    await label.locator(".entry-sticker-mark[aria-expanded=true]").waitFor();
    assert.equal(await tip.textContent(), "My unofficial adaptation, for display only.");
    assert.deepEqual(await label.boundingBox(), before, "The note must not move the caption");
    assert(await tip.evaluate(el => {
      const button = el.previousElementSibling, caption = el.closest(".entry-sticker-caption");
      const a = button.getBoundingClientRect(), b = el.getBoundingClientRect();
      const base = getComputedStyle(caption), style = getComputedStyle(el);
      return [getComputedStyle(button.firstElementChild), style].every(s =>
        s.fontFamily === base.fontFamily && s.fontSize === base.fontSize && s.fontWeight === base.fontWeight &&
        s.color === base.color) && style.borderWidth === "0px" && style.outlineStyle === "none" &&
        style.boxShadow !== "none" && b.left >= 0 && b.right <= innerWidth &&
        (b.bottom <= caption.getBoundingClientRect().top ||
          (b.left > a.right && Math.abs(b.top + b.bottom - a.top - a.bottom) < 2));
    }), "Note must match the caption and sit alongside or above it");
  };
  const dismissed = async () => {
    await label.locator(".entry-sticker-mark[aria-expanded=false]").waitFor();
    assert.equal(await tip.isVisible(), false);
    assert.equal(await page.locator(turn).getAttribute("aria-pressed"), "true", "Note leaves the reverse in view");
  };
  if (touch) {
    await mark.tap();
    await shown();
    await finish.tap();
    await dismissed();
    // Reopen before the previous pointer-leave grace period would expire.
    await mark.tap();
    await page.waitForTimeout(220);
    await shown();
    await finish.tap();
    await dismissed();
    return;
  }
  const words = await finish.boundingBox();
  await page.mouse.move(words.x + words.width - 1, words.y + words.height / 2);
  await page.waitForTimeout(220);
  await dismissed();
  await mark.click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(220);
  await dismissed();
  await finish.hover();
  await mark.hover();
  await shown();
  await tip.hover();
  await page.waitForTimeout(220);
  await shown();
  await page.keyboard.press("Escape");
  await dismissed();
  await page.mouse.move(2, 2);
  await page.locator(turn).press("Tab");
  await shown();
  assert(await mark.evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"));
  await page.keyboard.press("Escape");
  await dismissed();
  await page.keyboard.press("Enter");
  await shown();
  await page.keyboard.press("Tab");
  await dismissed();
  assert(await page.locator(`${viewer} .memory-close:focus`).count());
}

async function checkCreditLayout(page) {
  const viewport = page.viewportSize();
  const trigger = page.locator(".news-entry:has(.entry-sticker) .entry-trigger").first();
  const mark = page.locator(`${caption} .entry-sticker-mark`);
  const tip = page.locator(`${caption} .entry-sticker-credit`);
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await trigger.press("Enter");
  await page.locator(sheet).waitFor();
  await mark.hover();
  await tip.waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator(viewer).waitFor({ state: "hidden" });
  await trigger.press("Enter");
  await page.locator(sheet).waitFor();
  await page.waitForTimeout(220);
  assert(!await tip.isVisible(), "Reopening under a stationary pointer cannot show the note");
  const box = await mark.boundingBox();
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await tip.waitFor();
  await page.mouse.move(2, 2);
  await tip.waitFor({ state: "hidden" });

  await page.locator(turn).press("Enter");
  await waitForSide(page, true);
  await page.locator(turn).press("Tab");
  await tip.waitFor();
  for (const [width, fontSize, expected] of [[1280, 16, "right"], [720, 16, "wrapped"],
    [720, 24, "above"], [320, 16, "above"], [320, 32, "above"]]) {
    await page.setViewportSize({ width, height: 768 });
    const layout = await tip.evaluate((el, fontSize) => {
      document.documentElement.style.fontSize = `${fontSize}px`;
      const caption = el.closest(".entry-sticker-caption");
      const a = el.previousElementSibling.getBoundingClientRect(), b = el.getBoundingClientRect();
      const note = caption.nextElementSibling.getBoundingClientRect();
      if (!b.width || b.left < 0 || b.right > innerWidth || el.scrollWidth > b.width + 1 ||
          b.top < 0 || b.bottom > note.top) return "overflow";
      if (b.bottom <= caption.getBoundingClientRect().top) return "above";
      if (b.left < a.right) return "overlap";
      return el.firstElementChild.offsetTop === el.lastElementChild.offsetTop ? "right" : "wrapped";
    }, fontSize);
    assert.equal(layout, expected, `Note placement at ${width}px with a ${fontSize}px root`);
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator(viewer).waitFor({ state: "hidden" });
  await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
}

async function checkPointer(page) {
  const button = page.locator(turn);
  const waitForTilt = tilted => page.waitForFunction(({ sheet, tilted }) => {
    const transform = getComputedStyle(document.querySelector(sheet)).transform;
    const pose = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
    return tilted ? Math.abs(pose.m13) > 0.02 : pose.m11 > 0.9999;
  }, { sheet, tilted });
  // Hover tracking starts after the opening flight has finished.
  await button.evaluate(el => Promise.allSettled(el.getAnimations().map(animation => animation.finished)));
  await button.hover();
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
  await waitForTilt(true);
  await button.hover();
  await waitForTilt(false);
  await page.mouse.down();
  // Release inside the button so a stray click would actually flip the sheet.
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.4, { steps: 4 });
  await waitForTilt(true);
  await page.mouse.up();
  await button.hover();
  await waitForTilt(false);
  assert.equal(await button.getAttribute("aria-pressed"), "false", "Dragging cannot turn the sticker");
  await button.click();
  await waitForSide(page, true);

  // Reverse on an observed intermediate frame, independent of the frame rate.
  await Promise.all([
    page.waitForFunction(selector => {
      const el = document.querySelector(selector);
      const transform = getComputedStyle(el).transform;
      if (transform === "none" || Math.abs(new DOMMatrixReadOnly(transform).m11) > 0.8) return false;
      el.closest("button").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      return true;
    }, sheet),
    button.click(),
  ]);
}

// Delay only the next material decode. Network speed and the image cache
// shouldn't determine whether the pointer is held when the canvas takes over.
async function checkLoading(page, escape) {
  const button = page.locator(turn);
  const trigger = page.locator(".news-entry:has(.entry-sticker) .entry-trigger").first();
  const hold = async () => {
    const gate = await page.evaluateHandle(() => {
      const decode = HTMLImageElement.prototype.decode;
      const gate = {};
      HTMLImageElement.prototype.decode = function () {
        if (!this.src.endsWith(".material.webp")) return decode.call(this);
        HTMLImageElement.prototype.decode = decode;
        return decode.call(this).then(() => new Promise((resolve, reject) => {
          gate.release = (fail) => fail ? reject(new Error("Unavailable map")) : resolve();
        }));
      };
      return gate;
    });
    await trigger.press("Enter");
    await page.waitForFunction(gate => !!gate.release, gate);
    return gate;
  };
  const drag = await hold();
  await button.hover();
  await page.mouse.down();
  await drag.evaluate(gate => gate.release());
  await page.locator(`${sheet} canvas`).waitFor();
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.up();
  await page.waitForFunction(selector => !document.querySelector(selector).style.transform, sheet);
  assert.equal(await button.getAttribute("aria-pressed"), "false", "A drag across decode cannot turn the paper");
  await escape();

  const late = await hold();
  await button.press("Enter");
  await escape();
  const failed = await hold();
  await late.evaluate(gate => gate.release());
  await failed.evaluate(gate => gate.release(true));
  await page.locator(`${turn}:disabled`).waitFor();
  assert(await button.locator("img").isVisible(), "Failed material preserves the paper");
  assert.equal(await page.locator(`${caption} .entry-sticker-finish`).innerText(), "Paper Relief");
  assert(await page.locator(`${caption} .entry-sticker-mark`).isEnabled(), "Paper is also an adaptation");
  assert(await page.locator(`${viewer} .memory-close:focus`).count(), "Keyboard focus moves to Close");
  assert.equal(await page.locator(`${viewer} canvas`).count(), 0, "Stale decodes cannot replace another print");
  await escape();
}

async function checkForcedClose(page, escape) {
  const triggers = page.locator(".news-entry:has(.entry-sticker) .entry-trigger");
  await triggers.first().press("Enter");
  await page.locator(`${sheet} canvas`).waitFor();
  const state = await triggers.nth(1).evaluate(async next => {
    const dialog = document.querySelector("dialog.entry-viewer");
    dialog.querySelector(".memory-close").click();
    const flights = dialog.getAnimations({ subtree: true }).map(a => a.finished);
    // A second platform dismissal may no longer be cancelable. Model the
    // browser's default close, then activate another row in the same task.
    dialog.dispatchEvent(new Event("cancel", { cancelable: false }));
    if (dialog.open) dialog.close();
    next.click();
    const reopened = dialog.open;
    await Promise.allSettled(flights);
    return { reopened, samePrint: dialog.querySelector(".entry-focus img")?.src === next.querySelector("img").src,
      landing: !!document.querySelector(".entry-preview.is-landing") };
  });
  assert.deepEqual(state, { reopened: true, samePrint: true, landing: false },
    "An interrupted return cannot block or dismiss the next print");
  await page.locator(`${sheet} canvas`).waitFor();
  await escape();
}

async function check(page, touch) {
  page.setDefaultTimeout(15000);
  const requests = [];
  const originals = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith(".material.webp")) requests.push(pathname);
    if (pathname === `/${certificate.src}`) originals.push(pathname);
  });
  await page.route(url => /^https?:$/.test(url.protocol) && url.origin !== baseUrl.origin,
    route => route.fulfill({ status: 200, body: "" }));
  if (touch) {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes("webgl") ? null : original.call(this, type, ...args);
      };
    });
  }

  const dialog = page.locator(viewer);
  const gallery = page.locator(`${viewer}[data-view="gallery"]`);
  const button = page.locator(turn);
  const checkBlur = async active => {
    if (active) await page.locator(`${viewer}[data-backdrop-ready]`).waitFor();
    const filters = await dialog.evaluate(el => [
      getComputedStyle(document.querySelector(".site-header")).filter,
      getComputedStyle(el, "::backdrop").backdropFilter,
    ]);
    assert.deepEqual(filters, active ? ["blur(7px)", "none"] : ["none", "blur(7px)"],
      "Only an active, animated sticker moves the backdrop blur to the page sections");
  };
  const visit = async path => {
    const response = await page.goto(new URL(path, baseUrl).href);
    assert(response.ok(), `${path}: HTTP ${response.status()}`);
    await page.locator("html[data-entry-previews]").waitFor();
  };
  const escape = async (toGallery = false) => {
    await page.keyboard.press("Escape");
    if (toGallery) await gallery.waitFor();
    else await dialog.waitFor({ state: "detached" });
    assert.equal(await page.locator(".entry-viewer :is(.entry-sticker-turn, .entry-sticker-mark, canvas)").count(), 0,
      "Returning or closing clears the interactive sticker");
  };
  const open = async src => {
    const trigger = page.locator(`.entry-trigger:has(.entry-sticker:is([src$="${src}"], [data-preview-src$="${src}"]))`);
    if (src === mascots[0] && !touch) {
      const date = page.locator(".news-entry").filter({ has: trigger }).locator("time");
      await date.evaluate(async el => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise(requestAnimationFrame);
      });
      await page.mouse.move(4, 4);
      await date.hover();
      await trigger.locator(".entry-preview.is-visible").waitFor();
      await waitForResource(page, material(src));
      assert.equal(await dialog.count(), 0, "Warming a material never opens its viewer");
    }
    await trigger.press("Enter");
    if (src === paired) {
      await gallery.waitFor();
      await waitForResource(page, material(src));
      await waitForResource(page, `/${certificate.src}`);
      assert.deepEqual(requests, [material(src)], "Opening the pair prepares only its own material");
      assert.equal(await gallery.locator("canvas, .entry-sticker-mark").count(), 0, "Gallery tiles stay static");
      assert.equal(await gallery.locator(".memory-print:has(.entry-sticker)").getAttribute("aria-label"), "ISMAR 2026 Rooster");
      await gallery.locator(".memory-print .entry-certificate").click();
      await dialog.locator(".entry-focus img.entry-certificate:not([data-full-src])").waitFor();
      assert.equal(await dialog.locator(".entry-sticker-turn, .entry-sticker-mark, canvas").count(), 0, "Certificate stays an image");
      await checkBlur(false);
      await escape(true);
      assert.equal(originals.length, 1, "The certificate reuses its warm original");
      await gallery.locator(".memory-print .entry-sticker").click();
    }
    await page.locator(`${sheet} canvas`).waitFor();
    assert.equal(await button.getAttribute("aria-pressed"), "false", `${src}: open on the front`);
    await waitForSide(page, false);
  };

  await visit("/");
  await waitForResource(page, "shantell-sans.woff2");
  await waitForResource(page, "sticker-view");
  if (!touch) {
    await page.locator("#selected-projects").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const images = [...document.querySelectorAll(".publication-preview-frame img")];
      return images.length === document.querySelectorAll(".publication-preview-source").length &&
        images.every(img => img.naturalWidth > 0);
    });
  } else {
    assert.equal(await page.locator(".publication-preview-frame").count(), 0, "No hover preload on touch");
  }
  assert.equal(await page.locator(".publication-preview.is-visible, .entry-preview.is-visible, .entry-viewer canvas").count(), 0);
  assert.equal(originals.length, 0, "The full certificate stays out of the initial requests");
  await page.locator("details:has(.entry-sticker)").evaluateAll(items => {
    for (const item of items) item.open = true;
  });
  assert.deepEqual(requests, [], "Home and older news need no material");
  assert(!await page.evaluate(() => performance.getEntriesByType("resource").some(r => r.name.includes("interestfor"))),
    "Hover compatibility code must wait for a single sticker");
  for (const src of touch ? [mascots[0]] : samples) {
    await open(src);
    if (src === paired || src === mascots[0]) await checkBlur(true);
    const label = page.locator(caption);
    const artwork = await button.locator("img").getAttribute("data-caption");
    assert(Object.hasOwn(finishes, artwork));
    const text = async () => (await label.innerText()).replace(/\s+/g, " ");
    assert.equal(await text(), `${artwork} · Paper Relief *`);
    const front = await label.boundingBox();
    if (touch) await button.tap();
    else if (src === mascots[0]) await checkPointer(page);
    else await button.press("Enter");
    await waitForSide(page, true);
    assert.equal(await text(), `${artwork} · ${finishes[artwork]} *`);
    const back = await label.boundingBox();
    assert(Object.keys(front).every(key => Math.abs(front[key] - back[key]) < 0.1), "Reserve both caption sizes");
    if (src === mascots[0]) await checkCredit(page, touch);
    assert.equal(await button.locator("img").evaluate(img => new URL(img.src).pathname), `/${src}`,
      "The mirrored sheet keeps its original image");
    if (src === paired) {
      await escape(true);
      await checkBlur(false);
    }
    await escape();
    assert.deepEqual(requests.splice(0), [material(src)], `${src}: the preview and viewer share one material request`);
  }

  if (touch) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(mascots[0]);
    await checkBlur(false);
    // A nonzero detail exercises the pointer path even if keyboard turns are instant.
    const mirrored = await button.evaluate(async el => {
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
      await new Promise(requestAnimationFrame);
      const transform = getComputedStyle(el.querySelector(".entry-sticker-sheet")).transform;
      return el.getAttribute("aria-pressed") === "true" && transform !== "none" &&
        new DOMMatrixReadOnly(transform).m11 < -0.99;
    });
    assert(mirrored, "Reduced motion shows the back on the first frame");
    await escape();
  } else {
    await checkForcedClose(page, escape);
    if (engine === "chromium") {
      await checkLoading(page, escape);
    }
    await checkCreditLayout(page);
    requests.length = 0;
    await visit("/design-components.html");
    await page.locator("#photo-preview .entry-trigger").press("Enter");
    await dialog.locator(".entry-focus img").waitFor();
    assert.equal(await dialog.locator(".entry-sticker-turn, .entry-sticker-mark, canvas").count(), 0, "Photo stays an image");
    await escape();
    assert.deepEqual(requests, [], "Photo needs no material");
  }
  assert.deepEqual(errors, [], "Uncaught browser errors");
  await page.close();
}

async function checkDataBudget(browser, connection) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  await page.addInitScript(value => Object.defineProperty(navigator, "connection", { value }), connection);
  const requests = [];
  page.on("request", req => {
    const { pathname } = new URL(req.url());
    if (/sticker-view|\.material\.webp|shantell-sans\.woff2|generated\/projects\/|reviewer-certificate\.webp/.test(pathname)) {
      requests.push(pathname);
    }
  });
  await page.goto(baseUrl.href);
  await page.locator("html[data-entry-previews]").waitFor();
  const row = page.locator(".news-entry:has(.entry-sticker)").first();
  await row.locator("time").hover();
  await row.locator(".entry-preview.is-visible").waitFor();
  assert.deepEqual(requests, [], `Skip speculative downloads on ${JSON.stringify(connection)}`);
  await row.locator(".entry-preview img").click();
  await page.locator(`${sheet} canvas`).waitFor();
  await waitForResource(page, "shantell-sans.woff2");
  assert.equal(requests.filter(src => src.endsWith(".material.webp")).length, 1, "An explicit open always works");
  await page.close();
}

const browser = await browsers[engine].launch();
try {
  await check(await browser.newPage(), false);
  await check(await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }), true);
  if (engine === "chromium") {
    await checkDataBudget(browser, { saveData: true, effectiveType: "4g" });
    await checkDataBudget(browser, { saveData: false, effectiveType: "3g" });
  }
  console.log(`${engine}: loading, mirrored turns, captions, adaptation notes, pointer, touch, fallback and reduced motion passed.`);
} finally {
  await browser.close();
}
