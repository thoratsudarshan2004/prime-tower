import * as THREE from 'three';
import { createFollowCamera } from './followCamera.js';

// Third-person controller: the camera follows behind the player like in a
// game. W / ↑ walks the way the camera looks, S / ↓ walks back toward it,
// A D / ← → (or Q E) swing the camera round, Shift runs, mouse drag looks
// around and the wheel zooms. Walls pull the camera in (or up, over the
// shoulder) so the player always stays in view; see followCamera.js.

const RADIUS = 0.2;
const WALK = 1.6;
const RUN = 3.2;
const ACCEL = 10;
const TURN_SPEED = 1.9;
const FACE_SPEED = 12;
const MOUSE = 0.004;
const PITCH_MIN = -0.3;
const PITCH_MAX = 1.1;
const PITCH_REST = 0.18;
const DIST_MIN = 1.2;
const DIST_MAX = 7;
const DIST_REST = 3.2;
const TARGET_H = 1.55;
const HIDE_DIST = 0.6;
const TAP_SECONDS = 0.12;
// Pushing the touch stick this far (0..1) breaks into a run.
const STICK_RUN = 0.97;

const KEYS = Object.freeze({
  forward: ['ArrowUp', 'KeyW'],
  back: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA', 'KeyQ'],
  right: ['ArrowRight', 'KeyD', 'KeyE'],
  run: ['ShiftLeft', 'ShiftRight'],
});
const HANDLED = new Set(Object.values(KEYS).flat());

/** @typedef {{minX:number,maxX:number,minZ:number,maxZ:number}} Box */

function blocked(colliders, x, z) {
  return colliders.some((c) => x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ);
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement} surface element receiving drag / wheel
 * @param {{ root: THREE.Object3D, animate: (dt:number, speed:number) => void }} character
 */
export function createPlayerController(camera, surface, character) {
  const pressed = new Set();
  const taps = new Map();
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  const follow = createFollowCamera(camera);
  let yaw = 0;
  let pitch = PITCH_REST;
  let dist = DIST_REST;
  let facing = 0;
  let speed = 0;
  let enabled = false;
  let drag = null;
  let stick = { x: 0, y: 0 };
  /** @type {{ colliders: () => ReadonlyArray<Box>, occluders: () => THREE.Object3D[], maxCamY: (x:number, z:number) => number, maxCamDist: (x:number, z:number) => number }} */
  let world = { colliders: () => [], occluders: () => [], maxCamY: () => Infinity, maxCamDist: () => Infinity };

  camera.rotation.order = 'YXZ';
  const isDown = (list) => list.some((k) => pressed.has(k) || taps.has(k));

  function onKey(e, down) {
    if (!enabled || !HANDLED.has(e.code) || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    if (down) { pressed.add(e.code); taps.set(e.code, TAP_SECONDS); } else pressed.delete(e.code);
  }
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => { pressed.clear(); taps.clear(); });

  surface.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    drag = { x: e.clientX, y: e.clientY };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!enabled || !drag) return;
    yaw -= (e.clientX - drag.x) * MOUSE;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * MOUSE, PITCH_MIN, PITCH_MAX);
    drag = { x: e.clientX, y: e.clientY };
  });
  surface.addEventListener('pointerup', () => { drag = null; });
  surface.addEventListener('wheel', (e) => {
    if (!enabled) return;
    e.preventDefault();
    dist = THREE.MathUtils.clamp(dist + Math.sign(e.deltaY) * 0.4, DIST_MIN, DIST_MAX);
  }, { passive: false });

  /** Wanted heading and speed from the keys, or from the touch stick. */
  function intent() {
    const mag = Math.min(1, Math.hypot(stick.x, stick.y));
    if (mag > 0) {
      // Stick up walks where the camera looks, sideways walks across it.
      const dx = -Math.sin(yaw) * -stick.y + Math.cos(yaw) * stick.x;
      const dz = -Math.cos(yaw) * -stick.y - Math.sin(yaw) * stick.x;
      const running = isDown(KEYS.run) || mag > STICK_RUN;
      return { heading: Math.atan2(dx, dz), speed: running ? RUN : WALK * Math.min(1, mag / 0.8) };
    }
    const input = (isDown(KEYS.forward) ? 1 : 0) - (isDown(KEYS.back) ? 1 : 0);
    if (input === 0) return null;
    // Forward is where the camera looks; back walks toward the camera.
    return { heading: yaw + (input > 0 ? Math.PI : 0), speed: isDown(KEYS.run) ? RUN : WALK };
  }

  function move(dt) {
    yaw += ((isDown(KEYS.left) ? 1 : 0) - (isDown(KEYS.right) ? 1 : 0)) * TURN_SPEED * dt;
    const want = intent();
    speed += ((want?.speed ?? 0) - speed) * Math.min(1, dt * ACCEL);
    if (want) facing += wrapAngle(want.heading - facing) * Math.min(1, dt * FACE_SPEED);
    if (speed < 0.01) { speed = 0; return 0; }
    const dx = Math.sin(facing) * speed * dt;
    const dz = Math.cos(facing) * speed * dt;
    const colliders = world.colliders();
    let moved = 0;
    if (!blocked(colliders, pos.x + dx, pos.z)) { pos.x += dx; moved += Math.abs(dx); }
    if (!blocked(colliders, pos.x, pos.z + dz)) { pos.z += dz; moved += Math.abs(dz); }
    return dt > 0 ? moved / dt : 0;
  }

  function placeCamera(dt) {
    target.set(pos.x, pos.y + TARGET_H, pos.z);
    const ceiling = Math.min(world.maxCamY(pos.x, pos.z), world.maxCamY(camera.position.x, camera.position.z));
    const shown = follow.update(dt, {
      target,
      yaw,
      pitch,
      want: Math.min(dist, world.maxCamDist(pos.x, pos.z)),
      occluders: world.occluders(),
      ceilingY: pos.y + ceiling,
    });
    character.root.visible = shown > HIDE_DIST;
  }

  function tickTaps(dt) {
    for (const [code, left] of taps) {
      if (left - dt <= 0) taps.delete(code);
      else taps.set(code, left - dt);
    }
  }

  return {
    update(dt) {
      if (!enabled) return;
      const groundSpeed = move(dt);
      tickTaps(dt);
      character.root.position.copy(pos);
      character.root.rotation.y = facing;
      character.animate(dt, groundSpeed);
      placeCamera(dt);
    },
    /** Swaps the walkable world (colliders, camera occluders, ceiling height). */
    setWorld(next) { world = { ...world, ...next }; follow.reset(); },
    /** Puts the player at (x, z) facing `heading` with the camera behind. */
    place(x, z, heading, y = 0) {
      pos.set(x, y, z);
      facing = heading;
      yaw = heading + Math.PI;
      pitch = PITCH_REST;
      speed = 0;
      follow.reset();
    },
    setEnabled(value) { enabled = value; pressed.clear(); taps.clear(); drag = null; speed = 0; stick = { x: 0, y: 0 }; },
    /** Touch stick direction, x right / y down, each -1..1. */
    setStick(x, y) { stick = { x: Number(x) || 0, y: Number(y) || 0 }; },
    press(code, down) {
      if (down) { pressed.add(code); taps.set(code, TAP_SECONDS); } else pressed.delete(code);
    },
    get position() { return { x: pos.x, z: pos.z }; },
    get facing() { return facing; },
  };
}
