import * as THREE from 'three';
import { decorMats } from './decor.js';

// Hinged doors for player mode, in flat-A coordinates (interior.js walls).
// Each door swings 90° about its hinge; F opens / closes the nearest one.
// Wall 'x' runs along x at fixed z; wall 'z' runs along z at fixed x.

const LEAF_H = 2.15;
const LEAF_T = 0.04;
const HALF_PI = Math.PI / 2;
const SWING_SPEED = 2.2; // door travel per second (0..1)

/**
 * hinge: [x, z]; width; closed / open: rotation.y of a leaf built along
 * local +x from the hinge. startOpen: state when player mode begins.
 */
export const DOOR_SPECS = Object.freeze([
  { id: 'main', name: 'Main door', hinge: [9, 11.05], axis: 'z', from: 10.15, to: 11.05, startOpen: false },
  { id: 'dress', name: 'Bedroom door', hinge: [6.0, 5.5], width: 0.9, closed: 0, open: HALF_PI / 2, axis: 'x', startOpen: true }, // stops on the wardrobe
  { id: 'mtoilet', name: 'Bathroom door', hinge: [7.4, 3.7], width: 0.8, closed: 0, open: -HALF_PI, axis: 'x', startOpen: false },
  { id: 'bed2', name: 'Bedroom 2 door', hinge: [3.6, 8.15], width: 0.9, closed: -HALF_PI, open: -Math.PI, axis: 'z', startOpen: true },
  { id: 'toilet', name: 'Toilet door', hinge: [5.4, 10.0], width: 0.8, closed: -HALF_PI, open: -Math.PI, axis: 'z', startOpen: false },
  { id: 'utility', name: 'Utility door', hinge: [0, 6.95], width: 0.9, closed: -HALF_PI, open: -Math.PI, axis: 'z', startOpen: true },
].map(Object.freeze));

const T = 0.06; // half thickness of the blocking box in the doorway

/** Blocking box over a doorway while its door is shut. */
function doorwayBox(axis, fixed, a, b) {
  return axis === 'x'
    ? Object.freeze({ minX: a, maxX: b, minZ: fixed - T, maxZ: fixed + T })
    : Object.freeze({ minX: fixed - T, maxX: fixed + T, minZ: a, maxZ: b });
}

function hingedLeaf(spec, material) {
  const pivot = new THREE.Group();
  pivot.position.set(spec.hinge[0], 0, spec.hinge[1]);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(spec.width, LEAF_H, LEAF_T), material);
  leaf.position.set(spec.width / 2, LEAF_H / 2, 0);
  leaf.castShadow = true;
  pivot.add(leaf);
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.025), decorMats.brass);
    handle.position.set(spec.width - 0.1, 1.0, side * 0.04);
    pivot.add(handle);
  }
  return pivot;
}

function makeDoor(spec, pivot) {
  const along = spec.axis === 'x' ? spec.hinge[0] : spec.hinge[1];
  const fixed = spec.axis === 'x' ? spec.hinge[1] : spec.hinge[0];
  const [a, b] = spec.from !== undefined ? [spec.from, spec.to] : [along, along + spec.width];
  const centre = spec.axis === 'x' ? [(a + b) / 2, fixed] : [fixed, (a + b) / 2];
  const door = {
    id: spec.id,
    name: spec.name,
    pivot,
    closedRot: spec.closed ?? 0,
    openRot: spec.open ?? HALF_PI,
    amount: spec.startOpen ? 1 : 0,
    target: spec.startOpen ? 1 : 0,
    collider: doorwayBox(spec.axis, fixed, a, b),
    centre,
  };
  pivot.rotation.y = door.closedRot + (door.openRot - door.closedRot) * door.amount;
  return door;
}

/**
 * Swaps a flat copy's static door leaves for hinged ones.
 * @param {THREE.Object3D} model explore copy of a flat (flat-A coordinates)
 * @param {string} tone wood tone of the doors
 */
export function addHingedDoors(model, tone) {
  const stale = [];
  model.traverse((o) => { if (o.userData.doorLeaf) stale.push(o); });
  for (const o of stale) o.removeFromParent();
  const material = decorMats.wood(tone);
  return DOOR_SPECS.map((spec) => {
    if (spec.id === 'main') {
      // The main door group comes from furniture.js (hinge on the party wall).
      const pivot = model.getObjectByName('mainDoor');
      return makeDoor({ ...spec, closed: 0, open: HALF_PI }, pivot);
    }
    const pivot = hingedLeaf(spec, material);
    model.add(pivot);
    return makeDoor(spec, pivot);
  });
}

/** Eases each door towards its target; returns nothing. */
export function animateDoors(doors, dt) {
  for (const d of doors) {
    if (d.amount === d.target) continue;
    const step = SWING_SPEED * dt;
    d.amount = d.target > d.amount ? Math.min(d.target, d.amount + step) : Math.max(d.target, d.amount - step);
    const k = d.amount * d.amount * (3 - 2 * d.amount);
    d.pivot.rotation.y = d.closedRot + (d.openRot - d.closedRot) * k;
  }
}
