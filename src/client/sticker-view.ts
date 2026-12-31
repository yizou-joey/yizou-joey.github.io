// These classic scripts also run directly from disk in the offline workshop.
// Nearby rows may import the module. Only a focused sticker creates a stage.
import "../../tools/sticker/js/lighting.js";
import "../../tools/sticker/js/flip.js";
import "../../tools/sticker/js/sheet.js";
import "../../tools/sticker/js/sticker-renderer.js";

type Print = {
  id: string;
  width: number;
  height: number;
  printed: Uint8ClampedArray;
  surface: Float32Array;
  noise: Float32Array;
  ink: Float32Array;
  spot: Float32Array;
  backPrint?: Print;
};

type Materials = {
  defaults: { x: number; y: number };
  fibres(width: number, height: number): Float32Array;
};
type Sheet = {
  refresh(): void;
  redraw(): void;
  flip(instant: boolean): void;
  leave(animation?: Animation): void;
  destroy(): void;
};
type Draw = (back: boolean, x: number, y: number, grazing: number) => void;
export type Press = { id: number; x: number; y: number; dragged: boolean };
declare const Sticker: {
  createLighting(): Materials;
  vrBackPrint(sample: Print): Print;
  createRenderer(surface: HTMLElement, materials: Materials, onLoss: () => void): {
    bind(sample: Print, engine: "auto" | "static"): string;
    clear(): void;
    draw: Draw;
  };
  mountSheet(options: {
    button: HTMLButtonElement; flight: HTMLElement; surface: HTMLElement; edge: HTMLElement;
    viewer: HTMLDialogElement; sample: Print; draw: Draw; defaults: Materials["defaults"];
    reduced: MediaQueryList; opening?: Animation; press?: Press; onFace(back: boolean): void;
  }): Sheet;
};

// One lossless image, with the unlit artwork above the height and coating
// channels. All expensive contour, distance and relief work happens at build time.
type PrintSpec = { id: string; height: number };
function unpack({ id, height }: PrintSpec, map: HTMLImageElement, materials: Materials): Print {
  const width = map.naturalWidth;
  if (width !== 400 || map.naturalHeight !== height * 2) throw new Error("Invalid sticker map");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 2 * height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(map, 0, 0);
  const printed = ctx.getImageData(0, 0, width, height).data;
  const field = ctx.getImageData(0, height, width, height).data;
  const surface = new Float32Array(width * height), mask = new Float32Array(width * height);
  for (let i = 0; i < surface.length; i++) {
    const p = i * 4;
    // The VR back moves lettering over previously transparent paper pixels.
    if (!printed[p + 3]) printed[p] = printed[p + 1] = printed[p + 2] = 255;
    surface[i] = (field[p] * 256 + field[p + 1]) / 4095;
    mask[i] = field[p + 2] / 255;
  }
  // A print has one special finish, using either the ink or the spot channel.
  const sample: Print = { id, width, height, printed, surface, noise: materials.fibres(width, height), ink: mask, spot: mask };
  if (id === "vr") sample.backPrint = Sticker.vrBackPrint(sample);
  return sample;
}

export function createStickerStage() {
  const materials = Sticker.createLighting();
  const surface = document.createElement("span"), edge = document.createElement("span");
  surface.className = "entry-sticker-sheet";
  edge.className = "entry-sticker-edge";
  surface.setAttribute("aria-hidden", "true");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Reuse the program/context across opens, releasing every texture on exit.
  let rebind: (() => void) | undefined;
  let primed = false;
  const renderer = Sticker.createRenderer(surface, materials, () => {
    primed = false;
    rebind?.();
  });

  async function waitForDraw(gl: WebGL2RenderingContext, signal: AbortSignal) {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    const deadline = performance.now() + 160;
    try {
      do {
        await new Promise(requestAnimationFrame);
      } while (!signal.aborted && performance.now() < deadline &&
        gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED);
    } finally {
      gl.deleteSync(fence);
    }
  }

  async function prepare(print: PrintSpec, map: HTMLImageElement, signal: AbortSignal) {
    const sample = unpack(print, map, materials);
    // Keep shader compilation out of the frame that decoded the image.
    await new Promise(resolve => setTimeout(resolve, 0));
    if (document.hidden) await new Promise(requestAnimationFrame);
    if (signal.aborted) return;
    const still = reduced.matches;
    const clear = () => renderer.clear();
    signal.addEventListener("abort", clear, { once: true });
    try {
      const backend = renderer.bind(sample, still ? "static" : "auto");
      if (backend === "WebGL 2" && !primed) {
        // Compositing a cold shader's first draw can block the opening flight.
        // Keep the static button live until the GPU signals completion. Never
        // synchronously wait for it, or hold up input on a stalled driver.
        const gl = surface.querySelector("canvas")!.getContext("webgl2")!;
        renderer.draw(false, materials.defaults.x / 100, materials.defaults.y / 100, 0);
        primed = true;
        await waitForDraw(gl, signal);
        if (signal.aborted) return;
        if (!primed || gl.isContextLost() || reduced.matches !== still) {
          renderer.bind(sample, reduced.matches ? "static" : "auto");
        }
      }
      return sample;
    } catch (error) {
      clear();
      throw error;
    } finally {
      signal.removeEventListener("abort", clear);
    }
  }
  function mount(viewer: HTMLDialogElement, button: HTMLButtonElement, sample: Print,
    onFace: (back: boolean) => void, press?: Press) {
    const opening = button.getAnimations()[0];
    const sheet = Sticker.mountSheet({
      button, flight: button, surface, edge, viewer, sample, draw: renderer.draw,
      defaults: materials.defaults, reduced, opening, press, onFace,
    });
    let landing: Animation | undefined;
    function bind() {
      renderer.bind(sample, reduced.matches ? "static" : "auto");
      sheet.refresh();
      sheet.redraw();
    }
    function changeMotion() {
      if (reduced.matches) {
        opening?.cancel();
        landing?.cancel();
      }
      bind();
    }
    function destroy() {
      reduced.removeEventListener("change", changeMotion);
      rebind = undefined;
      sheet.destroy();
      renderer.clear();
      surface.remove();
      edge.remove();
    }
    try {
      rebind = bind;
      sheet.refresh();
      sheet.redraw();
      // Only hide the existing image once the first replacement frame exists.
      button.append(edge, surface);
      reduced.addEventListener("change", changeMotion);
    } catch (error) {
      destroy();
      throw error;
    }
    return {
      flip: sheet.flip,
      leave(animation?: Animation) {
        landing = animation;
        sheet.leave(animation);
      },
      destroy,
    };
  }
  return { prepare, mount };
}
