import React from "react";

export type InlineToken =
  | { type: "text"; value: string }
  | { type: "break" }
  | { type: "strong"; children: InlineToken[] }
  | { type: "em"; children: InlineToken[] }
  | { type: "link"; href: string; personName: boolean; children: InlineToken[] };

/**
 * The site's mini inline grammar: links, then strong/emphasis, then line breaks.
 * Opaque token markers let emphasis span a link without ever parsing its URL as
 * emphasis or treating authored HTML as markup. This is not a CommonMark parser.
 */
export function parseInlineTokens(value: unknown): InlineToken[] {
  if (!value) return [];
  const source = String(value);
  let markerCode = 0xe000;
  while (source.includes(String.fromCodePoint(markerCode))) markerCode += 1;
  const marker = String.fromCodePoint(markerCode);
  const tokens: InlineToken[] = [];
  const store = (token: InlineToken) => `${marker}${tokens.push(token) - 1}${marker}`;
  const unpack = (text: string): InlineToken[] => text.split(marker).flatMap((part, index) =>
    index % 2 ? [tokens[Number(part)]] : part ? [{ type: "text" as const, value: part }] : []);
  const format = (text: string) => {
    const bold = text.replace(/\*\*([^*]+)\*\*/g, (_, content) =>
      store({ type: "strong", children: unpack(content) }));
    return bold.replace(/\*([^*]+)\*/g, (_, content) =>
      store({ type: "em", children: unpack(content) }));
  };
  const linked = source.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    if (/^javascript:/i.test(href.trim())) return label;
    return store({
      type: "link",
      href,
      personName: /^Prof\.\s+\S/.test(label),
      children: unpack(format(label)),
    });
  });
  const withBreaks = (nodes: InlineToken[]): InlineToken[] => nodes.flatMap<InlineToken>((node) => {
    if (node.type === "text") return node.value.split(/(\n|\\n)/).filter(Boolean).map((part) =>
      part === "\n" || part === "\\n" ? { type: "break" as const } : { type: "text" as const, value: part });
    if ("children" in node) return [{ ...node, children: withBreaks(node.children) }];
    return [node];
  });
  return withBreaks(unpack(format(linked)));
}

export function hasInlineLink(tokens: InlineToken[]): boolean {
  return tokens.some((token) => token.type === "link"
    || ("children" in token && hasInlineLink(token.children)));
}

/** Attach the description only to the first link in document order. */
export function InlineTokens({ tokens, firstLinkDescriptionId }: {
  tokens: InlineToken[];
  firstLinkDescriptionId?: string;
}) {
  let linkSeen = false;
  const render = (nodes: InlineToken[]): React.ReactNode => nodes.map((node, index) => {
    if (node.type === "text") return node.value;
    if (node.type === "break") return <br key={index} />;
    if (node.type === "strong") return <strong key={index}>{render(node.children)}</strong>;
    if (node.type === "em") return <em key={index}>{render(node.children)}</em>;
    const descriptionId = linkSeen ? undefined : firstLinkDescriptionId;
    linkSeen = true;
    const external = /^https?:\/\//i.test(node.href.trim());
    return <a key={index} aria-describedby={descriptionId} href={node.href}
      className={`inline-link${node.personName ? " inline-link--person-name" : ""}`}
      target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
      {render(node.children)}
    </a>;
  });
  return <>{render(tokens)}</>;
}

export function InlineMarkdown({ value }: { value: unknown }) {
  return <InlineTokens tokens={parseInlineTokens(value)} />;
}
