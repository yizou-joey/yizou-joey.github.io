const TEXT_SELECTOR = [
  ".news-copy", ".editorial-date-start", ".news-history summary",
  ".editorial-item-title", ".service-event a", ".editorial-inst-sub",
  ".design-eyebrow", ".design-rule", ".design-interaction-intro",
].join(", ");

// Ignore empty grid tracks and the expandable service annotation. A Range
// measures the text itself even when its containing block spans the row.
export function measureEntry(row: HTMLElement) {
  const service = row.matches(".editorial-service-row");
  const range = document.createRange();
  const left = row.getBoundingClientRect().left;
  const endOf = (selector: string) => {
    let end = left;
    for (const node of row.querySelectorAll(selector)) {
      range.selectNodeContents(node);
      end = Math.max(end, range.getBoundingClientRect().right);
    }
    return end;
  };
  const right = endOf(service
    ? ".editorial-item-title, .service-event a, .editorial-inst-name:not(.service-event), .editorial-inst-sub"
    : ".news-copy");
  const dateEnd = endOf(".editorial-date-start");
  return { row, service, left, right, dateEnd, end: Math.max(right, dateEnd) + 24 };
}

export type EntryArea = ReturnType<typeof measureEntry>;
type Size = { w: number; h: number };
type Placement = { x: number; y: number; bridge: string };

function measureContext(area: EntryArea, peek: HTMLElement) {
  const { row, service } = area;
  const bounds = row.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const style = getComputedStyle(peek);
  const px = (name: string) => parseFloat(style.getPropertyValue(name));
  const gap = px("--peek-gap");
  const photo = peek.classList.contains("entry-preview--photo");
  const sticker = !photo && !peek.classList.contains("entry-preview--note");
  const normal = photo ? { w: px("--peek-width"), h: px("--peek-height") }
    : sticker ? { w: px("--sticker-size"), h: px("--sticker-size") }
    : { w: peek.offsetWidth, h: peek.offsetHeight };
  const compact = photo ? { w: px("--compact-width"), h: px("--compact-height") }
    : sticker && !service ? { w: px("--compact-sticker"), h: px("--compact-sticker") } : null;
  const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
  return {
    ...area, bounds, gap, normal, compact,
    top: Math.max(0, header) + gap,
    bottom: window.innerHeight - gap,
    minX: Math.max(bounds.left, gap),
    maxX: Math.min(bounds.right, document.documentElement.clientWidth - gap),
    title: service ? row.querySelector(".editorial-item-title")?.getBoundingClientRect() : null,
    link: service ? row.querySelector(".service-event a")?.getBoundingClientRect() : null,
  };
}
type Context = NonNullable<ReturnType<typeof measureContext>>;

// Services usually fit beside the title. Only collect line boxes for the
// above/below search, once for both sizes and never on a pointermove loop.
function measureNeighbors({ row, bounds, normal, gap }: Context) {
  const cue = row.querySelector(".news-venue-link") ?? row.querySelector(".news-award-token") ??
    row.querySelector(".news-copy a:last-of-type, .news-copy strong:last-child, .service-event a");
  const range = document.createRange();
  let fragment: DOMRect | undefined;
  if (cue) {
    range.selectNodeContents(cue);
    for (const rect of range.getClientRects()) {
      if (rect.width > (fragment?.width ?? 0.5) && rect.height > 0.5) fragment = rect;
    }
  }
  const example = row.closest(".design-example");
  const scope = example ?? row.closest("section, .design-interaction") ?? row.parentElement ?? document.body;
  const rects: DOMRect[] = [];
  const reach = normal.h + gap + 4;
  // Protect the entire rule, including the whitespace next to the heading.
  if (example) {
    const box = example.getBoundingClientRect();
    rects.push(new DOMRect(box.left, box.top, box.width, 1), new DOMRect(box.left, box.bottom, box.width, 1));
  } else {
    const heading = scope.querySelector(".section-heading-row");
    const next = scope.nextElementSibling?.querySelector(".section-heading-row");
    if (heading) rects.push(heading.getBoundingClientRect());
    if (next) rects.push(next.getBoundingClientRect());
  }
  const collect = (el: Element) => {
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) {
      if (r.width > 0.5 && r.height > 0.5 && r.bottom > bounds.top - reach && r.top < bounds.bottom + reach) {
        rects.push(r);
      }
    }
  };
  const inList = row.parentElement?.matches(".news-list");
  if (inList) {
    // News is a vertical list. Stop at the first out-of-reach sibling, even
    // with a long open history. The disclosure separates the two lists.
    for (const direction of ["previousElementSibling", "nextElementSibling"] as const) {
      for (let item = row[direction]; item; item = item[direction]) {
        const box = item.getBoundingClientRect();
        if (box.bottom <= bounds.top - reach || box.top >= bounds.bottom + reach) break;
        item.querySelectorAll(".news-copy, .editorial-date-start").forEach(collect);
      }
    }
    const summary = scope.querySelector(".news-history summary");
    if (summary) {
      const box = summary.getBoundingClientRect();
      rects.push(new DOMRect(bounds.left, box.top, bounds.width, box.height));
    }
    example?.querySelectorAll(".design-eyebrow, .design-rule, .design-caption").forEach(collect);
  } else {
    for (const el of scope.querySelectorAll(TEXT_SELECTOR)) {
      if (row.contains(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.bottom > bounds.top - reach && box.top < bounds.bottom + reach) collect(el);
    }
  }
  const copy = inList && row.querySelector(".news-copy");
  let tail: DOMRect | undefined;
  if (copy) {
    range.selectNodeContents(copy);
    const lines = range.getClientRects();
    tail = lines[lines.length - 1];
  }
  return { fragment, rects, tail };
}

