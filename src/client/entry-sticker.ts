import { STICKER_PRINTS } from "../../js/sticker-prints.js";
import "../../tools/sticker/js/caption.js";
import { takeImage, warmImage } from "./preview-images";
import type { createStickerStage, Press } from "./sticker-view";

declare const Sticker: {
  mountCaption(element: HTMLSpanElement, id: string, artwork: string): {
    onFace(back: boolean): void;
    destroy(): void;
  };
};

type Stage = ReturnType<typeof createStickerStage>;
let stage: Stage | undefined;

function stickerSource(image: HTMLImageElement) {
  const url = new URL(image.src, document.baseURI);
  const print = STICKER_PRINTS.find(({ name }) => url.pathname === `/files/generated/logos/${name}.webp`);
  if (!print || url.origin !== location.origin) return;
  url.pathname = url.pathname.replace(/\.webp$/, ".material.webp");
  return { print, src: url.href };
}

export function warmPrint(image: HTMLImageElement) {
  if (image.classList.contains("entry-sticker")) {
    const source = stickerSource(image);
    if (source) warmImage(source.src);
  } else if (image.dataset.fullSrc) warmImage(image.dataset.fullSrc);
}

export function focusSticker(viewer: HTMLDialogElement, image: HTMLImageElement, caption: string) {
  const source = stickerSource(image);
  if (!source) return;
  const { print, src } = source;
  const label = document.createElement("span");
  const description = Sticker.mountCaption(label, print.id, caption);
  if ("popover" in HTMLElement.prototype && !("interestForElement" in HTMLButtonElement.prototype)) {
    void import("interestfor").catch(() => {});
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "entry-focus-media entry-sticker-turn";
  button.setAttribute("aria-label", `Flip ${caption || "sticker"}`);
  button.setAttribute("aria-description", `Front: embossed paper. Back: ${print.finish}.`);
  button.setAttribute("aria-pressed", "false");
  button.setAttribute("aria-busy", "true");
  image.classList.remove("entry-focus-media");
  image.width = 400;
  image.height = print.height;
  button.append(image);

  // A tap can arrive while a cold request is in flight. Respect the last
  // requested face, without replaying a sequence of taps after loading.
  const pending = new AbortController();
  const { signal } = pending;
  let queued = false, instant = false, press: Press | undefined;
  button.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
    button.setPointerCapture(e.pointerId);
  }, { signal });
  button.addEventListener("pointermove", e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press.dragged = true;
  }, { signal, passive: true });
  button.addEventListener("click", e => {
    if (e.detail && press?.dragged) return;
    queued = !queued;
    instant = !e.detail;
  }, { signal });

  const map = takeImage(src);
  let sheet: ReturnType<Stage["mount"]> | undefined;
  Promise.all([import("./sticker-view"), map.decode(), image.decode()]).then(async ([runtime]) => {
    if (signal.aborted || !button.isConnected) return;
    stage ??= runtime.createStickerStage();
    const sample = await stage.prepare(print, map, signal);
    if (!sample || signal.aborted) return;
    sheet = stage.mount(viewer, button, sample, description.onFace, press);
    pending.abort();
    map.removeAttribute("src");
    button.removeAttribute("aria-busy");
    if (queued) sheet.flip(instant);
  }).catch(() => {
    if (signal.aborted) return;
    pending.abort();
    // The paper WebP remains visible, with the original caption and close path.
    button.removeAttribute("aria-busy");
    button.removeAttribute("aria-pressed");
    button.removeAttribute("aria-description");
    button.setAttribute("aria-label", image.alt || caption);
    if (button === document.activeElement) viewer.querySelector<HTMLButtonElement>(".memory-close")?.focus({ preventScroll: true });
    button.disabled = true;
  });

  function cancelPending() {
    pending.abort();
    map.removeAttribute("src");
  }
  return {
    button, label,
    leave(animation?: Animation) {
      description.destroy();
      cancelPending();
      sheet?.leave(animation);
    },
    dispose() {
      description.destroy();
      cancelPending();
      sheet?.destroy();
    },
  };
}
