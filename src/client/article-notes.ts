const scrollRegions = document.querySelectorAll<HTMLElement>(".article-body :is(pre, .article-table)");
function syncTabStops() {
  for (const region of scrollRegions) {
    if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
    else region.removeAttribute("tabindex");
  }
}
const resize = new ResizeObserver(syncTabStops);
scrollRegions.forEach((region) => resize.observe(region));
void document.fonts.ready.then(syncTabStops);

// Keep the original list and its tab order. Only its visual position changes.
function setupMargins(body: HTMLElement, section: HTMLElement) {
  const entries = section.querySelectorAll<HTMLElement>(":scope > ol > .article-note");
  const byMarker = new Map<Element, HTMLElement>();
  for (const entry of entries) {
    const back = entry.querySelector<HTMLAnchorElement>("[data-backlink]");
    const marker = back && document.getElementById(back.hash.slice(1));
    if (marker) byMarker.set(marker, entry);
  }
  const wideFigure = '.article-figure:is([data-width="wide"], [data-width="page"])';
  const items = Array.from(body.querySelectorAll<HTMLElement>(
    `[data-footnote-ref], [data-cite], :scope > ${wideFigure}`,
  )).filter((el) => byMarker.has(el) || el.matches(wideFigure));
  const figures = items.filter((el) => el.matches(wideFigure));

  function layout() {
    const wide = getComputedStyle(body).getPropertyValue("--article-margins").trim() === "1";
    body.toggleAttribute("data-margin-notes", wide);
    if (!wide) return;

    // Measure the unexpanded prose once. Ordinary paragraphs never have to
    // clear a tall note; only wide figures and the footer need extra space.
    for (const figure of figures) figure.style.removeProperty("--note-clearance");
    body.style.removeProperty("--note-clearance");
    const bounds = body.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(body).rowGap);
    let cursor = 0;
    let shift = 0;
    let start: number | undefined;
    const offsets = new Map<HTMLElement, number>();
    const clearances = new Map<HTMLElement, number>();
    for (const item of items) {
      const entry = byMarker.get(item);
      const top = item.getBoundingClientRect().top - bounds.top + shift;
      if (!entry) {
        const extra = Math.max(0, cursor - top);
        clearances.set(item, extra);
        shift += extra;
        continue;
      }
      // A source cited inside a note follows the other entries in the rail.
      const figure = item.closest(wideFigure);
      const anchor = figure ? figure.getBoundingClientRect().bottom - bounds.top + shift + gap : top;
      const y = section.contains(item) ? cursor : Math.max(cursor, anchor);
      start ??= y;
      offsets.set(entry, y - start);
      cursor = y + entry.getBoundingClientRect().height + gap;
    }
    section.style.setProperty("--notes-start", `${start ?? 0}px`);
    for (const [entry, y] of offsets) entry.style.setProperty("--note-offset", `${y}px`);
    for (const [figure, extra] of clearances) figure.style.setProperty("--note-clearance", `${extra}px`);
    body.style.setProperty("--note-clearance", `${Math.max(0, cursor - gap - bounds.height - shift)}px`);
  }

  layout();
  const observer = new ResizeObserver(() => requestAnimationFrame(layout));
  observer.observe(body);
  for (const el of [...body.children, ...entries]) {
    if (el !== section) observer.observe(el);
  }
  void document.fonts.ready.then(layout);
}

// The superscript's line can include links, emphasis and math. Measure its
// rendered fragments without wrapping or splitting the author's text.
function destinationBox(target: HTMLElement) {
  const box = target.getBoundingClientRect();
  if (target.matches(".article-note")) return box;
  const paragraph = target.closest("p, li, td, th, h2, h3");
  if (!paragraph) return box;
  const range = document.createRange();
  range.selectNodeContents(paragraph);
  const y = box.top + box.height / 2;
  const line = [box, ...Array.from(range.getClientRects()).filter((r) => r.top <= y && r.bottom >= y)];
  const left = Math.min(...line.map((r) => r.left));
  const top = Math.min(...line.map((r) => r.top));
  return new DOMRect(left, top, Math.max(...line.map((r) => r.right)) - left, Math.max(...line.map((r) => r.bottom)) - top);
}

function setupJumps(body: HTMLElement) {
  let timer: number | undefined;
  function highlight() {
    clearTimeout(timer);
    body.removeAttribute("data-note-highlight");
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !body.contains(target) || !target.matches(".article-note, [data-footnote-ref], [data-cite]")) return;
    const box = destinationBox(target);
    const origin = body.getBoundingClientRect();
    body.style.setProperty("--note-x", `${box.left - origin.left}px`);
    body.style.setProperty("--note-y", `${box.top - origin.top}px`);
    body.style.setProperty("--note-width", `${box.width}px`);
    body.style.setProperty("--note-height", `${box.height}px`);
    body.setAttribute("data-note-highlight", "");
    timer = window.setTimeout(() => body.removeAttribute("data-note-highlight"), 900);
  }

  for (const link of body.querySelectorAll<HTMLAnchorElement>("[data-footnote-ref], [data-cite], [data-backlink]")) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      if (!link.hasAttribute("data-backlink")) {
        target.querySelector("[data-backlink]")?.setAttribute("href", `#${link.id}`);
      }
      // Keep native fragment navigation, focus and history. If the destination
      // is already near the reading position, preserve the current scroll.
      const { top } = target.getBoundingClientRect();
      const landing = parseFloat(getComputedStyle(target).scrollMarginTop);
      if (Math.abs(top - landing) <= innerHeight * 0.12) {
        target.style.scrollMarginTop = `${top}px`;
        requestAnimationFrame(() => target.style.removeProperty("scroll-margin-top"));
      }
      if (location.hash === link.hash) requestAnimationFrame(highlight);
    });
  }
  window.addEventListener("hashchange", highlight);
  window.addEventListener("resize", () => {
    body.removeAttribute("data-note-highlight");
    // Even a transparent box at the old coordinates can enlarge the scroll area.
    for (const key of ["x", "y", "width", "height"]) body.style.removeProperty(`--note-${key}`);
  });
  if (location.hash) void document.fonts.ready.then(highlight);
}

const body = document.querySelector<HTMLElement>(".article-body");
const notes = body?.querySelector<HTMLElement>(":scope > .article-notes");
if (body && notes) {
  if (body.closest(".article-page")) setupMargins(body, notes);
  setupJumps(body);
}
