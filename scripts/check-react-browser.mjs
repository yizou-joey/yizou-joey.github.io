import assert from "node:assert/strict";
import { chromium } from "playwright";
import { designPages } from "../contents/design-navigation.js";
import news from "../contents/news.js";
import publications from "../contents/publications.js";
import { articleEntries } from "../build/articles.js";
import { articleFixture } from "./fixtures/article.mjs";

// Build/serve separately. Override BASE_URL to check a remote dev or preview origin.
const baseUrl = new URL(process.env.BASE_URL || "http://127.0.0.1:5193");
const routes = ["/", "/404.html", ...Object.keys(designPages).map((file) => `/${file}`),
  ...articleEntries.map((entry) => entry.href),
  ...publications.filter((entry) => entry.projectUrl).map((entry) => `/${entry.projectUrl}`)];
const cases = [
  { name: "desktop-light", viewport: { width: 1280, height: 832 }, colorScheme: "light", reducedMotion: "no-preference" },
  { name: "desktop-dark-reduced", viewport: { width: 1280, height: 832 }, colorScheme: "dark", reducedMotion: "reduce" },
  { name: "mobile-light-reduced", viewport: { width: 402, height: 874 }, colorScheme: "light", reducedMotion: "reduce", isMobile: true, hasTouch: true },
  { name: "mobile-dark", viewport: { width: 320, height: 874 }, colorScheme: "dark", reducedMotion: "no-preference", isMobile: true, hasTouch: true },
];
const selectedRoutes = process.env.ROUTES?.split(",");
const selectedScenarios = process.env.SCENARIOS?.split(",");
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
let checked = 0;

function observe(page, javaScriptEnabled) {
  const failures = [];
  const sameOrigin = (url) => new URL(url).origin === baseUrl.origin;
  page.on("pageerror", (error) => failures.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat|server rendered|server-rendered|Minified React error/i.test(message.text())) {
      failures.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (sameOrigin(response.url()) && response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", (request) => {
    // Chromium can report modulepreload/script requests as CSP-blocked when the
    // entire context has JavaScript disabled. This is the expected test setup.
    if (!javaScriptEnabled && request.failure()?.errorText === "csp"
      && (request.resourceType() === "script" || new URL(request.url()).pathname.endsWith(".js"))) return;
    if (sameOrigin(request.url()) && request.failure()?.errorText !== "net::ERR_ABORTED") {
      failures.push(`${request.failure()?.errorText} ${request.url()}`);
    }
  });
  return failures;
}

async function settle(page, javaScriptEnabled) {
  if (javaScriptEnabled) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
  }
}

async function checkStructure(page, javaScriptEnabled) {
  assert.equal(await page.locator("main").count(), 1, "exactly one main landmark");
  assert((await page.locator("main").innerText()).trim().length > 40, "useful static main text");
  assert.equal(await page.locator("[data-theme-toggle]").count(), 1, "one theme control");
  assert.equal(await page.locator(".project-citation-copy").count(),
    await page.locator(".project-citation").count(), "one copy control per citation");
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  assert(Math.max(overflow.document, overflow.body) <= overflow.viewport + 1, `horizontal overflow: ${JSON.stringify(overflow)}`);
  const badImages = await page.locator("img").evaluateAll((images) => images.filter((image) => {
    // Moving between sections warms the existing fixed-size publication overlay.
    if (image.closest(".publication-preview-frame")) return !image.offsetWidth || !image.offsetHeight;
    return !(Number(image.getAttribute("width")) > 0 && Number(image.getAttribute("height")) > 0);
  })
    .map((image) => image.getAttribute("src")));
  assert.deepEqual(badImages, [], "content images reserve dimensions");
  for (const island of await page.locator('[data-island="publications"]').all()) {
    const props = JSON.parse(await island.getAttribute("data-island-props"));
    const list = page.locator(`#${props.rootId}`);
    const expected = publications.filter((entry) => entry.selected)
      .slice(0, props.rootId === "design-publications" ? 2 : undefined)
      .filter((entry) => entry.preview?.src);
    const previews = await list.locator("template.publication-preview-source").evaluateAll((templates) =>
      templates.map((template) => Array.from(template.content.querySelectorAll("img")).map((image) => image.getAttribute("src"))));
    assert.deepEqual(previews, expected.map((entry) => [`/${entry.preview.src.replace(/^\//, "")}`]), "static preview payload survives controller initialization");
    assert(await list.locator(".publication-bracket-links a[href]").count() > 0, "publication resources remain native links");
  }
  if (await page.locator(".project-title").count()) {
    assert(await page.locator(".project-resources a[href]").count() > 0, "project resources available without JavaScript");
    const gap = await page.evaluate(() => {
      const abstract = document.querySelector(".project-copy p").getBoundingClientRect();
      const image = document.querySelector("#project-image").getBoundingClientRect();
      const wide = matchMedia("(min-width: 60em)").matches;
      return { wide, offset: image.top - (wide ? abstract.top : abstract.bottom) };
    });
    assert.equal(gap.offset, gap.wide ? 12 : 24, "Project image aligns with the first line or follows the abstract");
  }
  for (const button of await page.locator(".project-citation-copy").all()) {
    assert.equal(await button.getAttribute("hidden") !== null, !javaScriptEnabled, "copy control tracks hydration readiness");
  }
  if (!javaScriptEnabled) {
    assert.equal(await page.locator(".news-entry[hidden]").count(), 0, "all news available without JavaScript");
    const bylines = page.locator(".publication-authors-serif").filter({ hasText: "Yi Zou" });
    assert(await bylines.evaluateAll((rows) => rows.every((row) => {
      const name = row.querySelector("strong");
      if (name?.textContent !== "Yi Zou") return false;
      const style = getComputedStyle(name);
      return style.fontStyle === "italic" && style.fontWeight === "400" && style.fontSynthesis === "none" &&
        style.lineHeight === getComputedStyle(row).lineHeight;
    })), "Yi Zou uses regular italics on the byline’s line height");
  }
}

