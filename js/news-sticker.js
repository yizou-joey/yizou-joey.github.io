// Stationary artwork for desktop scrolling; inline images remain the fallback.
export function createNewsSticker({ shell, region, list, reducedMotionMedia, getActiveItemIndex }) {
  const document = shell?.ownerDocument;
  const window = document?.defaultView;
  if (!window) return { start() {}, sync() {}, destroy() {} };
  const getComputedStyle = (element) => window.getComputedStyle(element);
  let disposed = false;
  const listeners = [];
  const linkFrames = new Set();
  const listen = (target, type, callback, options) => {
    const guarded = (event) => {
      if (!disposed) callback(event);
    };
    target.addEventListener(type, guarded, options);
    listeners.push(() => target.removeEventListener(type, guarded, options));
  };
  const hadStationarySticker = shell.classList.contains("has-stationary-sticker");
  const hadKeyboardMotion = shell.classList.contains("has-keyboard-motion");
  const stage = document.createElement("div");
  stage.className = "news-sticker-stage news-mascot-column";
  stage.hidden = true;
  shell.append(stage);
  let enabled = false;
  let currentIndex = -1;
  let targetIndex = -1;
  let revision = 0;
  let primaryAnimation = null;
  let opacityAnimation = null;
  let timer = 0;
  let keyboardMode = false;
  let lastScrollTop = region.scrollTop;
  let phase = "idle";
  const hoverMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
  // easeOutBack from easings.net / postcss-easings: one continuous overshoot.
  const EASE_REBOUND = "cubic-bezier(0.34, 1.56, 0.64, 1)";
  const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

  const imageAt = (index) => list.children[index]?.querySelector(".news-mascot-sticker");
  const landingTransform = (image) => getComputedStyle(image).getPropertyValue(
    stage.classList.contains("is-venue-hover") ? "--news-sticker-link" : "--news-sticker-rest"
  ).trim();
  const trackEntry = (motion) => {
    primaryAnimation = motion;
    motion.finished.then(() => {
      if (disposed || primaryAnimation !== motion) return;
      primaryAnimation = null;
      phase = "idle";
      targetIndex = -1;
    }).catch(() => {});
  };
  const trackTransform = (image, frames, duration, easing) => {
    trackEntry(image.animate(frames, { duration, easing }));
  };
  const setKeyboardMode = (value) => {
    keyboardMode = value;
    shell.classList.toggle("has-keyboard-motion", value);
  };
  const retarget = () => {
    const image = stage.firstElementChild;
    if (!image) return;
    const from = getComputedStyle(image).transform;
    primaryAnimation?.cancel();
    if (keyboardMode) {
      opacityAnimation?.cancel();
      primaryAnimation = null;
      phase = "idle";
      targetIndex = -1;
      return;
    }
    trackTransform(image, [{ transform: from }, { transform: landingTransform(image) }], 160, EASE_OUT);
  };
  const updateLink = () => {
    if (disposed) return;
    const item = list.children[currentIndex];
    const active = Boolean(item?.querySelector(".news-venue-link:focus-visible") ||
      (hoverMedia.matches && item?.querySelector(".news-venue-link:hover")));
    const changed = stage.classList.contains("is-venue-hover") !== active;
    stage.classList.toggle("is-venue-hover", active);
    if (changed && phase === "enter" && !reducedMotionMedia.matches) retarget();
  };
  const cancel = () => {
    revision++;
    window.clearTimeout(timer);
    primaryAnimation?.cancel();
    opacityAnimation?.cancel();
    opacityAnimation = null;
    primaryAnimation = null;
    targetIndex = -1;
    phase = "idle";
  };
  const images = new Map();
  const copy = (index) => {
    if (!images.has(index)) {
      const image = imageAt(index)?.cloneNode();
      if (image) image.loading = "eager";
      images.set(index, image);
    }
    return images.get(index);
  };
  const replace = (index, image) => {
    stage.replaceChildren();
    if (image) stage.append(image);
    currentIndex = index;
    stage.hidden = false;
    shell.classList.add("has-stationary-sticker");
    updateLink();
  };
  const swap = async (index, animate = true) => {
    if (disposed || !enabled || index === targetIndex || (index === currentIndex && targetIndex === -1)) return;
    cancel();
    targetIndex = index;
    const token = revision;
    const nextImage = copy(index);
    // Keep the inline fallback or current sticker visible until the replacement is ready.
    try {
      if (nextImage) await nextImage.decode();
    } catch {
      if (token === revision) targetIndex = -1;
      return;
    }
    if (disposed || token !== revision || !enabled) return;
    if (keyboardMode || !animate) {
      replace(index, nextImage);
      targetIndex = -1;
      return;
    }
    const oldImage = stage.firstElementChild;
    const styles = oldImage && getComputedStyle(oldImage);
    const from = styles && (reducedMotionMedia.matches
      ? { opacity: styles.opacity }
      : { opacity: styles.opacity, transform: styles.transform });
    if (oldImage) {
      phase = "exit";
      primaryAnimation = oldImage.animate([from, { ...from, opacity: 0 }], {
        duration: 100, easing: EASE_OUT, fill: "forwards",
      });
      await primaryAnimation.finished.catch(() => {});
    }
    if (disposed || token !== revision || !enabled) return;
    primaryAnimation?.cancel();
    replace(index, nextImage);
    if (!nextImage) {
      primaryAnimation = null;
      phase = "idle";
      targetIndex = -1;
      return;
    }
    phase = "enter";
    // Opacity has no overshoot; the transform follows a single continuous curve.
    opacityAnimation = nextImage.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 125, easing: EASE_OUT,
    });
    if (reducedMotionMedia.matches) {
      trackEntry(opacityAnimation);
    } else {
      trackTransform(nextImage, [
        { transform: "rotate(-8deg) scale(0.94) translateY(0)" },
        { transform: landingTransform(nextImage) },
      ], 250, EASE_REBOUND);
    }
  };
  const settle = () => {
    window.clearTimeout(timer);
    if (disposed || !enabled) return;
    swap(getActiveItemIndex());
  };
  listen(region, "scroll", () => {
    if (!enabled || region.scrollTop === lastScrollTop) return;
    lastScrollTop = region.scrollTop;
    window.clearTimeout(timer);
    // Manual scrolling keeps the old sticker visible until a destination is known.
    timer = window.setTimeout(settle, 80);
  }, { passive: true });
  listen(region, "scrollend", settle);
  listen(shell, "keydown", () => {
    setKeyboardMode(true);
  });
  listen(shell, "pointerdown", () => {
    setKeyboardMode(false);
  });
  listen(region, "wheel", () => {
    setKeyboardMode(false);
  }, { passive: true });
  listen(list, "pointerover", () => {
    if (!hoverMedia.matches) return;
    setKeyboardMode(false);
  });
  for (const event of ["pointerover", "pointerout", "focusin", "focusout", "keyup"]) {
    listen(list, event, () => {
      const frame = window.requestAnimationFrame(() => {
        linkFrames.delete(frame);
        updateLink();
      });
      linkFrames.add(frame);
    });
  }
  listen(hoverMedia, "change", updateLink);
  listen(reducedMotionMedia, "change", () => {
    const index = targetIndex === -1 ? getActiveItemIndex() : targetIndex;
    cancel();
    if (enabled) {
      currentIndex = -1;
      swap(index, false);
    }
  });
  return {
    start(index) {
      if (disposed || !enabled || !Number.isInteger(index) || index < 0 || index >= list.children.length) return;
      swap(index);
    },
    sync() {
      if (disposed) return;
      lastScrollTop = region.scrollTop;
      enabled = region.classList.contains("is-scrollable");
      if (enabled) {
        stage.style.blockSize = `${list.children[0]?.getBoundingClientRect().height || 0}px`;
        const index = getActiveItemIndex();
        if (index === currentIndex) {
          if (targetIndex !== -1 && targetIndex !== index) cancel();
          updateLink();
        } else {
          swap(index, false);
        }
      } else {
        cancel();
        shell.classList.remove("has-stationary-sticker");
        stage.hidden = true;
        stage.replaceChildren();
        currentIndex = -1;
      }
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      enabled = false;
      cancel();
      listeners.splice(0).forEach((remove) => remove());
      linkFrames.forEach((frame) => window.cancelAnimationFrame(frame));
      linkFrames.clear();
      stage.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
      stage.remove();
      images.clear();
      shell.classList.toggle("has-stationary-sticker", hadStationarySticker);
      shell.classList.toggle("has-keyboard-motion", hadKeyboardMotion);
    },
  };
}
