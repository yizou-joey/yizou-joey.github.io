import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import services from "../contents/services.js";
import { renderListHtml, renderServicesItemHtml } from "../js/renderers.js";
import { initializeServiceTooltip } from "@site/components/service/behavior";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServiceList } from "@site/components/service/react";
import { InlineMarkdown } from "../packages/site-components/src/shared/inline-react.tsx";
import { renderInlineMarkdown } from "../packages/site-components/src/shared/inline-markdown.js";
import { renderServiceListHtml } from "../packages/site-components/src/service/render.js";

assert.doesNotThrow(() => initializeServiceTooltip(), "Importing and initializing without a DOM is safe.");
const styles = await readFile(new URL("../css/styles.css", import.meta.url), "utf8");
const serviceStyles = styles.slice(styles.indexOf(".service-event a[aria-describedby]::after"), styles.indexOf("/* Service links retain their own annotation"));
assert.match(serviceStyles, /height:\s*var\(--link-underline-rest-width\)/);
assert.equal((serviceStyles.match(/height:\s*var\(--link-underline-rest-width\)/g) || []).length, 2, "Both line segments use the shared width token.");
assert.doesNotMatch(serviceStyles, /scale(?:Y)?\([^)]*1\.5/);
assert.match(serviceStyles, /scale\(0,\s*1\)/);
assert.match(serviceStyles, /scale\(1,\s*1\)/);
const eventTarget = () => {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      listeners.set(type, [...(listeners.get(type) || []), callback]);
    },
    removeEventListener(type, callback) {
      listeners.set(type, (listeners.get(type) || []).filter((listener) => listener !== callback));
    },
    listenerCount: () => [...listeners.values()].reduce((count, callbacks) => count + callbacks.length, 0),
    dispatch(type, event = {}) {
      for (const callback of listeners.get(type) || []) callback(event);
    },
  };
};

