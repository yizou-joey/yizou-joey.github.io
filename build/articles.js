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

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

// Segment before GFM adds numbers and KaTeX expands math. Keep the original
// inline nodes intact; only plain text can be split at a sentence boundary.
function markPassages(block) {
  let text = "";
  const markers = [];
  function read(node) {
    if (node.type === "footnoteReference" || node.data?.hProperties?.["data-cite"] !== undefined) {
      markers.push(text.length);
      text += " ";
    } else if (node.type === "text") {
      text += node.value.replace(/\s/g, " ");
    } else if (node.name === "Passage") {
      text += "\n"; // An explicit passage has its own boundaries.
    } else if (node.children) {
      node.children.forEach(read);
    } else {
      text += "\uFFFC"; // Inline code, math and images each occupy one position.
    }
  }
  const parts = block.children.map((node) => {
    const start = text.length;
    read(node);
    return { node, start, end: text.length };
  });
  if (!markers.length) return;

  const segments = sentences.segment(text);
  const ranges = new Map();
  for (const offset of markers) {
    // A number just after the full stop still belongs to the preceding sentence.
    const { index, segment } = segments.containing(offset);
    const start = Math.min(offset, index + segment.length - segment.trimStart().length);
    const end = Math.max(offset + 1, index + segment.trimEnd().length);
    ranges.set(index, { start: ranges.get(index)?.start ?? start, end });
  }

  const output = [];
  const spans = [...ranges.values()];
  function append(node, start, end) {
    const span = spans.find((s) => s.start < end && s.end > start);
    if (!span) {
      output.push(node);
      return;
    }
    if (!span.wrapper) {
      span.wrapper = { type: "passage", data: { hName: "span", hProperties: { className: ["article-passage"] } }, children: [] };
      output.push(span.wrapper);
    }
    span.wrapper.children.push(node);
  }
  const cuts = spans.flatMap(({ start, end }) => [start, end]);
  for (const { node, start, end } of parts) {
    if (node.type !== "text") {
      append(node, start, end);
      continue;
    }
    let cursor = start;
    for (const cut of [...cuts.filter((i) => start < i && i < end), end]) {
      append({ type: "text", value: node.value.slice(cursor - start, cut - start) }, cursor, cut);
      cursor = cut;
    }
  }
  block.children = output;
}

// Keep one static list in first-mention order, including when scripts are disabled.
function collectNotes(references) {
  return (tree) => {
    const section = tree.children.find((node) => node.properties?.dataFootnotes);
    const list = section?.children.find((node) => node.tagName === "ol");
    const notes = list?.children.filter((node) => node.tagName === "li") ?? [];
    if (!notes.length && !references.size) return;
    const entries = new Map();
    for (const [index, item] of notes.entries()) {
      // Replace GFM's row of return arrows with a single linked number.
      visit(item, "element", (node, index, parent) => {
        if (node.properties.dataFootnoteBackref === undefined) return;
        item.properties["data-note-return"] = node.properties.href;
        parent.children.splice(index);
        return EXIT;
      });
      item.properties["data-note-number"] = String(index + 1);
      entries.set(`#${item.properties.id}`, item);
    }
    for (const { number, title, url, source } of references.values()) {
      const id = `reference-${number}`;
      entries.set(`#${id}`, {
        type: "element", tagName: "li",
        properties: { id, "data-note-number": String(number), "data-note-return": `#cite-${number}-1`, "data-source": true },
        children: [
          { type: "element", tagName: "a", properties: { href: url }, children: [{ type: "text", value: title }] },
          { type: "text", value: `. ${source}` },
        ],
      });
    }
    const ordered = [];
    visit(tree, "element", ({ properties }) => {
      const entry = entries.get(properties.href);
      if (entry && entry.properties["data-note-return"] === `#${properties.id}`) ordered.push(entry);
    });
    if (ordered.length !== entries.size) throw new Error("Each article note needs a matching marker");
    if (section) tree.children.splice(tree.children.indexOf(section), 1);
    const title = notes.length && references.size ? "Notes and References" : notes.length ? "Footnotes" : "References";
    tree.children.push({
      type: "element", tagName: "section",
      properties: { className: ["article-notes"], id: "references", "aria-labelledby": "footnote-label" },
      children: [
        { type: "element", tagName: "h2", properties: { id: "footnote-label" }, children: [{ type: "text", value: title }] },
        { type: "element", tagName: "ol", properties: { role: "list" }, children: ordered },
      ],
    });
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
      visit(tree, ["paragraph", "heading", "tableCell"], markPassages);
    };
  }
  const { default: Body } = await evaluate(source.slice(header?.[0].length ?? 0), {
    ...runtime,
    remarkPlugins: [remarkGfm, remarkMath, indexArticle],
    rehypePlugins: [[collectNotes, references], [rehypeKatex, { output: "mathml", strict: "error" }]],
  });
  return { meta, headings, references: [...references.values()], Body };
}
