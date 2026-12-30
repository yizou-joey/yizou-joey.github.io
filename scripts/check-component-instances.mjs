import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { chromium } from "playwright";
import { Citation } from "../packages/site-components/src/citation/components.tsx";
import { ServiceList } from "../packages/site-components/src/service/components.tsx";
import { NewsSection } from "../src/components/content.tsx";
import { Island } from "../src/components/island.tsx";

// Run against an existing Vite dev server: node --import tsx scripts/check-component-instances.mjs
const origin = new URL(process.env.BASE_URL || "http://100.97.164.37:5192").origin;
const fixtureUrl = `${origin}/__component-instances`;
const citations = ["first", "second"].map((name) => ({
  instanceId: `citation-${name}`, bibtex: `@article{${name},\n  title={${name} & distinct}\n}`,
}));
const services = ["first", "second"].map((name) => ({
  instanceId: `service-${name}`,
  items: [{ date: "2026", role: "Reviewer", event: `[${name} event](https://example.test/${name})`,
    eventFullName: `${name} full conference name`, eventEdition: "2026" }],
}));
const news = ["first", "second"].map((name) => ({
  instanceId: `news-${name}`,
  items: Array.from({ length: 5 }, (_, index) => ({
    date: `2026-11-0${5 - index}`, text: `${name} panel news item ${index + 1}.`,
    note: index === 3 ? `${name} personal note` : undefined,
    photos: index === 4 ? [{
      src: `files/generated/about-profile-400.jpg?original=${name}`,
      thumbnail: `files/generated/about-profile-400.jpg?thumb=${name}`,
      alt: `${name} photo`,
    }] : undefined,
  })),
}));
const island = (name, props, child, attributes = {}) =>
  h(Island, { name, props, key: props.instanceId, ...attributes }, child);
