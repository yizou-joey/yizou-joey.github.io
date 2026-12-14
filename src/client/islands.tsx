import { hydrateRoot } from "react-dom/client";
import type { ReactNode } from "react";
import type { IslandData } from "../components/island-contract";

// Each page requests only the interactive component kinds it actually contains.
// Static page compositions, metadata and other contents never enter this graph.
const loaders: { [Name in keyof IslandData]: (props: IslandData[Name]) => Promise<ReactNode> } = {
  citation: async (props) => {
    const { Citation } = await import("@site/components/citation/react");
    return <Citation {...props} />;
  },
  publications: async (props) => {
    const { PublicationPreviewBehavior } = await import("./publication-preview");
    return <PublicationPreviewBehavior {...props} />;
  },
  entryPreviews: async () => {
    const { EntryPreviews } = await import("./entry-previews");
    return <EntryPreviews />;
  },
  services: async (props) => {
    const { ServiceList } = await import("@site/components/service/react");
    return <ServiceList {...props} />;
  },
};

for (const element of document.querySelectorAll<HTMLElement>("[data-island]")) {
  const loader = loaders[element.dataset.island as keyof IslandData];
  if (!loader) throw new Error(`Unknown island: ${element.dataset.island}`);
  const props = JSON.parse(element.dataset.islandProps || "{}");
  loader(props).then((component) => {
    hydrateRoot(element, component, {
      onRecoverableError: (error) => console.error("Island hydration mismatch", element.dataset.island, error),
    });
  }).catch((error) => console.error("Island initialization failed", element.dataset.island, error));
}