// A mark beside the final line belongs to this row even when there is
// technically room to float above it in the preceding row's whitespace.
function besideNews(c: Context, { rects, tail }: ReturnType<typeof measureNeighbors>, { w, h }: Size, bias: number) {
  if (!tail) return;
  const wrapped = tail.top > c.bounds.top + 12;
  const x = Math.min(c.maxX - w, tail.right + Math.max(12, 16 + bias * 8));
  if (x < tail.right + 12) return;
  const y = Math.max(c.top, wrapped ? tail.top + 2 : c.bounds.top - 24, tail.top + (tail.height - h) / 2 - 6);
  if (y >= tail.bottom || y + h > c.bottom) return;
  if (rects.some((r) => r.left < x + w + c.gap && r.right > x - c.gap && r.top < y + h + 4 && r.bottom > y - 4)) return;
  return { x, y, bridge: "0px" };
}

function besideRole(c: Context, { w, h }: Size, bias: number): Placement | undefined {
  if (!c.title) return;
  const x = Math.min(c.maxX - w, c.right + Math.max(12, 16 + bias * 8));
  const y = Math.min(c.title.top + (c.title.height - h) / 2, (c.link?.bottom ?? c.bounds.bottom) - h - 5);
  if (x >= c.right + 12 && y >= c.top && y + h <= c.bottom && y >= c.bounds.top - 28) {
    return { x, y, bridge: "0px" };
  }
  // With a stacked date, use its empty end above the venue before looking
  // outside the row, where the sticker could read as the previous service's.
  if (c.link && c.title.top > c.bounds.top + 20) {
    const x = Math.min(c.maxX, c.link.right) - w;
    const y = c.title.top - h - 4;
    if (x >= c.dateEnd + 12 && y >= c.top && y + h <= c.bottom) {
      return { x, y, bridge: "0px" };
    }
  }
}

function resolvePosition(
  c: Context, neighbors: ReturnType<typeof measureNeighbors>, size: Size, bias: number,
): Placement | undefined {
  const { fragment, rects } = neighbors;
  const { w, h } = size;
  const { minX, maxX, bounds, gap } = c;
  const anchor = fragment ? (fragment.left + fragment.right) / 2 : c.right - w / 2;
  const clamp = (x: number) => Math.max(minX, Math.min(x, maxX - w));
  const base = clamp(anchor - w / 2);
  const target = clamp(base + bias * (c.service ? 8 : 24));
  const above = bounds.top - gap - h;
  if (neighbors.tail && rects.some(r => r.bottom > above && r.top < bounds.top)) {
    const side = besideNews(c, neighbors, size, bias);
    if (side) return side;
  }
  for (const y of [above, bounds.bottom + gap]) {
    if (y < c.top || y + h > c.bottom) continue;
    const near = rects.filter((r) => r.top < y + h + 4 && r.bottom > y - 4);
    let best: number | undefined;
    for (const x of [target, base, ...near.flatMap((r) => [r.left - gap - w, r.right + gap])]) {
      if (x < minX || x + w > maxX || Math.abs(x - base) > w) continue;
      if (best !== undefined && Math.abs(x - target) >= Math.abs(best - target)) continue;
      if (near.some((r) => r.left - gap < x + w && r.right + gap > x)) continue;
      best = x;
      if (x === target) break;
    }
    if (best !== undefined) return { x: best, y, bridge: y < bounds.top ? "100%" : `-${gap}px` };
  }
}

export function placePreview(area: EntryArea, peek: HTMLElement, bias: number, explicit = false): boolean {
  const c = measureContext(area, peek);
  if (!c || c.bounds.bottom <= c.top || c.bounds.top >= c.bottom) return false;
  let neighbors;
  for (const size of [c.normal, c.compact]) {
    if (!size || !size.w || !size.h || size.w > c.maxX - c.minX || size.h > c.bottom - c.top) continue;
    const point = besideRole(c, size, bias) ?? resolvePosition(c, neighbors ??= measureNeighbors(c), size, bias);
    if (!point) continue;
    peek.classList.remove("is-local");
    peek.classList.toggle("is-compact", size === c.compact);
    peek.style.setProperty("--peek-x", `${point.x - c.bounds.left}px`);
    peek.style.setProperty("--peek-y", `${point.y - c.bounds.top}px`);
    peek.style.setProperty("--peek-bridge", point.bridge);
    return true;
  }
  // Use spare space in a wide date rail first. On tight touch layouts
  // temporarily replace the date, never a link in the copy.
  if (explicit || !area.service) {
    const label = area.row.querySelector(".editorial-date-start");
    const size = 48;
    if (!label) return false;
    const date = label.getBoundingClientRect();
    const after = c.dateEnd + 12;
    if (!explicit && after + size > date.right) return false;
    const x = Math.max(c.minX, after + size <= date.right ? after : date.left);
    const y = Math.max(c.top, Math.min(date.top + (date.height - size) / 2, c.bottom - size));
    peek.classList.add("is-local");
    peek.classList.remove("is-compact");
    peek.style.setProperty("--peek-x", `${x - c.bounds.left}px`);
    peek.style.setProperty("--peek-y", `${y - c.bounds.top}px`);
    return true;
  }
  return false;
}
