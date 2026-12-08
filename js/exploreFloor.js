import * as THREE from 'three';
import { createCore } from './exploreCore.js';
import { makeRoomLights, roomAt } from './interior.js';
import { addSite } from './site.js';
import { WINGS } from './themes.js';
import { CEILING_H, FAN_HUB_DROP } from './dims.js';
import { transformBox } from './exploreKit.js';
import { animateDoors } from './flatDoors.js';
import { STILT_HEIGHT } from './parkingPlan.js';
import { HALF_W, FLAT_D, SIDES } from './flatFrame.js';

// One walkable residential floor: the four themed flats (A, B, C, D) around
// the lift lobby, as on drawing A-101. The same world serves floors 1-9:
// changing floor relabels the doors and drops the ground further below.

const FLOOR_H = 3;
const FAN_SPEED = 9;
// Below the ceiling-fan blades (hub CEILING_H - FAN_HUB_DROP), so the
// follow camera never swings through a fan.
const CAM_CEILING = CEILING_H - FAN_HUB_DROP - 0.4;
// Main doors open onto the lobby at x = ±2, |z| ≈ 0.9. From the lobby only
// flats whose door is this close are furnished; inside a flat, only that
// flat. Every flat's walls always draw.
const DOORS = Object.freeze(SIDES.map(([sx, sz]) => [sx * 2, sz * 0.9]));
const DOOR_VIEW = 3.2;
const DOOR_REACH = 1.5;
// Furthest the follow camera sits back: rooms are 3-4 m across.
const FLAT_CAM_DIST = 2.4;
const LOBBY_CAM_DIST = 3;
const inCore = (x, z) => Math.abs(x) < 2 && Math.abs(z) < 6.2;

/** Which flats (1..4) can be seen from (x, z). */
function visibleUnits(x, z) {
  if (!inCore(x, z)) return [unitAt(x, z)];
  const dist = DOORS.map(([dx, dz]) => Math.hypot(x - dx, z - dz));
  const near = dist.map((d, i) => (d < DOOR_VIEW ? i + 1 : 0)).filter(Boolean);
  return near.length ? near : [dist.indexOf(Math.min(...dist)) + 1];
}

const unitAt = (x, z) => SIDES.findIndex(([sx, sz]) => Math.sign(x || 1) === sx && Math.sign(z || 1) === sz) + 1;

function place(object, unit) {
  const [sx, sz] = SIDES[unit - 1];
  object.scale.set(-sx, 1, -sz);
  object.position.set(sx * HALF_W, 0, sz * FLAT_D);
}

/** World point -> flat-A plan coordinates of the flat it lies in. */
function toFlat(unit, x, z) {
  const [sx, sz] = SIDES[unit - 1];
  return { x: HALF_W - x * sx, z: FLAT_D - z * sz };
}

function addOutside(scene) {
  const outside = new THREE.Group();
  addSite(outside);
  scene.add(outside);
  return outside;
}

function addSky(scene, environment) {
  scene.background = new THREE.Color(0xcfe6ff);
  scene.fog = new THREE.Fog(0xcfe6ff, 70, 280);
  scene.environment = environment;
  scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x8a7f70, 0.75));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.4);
  sun.position.set(-20, 30, -25);
  scene.add(sun);
}

/**
 * Builds the floor from the interior's themed flats. Call after the real
 * furniture models have loaded so the copies include them.
 * @param {ReturnType<import('./interior.js').createInterior>} interior
 */
