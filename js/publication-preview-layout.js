const GAP = 12;

const intersects = (a, b) => a.left < b.right && a.right > b.left
  && a.top < b.bottom && a.bottom > b.top;

// Basic eligibility only; each entry still needs a safe neighboring position.
export const canShowPublicationPreview = ({ viewportWidth, top, bottom, width, height }) =>
  viewportWidth >= 480 && width <= viewportWidth - GAP * 2
  && bottom - top >= height;

export const placePublicationPreview = ({ source, viewportWidth, top, bottom, width, height,
  previousSide, protectedRects = [], navigation }) => {
  if (!canShowPublicationPreview({ viewportWidth, top, bottom, width, height })
    || !intersects(source, { left: GAP, right: viewportWidth - GAP, top, bottom })) return null;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  // The navigation rail is never a free margin. When stacked above the
  // document, only its visible vertical extent limits placement.
  const rail = navigation && navigation.right <= source.left;
  const left = rail ? navigation.right + GAP : GAP;
  const ceiling = navigation && !rail ? Math.max(top, navigation.bottom + GAP) : top;
  const x = clamp(source.right - width, left, viewportWidth - width - GAP);
  const y = clamp((source.top + source.bottom - height) / 2, ceiling, bottom - height);
  const candidates = [
    { side: "right", x: source.right + GAP, y },
    { side: "left", x: source.left - width - GAP, y },
    { side: "bottom", x, y: source.bottom + GAP },
    { side: "top", x, y: source.top - height - GAP },
  ].filter((point) => point.x >= left && point.x + width <= viewportWidth - GAP
    && point.y >= ceiling && point.y + height <= bottom);
  const sides = candidates.filter((point) => point.side === "right" || point.side === "left");
  if (sides.length) return sides.find((point) => point.side === previousSide) || sides[0];

  const overlaps = (point) => protectedRects.filter((rect) => intersects({
    left: point.x, right: point.x + width, top: point.y, bottom: point.y + height,
  }, rect)).length;
  candidates.sort((a, b) => overlaps(a) - overlaps(b)
    || Number(b.side === previousSide) - Number(a.side === previousSide));
  // Stable sorting preserves bottom-before-top when neither is the previous side.
  return candidates[0] || null;
};
