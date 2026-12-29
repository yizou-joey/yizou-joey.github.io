const scrollRegions = document.querySelectorAll<HTMLElement>(".article-body :is(pre, .article-table)");
if (scrollRegions.length) {
  function syncTabStops() {
    for (const region of scrollRegions) {
      if (region.scrollWidth > region.clientWidth) region.tabIndex = 0;
      else region.removeAttribute("tabindex");
    }
  }
  const resize = new ResizeObserver(syncTabStops);
  scrollRegions.forEach((region) => resize.observe(region));
  void document.fonts.ready.then(syncTabStops);
}

const markerSelector = "[data-footnote-ref], [data-cite]";
const jumpSelector = `${markerSelector}, [data-backlink]`;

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
    `${markerSelector}, :scope > ${wideFigure}`,
  )).filter((el) => byMarker.has(el) || el.matches(wideFigure));
  const clearance = (el: HTMLElement) => parseFloat(el.style.getPropertyValue("--note-clearance")) || 0;

  function layout() {
    const style = getComputedStyle(body);
    const wide = style.getPropertyValue("--article-margins").trim() === "1";
    body.toggleAttribute("data-margin-notes", wide);
    if (!wide) return;

    // Subtract existing clearance in the calculation. Removing it to measure
    // a shorter page can make scroll anchoring move a linked heading twice.
    const bounds = body.getBoundingClientRect();
    const contentHeight = bounds.height - clearance(body);
    const gap = parseFloat(style.rowGap);
    let cursor = 0;
    let shift = 0;
    let start: number | undefined;
    const offsets = new Map<HTMLElement, number>();
    const clearances = new Map<HTMLElement, number>();
    for (const item of items) {
      const entry = byMarker.get(item);
      const top = item.getBoundingClientRect().top - bounds.top + shift;
      if (!entry) {
        const previous = clearance(item);
        const extra = Math.max(0, cursor - (top - previous));
        clearances.set(item, extra);
        shift += extra - previous;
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
    body.style.setProperty("--note-clearance", `${Math.max(0, cursor - gap - contentHeight - shift)}px`);
  }

  layout();
  const observer = new ResizeObserver(() => requestAnimationFrame(layout));
  observer.observe(body);
  for (const el of [...body.children, ...entries]) {
    if (el !== section) observer.observe(el);
  }
  void document.fonts.ready.then(layout);
}

function landingPosition(destination: HTMLElement) {
  // An inline span's bounds cover all of its lines, even after reflow.
  const box = destination.getBoundingClientRect();
  const height = visualViewport?.height ?? innerHeight;
  const top = visualViewport?.offsetTop ?? 0;
  const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
  const firstVisible = Math.max(header, top) + 4;
  const center = top + height * 0.38;
  const tolerance = height * 0.12;
  const visible = box.top >= firstVisible && box.bottom <= top + height;
  if (visible && Math.abs(box.top + box.height / 2 - center) <= tolerance) {
    return { end: scrollY, tolerance };
  }
  // Keep the beginning of a very tall passage below the sticky header.
  const targetTop = Math.max(firstVisible, center - box.height / 2);
  const max = document.documentElement.scrollHeight - innerHeight;
  return { end: Math.max(0, Math.min(max, scrollY + box.top - targetTop)), tolerance };
}

function setupJumps(body: HTMLElement) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let velocity = 0;
  let timer = 0;
  let current: HTMLElement | undefined;
  let destination: HTMLElement | undefined;

  function clear() {
    cancelAnimationFrame(frame);
    frame = velocity = 0;
    clearTimeout(timer);
    destination?.removeAttribute("data-note-highlight");
    current = destination = undefined;
  }

  function follow(target: HTMLElement, animate: boolean) {
    const initialVelocity = velocity;
    clear();
    current = target;
    const passage = target.closest<HTMLElement>(".article-passage, .article-note") ?? target;
    destination = passage;
    const { end, tolerance } = landingPosition(passage);
    const offset = scrollY - end;
    const start = performance.now();
    // Exact critically damped spring, response 0.4s. Limit incoming velocity
    // when retargeting so even a much closer destination cannot be overshot.
    const omega = 2 * Math.PI / 0.4;
    const limit = omega * Math.abs(offset);
    const slope = omega * offset + Math.max(-limit, Math.min(limit, initialVelocity));

    function step(now: number) {
      const t = Math.max(0, now - start) / 1000;
      const decay = Math.exp(-omega * t);
      const distance = (offset + slope * t) * decay;
      const settled = !animate || reducedMotion.matches || Math.abs(distance) < 0.5;
      if (offset) window.scrollTo({ top: settled ? end : end + distance, behavior: "instant" });
      if (!settled) {
        if (!passage.dataset.noteHighlight && Math.abs(distance) <= tolerance) {
          passage.dataset.noteHighlight = "approaching";
        }
        velocity = slope * decay - omega * distance;
        frame = requestAnimationFrame(step);
        return;
      }
      frame = velocity = 0;
      passage.dataset.noteHighlight = "settled";
      timer = window.setTimeout(() => {
        passage.dataset.noteHighlight = "fading";
        const fades = passage.getAnimations().map((animation) => animation.finished);
        void Promise.allSettled(fades).then(() => {
          if (passage.dataset.noteHighlight === "fading") clear();
        });
      }, 1500);
    }
    frame = requestAnimationFrame(step);
  }

  function noteTarget(hash: string) {
    const target = document.getElementById(hash.slice(1));
    return target && body.contains(target) && target.matches(`.article-note, ${markerSelector}`) ? target : null;
  }

  for (const link of body.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not([download], [target])')) {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
      const target = noteTarget(link.hash);
      if (!target) return;
      if (link.matches(markerSelector)) {
        target.querySelector("[data-backlink]")?.setAttribute("href", `#${link.id}`);
      }
      // Let native navigation update :target, focus and history without
      // scrolling to the number before the spring can move the whole passage.
      target.style.scrollMarginTop = `${target.getBoundingClientRect().top}px`;
      requestAnimationFrame(() => target.style.removeProperty("scroll-margin-top"));
      follow(target, event.detail !== 0);
    });
  }

  function interrupt() {
    if (frame || (current && !destination)) clear();
  }
  window.addEventListener("wheel", interrupt, { passive: true });
  window.addEventListener("touchmove", interrupt, { passive: true });
  window.addEventListener("pointerdown", (event) => {
    if (!(event.target instanceof Element && event.target.closest(jumpSelector))) interrupt();
  });
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Tab", "Escape"].includes(event.key)) interrupt();
  });
  window.addEventListener("resize", () => {
    // Mobile browsers can resize during initial layout, before the first jump is measured.
    if (frame) clear();
  });
  window.addEventListener("pagehide", clear);

  // Back and Forward also change the hash. Only link activation starts a new jump.
  window.addEventListener("hashchange", () => {
    if (current && location.hash !== `#${current.id}`) clear();
  });
  const target = noteTarget(location.hash);
  if (!target) return;
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (navigation?.type === "navigate") {
    // A shared link can be interrupted while fonts are still loading.
    current = target;
    void document.fonts.ready.then(() => {
      if (current === target && !destination) follow(target, false);
    });
  }
  if (navigation?.type === "reload") {
    // WebKit can focus the old return marker before load, without any input.
    window.addEventListener("load", () => {
      if (navigator.userActivation?.hasBeenActive === false && target.matches(":target:focus")) target.blur();
    }, { once: true });
  }
}

const body = document.querySelector<HTMLElement>(".article-body");
const notes = body?.querySelector<HTMLElement>(":scope > .article-notes");
if (body && notes) {
  if (body.closest(".article-page")) setupMargins(body, notes);
  setupJumps(body);
}