async function checkCitation(page) {
  const button = page.locator(".project-citation-copy");
  if (!await button.count()) return;
  await button.waitFor({ state: "visible" });
  const bibtex = await page.locator(".project-citation .project-citation-code code").textContent();
  const status = page.locator(".project-citation-status");
  // Coverage follows the origin's real isSecureContext value (not mocked).
  // Insecure HTTP exercises selection copying only, including "success" mode.
  // Secure origins additionally exercise mocked Clipboard API success/rejection.
  // Neither mode verifies real browser clipboard permissions.
  for (const mode of ["success", "success", "fallback", "failure", "failure", "success"]) {
    await page.evaluate((value) => { window.__browserCopy.mode = value; }, mode);
    const previous = await status.textContent();
    await button.click();
    const expected = mode === "failure" ? "Copy failed." : "BibTeX copied.";
    await page.waitForFunction(({ expected, previous }) => {
      const message = document.querySelector(".project-citation-status").textContent;
      return message.trim() === expected && message !== previous;
    }, { expected, previous });
    assert.equal(await status.getAttribute("data-failed") !== null, mode === "failure");
    if (mode !== "failure") {
      assert.equal(await page.evaluate(() => window.__browserCopy.text), bibtex, "copy preserves exact BibTeX");
    }
    assert.equal(await page.locator(".project-citation-temporary").count(), 0, "copy fallback cleans up");
  }
}

async function checkPendingFocus(page, row) {
  // Hold only this image's decode, even with a warm HTTP cache. Move focus
  // without scrolling so a scroll handler cannot accidentally pass this test.
  await page.keyboard.press("Tab");
  const pending = await row.evaluateHandle((el) => {
    const image = el.querySelector(".entry-preview img");
    const decode = image.decode.bind(image);
    const gate = {};
    image.decode = () => {
      delete image.decode;
      gate.ready = new Promise((resolve) => { gate.release = resolve; }).then(decode);
      return gate.ready;
    };
    el.querySelector(".entry-trigger").focus({ preventScroll: true });
    return gate;
  });
  await page.waitForFunction((gate) => !!gate.release, pending);
  const stale = await row.evaluate(async (el, gate) => {
    document.querySelector(".site-theme-toggle").focus({ preventScroll: true });
    gate.release();
    await gate.ready;
    await new Promise(requestAnimationFrame);
    return !!el.querySelector(".entry-preview.is-visible");
  }, pending);
  await pending.dispose();
  assert(!stale, "A late decode cannot revive a preview after keyboard focus leaves");
}

async function checkPreviewEdges(page, route) {
  const original = page.viewportSize();
  const dialog = page.locator("dialog.entry-viewer[open]");
  const dismiss = async () => {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
  };
  try {
    if (route === "/") {
      const row = page.locator(".news-entry:visible:has(.entry-sticker)").last();
      if (!await row.count()) return;
      await page.setViewportSize({ width: 390, height: 844 });
      for (const top of [350, 700]) {
        await row.evaluate(async (el, top) => {
          window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" });
          await new Promise(requestAnimationFrame);
        }, top);
        await row.locator("time").tap({ position: { x: 6, y: 7 } });
        const image = row.locator(".entry-preview.is-visible img").first();
        await image.waitFor();
        assert(await page.locator("#selected-projects h2").evaluate((heading) => {
          const r = heading.getBoundingClientRect();
          return !document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".entry-preview");
        }), "The next heading is not a thumbnail hit target");
        await image.tap();
        await dialog.waitFor();
        await dismiss();
      }
    } else if (route === "/design-components.html") {
      const row = page.locator("#gallery-preview .news-entry");
      await page.setViewportSize({ width: 568, height: 320 });
      await row.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await row.locator("time").tap({ position: { x: 6, y: 7 } });
      await row.locator(".entry-preview.is-visible img").first().tap();
      await dialog.locator(".memory-print").first().tap();
      assert((await dialog.evaluate((el) => el.querySelector(".memory-close").getBoundingClientRect().top
        - el.querySelector(".news-note").getBoundingClientRect().bottom)) >= 10, "Landscape note clears Close");
      await page.keyboard.press("Escape");
      await page.locator('dialog[open][data-view="gallery"]').waitFor();
      await dismiss();
      // Simulate a decode failure without swallowing genuine HTTP errors.
      await row.locator(".entry-preview img").nth(1).evaluate((img) => {
        img.src = "data:image/png;base64,AAAA";
      });
      await row.locator("time").tap({ position: { x: 6, y: 7 } });
      await row.locator(".entry-preview.is-visible img").first().tap();
      await dialog.waitFor();
      assert.equal(await dialog.locator(".memory-print").count(), 2, "Failed images cannot open blank prints");
      await dismiss();
    }
  } finally {
    await page.setViewportSize(original);
  }
}

async function checkExamplePlacement(peek, touch) {
  const conflicts = await peek.evaluate(async (el, touch) => {
    await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished));
    const example = el.closest(".design-example");
    const region = example.getBoundingClientRect();
    const boxes = [el, ...el.querySelectorAll("img")].map((node) => node.getBoundingClientRect())
      .filter((box) => box.width && box.height);
    const errors = [];
    if (boxes.some((box) => box.top < region.top || box.bottom > region.bottom)) errors.push("divider");
    const range = document.createRange();
    for (const node of example.querySelectorAll(".design-eyebrow, .design-rule, .news-copy, time")) {
      if (touch && el.matches(".is-local") && node.matches("time") && el.closest("li").contains(node)) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((r) => boxes.some((box) =>
        r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top))) {
        errors.push(node.className);
      }
    }
    return errors;
  }, touch);
  assert.deepEqual(conflicts, [], "Thumbnails stay inside their own example and clear of text");
}

