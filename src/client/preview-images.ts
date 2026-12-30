import { canWarmPreviews } from "@site/components/shared/preview-loading";

// A sticker and a certificate can share the same gallery. Keep at most that
// pair, including in-flight requests, and hand each Image to its actual viewer.
const pending = new Map<string, HTMLImageElement>();

export function warmImage(src: string) {
  if (!canWarmPreviews()) return;
  const url = new URL(src, document.baseURI);
  if (url.origin !== location.origin || pending.has(url.href)) return;
  if (pending.size === 2) {
    const oldest = pending.keys().next().value!;
    pending.get(oldest)?.removeAttribute("src");
    pending.delete(oldest);
  }
  const image = new Image();
  image.fetchPriority = "low";
  image.decoding = "async";
  image.src = url.href;
  pending.set(url.href, image);
}

export function takeImage(src: string) {
  const key = new URL(src, document.baseURI).href;
  const warm = pending.get(key);
  pending.delete(key);
  if (warm && (!warm.complete || warm.naturalWidth)) return warm;
  const image = new Image();
  image.src = key;
  return image;
}

export function clearWarmImages() {
  for (const image of pending.values()) image.removeAttribute("src");
  pending.clear();
}