const fixture = "<!DOCTYPE html>" + renderToString(h("html", { lang: "en" },
  h("head", null, h("meta", { charSet: "utf-8" }),
    h("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }),
    h("title", null, "Component instance checks"),
    h("link", { rel: "stylesheet", href: "/src/styles.css" }),
    h("link", { rel: "icon", href: "data:," })),
  h("body", null, h("main", null,
    h("h1", { className: "type-heading-sm" }, "Component instance checks"),
    island("entryPreviews", {}, null, { hidden: true, as: "span" }),
    ...citations.map((props) => island("citation", props, h(Citation, props))),
    ...services.map((props) => island("services", props, h(ServiceList, props))),
    ...news.map((props) => h(NewsSection, { ...props, key: props.instanceId }))),
    h("script", { type: "module", src: "/src/client/islands.tsx" }))));

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 }, reducedMotion: "reduce",
  });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.href === fixtureUrl) return route.fulfill({ contentType: "text/html", body: fixture });
    if (url.origin !== origin) return route.fulfill({ status: 200, body: "" });
    // Keep the synthetic fixture and its assets in the same network context.
    // Chromium blocks direct LAN subrequests from a fulfilled HTTP document.
    return route.fulfill({ response: await route.fetch() });
  });
  await context.addInitScript(() => {
    window.__copy = { calls: [], success: true };
    // Observe the real fallback textarea selection; never write the OS clipboard.
    document.execCommand = (command) => {
      const field = document.activeElement;
      window.__copy.calls.push({
        command,
        text: field instanceof HTMLTextAreaElement
          ? field.value.slice(field.selectionStart, field.selectionEnd) : null,
      });
      return window.__copy.success;
    };
    // Retaining these references detects recoverable hydration replacing SSR nodes.
    document.addEventListener("DOMContentLoaded", () => {
      window.__ssrNodes = [...document.querySelectorAll(
        ".project-citation, .service-list",
      )];
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("response", (response) => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.goto(fixtureUrl);
  assert.equal(await page.evaluate(() => window.isSecureContext), false,
    "Use an insecure HTTP dev origin to exercise the selection fallback.");
  for (const button of await page.locator(".project-citation-copy").all()) {
    await button.waitFor({ state: "visible" });
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.evaluate(() => window.__ssrNodes?.length), 4);
  assert(await page.evaluate(() => window.__ssrNodes.every((node) => node.isConnected)),
    "Hydration retains server-rendered component nodes.");

  async function checkReferences() {
    assert.deepEqual(await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((element) => element.id);
      const problems = ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `duplicate ${id}`);
      for (const element of document.querySelectorAll("[aria-labelledby], [aria-describedby], [aria-controls]")) {
        for (const attribute of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
          for (const id of (element.getAttribute(attribute) || "").split(/\s+/).filter(Boolean)) {
            if (!document.getElementById(id)) problems.push(`missing ${id}`);
          }
        }
      }
      return problems;
    }), [], "IDs are unique and all ARIA references resolve.");
  }
  await checkReferences();

  const citation = (index) => page.locator(`[aria-labelledby="${citations[index].instanceId}-title"]`);
  const status = (index) => citation(index).locator('[role="status"]');
  const waitStatus = (index, message) => page.waitForFunction(({ id, message }) =>
    document.querySelector(`[aria-labelledby="${id}-title"] [role="status"]`).textContent.trim() === message,
  { id: citations[index].instanceId, message });
  await citation(0).getByRole("button").click();
  await waitStatus(0, "BibTeX copied.");
  assert.equal(await status(1).textContent(), "", "First copy does not announce in the second instance.");
  // Stagger real timers so clearing the first must leave the second's feedback intact.
  await page.waitForTimeout(1100);
  await page.evaluate(() => { window.__copy.success = false; });
  await citation(1).getByRole("button").click();
  await waitStatus(1, "Copy failed.");
  assert.equal((await status(0).textContent()).trim(), "BibTeX copied.");
  await waitStatus(0, "");
  assert.equal((await status(1).textContent()).trim(), "Copy failed.", "Feedback timers are independent.");
  await page.evaluate(() => { window.__copy.success = true; });
  await citation(1).getByRole("button").click();
  await waitStatus(1, "BibTeX copied.");
  assert.equal(await status(0).textContent(), "");
  assert.deepEqual(await page.evaluate(() => window.__copy.calls), [0, 1, 1].map((index) => ({
    command: "copy", text: citations[index].bibtex,
  })), "Each fallback copies only its instance's exact authored text.");
  assert.equal(await page.locator(".project-citation-temporary").count(), 0);

  // Desktop/fine-pointer keyboard focus exercises each real tooltip controller.
  await page.keyboard.press("Tab");
  for (const props of services) {
    const id = `${props.instanceId}-description-0`;
    const link = page.locator(`a[aria-describedby="${id}"]`);
    const tooltip = page.locator(`[id="${id}"]`);
    assert.equal(await tooltip.count(), 1, "Hydration does not duplicate tooltip markup.");
    assert.equal(await tooltip.textContent(), `2026 ${props.items[0].eventFullName}`);
    assert(await link.evaluate((node) => node.closest(".service-list").contains(
      document.getElementById(node.getAttribute("aria-describedby")),
    )), "A service link describes itself using only its own list.");
    await link.focus();
    await page.waitForFunction((id) => document.getElementById(id).classList.contains("is-open"), id);
    assert.equal(await page.locator(".service-event-tooltip.is-open").count(), 1,
      "Focusing one list opens only its own single tooltip.");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".service-event-tooltip.is-open").count(), 0);
  }

  const panel = (index) => page.locator(`#recent-${news[index].instanceId}`);
  const requested = (query) => page.evaluate((query) =>
    performance.getEntriesByType("resource").some((entry) => entry.name.includes(query)), query);
  assert(!await requested("?thumb="), "Closed history does not fetch thumbnails");
  const visibleItems = (index) => panel(index).locator(".news-entry:visible").count();
  const control = (index) => panel(index).locator("summary");
  assert.equal(await visibleItems(0), 3);
  await control(0).focus();
  await page.keyboard.press("Enter");
  assert.equal(await visibleItems(0), 5);
  assert.equal(await visibleItems(1), 3);
  const older = panel(0).locator(".news-entry").nth(3);
  await page.keyboard.press("Tab");
  assert.equal(await older.locator(".entry-preview--note").count(), 1, "A note has its own trigger");
  await page.keyboard.press("Enter");
  const viewer = page.locator("dialog.entry-viewer[open]");
  await viewer.waitFor();
  assert.match(await viewer.innerText(), /first personal note/);
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "detached" });
  const photo = panel(0).locator(".news-entry").last();
  await photo.locator(".entry-trigger").focus();
  await photo.locator(".entry-preview.is-visible img").waitFor();
  await page.waitForFunction(() => performance.getEntriesByType("resource").some(e => e.name.includes("?original=first")));
  assert(await requested("?thumb=first") && !await requested("?original=second"),
    "Only the revealed photo warms its original before activation");
  await page.keyboard.press("Enter");
  await viewer.waitFor();
  await page.waitForFunction(() => document.querySelector("dialog[open] img")?.currentSrc.includes("?original=first"));
  assert(!await requested("?thumb=second"), "The other history stays cold");
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "detached" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await visibleItems(0), 5, "Resize preserves expanded history");
  await control(1).click();
  await control(0).click();
  assert.equal(await visibleItems(0), 3);
  assert.equal(await visibleItems(1), 5);
  const copy = panel(0).locator(".editorial-news-content").first();
  assert(await copy.evaluate((node) =>
    Math.abs(node.getBoundingClientRect().right - node.parentElement.getBoundingClientRect().right) < 1),
    "A row without a sticker uses the full content width");
  await checkReferences();
  assert.deepEqual(errors, [], "No browser, hydration, initialization or local resource errors.");
  console.log(`Component instance checks passed at ${fixtureUrl}: four content islands, one preview controller and two static news sections; unique ARIA IDs; citation mock fallback text/feedback/timer isolation; scoped service keyboard tooltips; independent mobile news expansion. OS clipboard not tested.`);
} finally {
  await browser.close();
}
