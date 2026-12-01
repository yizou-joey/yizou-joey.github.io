import { createNewsSticker } from "./news-sticker.js";

// Keep in sync with the profile layout's font-relative breakpoint.
const DESKTOP_QUERY = "(min-width: 56.25em)";
const MOBILE_VISIBLE_ITEMS = 2;
const SCROLL_END_TOLERANCE = 2;

// A layout can host several panels. Each reserves only its own bottom edge;
// releasing one reservation must not clear another panel's desktop space.
const layoutReservations = new WeakMap();
function reserveLayoutSpace(layout) {
  let state = layoutReservations.get(layout);
  if (!state) {
    state = {
      sizes: new Map(),
      value: layout.style.getPropertyValue("min-block-size"),
      priority: layout.style.getPropertyPriority("min-block-size"),
      hadStyle: layout.hasAttribute("style"),
    };
    layoutReservations.set(layout, state);
  }
  const owner = {};
  state.sizes.set(owner, 0);
  const apply = () => {
    const size = Math.max(0, ...state.sizes.values());
    if (size) layout.style.setProperty("min-block-size", `${size}px`);
    else if (state.value) layout.style.setProperty("min-block-size", state.value, state.priority);
    else layout.style.removeProperty("min-block-size");
    if (!state.hadStyle && !layout.style.length && layout.hasAttribute("style")) {
      layout.removeAttribute("style");
    }
  };
  return {
    set(size) {
      state.sizes.set(owner, size);
      apply();
    },
    release() {
      state.sizes.delete(owner);
      apply();
      if (!state.sizes.size) layoutReservations.delete(layout);
    },
  };
}

/**
 * Enhance one static news panel. The root may be the panel or its ancestor;
 * desktop measurements use the panel's enclosing profile layout and main column.
 * @param {Document | Element | DocumentFragment | null} root Explicit panel or ancestor.
 * @returns {() => void}
 */
