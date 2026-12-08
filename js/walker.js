import * as THREE from 'three';

const EYE_HEIGHT = 1.45;
const RADIUS = 0.22;
// Rooms open with the view tilted slightly down, toward the furniture.
const REST_PITCH = 0.1;
const WALK_SPEED = 2.2;
const RUN_MULTIPLIER = 1.8;
const TURN_SPEED = 1.9;
const MOUSE_SENSITIVITY = 0.0035;
const MAX_PITCH = 1.2;
const GLIDE_SECONDS = 0.7;
const TAP_SECONDS = 0.12;

const FORWARD_KEYS = ['ArrowUp', 'KeyW'];
const BACK_KEYS = ['ArrowDown', 'KeyS'];
const TURN_LEFT_KEYS = ['ArrowLeft', 'KeyQ'];
const TURN_RIGHT_KEYS = ['ArrowRight', 'KeyE'];
const STRAFE_LEFT_KEYS = ['KeyA'];
const STRAFE_RIGHT_KEYS = ['KeyD'];

export function yawTowards(from, to) {
  return Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
}

function hits(colliders, x, z) {
  return colliders.some((c) =>
    x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ);
}

/**
 * First-person walker: arrow keys / WASD to move, mouse drag to look.
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement} surface element that receives drag-to-look
 * @param {() => ReadonlyArray<{minX:number,maxX:number,minZ:number,maxZ:number}>} getColliders
 *   colliders of the flat currently shown
 */
export function createWalker(camera, surface, getColliders) {
  const pressed = new Set();
  const pos = { x: 0, z: 0 };
  let yaw = 0;
  let pitch = 0;
  let glide = null;
  let enabled = false;
  let drag = null;

  camera.rotation.order = 'YXZ';

  // A quick tap still produces a short step: each keydown keeps the key
  // "active" for at least TAP_SECONDS even if keyup arrives immediately.
  const tapTimers = new Map();
  const isDown = (keys) => keys.some((k) => pressed.has(k) || tapTimers.has(k));

  function onKey(e, down) {
    if (!enabled || e.target instanceof HTMLInputElement) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    if (down) {
      pressed.add(e.code);
      tapTimers.set(e.code, TAP_SECONDS);
    } else {
      pressed.delete(e.code);
    }
  }

  function tickTaps(dt) {
    for (const [code, left] of tapTimers) {
      if (left - dt <= 0) tapTimers.delete(code);
      else tapTimers.set(code, left - dt);
    }
  }
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => { pressed.clear(); tapTimers.clear(); });

  surface.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    drag = { x: e.clientX, y: e.clientY };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!enabled || !drag) return;
    yaw += (e.clientX - drag.x) * MOUSE_SENSITIVITY;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * MOUSE_SENSITIVITY, -MAX_PITCH, MAX_PITCH);
    drag = { x: e.clientX, y: e.clientY };
  });
  surface.addEventListener('pointerup', () => { drag = null; });

  function teleport(spawn, look, smooth = true) {
    const targetYaw = yawTowards(spawn, look);
    if (!smooth) {
      pos.x = spawn[0];
      pos.z = spawn[1];
      yaw = targetYaw;
      pitch = REST_PITCH;
      glide = null;
      return;
    }
    // shortest rotation
    const dYaw = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
    glide = { t: 0, startedAt: performance.now(), from: { x: pos.x, z: pos.z, yaw, pitch }, to: { x: spawn[0], z: spawn[1], yaw: yaw + dYaw, pitch: REST_PITCH } };
  }

  function updateGlide() {
    glide.t = Math.min(1, (performance.now() - glide.startedAt) / (GLIDE_SECONDS * 1000));
    const k = glide.t * glide.t * (3 - 2 * glide.t);
    const { from, to } = glide;
    pos.x = from.x + (to.x - from.x) * k;
    pos.z = from.z + (to.z - from.z) * k;
    yaw = from.yaw + (to.yaw - from.yaw) * k;
    pitch = from.pitch + (to.pitch - from.pitch) * k;
    if (glide.t >= 1) glide = null;
  }

  function updateKeys(dt) {
    const turn = (isDown(TURN_LEFT_KEYS) ? 1 : 0) - (isDown(TURN_RIGHT_KEYS) ? 1 : 0);
    yaw += turn * TURN_SPEED * dt;

    const forward = (isDown(FORWARD_KEYS) ? 1 : 0) - (isDown(BACK_KEYS) ? 1 : 0);
    const strafe = (isDown(STRAFE_RIGHT_KEYS) ? 1 : 0) - (isDown(STRAFE_LEFT_KEYS) ? 1 : 0);
    if (!forward && !strafe) return;

    const speed = WALK_SPEED * (pressed.has('ShiftLeft') || pressed.has('ShiftRight') ? RUN_MULTIPLIER : 1) * dt;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const dx = (-sin * forward + cos * strafe) * speed;
    const dz = (-cos * forward - sin * strafe) * speed;
    const colliders = getColliders();
    if (!hits(colliders, pos.x + dx, pos.z)) pos.x += dx;
    if (!hits(colliders, pos.x, pos.z + dz)) pos.z += dz;
  }

  function update(dt) {
    if (!enabled) return;
    if (glide) updateGlide();
    else updateKeys(dt);
    tickTaps(dt);
    camera.position.set(pos.x, EYE_HEIGHT, pos.z);
    camera.rotation.set(-pitch, yaw, 0);
  }

  return {
    update,
    teleport,
    setEnabled(value) { enabled = value; pressed.clear(); tapTimers.clear(); drag = null; },
    press(code, down) { if (down) pressed.add(code); else pressed.delete(code); },
    get position() { return { x: pos.x, z: pos.z }; },
    get yaw() { return yaw; },
  };
}
