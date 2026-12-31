// A moving layout can fire pointerover/enter, and WebKit can even send a
// stationary pointermove. Compare viewport positions across the whole document,
// including inside a modal. The first real move can have zero movementX/Y.
const pointers = new WeakMap();

/** @param {Document} document */
export function trackPreviewPointer(document) {
  let pointer = pointers.get(document);
  if (!pointer) {
    const record = event => {
      if (event.pointerType === "touch") return;
      pointer.moved = event.clientX !== pointer.x || event.clientY !== pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    pointer = {
      users: 0,
      moved: false,
      release() {
        if (--pointer.users) return;
        document.removeEventListener("pointermove", record, true);
        document.removeEventListener("pointerdown", record, true);
        pointers.delete(document);
      },
    };
    // Sample once in capture, before any list handles the same event.
    document.addEventListener("pointermove", record, true);
    document.addEventListener("pointerdown", record, true);
    pointers.set(document, pointer);
  }
  pointer.users++;
  return pointer;
}
