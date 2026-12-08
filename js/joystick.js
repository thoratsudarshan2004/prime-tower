// Touch joystick for phones: drag the knob inside the ring; reports a
// direction with x (right +) and y (down +), each -1..1, length ≤ 1.

const DEAD_ZONE = 0.12;

/**
 * @param {HTMLElement} ring container (the knob is its first child)
 * @param {(x: number, y: number) => void} onChange
 */
export function createJoystick(ring, onChange) {
  const knob = ring.firstElementChild;
  let pointer = null;

  function setKnob(x, y) {
    const travel = ring.clientWidth / 2 - knob.clientWidth / 2;
    knob.style.transform = `translate(${x * travel}px, ${y * travel}px)`;
  }

  function read(e) {
    const rect = ring.getBoundingClientRect();
    const radius = rect.width / 2;
    let x = (e.clientX - (rect.left + radius)) / radius;
    let y = (e.clientY - (rect.top + radius)) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    setKnob(x, y);
    if (Math.hypot(x, y) < DEAD_ZONE) onChange(0, 0);
    else onChange(x, y);
  }

  function release() {
    pointer = null;
    setKnob(0, 0);
    onChange(0, 0);
  }

  ring.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pointer = e.pointerId;
    // Keep the drag when the finger slides off the ring; capture can fail
    // for a pointer the browser no longer tracks, which is harmless here.
    if (ring.hasPointerCapture && !ring.hasPointerCapture(pointer)) {
      try { ring.setPointerCapture(pointer); } catch { /* drag still works inside the ring */ }
    }
    read(e);
  });
  ring.addEventListener('pointermove', (e) => { if (e.pointerId === pointer) read(e); });
  ring.addEventListener('pointerup', release);
  ring.addEventListener('pointercancel', release);
  return { reset: release };
}
