import type { ReactNode } from "react";
import navigation from "../../../contents/design-navigation.js";
import { Island } from "../../components/island";

function DesignNavigation({ currentId }: { currentId: string }) {
  return (
    <nav className="design-doc-nav type-nav" aria-label="Design guide">
      {navigation.map((group) => (
        <div className="design-doc-nav-group" key={group.title}>
          <p className="design-doc-nav-title type-label text-muted">{group.title}</p>
          <ul className="design-doc-nav-list">
            {group.items.map((item) => (
              <li key={item.id}>
                <a href={item.href} aria-current={item.id === currentId ? "page" : undefined}>{item.title}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default function DesignLayout({ currentId, entryPreviews, children }: {
  currentId: string; entryPreviews: boolean; children: ReactNode;
}) {
  return <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
    {entryPreviews && <Island name="entryPreviews" as="span" props={{}} hidden>{null}</Island>}
    <div id="design-doc-nav" data-content-rendered="static">
      <DesignNavigation currentId={currentId} />
    </div>
    <div className="design-doc-main">{children}</div>
  </main>;
}
