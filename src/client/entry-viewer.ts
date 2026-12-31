import { measureEntry, placePreview } from "./entry-preview-layout";
import { focusSticker, warmPrint } from "./entry-sticker";
import { clearWarmImages, takeImage } from "./preview-images";
import "../../tools/sticker/js/caption.js";

declare const Sticker: { observeCaption(figure: HTMLElement): () => void };

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  ...kids: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (kids.length) node.append(...kids);
  return node;
}

function copyImg(src: HTMLImageElement, focused = false): HTMLImageElement {
  const img = src.cloneNode(false) as HTMLImageElement;
  img.hidden = false;
  img.removeAttribute("width");
  img.removeAttribute("height");
  img.loading = "eager";
  img.removeAttribute("fetchpriority");
  if (!img.src && src.dataset.previewSrc) img.src = src.dataset.previewSrc;
  if (focused) img.classList.add("entry-focus-media");
  // Gallery tiles use thumbnails, including when keyboard activation precedes decoding.
  const full = src.dataset.fullSrc;
  if (!full || !focused) return img;
  if (src.naturalWidth) {
    // Keep the thumbnail in the flight until the original is ready. Failed
    // upgrades leave the usable image intact, and detached views stay inert.
    const original = takeImage(full);
    original.decode().then(() => {
      if (!img.isConnected) return;
      img.src = original.src;
      delete img.dataset.fullSrc;
    }, () => {});
  } else {
    img.src = full;
    delete img.dataset.fullSrc;
  }
  return img;
}

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

function centerOffset(base: DOMRect, target: DOMRect): [number, number] {
  return [(target.left + target.right - base.left - base.right) / 2,
    (target.top + target.bottom - base.top - base.bottom) / 2];
}

// Bounding boxes already include translations. Keep only rotation and scale.
function orientation(style: CSSStyleDeclaration) {
  const pose = new DOMMatrix(style.transform === "none" ? undefined : style.transform);
  pose.e = pose.f = 0;
  return pose;
}

async function landImage(image: HTMLElement, target: HTMLElement, flight: KeyframeAnimationOptions,
  onLand?: (animation: Animation) => void) {
  // Capture an interrupted opening before measuring the untransformed image.
  const start = getComputedStyle(image).transform;
  cancelAnims(image);
  const pose = getComputedStyle(target);
  const base = image.getBoundingClientRect();
  const scale = Math.min(parseFloat(pose.width) / base.width, parseFloat(pose.height) / base.height);
  if (!Number.isFinite(scale) || scale <= 0) return;
  const end: Keyframe = {
    transform: new DOMMatrix().translate(...centerOffset(base, target.getBoundingClientRect()))
      .rotate(parseFloat(pose.rotate) || 0).multiply(orientation(pose)).scale(scale).toString(),
  };
  if (target.classList.contains("memory-print")) {
    // Shadows and corners scale with the image. Match their on-screen lengths at handoff.
    const unscale = (value: string) => value.replace(/(-?[\d.]+)px/g, (_, px) => `${Number(px) / scale}px`);
    if (pose.filter !== "none") end.filter = unscale(pose.filter);
    if (pose.boxShadow !== "none") {
      end.boxShadow = unscale(pose.boxShadow);
      end.borderRadius = unscale(pose.borderRadius);
    }
  }
  const animation = image.animate([{ transform: start }, end], { ...flight, fill: "forwards" });
  onLand?.(animation);
  await finished(animation);
}

type GalleryItem = { print: HTMLButtonElement; thumbnail: HTMLImageElement };

// Express the thumbnail's pose in the tilted print's local axes.
function thumbnailTransform({ print, thumbnail }: GalleryItem) {
  if (!thumbnail.isConnected || thumbnail.hidden) return null;
  const dest = thumbnail.getBoundingClientRect();
  if (!dest.width || !dest.height) return null;
  const base = print.getBoundingClientRect();
  const style = getComputedStyle(thumbnail);
  const tile = getComputedStyle(print);
  const width = parseFloat(style.width) / parseFloat(tile.width);
  const height = parseFloat(style.height) / parseFloat(tile.height);
  return new DOMMatrix().rotate(-parseFloat(tile.rotate) || 0)
    .translate(...centerOffset(base, dest)).multiply(orientation(style)).scale(width, height).toString();
}

function finished(animation: Animation) {
  return animation.finished.catch(() => undefined);
}

function cancelAnims(target: Element): void {
  for (const a of target.getAnimations?.() ?? []) a.cancel();
}

