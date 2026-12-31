// Shared with the offline study, including the site's static paper fallback.
globalThis.Sticker = globalThis.Sticker || {};
Sticker.observeCaption = function observeCaption(figure) {
  const viewer = figure.closest("dialog");
  const caption = figure.querySelector("figcaption");
  const label = caption.firstElementChild;
  viewer.scrollTop = caption.scrollTop = 0;

  function update() {
    if (!viewer.open) return;
    if (!label.offsetHeight) {
      // The study's tuning panel temporarily takes the caption's space.
      viewer.removeAttribute("data-scroll-print");
      caption.removeAttribute("tabindex");
      return;
    }
    // Match the 44px target and 12px gap in caption.css. If even one line
    // won't fit, let the print and text scroll together above the close button.
    const short = figure.clientHeight < 56 + Math.floor(parseFloat(getComputedStyle(label).lineHeight));
    if (short !== viewer.hasAttribute("data-scroll-print")) {
      viewer.toggleAttribute("data-scroll-print", short);
      const button = figure.querySelector("button");
      viewer.scrollTop = short ? Math.max(0, figure.offsetTop + button.offsetHeight + 6 - viewer.clientHeight) : 0;
    }
    // The two CSSOM heights round independently on fractional lines.
    if (short || caption.scrollHeight > caption.clientHeight + 1) caption.tabIndex = 0;
    else caption.removeAttribute("tabindex");
  }
  const observer = new ResizeObserver(update);
  // Font swaps can change the text height without resizing its scrollport.
  for (const part of [figure, ...caption.children]) observer.observe(part);
  return () => {
    observer.disconnect();
    caption.removeAttribute("tabindex");
    viewer.removeAttribute("data-scroll-print");
    viewer.scrollTop = 0;
  };
};
