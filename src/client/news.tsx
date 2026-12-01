import { useEffect, type ReactNode } from "react";
import { initializeNewsScroll } from "../../js/news-scroll.js";

/** Resolve only this island's panel; its enclosing profile remains static. */
export function useNewsScroll(rootId: string) {
  useEffect(() => {
    return initializeNewsScroll(document.getElementById(rootId));
  }, [rootId]);
}

/** No extra markup: wrap the static news content or mount a behavior-only island. */
export function NewsBehavior({
  children,
  rootId,
}: {
  children?: ReactNode;
  rootId: string;
}) {
  useNewsScroll(rootId);
  return children ?? null;
}