export function initializeNewsScroll(root) {
  const document = root?.ownerDocument || (root?.nodeType === 9 ? root : null);
  const window = document?.defaultView;
  if (!window) return () => {};
  const panel = root.matches?.(".profile-news-panel")
    ? root : root.querySelector(".profile-news-panel");
  const profileLayout = panel?.closest(".profile-intro-layout");
  // Ignore main columns belonging to any nested profile layouts.
  const profileMain = Array.from(profileLayout?.querySelectorAll(".profile-main") || [])
    .find((main) => main.closest(".profile-intro-layout") === profileLayout);
  const shell = panel?.querySelector("[data-news-scroll-shell]");
  const region = panel?.querySelector("[data-news-scroll-region]");
  const control = panel?.querySelector("[data-news-scroll-control]");
  // Retained static archives can identify their list through aria-controls.
  const list = panel?.querySelector("[data-news-list]") ||
    Array.from(panel?.querySelectorAll("[id]") || [])
      .find((element) => element.id === control?.getAttribute("aria-controls"));
  const heading = panel?.querySelector("[data-news-heading], h2[id]");
  if (!panel || !profileLayout || !profileMain || !shell || !region || !list || !heading?.id || !control) {
    return () => {};
  }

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
  // Restore only properties this controller owns; leave other enhancements intact.
  const restorers = [];
  const rememberAttributes = (element, names) => {
    for (const name of names) {
      const value = element.getAttribute(name);
      restorers.push(() => {
        if (value === null) element.removeAttribute(name);
        else element.setAttribute(name, value);
      });
    }
  };
  const rememberClass = (element, name) => {
    const present = element.classList.contains(name);
    restorers.push(() => element.classList.toggle(name, present));
  };
  const rememberStyle = (element, name) => {
    const value = element.style.getPropertyValue(name);
    const priority = element.style.getPropertyPriority(name);
    const hadStyle = element.hasAttribute("style");
    restorers.push(() => {
      if (value) element.style.setProperty(name, value, priority);
      else element.style.removeProperty(name);
      if (!hadStyle && !element.style.length) element.removeAttribute("style");
    });
  };
  const layoutReservation = reserveLayoutSpace(profileLayout);
  restorers.push(() => layoutReservation.release());
  rememberStyle(region, "block-size");
  rememberStyle(list, "--news-item-block-size");
  rememberStyle(control, "visibility");
  rememberAttributes(region, ["tabindex", "role", "aria-labelledby"]);
  rememberAttributes(control, ["hidden", "aria-label", "aria-expanded"]);
  rememberClass(region, "is-scrollable");
  rememberClass(shell, "is-scrollable");
  rememberClass(control, "is-up");
  for (const item of list.children) {
    rememberAttributes(item, ["hidden", "data-news-mobile-hidden"]);
  }
  const initialScrollTop = region.scrollTop;
  const initialScrollLeft = region.scrollLeft;
  const desktopMedia = window.matchMedia(DESKTOP_QUERY);
  const reducedMotionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
  let mobileExpanded = false;
  let desktopViewportBudget = 0;
  let desktopControlTarget = null;
  let layoutFrame = 0;

  const getItems = () => Array.from(list.children);

  // Keep the same nearest-top rule for predicted and settled scroll positions.
  const getActiveItemIndex = (scrollTop = region.scrollTop) => {
    const viewportTop = region.getBoundingClientRect().top;
    const scrollOffset = region.scrollTop - scrollTop;
    let activeIndex = -1;
    let nearestDistance = Infinity;
    getItems().forEach((item, index) => {
      const distance = Math.abs(item.getBoundingClientRect().top - viewportTop + scrollOffset);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        activeIndex = index;
      }
    });
    return activeIndex;
  };
  const sticker = createNewsSticker({ shell, region, list, reducedMotionMedia, getActiveItemIndex });

  const getPixelToken = (name, fallback) => {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const getRegionPadding = () => {
    const styles = getComputedStyle(region);
    return {
      top: Number.parseFloat(styles.paddingTop) || 0,
      bottom: Number.parseFloat(styles.paddingBottom) || 0,
    };
  };

  const clearManagedItemVisibility = () => {
    for (const item of getItems()) {
      if (item.dataset.newsMobileHidden === "true") {
        item.hidden = false;
        delete item.dataset.newsMobileHidden;
      }
    }
  };

  const resetDesktopScroll = () => {
    desktopViewportBudget = 0;
    desktopControlTarget = null;
    layoutReservation.set(0);
    region.style.blockSize = "";
    list.style.removeProperty("--news-item-block-size");
    region.scrollTop = 0;
    region.classList.remove("is-scrollable");
    shell.classList.remove("is-scrollable");
    region.removeAttribute("tabindex");
    region.removeAttribute("role");
    region.removeAttribute("aria-labelledby");
  };

  const setControl = ({ hidden, pointsUp, label, expanded }) => {
    control.hidden = hidden;
    control.classList.toggle("is-up", pointsUp);
    control.setAttribute("aria-label", label);
    if (typeof expanded === "boolean") {
      control.setAttribute("aria-expanded", String(expanded));
    } else {
      control.removeAttribute("aria-expanded");
    }
  };

  const getLeadingItemIndex = () => {
    const items = getItems();
    if (!items.length || !region.classList.contains("is-scrollable")) return 0;

    const padding = getRegionPadding();
    const viewportTop = region.getBoundingClientRect().top + padding.top;
    const index = items.findIndex(
      (item) => item.getBoundingClientRect().bottom > viewportTop + SCROLL_END_TOLERANCE
    );
    return index === -1 ? Math.max(items.length - 1, 0) : index;
  };

  const updateDesktopControl = () => {
    if (!region.classList.contains("is-scrollable")) return;
    const maxScroll = Math.max(region.scrollHeight - region.clientHeight, 0);
    const atEnd = region.scrollTop >= maxScroll - SCROLL_END_TOLERANCE;
    const atStart = region.scrollTop <= SCROLL_END_TOLERANCE;

    if (desktopControlTarget === "end") {
      if (atEnd) desktopControlTarget = null;
      setControl({ hidden: false, pointsUp: true, label: "Back to latest news" });
      return;
    }

    if (desktopControlTarget === "start") {
      if (atStart) desktopControlTarget = null;
      setControl({ hidden: false, pointsUp: false, label: "Show older news" });
      return;
    }

    setControl({
      hidden: false,
      pointsUp: atEnd,
      label: atEnd ? "Back to latest news" : "Show older news",
    });
  };

  const measureControlSpace = () => {
    const wasHidden = control.hidden;
    const previousVisibility = control.style.visibility;
    control.hidden = false;
    control.style.visibility = "hidden";

    const shellStyles = getComputedStyle(shell);
    const gap = Number.parseFloat(shellStyles.rowGap) || 0;
    const height = control.getBoundingClientRect().height;

    control.hidden = wasHidden;
    control.style.visibility = previousVisibility;
    return height + gap;
  };

  const getDesktopScrollTop = (items, startIndex) => {
    const padding = getRegionPadding();
    const regionRect = region.getBoundingClientRect();
    const startItem = items[startIndex];
    const startRect = startItem.getBoundingClientRect();
    const startTop = startRect.top - regionRect.top + region.scrollTop;
    return startTop - padding.top;
  };

  const showDesktopPage = (startIndex) => {
    const items = getItems();
    if (!items.length || !region.classList.contains("is-scrollable")) return;

    const safeStartIndex = Math.min(Math.max(startIndex, 0), items.length - 1);
    scrollRegion(getDesktopScrollTop(items, safeStartIndex));
  };

  const layoutDesktop = () => {
    const items = getItems();
    const leadingItemIndex = getLeadingItemIndex();

    clearManagedItemVisibility();
    resetDesktopScroll();
    setControl({ hidden: true, pointsUp: false, label: "Show older news" });

    if (!items.length) return;

    shell.classList.add("is-scrollable");
    region.classList.add("is-scrollable");

    const regionRect = region.getBoundingClientRect();
    const padding = getRegionPadding();
    const allowance = getPixelToken("--space-48", 48);
    const availableHeight = Math.max(
      profileMain.getBoundingClientRect().bottom + allowance - regionRect.top,
      0
    );
    const itemBottoms = items.map(
      (item) => item.getBoundingClientRect().bottom - regionRect.top + padding.bottom
    );
    const maximumItemContentHeight = Math.ceil(
      Math.max(...items.map((item) => item.getBoundingClientRect().height))
    );
    const maximumItemHeight = padding.top + maximumItemContentHeight + padding.bottom;
    const fullContentHeight = itemBottoms[itemBottoms.length - 1];

    if (items.length === 1 || fullContentHeight <= availableHeight + SCROLL_END_TOLERANCE) {
      resetDesktopScroll();
      return;
    }

    const controlSpace = measureControlSpace();
    const maximumViewportBudget = Math.max(availableHeight - controlSpace, maximumItemHeight);
    const listGap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
    const availableContentHeight = maximumViewportBudget - padding.top - padding.bottom;
    const visibleItemCount = Math.min(
      items.length,
      Math.max(
        1,
        Math.floor(
          (availableContentHeight + listGap + SCROLL_END_TOLERANCE) /
            (maximumItemContentHeight + listGap)
        )
      )
    );
    desktopViewportBudget =
      padding.top +
      visibleItemCount * maximumItemContentHeight +
      Math.max(visibleItemCount - 1, 0) * listGap +
      padding.bottom;
    list.style.setProperty("--news-item-block-size", `${maximumItemContentHeight}px`);
    const reservedBottom = regionRect.top + desktopViewportBudget + controlSpace;
    const layoutRect = profileLayout.getBoundingClientRect();
    layoutReservation.set(Math.ceil(reservedBottom - layoutRect.top));

    region.style.blockSize = `${Math.ceil(desktopViewportBudget)}px`;
    region.setAttribute("tabindex", "0");
    region.setAttribute("role", "region");
    region.setAttribute("aria-labelledby", heading.id);
    setControl({ hidden: false, pointsUp: false, label: "Show older news" });

    region.scrollTop = getDesktopScrollTop(
      items,
      Math.min(leadingItemIndex, items.length - 1)
    );
    updateDesktopControl();
  };

  const layoutMobile = () => {
    const items = getItems();
    resetDesktopScroll();
    clearManagedItemVisibility();

    const hasOlderItems = items.length > MOBILE_VISIBLE_ITEMS;
    if (!hasOlderItems) {
      mobileExpanded = false;
      setControl({
        hidden: true,
        pointsUp: false,
        label: "Show older news",
        expanded: false,
      });
      return;
    }

    if (!mobileExpanded) {
      items.slice(MOBILE_VISIBLE_ITEMS).forEach((item) => {
        item.hidden = true;
        item.dataset.newsMobileHidden = "true";
      });
    }

    setControl({
      hidden: false,
      pointsUp: mobileExpanded,
      label: mobileExpanded ? "Show fewer news" : "Show older news",
      expanded: mobileExpanded,
    });
  };

  const layout = () => {
    layoutFrame = 0;
    if (disposed) return;
    if (desktopMedia.matches) {
      layoutDesktop();
    } else {
      layoutMobile();
    }
    sticker.sync();
  };

  const queueLayout = () => {
    if (disposed) return;
    window.cancelAnimationFrame(layoutFrame);
    layoutFrame = window.requestAnimationFrame(layout);
  };

  const scrollRegion = (top) => {
    const maxScroll = Math.max(region.scrollHeight - region.clientHeight, 0);
    const targetTop = Math.min(Math.max(top, 0), maxScroll);
    sticker.start(getActiveItemIndex(targetTop));
    region.scrollTo({
      top: targetTop,
      behavior: reducedMotionMedia.matches ? "auto" : "smooth",
    });
  };

  listen(control, "click", () => {
    if (!desktopMedia.matches) {
      mobileExpanded = !mobileExpanded;
      layoutMobile();
      if (!mobileExpanded) {
        panel.scrollIntoView({
          behavior: reducedMotionMedia.matches ? "auto" : "smooth",
          block: "start",
        });
      }
      return;
    }

    const maxScroll = Math.max(region.scrollHeight - region.clientHeight, 0);
    const atEnd = region.scrollTop >= maxScroll - SCROLL_END_TOLERANCE;
    if (atEnd || desktopControlTarget === "end") {
      desktopControlTarget = "start";
      setControl({ hidden: false, pointsUp: false, label: "Show older news" });
      showDesktopPage(0);
      return;
    }

    const padding = getRegionPadding();
    const viewportBottom = region.getBoundingClientRect().bottom - padding.bottom;
    const items = getItems();
    const nextItem = items.find(
      (item) => item.getBoundingClientRect().bottom > viewportBottom + SCROLL_END_TOLERANCE
    );
    if (nextItem) {
      const nextItemIndex = items.indexOf(nextItem);
      const targetScroll = Math.min(getDesktopScrollTop(items, nextItemIndex), maxScroll);
      if (targetScroll >= maxScroll - SCROLL_END_TOLERANCE) {
        desktopControlTarget = "end";
        setControl({ hidden: false, pointsUp: true, label: "Back to latest news" });
      }
      showDesktopPage(nextItemIndex);
    } else {
      desktopControlTarget = "end";
      setControl({ hidden: false, pointsUp: true, label: "Back to latest news" });
      scrollRegion(maxScroll);
    }
  });

  listen(region, "scroll", () => {
    if (!desktopMedia.matches || !region.classList.contains("is-scrollable")) return;
    updateDesktopControl();
  }, { passive: true });

  listen(desktopMedia, "change", () => {
    mobileExpanded = false;
    queueLayout();
  });

  let resizeObserver;
  if ("ResizeObserver" in window) {
    resizeObserver = new window.ResizeObserver(queueLayout);
    resizeObserver.observe(profileMain);
    resizeObserver.observe(list);
  } else {
    listen(window, "resize", queueLayout, { passive: true });
  }

  for (const image of list.querySelectorAll("img")) {
    if (!image.complete) listen(image, "load", queueLayout, { once: true });
  }

  document.fonts?.ready.then(queueLayout).catch(() => {});
  queueLayout();

  return () => {
    if (disposed) return;
    disposed = true;
    window.cancelAnimationFrame(layoutFrame);
    listeners.splice(0).forEach((remove) => remove());
    resizeObserver?.disconnect();
    sticker.destroy();
    // An instant scroll also cancels an in-flight native smooth scroll.
    region.scrollTo({ top: initialScrollTop, left: initialScrollLeft, behavior: "instant" });
    restorers.splice(0).forEach((restore) => restore());
  };
}
