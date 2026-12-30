import React, { useEffect, useRef, useState } from "react";
import { copyCitationText } from "./behavior.js";
import { ToolIcon } from "../tool-icon";

export function Citation({ bibtex, headingLevel = "h2", instanceId }: { bibtex: string; headingLevel?: "h2" | "h3"; instanceId: string }) {
  if (!["h2", "h3"].includes(headingLevel)) throw new Error(`Unsupported project citation heading level: ${headingLevel}`);
  if (typeof instanceId !== "string" || !instanceId || /[\s\u0000]/u.test(instanceId)) {
    throw new Error("Project citation instanceId must be a non-empty HTML token without whitespace.");
  }
  const titleId = `${instanceId}-title`;
  const Heading = headingLevel;
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState<{ copied?: boolean; message: string }>({ message: "" });
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastMessage = useRef("");
  useEffect(() => {
    setReady(true);
    return () => { request.current++; clearTimeout(timer.current); };
  }, []);
  const copy = async () => {
    const current = ++request.current;
    clearTimeout(timer.current);
    const copied = await copyCitationText(bibtex);
    if (current !== request.current) return;
    const message = copied ? "BibTeX copied." : "Copy failed.";
    lastMessage.current = message === lastMessage.current ? `${message}\u00a0` : message;
    setFeedback({ copied, message: lastMessage.current });
    timer.current = setTimeout(() => setFeedback({ message: "" }), 2000);
  };
  return <section className="project-section project-citation" aria-labelledby={titleId}>
    <Heading id={titleId} className={headingLevel === "h2" ? "type-heading-md" : "type-heading-sm"}>BibTeX</Heading>
    <div className="project-citation-frame">
      <button className="project-citation-copy inline-tool-button" type="button" title="Copy BibTeX" aria-label="Copy BibTeX" hidden={!ready} data-copied={feedback.copied === true ? "" : undefined} onClick={copy}>
        <ToolIcon name={feedback.copied ? "check" : "copy"} />
      </button>
      <pre className="project-citation-code"><code>{bibtex}</code></pre>
    </div>
    <span className="project-citation-status" role="status" data-failed={feedback.copied === false ? "" : undefined}>{feedback.message}</span>
  </section>;
}