async function checkEntryPreviews(page, route, touch) {
  if (!await page.locator('[data-island="entryPreviews"]').count()) return;
  await page.locator("html[data-entry-previews]").waitFor();
  const center = (loc) => loc.evaluate(async (el) => {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    await new Promise(requestAnimationFrame);
  });
  const dialog = page.locator("dialog.entry-viewer[open]");
  const focusRings = (row) => row.locator(".entry-trigger, .entry-preview").evaluateAll((nodes) =>
    nodes.filter((node) => getComputedStyle(node).outlineStyle !== "none").map((node) => node.tagName));
  const activate = (loc) => touch ? loc.tap() : loc.click();
  const checkPairLayout = async (container, checkBounds = false) => {
    const { logo, certificate, width, overflow } = await container.evaluate(async (el) => {
      // Hover transitions can reverse as a moving tile crosses the pointer.
      await Promise.allSettled(el.getAnimations({ subtree: true }).map(a => a.finished));
      return {
        logo: el.querySelector(".entry-sticker").getBoundingClientRect().toJSON(),
        certificate: el.querySelector(".entry-certificate").getBoundingClientRect().toJSON(),
        width: el.clientWidth, overflow: el.scrollWidth - el.clientWidth,
      };
    });
    assert(logo.left + logo.right < certificate.left + certificate.right, "Logo stays left of certificate");
    if (checkBounds) {
      const right = width - certificate.right;
      assert.equal(overflow, 0, "No horizontal gallery scrolling");
      assert(logo.left >= 16 && right >= 16 && Math.abs(logo.left - right) < 4, "Pair is centered");
      assert(Math.abs(logo.top + logo.bottom - certificate.top - certificate.bottom) < 2, "Centers align");
    }
  };
  const checkPair = async () => {
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute("data-view"), "gallery", "Both thumbnails open the gallery first");
    assert.equal(await dialog.locator(".memory-print:visible").count(), 2);
    assert.equal(await dialog.locator(".entry-focus img").count(), 0);
    await checkPairLayout(dialog.locator(".entry-gallery"), touch);
  };
  const openThumbnail = async (row) => {
    const date = row.locator(".editorial-date-start");
    // On narrow Services rows the date element spans the entire rail.
    // Target the date text, not the empty center of that block.
    if (touch) await date.tap({ position: { x: 6, y: 8 } });
    else await date.click();
    assert.equal(await dialog.count(), 0, "Date cannot open the viewer");
    const peek = row.locator(".entry-preview.is-visible");
    await peek.waitFor();
    if (route === "/design-components.html") await checkExamplePlacement(peek, touch);
    if (touch && await row.locator(".service-event").count()) {
      const dateBox = await date.boundingBox();
      const box = await peek.boundingBox();
      assert(box.y + box.height > dateBox.y, "A narrow service preview stays with its date, not the previous entry");
    }
    const copy = row.locator(".news-copy, .editorial-item-title").first();
    const start = { position: { x: 4, y: 5 } };
    if (touch) await copy.tap(start);
    else await copy.click(start);
    assert.equal(await dialog.count(), 0, "Copy cannot open the viewer");
    if (await peek.locator(".entry-certificate:visible").count()) await checkPairLayout(peek);
    await activate(peek.locator("img").first());
    if (await row.locator(".entry-certificate").count()) {
      await checkPair();
      const tile = dialog.locator(".memory-print .entry-certificate");
      assert.equal(await tile.getAttribute("src"), await row.locator(".entry-certificate").getAttribute("data-preview-src"));
      await activate(dialog.locator(".memory-print .entry-sticker"));
    } else await dialog.waitFor();
    const sticker = row.locator(".entry-sticker");
    if (await sticker.count()) {
      const alt = await sticker.getAttribute("alt");
      const caption = await sticker.getAttribute("data-caption") || alt;
      const adapted = await dialog.locator(".entry-sticker-turn").count();
      assert.equal(await dialog.locator("figcaption > span").innerText(), caption);
      assert.equal(await dialog.locator(".entry-sticker-credit:visible").count(), adapted);
      assert.equal(await dialog.locator(".entry-focus img").getAttribute("alt"), caption === alt ? "" : alt);
    }
  };
  const closePair = async (backdrop = false) => {
    if (backdrop) {
      if (touch) await page.touchscreen.tap(12, 100);
      else await page.mouse.click(12, 100);
    } else await page.keyboard.press("Escape");
    const gallery = dialog.locator(".entry-gallery:not([inert])");
    await gallery.waitFor();
    assert(await gallery.evaluate((el) => {
      const style = getComputedStyle(el);
      return style.opacity === "1" && style.filter === "none" && !el.querySelector(".is-source-hidden");
    }), "Returning prints land in a fully visible gallery");
    if (!backdrop || await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      return close();
    }
    // Seek the actual close animations synchronously, before the dialog can be removed.
    const samples = await dialog.evaluate((el) => {
      const tiles = [...el.querySelectorAll(".memory-print")];
      el.querySelector(".memory-close").click();
      const preview = document.querySelector(".entry-preview.is-landing");
      const animations = tiles.map(tile => tile.getAnimations().find(a => a.effect.getKeyframes().some(k => k.transform)));
      const center = (node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return [x + width / 2, y + height / 2];
      };
      const path = [0, 0.15, 0.5, 0.99].map(progress => {
        for (const animation of animations) animation.currentTime = progress * animation.effect.getTiming().duration;
        return tiles.map(center);
      });
      return { path, ends: [".entry-sticker", ".entry-certificate"].map(selector => center(preview.querySelector(selector))) };
    });
    for (const [logo, certificate] of samples.path) assert(logo[0] < certificate[0], "Gallery images never cross");
    samples.path.at(-1).forEach(([x, y], i) => {
      const [tx, ty] = samples.ends[i];
      assert(Math.hypot(x - tx, y - ty) < 1, "Each print lands on its own thumbnail");
    });
    await dialog.waitFor({ state: "detached" });
  };
  const close = async () => {
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
  };
  if (route === "/" && !touch && !await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    const rows = page.locator(".news-entry:visible:has(.entry-preview)");
    if (await rows.count() >= 2) {
      const first = rows.first();
      const second = rows.nth(1);
      await center(first);
      await checkPendingFocus(page, first);
      await first.locator("time").hover();
      const outgoing = first.locator(".entry-preview");
      await outgoing.waitFor();
      await outgoing.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const exit = await outgoing.evaluateHandle((el) => {
        const state = { fading: false };
        el.addEventListener("transitionrun", function watch(event) {
          if (event.target !== el || event.propertyName !== "opacity") return;
          state.fading = true;
          el.removeEventListener("transitionrun", watch);
        });
        return state;
      });
      await second.locator("time").hover();
      await second.locator(".entry-preview.is-visible").waitFor();
      assert((await exit.jsonValue()).fading, "Previous news thumbnail fades rather than disappearing");
      await exit.dispose();
      assert.equal(await outgoing.evaluate((el) => getComputedStyle(el).opacity), "0", "News thumbnails do not overlap");
      const incoming = second.locator(".entry-preview");
      await incoming.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      await first.locator("time").hover();
      await second.locator(".entry-preview:not(.is-visible)").waitFor({ state: "attached" });
      await second.locator("time").hover();
      await page.waitForTimeout(450);
      assert.equal(await rows.locator(".entry-preview.is-visible").count(), 1);
        assert(await incoming.isVisible(), "Reversal keeps only the final News target");
        await page.mouse.move(4, 4);
        const original = page.viewportSize();
        await openThumbnail(first);
        await page.setViewportSize({ width: 640, height: 900 });
        await page.evaluate(() => new Promise(requestAnimationFrame));
        await close();
        const landing = await outgoing.boundingBox();
        assert(landing && landing.x >= 0 && landing.x + landing.width <= 640,
          "Closing after a resize uses a visible landing in the new layout");
        await page.setViewportSize(original);
    }
  }
  if (route === "/" || route === "/design-links.html") {
    for (const row of await page.locator(".news-entry:visible:has(.entry-preview), .editorial-service-row:has(.entry-preview)").all()) {
      await center(row);
      const date = row.locator(".editorial-date-start");
      const preview = row.locator(".entry-preview");
      if (!touch) {
        const before = await row.boundingBox();
        const farX = before.x + before.width - 12;
        const midY = before.y + before.height / 2;
        await page.mouse.move(farX, midY);
        await page.waitForTimeout(140);
        assert.equal(await row.locator(".entry-preview.is-visible").count(), 0, "Trailing space cannot start a preview");
        const end = await row.evaluate((el) => {
          const range = document.createRange();
          return Math.max(...[...el.querySelectorAll(".news-copy,.editorial-item-title,.service-event a,.editorial-inst-sub")].map((node) => {
            range.selectNodeContents(node);
            return range.getBoundingClientRect().right;
          }));
        });
        await page.mouse.move(end + 26, midY);
        await page.waitForTimeout(110);
        assert.equal(await row.locator(".entry-preview.is-visible").count(), 0, "Beyond the 24px buffer");
        await page.mouse.move(end + 22, midY);
        await row.locator(".entry-preview.is-visible").waitFor();
        const service = await row.evaluate((el) => el.matches(".editorial-service-row"));
        await page.mouse.move(farX, midY);
        await page.waitForTimeout(240);
        assert.equal(await row.locator(".entry-preview.is-visible").count(), 1, "Full row retains a visible preview");
        const thumb = await preview.boundingBox();
        if (!service) {
          const rule = await page.locator("#recent-news .section-heading-row").boundingBox();
          assert(thumb.y >= rule.y + rule.height, "News preview stays below the section divider");
          assert(thumb.y + thumb.height < before.y || thumb.x >= end + 11,
            "Desktop News preview stays above or just beside its own text");
        }
        assert.equal(await row.locator(".news-note:visible").count(), 0, "Only the image appears on hover");
        const link = row.locator(".news-venue-link, .service-event a").first();
        if (await link.count()) {
          const origin = await preview.evaluate((el) => [el.offsetLeft, el.offsetTop]);
          await date.hover();
          if (!service) {
            const venue = await link.boundingBox();
            assert(thumb.x >= end ? thumb.x - end <= 25
              : Math.abs(thumb.x + thumb.width / 2 - venue.x - venue.width / 2) <= thumb.width,
              "Collision avoidance stays local to the news venue");
          }
          await link.hover();
          const tip = row.locator(".service-event-tooltip");
          if (await tip.count()) {
            await row.locator(".service-event-tooltip.is-open").waitFor();
            const venue = await link.boundingBox();
            const role = await row.locator(".editorial-item-title").boundingBox();
            const location = await row.locator(".editorial-inst-sub").evaluate((el) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              return range.getBoundingClientRect().toJSON();
            });
            const note = await tip.boundingBox();
            assert(venue.x > role.x + role.width && venue.y < role.y + role.height,
              "The conference sits beside its role");
            assert(location.y >= venue.y + venue.height - 1 && Math.abs(location.x - role.x) < 1,
              "The location starts a second line under the role");
            assert(note.x >= location.x + location.width && note.x + note.width <= before.x + before.width + 1,
              "The full name fits beside the location");
            assert(await tip.evaluate((el) => {
              const next = el.closest(".editorial-service-row").nextElementSibling;
              return !next || el.getBoundingClientRect().bottom <= next.getBoundingClientRect().top;
            }), "Wrapped conference names leave the next service clear");
            assert.equal(await link.evaluate((el) => getComputedStyle(el, "::after").height), "1px");
            assert.equal(await tip.evaluate((el) => getComputedStyle(el, "::before").height), "1px");
            assert(thumb.x - end >= 11 && thumb.x - end <= 25, "Sticker hugs the service text");
            assert(thumb.y + thumb.height < venue.y + venue.height, "Keep the connector clear");
            await tip.hover();
          }
          assert.equal(await row.locator(".entry-preview.is-visible").count(), 1, "Links keep the thumbnail");
          assert.deepEqual(await preview.evaluate((el) => [el.offsetLeft, el.offsetTop]), origin);
        }
        assert.deepEqual(await row.boundingBox(), before, "Hover leaves text in place");
      }
      await openThumbnail(row);
      if (await row.locator(".entry-certificate").count()) {
        await closePair();
        await center(row);
        const date = row.locator(".editorial-date-start");
        if (touch) await date.tap({ position: { x: 6, y: 8 } });
        else await date.hover();
        await activate(row.locator(".entry-preview.is-visible .entry-certificate"));
        await checkPair();
        await activate(dialog.locator(".memory-print .entry-certificate"));
        const full = await row.locator(".entry-certificate").getAttribute("data-full-src");
        await page.waitForFunction((src) => {
          const image = document.querySelector(".entry-focus .entry-certificate");
          return src && image?.naturalWidth && image.currentSrc === new URL(src, document.baseURI).href;
        }, full);
        await closePair(true);
        if (!touch) {
          await page.mouse.move(4, 4);
          await preview.waitFor({ state: "hidden" });
          await row.locator(".service-event a").focus();
          await page.keyboard.press("Tab");
          assert(await row.locator(".entry-trigger:focus").count());
          await page.keyboard.press("Enter");
          await checkPair();
          await close();
        }
        await preview.waitFor({ state: "hidden" });
        continue;
      }
      if (await row.locator(".news-note").count()) {
        assert(await dialog.locator(".news-note").isVisible());
        if (await dialog.locator("figcaption").count()) {
          assert(await dialog.locator("figure > figcaption:last-child .news-note").isVisible());
        }
      }
      if (route === "/" && !touch && await row.locator(".news-note").count() &&
          !await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        // Close over a project, then drift a few pixels without intentionally switching.
        const project = await page.locator(".editorial-publication-item").first().boundingBox();
        const x = project.x + 12;
        const y = project.y + 12;
        await page.mouse.move(x, y);
        await page.keyboard.press("Shift");
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => !document.querySelector("dialog.entry-viewer[open]"));
        assert(await row.locator(".entry-trigger:focus").count(), "Escape restores the source focus");
        assert.deepEqual(await focusRings(row), [], "Pointer activation followed by Escape leaves no selection box");
        await page.mouse.move(x + 3, y + 2);
        await page.waitForTimeout(750);
        assert.equal(await preview.evaluate((el) => getComputedStyle(el).opacity), "1", "Sticker still settled after minor drift");
        assert.equal(await page.locator(".publication-preview.is-visible").count(), 0);
        await preview.waitFor({ state: "hidden", timeout: 1000 });
        assert.deepEqual(await focusRings(row), [], "No row outline after the thumbnail fades");
      } else {
        await close();
      }
    }
  } else if (route === "/design-components.html") {
    if (!touch) {
      const list = page.locator("#design-publications");
      await center(list);
      for (const project of await list.locator(".editorial-publication-item:has(.publication-preview-source)").all()) {
        await project.hover();
        await project.and(page.locator(".is-preview-active")).waitFor();
        const preview = page.locator(".publication-preview.is-visible");
        await preview.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
        const box = await preview.boundingBox();
        const nav = await page.locator(".design-doc-nav").boundingBox();
        assert(box.x >= nav.x + nav.width + 11, "Project previews keep the navigation rail clear");
      }
      await page.mouse.move(4, 4);
      if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        const original = page.viewportSize();
        await page.setViewportSize({ ...original, width: 900 });
        for (const row of await page.locator("#design-news .news-entry:has(.entry-sticker)").all()) {
          // Centering successive dates can put them at identical coordinates.
          await page.mouse.move(4, 4);
          await center(row);
          await row.locator("time").hover({ position: { x: 6, y: 7 } });
          const peek = row.locator(".entry-preview.is-visible");
          await peek.waitFor();
          await checkExamplePlacement(peek, false);
        }
        await page.mouse.move(4, 4);
        await page.setViewportSize(original);
      }
    }
    for (const row of await page.locator("#design-news .news-entry:has(.entry-sticker)").all()) {
      await center(row);
      await openThumbnail(row);
      await close();
    }
    for (const id of ["photo-preview", "gallery-preview"]) {
      const row = page.locator(`#${id} .news-entry`);
      await center(row);
      if (!touch) {
        if (id === "gallery-preview") {
          await page.keyboard.press("Tab");
          await center(row);
          await row.locator(".entry-trigger").evaluate((el) => el.focus({ preventScroll: true }));
          await row.locator(".entry-preview.is-visible").waitFor();
          assert.deepEqual(await focusRings(row), ["SPAN"], "Keyboard focus outlines only the thumbnail");
          assert.equal(await row.locator(".entry-preview").evaluate((el) => el.getAnimations({ subtree: true }).length),
            0, "Keyboard focus shows the final fan immediately, including inner images");
          await page.keyboard.press("Escape");
          await page.mouse.move(4, 4);
          await row.locator(".entry-preview").waitFor({ state: "hidden" });
        }
        const target = row.locator(".news-copy a, .news-copy strong").last();
        await target.hover();
        const thumb = row.locator(".entry-preview.is-visible");
        await thumb.waitFor();
        const position = () => thumb.evaluate((el) => [el.offsetLeft, el.offsetTop]);
        const initial = await position();
        await row.locator("time").hover();
        assert.deepEqual(await position(), initial, "Moving from the phrase to the date keeps the thumbnail in place");
      }
      const scrollY = await page.evaluate(() => window.scrollY);
      const url = page.url();
      await openThumbnail(row);
      if (id === "gallery-preview") {
        await page.locator('.entry-viewer[data-view="gallery"][open]').waitFor();
        assert.equal(await dialog.locator(".memory-print").count(), 3);
        await activate(dialog.locator(".memory-print").first());
      }
      await page.locator('.entry-viewer[data-view="focus"][open]').waitFor();
      if (id === "gallery-preview") {
        assert(await dialog.locator("figure > figcaption:last-child .news-note").isVisible());
      }
      assert.equal(page.url(), url);
      assert.match(await dialog.evaluate((el) => getComputedStyle(el, "::backdrop").backdropFilter), /blur/);
      if (id === "gallery-preview") {
        await activate(dialog.locator(".memory-close"));
        await page.locator('.entry-viewer[data-view="gallery"][open]').waitFor();
        assert(!await row.locator(".entry-preview").isVisible(), "Back to gallery stays in the viewer");
      }
      // Close away from the row so hover cannot mask a missing handoff.
      await activate(dialog.locator(".memory-close"));
      await dialog.waitFor({ state: "detached" });
      assert.deepEqual(await focusRings(row), [], "Closing by pointer restores focus without a ring");
      const preview = row.locator(".entry-preview");
      if (!await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        assert(await preview.isVisible(), "The returning image lands on its original thumbnail");
        await preview.waitFor({ state: "hidden", timeout: 1500 });
      } else {
        assert(!await preview.isVisible(), "Reduced motion skips the handoff");
      }
      assert(await row.locator(".entry-trigger:focus").count());
      assert(Math.abs((await page.evaluate(() => window.scrollY)) - scrollY) <= 2, "Scroll retained");
    }
  }
}


