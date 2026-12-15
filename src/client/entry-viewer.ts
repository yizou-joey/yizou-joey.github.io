import { measureEntry, placePreview } from "./entry-preview-layout";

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

function copyImg(src: HTMLImageElement, cls = ""): HTMLImageElement {
  const img = src.cloneNode(false) as HTMLImageElement;
  img.hidden = false;
  img.removeAttribute("width");
  img.removeAttribute("height");
  img.loading = "eager";
  if (!img.src && src.dataset.previewSrc) img.src = src.dataset.previewSrc;
  const full = src.dataset.fullSrc;
  if (full && src.naturalWidth) {
    // Keep the thumbnail in the flight until the original is ready. Failed
    // upgrades leave the usable image intact, and detached views stay inert.
    const original = new Image();
    original.src = full;
    original.decode().then(() => {
      if (!img.isConnected) return;
      img.src = original.src;
      delete img.dataset.fullSrc;
    }, () => {});
  } else if (full) {
    img.src = full;
    delete img.dataset.fullSrc;
  }
  img.className = cls;
  if (src.classList.contains("entry-sticker")) img.classList.add("entry-sticker");
  return img;
}

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

function delta(base: DOMRect, other: DOMRect, width = other.width, height = other.height) {
  const x = other.left - base.left + (other.width - base.width) / 2;
  const y = other.top - base.top + (other.height - base.height) / 2;
  return `translate(${x}px, ${y}px) scale(${Math.min(width / base.width, height / base.height)})`;
}

function stickerLanding(image: HTMLImageElement, sticker: HTMLImageElement): string {
  // Rotation enlarges the bounding box. Use its center but the unrotated CSS size.
  const pose = getComputedStyle(sticker);
  const move = delta(image.getBoundingClientRect(), sticker.getBoundingClientRect(),
    parseFloat(pose.width), parseFloat(pose.height));
  return pose.transform === "none" ? move : `${move} ${pose.transform}`;
}

// Read every resting pose before starting any animation in the grid.
function flip(targets: HTMLElement[], origin: DOMRect | null, flight: KeyframeAnimationOptions, reverse = false) {
  if (!origin?.width || !origin.height || reduced()) return [];
  const poses = targets.map((target) => ({
    target, rect: target.getBoundingClientRect(), rest: getComputedStyle(target).transform,
  }));
  const animations: Animation[] = [];
  for (const { target, rect, rest } of poses) {
    if (!rect.width || !rect.height) continue;
    const move = delta(rect, origin);
    animations.push(target.animate(
      reverse ? [{ transform: rest }, { transform: move }] : [{ transform: move }, { transform: rest }],
      { ...flight, fill: reverse ? "forwards" : "backwards" },
    ));
  }
  return animations;
}

function finished(animation: Animation) {
  return animation.finished.catch(() => undefined);
}

function cancelAnims(target: Element): void {
  for (const a of target.getAnimations?.() ?? []) a.cancel();
}

