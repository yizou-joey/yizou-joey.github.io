import type { ComponentProps } from "react";
import type { Citation } from "@site/components/citation/react";
import type { ServiceList } from "@site/components/service/react";
import type { NewsPanel } from "./content";

// Type-only imports keep static pages and server renderers out of the client graph.
export interface IslandData {
  toolSample: Record<string, never>;
  citation: ComponentProps<typeof Citation>;
  publications: { rootId: string };
  services: ComponentProps<typeof ServiceList>;
  news: ComponentProps<typeof NewsPanel> & { rootId: string };
}
