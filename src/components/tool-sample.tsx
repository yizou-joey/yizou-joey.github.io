import React, { useEffect, useState } from "react";
import { ToolIcon } from "@site/components/tool-icon";

export function ToolSample() {
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [scale, setScale] = useState(100);
  useEffect(() => setReady(true), []);
  const codeId = "inline-tool-code";
  return <div className="project-citation-frame">
    <div role="group" aria-label="Code sample controls" className="inline-toolbar" hidden={!ready}>
      <button className="inline-tool-button inline-tool-label" type="button" aria-controls={codeId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <ToolIcon name="chevron" />{expanded ? "Collapse" : "Expand"}
      </button>
      <button className="inline-tool-button" type="button" aria-label="Decrease text size" disabled={!expanded || scale <= 80} onClick={() => setScale(scale - 10)}><ToolIcon name="minus" /></button>
      <button className="inline-tool-button inline-tool-label" type="button" aria-label={`Reset text size, currently ${scale}%`} disabled={!expanded} onClick={() => setScale(100)}>{scale}%</button>
      <button className="inline-tool-button" type="button" aria-label="Increase text size" disabled={!expanded || scale >= 120} onClick={() => setScale(scale + 10)}><ToolIcon name="plus" /></button>
    </div>
    <pre id={codeId} className="project-citation-code" hidden={!expanded} data-scale={scale}><code>{".inline-tool-button {\n  inline-size: 24px;\n  block-size: 24px;\n  padding: 4px;\n}"}</code></pre>
  </div>;
}
