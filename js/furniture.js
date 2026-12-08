import * as THREE from 'three';
import { leafTexture } from './textures.js';
import { woodTexture } from './materials.js';
import { makeKitchen } from './kitchen.js';
import { makeFridge } from './kitchenParts.js';
import { makeSplitAC, makeCeilingFan, makeCurtains } from './props.js';
import {
  makeWardrobe, makeShoeCabinet, makeWashingMachine, makeShowerCorner, decorMats,
} from './decor.js';
import { LAYOUTS } from './layouts.js';
import { CEILING_H, FAN_HUB_DROP } from './dims.js';

// Furnishes one flat (flat-A coordinates) for its theme. Items common to all
// four flats in "Flat Furniture Layout List.xlsx" (main door, shoe cabinet,
// kitchen, utility, toilets, dress-area wardrobe) are placed here; the
// flat-specific rows live in layouts.js.

// Height of the Poly Haven ceiling fan from its base to the ceiling mount.
const WALL_FACE = 0.078; // half wall thickness + a hair, so panels sit on the face
const hex = (c) => (typeof c === 'string' ? new THREE.Color(c).getHex() : c);

/** Placement helpers handed to every layout. */
function createContext(scene, builder, theme, real, spinners) {
  const place = (obj, x, z, rotY = 0, y = 0) => {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    scene.add(obj);
    return obj;
  };
  /**
   * Flat colour panel on one face of a wall.
   * axis 'x': wall runs along x at z = at; 'z': wall runs along z at x = at.
   * face: +1 / -1, the side of the wall the panel faces.
   */
  const panel = ({ axis, at, from, to, face, color, y0 = 0, y1 = CEILING_H, material }) => {
    const base = material ?? new THREE.MeshStandardMaterial({ color: hex(color), roughness: 0.9 });
    // Pulled towards the camera so it never flickers with the wall 3 mm behind.
    const mat = material ? material.clone() : base;
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(to - from, y1 - y0), mat);
    mesh.receiveShadow = true;
    const mid = (from + to) / 2;
    if (axis === 'x') place(mesh, mid, at + face * WALL_FACE, face > 0 ? 0 : Math.PI, (y0 + y1) / 2);
    else place(mesh, at + face * WALL_FACE, mid, face > 0 ? Math.PI / 2 : -Math.PI / 2, (y0 + y1) / 2);
    return mesh;
  };
  const fan = (x, z, ceilingY = CEILING_H, hubY = CEILING_H - FAN_HUB_DROP) => {
    const f = makeCeilingFan({ ceilingY, hubY });
    f.group.position.x = x;
    f.group.position.z = z;
    scene.add(f.group);
    spinners.push(f.blades);
    real.push({
      // The glTF origin is its ceiling mount: hang it from the ceiling itself.
      id: 'ceiling_fan', x, z, y: ceilingY,
      replaces: [f.group],
      onLoad: (root) => {
        const blades = root.getObjectByName('ceiling_fan_blades');
        if (blades) spinners.push(blades);
      },
    });
  };
  return {
    scene,
    theme,
    real,
    place,
    panel,
    fan,
    box: builder.addBox,
    collide: builder.addCollider,
    ac: (x, y, z, rotY) => place(makeSplitAC(), x, z, rotY, y),
    fridge: () => makeFridge(),
    curtains: (span, x, z, rotY) => place(makeCurtains(span, 2.3, theme.curtain), x, z, rotY),
    wood: (tone = theme.wood) => ({ map: woodTexture(tone), roughness: 0.45 }),
  };
}

/** Bathroom tiles (to 2.1 m) with one feature strip, plus fittings. */
function addBaths(ctx) {
  const { panel, box, place, theme } = ctx;
  const tiled = (spec) => {
    panel({ ...spec, color: theme.accent.bath, y0: 0, y1: 2.1 });
    panel({ ...spec, color: theme.accent.bathStrip, y0: 1.15, y1: 1.4, at: spec.at + spec.face * 0.002 });
  };
  const mirror = { color: 0xbfd6e4, collide: false, extra: { metalness: 0.8, roughness: 0.05 } };
  // Master toilet x 7..9, z 3.7..5.5 (door on z = 3.7): WC, shower, geyser.
  tiled({ axis: 'z', at: 7, from: 3.7, to: 5.5, face: 1 });
  tiled({ axis: 'z', at: 9, from: 3.7, to: 5.5, face: -1 });
  tiled({ axis: 'x', at: 5.5, from: 7, to: 9, face: -1 });
  box({ x: 8.62, z: 4.3, w: 0.55, d: 0.65, h: 0.45, color: 0xffffff });
  box({ x: 7.5, z: 5.2, w: 0.7, d: 0.45, h: 0.85, color: 0xf2f2f2 });
  box({ x: 7.5, z: 5.41, w: 0.7, d: 0.02, h: 0.8, y: 1.1, ...mirror });
  place(makeShowerCorner({ geyser: true }), 8.48, 5.0, Math.PI);
  // Common toilet x 3.6..5.4, z 9.7..11.5 (door on x = 5.4): WC, basin, shower.
  tiled({ axis: 'z', at: 3.6, from: 9.7, to: 11.5, face: 1 });
  tiled({ axis: 'x', at: 11.5, from: 3.6, to: 5.4, face: -1 });
  tiled({ axis: 'x', at: 9.7, from: 3.6, to: 5.4, face: 1 });
  box({ x: 3.97, z: 11.1, w: 0.65, d: 0.55, h: 0.45, color: 0xffffff });
  box({ x: 4.26, z: 9.99, w: 0.6, d: 0.45, h: 0.85, color: 0xf2f2f2 });
  box({ x: 4.26, z: 9.79, w: 0.6, d: 0.02, h: 0.8, y: 1.1, ...mirror });
  place(makeShowerCorner(), 4.95, 11.05, Math.PI);
  // Exhaust grilles (common toilet sits on the exhaust duct).
  box({ x: 8.9, z: 4.6, w: 0.02, d: 0.25, h: 0.25, y: 2.4, color: 0xdddddd, collide: false });
  box({ x: 4.5, z: 11.41, w: 0.25, d: 0.02, h: 0.25, y: 2.4, color: 0xdddddd, collide: false });
}

