import * as THREE from 'three';
import { FLOORS, FLATS, STATUS_COLORS, PROJECT } from './data.js';
import { signTexture } from './textures.js';
import { addSite } from './site.js';
import { EXTERIOR } from './themes.js';
import { addStiltParking } from './stiltParking.js';
import { crownSign } from './signage.js';
import { STILT_HEIGHT, FLOOR_HEIGHT, STILT_COLUMNS } from './parkingPlan.js';
import { createSkyMood } from './skyMood.js';

// Tower from the real blueprint (A-101 / A-201): 22 × 23 m, 4.2 m stilt
// parking (G-101) + 9 floors at 3 m, 4 flats per floor around a 4 m core (stair, lobby, two
// lifts) with open-to-sky light wells front and back. Flats A + B have their
// 9 m balconies on the garden side (-z), C + D on the main road (+z).
// Finishes follow the exterior colour sheet: warm off-white walls, charcoal
// balcony bands and parapet, wood-finish louvers over the light wells, stone
// stilt columns, tinted glass railings and warm 3000K facade up-lights.

const FLOOR_H = FLOOR_HEIGHT;
const STILT_H = STILT_HEIGHT;
const FLAT_W = 9;
const FLAT_D = 11.5;
const CORE_HALF = 2;
const BAL_D = 1.5;
const PARAPET_H = 1.2;
const HALF_W = CORE_HALF + FLAT_W; // 11
const HALF_D = FLAT_D; // 11.5

export const FOOTPRINT = Object.freeze({ halfW: HALF_W, halfD: HALF_D + BAL_D });

const COLOR = Object.freeze({
  wall: EXTERIOR.walls,
  fin: 0xd8d0c2,
  slab: 0xd9d9d6,
  wood: 0xb3793f,
  glass: 0x2f3b47,
  dayGlass: 0x6f8ba3,
  lit: 0xffc98a,
  level: 0xe6b35a,
  hover: 0xf3c56b,
  selected: 0xff7a3d,
});

function std(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
}

const MATS = {
  wall: std(COLOR.wall),
  fin: std(COLOR.fin),
  slab: std(COLOR.slab),
  wood: std(COLOR.wood, { roughness: 0.6 }),
  rail: std(EXTERIOR.railing, { transparent: true, opacity: 0.4, roughness: 0.1 }),
  core: std(0xe2dbcf),
  bands: std(EXTERIOR.bands, { roughness: 0.6 }),
  stilt: std(EXTERIOR.stilt, { roughness: 0.9 }),
  louver: std(EXTERIOR.louvers, { roughness: 0.55 }),
  lobbyGlass: std(0x7f97a8, { roughness: 0.1, metalness: 0.5 }),
};

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function block(w, h, d, material, x, y, z) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

/** West (-1) / east (+1) and north (-1) / south (+1) side of a flat. */
function sidesOf(unit) {
  return { sx: unit % 2 === 1 ? -1 : 1, sz: unit <= 2 ? -1 : 1 };
}

function levelY(floor) {
  return STILT_H + (floor - 1) * FLOOR_H + FLOOR_H / 2;
}

function unitWindowLit(flat) {
  return (flat.floor * 5 + flat.unit * 11) % 7 < 5;
}

/** Glass pane on the balcony face (faces ±z) or the side face (faces ±x). */
function pane(material, w, h, x, y, z, rotY) {
  const p = mesh(new THREE.PlaneGeometry(w, h), material, false);
  p.position.set(x, y, z);
  p.rotation.y = rotY;
  return p;
}

// [plan z, width, height] of the side windows; heads line up at 2.2 m.
const SIDE_WINDOWS = Object.freeze([[2.7, 2.4, 1.5], [6.2, 1.0, 0.9], [9.9, 1.8, 1.5]]);
const WINDOW_HEAD = 2.2;

