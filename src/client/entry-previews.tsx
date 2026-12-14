import { useEffect } from "react";
import { createEntryViewer } from "./entry-viewer";

const ROW_SELECTOR = ".news-entry, .editorial-service-row";
const TEXT_SELECTOR = [
  ".news-copy", ".editorial-date-start", ".section-heading-row h2", ".news-history summary",
  ".editorial-item-title", ".service-event a", ".editorial-inst-sub",
  ".design-eyebrow", ".design-rule", ".design-interaction-intro",
].join(", ");
const INTENT_DELAY_MS = 75;
const LEAVE_GRACE_MS = 150;
const RETURN_HOLD_MS = 900;
const RETURN_SLOP_PX = 8;
const DRAG_THRESHOLD_PX = 6;
const GAP_PX = 10;

function getTrigger(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>(".entry-trigger");
}

function getPreview(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>(".entry-preview");
}

function getInkRects(el: Element, range: Range): DOMRect[] {
  range.selectNodeContents(el);
  return Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5);
}

// Grid tracks include trailing whitespace; only rendered text starts a preview.
// Exclude the conference annotation so opening it never changes the anchor.
function measureEntry(row: HTMLElement) {
  const range = document.createRange();
  const ink = (selector: string) => Array.from(row.querySelectorAll(selector))
    .flatMap((el) => getInkRects(el, range));
  const service = row.matches(".editorial-service-row");
  const text = ink(service
    ? ".editorial-item-title, .service-event a, .editorial-inst-name:not(.service-event), .editorial-inst-sub"
    : ".news-copy");
  const bounds = row.getBoundingClientRect();
  const right = Math.max(bounds.left, ...text.map((r) => r.right));
  const end = Math.max(right, ...ink(".editorial-date-start").map((r) => r.right));
  return { row, service, left: bounds.left, right, end: end + 24 };
}

type EntryArea = ReturnType<typeof measureEntry>;

function placePreview(area: EntryArea, peek: HTMLElement, bias: number): boolean {
  const { row, service, right } = area;
  const w = peek.offsetWidth;
  const h = peek.offsetHeight;
  if (!w || !h) return false;

  const bounds = row.getBoundingClientRect();
  const headerBottom = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
  const topLimit = Math.max(GAP_PX, headerBottom + GAP_PX);
  const bottomLimit = window.innerHeight - GAP_PX;
  const leftLimit = Math.max(bounds.left, GAP_PX);
  const rightLimit = Math.min(bounds.right, document.documentElement.clientWidth - GAP_PX);
  if (w > rightLimit - leftLimit || h > bottomLimit - topLimit) return false;

  const position = (x: number, y: number, bridge: string) => {
    peek.style.setProperty("--peek-x", `${x - bounds.left}px`);
    peek.style.setProperty("--peek-y", `${y - bounds.top}px`);
    peek.style.setProperty("--peek-bridge", bridge);
    return true;
  };

  // Position beside the role, above the underline, even when the tooltip is closed.
  const title = row.querySelector(".editorial-item-title")?.getBoundingClientRect();
  if (service && title) {
    const link = row.querySelector(".service-event a")?.getBoundingClientRect();
    const x = Math.min(rightLimit - w, right + Math.max(12, 16 + bias * 8));
    const y = Math.min(title.top + (title.height - h) / 2, (link?.bottom ?? bounds.bottom) - h - 6);
    if (x >= right + 12 && y >= topLimit && y + h <= bottomLimit && y >= bounds.top - 24) {
      return position(x, y, "0px");
    }
  }

  const cue = row.querySelector(".news-venue-link") ?? row.querySelector(".news-award-token") ??
    row.querySelector(".news-copy a:last-of-type, .news-copy strong:last-child, .service-event a");
  const range = document.createRange();
  // Anchor a wrapped name to its widest fragment, not a short trailing word.
  const fragment = cue && getInkRects(cue, range).sort((a, b) => b.width - a.width)[0];
  const anchor = fragment ? (fragment.left + fragment.right) / 2 : right - w / 2;
  const clamp = (x: number) => Math.max(leftLimit, Math.min(x, rightLimit - w));
  const base = clamp(anchor - w / 2);
  const targetX = clamp(base + bias * (service ? 8 : 24));
  const scope = row.closest("section, .design-interaction") ?? row.parentElement ?? document.body;
  const rects = Array.from(scope.querySelectorAll(TEXT_SELECTOR))
    .filter((el) => !row.contains(el))
    .flatMap((el) => getInkRects(el, range));

  for (const y of [bounds.top - GAP_PX - h, bounds.bottom + GAP_PX]) {
    if (y < topLimit || y + h > bottomLimit) continue;
    const near = rects.filter((r) => r.top < y + h + 4 && r.bottom > y - 4);
    const fits = (x: number) =>
      x >= leftLimit && x + w <= rightLimit && Math.abs(x - base) <= w &&
      !near.some((r) => r.left - GAP_PX < x + w && r.right + GAP_PX > x);
    // Resolve collisions near the cue, never by jumping across the row.
    const candidates = [targetX, base, ...near.flatMap((r) => [r.left - GAP_PX - w, r.right + GAP_PX])];
    const x = candidates.filter(fits).sort((a, b) => Math.abs(a - targetX) - Math.abs(b - targetX))[0];
    if (x !== undefined) return position(x, y, y < bounds.top ? "100%" : `-${GAP_PX}px`);
  }
  return false;
}

