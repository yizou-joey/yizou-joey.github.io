import navigation from "../../../contents/design-navigation.js";

export function DesignNavigationLinks({ currentId }: { currentId?: string }) {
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

export default function DesignNavigation({ currentId }: { currentId: string }) {
  return (
    <div id="design-doc-nav" data-content-rendered="static">
      <DesignNavigationLinks currentId={currentId} />
    </div>
  );
}
