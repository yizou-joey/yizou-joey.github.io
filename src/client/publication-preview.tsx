import { useEffect, type ReactNode, type RefObject } from "react";
import { initializePublicationPreview } from "../../js/publication-preview.js";

type PublicationPreviewRoot = Document | Element | DocumentFragment;

/** Own one controller for a static list, or all document entries without a ref. */
export function usePublicationPreview(
  rootRef?: RefObject<PublicationPreviewRoot | null>,
  rootId?: string,
) {
  useEffect(() => {
    // A supplied but unmounted ref must not fall back to the whole document.
    return initializePublicationPreview(rootId ? document.getElementById(rootId) : rootRef ? rootRef.current : undefined);
  }, [rootRef, rootId]);
}

/** Adds no DOM; use once around the list or as a standalone behavior island. */
export function PublicationPreviewBehavior({
  children,
  rootRef,
  rootId,
}: {
  children?: ReactNode;
  rootRef?: RefObject<PublicationPreviewRoot | null>;
  rootId?: string;
}) {
  usePublicationPreview(rootRef, rootId);
  return children ?? null;
}