async function checkSelectionGuide(page, enabled) {
  await page.goto(new URL("#selection", page.url()).href);
  const section = page.locator("#selection");
  assert.equal(await section.locator("a").getAttribute("href"), "/blog/article-template/#reference-1");
  assert(await section.evaluate((el) => el.getBoundingClientRect().top >=
    document.querySelector(".site-header").getBoundingClientRect().bottom), "Linked heading clears the header");
  const intro = section.locator(".design-intro");
  await intro.selectText();
  assert.equal(await page.evaluate(() => getSelection().toString()), await intro.textContent());

  const toggle = page.locator("[data-theme-toggle]");
  for (let i = 0; i < (enabled ? 2 : 1); i++) {
    assert(await section.evaluate((el, enabled) => {
      const selection = getComputedStyle(el.querySelector(".design-intro"), "::selection");
      const swatches = el.querySelectorAll(".design-swatch");
      return ["--color-selection-highlight", "--color-selection-ink"].every((token, index) => {
        const swatch = swatches[index];
        const color = getComputedStyle(swatch.querySelector(".design-fill")).backgroundColor;
        return color === (index ? selection.color : selection.backgroundColor) &&
          swatch.querySelector("code").textContent === token &&
          (!enabled || swatch.querySelector(".design-color-value").textContent === getComputedStyle(el).getPropertyValue(token).trim());
      });
    }, enabled), "Swatches and live hex values match the native selection in the current theme");
    if (enabled) {
      const before = await page.locator("html").getAttribute("data-theme");
      await toggle.press("Enter");
      assert.equal(await page.locator("html").getAttribute("data-theme"), before === "dark" ? "light" : "dark");
    }
  }
}

