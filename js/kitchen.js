import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { woodTexture, marbleTexture, subwayTexture } from './materials.js';
import {
  kitchenMats, slab, piece, makeSink, makeHob, makeChimney,
  makeKettle, makeFruitBowl, makeCounterBottles, makeHerbPot,
} from './kitchenParts.js';
import { makeROPurifier } from './decor.js';

// L-shaped modular kitchen, finished per flat theme (colour sheet): base and
// wall shutters, quartz or granite top, tiled backsplash, sink in the L corner
// with an RO purifier above, hob with chimney and under-cabinet LED strips.
// The fridge is placed by each flat's furniture layout.
// Room (blueprint, 11'10" × 8'2"): x 0..3.6, z 5.5..8. Inner wall faces:
// north z = 5.575 (counter run A), west x = 0.075 (window + utility door).

const NORTH_Z = 5.575;
const WEST_X = 0.075;
const EAST_X = 3.525;
const RUN_B_END = 6.85;
const CEILING = CEILING_H;
const BASE = { depth: 0.6, top: 0.9, plinth: 0.1 };
const UPPER = { depth: 0.35, bottom: 1.5, height: 0.75 };
const SHUTTER_GAP = 0.006;

/** Materials for one theme's kitchen (see THEMES[wing].kitchen). */
function kitchenMaterials(k) {
  const shutter = (tone) => (k.teak
    ? new THREE.MeshPhysicalMaterial({ map: woodTexture(tone), roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 })
    : new THREE.MeshPhysicalMaterial({ color: tone, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const granite = k.top === 'granite';
  return {
    carcass: new THREE.MeshStandardMaterial({ color: 0xe9e3d8, roughness: 0.7 }),
    base: shutter(k.base),
    upper: shutter(k.upper),
    top: new THREE.MeshPhysicalMaterial({ map: marbleTexture(), color: granite ? 0x3a302b : 0xffffff, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }),
    plinth: new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.6 }),
    handle: k.handle === null ? null : new THREE.MeshStandardMaterial({ color: k.handle, metalness: 0.85, roughness: 0.3 }),
    shelf: new THREE.MeshStandardMaterial({ map: woodTexture('#d6b48c'), roughness: 0.5 }),
  };
}

/** Splits a run of cabinets into near-0.6 m shutters. */
function shutterWidths(length) {
  const n = Math.max(1, Math.round(length / 0.6));
  return Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * (length / n), w: length / n - SHUTTER_GAP }));
}

/** Base cabinets along local x (0..length), back to the wall at z = 0, front +z. */
function makeBaseRun(length, mats) {
  const g = new THREE.Group();
  const front = BASE.depth - 0.03;
  g.add(slab(length, BASE.plinth, BASE.depth - 0.08, mats.plinth, length / 2, 0, (BASE.depth - 0.08) / 2));
  g.add(slab(length, BASE.top - BASE.plinth - 0.04, front, mats.carcass, length / 2, BASE.plinth, front / 2));
  const doorTop = BASE.top - 0.04 - 0.2;
  for (const s of shutterWidths(length)) {
    g.add(slab(s.w, 0.18, 0.02, mats.base, s.x, doorTop + 0.01, front + 0.01, 0.004));
    g.add(slab(s.w, doorTop - BASE.plinth - 0.01, 0.02, mats.base, s.x, BASE.plinth + 0.005, front + 0.01, 0.004));
    if (mats.handle) g.add(slab(s.w * 0.55, 0.012, 0.025, mats.handle, s.x, doorTop + 0.15, front + 0.03, 0.004));
  }
  g.add(slab(length, 0.04, BASE.depth + 0.02, mats.top, length / 2, BASE.top - 0.04, (BASE.depth + 0.02) / 2, 0.006));
  return g;
}

