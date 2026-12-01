import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getDateSortValue } from "./utils.js";
import { Bio, NewsItem, TeachingItem } from "../src/components/content.tsx";
import { EducationItem, PublicationsByYear } from "../src/components/archive.tsx";

export { renderServiceItemHtml as renderServicesItemHtml } from "@site/components/service/render";
export { renderSelectedPublicationsHtml } from "@site/components/publication/render";

export const compareByDateDesc = (a, b) => getDateSortValue(b?.date) - getDateSortValue(a?.date);
export const renderBioHtml = (paragraphs) => renderToStaticMarkup(createElement(Bio, { paragraphs }));
export const renderNewsItemHtml = (entry) => renderToStaticMarkup(createElement(NewsItem, { entry: entry || {} }));
export const renderEducationItemHtml = (entry) => renderToStaticMarkup(createElement(EducationItem, { entry: entry || {} }));
export const renderTeachingItemHtml = (entry) => renderToStaticMarkup(createElement(TeachingItem, { entry: entry || {} }));
export const renderPublicationsByYearHtml = (items) => renderToStaticMarkup(createElement(PublicationsByYear, { items: items || [] }));
export const renderListHtml = (items, renderItemHtml) =>
  (items || []).map((item, index) => renderItemHtml(item || {}, index)).join("");
