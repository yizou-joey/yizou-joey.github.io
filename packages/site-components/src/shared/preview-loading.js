// Network Information is optional. Explicit opens work independently of this
// budget, even after the connection changes.
export function canWarmPreviews() {
  const network = navigator.connection;
  return !document.hidden && !network?.saveData && !["slow-2g", "2g", "3g"].includes(network?.effectiveType)
    && !matchMedia("(prefers-reduced-data: reduce)").matches;
}

/** @param {Iterable<Element>} elements @param {(target: Element) => void} warm */
export function warmNearby(elements, warm) {
  if (!window.IntersectionObserver) return;
  const pending = new Set(elements);
  const observer = new IntersectionObserver(entries => {
    if (!canWarmPreviews()) return;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !pending.delete(target)) continue;
      observer.unobserve(target);
      warm(target);
    }
    if (!pending.size) stop();
  }, { rootMargin: "320px 0px" });
  // A prerendered or background tab may become visible long after hydration.
  function observe() {
    observer.disconnect();
    if (canWarmPreviews()) for (const target of pending) observer.observe(target);
  }
  function stop() {
    pending.clear();
    observer.disconnect();
    document.removeEventListener("visibilitychange", observe);
  }
  document.addEventListener("visibilitychange", observe);
  observe();
  return stop;
}
