import { useEffect } from "react";
import { INTENT_DELAY_MS, LEAVE_GRACE_MS } from "../../js/preview-timing.js";
import { warmNearby } from "@site/components/shared/preview-loading";
import { trackPreviewPointer } from "@site/components/shared/preview-pointer";
import { type EntryArea, measureEntry, placePreview } from "./entry-preview-layout";
import { warmPrint } from "./entry-sticker";
import { createEntryViewer } from "./entry-viewer";

const ROW_SELECTOR = ".news-entry, .editorial-service-row";
const RETURN_HOLD_MS = 900;
const RETURN_SLOP_PX = 8;
const DRAG_THRESHOLD_PX = 6;

type PreviewRequest = {
  area: EntryArea;
  source: "pointer" | "keyboard" | "touch";
  bias: number;
};

function getTrigger(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>(".entry-trigger");
}

function getPreview(row: HTMLElement): HTMLElement | null {
  return row.querySelector<HTMLElement>(".entry-preview");
}

// Share in-flight work, but allow a changed resource or a failed decode to retry.
const decoded = new WeakMap<HTMLImageElement, { src: string; ready: Promise<boolean> }>();

function decodeImage(img: HTMLImageElement) {
  if (!img.src && img.dataset.previewSrc) img.src = img.dataset.previewSrc;
  const src = img.src;
  const previous = decoded.get(img);
  if (previous?.src === src && (!img.complete || img.naturalWidth)) return previous.ready;
  if (img.loading !== "eager") img.loading = "eager";
  // decode() alone cannot restart a failed network request.
  if (img.complete && !img.naturalWidth && src) img.src = src;
  const ready: Promise<boolean> = img.decode().then(() => img.src === src, () => {
    if (decoded.get(img)?.ready === ready) decoded.delete(img);
    return false;
  });
  decoded.set(img, { src, ready });
  return ready;
}