export function createEntryViewer(signal: AbortSignal, onReturn: (row: HTMLElement) => void): {
  open(row: HTMLElement, pointer: boolean, bias: number): void;
  isOpen: () => boolean;
} {
  const grid = el("div", "entry-gallery-grid");
  const gallery = el("div", "entry-gallery", grid);
  const focus = el("figure", "entry-focus");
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
  let closing = false;
  let note = "";
  const flight = { duration: 0, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

  const renderFocus = (src?: HTMLImageElement): HTMLImageElement | null => {
    const media = src && copyImg(src, "entry-focus-media");
    const cap = src?.dataset.caption?.trim() || (src?.classList.contains("entry-sticker") ? src.alt.trim() : "");
    const nodes: Node[] = [];
    if (media) {
      if (media.alt.trim() === cap) media.alt = "";
      nodes.push(media);
    }
    const context = note ? el("p", "news-note", note) : null;
    if (cap) {
      const caption = el("figcaption", "", el("span", "", cap));
      if (context) caption.append(context);
      nodes.push(caption);
    } else if (context) nodes.push(context);
    focus.replaceChildren(...nodes);
    return media ?? null;
  };

  const resetViewer = (): void => {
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
    gallery.inert = false;
    grid.replaceChildren();
    focus.replaceChildren();
    activePrint = null;
    originRow = null;
    closing = false;
    const target = trigger;
    trigger = null;
    target?.focus({ preventScroll: true });
  };

  // Images from the template load only after opening. Never leave a failed
  // print selectable or a blank focused image in the dialog.
  dialog.addEventListener("error", (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !dialog.open || closing) return;
    const print = img.closest(".memory-print");
    if (print) {
      if (print === activePrint) {
        activePrint = null;
        gallery.inert = false;
        closeBtn.setAttribute("aria-label", "Close viewer");
        focus.replaceChildren();
        dialog.dataset.view = "gallery";
      }
      print.remove();
      if (activePrint || grid.childElementCount > 1) return;
      const remaining = grid.querySelector("img");
      grid.replaceChildren();
      dialog.dataset.view = "focus";
      closeBtn.focus({ preventScroll: true });
      if (remaining) {
        renderFocus(remaining);
        return;
      }
    }
    renderFocus();
    if (!note) focus.append(el("figcaption", "", el("span", "", "Image unavailable")));
  }, { capture: true, signal });

  const returnToGallery = async (print: HTMLButtonElement) => {
    const image = focus.querySelector("img");
    if (image && !reduced()) {
      cancelAnims(image);
      const target = print.querySelector("img") ?? print;
      await Promise.all(flip([image], target.getBoundingClientRect(), flight, true).map(finished));
    }
    if (signal.aborted || !dialog.open) return;
    gallery.inert = false;
    dialog.dataset.view = "gallery";
    print.classList.remove("is-source-hidden");
    focus.replaceChildren();
    activePrint = null;
    closing = false;
    closeBtn.setAttribute("aria-label", "Close viewer");
    print.focus({ preventScroll: true });
  };

  const animateStickerReturn = async (peek: HTMLElement, hero: HTMLImageElement, sticker: HTMLImageElement) => {
    // Keep a single opaque layer until the thumbnail replaces it in the same frame.
    dialog.classList.add("is-landing");
    peek.classList.add("is-instant", "is-landing");
    const start = getComputedStyle(hero).transform;
    cancelAnims(hero);
    await finished(hero.animate([{ transform: start }, { transform: stickerLanding(hero, sticker) }],
      { ...flight, fill: "forwards" }));
    peek.classList.remove("is-landing");
    if (!signal.aborted) peek.classList.add("is-visible");
  };

  const animatePhotoReturn = async (peek?: HTMLElement | null) => {
    peek?.classList.add("is-instant", "is-visible");
    const targets = dialog.dataset.view === "focus"
      ? Array.from(focus.querySelectorAll("img"))
      : Array.from(grid.querySelectorAll<HTMLElement>(".memory-print"));
    targets.forEach(cancelAnims);
    const origin = peek?.querySelector("img:not([hidden])")?.getBoundingClientRect() ?? null;
    const exits = flip(targets, origin, flight, true);
    if (peek) exits.push(peek.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.60 }, { opacity: 1, offset: 0.72 }, { opacity: 1 }],
      { duration: flight.duration },
    ));
    // Only the closing paper and flights own dismissal, not animations inside captions.
    exits.push(...dialog.getAnimations().filter((a) => a instanceof CSSAnimation && a.animationName === "memory-viewer-out"));
    await Promise.all(exits.map(finished));
  };

  const returnToEntry = async () => {
    dialog.classList.add("is-closing");
    let row = originRow;
    if (row && layoutChanged) {
      const preview = row.querySelector<HTMLElement>(".entry-preview");
      if (!preview || !placePreview(measureEntry(row), preview, originBias, true)) row = null;
    }
    const peek = row?.querySelector<HTMLElement>(".entry-preview");
    if (!reduced()) {
      const sticker = peek?.querySelector<HTMLImageElement>("img.entry-sticker:not([hidden])");
      const hero = focus.querySelector<HTMLImageElement>("img.entry-sticker");
      if (peek && sticker && hero) await animateStickerReturn(peek, hero, sticker);
      else await animatePhotoReturn(peek);
    }
    if (signal.aborted) {
      peek?.classList.remove("is-visible");
      return;
    }
    resetViewer();
    if (row && peek?.classList.contains("is-visible")) onReturn(row);
  };

  const stepOut = () => {
    if (!dialog.open || closing) return;
    closing = true;
    return activePrint ? returnToGallery(activePrint) : returnToEntry();
  };

  const invalidateOrigin = () => { if (dialog.open) layoutChanged = true; };
  window.addEventListener("resize", invalidateOrigin, { signal });
  document.fonts.addEventListener("loadingdone", invalidateOrigin, { signal });
  dialog.addEventListener("pointerdown", () => dialog.setAttribute("data-pointer", ""), { signal });
  dialog.addEventListener("keydown", (event) => {
    if (["Tab", "Enter", " "].includes(event.key)) dialog.removeAttribute("data-pointer");
  }, { signal });
  closeBtn.addEventListener("click", () => void stepOut(), { signal });
  dialog.addEventListener("cancel", (e) => {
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
    closeBtn.focus({ preventScroll: true });
    if (media) flip([media], fromRect, flight);
  }, { signal });
  signal.addEventListener("abort", () => {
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

    const originRect = row.querySelector<HTMLImageElement>(".entry-preview.is-visible img:not([hidden])")?.getBoundingClientRect() ?? null;
    originRow = originRect ? row : null;
    originBias = bias;
    layoutChanged = false;
    trigger = row.querySelector<HTMLElement>(".entry-trigger");
    trigger?.focus({ preventScroll: true });

    closeBtn.setAttribute("aria-label", "Close viewer");

    if (imgs.length <= 1) {
      grid.replaceChildren();
      const media = renderFocus(imgs[0]);
      dialog.dataset.view = "focus";
      dialog.showModal();
      if (media) flip([media], originRect, flight);
      return;
    }

    focus.replaceChildren();
    gallery.inert = false;
    const prints = imgs.map((src, i) => {
      const btn = el("button", "memory-print", copyImg(src));
      btn.type = "button";
      btn.setAttribute("aria-label", src.dataset.caption?.trim() || src.alt.trim() || `View image ${i + 1}`);
      return btn;
    });
    grid.replaceChildren(...prints);
    dialog.dataset.view = "gallery";
    dialog.showModal();
    flip(prints, originRect, flight);
  };

  return { open, isOpen: () => dialog.open };
}
