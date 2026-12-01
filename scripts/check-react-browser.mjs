import assert from "node:assert/strict";
import { chromium } from "playwright";
import { designPages } from "../contents/design-navigation.js";
import publications from "../contents/publications.js";

// Build/serve separately. Override BASE_URL to check a remote dev or preview origin.
const baseUrl = new URL(process.env.BASE_URL || "http://127.0.0.1:5193");
const routes = ["/", "/404.html", ...Object.keys(designPages).map((file) => `/${file}`),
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
  assert.equal(await page.locator("[data-news-scroll-control]").count(),
    await page.locator("[data-news-scroll-shell]").count(), "one news control per panel");
  assert.equal(await page.locator(".project-citation-copy").count(),
    await page.locator(".project-citation").count(), "one copy control per citation");
  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  assert(Math.max(overflow.document, overflow.body) <= overflow.viewport + 1, `horizontal overflow: ${JSON.stringify(overflow)}`);
  const badImages = await page.locator("img").evaluateAll((images) => images.filter((image) =>
    !(Number(image.getAttribute("width")) > 0 && Number(image.getAttribute("height")) > 0))
    .map((image) => image.getAttribute("src")));
  assert.deepEqual(badImages, [], "content images reserve dimensions");
  for (const island of await page.locator('[data-island="publications"]').all()) {
    const props = JSON.parse(await island.getAttribute("data-island-props"));
    const list = page.locator(`#${props.rootId}`);
    const expected = publications.filter((entry) => entry.selected && entry.preview?.src)
      .slice(0, props.rootId === "design-publications" ? 1 : undefined);
    const previews = await list.locator("template.publication-preview-source").evaluateAll((templates) =>
      templates.map((template) => Array.from(template.content.querySelectorAll("img")).map((image) => image.getAttribute("src"))));
    assert.deepEqual(previews, expected.map((entry) => [`/${entry.preview.src.replace(/^\//, "")}`]), "static preview payload survives controller initialization");
    assert(await list.locator(".publication-bracket-links a[href]").count() > 0, "publication resources remain native links");
  }
  if (await page.locator(".project-title").count()) {
    assert(await page.locator(".project-resources a[href]").count() > 0, "project resources available without JavaScript");
  }
  for (const button of await page.locator(".project-citation-copy").all()) {
    assert.equal(await button.getAttribute("hidden") !== null, !javaScriptEnabled, "copy control tracks hydration readiness");
  }
  if (!javaScriptEnabled) {
    assert.equal(await page.locator(".news-entry[hidden]").count(), 0, "all news available without JavaScript");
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

async function checkMobileNews(page) {
  const control = page.locator("[data-news-scroll-control]");
  if (!await control.count()) return;
  await page.waitForFunction(() => document.querySelector("[data-news-scroll-control]").hasAttribute("aria-expanded"));
  if (!await control.isVisible()) return; // Short datasets need no disclosure.
  const hidden = await page.locator(".news-entry[hidden]").count();
  assert(hidden > 0, "mobile news initially collapsed");
  await control.click();
  await page.waitForFunction(() => document.querySelector("[data-news-scroll-control]").getAttribute("aria-expanded") === "true");
  assert.equal(await page.locator(".news-entry[hidden]").count(), 0, "expand reveals all news");
  await control.click();
  await page.waitForFunction(() => document.querySelector("[data-news-scroll-control]").getAttribute("aria-expanded") === "false");
  assert.equal(await page.locator(".news-entry[hidden]").count(), hidden, "collapse restores visible subset");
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
          const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: "load" });
          assert(response?.ok(), `${route}: HTTP ${response?.status()}`);
          await settle(page, javaScriptEnabled);
          if (javaScriptEnabled) {
            await checkCitation(page);
            if (options.isMobile) await checkMobileNews(page);
          }
          await settle(page, javaScriptEnabled);
          await checkStructure(page, javaScriptEnabled);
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