/** Wall cabinets with a warm LED strip glowing under them. */
function makeUpperRun(length, mats, openShelf) {
  const g = new THREE.Group();
  const { depth, bottom, height } = UPPER;
  if (openShelf) {
    // Ash-wood open shelves instead of wall units (Scandi kitchen).
    for (const y of [bottom + 0.1, bottom + 0.55]) g.add(slab(length, 0.035, 0.28, mats.shelf, length / 2, y, 0.14));
    for (let i = 0; i < 5; i += 1) {
      g.add(piece(new THREE.CylinderGeometry(0.05, 0.045, 0.14, 18), mats.carcass, 0.2 + i * 0.32, bottom + 0.21, 0.13));
    }
  } else {
    g.add(slab(length, height, depth - 0.02, mats.carcass, length / 2, bottom, (depth - 0.02) / 2));
    for (const s of shutterWidths(length)) {
      g.add(slab(s.w, height - 0.01, 0.02, mats.upper, s.x, bottom + 0.005, depth - 0.01, 0.004));
    }
  }
  const strip = piece(new THREE.PlaneGeometry(length - 0.04, 0.02), kitchenMats.ledGlow, length / 2, bottom - 0.002, depth - 0.06);
  strip.rotation.x = Math.PI / 2;
  g.add(strip);
  const glow = new THREE.PointLight(0xffd29a, 1.4, 1.8, 2);
  glow.position.set(length / 2, bottom - 0.08, depth - 0.05);
  g.add(glow);
  return g;
}

/** Places a local run: origin at a wall corner, local x along the wall. */
function placeRun(run, x, z, rotY) {
  run.position.set(x, 0, z);
  run.rotation.y = rotY;
  return run;
}

/** Tile panel flat on a wall, from y0 to y1. axis 'x': on wall x = const, facing +x. */
function backsplash(axis, fixed, from, to, y0, y1, tone) {
  const w = to - from;
  const h = y1 - y0;
  const tiles = subwayTexture([w / 0.6, h / 0.3], tone);
  const mat = new THREE.MeshPhysicalMaterial({ map: tiles, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  panel.receiveShadow = true;
  if (axis === 'x') {
    panel.position.set(fixed + 0.004, (y0 + y1) / 2, (from + to) / 2);
    panel.rotation.y = Math.PI / 2;
  } else {
    panel.position.set((from + to) / 2, (y0 + y1) / 2, fixed + 0.004);
  }
  return panel;
}

function addCabinetry(g, k) {
  const mats = kitchenMaterials(k);
  // Run A along the north wall (front faces +z); run B along the west wall
  // under the window (front faces +x), stopping short of the utility door.
  g.add(placeRun(makeBaseRun(EAST_X - WEST_X, mats), WEST_X, NORTH_Z, 0));
  g.add(placeRun(makeBaseRun(RUN_B_END - NORTH_Z - BASE.depth, mats), WEST_X, RUN_B_END, Math.PI / 2));
  g.add(placeRun(makeUpperRun(1.95, mats, k.openShelf), WEST_X, NORTH_Z, 0));

  const top = BASE.top;
  g.add(backsplash('z', NORTH_Z, WEST_X, 2.1, top, UPPER.bottom, k.tile));
  g.add(backsplash('z', NORTH_Z, 2.1, EAST_X, top, 1.6, k.tile));
  g.add(backsplash('x', WEST_X, NORTH_Z, RUN_B_END, top, 1.1, k.tile));
}

function addAppliances(g) {
  const at = (obj, x, y, z, rotY = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    g.add(obj);
  };
  const counterZ = NORTH_Z + BASE.depth / 2;
  // Sink in the L corner, RO purifier on the wall above it.
  at(makeSink(), 0.95, BASE.top, counterZ);
  at(makeROPurifier(), 0.45, 1.55, NORTH_Z + 0.07);
  at(makeHob(), 2.75, BASE.top, counterZ);
  at(makeChimney(CEILING - 1.6), 2.75, 1.6, NORTH_Z);
  at(makeKettle(), 1.75, BASE.top, counterZ - 0.1);
  at(makeFruitBowl(), 3.25, BASE.top, counterZ + 0.05);
  at(makeCounterBottles(), 0.2, BASE.top, 6.75, Math.PI / 2);
  at(makeHerbPot(), 0.45, BASE.top, 6.35);
}

/**
 * Builds the kitchen in flat coordinates.
 * @param {{ base: string, upper: string, top: string, tile: string, handle: number|null, openShelf?: boolean, teak?: boolean }} kitchenTheme
 * @returns {{ group: THREE.Group, colliders: Array<[number, number, number, number]> }}
 */
export function makeKitchen(kitchenTheme) {
  const group = new THREE.Group();
  addCabinetry(group, kitchenTheme);
  addAppliances(group);
  return {
    group,
    colliders: [
      [0, 3.6, 5.5, NORTH_Z + BASE.depth + 0.05],
      [0, WEST_X + BASE.depth + 0.05, 5.5, RUN_B_END],
    ],
  };
}