/** Framed side window with a sill and a sun shade (chajja) over it. */
function sideWindow(glassMat, side, sx, z, w, h, floorY) {
  const cy = floorY + WINDOW_HEAD - h / 2;
  const glass = pane(glassMat, w, h, side + sx * 0.07, cy, z, sx * Math.PI / 2);
  return [
    block(0.06, h + 0.16, w + 0.16, MATS.fin, side + sx * 0.02, cy, z),
    glass,
    block(0.14, 0.05, w + 0.2, MATS.fin, side + sx * 0.07, cy - h / 2 - 0.08, z),
    block(0.5, 0.08, w + 0.4, MATS.bands, side + sx * 0.25, floorY + WINDOW_HEAD + 0.14, z),
  ];
}

/**
 * One flat on one floor. Plan x is measured from the outer side wall, plan z
 * from the balcony wall, as in the interior model (flat A coordinates).
 */
function createUnit(flat) {
  const { sx, sz } = sidesOf(flat.unit);
  const group = new THREE.Group();
  group.position.set(sx * (CORE_HALF + FLAT_W / 2), levelY(flat.floor), sz * FLAT_D / 2);
  const relX = (planX) => sx * (FLAT_W / 2 - planX);
  const relZ = (planZ) => sz * (FLAT_D / 2 - planZ);
  const glassMat = std(COLOR.glass, { roughness: 0.12, metalness: 0.25 });
  const front = sz * (FLAT_D / 2 + 0.02);
  const faceFront = sz > 0 ? 0 : Math.PI;
  const side = sx * (FLAT_W / 2 + 0.02);
  const faceSide = sx * Math.PI / 2;
  const floorY = -FLOOR_H / 2;

  group.add(
    block(FLAT_W, FLOOR_H, FLAT_D, MATS.wall, 0, 0, 0),
    block(FLAT_W + 0.2, 0.22, FLAT_D + 0.2, MATS.bands, 0, floorY + 0.11, 0),
    // Living-room and master-bedroom sliding doors onto the 9 m balcony.
    pane(glassMat, 4.2, 2.4, relX(2.7), floorY + 1.25, front, faceFront),
    pane(glassMat, 2.2, 2.4, relX(7.2), floorY + 1.25, front, faceFront),
    // Balcony slab, glass railing and wooden band.
    block(FLAT_W, 0.24, BAL_D, MATS.bands, 0, floorY + 0.12, sz * (FLAT_D / 2 + BAL_D / 2)),
    block(FLAT_W, 0.95, 0.04, MATS.rail, 0, floorY + 0.7, sz * (FLAT_D / 2 + BAL_D - 0.02)),
    block(FLAT_W, 0.05, 0.06, MATS.bands, 0, floorY + 1.2, sz * (FLAT_D / 2 + BAL_D - 0.02)),
    // Utility balcony beside the kitchen, with a light glass guard.
    block(1, 0.16, 2.5, MATS.bands, side + sx * 0.5, floorY + 0.08, relZ(6.75)),
    block(0.04, 0.95, 2.5, MATS.rail, side + sx * 0.98, floorY + 0.63, relZ(6.75)),
    block(0.07, 0.05, 2.56, MATS.bands, side + sx * 0.98, floorY + 1.12, relZ(6.75)),
  );
  // Side windows (living, kitchen, bedroom 2) share one head height.
  for (const [planZ, w, h] of SIDE_WINDOWS) group.add(...sideWindow(glassMat, side, sx, relZ(planZ), w, h, floorY));
  group.traverse((o) => { o.userData.flatId = flat.id; });
  return { group, glassMat, lit: unitWindowLit(flat) };
}

function addStilt(tower) {
  for (const x of STILT_COLUMNS.xs) {
    for (const z of STILT_COLUMNS.zs) {
      tower.add(block(STILT_COLUMNS.size, STILT_H, STILT_COLUMNS.size, MATS.stilt, x, STILT_H / 2, z));
    }
  }
  // Glass entry lobby at the foot of the core; player mode swaps it for the
  // walk-in lobby (exploreGround.js). Parking, portico and gate: G-101.
  const lobby = block(CORE_HALF * 2, STILT_H, 12, MATS.lobbyGlass, 0, STILT_H / 2, 0);
  tower.add(lobby);
  lobby.userData.nightLights = addStiltParking(tower);
  return lobby;
}

