import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Citation } from "./components.tsx";

export const renderProjectCitationHtml = (bibtex, options = {}) =>
  renderToStaticMarkup(createElement(Citation, { bibtex, ...options, instanceId: options.instanceId === undefined ? "project-citation" : options.instanceId }));
