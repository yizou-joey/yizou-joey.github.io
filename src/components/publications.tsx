import { PublicationList, type PublicationEntry } from "@site/components/publication/react";
import { Island } from "./island";

// Native pagereveal owns temporary attributes on static publication titles.
// React authors the list once; only its sibling controller has a client lifetime.
export function PublicationSection({ id, items, selectedOnly = false }: {
  id: string;
  items: PublicationEntry[];
  selectedOnly?: boolean;
}) {
  return <>
    <div id={id} data-content-rendered="static"><PublicationList items={items} selectedOnly={selectedOnly} /></div>
    <Island name="publications" props={{ rootId: id }} as="span" hidden>{null}</Island>
  </>;
}
