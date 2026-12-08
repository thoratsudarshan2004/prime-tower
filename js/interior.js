import * as THREE from 'three';
import { STILT_HEIGHT, FLOOR_HEIGHT } from './parkingPlan.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { furnish } from './furniture.js';
import { placeRealModels, upgradeTagged } from './realModels.js';
import { upgradeWood } from './realTextures.js';
import { tileTexture } from './materials.js';
import { WINGS, themeFor } from './themes.js';
import { CEILING_H } from './dims.js';
import { makePopCeilings } from './popDesigns.js';
import { addHingedDoors } from './flatDoors.js';
import { addSite } from './site.js';
import { siteToFlat } from './flatFrame.js';

// Flat A of the real blueprint (drawing A-101), in metres. x: 0 (west,
// utility side) .. 9 (core side); z: 0 (balcony wall) .. 11.5 (party wall
// with flat C). Flats B, C and D are mirror images of this plan; each flat
// has its own colour theme and furniture (themes.js, layouts*.js).
const WALL_H = CEILING_H;
const DOOR_H = 2.2;
const WALL_T = 0.15;
const FLOOR_HEIGHT_M = FLOOR_HEIGHT;
const GLOSSY_FLOOR = 0xece9e3;
// Real interior light probe (Poly Haven, CC0) for natural reflections.
const HDRI_URL = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/brown_photostudio_02_1k.hdr';

/** Swaps the synthetic room reflections for a real HDRI once it loads. */
function loadHdriEnvironment(renderer, scene) {
  return new Promise((resolve) => {
    new RGBELoader().load(HDRI_URL, (hdr) => {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(hdr).texture;
      scene.environmentIntensity = 0.45;
      pmrem.dispose();
      hdr.dispose();
      resolve(true);
    }, undefined, () => resolve(false));
  });
}

const TILE = 0xd5dde0;
const room = (r) => Object.freeze({ nav: true, floor: GLOSSY_FLOOR, ...r });

export const ROOMS = Object.freeze([
  room({ id: 'living', name: 'Living Room', x: [0, 5.4], z: [0, 5.5], spawn: [4.5, 4.9], look: [1.0, 1.0], view360: [3.6, 3.6] }),
  room({ id: 'dining', name: 'Dining', x: [3.6, 9], z: [5.5, 9.7], spawn: [8.0, 9.3], look: [4.2, 6.0], view360: [7.6, 8.7] }),
  room({ id: 'kitchen', name: 'Kitchen', x: [0, 3.6], z: [5.5, 8], spawn: [3.2, 6.9], look: [0.4, 5.9], view360: [2.3, 7.0] }),
  room({ id: 'bed1', name: 'Master Bedroom', short: 'Master', x: [5.4, 9], z: [0, 3.7], spawn: [6.2, 3.3], look: [8.6, 1.0], view360: [6.1, 2.0] }),
  room({ id: 'mtoilet', name: 'Master Toilet', short: 'M.Toilet', x: [7, 9], z: [3.7, 5.5], floor: TILE, spawn: [7.8, 4.1], look: [7.5, 5.4], view360: [7.7, 4.3] }),
  room({ id: 'bed2', name: 'Bedroom 2', short: 'Bed 2', x: [0, 3.6], z: [8, 11.5], spawn: [3.0, 8.7], look: [1.0, 11.0], view360: [3.0, 8.7] }),
  room({ id: 'toilet', name: 'Toilet', x: [3.6, 5.4], z: [9.7, 11.5], floor: TILE, spawn: [4.9, 10.4], look: [3.8, 11.2], view360: [4.7, 10.4] }),
  room({ id: 'balcony', name: 'Balcony', x: [0, 9], z: [-1.5, 0], floor: 0xa7a39c, spawn: [0.3, -0.3], look: [8.8, -1.1], view360: [3.0, -0.75] }),
  room({ id: 'dress', name: 'Dress', x: [5.4, 7], z: [3.7, 5.5], nav: false, spawn: [6.2, 5.0], look: [6.2, 3.0] }),
  room({ id: 'foyer', name: 'Foyer', x: [5.4, 9], z: [9.7, 11.5], nav: false, spawn: [8.3, 10.6], look: [5.5, 7.0] }),
  room({ id: 'utility', name: 'Utility', x: [-1, 0], z: [5.5, 8], floor: 0xa7a39c, nav: false, spawn: [-0.5, 7.6], look: [-0.5, 5.8] }),
]);

