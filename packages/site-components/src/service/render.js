import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServiceRow, ServiceRows } from "./components.tsx";
// Compatibility adapters retain the historical namespace for single-list callers.
export const renderServiceItemHtml = (entry, index = 0, instanceId = "service-event") => renderToStaticMarkup(createElement(ServiceRow, { entry: entry || {}, index, instanceId }));
export const renderServiceListHtml = (items, instanceId = "service-event") => renderToStaticMarkup(createElement(ServiceRows, { items: items || [], instanceId }));