export function createEntryViewer(signal: AbortSignal, onReturn: (row: HTMLElement | null) => void): {
  open(row: HTMLElement, pointer: boolean, bias: number): void;
  isOpen: () => boolean;
} {
  const grid = el("div", "entry-gallery-grid");
  const gallery = el("div", "entry-gallery", grid);
  const focus = el("figure", "entry-focus");
  const credit = el("small", "entry-sticker-credit", "Sticker adaptation by Yi Zou");
  const svgNs = "http://www.w3.org/2000/svg";
  const closeSvg = document.createElementNS(svgNs, "svg");
  closeSvg.setAttribute("viewBox", "0 0 20 20");
  closeSvg.setAttribute("fill", "none");
  closeSvg.setAttribute("aria-hidden", "true");
  const closePath = document.createElementNS(svgNs, "path");
  closePath.setAttribute("d", "M4.5 4.5L15.5 15.5M15.5 4.5L4.5 15.5");
  closePath.setAttribute("stroke", "currentColor");
  closePath.setAttribute("stroke-width", "1.5");
  closePath.setAttribute("stroke-linecap", "round");
  closeSvg.append(closePath);
  const closeBtn = el("button", "memory-close", closeSvg);
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close viewer");
  const dialog = el("dialog", "entry-viewer", gallery, focus, closeBtn);
  dialog.setAttribute("aria-label", "Entry viewer");
  if (!signal.aborted) document.body.append(dialog);

  let activePrint: HTMLButtonElement | null = null;
  let trigger: HTMLElement | null = null;
  let originRow: HTMLElement | null = null;
  let originBias = 0;
  let layoutChanged = false;
  // A forced native close can interrupt a flight and allow an immediate reopen.
  let closing: symbol | undefined;
  let note = "";
  const flight = { duration: 0, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

  let items: GalleryItem[] = [];
  let singleSource: HTMLImageElement | undefined;
  let sticker: ReturnType<typeof focusSticker>;
  let stopCaption: (() => void) | undefined;

  const clearFocus = () => {
    stopCaption?.();
    stopCaption = undefined;
    sticker?.dispose();
    sticker = undefined;
    credit.remove();
    focus.replaceChildren();
  };

  const flyGallery = (pairs: GalleryItem[], returning = false) => {
    // Preserve an interrupted opening. Batch reads before starting any animation.
    const poses = pairs.map(({ print, thumbnail }) => {
      const style = returning && getComputedStyle(print);
      const large = style ? { transform: style.transform, scale: style.scale } : { transform: "none" };
      return { print, thumbnail, large };
    });
    if (returning) for (const { print } of pairs) cancelAnims(print);
    const frames = poses.map(item => {
      const transform = thumbnailTransform(item);
      // Neutralize hover scale at the thumbnail. Extra prints without a preview fade in place.
      const keys = transform ? [{ transform, scale: "1" }, item.large] : [{ opacity: 0 }, { opacity: 1 }];
      return { print: item.print, keys: returning ? keys.reverse() : keys };
    });
    const options = { ...flight, fill: returning ? "forwards" : "backwards" } as const;
    return frames.map(({ print, keys }) => print.animate(keys, options));
  };

  const openImage = (image: HTMLElement, origin?: DOMRect) => {
    if (!origin?.width || !origin.height || reduced()) return;
    const base = image.getBoundingClientRect();
    if (!base.width || !base.height) return;
    const scale = Math.min(origin.width / base.width, origin.height / base.height);
    const transform = new DOMMatrix().translate(...centerOffset(base, origin)).scale(scale).toString();
    image.animate([{ transform }, { transform: "none" }], { ...flight, fill: "backwards" });
  };

  const renderFocus = (src?: HTMLImageElement): HTMLElement | null => {
    clearFocus();
    const media = src && copyImg(src, true);
    const cap = src?.dataset.caption?.trim() || (src?.classList.contains("entry-sticker") ? src.alt.trim() : "");
    const nodes: Node[] = [];
    if (media) {
      if (media.alt.trim() === cap) media.alt = "";
      if (media.classList.contains("entry-sticker")) sticker = focusSticker(dialog, media, cap);
      nodes.push(sticker?.button ?? media);
    }
    const context = note ? el("p", "news-note", note) : null;
    if (cap) {
      const caption = el("figcaption", "", el("span", "", cap));
      if (context) caption.append(context);
      nodes.push(caption);
    } else if (context) nodes.push(context);
    focus.replaceChildren(...nodes);
    if (sticker) {
      focus.after(credit);
      if (cap) stopCaption = Sticker.observeCaption(focus);
    }
    return sticker?.button ?? media ?? null;
  };

  const resetViewer = (landing: HTMLElement | null = null): void => {
    if (!landing) originRow?.querySelector(".entry-preview.is-landing")?.classList.remove("is-landing", "is-visible");
    // Native close restores focus synchronously. Escape alone doesn't mean
    // the user switched from pointing to keyboard navigation.
    if (trigger && dialog.hasAttribute("data-pointer")) {
      const target = trigger;
      target.setAttribute("data-pointer-return", "");
      target.addEventListener("blur", () => target.removeAttribute("data-pointer-return"), { once: true, signal });
    }
    if (dialog.open) dialog.close();
    gallery.scrollTop = 0;
    dialog.classList.remove("is-closing", "is-landing");
    delete dialog.dataset.view;
    delete dialog.dataset.backdropReady;
    gallery.inert = false;
    grid.replaceChildren();
    clearFocus();
    clearWarmImages();
    activePrint = null;
    items = [];
    singleSource = undefined;
    originRow = null;
    closing = undefined;
    const target = trigger;
    trigger = null;
    target?.focus({ preventScroll: true });
    onReturn(landing);
  };

  const unavailable = () => {
    renderFocus();
    if (!note) focus.append(el("figcaption", "", el("span", "", "Image unavailable")));
    closeBtn.focus({ preventScroll: true });
  };

  function discardFailedPrints() {
    const lostSelection = activePrint?.disabled;
    items = items.filter(({ print }) => {
      if (!print.disabled) return true;
      print.remove();
      return false;
    });
    if (lostSelection) {
      activePrint = null;
      gallery.inert = false;
      closeBtn.setAttribute("aria-label", "Close viewer");
      clearFocus();
      dialog.dataset.view = "gallery";
      closeBtn.focus({ preventScroll: true });
    }
    if (items.length > 1) return;
    const survivor = items.pop();
    singleSource = survivor?.thumbnail;
    grid.replaceChildren();
    dialog.dataset.view = "focus";
    closeBtn.setAttribute("aria-label", "Close viewer");
    if (activePrint) {
      // The other image failed. Keep the selected face and its focus intact.
      activePrint = null;
      gallery.inert = false;
    } else if (survivor) {
      renderFocus(survivor.print.querySelector("img")!);
      (sticker?.button ?? closeBtn).focus({ preventScroll: true });
    } else unavailable();
  }

  // Images from the template load only after opening. Never leave a failed
  // print selectable or a blank focused image in the dialog.
  dialog.addEventListener("error", (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !dialog.open) return;
    if (img.dataset.fullSrc) {
      img.src = img.dataset.fullSrc;
      delete img.dataset.fullSrc;
      return;
    }
    const print = img.closest<HTMLButtonElement>(".memory-print");
    if (print) {
      // Removing a tile during a flight would shift the landing position.
      print.disabled = true;
      if (!closing) discardFailedPrints();
    } else if (!closing) unavailable();
  }, { capture: true, signal });

  const returnToGallery = async (print: HTMLButtonElement) => {
    const exit = closing;
    const image = focus.querySelector<HTMLElement>(".entry-focus-media");
    if (image && !reduced()) {
      // Restore the gallery during the flight, keeping the destination hidden until landing.
      dialog.dataset.view = "returning";
      await landImage(image, print, flight, sticker?.leave);
    }
    if (signal.aborted || !dialog.open || exit !== closing) return;
    gallery.inert = false;
    dialog.dataset.view = "gallery";
    print.classList.remove("is-source-hidden");
    clearFocus();
    activePrint = null;
    closing = undefined;
    closeBtn.setAttribute("aria-label", "Close viewer");
    if (items.some(item => item.print.disabled)) {
      discardFailedPrints();
      if (!items.length) return;
    }
    (print.disabled ? closeBtn : print).focus({ preventScroll: true });
  };

  const returnToEntry = async () => {
    const exit = closing;
    dialog.classList.add("is-closing");
    const row = originRow;
    let peek = row?.querySelector<HTMLElement>(".entry-preview");
    if (row && peek && layoutChanged && !placePreview(measureEntry(row), peek, originBias, true)) peek = null;
    if (!reduced()) {
      const hero = focus.querySelector<HTMLElement>(".entry-focus-media");
      const source = singleSource;
      if (peek && (items.length || (hero && source && peek.contains(source) && !source.hidden))) {
        dialog.classList.add("is-landing");
        peek.classList.add("is-instant", "is-visible", "is-landing");
        if (hero && source) await landImage(hero, source, flight, sticker?.leave);
        else await Promise.all(flyGallery(items, true).map(finished));
      } else {
        sticker?.leave();
        await Promise.all(dialog.getAnimations().map(finished));
      }
      if (exit !== closing) return;
      peek?.classList.remove("is-landing");
      peek?.classList.add("is-instant", "is-visible");
    }
    if (signal.aborted) {
      peek?.classList.remove("is-visible");
      return;
    }
    resetViewer(peek?.classList.contains("is-visible") ? row : null);
  };

  const stepOut = () => {
    if (!dialog.open || closing) return;
    closing = Symbol();
    return activePrint ? returnToGallery(activePrint) : returnToEntry();
  };

  const invalidateOrigin = () => { if (dialog.open) layoutChanged = true; };
  window.addEventListener("resize", invalidateOrigin, { signal });
  window.addEventListener("pagehide", () => {
    // Finish a pending dismissal before freezing. A return to the gallery
    // leaves the viewer open and has no thumbnail to hand back to the row.
    if (closing && !activePrint) resetViewer();
  }, { signal });
  document.fonts.addEventListener("loadingdone", invalidateOrigin, { signal });
  dialog.addEventListener("animationend", event => {
    // WebKit can report an empty pseudoElement for ::backdrop. The caption
    // uses the same fade but its event bubbles from a child of the dialog.
    if (event.target === dialog && event.animationName === "memory-paper-in" && dialog.open) {
      dialog.dataset.backdropReady = "";
    }
  }, { signal });
  dialog.addEventListener("pointerdown", () => dialog.setAttribute("data-pointer", ""), { signal });
  dialog.addEventListener("keydown", (event) => {
    if (["Tab", "Enter", " "].includes(event.key) || (event.defaultPrevented && event.target === sticker?.button)) {
      dialog.removeAttribute("data-pointer");
    }
  }, { signal });
  closeBtn.addEventListener("click", () => void stepOut(), { signal });
  dialog.addEventListener("cancel", (e) => {
    // Repeated Escape or Back can bypass preventDefault. Release the viewer
    // now, before another row can open, even if a previous exit is in flight.
    if (!e.cancelable) return resetViewer();
    e.preventDefault();
    void stepOut();
  }, { signal });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || e.target === gallery || e.target === grid) void stepOut();
  }, { signal });
  grid.addEventListener("click", (e) => {
    if (dialog.dataset.view === "focus" || closing || activePrint) return;
    const print = (e.target as Element).closest<HTMLButtonElement>(".memory-print");
    const srcImg = print?.querySelector<HTMLImageElement>("img");
    if (!print || !srcImg) return;
    const fromRect = srcImg.getBoundingClientRect();
    activePrint = print;
    print.classList.add("is-source-hidden");
    gallery.inert = true;
    const media = renderFocus(srcImg);
    dialog.dataset.view = "focus";
    closeBtn.setAttribute("aria-label", "Back to gallery");
    (sticker?.button ?? closeBtn).focus({ preventScroll: true });
    if (media) openImage(media, fromRect);
  }, { signal });
  signal.addEventListener("abort", () => {
    clearFocus();
    clearWarmImages();
    if (dialog.open) dialog.close();
    dialog.remove();
  }, { once: true });

  const open = (row: HTMLElement, pointer: boolean, bias: number): void => {
    if (signal.aborted || dialog.open || closing) return;
    flight.duration = Number(getComputedStyle(dialog).getPropertyValue("--entry-flight-ms"));
    dialog.toggleAttribute("data-pointer", pointer);
    const imgs = [
      ...row.querySelectorAll<HTMLImageElement>(".entry-preview img"),
      ...Array.from(row.querySelector<HTMLTemplateElement>("template.entry-media")?.content.querySelectorAll<HTMLImageElement>("img") ?? []),
    ].filter((img) => img.dataset.fullSrc || !img.isConnected ||
      (!img.hidden && (!img.src || !img.complete || img.naturalWidth > 0)));
    note = row.querySelector(".news-note")?.textContent?.trim() || "";
    if (!imgs.length && !note) return;

    originRow = row.querySelector(".entry-preview.is-visible img:not([hidden])") ? row : null;
    originBias = bias;
    layoutChanged = false;
    trigger = row.querySelector<HTMLElement>(".entry-trigger");
    trigger?.focus({ preventScroll: true });

    closeBtn.setAttribute("aria-label", "Close viewer");

    if (imgs.length <= 1) {
      singleSource = imgs[0];
      const origin = originRow && singleSource?.isConnected ? singleSource.getBoundingClientRect() : undefined;
      const media = renderFocus(singleSource);
      dialog.dataset.view = "focus";
      dialog.showModal();
      if (media) openImage(media, origin);
      return;
    }

    items = imgs.map((thumbnail, i) => {
      const print = el("button", "memory-print", copyImg(thumbnail));
      print.type = "button";
      print.setAttribute("aria-label", thumbnail.dataset.caption?.trim() || thumbnail.alt.trim() || `View image ${i + 1}`);
      return { print, thumbnail };
    });
    grid.replaceChildren(...items.map(item => item.print));
    dialog.dataset.view = "gallery";
    dialog.showModal();
    // Opening the pair is an explicit request to inspect the prints. Avoid
    // downloading the large certificate for a passing hover over its row.
    if (grid.querySelector(".entry-certificate")) grid.querySelectorAll("img").forEach(warmPrint);
    if (originRow && !reduced()) flyGallery(items);
  };

  return { open, isOpen: () => dialog.open };
}
