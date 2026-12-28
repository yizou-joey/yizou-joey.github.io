import { readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import { parse } from "yaml";
import GithubSlugger from "github-slugger";
import { EXIT, visit } from "unist-util-visit";
import { toString } from "mdast-util-to-string";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

export const articleFiles = readdirSync(new URL("../html/articles/", import.meta.url))
  .filter((name) => name.endsWith(".html")).sort();

export async function readArticle(file, embedded = false) {
  const source = new URL(`../contents/articles/${file.replace(/\.html$/, ".mdx")}`, import.meta.url);
  return compileArticle(await readFile(source, "utf8"), embedded);
}

// GFM appends one arrow per occurrence to the final paragraph (or the li).
// Keep the first destination for the static number, including multi-block notes.
function numberFootnotes() {
  return (tree) => {
    const section = tree.children.find((node) => node.properties?.dataFootnotes);
    const list = section?.children.find((node) => node.tagName === "ol");
    if (!list) return;
    list.properties.role = "list";
    let number = 0;
    for (const item of list.children.filter((node) => node.tagName === "li")) {
      visit(item, "element", (node, index, parent) => {
        if (node.properties.dataFootnoteBackref === undefined) return;
        item.properties["data-note-number"] = String(++number);
        item.properties["data-note-return"] = node.properties.href;
        parent.children.splice(index);
        return EXIT;
      });
    }
  };
}

// Only trusted repository MDX: evaluate runs author code during the build.
export async function compileArticle(source, embedded = false) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
  if (!header && !embedded) throw new Error("Missing article front matter");
  const meta = header ? parse(header[1]) : {};
  for (const key of embedded ? [] : ["title", "description", "author", "date"]) {
    if (typeof meta[key] !== "string" || !meta[key].trim()) throw new Error(`Missing article ${key}`);
  }
  if (!embedded && (!/^\d{4}-\d\d-\d\d$/.test(meta.date) || new Date(meta.date).toISOString().slice(0, 10) !== meta.date)) {
    throw new Error(`Invalid article date: ${meta.date}`);
  }

  const headings = [];
  const references = new Map();
  const slugger = new GithubSlugger();
  function indexArticle() {
    return (tree) => {
      visit(tree, (node, index, parent) => {
        if (node.type === "heading") {
          if (![2, 3].includes(node.depth)) throw new Error("Use ## or ### for article headings");
          const title = toString(node);
          const id = `section-${slugger.slug(title)}`;
          node.data = { hProperties: { id } };
          if (node.depth === 2) headings.push({ title, id });
        }
        if (node.type !== "mdxJsxTextElement" && node.type !== "mdxJsxFlowElement") return;
        if (node.name !== "Cite") return;
        const key = node.attributes.find((attr) => attr.name === "id")?.value;
        const entry = meta.references?.[key];
        if (typeof key !== "string" || !entry?.title || !entry.source || !entry.url) {
          throw new Error(`Invalid article reference: ${key}`);
        }
        if (!references.has(key)) references.set(key, { ...entry, number: references.size + 1, occurrences: 0 });
        const ref = references.get(key);
        const id = `cite-${ref.number}-${++ref.occurrences}`;
        const previous = parent.children[index - 1];
        if (previous?.type === "text") previous.value = previous.value.trimEnd();
        parent.children[index] = {
          type: "link", url: `#reference-${ref.number}`,
          data: { hProperties: { id, "data-cite": "", "aria-label": `Reference ${ref.number}` } },
          children: [{ type: "text", value: `[${ref.number}]` }],
        };
      });
    };
  }
  const { default: Body } = await evaluate(source.slice(header?.[0].length ?? 0), {
    ...runtime,
    remarkPlugins: [remarkGfm, remarkMath, indexArticle],
    rehypePlugins: [numberFootnotes, [rehypeKatex, { output: "mathml", strict: "error" }]],
  });
  return { meta, headings, references: [...references.values()], Body };
}
