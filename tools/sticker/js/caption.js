// Shared by the offline study and the viewer, including its static paper fallback.
globalThis.Sticker = globalThis.Sticker || {};
(() => {
  "use strict";
  const paper = "Paper Relief";
  const finishes = {
    koala: "Iridescent Lenses",
    otter: "Pearlescent Ink",
    vr: "Blue Foil",
    rooster: "Ceramic Glaze",
    bridge: "Brushed Silver"
  };
  let nextId = 0;

  function span(text, className = "") {
    const node = document.createElement("span");
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  Sticker.mountCaption = function mountCaption(element, id, artwork) {
    const reverse = finishes[id];
    const line = span(`${artwork} `);
    const detail = span("· ", "entry-sticker-detail");
    const finish = span("", "entry-sticker-finish");
    const mark = document.createElement("button");
    const credit = span("", "entry-sticker-credit");
    credit.id = `sticker-credit-${++nextId}`;
    credit.setAttribute("role", "tooltip");
    credit.setAttribute("popover", "hint");
    credit.append(span("My unofficial adaptation,"), " ", span("for display only."));
    mark.type = "button";
    mark.className = "entry-sticker-mark";
    mark.setAttribute("aria-label", "About this adaptation");
    mark.setAttribute("aria-expanded", "false");
    mark.setAttribute("aria-controls", credit.id);
    mark.setAttribute("interestfor", credit.id);
    mark.setAttribute("popovertarget", credit.id);
    mark.setAttribute("popovertargetaction", "show");
    mark.append(span("*"));
    detail.append(finish, " ", mark, credit);
    line.append(detail);
    element.className = "entry-sticker-caption";
    element.replaceChildren(line);

    function onFace(back) {
      finish.textContent = back ? reverse : paper;
      // The invisible grid item reserves the other face, including the unbroken tail.
      const other = `· ${back ? paper : reverse} *`;
      element.dataset.alternate = `${artwork} ${other.replaceAll(" ", "\u00a0")}`;
    }
    onFace(false);

    const controller = new AbortController();
    const { signal } = controller;
    const popover = "popover" in HTMLElement.prototype;
    const anchored = CSS.supports("top: anchor(center)");
    const open = () => popover ? credit.matches(":popover-open") : !credit.hidden;
    let timer, overMark = false, overCredit = false, keyboard = false, deferred = false;
    function placeFallback() {
      const box = mark.getBoundingClientRect();
      credit.style.setProperty("--caption-top", `${element.getBoundingClientRect().top}px`);
      credit.style.setProperty("--mark-center", `${box.top + box.height / 2}px`);
      credit.style.setProperty("--mark-right", `${box.right}px`);
    }
    function sync() {
      mark.setAttribute("aria-expanded", String(open()));
      if (!open()) overCredit = false;
    }
    function show() {
      clearTimeout(timer);
      if (signal.aborted || open() || !mark.isConnected) return;
      if (popover) credit.showPopover({ source: mark });
      else {
        placeFallback();
        credit.hidden = false;
        sync();
      }
    }
    function hide() {
      clearTimeout(timer);
      if (!open()) return;
      if (popover) credit.hidePopover();
      else {
        credit.hidden = true;
        sync();
      }
    }
    function leave() {
      clearTimeout(timer);
      if (!overMark && !overCredit && !keyboard) timer = setTimeout(hide, 150);
    }

    if (popover) {
      if (!anchored) credit.addEventListener("beforetoggle", event => {
        if (event.newState === "open") placeFallback();
      }, { signal });
      if (credit.popover !== "hint") {
        credit.addEventListener("beforetoggle", () => { credit.popover = "auto"; }, { once: true, signal });
      }
      credit.addEventListener("toggle", sync, { signal });
    } else {
      credit.hidden = true;
      mark.addEventListener("click", show, { signal });
      document.addEventListener("pointerdown", event => {
        if (!mark.contains(event.target) && !credit.contains(event.target)) hide();
      }, { signal });
    }

    if (!anchored) window.addEventListener("resize", hide, { signal });

    // Reflow or reopening can move the mark under a stationary pointer.
    // Keyboard focus already opens synchronously; only a mouse move may
    // start a delayed hover.
    credit.addEventListener("interest", event => {
      if (!overMark && !open()) {
        event.preventDefault();
        deferred = true;
      }
    }, { signal });
    mark.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse" || event.buttons || overMark) return;
      overMark = true;
      clearTimeout(timer);
      // Offline study, or the site's conditional polyfill is still loading.
      if (deferred || !("interestForElement" in HTMLButtonElement.prototype)) timer = setTimeout(show, 100);
      deferred = false;
    }, { signal });
    mark.addEventListener("pointerleave", event => {
      if (event.pointerType !== "mouse") return;
      overMark = false;
      leave();
    }, { signal });
    credit.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse") return;
      overCredit = true;
      clearTimeout(timer);
    }, { signal });
    credit.addEventListener("pointerleave", event => {
      if (event.pointerType !== "mouse") return;
      overCredit = false;
      leave();
    }, { signal });
    mark.addEventListener("pointerdown", () => {
      clearTimeout(timer);
      keyboard = false;
    }, { signal });
    mark.addEventListener("focus", () => {
      keyboard = mark.matches(":focus-visible");
      if (keyboard) show();
    }, { signal });
    mark.addEventListener("blur", () => { keyboard = false; leave(); }, { signal });
    credit.addEventListener("loseinterest", event => {
      if (keyboard) event.preventDefault();
    }, { signal });
    document.addEventListener("keydown", event => {
      if (event.key === "Tab" && event.target === mark) hide();
      if (event.key !== "Escape") return;
      clearTimeout(timer);
      // A click can open and dismiss the hint before the original hover
      // delay expires. Some browsers have already hidden it by keydown.
      overMark = false;
      // An Escape that dismisses hover interest can also cancel its parent
      // dialog in the same keystroke. Consume it before either default action.
      if (open()) {
        event.preventDefault();
        hide();
      }
    }, { capture: true, signal });
    window.addEventListener("blur", hide, { signal });
    return {
      onFace,
      destroy() {
        if (signal.aborted) return;
        hide();
        controller.abort();
        mark.removeAttribute("interestfor");
        mark.removeAttribute("popovertarget");
      }
    };
  };
})();
