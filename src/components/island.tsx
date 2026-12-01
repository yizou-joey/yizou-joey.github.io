import { createElement, type HTMLAttributes, type ReactNode } from "react";
import type { IslandData } from "./island-contract";

type IslandProps<Name extends keyof IslandData> = HTMLAttributes<HTMLElement> & {
  name: Name;
  props: IslandData[Name];
  as?: "div" | "section" | "ul" | "span";
  children: ReactNode;
};

// The existing layout container is the hydration boundary: no extra visual wrapper.
// React escapes JSON as an attribute, including quotes and authored angle brackets.
export function Island<Name extends keyof IslandData>({ name, props, as = "div", children, ...attributes }: IslandProps<Name>) {
  return createElement(as, {
    ...attributes,
    "data-island": name,
    "data-island-props": JSON.stringify(props),
    "data-content-rendered": "static",
  }, children);
}