/** Rooms shown in the tour menu, labels and guided walk. */
export const TOUR_ROOMS = Object.freeze(ROOMS.filter((r) => r.nav));

const OPEN_AIR = new Set(['balcony', 'utility']);

export function roomAt(x, z) {
  return ROOMS.find((r) => x >= r.x[0] && x <= r.x[1] && z >= r.z[0] && z <= r.z[1]) ?? null;
}

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
}

function createBuilder(scene, wallColor) {
  const colliders = [];
  const wallMeshes = [];

  function addBox({ x, z, w, d, h, y = 0, color, collide = true, extra }) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra));
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return mesh;
  }

  /**
   * Wall with openings. axis 'x' runs along x at fixed z; 'z' runs along z at fixed x.
   * Openings: { from, to, bottom = 0 (door) | > 0 (window), top = DOOR_H }.
   */
  function wall(axis, fixed, from, to, openings = [], { h = WALL_H, color = wallColor, extra } = {}) {
    const sorted = [...openings].sort((a, b) => a.from - b.from);
    let cursor = from;
    for (const o of sorted) {
      piece(cursor, o.from, 0, h, true);
      const top = o.top ?? DOOR_H;
      const bottom = o.bottom ?? 0;
      if (bottom > 0) {
        piece(o.from, o.to, 0, bottom, true);
        windowPane(o.from, o.to, bottom, top);
      }
      if (h > top) piece(o.from, o.to, top, h - top, false);
      cursor = o.to;
    }
    piece(cursor, to, 0, h, true);

    function spec(a, b) {
      const mid = (a + b) / 2;
      return axis === 'x' ? { x: mid, z: fixed, w: b - a, d: WALL_T } : { x: fixed, z: mid, w: WALL_T, d: b - a };
    }
    function piece(a, b, y, height, collide) {
      if (b - a > 0.001 && height > 0.001) {
        const mesh = addBox({ ...spec(a, b), y, h: height, color, collide, extra });
        mesh.userData.wall = true; // camera occluder, also in clones
        wallMeshes.push(mesh);
      }
    }
    function windowPane(a, b, bottom, top) {
      const s = spec(a, b);
      addBox({ ...s, w: axis === 'x' ? s.w : 0.03, d: axis === 'x' ? 0.03 : s.d, y: bottom, h: top - bottom, color: 0xcfe6f5, collide: false, extra: { transparent: true, opacity: 0.18, roughness: 0.05 } });
      const frame = { color: 0xffffff, collide: false };
      addBox({ ...s, y: bottom - 0.04, h: 0.06, ...frame });
      addBox({ ...s, y: top - 0.02, h: 0.06, ...frame });
      const midSpec = spec((a + b) / 2 - 0.03, (a + b) / 2 + 0.03);
      addBox({ ...midSpec, y: bottom, h: top - bottom, ...frame });
    }
  }

  function addCollider(minX, maxX, minZ, maxZ) {
    const box = { minX, maxX, minZ, maxZ };
    colliders.push(box);
    return box;
  }

  return { addBox, addCollider, wall, colliders, wallMeshes };
}

function floorTone(r, theme) {
  if (OPEN_AIR.has(r.id)) return `#${new THREE.Color(r.floor).getHexString()}`;
  return r.floor === TILE ? theme.accent.bath : theme.floor;
}

function addFloorsAndCeiling(scene, theme) {
  const tile = theme.marbleFloor ? 1.2 : 0.6;
  for (const r of ROOMS) {
    const w = r.x[1] - r.x[0];
    const d = r.z[1] - r.z[0];
    const tileColor = floorTone(r, theme);
    const material = OPEN_AIR.has(r.id)
      ? mat(0xffffff, { map: tileTexture(w / 0.3, d / 0.3, tileColor), roughness: 0.85 })
      : new THREE.MeshPhysicalMaterial({ map: tileTexture(w / tile, d / tile, tileColor), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(r.x[0] + w / 2, 0, r.z[0] + d / 2);
    floor.receiveShadow = true;
    floor.userData.floor = true; // kept when player mode culls a flat's furniture
    scene.add(floor);
  }
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 13.2), mat(0xffffff));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(4, WALL_H, 5);
  ceiling.userData.ceiling = true;
  scene.add(ceiling);
}

