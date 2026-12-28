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

// Move each original footnote once, next to the block with its first mention.
// Retaining the same node keeps its fragment, rich content and return link intact.
function setupMarginNotes(body: HTMLElement, section: HTMLElement, list: HTMLOListElement) {
  const entries = Array.from(list.children);
  const groups = new Map<Element, { entry: HTMLElement; ref: HTMLAnchorElement }[]>();
  for (const entry of entries) {
    if (!(entry instanceof HTMLElement)) continue;
    const back = entry.querySelector<HTMLAnchorElement>("[data-backlink]");
    const ref = back && document.getElementById(back.hash.slice(1));
    if (!(ref instanceof HTMLAnchorElement) || !ref.hasAttribute("data-footnote-ref") || ref.hash !== `#${entry.id}`) continue;
    const block = ref.closest(".article-body > *");
    if (!block || block.parentElement !== body || block === section) continue;
    const notes = groups.get(block) ?? [];
    notes.push({ entry, ref });
    groups.set(block, notes);
  }
  if (!groups.size) return;
  const margins = Array.from(groups, ([block, notes]) => {
    const aside = document.createElement("aside");
    aside.className = "article-aside";
    const margin = document.createElement("ol");
    margin.className = "article-margin-notes";
    margin.setAttribute("role", "list");
    margin.setAttribute("aria-label", "Footnotes");
    aside.append(margin);
    return { block, aside, margin, notes };
  });
  // Measure relative to each grid row so preceding rows can grow independently.
  // A second note on the same line starts below the preceding note.
  function alignNotes() {
    const offsets = new Map<HTMLElement, number>();
    for (const { margin, notes } of margins) {
      let cursor = margin.getBoundingClientRect().top;
      const spacing = parseFloat(getComputedStyle(margin).rowGap);
      for (const { entry, ref } of notes) {
        const gap = Math.max(0, ref.getBoundingClientRect().top - cursor);
        offsets.set(entry, gap);
        cursor += gap + entry.getBoundingClientRect().height + spacing;
      }
    }
    for (const [entry, gap] of offsets) {
      entry.style.setProperty("--note-offset", `${gap}px`);
    }
  }
  let inMargin = false;
  function update() {
    const wide = getComputedStyle(body).getPropertyValue("--article-margins").trim() === "1";
    if (wide === inMargin) {
      if (wide) alignNotes();
      return;
    }
    inMargin = wide;
    const focused = document.activeElement;
    if (wide) {
      for (const { block, aside, margin, notes } of margins) {
        block.after(aside);
        margin.append(...notes.map(({ entry }) => entry));
      }
      section.hidden = list.childElementCount === 0;
      alignNotes();
    } else {
      section.hidden = false;
      list.append(...entries);
      for (const entry of list.children) {
        if (entry instanceof HTMLElement) entry.style.removeProperty("--note-offset");
      }
      for (const { aside } of margins) aside.remove();
    }
    if (focused instanceof HTMLElement && entries.some((entry) => entry.contains(focused))) {
      focused.focus({ preventScroll: true });
    }
  }
  update();
  // Moving notes changes the body's height. Finish the resize delivery before
  // writing the new layout so that it cannot trigger a resize feedback loop.
  const observer = new ResizeObserver(() => requestAnimationFrame(update));
  observer.observe(body);
  for (const { block } of margins) observer.observe(block);
  void document.fonts.ready.then(update);
}

const body = document.querySelector<HTMLElement>(".article-page .article-body");
const footnotes = body?.querySelector<HTMLElement>(":scope > .footnotes");
const list = footnotes?.querySelector(":scope > ol");
if (body && footnotes && list instanceof HTMLOListElement) setupMarginNotes(body, footnotes, list);

// Keep the original anchor and its destination available for touch and no-JS reading.
const preview = document.createElement("div");
preview.className = "article-note-preview type-body-sm";
preview.hidden = true;
preview.setAttribute("aria-hidden", "true");
document.body.append(preview);
let active: HTMLAnchorElement | undefined;
let timer: number | undefined;

function closePreview() {
  window.clearTimeout(timer);
  active = undefined;
  preview.hidden = true;
}

function scheduleClose() {
  window.clearTimeout(timer);
  timer = window.setTimeout(closePreview, 150);
}

function showPreview(link: HTMLAnchorElement) {
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  closePreview();
  const copy = target.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("[data-backlink], annotation").forEach((el) => el.remove());
  preview.textContent = copy.textContent?.trim() ?? "";
  preview.hidden = false;
  const box = link.getBoundingClientRect();
  const left = Math.max(12, Math.min(box.left, document.documentElement.clientWidth - preview.offsetWidth - 12));
  const height = preview.offsetHeight;
  const top = box.bottom + height + 12 < innerHeight ? box.bottom + 6 : box.top - height - 6;
  if (top < 6) return closePreview();
  preview.style.left = `${left}px`;
  preview.style.top = `${top}px`;
  active = link;
}

for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-footnote-ref], a[data-cite]")) {
  // Standalone footnotes have one reading location: the margin or the end list.
  if (!body || link.hasAttribute("data-cite")) {
    link.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") showPreview(link);
    });
    link.addEventListener("pointerleave", () => {
      if (active === link && !link.matches(":focus-visible")) scheduleClose();
    });
    link.addEventListener("focus", () => {
      if (link.matches(":focus-visible")) showPreview(link);
    });
    link.addEventListener("blur", closePreview);
  }
  link.addEventListener("click", (event) => {
    closePreview();
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
    const back = document.getElementById(link.hash.slice(1))?.querySelector<HTMLAnchorElement>("[data-backlink]");
    back?.setAttribute("href", `#${link.id}`);
  });
}
preview.addEventListener("pointerenter", () => window.clearTimeout(timer));
preview.addEventListener("pointerleave", scheduleClose);
document.addEventListener("keydown", (event) => {
  if (active && event.key === "Escape") closePreview();
});
window.addEventListener("resize", closePreview);
window.addEventListener("scroll", () => {
  // Tabbing to an off-screen link can scroll the viewport after focus fires.
  if (active?.matches(":focus-visible")) {
    const box = active.getBoundingClientRect();
    if (box.bottom > 0 && box.top < innerHeight) return showPreview(active);
  }
  closePreview();
}, { passive: true });