async function checkNoteLanding(page, kind) {
  const active = page.locator(`${kind}[data-note-highlight="settled"]`);
  await active.waitFor();
  assert(await active.evaluate(async (el) => {
    await Promise.allSettled(el.getAnimations().map((animation) => animation.finished));
    const style = getComputedStyle(el);
    const selection = getComputedStyle(el, "::selection");
    const rect = el.getBoundingClientRect();
    const center = (rect.top + rect.bottom) / 2;
    const atEdge = scrollY < 1 || scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    return document.querySelectorAll("[data-note-highlight]").length === 1 &&
      el.contains(document.querySelector(":target")) &&
      (atEdge || Math.abs(center / innerHeight - 0.38) <= 0.121) &&
      style.backgroundColor === selection.backgroundColor && style.color === selection.color &&
      style.boxShadow !== "none" && getSelection().isCollapsed &&
      style.transitionDuration === (matchMedia("(prefers-reduced-motion: reduce)").matches ? "0s" : "0.14s");
  }), "Only the destination uses the selection colors, centered in the reading area");
}

async function checkNoteMotion(page, touch) {
  const reduced = await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const sample = await page.evaluate(async (touch) => {
    const back = document.querySelector("#reference-2 > a");
    const marker = document.querySelector("#cite-2-1");
    const passage = marker.closest(".article-passage");
    const tick = () => new Promise(requestAnimationFrame);
    marker.click();
    await tick();
    scrollTo(0, document.documentElement.scrollHeight);
    const start = scrollY;
    const rect = passage.getBoundingClientRect();
    const end = start + (rect.top + rect.bottom) / 2 - innerHeight * 0.38;
    back.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    await tick();
    await tick();
    const moving = scrollY;
    window.dispatchEvent(new Event(touch ? "touchmove" : "wheel"));
    await tick();
    await tick();
    return { start, end, moving, stopped: scrollY };
  }, touch);
  if (reduced) assert(Math.abs(sample.moving - sample.end) < 1, "Reduced motion lands immediately");
  else assert(sample.start > sample.moving && sample.moving > sample.end, "A long jump traverses intermediate positions");
  assert.equal(sample.stopped, sample.moving, "Manual scrolling takes over immediately");

  const back = page.locator("#reference-2 > a");
  await back.evaluate((el) => {
    el.focus({ preventScroll: true });
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.keyboard.press("Enter");
  await checkNoteLanding(page, ".article-passage");
  assert(await page.evaluate(() => {
    const marker = document.querySelector("#cite-2-1");
    const passage = marker.closest(".article-passage");
    const box = passage.getBoundingClientRect();
    return document.activeElement === marker && getComputedStyle(marker).color === getComputedStyle(passage).color &&
      passage.getClientRects().length > 1 && Math.abs((box.top + box.bottom) / 2 - innerHeight * 0.38) < 1;
  }), "Keyboard navigation focuses the marker and centers the complete multi-line passage");
  if (!reduced) {
    await page.waitForSelector('[data-note-highlight="fading"]');
    assert.equal(await page.locator("[data-note-highlight]").evaluate((el) => getComputedStyle(el).transitionDuration), "0.6s");
  }
  await page.waitForSelector("[data-note-highlight]", { state: "detached" });
}

async function checkHeadings(page, route) {
  const scale = {
    "type-heading-lg": ["24px", "30px"],
    "type-heading-md": ["20px", "26px"],
    "type-heading-sm": ["16px", "20px"],
  };
  const { samples, headings } = await page.evaluate(() => {
    const samples = [...document.querySelectorAll(".design-type-row > [class^='type-heading-']")];
    const structural = document.querySelectorAll(
      "main :is(h2, h3):not(.publication-title-serif, .editorial-item-title), .design-swatch strong, .design-characteristics strong",
    );
    const { fontFamily: sans, color: muted } = getComputedStyle(document.querySelector(".site-header-nav"));
    const ink = getComputedStyle(document.body).color;
    const expectedClass = (el) => {
      if (samples.includes(el)) return el.parentElement.querySelector("code").textContent.slice(1);
      if (el.matches(".article-page h2")) return "type-heading-lg";
      if (el.matches(".article-page h3, .project-page h2, .page-content-stack .section-heading-row > h2")) return "type-heading-md";
      return "type-heading-sm";
    };
    const headings = [...structural, ...samples].map((el) => {
      const style = getComputedStyle(el);
      const secondary = el.matches(".design-space-heading h3, .design-interaction > h3, .design-implementation h3");
      return {
        text: el.textContent,
        expected: expectedClass(el),
        classes: [...el.classList],
        metrics: [style.fontSize, style.lineHeight],
        shared: style.fontFamily === sans && style.fontWeight === "500" && style.letterSpacing === "normal" &&
          style.color === (secondary ? muted : ink),
      };
    });
    return { samples: samples.map((el) => el.className), headings };
  });
  if (route === "/design-typography.html") assert.deepEqual(samples, Object.keys(scale));
  for (const { text, expected, classes, metrics, shared } of headings) {
    assert(classes.includes(expected), `${text}: expected ${expected}`);
    assert(shared, `${text}: heading family, weight, tracking and color`);
    assert.deepEqual(metrics, scale[expected], text);
  }
}

async function checkArticle(page, enabled, touch) {
  const type = await page.locator(".article-page > article").evaluate((article) => {
    const metrics = (selector) => {
      const { fontSize, lineHeight, fontWeight, fontFamily, color } = getComputedStyle(article.querySelector(selector));
      return { fontSize, lineHeight, fontWeight, fontFamily, color };
    };
    return {
      title: metrics("h1"),
      prose: metrics(".article-body > p"),
      large: matchMedia("(min-width: 60em)").matches,
    };
  });
  assert.deepEqual([type.prose.fontSize, type.prose.lineHeight, type.prose.fontWeight], ["18px", "29px", "400"]);
  // Minifying calc(34 / 28) to 1.21429 yields a computed 34.0001px.
  const lineHeight = type.title.lineHeight;
  assert(lineHeight.endsWith("px") && Math.abs(parseFloat(lineHeight) - (type.large ? 38 : 34)) < 0.001,
    `Unexpected article title line height: ${lineHeight}`);
  assert.deepEqual(type.title, { ...type.prose, fontSize: type.large ? "32px" : "28px", lineHeight });
  const layout = await page.locator(".article-page > article").evaluate((article) => {
    const box = (selector) => article.querySelector(selector).getBoundingClientRect();
    const bounds = article.getBoundingClientRect();
    const center = bounds.left + bounds.width / 2;
    const elements = [".article-header > div", ".article-body > p", ".article-table", "pre",
      ".article-body > .katex", "[data-width=wide]", "[data-width=page]"];
    return {
      available: bounds.width,
      widths: elements.map((selector) => box(selector).width),
      offsets: elements.map((selector) => box(selector).left + box(selector).width / 2 - center),
      leftGap: box(".article-body > p").left - box(".article-header .article-outline").right,
    };
  });
  assert(layout.offsets.every((offset) => Math.abs(offset) < 1), "Text and figures share the page center");
  assert.deepEqual(layout.widths, [708, 708, 708, 708, 708, 884, 1060].map((w) => Math.min(w, layout.available)));
  assert.equal(await page.locator("math[display=block]").count(), 1);
  const outline = page.locator(".article-header .article-outline");
  const wide = layout.available >= 1124;
  if (wide) assert(layout.leftGap >= 31, "The outline must clear the reading column");
  assert.equal(await outline.isVisible(), wide);
  assert.equal(await outline.locator("a:visible").count(), wide ? 3 : 0);
  assert.equal(await page.locator(".article-outline details").count(), 0);
  if (wide) {
    const link = outline.locator("a").first();
    await link.click();
    assert.equal(new URL(page.url()).hash, await link.getAttribute("href"));
    assert(await page.evaluate(() => document.querySelector(":target").getBoundingClientRect().top >=
      document.querySelector(".site-header").getBoundingClientRect().bottom + 15), "Heading clears the header after a contents jump");
  }
  if (enabled) {
    for (const region of await page.locator(".article-table, .article-body pre").all()) {
      assert(await region.evaluate((el) => (el.tabIndex === 0) === (el.scrollWidth > el.clientWidth)));
    }
  }
  assert.deepEqual(await page.locator(".article-note > [data-backlink]").allTextContents(), ["1", "2", "[1]", "[2]"]);
  assert.equal(await page.locator('.article-notes a[href^="https://example.org/"]').count(), 2);
  const inMargin = enabled && wide;
  const notes = page.locator(".article-notes");
  assert.equal(await notes.count(), 1);
  assert.equal(await notes.locator("h2").textContent(), "Notes and References");
  assert.equal(await notes.locator("h2").isVisible(), !inMargin);
  assert.equal(await notes.locator("ol > .article-note").count(), 4);
  assert.equal(await page.locator(".article-note-preview").count(), 0);
  assert.equal(await page.locator(".article-body sup > a:is([data-footnote-ref], [data-cite])").count(), 7);
  assert.equal(await page.locator(".article-note > [data-backlink] > sup").count(), 4);
  assert(await page.locator(".article-body").evaluate((body) => {
    const font = getComputedStyle(body.querySelector("p")).fontFamily;
    return [...body.querySelectorAll("[data-footnote-ref], [data-cite], [data-backlink]")].every((el) =>
      getComputedStyle(el).fontFamily === font);
  }), "Markers and return links use the prose typeface");
  for (const entry of await notes.locator(".article-note").all()) {
    assert(await entry.evaluate((note, inMargin) => {
      const back = note.querySelector("[data-backlink]");
      const marker = document.getElementById(back.hash.slice(1));
      const number = back.getBoundingClientRect();
      const text = note.querySelector("div").getBoundingClientRect();
      if (marker.hash !== `#${note.id}` || marker.textContent !== back.textContent || number.width > 24) return false;
      if (!inMargin) return number.right < text.left;
      const bounds = note.getBoundingClientRect();
      const previous = note.previousElementSibling?.getBoundingClientRect();
      const top = Math.max(marker.getBoundingClientRect().top, previous ? previous.bottom + 16 : -Infinity);
      return bounds.left - marker.closest("p").getBoundingClientRect().right >= 31 && Math.abs(bounds.top - top) < 1 &&
        number.bottom <= text.top && Math.abs(number.left - text.left) < 1;
    }, inMargin), "Only the matching number links back, on its own line in the margin");
  }
  assert(await notes.evaluate((el, inMargin) => {
    const prose = document.querySelector(".article-body > p").getBoundingClientRect();
    if (!inMargin) return el.getBoundingClientRect().left === prose.left && el.getBoundingClientRect().width === prose.width;
    const figures = [...document.querySelectorAll(".article-figure")].map((fig) => fig.getBoundingClientRect());
    return [...el.querySelectorAll(".article-note")].every((entry) => {
      const box = entry.getBoundingClientRect();
      return figures.every((fig) => box.bottom <= fig.top || box.top >= fig.bottom);
    });
  }, inMargin), "Notes clear wide figures or share the prose measure at the end");
  const noteLink = page.locator("#user-content-fn-first > div a");
  if (touch) await noteLink.tap();
  else await noteLink.click();
  assert.equal(new URL(page.url()).hash, "#section-table-and-code", "Footnote content links keep their own destinations");
  await checkNoteLinks(page, enabled, touch);
  if (enabled) await checkNoteMotion(page, touch);
}

async function checkNoteLinks(page, enabled, touch) {
  for (const selector of ["[data-footnote-ref]", "[data-cite]"]) {
    for (const occurrence of await page.locator(selector).all()) {
      const target = await occurrence.getAttribute("href");
      const back = page.locator(`${target} > [data-backlink]`);
      if (touch) await occurrence.tap();
      else await occurrence.click();
      assert.equal(new URL(page.url()).hash, target);
      if (enabled) await checkNoteLanding(page, ".article-note");
      const origin = enabled ? await occurrence.getAttribute("id")
        : await page.locator(`${selector}[href="${target}"]`).first().getAttribute("id");
      assert.equal(await back.getAttribute("href"), `#${origin}`);
      if (touch) await back.tap();
      else await back.click();
      assert.equal(new URL(page.url()).hash, `#${origin}`);
      if (enabled) await checkNoteLanding(page, ".article-passage");
    }
  }
}

async function checkTemplate(page, enabled, touch) {
  assert.equal(await page.locator("h1").textContent(), "Article Template");
  assert.equal(await page.locator(".article-figure svg").count(), 1);
  assert.deepEqual(await page.locator(".article-note > [data-backlink]").allTextContents(), ["1", "[1]"]);
  assert.equal(await page.locator("#reference-1 div a").getAttribute("href"), "/design-article.html");
  assert(await page.evaluate(() => {
    const figure = document.querySelector(".article-figure").getBoundingClientRect();
    const prose = document.querySelector(".article-body > p").getBoundingClientRect();
    const icon = document.querySelector("[data-dynamic-favicon]");
    return figure.width === prose.width && figure.x === prose.x &&
      [...icon.attributes].filter(({ name }) => name.endsWith("-icon") && name !== "data-dynamic-favicon")
        .every(({ value }) => new URL(value, document.baseURI).pathname.startsWith("/files/"));
  }), "Figure shares the reading column and all favicon variants resolve from the root");
  await checkNoteLinks(page, enabled, touch);
  if (!enabled) return;

  async function checkReload(hash) {
    await page.evaluate(() => scrollTo(0, 0));
    await page.reload();
    await settle(page, enabled);
    assert.equal(new URL(page.url()).hash, hash);
    assert.equal(await page.locator("[data-note-highlight], .article-body :target:focus-visible").count(), 0,
      "Reloading a note or return link must not replay the jump or focus the old marker");
    assert.equal(await page.evaluate(() => scrollY), 0, "Reload preserves the reader's new position in Chromium");
  }

  await page.goto(new URL("/design-article.html", baseUrl).href);
  await page.locator('a[href="/blog/article-template/#reference-1"]').click();
  await checkNoteLanding(page, ".article-note");
  await checkReload("#reference-1");
  await page.locator("#reference-1 > [data-backlink]").press("Enter");
  await checkNoteLanding(page, ".article-passage");
  assert(await page.locator("#cite-1-1").evaluate((marker) => marker.matches(":focus-visible")),
    "A keyboard return after reload still shows focus");
  // Traverse while the return highlight is still visible, then activate the marker again.
  for (const [travel, hash] of [["goBack", "#reference-1"], ["goForward", "#cite-1-1"]]) {
    await page[travel]();
    await settle(page, enabled);
    assert.equal(new URL(page.url()).hash, hash);
    assert.equal(await page.locator("[data-note-highlight]").count(), 0,
      `${travel} clears the previous highlight without replaying the destination`);
  }
  await page.locator("#cite-1-1").press("Enter");
  await checkNoteLanding(page, ".article-note");
  await page.locator("#reference-1 > [data-backlink]").press("Enter");
  await checkNoteLanding(page, ".article-passage");
  await checkReload("#cite-1-1");
}

async function checkHome(page) {
  const headings = page.locator("main .section-heading-row > h2");
  assert.deepEqual(await headings.allTextContents(), ["Recent News", "Selected Projects", "Services", "Teaching"]);

  const rows = page.locator("#recent-news .news-entry");
  const count = news.length;
  assert.equal(await rows.count(), count, "every news item is present in the document");
  const visible = page.locator("#recent-news .news-entry:visible");
  const control = page.locator("#recent-news summary");
  assert.equal(await visible.count(), Math.min(3, count));
  assert.equal(await control.count(), Number(count > 3));
  if (count > 3) {
    await control.click();
    assert.equal(await visible.count(), count);
    await control.click();
    assert.equal(await visible.count(), 3);
  }
}

try {
  for (const scenario of [...cases, { name: "no-js", viewport: { width: 402, height: 874 }, javaScriptEnabled: false }]) {
    const { name, ...options } = scenario;
    if (selectedScenarios && !selectedScenarios.includes(name)) continue;
    const javaScriptEnabled = options.javaScriptEnabled !== false;
    const context = await browser.newContext(options);
    context.setDefaultTimeout(15000);
    // External embeds/analytics are outside this deterministic first-party check.
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return ["http:", "https:"].includes(url.protocol) && url.origin !== baseUrl.origin
        ? route.fulfill({ status: 200, body: "", contentType: "text/plain" })
        : route.continue();
    });
    if (javaScriptEnabled) {
      await context.addInitScript(() => {
        // Mock outcomes, not security context: adding this property cannot make
        // the Clipboard API branch reachable on an insecure HTTP origin.
        window.__browserCopy = { mode: "success", text: "" };
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
          writeText: async (text) => {
            if (window.__browserCopy.mode !== "success") throw new Error("Test clipboard rejection");
            window.__browserCopy.text = text;
          },
        } });
        document.execCommand = (command) => {
          if (command !== "copy" || window.__browserCopy.mode === "failure") return false;
          window.__browserCopy.text = document.activeElement?.value || "";
          return true;
        };
      });
    }
    try {
      for (const route of routes) {
        if (selectedRoutes && !selectedRoutes.includes(route)) continue;
        const page = await context.newPage();
        const failures = observe(page, javaScriptEnabled);
        try {
          const url = new URL(route, baseUrl);
          const response = await page.goto(url.href, { waitUntil: "load" });
          assert(response?.ok(), `${route}: HTTP ${response?.status()}`);
          await settle(page, javaScriptEnabled);
          await checkHeadings(page, route);
          if (javaScriptEnabled) {
            await checkCitation(page);
            await checkEntryPreviews(page, route, options.hasTouch);
            if (name === "mobile-light-reduced" && (route === "/" || route === "/design-components.html")) {
              await checkPreviewEdges(page, route);
            }
          }
          if (route === "/") await checkHome(page);
          if (route === "/design-color.html") await checkSelectionGuide(page, javaScriptEnabled);
          await settle(page, javaScriptEnabled);
          await checkStructure(page, javaScriptEnabled);
          if (route === "/blog/article-template/") {
            assert.equal(page.url(), url.href, "The blog directory URL serves HTML directly");
            await checkTemplate(page, javaScriptEnabled, options.hasTouch);
            // Reuse the served shell and scripts, replacing only the article before first paint.
            url.search = "?layout-fixture";
            // Chromium requires the fulfilled document and its LAN assets in the same network context.
            await page.route((asset) => asset.origin === baseUrl.origin, async (intercept) => {
              if (new URL(intercept.request().url()).pathname === "/@vite/client") {
                return intercept.fulfill({ contentType: "text/javascript", body: "" });
              }
              const response = await intercept.fetch();
              if (!intercept.request().isNavigationRequest()) return intercept.fulfill({ response });
              const body = (await response.text()).replace(/<main\b[^>]*>[\s\S]*?<\/main>/, () => articleFixture);
              await intercept.fulfill({ response, body });
            });
            if (name === "desktop-light") url.hash = "section-table-and-code";
            await page.goto(url.href, { waitUntil: "load" });
            await settle(page, javaScriptEnabled);
            if (url.hash) {
              assert(await page.evaluate(() => {
                const top = document.querySelector(":target").getBoundingClientRect().top;
                const header = document.querySelector(".site-header").getBoundingClientRect().bottom;
                return top >= header + 15 && top < innerHeight / 2;
              }), "Shared heading link stays clear of the header after margin notes settle");
            }
            await checkHeadings(page, route);
            await checkArticle(page, javaScriptEnabled, options.hasTouch);
            await checkStructure(page, javaScriptEnabled);
          }
          assert.deepEqual(failures, [], "browser errors / failed first-party resources");
          console.log(`PASS ${name} ${route}`);
          checked++;
        } catch (error) {
          throw new Error(`${name} ${route}: ${error.message}${failures.length ? `\n${failures.join("\n")}` : ""}`, { cause: error });
        } finally {
          await page.close();
        }
      }
    } finally {
      await context.close();
    }
  }
  assert(checked > 0, "ROUTES/SCENARIOS must select at least one known case");
  console.log(`React browser checks passed: ${checked} route/scenario combinations at ${baseUrl.origin}`);
} finally {
  await browser.close();
}
