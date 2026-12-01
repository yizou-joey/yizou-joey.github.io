import React, { useEffect, useRef, useState } from "react";
import { copyCitationText } from "./behavior.js";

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
    <Heading id={titleId} className="type-title-section">BibTeX</Heading>
    <div className="project-citation-frame">
      <button className="project-citation-copy" type="button" aria-label="Copy BibTeX" hidden={!ready} data-copied={feedback.copied === true ? "" : undefined} onClick={copy}>
        {/* Tabler Outline icons; license: files/icons/tabler-LICENSE.txt */}
        <svg className="project-citation-copy-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" /><path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" /></svg>
        <svg className="project-citation-check-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5l10 -10" /></svg>
      </button>
      <pre className="project-citation-code"><code>{bibtex}</code></pre>
    </div>
    <span className="project-citation-status" role="status" data-failed={feedback.copied === false ? "" : undefined}>{feedback.message}</span>
  </section>;
}