function initialize() {
  const controller = new AbortController();
  const { signal } = controller;
  const viewer = createEntryViewer(signal, restorePreview);
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const hoverPointer = trackPreviewPointer(document);

  document.documentElement.setAttribute("data-entry-previews", "");

  // Prepare the shared dependencies as the reader approaches the first
  // relevant row. No viewer, graphics context or material map is created here.
  let notesReady = false, stickersReady = false;
  const stopWarming = warmNearby(document.querySelectorAll(ROW_SELECTOR), row => {
    if (!notesReady && row.querySelector(".news-note")) {
      notesReady = true;
      void document.fonts.load('400 1rem "Local Shantell Sans"').catch(() => {});
    }
    if (!stickersReady && row.querySelector(".entry-sticker")) {
      stickersReady = true;
      void import("./sticker-view").catch(() => {});
    }
  });

  let active: HTMLElement | null = null;
  let activeBias = 0;
  let newsExit: { row: HTMLElement; fade: Animation } | null = null;
  let pending: PreviewRequest | null = null;
  let dismissed: HTMLElement | null = null;
  let hoverArea: EntryArea | null = null;
  let intentTimer = 0;
  let leaveTimer = 0;
  let focusFrame = 0;
  let needsHitTest = true;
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

  // Request identity is the generation token. Invalidation must not interrupt
  // a running News exit or clear the separate return hold.
  const invalidateRequest = () => {
    if (intentTimer) clearTimeout(intentTimer);
    intentTimer = 0;
    pending = null;
  };

  const cancelFocus = () => {
    if (focusFrame) cancelAnimationFrame(focusFrame);
    focusFrame = 0;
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
    invalidateRequest();
    clearLeave();
    retireActive(instant);
  };

  const scheduleLeave = () => {
    invalidateRequest();
    if (!active || leaveTimer) return;
    leaveTimer = window.setTimeout(() => {
      leaveTimer = 0;
      hide(false);
    }, LEAVE_GRACE_MS);
  };

  async function reveal(request: PreviewRequest) {
    const { area, bias, source } = request;
    const { row } = area;
    const current = () => pending === request && !viewer.isOpen() &&
      (source !== "keyboard" || row.contains(document.activeElement));
    const peek = getPreview(row);
    if (!peek || !current()) return;
    const images = Array.from(peek.querySelectorAll("img"));
    const ready = await Promise.all(images.map(decodeImage));
    if (!current()) return;
    const failed = images.length > 0 && !ready.some(Boolean);
    const more = failed && (row.querySelector("template.entry-media") || images.some(img => img.dataset.fullSrc));
    if (failed && !more && !row.querySelector(".news-note")) {
      hide(true);
      return;
    }

    // Adjacent News thumbnails share space. Reverse a running exit on re-entry.
    const newsHover = source === "pointer" && !area.service;
    retireActive(!newsHover || !active?.matches(".news-entry"));
    if (newsHover && newsExit && newsExit.row !== row) {
      await newsExit.fade.finished.catch(() => undefined);
      if (!current()) return;
    }
    pending = null;
    images.forEach((img, i) => {
      const hidden = !ready[i];
      if (img.hidden !== hidden) img.hidden = hidden;
    });
    if (images.length && failed !== peek.classList.contains("entry-preview--note")) {
      peek.classList.toggle("entry-preview--note", failed);
      if (!peek.querySelector(".entry-sticker")) peek.classList.toggle("entry-preview--photo", !failed);
      if (failed) peek.append(more ? "Photos" : "Note");
      else peek.lastChild?.remove();
    }
    if (!placePreview(area, peek, bias, source !== "pointer")) return;
    document.dispatchEvent(new Event("entrypreview"));
    active = row;
    activeBias = bias;
    peek.classList.toggle("is-instant", !newsHover && row.matches(":focus-within"));
    peek.classList.add("is-visible");
    if (images.length === 1 && ready[0]) warmPrint(images[0]);
  }

  function request(area: EntryArea, source: PreviewRequest["source"], x?: number) {
    const { row } = area;
    clearLeave();
    if (active === row) {
      invalidateRequest();
      return;
    }
    if (dismissed === row) return;
    if (pending?.area.row === row && (source === "pointer" || pending.source === source)) return;

    invalidateRequest();
    // Freeze the bias at first entry, independent of decode and exit timing.
    const fraction = x === undefined ? 0.5 : (x - area.left) / (area.end - area.left);
    const bias = Math.max(-1, Math.min(1, fraction * 2 - 1));
    const next = { area, source, bias };
    pending = next;
    if (source !== "pointer" || active || (newsExit && !area.service)) {
      void reveal(next);
    } else {
      intentTimer = window.setTimeout(() => {
        intentTimer = 0;
        void reveal(next);
      }, INTENT_DELAY_MS);
    }
  }

  function invalidateArea() {
    hoverArea = null;
    needsHitTest = true;
  }

  function restorePreview(row: HTMLElement | null) {
    // Focus has returned to the trigger. Even without a landing, the first
    // deliberate movement may request any row, including the original one.
    invalidateArea();
    invalidateRequest();
    clearLeave();
    cancelFocus();
    dismissed = null;
    if (!row) return;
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
    cancelFocus();
    if (active !== row) retireActive(true);
    dismissed = row;
    viewer.open(row, pointer, activeBias);
    hide(true);
  }

  function handlePointer(event: PointerEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const row = target.closest<HTMLElement>(ROW_SELECTOR);
    if (row !== dismissed) dismissed = null;

    if (hoverArea?.row !== row) hoverArea = row && getPreview(row) ? measureEntry(row) : null;
    if (target.closest(".editorial-publication-item")) {
      hide();
    } else if (hoverArea && (row === active || event.clientX <= hoverArea.end)) {
      request(hoverArea, "pointer", event.clientX);
    } else {
      scheduleLeave();
    }
  }

  document.addEventListener("pointerover", (event) => {
    // Reflow can end a hover, but only movement can start the next one.
    const target = event.target;
    if (event.pointerType === "touch" || event.buttons || !(target instanceof Node)) return;
    needsHitTest = true;
    if (pending?.source === "pointer" && !pending.area.row.contains(target)) invalidateRequest();
    if (!pending && active && !active.contains(target) && !active.matches(":focus-within")) scheduleLeave();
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
    if (event.pointerType === "touch" || !hoverPointer.moved) return;
    // Measure drift from the closing position, not from the previous event.
    // The publication handler runs next and must ignore the same small movements.
    if (needsHitTest && document.documentElement.hasAttribute("data-entry-return")) {
      if (Math.hypot(event.clientX - pointerX, event.clientY - pointerY) <= RETURN_SLOP_PX) return;
      document.documentElement.removeAttribute("data-entry-return");
    }
    // A wide grid cell can be entered through its empty end. React only when
    // crossing the cached text boundary, without measuring on pointermove.
    const crossed = hoverArea && active !== hoverArea.row &&
      (pointerX <= hoverArea.end) !== (event.clientX <= hoverArea.end);
    pointerX = event.clientX;
    pointerY = event.clientY;
    if ((!needsHitTest && !crossed) || viewer.isOpen() || event.buttons || !fine.matches) return;
    needsHitTest = false;
    handlePointer(event);
  }, { signal, passive: true, capture: true });

  document.documentElement.addEventListener("pointerleave", (event) => {
    invalidateArea();
    if (event.pointerType !== "touch") hide(false);
  }, { signal });

  document.addEventListener("focusin", (event) => {
    if (viewer.isOpen() || !(event.target instanceof HTMLElement)) return;
    const target = event.target;
    const row = target.closest<HTMLElement>(ROW_SELECTOR);
    if (row !== dismissed) dismissed = null;

    if (row && getTrigger(row) && getPreview(row) && target.matches(":focus-visible")) {
      if (active === row) {
        invalidateRequest();
        clearLeave();
        return;
      }
      if (row === dismissed) return;
      cancelFocus();
      focusFrame = requestAnimationFrame(() => {
        focusFrame = 0;
        if (document.activeElement === target && !viewer.isOpen() && row !== dismissed) {
          request(measureEntry(row), "keyboard");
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
    if (viewer.isOpen()) return;
    cancelFocus();
    const next = event.relatedTarget;
    if (pending?.source === "keyboard" && !(next instanceof Node && pending.area.row.contains(next))) {
      invalidateRequest();
    }
    if (!active) return;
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
      request(area, "touch", event.clientX);
    }
  }, { signal });

  document.addEventListener("keydown", (event) => {
    if (viewer.isOpen()) return;
    if (event.key === "Escape") {
      cancelFocus();
      dismissed = active ?? pending?.area.row ?? dismissed;
      hide(false);
      return;
    }
  }, { signal });

  document.addEventListener("toggle", (event) => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement)) return;
    invalidateArea();
    if (details.open) return;
    if (pending && details.contains(pending.area.row)) invalidateRequest();
    if (active && details.contains(active)) hide(true);
  }, { capture: true, signal });

  const resetLayout = () => {
    invalidateArea();
    if (!viewer.isOpen()) hide(true);
  };
  window.addEventListener("scroll", resetLayout, { passive: true, capture: true, signal });
  window.addEventListener("resize", resetLayout, { signal });
  document.fonts.addEventListener("loadingdone", invalidateArea, { signal });
  const suspend = () => {
    cancelFocus();
    resetLayout();
  };
  window.addEventListener("blur", suspend, { signal });
  window.addEventListener("pagehide", suspend, { signal });
  fine.addEventListener("change", resetLayout, { signal });

  return () => {
    cancelFocus();
    controller.abort();
    hoverPointer.release();
    stopWarming?.();
    hide(true);
    document.documentElement.removeAttribute("data-entry-previews");
  };
}

export function EntryPreviews() {
  useEffect(initialize, []);
  return null;
}