function addWalls({ wall }) {
  const win = (from, to, bottom = 0.9, top = 2.2) => ({ from, to, bottom, top });
  const door = (from, to, top = DOOR_H) => ({ from, to, top });
  // Outer walls (230 mm on site; one thickness here)
  wall('x', 0, 0, 9, [door(0.6, 4.8, 2.4), door(6.1, 8.3, 2.4)]); // sliding doors to the balcony
  wall('z', 0, 0, 11.5, [win(1.4, 4.0, 0.6, 2.4), win(5.75, 6.6, 1.1, 2.1), door(6.95, 7.85), win(9.0, 10.8)]);
  wall('z', 9, 0, 11.5, [win(4.2, 5.0, 1.7, 2.2), door(10.15, 11.05)]); // main door to the lift lobby
  wall('x', 11.5, 0, 9);
  // Inner walls
  wall('x', 5.5, 0, 9, [door(3.75, 5.3, 2.4), door(6.0, 6.9)]);
  wall('z', 5.4, 0, 5.5);
  wall('x', 3.7, 5.4, 9, [door(5.55, 6.85), door(7.4, 8.2)]);
  wall('z', 7, 3.7, 5.5);
  wall('z', 3.6, 5.5, 11.5, [door(6.1, 7.5, 2.4), door(8.15, 9.05)]);
  wall('x', 8, 0, 3.6);
  wall('x', 9.7, 3.6, 5.4);
  wall('z', 5.4, 9.7, 11.5, [door(10.0, 10.8)]);
  // Balcony glass railing and the utility balcony's parapet
  const glass = { h: 1.05, color: 0x9cc3e0, extra: { transparent: true, opacity: 0.35 } };
  wall('x', -1.5, 0, 9, [], glass);
  wall('z', 0, -1.5, 0, [], glass);
  wall('z', 9, -1.5, 0, [], glass);
  const parapet = { h: 1.05 };
  wall('z', -1, 5.5, 8, [], parapet);
  wall('x', 5.5, -1, 0, [], parapet);
  wall('x', 8, -1, 0, [], parapet);
}

/** One warm ceiling light per indoor room, in flat-A coordinates. */
export function makeRoomLights() {
  const rig = new THREE.Group();
  for (const r of ROOMS) {
    if (OPEN_AIR.has(r.id)) continue;
    const area = (r.x[1] - r.x[0]) * (r.z[1] - r.z[0]);
    const light = new THREE.PointLight(0xffdcb4, area < 6 ? 3.5 : 9, 0, 1.6);
    light.position.set((r.x[0] + r.x[1]) / 2, WALL_H - 0.3, (r.z[0] + r.z[1]) / 2);
    rig.add(light);
  }
  return rig;
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x8a7f70, 0.7));
  scene.add(makeRoomLights());
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.6);
  sun.position.set(-8, 10, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 15, top: 15, bottom: -10 });
  sun.target.position.set(4.5, 0, 5);
  scene.add(sun, sun.target);
}

/**
 * The real surroundings seen from the windows: plot, road and the town,
 * turned to match whichever flat is shown. Flats B and C are mirror images
 * of A, so they get a copy whose shop signs are flipped to read correctly.
 */
function addOutsideView(scene) {
  const group = new THREE.Group();
  const views = [false, true].map((mirrored) => {
    const view = new THREE.Group();
    addSite(view, { mirrored });
    group.add(view);
    return view;
  });
  scene.add(group);
  return {
    group,
    setWing(wing) {
      const unit = Math.max(1, WINGS.indexOf(wing) + 1);
      for (const view of views) siteToFlat(view, unit);
      const mirrored = siteToFlat(views[0], unit);
      views[0].visible = !mirrored;
      views[1].visible = mirrored;
    },
  };
}

/** Removes lights and ceilings: a cut-away copy for the floor-plate view. */
function cutawayClone(model) {
  const copy = model.clone(true);
  const drop = [];
  copy.traverse((o) => { if (o.isLight || o.userData.ceiling) drop.push(o); });
  for (const o of drop) o.removeFromParent();
  return copy;
}

