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
  img.className = cls;
  if (src.classList.contains("entry-sticker")) img.classList.add("entry-sticker");
  return img;
}

const reduced = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

const FLIGHT = { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

function stickerLanding(image: HTMLImageElement, sticker: HTMLImageElement): string {
  const from = image.getBoundingClientRect();
  const to = sticker.getBoundingClientRect();
  const dx = to.left + (to.width - from.width) / 2 - from.left;
  const dy = to.top + (to.height - from.height) / 2 - from.top;
  // Rotation enlarges the bounding box. Scale from the unrotated CSS size instead.
  const pose = getComputedStyle(sticker);
  const scale = Math.min(parseFloat(pose.width) / from.width, parseFloat(pose.height) / from.height);
  const tilt = pose.transform === "none" ? "" : pose.transform;
  return `translate(${dx}px, ${dy}px) scale(${scale}) ${tilt}`;
}

function flip(
  target: HTMLElement,
  from: DOMRect | null,
  to: DOMRect | null,
  reverse = false,
): Animation | null {
  if (reduced() || !from || !to || !from.width || !from.height || !to.width || !to.height) return null;
  const base = reverse ? from : to;
  const other = reverse ? to : from;
  const dx = other.left + other.width / 2 - (base.left + base.width / 2);
  const dy = other.top + other.height / 2 - (base.top + base.height / 2);
  const scale = Math.min(other.width / base.width, other.height / base.height);
  const delta = `translate(${dx}px, ${dy}px) scale(${scale})`;
  const rest = getComputedStyle(target).transform;
  return target.animate(
    reverse ? [{ transform: rest }, { transform: delta }] : [{ transform: delta }, { transform: rest }],
    { ...FLIGHT, fill: reverse ? "forwards" : "backwards" },
  );
}

function cancelAnims(target: Element): void {
  for (const a of target.getAnimations?.() ?? []) a.cancel();
}

export function createEntryViewer(signal: AbortSignal, onReturn: (row: HTMLElement) => void): {
  open(row: HTMLElement, pointer?: boolean): void;
  isOpen: () => boolean;
} {
  const grid = el("div", "entry-gallery-grid");
  const gallery = el("div", "entry-gallery", grid);
  const focus = el("figure", "entry-focus");
  const svgNs = "http://www.w3.org/2000/svg";
  const closeSvg = document.createElementNS(svgNs, "svg");
  closeSvg.setAttribute("viewBox", "0 0 20 20");
  closeSvg.setAttribute("width", "20");
  closeSvg.setAttribute("height", "20");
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
  let closing = false;
  let note = "";

  const renderFocus = (src?: HTMLImageElement): HTMLImageElement | null => {
    const nodes: Node[] = [];
    let media: HTMLImageElement | null = null;
    if (src) {
      media = copyImg(src, "entry-focus-media");
      nodes.push(media);
      const cap = src.dataset.caption?.trim() || (src.classList.contains("entry-sticker") ? src.alt.trim() : "");
      if (cap) nodes.push(el("figcaption", "", cap));
    }
    if (note) nodes.push(el("p", "news-note", note));
    focus.replaceChildren(...nodes);
    return media;
  };

  const reset = (): void => {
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

  const stepOut = async (): Promise<void> => {
    if (!dialog.open || closing) return;
    if (activePrint) {
      closing = true;
      const print = activePrint;
      const focusImg = focus.querySelector<HTMLImageElement>("img.entry-focus-media");
      const targetEl = print.querySelector<HTMLImageElement>("img") ?? print;
      if (focusImg && !reduced()) {
        cancelAnims(focusImg);
        await flip(focusImg, focusImg.getBoundingClientRect(), targetEl.getBoundingClientRect(), true)?.finished.catch(
          () => undefined,
        );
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
      return;
    }
    closing = true;
    dialog.classList.add("is-closing");
    const row = originRow;
    const peek = row?.querySelector<HTMLElement>(".entry-preview");
    const sticker = peek?.querySelector<HTMLImageElement>("img.entry-sticker:not([hidden])");
    const hero = focus.querySelector<HTMLImageElement>("img.entry-sticker");
    if (!reduced() && peek && sticker && hero) {
      // The flying sticker stays opaque until the real thumbnail replaces it.
      dialog.classList.add("is-landing");
      peek.classList.add("is-instant", "is-landing");
      const start = getComputedStyle(hero).transform;
      cancelAnims(hero);
      const flight = hero.animate([{ transform: start }, { transform: stickerLanding(hero, sticker) }],
        { ...FLIGHT, fill: "forwards" });
      await flight.finished.catch(() => undefined);
      peek.classList.remove("is-landing");
      if (!signal.aborted) peek.classList.add("is-visible");
    } else if (!reduced()) {
      // Restore the actual thumbnail under the dialog as its backdrop starts fading.
      // Measure it at rest, even if the pointer enlarged it on the way in.
      peek?.classList.add("is-instant", "is-visible");
      peek?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.60 }, { opacity: 1, offset: 0.72 }, { opacity: 1 }],
        { duration: FLIGHT.duration });
      const originRect = peek?.querySelector("img:not([hidden])")?.getBoundingClientRect() ?? null;
      if (dialog.dataset.view === "focus") {
        const focusImg = focus.querySelector<HTMLImageElement>("img.entry-focus-media");
        if (focusImg) {
          cancelAnims(focusImg);
          flip(focusImg, focusImg.getBoundingClientRect(), originRect, true);
        }
      } else {
        for (const p of grid.querySelectorAll<HTMLElement>(".memory-print")) {
          cancelAnims(p);
          flip(p, p.getBoundingClientRect(), originRect, true);
        }
      }
      const anims = dialog.getAnimations?.({ subtree: true }) ?? [];
      await Promise.all(anims.map((a) => a.finished.catch(() => undefined)));
    }
    if (signal.aborted) {
      peek?.classList.remove("is-visible");
      return;
    }
    reset();
    if (row && peek?.classList.contains("is-visible")) onReturn(row);
  };

  dialog.addEventListener("keydown", () => dialog.removeAttribute("data-pointer"), { signal });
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
    if (media) flip(media, fromRect, media.getBoundingClientRect());
  }, { signal });
  signal.addEventListener("abort", () => {
    if (dialog.open) dialog.close();
    dialog.remove();
  }, { once: true });

  const open = (row: HTMLElement, pointer = false): void => {
    if (signal.aborted || dialog.open || closing) return;
    dialog.toggleAttribute("data-pointer", pointer);
    const imgs = [
      ...row.querySelectorAll<HTMLImageElement>(".entry-preview img"),
      ...Array.from(row.querySelector<HTMLTemplateElement>("template.entry-media")?.content.querySelectorAll<HTMLImageElement>("img") ?? []),
    ];
    note = row.querySelector(".news-note")?.textContent?.trim() || "";
    if (!imgs.length && !note) return;

    const originRect = row.querySelector<HTMLImageElement>(".entry-preview.is-visible img:not([hidden])")?.getBoundingClientRect() ?? null;
    originRow = originRect ? row : null;
    trigger = row.querySelector<HTMLElement>(".entry-trigger");
    trigger?.focus({ preventScroll: true });

    closeBtn.setAttribute("aria-label", "Close viewer");

    if (imgs.length <= 1) {
      grid.replaceChildren();
      const media = renderFocus(imgs[0]);
      dialog.dataset.view = "focus";
      dialog.showModal();
      if (media) flip(media, originRect, media.getBoundingClientRect());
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
    for (const p of prints) flip(p, originRect, p.getBoundingClientRect());
  };

  return { open, isOpen: () => dialog.open };
}