function addCoreAndFins(tower, topY) {
  // Core: stair + lobby + lifts between the two light wells (plan y 5.5..17.5).
  const coreH = topY - STILT_H;
  tower.add(block(CORE_HALF * 2, coreH, 12, MATS.core, 0, STILT_H + coreH / 2, 0));
  for (let f = 1; f <= FLOORS; f += 1) {
    // Slim stair window strip on each landing (garden side).
    tower.add(block(1.2, 1.4, 0.04, MATS.lobbyGlass, 0, levelY(f) + 0.2, -6.02));
  }
  // Wood-finish louvers across both light wells (front and back of the core).
  for (const sz of [-1, 1]) {
    for (let x = -CORE_HALF + 0.12; x < CORE_HALF; x += 0.28) {
      tower.add(block(0.08, coreH, 0.25, MATS.louver, x, STILT_H + coreH / 2, sz * (HALF_D - 0.15)));
    }
  }
  // Wood-finish feature strip down the middle of each side elevation.
  for (const sx of [-1, 1]) {
    tower.add(block(0.3, coreH, 1.3, MATS.louver, sx * (HALF_W + 0.15), STILT_H + coreH / 2, 0));
  }
  // Fins framing every balcony bay, the depth of the balcony.
  for (const sz of [-1, 1]) {
    for (const x of [-HALF_W, -5.6, -CORE_HALF, CORE_HALF, 5.6, HALF_W]) {
      tower.add(block(0.35, coreH, BAL_D + 0.1, MATS.fin, x, STILT_H + coreH / 2, sz * (HALF_D + BAL_D / 2)));
    }
  }
}

function addTerrace(tower, topY) {
  tower.add(block(HALF_W * 2 + 0.4, 0.3, HALF_D * 2 + 0.4, MATS.slab, 0, topY + 0.15, 0));
  for (const sz of [-1, 1]) tower.add(block(HALF_W * 2 + 0.4, PARAPET_H, 0.25, MATS.bands, 0, topY + PARAPET_H / 2, sz * (HALF_D + 0.1)));
  for (const sx of [-1, 1]) tower.add(block(0.25, PARAPET_H, HALF_D * 2 + 0.4, MATS.bands, sx * (HALF_W + 0.1), topY + PARAPET_H / 2, 0));
  // Lift machine room over the core, carrying the project sign to the road.
  const crownH = 3.4;
  tower.add(block(4.8, crownH, 6, MATS.bands, 0, topY + crownH / 2, 3));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: signTexture(PROJECT.signText) }));
  sign.position.set(0, topY + crownH - 1.0, 6.02);
  tower.add(sign);
  // Water tank and solar panels.
  const tank = mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 20), std(0x2c2f33));
  tank.position.set(0, topY + crownH + 0.9, 3);
  tower.add(tank);
  const solar = std(0x1d2b45, { roughness: 0.25, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    for (let row = 0; row < 3; row += 1) {
      const p = block(6, 0.06, 1.8, solar, sx * 6.5, topY + 0.9, -9 + row * 3.2);
      p.rotation.x = -0.3;
      tower.add(p);
    }
  }
}

