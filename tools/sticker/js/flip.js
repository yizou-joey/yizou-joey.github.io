// One continuous angle for both faces. Retargeting preserves angular momentum.
Sticker.createTurn = function createTurn() {
  "use strict";
  const referenceDuration = 260, frequency = 75, damping = 0.72;
  const maxSpeed = 1000, maxAcceleration = 36000;
  let angle = 0, velocity = 0, goal = 0;

  function settle(back = goal === 180) {
    angle = goal = back ? 180 : 0;
    velocity = 0;
  }
  function reverse(instant = false) {
    goal = 180 - goal;
    if (instant) settle();
  }
  function advance(elapsed, duration) {
    if (elapsed <= 0 || (angle === goal && velocity === 0)) return;
    // Scale the clock, not the damping ratio. Substeps of at most 0.5 ms keep
    // both the acceleration limit and the small overshoot stable at low FPS.
    const ms = elapsed * referenceDuration / duration;
    const steps = Math.ceil(ms * 2);
    const dt = ms / (1000 * steps);
    for (let i = 0; i < steps; i++) {
      const force = frequency ** 2 * (goal - angle) - 2 * damping * frequency * velocity;
      const acceleration = Math.max(-maxAcceleration, Math.min(maxAcceleration, force));
      velocity = Math.max(-maxSpeed, Math.min(maxSpeed, velocity + acceleration * dt));
      angle += velocity * dt;
      if (Math.abs(goal - angle) < 0.2 && Math.abs(velocity) < 12) {
        settle();
        break;
      }
    }
  }
  return {
    referenceDuration, settle, reverse, advance,
    returnToFront() { goal = 0; },
    get angle() { return angle; },
    get moving() { return angle !== goal || velocity !== 0; }
  };
};

// Project a fixed upper-left light onto the sheet's X and Y tangents. The
// tangents turn with the paper even where the visible coating changes.
Sticker.sheetLight = function sheetLight(spin, yaw, pitch, gain, lightX, lightY) {
  "use strict";
  const radians = Math.PI / 180;
  const ax = pitch * radians, ay = (spin + yaw) * radians;
  const cosY = Math.cos(ay), sinY = Math.sin(ay);
  const z = Math.cos(ax) - lightY * Math.sin(ax);
  const base = lightX * Math.cos(spin * radians) - Math.sin(spin * radians);
  // Retain the study's 2× response to small pointer tilts. A full turn
  // already spans both sides of the light and doesn't need that boost.
  const x = base + 2 * gain * (lightX * cosY - z * sinY - base);
  const y = lightY + 2 * gain * (lightY * Math.cos(ax) + Math.sin(ax) - lightY);
  return {
    x, y,
    // Project back to screen space so the shadow doesn't swap edges at 90°.
    shadowX: x * cosY - lightX,
    shadowY: y - lightY,
    grazing: Math.min(1, gain * sinY ** 4)
  };
};

// Double-print the VR lettering in sheet coordinates so it reads left to
// right after the sheet turns over. Leave paper alpha and fibres in place.
Sticker.vrBackPrint = function vrBackPrint(sample) {
  "use strict";
  const { width, height, printed, surface, ink } = sample;
  const back = { ...sample, printed: printed.slice(), surface: surface.slice(), ink: ink.slice() };
  for (let y = 0; y < height; y++) {
    // In the padded 400px artwork, the year occupies x=41…137, y=42…62.
    // Reflect it inside its own tab; the other lines start at y=73.
    const end = y < 68 ? 41 + 137 : width - 1;
    for (let x = 0; x <= end; x++) {
      const dst = y * width + x, src = y * width + end - x;
      for (let c = 0; c < 3; c++) back.printed[4 * dst + c] = printed[4 * src + c];
      back.surface[dst] = surface[src];
      back.ink[dst] = ink[src];
    }
  }
  return back;
};