const createPage = () => {
  const entries = [0, 1].map(() => {
    const classes = new Set();
    const link = { ...eventTarget(), matches: () => true };
    const tooltip = {
      ...eventTarget(),
      classList: {
        add: (value) => classes.add(value),
        remove: (...values) => values.forEach((value) => classes.delete(value)),
        contains: (value) => classes.has(value),
        toggle(value, enabled) {
          if (enabled) classes.add(value);
          else classes.delete(value);
        },
      },
    };
    return { link, tooltip, open: () => classes.has("is-open") };
  });
  const fine = { ...eventTarget(), matches: true };
  const wide = { ...eventTarget(), matches: true };
  const reduced = { ...eventTarget(), matches: false };
  const document = {
    ...eventTarget(),
    querySelectorAll: () => entries.map((entry) => ({
      querySelector: (selector) => selector.startsWith("a") ? entry.link : entry.tooltip,
    })),
  };
  const window = eventTarget();
  const timers = new Map();
  const frames = new Map();
  let time = 0;
  let nextId = 0;
  const context = {
    document, window,
    matchMedia: (query) => query.includes("reduced") ? reduced : query.includes("min-width") ? wide : fine,
    setTimeout(callback, delay) {
      timers.set(++nextId, { callback, at: time + delay });
      return nextId;
    },
    clearTimeout: (id) => timers.delete(id),
    requestAnimationFrame(callback) {
      frames.set(++nextId, callback);
      return nextId;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
  };
  const frame = () => {
    for (const [id, callback] of [...frames]) {
      if (frames.delete(id)) callback();
    }
  };
  const advance = (milliseconds) => {
    time += milliseconds;
    for (const [id, timer] of [...timers]) {
      if (timer.at <= time && timers.delete(id)) timer.callback();
    }
  };
  let x = 0;
  const move = (entry, dx = 1, pointerType = "mouse") => {
    const event = { pointerType, clientX: x += dx, clientY: 42 };
    document.dispatch("pointermove", event); // Document capture precedes the link.
    entry.link.dispatch("pointermove", event);
  };
  const cleanup = initializeServiceTooltip(context);
  return { entries, document, window, context, fine, wide, reduced, frame, advance, move, cleanup, timers, frames };
};
const mouse = { pointerType: "mouse" };

const html = renderListHtml(services, renderServicesItemHtml);
assert.equal((html.match(/role="tooltip"/g) || []).length, 2);
assert.ok(html.includes('aria-describedby="service-event-description-0"'));
assert.ok(html.includes('id="service-event-description-1"'));
assert.ok(html.includes("17th ACM Multimedia Systems Conference"));
assert.ok(!renderServicesItemHtml({ event: "No link", eventFullName: "Test" }).includes('role="tooltip"'));
assert.ok(!renderServicesItemHtml({ event: "[Test](https://example.com)" }).includes('role="tooltip"'));
assert.ok(renderServicesItemHtml({ event: "[Test](https://example.com)", eventFullName: "<Full> & Name" }).includes("&lt;Full&gt; &amp; Name"));
const listHtml = renderToStaticMarkup(createElement(ServiceList, { items: services, id: "services-list", instanceId: "service-event" }));
assert.match(listHtml, /<div id="services-list" class="service-list">/);
// React may hoist eager image preloads; compare the semantic rows, not hint placement.
const rows = (value) => value.replace(/<link\b[^>]*rel="preload"[^>]*\/?>/g, "");
assert.equal(rows(listHtml), `<div id="services-list" class="service-list">${rows(html)}</div>`,
  "The lifecycle list and legacy adapter render the same accessible service rows.");

// Compare the supported mini grammar with the existing renderer, including
// emphasis both inside link labels and around links, rather than flattening it.
const normalizeMarkup = (value) => value.replaceAll("<br />", "<br/>").replaceAll("&#x27;", "'");
for (const value of [
  "Plain <tag> & \"quoted\" 'text'",
  "**Strong** and *emphasis* and ***both***",
  "[**Strong** and *emphasis*](https://example.com/?a=1&b=2)",
  "**Before [link](https://example.com) after**",
  "*Before [link](/local.html) after*",
  "[Prof. Someone](/person) and [mail](mailto:test@example.com)",
  "First\nSecond\\nThird",
  "[Blocked](javascript:alert) and **still strong**",
  "Unclosed [link and **unfinished and *",
  "\u0000 literal marker [link](/local)",
  "\ue000\ue001 literal markers **[link](/local)**",
]) {
  assert.equal(
    normalizeMarkup(renderToStaticMarkup(createElement(InlineMarkdown, { value }))),
    normalizeMarkup(renderInlineMarkdown(value)),
    `React preserves mini Markdown semantics: ${JSON.stringify(value)}`,
  );
}
const literalUrl = renderToStaticMarkup(createElement(InlineMarkdown, {
  value: "[**Label**](https://example.com/**literal**?x=*value*)",
}));
assert.match(literalUrl, /href="https:\/\/example.com\/\*\*literal\*\*\?x=\*value\*"/,
  "Emphasis parsing never modifies the URL attribute.");
assert.match(literalUrl, /<strong>Label<\/strong><\/a>/);
const special = {
  event: '**[<First> & "name"](https://example.com/?a="quoted"&b=2)** and [Second](/second)',
  eventFullName: "<script>alert</script> & \"Full\"",
  eventEdition: "  17th\n ",
  location: "*Somewhere* & <elsewhere>",
};
const specialHtml = renderServicesItemHtml(special);
assert.match(specialHtml, /<strong><a aria-describedby="service-event-description-0"/);
assert.match(specialHtml, /href="https:\/\/example.com\/\?a=&quot;quoted&quot;&amp;b=2"/);
assert.match(specialHtml, /&lt;First&gt; &amp; &quot;name&quot;<\/a><\/strong>/);
assert.match(specialHtml, /17th &lt;script&gt;alert&lt;\/script&gt; &amp; &quot;Full&quot;/);
assert.match(specialHtml, /<em>Somewhere<\/em> &amp; &lt;elsewhere&gt;/);
assert.equal((specialHtml.match(/aria-describedby=/g) || []).length, 1, "Only the first link owns the tooltip.");
assert.doesNotMatch(specialHtml, /<script>|aria-expanded/);
assert.doesNotMatch(renderServicesItemHtml({ event: "[Blocked](javascript:alert)", eventFullName: "Full" }), /<a |role="tooltip"/);
assert.match(renderServicesItemHtml({ detail: "**Detail** [local](/local)" }), /<strong>Detail<\/strong> <a href="\/local"/);

const instanceHtml = ["service-event", "service-other"].map((instanceId) =>
  renderToStaticMarkup(createElement(ServiceList, { items: [special], instanceId })));
for (const [index, instanceId] of ["service-event", "service-other"].entries()) {
  const ownId = `${instanceId}-description-0`;
  assert.ok(instanceHtml[index].includes(`aria-describedby="${ownId}"`));
  assert.ok(instanceHtml[index].includes(`id="${ownId}" role="tooltip"`));
  assert.equal(instanceHtml[index], `<div class="service-list">${renderServiceListHtml([special], instanceId)}</div>`);
}
const descriptionIds = [...instanceHtml.join("").matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(descriptionIds).size, 2, "Two lists have distinct stable description IDs.");

let page = createPage();
let [first, second] = page.entries;
first.link.dispatch("pointerenter", mouse);
assert.ok(!first.open(), "Revealing a link under the pointer cannot show its description.");
page.move(first);
assert.ok(first.open(), "The first movement over a link opens its description immediately.");
first.link.dispatch("pointerleave");
page.advance(100);
first.tooltip.dispatch("pointerenter");
page.advance(100);
assert.ok(first.open());
first.tooltip.dispatch("pointerleave");
page.advance(150);
assert.ok(!first.open());
page.move(second, 0);
assert.ok(!second.open(), "A different link under the same coordinates does not imply movement.");
page.move(second);
assert.ok(second.open());
second.link.dispatch("pointerleave");
page.advance(150);

first.link.dispatch("focus");
page.window.dispatch("scroll"); // The browser scrolls a newly focused link into view.
page.frame();
assert.ok(first.open());
assert.ok(first.tooltip.classList.contains("is-instant"));
page.document.dispatch("keydown", { key: "Escape" });
page.move(first);
page.advance(200);
assert.ok(!first.open());
first.link.dispatch("blur");
first.link.dispatch("pointerleave");
first.link.dispatch("focus");
page.frame();
assert.ok(first.open());
page.window.dispatch("scroll");
assert.ok(!first.open());
first.link.dispatch("blur");
first.link.dispatch("focus");
page.frame();
assert.ok(first.open());
second.link.dispatch("focus");
page.frame();
assert.ok(second.open() && !first.open());

page = createPage();
[first, second] = page.entries;
page.move(first);
first.link.dispatch("pointerleave");
page.move(second);
page.advance(200);
assert.ok(!first.open() && second.open());
page.window.dispatch("resize");
assert.ok(!second.open());
page.move(second, 0);
assert.ok(!second.open(), "A stationary pointer after resize cannot restore the annotation.");
page.move(second);
assert.ok(second.open(), "The first move within the same link works after resize.");
page.window.dispatch("scroll");
assert.ok(!second.open());
page.move(second);
assert.ok(second.open(), "Scrolling does not require leaving and re-entering the link.");
page.document.dispatch("keydown", { key: "Escape" });
page.move(second);
assert.ok(!second.open(), "Escape still dismisses until the pointer leaves.");

for (const width of [390, 768, 900, 1023, 1024, 1280]) {
  const boundaryPage = createPage();
  boundaryPage.context.innerWidth = width;
  boundaryPage.wide.matches = width >= 1024;
  const target = boundaryPage.entries[0];
  boundaryPage.move(target);
  assert.equal(target.open(), width >= 1024);
  target.link.dispatch("pointerleave");
  boundaryPage.advance(150);
  target.link.dispatch("focus");
  boundaryPage.frame();
  assert.equal(target.open(), width >= 1024);
}

// A larger browser default can cross the em breakpoint without changing px width.
page = createPage();
[first] = page.entries;
first.link.dispatch("focus");
page.frame();
assert.ok(first.open());
page.wide.matches = false;
page.wide.dispatch("change");
assert.ok(!first.open(), "A text-size breakpoint change dismisses the old placement.");
first.link.dispatch("blur");
first.link.dispatch("focus");
page.frame();
assert.ok(!first.open(), "Keyboard placement follows the same media query as CSS.");

for (const touchOnly of [false, true]) {
  page = createPage();
  [first] = page.entries;
  if (touchOnly) page.fine.matches = false;
  else page.wide.matches = false;
  first.link.dispatch("focus");
  page.frame();
  page.move(first, 1, "touch");
  page.advance(200);
  assert.ok(!first.open());
}

page = createPage();
[first] = page.entries;
page.reduced.matches = true;
page.move(first);
page.advance(200);
assert.ok(first.open()); // CSS controls reduced-motion transitions; content stays available.
page.fine.matches = false;
page.fine.dispatch("change");
assert.ok(!first.open());
first.link.dispatch("blur");
first.link.dispatch("pointerleave");
page.fine.matches = true;
first.link.dispatch("focus");
page.document.dispatch("keydown", { key: "Escape" });
page.frame();
assert.ok(!first.open());

// A mouse-focused link must not keep the tooltip open after the pointer leaves.
page = createPage();
[first] = page.entries;
first.link.matches = () => false;
page.move(first);
first.link.dispatch("pointerdown", mouse);
first.link.dispatch("focus");
first.link.dispatch("pointerleave");
page.advance(150);
assert.ok(!first.open(), "Mouse focus does not pin the extended underline.");

// Chrome hands the pointer stream to native dragging before the eventual drop.
page = createPage();
[first] = page.entries;
first.link.matches = () => false;
page.move(first);
first.link.dispatch("pointerdown", mouse);
first.link.dispatch("focus");
first.link.dispatch("dragstart");
first.link.dispatch("pointercancel");
first.link.dispatch("pointerleave");
page.advance(200);
assert.ok(first.open(), "Keep the connector expanded throughout native dragging.");
first.link.dispatch("dragend");
page.advance(200);
assert.ok(!first.open(), "Release retracts the connector despite retained mouse focus.");
page.move(first);
assert.ok(first.open(), "Fresh hover works after dragging.");

// Lifecycle teardown removes every owner and pending callback, allowing remount.
for (const pending of ["hide", "focus"]) {
  page = createPage();
  [first] = page.entries;
  page.move(first);
  if (pending === "hide") first.link.dispatch("pointerleave");
  else first.link.dispatch("focus");
  assert.ok(page.timers.size + page.frames.size > 0);
  page.cleanup();
  assert.equal(page.timers.size, 0);
  assert.equal(page.frames.size, 0);
  assert.ok(!first.open());
  for (const target of [page.document, page.window, page.fine, page.wide,
    ...page.entries.flatMap(({ link, tooltip }) => [link, tooltip])]) {
    assert.equal(target.listenerCount(), 0, "Unmount removes listeners from all targets.");
  }
  page.move(first);
  page.advance(500);
  page.frame();
  assert.ok(!first.open(), "Detached controllers cannot reopen tooltips.");
  const cleanup = initializeServiceTooltip(page.context);
  page.move(first);
  assert.ok(first.open(), "A fresh lifecycle owner works after cleanup.");
  cleanup();
}
page = createPage();
page.cleanup();
const [scoped, outside] = page.entries;
const cleanupScoped = initializeServiceTooltip({
  ...page.context,
  root: { querySelectorAll: () => [{ querySelector: (selector) => selector.startsWith("a") ? scoped.link : scoped.tooltip }] },
});
page.move(outside);
assert.ok(!outside.open(), "An island controller does not attach outside its root.");
page.move(scoped);
assert.ok(scoped.open());
cleanupScoped();

// Two controllers share document/window but never own each other's elements,
// timers, or teardown. Global Escape still dismisses both.
page = createPage();
page.cleanup();
const controllers = page.entries.map((entry) => initializeServiceTooltip({
  ...page.context,
  root: { querySelectorAll: () => [{ querySelector: (selector) => selector.startsWith("a") ? entry.link : entry.tooltip }] },
}));
[first, second] = page.entries;
page.move(first);
assert.ok(first.open() && !second.open());
second.link.dispatch("focus");
page.frame();
assert.ok(first.open() && second.open(), "Each root has its own active tooltip.");
first.link.dispatch("pointerleave");
controllers[0]();
assert.ok(!first.open() && second.open(), "Unmounting one list leaves the other active.");
assert.equal(first.link.listenerCount(), 0);
assert.ok(second.link.listenerCount() > 0);
page.advance(200);
assert.ok(second.open(), "Unmount cancels only its own delayed dismissal.");
page.document.dispatch("keydown", { key: "Escape" });
assert.ok(!second.open());
controllers[1]();
assert.equal(page.document.listenerCount(), 0);
assert.equal(page.window.listenerCount(), 0);

console.log("Service tooltip checks passed: JSX/Markdown/escaping, instance IDs, timing, focus, dismissal, dragging, touch, reduced motion, root isolation and lifecycle cleanup.");
