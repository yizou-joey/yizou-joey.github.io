import { NewsPanel, type NewsEntry } from "../components/content";
import { NewsBehavior } from "./news";

// A narrow dynamic entry allows the bundler to drop Bio and TeachingItem.
export function NewsIsland({ items, instanceId, rootId }: {
  items: NewsEntry[];
  instanceId: string;
  rootId: string;
}) {
  return <NewsBehavior rootId={rootId}><NewsPanel items={items} instanceId={instanceId} /></NewsBehavior>;
}
