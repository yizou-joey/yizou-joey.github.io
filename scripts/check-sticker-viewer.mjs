// Serve the built site separately. BASE_URL points to the website root.
import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import services from "../contents/services.js";
import { STICKER_PRINTS } from "../js/sticker-prints.js";
import { checkCaptionScroll } from "../tools/sticker/scripts/check-caption.mjs";

const baseUrl = new URL(process.env.BASE_URL || "http://127.0.0.1:5193/");
const engine = process.env.BROWSER || "chromium";
const browsers = { chromium, firefox, webkit };
assert(Object.hasOwn(browsers, engine), `Unknown BROWSER: ${engine}`);

const { koala, otter, rooster, bridge } = Object.fromEntries(STICKER_PRINTS.map(print => [print.id, print]));
const { certificate } = services.find(entry => entry.logo === rooster.src);
const titles = {
  koala: "IEEE VR 2027 Koala", otter: "IEEE VR 2026 Sudal", vr: "IEEE VR 2026 Wordmark",
  rooster: "ISMAR 2026 Rooster", bridge: "MMSys 2026 Logo",
};
const stickerRow = (page, { src }) => page.locator(".news-entry, .editorial-service-row").filter({
  has: page.locator(`.entry-sticker:is([src$="${src}"], [data-preview-src$="${src}"])`),
});
const revealHistory = page => page.locator("details:has(.entry-sticker)").evaluateAll(items => {
  for (const item of items) item.open = true;
});

const viewer = "dialog.entry-viewer[open]";
const turn = `${viewer} .entry-focus button.entry-sticker-turn`;
const sheet = `${turn} .entry-sticker-sheet`;
const caption = `${viewer} figcaption > span`;
const credit = `${viewer} > .entry-sticker-credit`;
const byline = "Sticker adaptation by Yi Zou";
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

async function checkCredit(page, corner) {
  const text = page.locator(credit);
  assert.equal(await text.innerText(), byline);
  const placement = await text.evaluate(el => {
    const viewer = el.closest("dialog");
    const bounds = viewer.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const art = viewer.querySelector("figure").getBoundingClientRect();
    const close = viewer.querySelector(".memory-close").getBoundingClientRect();
    const style = getComputedStyle(el), base = getComputedStyle(viewer.querySelector("figcaption > span"));
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (style.fontFamily !== base.fontFamily || style.color !== base.color || style.fontWeight !== "400" ||
        style.textAlign !== "right" || parseFloat(style.fontSize) !== 0.75 * rem) return "wrong type";
    if (el.tabIndex >= 0 || viewer.querySelector("figcaption :is(button, [popover])")) return "interactive";
    if (box.left < bounds.left || Math.abs(bounds.right - box.right - 24) > 1 ||
        el.scrollWidth > box.width + 1 || art.bottom > close.top) return "overflow";
    if (Math.abs(box.top - bounds.top - 24) < 1 && box.bottom < art.top) return "top";
    if (Math.abs(bounds.bottom - box.bottom - 24) < 1 && box.left > close.right) return "bottom";
    return "overlap";
  });
  assert.equal(placement, corner, `Sticker credit at ${page.viewportSize().width}px`);
}