export function createFloorWorld(interior) {
  const scene = new THREE.Scene();
  addSky(scene, interior.scene.environment);
  const outside = addOutside(scene);
  const core = createCore({ ground: false, height: CEILING_H });
  scene.add(core.group);

  const flats = WINGS.map((wing, i) => {
    const unit = i + 1;
    const copy = interior.exploreCopy(wing);
    place(copy.model, unit);
    scene.add(copy.model);
    const [sx, sz] = SIDES[i];
    const colliders = copy.colliders.map((b) => transformBox(b, sx, sz, sx * HALF_W, sz * FLAT_D));
    // Walls, floors and the main door always draw; the rest is culled.
    // Parts already hidden (procedural stand-ins replaced by real models,
    // e.g. the old fan under a real ceiling fan) stay hidden: never cull them back in.
    const shell = (o) => o.userData.wall || o.userData.floor || o.name === 'mainDoor';
    const details = copy.model.children.filter((o) => o.visible && !shell(o) && !copy.doors.some((d) => d.pivot === o));
    const doors = copy.doors.map((d) => ({
      door: d,
      unit,
      box: transformBox(d.collider, sx, sz, sx * HALF_W, sz * FLAT_D),
      x: sx * (HALF_W - d.centre[0]),
      z: sz * (FLAT_D - d.centre[1]),
    }));
    return { unit, wing, ...copy, colliders, details, doors };
  });
  const fixed = Object.freeze([...flats.flatMap((f) => f.colliders)]);
  const allDoors = flats.flatMap((f) => f.doors);
  const doorStates = allDoors.map((d) => d.door);
  /** Doorways blocked by a door that is not (nearly) fully open. */
  const shutDoors = () => allDoors.filter((d) => d.door.amount < 0.9 || d.door.target === 0).map((d) => d.box);
  // Door leaves block the camera too, so it never ends up inside a door.
  const leaves = [];
  for (const f of flats) for (const d of f.doors) d.door.pivot.traverse((o) => { if (o.isMesh) leaves.push(o); });
  const occluders = Object.freeze([...flats.flatMap((f) => f.walls), ...leaves, ...core.occluders]);
  const spinners = flats.flatMap((f) => f.spinners);

  // One set of room lights follows the player to the flat they are in.
  const rig = makeRoomLights();
  scene.add(rig);
  let litUnit = 0;
  let shownKey = '';
  let floor = 1;

  function cullFlats(x, z) {
    const units = visibleUnits(x, z);
    const key = units.join();
    if (key === shownKey) return;
    shownKey = key;
    for (const f of flats) {
      const show = units.includes(f.unit);
      for (const o of f.details) o.visible = show;
    }
  }

  function zoneName(x, z) {
    const lift = core.liftAt(x, z);
    if (lift >= 0) return `Lift ${lift + 1}`;
    if (inCore(x, z)) return core.atStairs(x, z) ? 'Staircase' : 'Lift lobby';
    const unit = unitAt(x, z);
    const p = toFlat(unit, x, z);
    const room = roomAt(p.x, p.z);
    return `Flat ${floor}0${unit} · ${room?.name ?? 'Passage'}`;
  }

  return {
    get floor() { return floor; },
    scene,
    core,
    colliders: () => [...fixed, ...shutDoors(), ...core.colliders()],
    /** Nearest flat door within reach of (x, z), or null. */
    doorNear(x, z) {
      let best = null;
      for (const d of allDoors) {
        const dist = Math.hypot(x - d.x, z - d.z);
        if (dist < DOOR_REACH && (!best || dist < best.dist)) best = { ...d, dist };
      }
      return best && { name: best.door.name, unit: best.unit, isOpen: best.door.target === 1, ref: best };
    },
    /** Opens or closes a door; refuses to shut it on the player. */
    toggleDoor(found, player) {
      const { door, box } = found.ref;
      if (door.target === 1) {
        const r = 0.22;
        const inWay = player.x + r > box.minX && player.x - r < box.maxX && player.z + r > box.minZ && player.z - r < box.maxZ;
        if (inWay) return false;
      }
      door.target = door.target === 1 ? 0 : 1;
      return true;
    },
    occluders: () => occluders,
    maxCamY: () => CAM_CEILING,
    maxCamDist: (x, z) => (inCore(x, z) ? LOBBY_CAM_DIST : FLAT_CAM_DIST),
    zone: (x, z) => zoneName(x, z),
    toWorld(unit, flatX, flatZ) {
      const [sx, sz] = SIDES[unit - 1];
      return { x: sx * (HALF_W - flatX), z: sz * (FLAT_D - flatZ), sx, sz };
    },
    setFloor(n, label) {
      floor = n;
      outside.position.y = -(STILT_HEIGHT + (n - 1) * FLOOR_H);
      core.setFloor(n, label);
    },
    setActive() {},
    update(dt, player) {
      core.update(dt, player);
      animateDoors(doorStates, dt);
      for (const s of spinners) s.rotation.y += FAN_SPEED * dt;
      cullFlats(player.x, player.z);
      const unit = unitAt(player.x, player.z);
      if (unit !== litUnit) {
        litUnit = unit;
        place(rig, unit);
      }
    },
  };
}