export function createBuilding() {
  const scene = new THREE.Scene();
  const site = addSite(scene);

  const tower = new THREE.Group();
  scene.add(tower);
  const topY = STILT_H + FLOORS * FLOOR_H;
  const lobbyGlass = addStilt(tower);
  const setSky = createSkyMood(scene, lobbyGlass.userData.nightLights);
  addCoreAndFins(tower, topY);
  // Vertical name on the road-side louver strip, 4th to 9th floor (G-102).
  const crown = crownSign(STILT_H + 3 * FLOOR_H, topY);
  crown.mesh.position.z = HALF_D + 0.02;
  tower.add(crown.mesh);
  addTerrace(tower, topY);

  const units = new Map();
  for (const flat of FLATS) {
    const unit = createUnit(flat);
    tower.add(unit.group);
    units.set(flat.id, { ...unit, flat });
  }

  const selector = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(FLAT_W + 0.15, FLOOR_H + 0.1, FLAT_D + BAL_D + 0.2)),
    new THREE.LineBasicMaterial({ color: COLOR.selected }),
  );
  selector.visible = false;
  scene.add(selector);

  const levelBand = new THREE.Mesh(
    new THREE.BoxGeometry(HALF_W * 2 + 1.2, FLOOR_H + 0.2, (HALF_D + BAL_D) * 2 + 1),
    new THREE.MeshBasicMaterial({ color: COLOR.level, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  levelBand.add(new THREE.LineSegments(new THREE.EdgesGeometry(levelBand.geometry), new THREE.LineBasicMaterial({ color: COLOR.level })));
  levelBand.visible = false;
  scene.add(levelBand);

  const state = { selected: null, hovered: null, availability: false, level: null, explore: false, mood: 'night' };

  function paint() {
    for (const [id, u] of units) {
      const night = state.mood === 'night';
      let color = night ? COLOR.glass : COLOR.dayGlass;
      let emissive = night && u.lit ? COLOR.lit : 0x000000;
      let intensity = night && u.lit ? 0.9 : 0;
      if (u.flat.floor === state.level) { color = COLOR.level; emissive = COLOR.level; intensity = 1.1; }
      if (state.availability) {
        color = STATUS_COLORS[u.flat.status];
        emissive = color;
        intensity = 0.35;
      }
      if (id === state.hovered) { color = COLOR.hover; emissive = COLOR.hover; intensity = 0.6; }
      if (id === state.selected) { color = COLOR.selected; emissive = COLOR.selected; intensity = 0.9; }
      u.glassMat.color.setHex(color);
      u.glassMat.emissive.setHex(emissive);
      u.glassMat.emissiveIntensity = intensity;
    }
    const sel = units.get(state.selected);
    selector.visible = Boolean(sel) && !state.explore;
    if (sel) {
      const { sz } = sidesOf(sel.flat.unit);
      selector.position.copy(sel.group.position).add(new THREE.Vector3(0, 0, sz * BAL_D / 2));
    }
    levelBand.visible = state.level !== null && !state.explore;
    if (state.level !== null) levelBand.position.set(0, levelY(state.level), 0);
  }
  setSky(state.mood);
  site.setMood(state.mood);
  paint();

  return {
    scene,
    pickables: [...units.values()].flatMap((u) => u.group.children),
    center: new THREE.Vector3(0, (topY + 3.4) / 2, 0),
    setSelected(id) { state.selected = id; paint(); },
    setHovered(id) { if (state.hovered !== id) { state.hovered = id; paint(); } },
    setAvailability(on) { state.availability = on; paint(); },
    setLevel(floor) { state.level = floor; paint(); },
    /** 'day' or 'night': sky, sun, facade lights and window glow. */
    setMood(mood) {
      state.mood = mood === 'day' ? 'day' : 'night';
      setSky(state.mood);
      crown.setMood(state.mood);
      site.setMood(state.mood);
      paint();
    },
    get mood() { return state.mood; },
    /** Player mode: hides the solid lobby block and the level highlight. */
    setExploreMode(on) {
      state.explore = on;
      lobbyGlass.visible = !on;
      paint();
    },
    levelFocus(floor) { return new THREE.Vector3(0, levelY(floor), 0); },
    focusOf(id) {
      const u = units.get(id);
      return u ? u.group.position.clone() : new THREE.Vector3(0, topY / 2, 0);
    },
    /** -1 for garden-side flats (A, B), +1 for road-side flats (C, D). */
    facingSign(id) {
      const u = units.get(id);
      return u ? sidesOf(u.flat.unit).sz : 1;
    },
  };
}
