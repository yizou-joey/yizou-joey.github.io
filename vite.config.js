import { defineConfig, normalizePath } from "vite";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pageFiles, renderPage } from "./build/react-pages.tsx";
import { renderArchive } from "./build/archive-pages.js";
import { archiveFiles, htmlEntryPath } from "./build/html-entries.js";

const designFile = fileURLToPath(new URL("./DESIGN.md", import.meta.url));
const root = fileURLToPath(new URL(".", import.meta.url));
const sourcePages = new Map([...pageFiles, ...archiveFiles].map((file) => [htmlEntryPath(file), file]));
const documentSourceFiles = ["js/theme.js", "js/project-transition.js", "css/styles.css"]
  .map((file) => path.join(root, file));

export default defineConfig({
  appType: "mpa",
  plugins: [{
    name: "react-pages",
    configureServer(server) {
      server.watcher.add([designFile, ...documentSourceFiles]);
      // Serve organized source entries at their existing public URLs. Transform
      // against the public URL so archived relative resources keep their base.
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || "").split("?")[0];
        if (!["GET", "HEAD"].includes(req.method)) return next();
        if (!pathname.endsWith("/") && pageFiles.includes(`${pathname.slice(1)}/index.html`)) {
          res.writeHead(308, { Location: `${pathname}/${req.url.slice(pathname.length)}` });
          return res.end();
        }
        const fileName = pathname.slice(1) + (pathname.endsWith("/") ? "index.html" : "");
        if (!pageFiles.includes(fileName) && !archiveFiles.includes(fileName)) return next();
        try {
          const source = await readFile(path.join(root, htmlEntryPath(fileName)), "utf8");
          const html = await server.transformIndexHtml(`/${fileName}`, source, req.url);
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(req.method === "HEAD" ? undefined : html);
        } catch (error) { next(error); }
      });
      server.middlewares.use("/DESIGN.md", async (_req, res, next) => {
        try {
          res.setHeader("Content-Type", "text/markdown; charset=utf-8");
          res.end(await readFile(designFile));
        } catch (error) { next(error); }
      });
    },
    async generateBundle() {
      this.emitFile({ type: "asset", fileName: "DESIGN.md", source: await readFile(designFile) });
    },
    handleHotUpdate({ file, server }) {
      // Static compositions are rebuilt, not patched by React Refresh. Hydration
      // must always see the HTML and props from the same source generation.
      if (file === designFile || documentSourceFiles.includes(file) || file.startsWith(path.join(root, "src/pages/"))
        || file.startsWith(path.join(root, "html/"))
        || file.startsWith(path.join(root, "src/components/"))
        || file.startsWith(path.join(root, "packages/site-components/"))
        || file.startsWith(path.join(root, "contents/"))) {
        server.ws.send({ type: "full-reload", path: "*" });
        return [];
      }
    },
    transformIndexHtml: {
      order: "pre",
      async handler(html, ctx) {
        // Production transforms source markers; development transforms the public path.
        const relative = normalizePath(path.relative(root, path.resolve(root, ctx.filename)));
        const fileName = sourcePages.get(relative) ?? relative;
        if (["cv.html", "publications.html"].includes(fileName)) return renderArchive(html, fileName);
        return pageFiles.includes(fileName) ? renderPage(fileName) : html;
      },
    },
  }, tailwindcss(), {
    name: "public-html-paths",
    enforce: "post",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        for (const fileName of pageFiles) {
          const sourcePath = htmlEntryPath(fileName);
          if (sourcePath === fileName) continue;
          const asset = bundle[sourcePath];
          if (!asset || asset.type !== "asset") this.error(`Missing HTML entry: ${sourcePath}`);
          if (bundle[fileName]) this.error(`Duplicate public HTML output: ${fileName}`);
          delete bundle[sourcePath];
          this.emitFile({ type: "asset", fileName, source: asset.source });
        }
      },
    },
  }],
  build: {
    rollupOptions: {
      input: Object.fromEntries(pageFiles.map((file) => [file.replace(/\.html$/, ""), htmlEntryPath(file)])),
    },
  },
});
