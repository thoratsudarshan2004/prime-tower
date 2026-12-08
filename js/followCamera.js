import * as THREE from 'three';

// Third-person camera that never loses the player behind a wall.
//  - It probes with five rays (a thin "tube" the size of the camera), so it
//    cannot slide into a wall corner or a door jamb beside the centre line.
//  - When a wall is too close behind, it tries other angles: higher up
//    (looking down over the shoulder) and swung a little to either side,
//    and keeps the one that shows the player from furthest away. The swing
//    eases back once the player walks clear. Walking still follows the
//    player's own camera heading, so controls never change.
//  - It closes in at once when something gets in the way and eases back
//    out smoothly, so it never jumps.
//  - Rooms can cap the distance (indoors the camera stays near the player).

const CAM_RADIUS = 0.22; // half size of the probing tube
const WALL_PAD = 0.25; // gap kept between camera and the wall it backs onto
const MIN_DIST = 0.05;
const GOOD_DIST = 1.5; // closer than this, a higher angle is tried
const LIFT_STEPS = Object.freeze([0, 0.4, 0.8]); // extra pitch tried (radians)
const SWING_STEPS = Object.freeze([0, 0.6, -0.6, 1.2, -1.2]); // extra yaw tried
const SWING_COST = 0.35; // metres of view a radian of swing must win
const PITCH_LIMIT = 1.35;
const EASE_OUT = 3.5; // per second, distance coming back out
const EASE_ANGLE = 4; // per second, angle change
const SEARCH_EVERY = 0.12; // seconds between angle searches

export function createFollowCamera(camera) {
  const raycaster = new THREE.Raycaster();
  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const offsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  let lift = 0; // applied extra pitch
  let swing = 0; // applied extra yaw
  let goal = { lift: 0, swing: 0 };
  let current = null; // applied distance
  let searchIn = 0;

  function direction(yaw, pitch, out) {
    return out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  /** Free distance from `target` along (yaw, pitch), up to `far`. */
  function clearance(target, yaw, pitch, far, occluders, ceilingY) {
    direction(yaw, pitch, dir);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    up.crossVectors(dir, right).normalize();
    let free = far;
    // The ceiling bounds the camera height: stop where the ray reaches it.
    const rise = dir.y;
    if (rise > 0.01) free = Math.min(free, Math.max(0, (ceilingY - target.y) / rise));
    if (occluders.length === 0) return free;
    for (const [a, b] of offsets) {
      origin.copy(target).addScaledVector(right, a * CAM_RADIUS).addScaledVector(up, b * CAM_RADIUS);
      raycaster.set(origin, dir);
      raycaster.far = free + WALL_PAD;
      const hit = raycaster.intersectObjects(occluders, false)[0];
      if (hit) free = Math.min(free, hit.distance - WALL_PAD);
    }
    return Math.max(MIN_DIST, free);
  }

  /** Extra pitch and yaw that see the player from furthest away. */
  function bestAngle(target, yaw, pitch, want, occluders, ceilingY) {
    const base = clearance(target, yaw, pitch, want, occluders, ceilingY);
    if (base >= Math.min(want, GOOD_DIST)) return { lift: 0, swing: 0 };
    let best = { lift: 0, swing: 0, score: base };
    for (const s of SWING_STEPS) {
      for (const step of LIFT_STEPS) {
        const p = Math.min(PITCH_LIMIT, pitch + step);
        const d = clearance(target, yaw + s, p, want, occluders, ceilingY);
        const score = Math.min(d, want) - SWING_COST * Math.abs(s);
        if (score > best.score + 0.1) best = { lift: p - pitch, swing: s, score };
      }
    }
    return best;
  }

  return {
    /**
     * @param {number} dt
     * @param {{ target: THREE.Vector3, yaw: number, pitch: number, want: number,
     *   occluders: THREE.Object3D[], ceilingY: number }} view
     * @returns {number} distance from the camera to the target
     */
    update(dt, { target, yaw, pitch, want, occluders, ceilingY }) {
      searchIn -= dt;
      if (searchIn <= 0) {
        searchIn = SEARCH_EVERY;
        goal = bestAngle(target, yaw, pitch, want, occluders, ceilingY);
      }
      const k = Math.min(1, dt * EASE_ANGLE);
      lift += (goal.lift - lift) * k;
      swing += (goal.swing - swing) * k;
      const p = Math.min(PITCH_LIMIT, pitch + lift);
      const y = yaw + swing;
      const safe = clearance(target, y, p, want, occluders, ceilingY);
      // In at once when blocked, out gently when the way clears.
      current = current === null || safe < current ? safe : current + (safe - current) * Math.min(1, dt * EASE_OUT);
      camera.position.copy(target).addScaledVector(direction(y, p, dir), current);
      camera.lookAt(target);
      return current;
    },
    /** Forget the smoothing (after a teleport or a world change). */
    reset() {
      current = null;
      lift = 0;
      swing = 0;
      goal = { lift: 0, swing: 0 };
      searchIn = 0;
    },
  };
}
