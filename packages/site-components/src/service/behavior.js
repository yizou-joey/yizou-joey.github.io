import { trackPreviewPointer } from "../shared/preview-pointer.js";

export function initializeServiceTooltip({
  document = globalThis.document,
  root = document,
  window = globalThis.window,
  matchMedia = globalThis.matchMedia?.bind(globalThis),
  setTimeout = globalThis.setTimeout?.bind(globalThis),
  clearTimeout = globalThis.clearTimeout?.bind(globalThis),
  requestAnimationFrame = globalThis.requestAnimationFrame?.bind(globalThis),
  cancelAnimationFrame = globalThis.cancelAnimationFrame?.bind(globalThis),
} = {}) {
  if (!document || !window || !matchMedia || !setTimeout || !clearTimeout || !requestAnimationFrame || !cancelAnimationFrame) return;

  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const wideLayout = matchMedia("(min-width: 64em)");
  const pointer = trackPreviewPointer(document);
  const cleanups = [pointer.release];
  const listen = (target, type, listener, options) => {
    target.addEventListener(type, listener, options);
    cleanups.push(() => target.removeEventListener(type, listener, options));
  };
  const entries = [...(root?.querySelectorAll(".service-event") || [])].flatMap((event) => {
    const link = event.querySelector("a[aria-describedby]");
    const tooltip = event.querySelector(".service-event-tooltip");
    return link && tooltip ? [{ link, tooltip, pointer: false, focus: false, overTooltip: false, dismissed: false, dragging: false }] : [];
  });
  let active = null;
  let hideTimer;
  let focusFrame = null;

  const cancelFocus = () => {
    if (focusFrame !== null) cancelAnimationFrame(focusFrame);
    focusFrame = null;
  };

  const eligible = () => finePointer.matches && wideLayout.matches;
  const occupied = (entry) => entry.dragging || entry.pointer || entry.focus || entry.overTooltip;
  const clearTimers = () => {
    clearTimeout(hideTimer);
  };
  const hide = (instant = false) => {
    clearTimers();
    if (!active) return;
    active.tooltip.classList.toggle("is-instant", instant);
    active.tooltip.classList.remove("is-open");
    active.overTooltip = false;
    active = null;
  };
  const show = (entry, keyboard = false) => {
    if (active?.dragging) return;
    clearTimers();
    if (!eligible() || entry.dragging || entry.dismissed || !occupied(entry)) return;
    if (active && active !== entry) hide(true);
    entry.tooltip.classList.toggle("is-instant", keyboard);
    entry.tooltip.classList.add("is-open");
    active = entry;
  };
  const leave = (entry, keyboard = false) => {
    if (occupied(entry)) return;
    entry.dismissed = false;
    if (active !== entry) return;
    clearTimeout(hideTimer);
    if (keyboard) hide(true);
    else hideTimer = setTimeout(() => hide(), 150);
  };

  entries.forEach((entry) => {
    const cancelPointerInteraction = () => {
      cancelFocus();
      entry.pointer = false;
      entry.focus = false;
      entry.overTooltip = false;
      entry.dismissed = true;
      if (active === entry) hide();
    };
    listen(entry.link, "pointerdown", () => {
      cancelFocus();
      entry.focus = false;
    });
    listen(entry.link, "dragstart", () => {
      cancelFocus();
      clearTimers();
      entry.dragging = true;
      entry.focus = false;
    });
    listen(entry.link, "dragend", () => {
      entry.dragging = false;
      cancelPointerInteraction();
    });
    listen(entry.link, "pointercancel", () => {
      // Chrome cancels the pointer stream when native dragging takes over.
      // Keep the expanded connector until dragend (drop or cancellation).
      if (!entry.dragging) cancelPointerInteraction();
    });
    listen(entry.link, "pointermove", (event) => {
      if (entry.pointer || entry.dragging || !pointer.moved || event.pointerType === "touch" || !eligible()) return;
      if (!occupied(entry)) entry.dismissed = false;
      entry.pointer = true;
      clearTimers();
      if (entry.dismissed) return;
      show(entry);
    });
    listen(entry.link, "pointerleave", () => {
      entry.pointer = false;
      leave(entry);
    });
    listen(entry.tooltip, "pointerenter", () => {
      if (entry.dragging) return;
      entry.overTooltip = true;
      clearTimeout(hideTimer);
    });
    listen(entry.tooltip, "pointerleave", () => {
      entry.overTooltip = false;
      leave(entry);
    });
    listen(entry.link, "focus", () => {
      if (!occupied(entry)) entry.dismissed = false;
      entry.focus = entry.link.matches(":focus-visible");
      cancelFocus();
      if (entry.focus) {
        // Focus may scroll its link into view. Show after that scroll, without
        // treating the browser's focus scroll as a request to dismiss the tooltip.
        focusFrame = requestAnimationFrame(() => {
          focusFrame = null;
          if (entry.focus) show(entry, true);
        });
      }
    });
    listen(entry.link, "blur", () => {
      cancelFocus();
      entry.focus = false;
      leave(entry, true);
    });
  });

  const reset = () => {
    cancelFocus();
    entries.forEach((entry) => { entry.pointer = false; entry.overTooltip = false; });
    hide(true);
  };
  listen(document, "keydown", (event) => {
    // Explicit dismissal lasts until leave. A layout reset only needs a new move.
    if (event.key !== "Escape") return;
    cancelFocus();
    entries.forEach((entry) => {
      if (occupied(entry)) entry.dismissed = true;
    });
    hide(true);
  });
  listen(window, "scroll", () => {
    if (active?.dragging) return;
    if (focusFrame !== null) hide(true);
    else reset();
  }, { capture: true, passive: true });
  listen(window, "resize", reset);
  listen(window, "blur", reset);
  listen(window, "pagehide", reset);
  listen(finePointer, "change", reset);
  listen(wideLayout, "change", reset);
  return () => {
    cancelFocus();
    hide(true);
    cleanups.splice(0).forEach((cleanup) => cleanup());
    entries.forEach(({ tooltip }) => tooltip.classList.remove("is-open", "is-instant"));
  };
}