async function checkCreditLayout(page) {
  const viewport = page.viewportSize();
  // Use the longest handwritten note while resizing the open viewer.
  const trigger = stickerRow(page, otter).locator(".entry-trigger");
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await trigger.press("Enter");
  await page.locator(sheet).waitFor();
  await page.locator(turn).press("Enter");
  await waitForSide(page, true);
  await checkCaptionScroll(page);
  for (const [width, height, fontSize, corner] of [[1280, 768, 16, "bottom"], [720, 640, 16, "bottom"],
    [720, 640, 24, "top"], [480, 290, 16, "top"], [320, 568, 16, "top"], [320, 568, 32, "top"]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(size => { document.documentElement.style.fontSize = `${size}px`; }, fontSize);
    await checkCredit(page, corner);
    if (width === 1280) await page.locator(`${viewer} figcaption:not([tabindex])`).waitFor();
    const image = await page.locator(turn).boundingBox();
    assert(image.height >= 44 && image.y >= 0, "The print remains usable with enlarged text");
  }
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
  const trigger = stickerRow(page, koala).locator(".entry-trigger");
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
  assert.equal(await page.locator(caption).innerText(), titles.koala);
  await checkCredit(page, "bottom");
  assert(await page.locator(`${viewer} .memory-close:focus`).count(), "Keyboard focus moves to Close");
  assert.equal(await page.locator(`${viewer} canvas`).count(), 0, "Stale decodes cannot replace another print");
  await escape();
}

async function checkForcedClose(page, escape) {
  await stickerRow(page, koala).locator(".entry-trigger").press("Enter");
  await page.locator(`${sheet} canvas`).waitFor();
  const state = await stickerRow(page, otter).locator(".entry-trigger").evaluate(async next => {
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

async function checkStationaryPointer(page) {
  const news = stickerRow(page, koala);
  const otherNews = stickerRow(page, otter);
  const service = stickerRow(page, bridge);
  const pair = stickerRow(page, rooster);
  const conference = pair.locator(".service-event a");
  const project = page.locator(".editorial-publication-item:has(.publication-preview-source)").first();
  const center = async target => {
    await page.mouse.move(2, 2);
    await target.evaluate(async node => {
      node.scrollIntoView({ block: "center", behavior: "instant" });
      await new Promise(requestAnimationFrame);
    });
    const box = await target.boundingBox();
    return { x: Math.round(box.x + 8), y: Math.round(box.y + box.height / 2) };
  };
  const shift = (list, distance) => list.evaluate(async (el, distance) => {
    el.style.translate = distance ? `0 ${distance}px` : "";
    // Wait for the painted hit target in Firefox.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
  }, distance);
  // Simulate a cache round trip without blur, scroll or a new pointer position.
  const restore = (duringExit = false) => page.evaluate(duringExit => {
    if (duringExit) document.querySelector("dialog[open] .memory-close").click();
    for (const type of ["pagehide", "pageshow"]) {
      window.dispatchEvent(new PageTransitionEvent(type, { persisted: true }));
    }
  }, duringExit);
  const check = async (target, { x, y }, expected, reason) => {
    assert(await target.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), { x, y }),
      `${reason}: the pointer is over the intended target`);
    // WebKit can also send pointermove at the same coordinates after scrolling.
    await page.mouse.move(x, y);
    const opened = await page.evaluate(async allowReturn => {
      const start = performance.now();
      do {
        for (const preview of document.querySelectorAll(
          ".entry-preview.is-visible, .service-event-tooltip.is-open, .publication-preview.is-visible")) {
          if (!allowReturn || !preview.closest(".entry-trigger:focus")) return preview.className;
        }
        await new Promise(requestAnimationFrame);
      } while (performance.now() - start < 220);
      return null;
    }, reason === "landing");
    assert.equal(opened, null, `${reason}: stationary pointer opened ${opened}`);
    await page.mouse.move(x + 12, y);
    await expected.waitFor();
    return { x: x + 12, y };
  };

  for (const mode of ["reduced", "direct", "forced", "interrupted", "landing"]) {
    await page.emulateMedia({ reducedMotion: mode === "reduced" ? "reduce" : "no-preference" });
    const source = mode === "landing" ? service : news;
    const target = mode === "landing" ? conference : otherNews.locator("time");
    const position = await center(target);
    if (mode === "direct") await source.locator(".entry-trigger").evaluate(button => button.click());
    else {
      await source.locator(".editorial-date-start").hover();
      await source.locator(".entry-preview.is-visible img").click();
    }
    await page.locator(`${sheet} canvas`).waitFor();
    await page.mouse.move(position.x, position.y);
    if (mode === "forced") await page.locator(viewer).evaluate(dialog => dialog.dispatchEvent(new Event("cancel")));
    else if (mode === "interrupted") await restore(true);
    else await page.keyboard.press("Escape");
    await page.locator(viewer).waitFor({ state: "detached" });
    assert(await source.locator(".entry-trigger:focus").count(), `${mode}: restore source focus`);
    if (mode === "landing") await source.locator(".entry-preview.is-visible").waitFor();
    await check(target, position, mode === "landing"
      ? page.locator(".service-event-tooltip.is-open") : otherNews.locator(".entry-preview.is-visible"), mode);
  }

  const point = await center(project);
  await page.evaluate(() => window.scrollBy({ top: -100, behavior: "instant" }));
  await page.mouse.move(point.x, point.y);
  await page.evaluate(() => window.scrollBy({ top: 100, behavior: "instant" }));
  await check(project, point, page.locator(".publication-preview.is-visible"), "scroll");
  const papers = project.locator("..");
  const next = page.locator(".editorial-publication-item:has(.publication-preview-source) + .editorial-publication-item").first();
  if (await next.count()) {
    await shift(papers, (await project.boundingBox()).y - (await next.boundingBox()).y);
    await page.mouse.move(point.x + 12, point.y);
    await page.locator(".publication-preview.is-visible").waitFor({ state: "detached" });
    await shift(papers, 0);
  }

  const link = await center(conference);
  const services = page.locator(".service-list").filter({ has: conference });
  await shift(services, 100);
  await page.mouse.move(link.x, link.y);
  assert(!await conference.evaluate(el => el.matches(":hover")), "Start in empty space above the displaced list");
  await shift(services, 0);
  const tooltip = pair.locator(".service-event-tooltip.is-open");
  const hovered = await check(conference, link, tooltip, "reflow");
  await pair.locator(".entry-preview.is-visible").waitFor();
  await restore();
  await check(conference, hovered, tooltip, "cached return");
  await pair.locator(".entry-preview.is-visible").waitFor();

  const date = news.locator("time");
  const position = await center(date);
  const list = page.locator("#recent-news .section-rail-l2");
  const offset = (await date.boundingBox()).y - (await otherNews.locator("time").boundingBox()).y;
  await page.mouse.move(position.x, position.y);
  await shift(list, offset);
  await check(otherNews.locator("time"), position, otherNews.locator(".entry-preview.is-visible"), "pending News hover");
  await shift(list, 0);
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
    assert.equal(await page.locator(".entry-viewer :is(.entry-sticker-turn, .entry-sticker-credit, canvas)").count(), 0,
      "Returning or closing clears the sticker and its credit");
  };
  const open = async print => {
    const row = stickerRow(page, print);
    const trigger = row.locator(".entry-trigger");
    if (print === koala && !touch) {
      const date = row.locator("time");
      await date.evaluate(async el => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise(requestAnimationFrame);
      });
      await page.mouse.move(4, 4);
      await date.hover();
      await trigger.locator(".entry-preview.is-visible").waitFor();
      await waitForResource(page, `/${print.materialSrc}`);
      assert.equal(await dialog.count(), 0, "Warming a material never opens its viewer");
    }
    await trigger.press("Enter");
    if (print === rooster) {
      await gallery.waitFor();
      await waitForResource(page, `/${print.materialSrc}`);
      await waitForResource(page, `/${certificate.src}`);
      assert.deepEqual(requests, [`/${print.materialSrc}`], "Opening the pair prepares only its own material");
      assert.equal(await gallery.locator("canvas, .entry-sticker-credit").count(), 0, "Gallery tiles stay static");
      assert.equal(await gallery.locator(".memory-print:has(.entry-sticker)").getAttribute("aria-label"), titles.rooster);
      await gallery.locator(".memory-print .entry-certificate").click();
      await dialog.locator(".entry-focus img.entry-certificate:not([data-full-src])").waitFor();
      assert.equal(await dialog.locator(".entry-sticker-turn, .entry-sticker-credit, canvas").count(), 0, "Certificate stays an image");
      await checkBlur(false);
      await escape(true);
      assert.equal(originals.length, 1, "The certificate reuses its warm original");
      await gallery.locator(".memory-print .entry-sticker").click();
    }
    await page.locator(`${sheet} canvas`).waitFor();
    assert.equal(await button.getAttribute("aria-pressed"), "false", `${print.id}: open on the front`);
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
  await revealHistory(page);
  assert.deepEqual(requests, [], "Home and older news need no material");
  assert.equal(await page.locator(".entry-sticker-credit").count(), 0, "No credits on thumbnails");
  for (const print of touch ? [koala] : STICKER_PRINTS) {
    await open(print);
    if (print === rooster || print === koala) await checkBlur(true);
    const label = page.locator(caption);
    const artwork = await button.locator("img").getAttribute("data-caption");
    assert.equal(artwork, titles[print.id]);
    assert.equal(await label.innerText(), artwork);
    await checkCredit(page, touch ? "top" : "bottom");
    const layout = () => dialog.locator("figcaption, .news-note, .entry-sticker-credit").evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().toJSON()));
    const front = await layout();
    if (touch) await button.tap();
    else if (print === koala) await checkPointer(page);
    else await button.press("Enter");
    await waitForSide(page, true);
    assert.equal(await label.innerText(), artwork);
    assert.equal(await page.locator(credit).innerText(), byline);
    assert.deepEqual(await layout(), front, "Caption, handwriting and credit stay still during a turn");
    if (print === koala) {
      if (touch) await page.locator(credit).tap();
      else {
        await page.locator(credit).hover();
        await button.press("Tab");
        assert(await dialog.locator(".memory-close:focus-visible").count(), "Tab goes directly to Close");
      }
      assert.equal(await button.getAttribute("aria-pressed"), "true", "The credit leaves the reverse in view");
    }
    assert.equal(await button.locator("img").evaluate(img => new URL(img.src).pathname), `/${print.src}`,
      "The mirrored sheet keeps its original image");
    if (print === rooster) {
      await escape(true);
      await checkBlur(false);
    }
    await escape();
    assert.deepEqual(requests.splice(0), [`/${print.materialSrc}`], `${print.id}: preview and viewer share one material request`);
  }

  if (touch) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(koala);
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
    await checkStationaryPointer(page);
    requests.length = 0;
    await visit("/design-components.html");
    await page.locator("#photo-preview .entry-trigger").press("Enter");
    await dialog.locator(".entry-focus img").waitFor();
    assert.equal(await dialog.locator(".entry-sticker-turn, .entry-sticker-credit, canvas").count(), 0, "Photo stays an image");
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
  await revealHistory(page);
  const row = stickerRow(page, koala);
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
  console.log(`${engine}: loading, mirrored turns, captions, corner credits, pointer, touch, fallback and reduced motion passed.`);
} finally {
  await browser.close();
}
