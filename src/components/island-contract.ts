import type { ComponentProps } from "react";
import type { Citation } from "@site/components/citation/react";
import type { ServiceList } from "@site/components/service/react";

// Type-only imports keep static pages and server renderers out of the client graph.
export interface IslandData {
  citation: ComponentProps<typeof Citation>;
  publications: { rootId: string };
  entryPreviews: Record<string, never>;
  services: ComponentProps<typeof ServiceList>;
}