/** Main door, shoe cabinet + mirror, kitchen, utility washer, dress wardrobe. */
function addCommonPieces(ctx) {
  const { place, collide, theme, wood } = ctx;
  // Main door (3 ft) to the lift lobby, hinged on the party-wall side: shut
  // in the tour, swung open in player mode (interior.js exploreClone).
  const mainDoor = new THREE.Group();
  mainDoor.name = 'mainDoor';
  mainDoor.position.set(8.91, 0, 11.08);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 0.96), new THREE.MeshStandardMaterial(wood('#6b4428')));
  leaf.position.set(0, 1.1, -0.48);
  leaf.castShadow = true;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.03), decorMats.brass);
  handle.position.set(-0.035, 1.05, -0.85);
  mainDoor.add(leaf, handle);
  ctx.scene.add(mainDoor);
  const mainDoorCollider = collide(8.87, 8.95, 10.12, 11.08);
  // Shoe cabinet (5 ft) to the right of the entry, mirror above.
  place(makeShoeCabinet(1.5, { tone: theme.wood }), 8.735, 9.15, -Math.PI / 2);
  collide(8.54, 8.93, 8.4, 9.9);
  // Washing machine in the utility balcony, beside the kitchen door.
  place(makeWashingMachine(), -0.6, 6.3, Math.PI / 2);
  collide(-0.95, -0.3, 6.0, 6.6);
  // Sliding wardrobe in the dress area.
  place(makeWardrobe(1.5, { tone: theme.wood, sliding: true, height: 2.3 }), 5.765, 4.6, Math.PI / 2);
  collide(5.45, 6.06, 3.85, 5.35);
  const kitchen = makeKitchen(theme.kitchen);
  ctx.scene.add(kitchen.group);
  for (const b of kitchen.colliders) collide(...b);
  return mainDoorCollider;
}

function addFoyerArt(ctx) {
  const leaves = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.9 }));
  leaves.scale.set(0.5, 1, 1);
  ctx.place(leaves, 7.0, 11.41, Math.PI, 1.5);
}

/** Wooden door leaves, opened flat against the wall beside each doorway. */
function addDoors(ctx) {
  const leaves = [
    { x: 7.43, z: 4.1, w: 0.05, d: 0.8 }, // master toilet
    { x: 3.15, z: 8.18, w: 0.9, d: 0.05 }, // bedroom 2
    { x: 5.0, z: 10.03, w: 0.8, d: 0.05 }, // toilet
    { x: -0.45, z: 6.98, w: 0.9, d: 0.05 }, // utility
  ];
  for (const leaf of leaves) {
    const mesh = ctx.box({ ...leaf, h: 2.15, color: 0xffffff, collide: false, extra: ctx.wood() });
    mesh.userData.doorLeaf = true; // player mode swaps these for hinged doors
  }
  // Dress door (hinge 6.0, 5.5) opened 45°: flat open it would hit the wardrobe.
  const dress = ctx.box({ x: 6.0 + 0.45 * Math.SQRT1_2, z: 5.5 - 0.45 * Math.SQRT1_2, w: 0.9, d: 0.05, h: 2.15, color: 0xffffff, collide: false, extra: ctx.wood() });
  dress.rotation.y = Math.PI / 4;
  dress.userData.doorLeaf = true;
}

function addPlants(scene, builder, real) {
  for (const [x, z] of [[0.65, 0.75], [8.55, 5.6], [5.75, 10.95]]) {
    const pot = builder.addBox({ x, z, w: 0.4, d: 0.4, h: 0.4, color: 0x9c5b3b });
    const plant = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), decorMats.leaf);
    plant.position.set(x, 0.75, z);
    scene.add(plant);
    real.push({ id: 'potted_plant_02', x, z, scale: 1.25, replaces: [pot, plant] });
  }
}

/**
 * Adds all furniture for one themed flat. Returns tick(dt) that spins the
 * ceiling fans, and the real CC0 models that replace procedural placeholders.
 * @param {THREE.Object3D} scene
 * @param {{ addBox: Function, addCollider: Function }} builder
 * @param {object} theme THEMES[wing]
 * @param {'A'|'B'|'C'|'D'} wing
 */
export function furnish(scene, builder, theme, wing) {
  const real = [];
  const spinners = [];
  const ctx = createContext(scene, builder, theme, real, spinners);
  const mainDoorCollider = addCommonPieces(ctx);
  addBaths(ctx);
  addDoors(ctx);
  if (wing !== 'B') addFoyerArt(ctx);
  (LAYOUTS[wing] ?? LAYOUTS.A)(ctx);
  addPlants(scene, builder, real);
  return {
    tick(dt) {
      for (const blades of spinners) blades.rotation.y += dt * 7;
    },
    realModels: Object.freeze(real),
    mainDoorCollider,
  };
}