/** One themed flat: shell, floors, walls and furniture in its own group. */
function buildFlat(wing) {
  const theme = themeFor(wing);
  const model = new THREE.Group();
  model.name = `flat-${wing}`;
  const builder = createBuilder(model, new THREE.Color(theme.walls).getHex());
  addFloorsAndCeiling(model, theme);
  model.add(makePopCeilings(wing, theme));
  addWalls(builder);
  const furniture = furnish(model, builder, theme, wing);
  const ceilings = [];
  model.traverse((o) => { if (o.userData.ceiling) ceilings.push(o); });
  return {
    wing,
    theme,
    model,
    furniture,
    ceilings,
    colliders: Object.freeze([...builder.colliders]),
    walls: Object.freeze([...builder.wallMeshes]),
    mainDoorCollider: furniture.mainDoorCollider,
  };
}

/**
 * Copy of a flat for the walkable floor: no lights (the floor lights the
 * flat you are in), hinged doors, and the parts the player needs.
 */
function exploreClone(flat) {
  const copy = flat.model.clone(true);
  const lights = [];
  const walls = [];
  const spinners = [];
  copy.traverse((o) => {
    if (o.isLight) lights.push(o);
    if (o.userData.wall) walls.push(o);
    if (o.name === 'fanBlades' || o.name === 'ceiling_fan_blades') spinners.push(o);
  });
  for (const o of lights) o.removeFromParent();
  const doors = addHingedDoors(copy, flat.theme.wood);
  copy.visible = true;
  return {
    model: copy,
    doors,
    walls: Object.freeze(walls),
    spinners: Object.freeze(spinners),
    colliders: Object.freeze(flat.colliders.filter((c) => c !== flat.mainDoorCollider)),
  };
}

/** @param {THREE.WebGLRenderer} renderer used once to bake soft room reflections */
export function createInterior(renderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.background = new THREE.Color(0xcfe6ff);
  scene.fog = new THREE.Fog(0xcfe6ff, 60, 260);

  const flats = new Map(WINGS.map((wing) => [wing, buildFlat(wing)]));
  for (const flat of flats.values()) scene.add(flat.model);
  addLights(scene);
  const outside = addOutsideView(scene);
  let current = flats.get('A');
  const show = (wing) => {
    current = flats.get(wing) ?? flats.get('A');
    for (const flat of flats.values()) flat.model.visible = flat === current;
    outside.setWing(current === flats.get(wing) ? wing : 'A');
  };
  show('A');

  return {
    scene,
    environment: scene.environment,
    /** Colliders / walls of the flat currently shown. */
    get colliders() { return current.colliders; },
    get walls() { return current.walls; },
    get theme() { return current.theme; },
    tick: (dt) => current.furniture.tick(dt),
    /** Shows the themed interior of flat A, B, C or D. */
    setWing: show,
    /** Loads the real furniture models; resolves with load counts. */
    loadRealModels: () => Promise.all([
      ...[...flats.values()].map((f) => placeRealModels(f.model, f.furniture.realModels)),
      ...[...flats.values()].map((f) => upgradeTagged(f.model)),
      upgradeWood().then(() => ({ loaded: 1, failed: 0 }), () => ({ loaded: 0, failed: 1 })),
      loadHdriEnvironment(renderer, scene),
    ]).then((results) => results.slice(0, flats.size * 2 + 1).reduce(
      (sum, r) => ({ loaded: sum.loaded + r.loaded, failed: sum.failed + r.failed }),
      { loaded: 0, failed: 0 },
    )),
    /** Walkable copy of one flat (door open, no lights) for player mode. */
    exploreCopy: (wing) => exploreClone(flats.get(wing)),
    /** Cut-away copy (no ceiling, no lights) of one flat for the floor plate. */
    cutaway: (wing) => {
      const copy = cutawayClone(flats.get(wing).model);
      copy.visible = true;
      return copy;
    },
    setCutaway(on) {
      for (const flat of flats.values()) for (const c of flat.ceilings) c.visible = !on;
      outside.group.visible = !on;
      scene.background.setHex(on ? 0x1b2233 : 0xcfe6ff);
      scene.fog.color.setHex(on ? 0x1b2233 : 0xcfe6ff);
    },
    setFloor(floorNumber) {
      // Ground is one 4.2 m stilt level plus the floors below this one.
      outside.group.position.y = -(STILT_HEIGHT + (floorNumber - 1) * FLOOR_HEIGHT_M);
    },
  };
}
