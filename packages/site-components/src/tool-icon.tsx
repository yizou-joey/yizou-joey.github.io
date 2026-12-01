import React from "react";

// Lucide outline icons; license: files/icons/lucide-LICENSE.txt.
const shapes = {
  copy: <><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></>,
  check: <path d="m20 6-11 11-5-5" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M5 12h14m-7-7v14" />,
};

export function ToolIcon({ name, className }: { name: keyof typeof shapes; className?: string }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>{shapes[name]}</svg>;
}
