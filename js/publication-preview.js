// Inspired by Sanyam's Lab (see README.md), adapted to a quiet reading list.
// Placements protect the active paper and guide navigation; other content is a soft preference.
import { canShowPublicationPreview, placePublicationPreview } from "./publication-preview-layout.js";
import { INTENT_DELAY_MS, LEAVE_GRACE_MS } from "./preview-timing.js";
import { canWarmPreviews, warmNearby } from "@site/components/shared/preview-loading";
import { trackPreviewPointer } from "@site/components/shared/preview-pointer";

/**
 * Enhance a static publication list once; call the returned disposer on unmount.
 * The root scopes entries, while placement and navigation remain document-wide.
 * @param {Document | Element | DocumentFragment | null} [root]
 * @returns {() => void}
 */
export function initializePublicationPreview(root = globalThis.document) {
  const document = root?.ownerDocument || (root?.nodeType === 9 ? root : null);
  const window = document?.defaultView;
  if (!window || !document.body) return () => {};
  const entries = [...root.querySelectorAll(".editorial-publication-item")];
  const navigation = document.querySelector(".design-doc-nav");
  const sources = entries.map((entry) => entry.querySelector(".publication-preview-source"));
  if (!sources.some(Boolean)) return () => {};

  let disposed = false;
  const listeners = [];
  const listen = (target, type, callback, options) => {
    const guarded = (event) => {
      if (!disposed) callback(event);
    };
    target.addEventListener(type, guarded, options);
    listeners.push(() => target.removeEventListener(type, guarded, options));
  };
  const getComputedStyle = (element) => window.getComputedStyle(element);
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = trackPreviewPointer(document);
  const preview = document.createElement("div");
  preview.className = "publication-preview";
  preview.setAttribute("aria-hidden", "true");
  document.body.append(preview);
  const images = new Map();
  const frames = new Map();
  const decoded = new Map();
  let placement;
  let location = null;
  let requested = -1;
  let displayed = -1;
  let dismissed = -1;
  let generation = 0;
  let intentTimer;
  let leaveTimer;
  let keyboard = false;
  let requestKeyboard = false;
  let layout;
  let layoutKey = "";
  let eligible = false;
  let navigating = false;
  let exiting = false;

  const imageFor = (index) => {
    if (!images.has(index)) {
      const frame = document.createElement("div");
      frame.className = "publication-preview-frame";
      const image = sources[index].content.querySelector("img").cloneNode(true);
      image.draggable = false;
      image.fetchPriority = "low";
      frame.append(image);
      preview.append(frame);
      images.set(index, image);
      frames.set(index, frame);
    }
    return images.get(index);
  };

  const decodeImage = (index) => {
    if (!decoded.has(index)) {
      const state = { ready: false };
      state.promise = imageFor(index).decode().then(() => {
        state.ready = true;
      }, (error) => {
        if (!disposed) decoded.delete(index);
        throw error;
      });
      decoded.set(index, state);
    }
    return decoded.get(index).promise;
  };
  const warmImages = () => {
    if (disposed || !eligible || !canWarmPreviews()) return;
    sources.forEach((source, index) => {
      if (source) decodeImage(index).catch(() => {});
    });
  };

  const findLocation = (index) => {
    const protectedElements = [...document.querySelectorAll(".section-heading-row")];
    entries.forEach((entry, key) => {
      if (key !== index) protectedElements.push(...entry.querySelectorAll(
        ".publication-title-serif, .publication-bracket-links a",
      ));
    });
    return placePublicationPreview({
      ...layout,
      source: entries[index].getBoundingClientRect(),
      navigation: navigation?.getBoundingClientRect(),
      previousSide: location?.side,
      protectedRects: protectedElements.map((element) => element.getBoundingClientRect()),
    });
  };

  const setSource = (index, instant) => {
    entries.forEach((entry, key) => {
      entry.classList.toggle("is-preview-instant", instant);
      entry.classList.toggle("is-preview-active", key === index);
    });
    displayed = index;
  };
  const hide = (instant = false) => {
    if (disposed || navigating) return;
    // An intent timer always owns a requested index. Keep an in-progress
    // fade cancellable, but don't visit the list on every idle scroll.
    if (requested < 0 && displayed < 0 && !leaveTimer && !exiting) return;
    exiting = !instant && !reducedMotion.matches && (displayed >= 0 || exiting);
    clearTimeout(intentTimer);
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
    generation += 1;
    requested = -1;
    keyboard = false;
    requestKeyboard = false;
    preview.classList.toggle("is-instant", instant);
    preview.classList.remove("is-visible");
    setSource(-1, instant);
  };
  const leave = () => {
    if (disposed || navigating) return;
    if (keyboard || leaveTimer) return;
    clearTimeout(intentTimer);
    generation += 1;
    requested = -1;
    leaveTimer = setTimeout(() => hide(), LEAVE_GRACE_MS);
  };
  const show = (index, fromKeyboard = false) => {
    if (document.documentElement.classList.contains("project-returned")) return;
    if (disposed || !eligible || navigating) return;
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
    if ((index === requested && fromKeyboard === requestKeyboard) || index === dismissed) return;
    clearTimeout(intentTimer);
    requested = index;
    requestKeyboard = fromKeyboard;
    const ticket = ++generation;
    const unavailable = () => {
      hide(true);
      // Remember this attempt, including its input mode, until leave/reset or
      // another entry is requested. Pointer moves must not retry every frame.
      requested = index;
      requestKeyboard = fromKeyboard;
    };
    const reveal = async () => {
      if (disposed || ticket !== generation) return;
      let next = findLocation(index);
      if (!next) { unavailable(); return; }
      if (!decoded.get(index)?.ready) {
        try { await decodeImage(index); } catch {
          if (ticket === generation) hide();
          return;
        }
        // Only an asynchronous decode can outlive this layout or request.
        if (disposed || ticket !== generation || !eligible) return;
        next = findLocation(index);
        if (!next) { unavailable(); return; }
      }
      exiting = false;
      keyboard = fromKeyboard;
      const instant = keyboard || reducedMotion.matches;
      preview.classList.toggle("is-instant", instant);
      const style = getComputedStyle(preview);
      // On a fully hidden opening only the outer window fades. Image swaps
      // during an interrupted exit keep their current opacity and crossfade.
      const opening = Number(style.opacity) === 0;
      preview.classList.toggle("is-preparing", opening);
      const translate = `${next.x}px ${next.y}px`;
      if (instant || !location || location.x !== next.x || location.y !== next.y) {
        // Retarget from the rendered position so rapid reversals never restart
        // from an old endpoint. WAAPI avoids inline layout styles.
        const current = style.translate;
        const moving = location && preview.classList.contains("is-visible") && !instant;
        placement?.cancel();
        placement = preview.animate([
          { translate: moving ? current : translate }, { translate },
        ], {
          duration: moving ? Number(style.getPropertyValue("--publication-motion-ms")) : 0,
          easing: style.getPropertyValue("--publication-motion-ease").trim(),
          fill: "forwards",
        });
      }
      location = next;
      // Establish the hidden starting state of a newly inserted image frame.
      preview.getBoundingClientRect();
      frames.forEach((frame, key) => frame.classList.toggle("is-current", key === index));
      if (opening) {
        preview.getBoundingClientRect();
        preview.classList.remove("is-preparing");
      }
      setSource(index, instant);
      preview.classList.add("is-visible");
    };
    if (fromKeyboard || preview.classList.contains("is-visible")) reveal();
    else intentTimer = setTimeout(reveal, INTENT_DELAY_MS);
  };

  listen(document, "entrypreview", () => hide(true));
  listen(preview, "transitionend", (event) => {
    if (event.target === preview && event.propertyName === "opacity"
      && !preview.classList.contains("is-visible")) exiting = false;
  });
  const groups = [...new Set(entries.map((entry) => entry.parentElement))];
  groups.forEach((group) => {
    listen(group, "pointerenter", () => {
      if (finePointer.matches) warmImages();
    }, { passive: true });
    listen(group, "focusin", warmImages);
    listen(group, "pointermove", (event) => {
      if (!pointer.moved || document.documentElement.hasAttribute("data-entry-return")) return;
      if (!finePointer.matches || !["mouse", "pen"].includes(event.pointerType)) return;
      if (document.documentElement.classList.contains("project-returned")) {
        if (!event.movementX && !event.movementY) return;
        document.documentElement.classList.remove("project-returned");
      }
      const index = entries.indexOf(event.target.closest(".editorial-publication-item"));
      if (index < 0 || !sources[index]) { leave(); return; }
      if (index !== dismissed) dismissed = -1;
      show(index);
    }, { passive: true });
    listen(group, "pointerout", (event) => {
      // Two papers in the same list can trade places under a stationary pointer.
      const row = entries[requested];
      if (!requestKeyboard && row?.contains(event.target) && !row.contains(event.relatedTarget)) leave();
    });
    listen(group, "pointerleave", () => { dismissed = -1; leave(); });
  });
  listen(document, "click", (event) => {
    const link = event.target.closest(".publication-project-link");
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey
      || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
    if (navigating) { event.preventDefault(); return; }
    if (!event.detail || !finePointer.matches || reducedMotion.matches || !eligible) return;
    const index = entries.indexOf(link.closest(".editorial-publication-item"));
    if (index < 0 || !sources[index]) return;
    const image = imageFor(index);
    // Never hold navigation for a cold or broken image.
    if (!image.complete || !image.naturalWidth) return;
    const point = findLocation(index);
    if (!point) return;
    event.preventDefault();
    const alreadyVisible = displayed === index && Number(getComputedStyle(preview).opacity) > 0.95;
    clearTimeout(intentTimer);
    clearTimeout(leaveTimer);
    generation += 1;
    const currentPosition = getComputedStyle(preview).translate;
    placement?.cancel();
    placement = preview.animate([
      { translate: alreadyVisible ? currentPosition : `${point.x}px ${point.y}px` },
    ], { duration: 0, fill: "forwards" });
    frames.forEach((frame, key) => frame.classList.toggle("is-current", key === index));
    setSource(index, false);
    preview.classList.remove("is-preparing");
    preview.classList.add("is-instant", "is-visible");
    navigating = true;
    const rect = preview.getBoundingClientRect();
    try {
      window.sessionStorage.setItem("dodgeui-transition", JSON.stringify({
        time: Date.now(), from: window.location.href, to: link.href,
        image: image.currentSrc || image.src,
        contain: image.classList.contains("publication-preview-image--contain"),
        x: rect.x, y: rect.y, width: rect.width, height: rect.height,
        native: "onpageswap" in window && "onpagereveal" in window,
      }));
      document.documentElement.classList.add("project-departing");
    } catch { /* Navigation still works when storage is unavailable. */ }
    window.location.assign(link.href);
  });
  listen(window, "pageshow", () => {
    navigating = false;
    hide(true);
  });
  const focusedIndex = (target) => {
    const link = target?.closest(".publication-bracket-links a");
    const index = entries.indexOf(link?.closest(".editorial-publication-item"));
    return index >= 0 && sources[index] ? index : -1;
  };
  listen(document, "focusin", (event) => {
    const index = focusedIndex(event.target);
    if (index >= 0 && event.target.matches(":focus-visible")) {
      dismissed = -1;
      show(index, true);
    } else if (keyboard || requestKeyboard) hide(true);
  });
  listen(document, "focusout", (event) => {
    if ((keyboard || requestKeyboard) && focusedIndex(event.relatedTarget) < 0) hide(true);
  });
  listen(document, "keydown", (event) => {
    if (event.key === "Tab") document.documentElement.classList.remove("project-returned");
    if (event.key === "Escape") {
      dismissed = requested >= 0 ? requested : displayed;
      hide(true);
      keyboard = false;
    }
  });
  const reset = () => {
    hide(true);
    location = null;
    keyboard = false;
    requestKeyboard = false;
    dismissed = -1;
  };
  const header = document.querySelector(".site-header");
  const updateLayout = () => {
    if (disposed) return;
    const entrySizes = entries.filter((entry, index) => sources[index])
      .map((entry) => {
        const rect = entry.getBoundingClientRect();
        return [rect.width, rect.height];
      });
    const next = {
      viewportWidth: document.documentElement.clientWidth,
      top: Math.max(12, (header?.getBoundingClientRect().bottom || 0) + 12),
      bottom: window.innerHeight - 12,
      // Measure the resting box, not the scaled first frame.
      width: preview.offsetWidth,
      height: preview.offsetHeight,
    };
    const key = JSON.stringify([next, entrySizes]);
    if (key === layoutKey) return;
    reset();
    layout = next;
    layoutKey = key;
    eligible = canShowPublicationPreview(layout);
  };
  updateLayout();
  const stopWarming = warmNearby(entries, entry => {
    if (disposed || !eligible || !finePointer.matches) return;
    const index = entries.indexOf(entry);
    if (sources[index]) decodeImage(index).catch(() => {});
  });
  const observer = new window.ResizeObserver(updateLayout);
  [preview, header, ...groups, ...entries].filter(Boolean).forEach((element) => observer.observe(element));
  document.fonts.ready.then(updateLayout).catch(() => {});
  listen(document.fonts, "loadingdone", updateLayout);
  listen(window, "scroll", reset, { passive: true, capture: true });
  listen(window, "resize", updateLayout);
  listen(window, "blur", reset);
  listen(document, "visibilitychange", reset);
  listen(finePointer, "change", reset);
  listen(reducedMotion, "change", reset);

  return () => {
    if (disposed) return;
    disposed = true;
    generation += 1;
    eligible = false;
    clearTimeout(intentTimer);
    clearTimeout(leaveTimer);
    listeners.splice(0).forEach((remove) => remove());
    pointer.release();
    observer.disconnect();
    stopWarming?.();
    placement?.cancel();
    // Cancel CSS transitions on owned floating frames as well as WAAPI placement.
    preview.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    preview.remove();
    entries.forEach((entry) => {
      entry.classList.remove("is-preview-instant", "is-preview-active");
    });
    images.clear();
    frames.clear();
    decoded.clear();
    // project-transition.js owns the document classes and transfer storage.
    // Do not clear them here or dispose on pagehide before snapshot capture.
  };
}