function initialize() {
  const controller = new AbortController();
  const { signal } = controller;
  const viewer = createEntryViewer(signal, restorePreview);
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  document.documentElement.setAttribute("data-entry-previews", "");

  let active: HTMLElement | null = null;
  let newsExit: { row: HTMLElement; fade: Animation } | null = null;
  let pending: HTMLElement | null = null;
  let dismissed: HTMLElement | null = null;
  let hoverArea: EntryArea | null = null;
  let intentTimer = 0;
  let leaveTimer = 0;
  let generation = 0;
  let focusFrame = 0;
  let resumeOnMove = false;
  let pointerX = 0;
  let pointerY = 0;
  let downX = 0;
  let downY = 0;
  let dragged = false;
  let touch = false;

  const clearLeave = () => {
    if (!leaveTimer) return;
    clearTimeout(leaveTimer);
    leaveTimer = 0;
    document.documentElement.removeAttribute("data-entry-return");
  };

  const cancelPending = () => {
    clearTimeout(intentTimer);
    intentTimer = 0;
    clearLeave();
    pending = null;
    generation++;
  };

  const retireActive = (instant: boolean) => {
    if (!active) return;
    const row = active;
    active = null;
    const peek = getPreview(row);
    if (!peek) return;
    peek.classList.toggle("is-instant", instant);
    peek.classList.remove("is-visible");
    if (!instant && row.matches(".news-entry")) {
      const fade = peek.getAnimations().find((a) => "transitionProperty" in a && a.transitionProperty === "opacity");
      if (!fade) return;
      newsExit = { row, fade };
      const clear = () => {
        if (newsExit?.fade === fade) newsExit = null;
      };
      fade.finished.then(clear, clear);
    }
  };

  const hide = (instant = true) => {
    cancelPending();
    retireActive(instant);
  };

  const scheduleLeave = () => {
    clearTimeout(intentTimer);
    intentTimer = 0;
    pending = null;
    generation++;
    if (!active || leaveTimer) return;
    leaveTimer = window.setTimeout(() => {
      leaveTimer = 0;
      hide(false);
    }, LEAVE_GRACE_MS);
  };

  async function reveal(area: EntryArea, bias: number, ticket: number, explicit = false) {
    const { row } = area;
    if (ticket !== generation || viewer.isOpen()) return;
    const peek = getPreview(row);
    if (!peek) return;
    const images = Array.from(peek.querySelectorAll("img"));

    await Promise.all(images.map(async (img) => {
      img.loading = "eager";
      try { await img.decode(); img.hidden = false; }
      catch { img.hidden = true; }
    }));

    if (ticket !== generation || viewer.isOpen() || !row.getClientRects().length) return;
    if (images.length && images.every((img) => img.hidden)) {
      hide(true);
      return;
    }

    // Adjacent News thumbnails can share the same space. Wait for the actual
    // opacity transition, including one already running after crossing a gap.
    const newsHover = !explicit && row.matches(".news-entry");
    retireActive(!newsHover || !active?.matches(".news-entry"));
    if (newsHover && newsExit && newsExit.row !== row) {
      await newsExit.fade.finished.catch(() => undefined);
      if (ticket !== generation || viewer.isOpen() || !row.getClientRects().length) return;
    }
    pending = null;
    peek.classList.remove("is-compact");
    if (!placePreview(area, peek, bias)) {
      if (!peek.classList.contains("entry-preview--photo")) return;
      peek.classList.add("is-compact");
      if (!placePreview(area, peek, bias)) return;
    }
    document.dispatchEvent(new Event("entrypreview"));
    active = row;
    peek.classList.toggle("is-instant", !newsHover && row.matches(":focus-within"));
    peek.classList.add("is-visible");
  }

  function request(area: EntryArea, x?: number, explicit = false) {
    const { row } = area;
    clearLeave();
    if (active === row) {
      if (pending) cancelPending();
      return;
    }
    if (pending === row || dismissed === row) return;

    cancelPending();
    // Freeze a small directional bias on entry, independent of decode and exit timing.
    const fraction = x === undefined ? 0.5 : (x - area.left) / (area.end - area.left);
    const bias = Math.max(-1, Math.min(1, fraction * 2 - 1));
    pending = row;
    const ticket = generation;
    if (explicit || active || (newsExit && row.matches(".news-entry"))) {
      void reveal(area, bias, ticket, explicit);
    } else {
      intentTimer = window.setTimeout(() => {
        intentTimer = 0;
        void reveal(area, bias, ticket);
      }, INTENT_DELAY_MS);
    }
  }

  function restorePreview(row: HTMLElement) {
    // Ignore pointerover generated by removing the modal under a stationary cursor.
    resumeOnMove = true;
    cancelPending();
    cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    dismissed = null;
    active = row;
    document.documentElement.setAttribute("data-entry-return", "");
    leaveTimer = window.setTimeout(() => {
      clearLeave();
      if (active === row && (!fine.matches || !row.matches(":hover"))) {
        hide(false);
      }
    }, RETURN_HOLD_MS);
  }

  function openRow(row: HTMLElement, pointer = false) {
    cancelPending();
    if (active && active !== row) hide(true);
    dismissed = row;
    viewer.open(row, pointer);
    hide(true);
  }

  function handlePointer(event: PointerEvent) {
    if (viewer.isOpen() || !fine.matches || event.pointerType === "touch" || event.buttons) return;
    const target = event.target;
    if (!(target instanceof Element)) return;

    const row = target.closest<HTMLElement>(ROW_SELECTOR);
    if (row !== dismissed) dismissed = null;

    if (hoverArea?.row !== row) hoverArea = row && getPreview(row) ? measureEntry(row) : null;
    if (target.closest(".editorial-publication-item")) {
      hide();
    } else if (hoverArea && (row === active || event.clientX <= hoverArea.end)) {
      request(hoverArea, event.clientX);
    } else {
      scheduleLeave();
    }
  }

  document.addEventListener("pointerover", (event) => {
    if (!resumeOnMove) handlePointer(event);
  }, { signal });

  document.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    touch = event.pointerType === "touch";
    pointerX = downX = event.clientX;
    pointerY = downY = event.clientY;
    dragged = false;
  }, { signal, passive: true });

  document.addEventListener("pointermove", (event) => {
    if (event.buttons && !dragged) {
      if (Math.hypot(event.clientX - downX, event.clientY - downY) > DRAG_THRESHOLD_PX) {
        dragged = true;
      }
    }
    // Measure drift from the closing position, not from the previous event.
    // The publication handler runs next and must ignore the same small movements.
    if (resumeOnMove && document.documentElement.hasAttribute("data-entry-return")) {
      if (Math.hypot(event.clientX - pointerX, event.clientY - pointerY) <= RETURN_SLOP_PX) return;
      document.documentElement.removeAttribute("data-entry-return");
    }
    // A wide grid cell can be entered through its empty end. React only when
    // crossing the cached text boundary, without measuring on pointermove.
    const crossed = hoverArea && active !== hoverArea.row &&
      (pointerX <= hoverArea.end) !== (event.clientX <= hoverArea.end);
    pointerX = event.clientX;
    pointerY = event.clientY;
    if ((!resumeOnMove && !crossed) || viewer.isOpen()) return;
    resumeOnMove = false;
    handlePointer(event);
  }, { signal, passive: true, capture: true });

  document.documentElement.addEventListener("pointerleave", (event) => {
    hoverArea = null;
    if (event.pointerType !== "touch") hide(false);
  }, { signal });

  document.addEventListener("focusin", (event) => {
    if (viewer.isOpen() || !(event.target instanceof HTMLElement)) return;
    const target = event.target;
    const row = target.closest<HTMLElement>(ROW_SELECTOR);
    if (row !== dismissed) dismissed = null;

    if (row && getTrigger(row) && getPreview(row) && target.matches(":focus-visible")) {
      if (active === row) {
        clearLeave();
        return;
      }
      if (row === dismissed) return;
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(() => {
        focusFrame = 0;
        if (document.activeElement === target && !viewer.isOpen() && row !== dismissed) {
          request(measureEntry(row), undefined, true);
        }
      });
      return;
    }

    if (active && (!row || row !== active)) {
      dismissed = null;
      hide(true);
    }
  }, { signal });

  document.addEventListener("focusout", (event) => {
    if (!active || viewer.isOpen()) return;
    const next = event.relatedTarget;
    if (next instanceof Node && active.contains(next)) return;
    if (!active.matches(":hover")) hide(true);
  }, { signal });

  document.addEventListener("click", (event) => {
    if (
      viewer.isOpen() ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) return;
    const row = target.closest<HTMLElement>(ROW_SELECTOR);
    if (touch && row !== active && (active || pending)) hide(false);
    if (!row || !getTrigger(row)) return;
    if (event.detail && (dragged || window.getSelection()?.isCollapsed === false)) return;

    // The row and the invisible hover bridge are not activation targets.
    // Native button activation (keyboard / assistive tech) has no click count.
    if (target.matches(".entry-preview.is-visible img, .entry-preview--note.is-visible") ||
        (event.detail === 0 && target.matches(".entry-trigger"))) {
      if (typeof HTMLDialogElement !== "undefined" && typeof HTMLDialogElement.prototype.showModal === "function") {
        openRow(row, event.detail > 0);
      }
      return;
    }
    if (touch && !target.closest("a, button, .service-event-tooltip")) {
      const area = measureEntry(row);
      if (event.clientX > area.end) {
        hide(false);
        return;
      }
      dismissed = null;
      request(area, event.clientX, true);
    }
  }, { signal });

  document.addEventListener("keydown", (event) => {
    if (viewer.isOpen()) return;
    if (event.key === "Escape") {
      cancelAnimationFrame(focusFrame);
      dismissed = active || pending || dismissed;
      hide(false);
      return;
    }
  }, { signal });

  document.addEventListener("toggle", (event) => {
    if (
      event.target instanceof HTMLDetailsElement &&
      !event.target.open &&
      event.target.contains(active || pending)
    ) {
      hide(true);
    }
  }, { capture: true, signal });

  const resetLayout = () => {
    hoverArea = null;
    if (viewer.isOpen()) return;
    resumeOnMove = true;
    hide(true);
  };
  window.addEventListener("scroll", resetLayout, { passive: true, capture: true, signal });
  window.addEventListener("resize", resetLayout, { signal });
  window.addEventListener("blur", () => hide(true), { signal });
  fine.addEventListener("change", () => hide(true), { signal });

  return () => {
    cancelAnimationFrame(focusFrame);
    controller.abort();
    hide(true);
    document.documentElement.removeAttribute("data-entry-previews");
  };
}

export function EntryPreviews() {
  useEffect(initialize, []);
  return null;
}
