import * as THREE from 'three';
import { GATES, NAME_WALL } from './parkingPlan.js';
import { createNeighbourhood } from './neighbourhood.js';

// Plot from drawing A-201: 30 × 35 m with the 22 × 23 m building centred,
// 6 m front setback to the main road (south, +z), garden + kids' play area
// at the back. Front wall per G-101: IN gate on the left, OUT gate on the
// right (6 m each); guard room, DG and name wall live in stiltParking.js.

export const PLOT = Object.freeze({ w: 30, d: 35 });
const ROAD_W = 12;
const WALL_H = 1.2;
const GARDEN_HALF_W = 8;
/** Front wall pieces as [x0, x1]: either side of the gates and between them. */
const FRONT_WALLS = Object.freeze([[-PLOT.w / 2, -GATES.outer], [-GATES.inner, GATES.inner], [GATES.outer, PLOT.w / 2]]);
const GATE_POSTS = Object.freeze([-GATES.outer, -GATES.inner, GATES.inner, GATES.outer]);

function std(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
}

function flat(w, d, color, x, z, y = 0.02) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

function box(w, h, d, color, x, z, y = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addRoad(scene) {
  const roadZ = PLOT.d / 2 + ROAD_W / 2;
  scene.add(flat(500, ROAD_W, 0x3a3b3e, 0, roadZ));
  const dashMat = std(0xf0f0f0);
  for (let x = -240; x < 240; x += 8) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.25), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.03, roadZ);
    scene.add(dash);
  }
}

function addBoundary(scene) {
  const halfW = PLOT.w / 2;
  const halfD = PLOT.d / 2;
  const c = 0xe6e2d9;
  scene.add(
    box(PLOT.w, WALL_H, 0.25, c, 0, -halfD),
    box(0.25, WALL_H, PLOT.d, c, -halfW, 0),
    box(0.25, WALL_H, PLOT.d, c, halfW, 0),
  );
  for (const [x0, x1] of FRONT_WALLS) scene.add(box(x1 - x0, WALL_H, 0.25, c, (x0 + x1) / 2, halfD));
  for (const x of GATE_POSTS) scene.add(box(0.5, 2.2, 0.5, 0xc9a35f, x, halfD));
}

function addGarden(scene) {
  const halfD = PLOT.d / 2;
  const lawn = flat(GARDEN_HALF_W * 2, 4.5, 0x4f7a3c, 0, -halfD + 2.6, 0.03);
  Object.assign(lawn.material, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  scene.add(lawn);
  // Kids' play: slide tower and two swings frames.
  scene.add(box(1.2, 1.6, 1.2, 0xe0533c, -4, -halfD + 2.4, 0.03));
  scene.add(box(0.6, 0.08, 2.4, 0xf2c14e, -4, -halfD + 3.6, 0.6));
  for (const x of [2, 4]) scene.add(box(0.1, 2, 0.1, 0x2f6fb0, x, -halfD + 2.2, 0.03), box(0.1, 2, 0.1, 0x2f6fb0, x, -halfD + 3.2, 0.03));
  scene.add(box(0.08, 0.08, 1.1, 0x2f6fb0, 2, -halfD + 2.7, 2), box(0.08, 0.08, 1.1, 0x2f6fb0, 4, -halfD + 2.7, 2));
}

// The side setbacks now hold the stack-parking bays, so trees stay at the
// back garden and along the road.
const TREES = Object.freeze([[-6.8, -15.8], [6.8, -15.8], [-20, 22], [20, 22]]);

function addTrees(scene) {
  const trunk = std(0x6b4a30);
  const leaf = std(0x4c7d3f);
  for (const [x, z] of TREES) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2.2), trunk);
    t.position.set(x, 1.1, z);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 12), leaf);
    crown.position.set(x, 3.3, z);
    crown.castShadow = true;
    scene.add(t, crown);
  }
}

/**
 * Ground, road, plot paving, boundary wall, gate posts, garden, trees and
 * the neighbourhood round the plot.
 * @param {{ mirrored?: boolean }} [opts] mirrored: shop signs flipped
 * @returns {{ setMood: (mood: string) => void }}
 */
export function addSite(scene, { mirrored = false } = {}) {
  scene.add(flat(500, 500, 0x3d5233, 0, 0, 0));
  addRoad(scene);
  scene.add(flat(PLOT.w, PLOT.d, 0xcfcac0, 0, 0, 0.025));
  addBoundary(scene);
  addGarden(scene);
  addTrees(scene);
  const town = createNeighbourhood({ mirrored });
  scene.add(town.group);
  return { setMood: town.setMood };
}

const rect = (x, z, w, d) => Object.freeze({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

/** Plan boxes the walking player bumps into: walls, gate posts, play set, trees. */
export function siteColliders() {
  const halfW = PLOT.w / 2;
  const halfD = PLOT.d / 2;
  return Object.freeze([
    rect(0, -halfD, PLOT.w, 0.25),
    rect(-halfW, 0, 0.25, PLOT.d),
    rect(halfW, 0, 0.25, PLOT.d),
    ...FRONT_WALLS.map(([x0, x1]) => rect((x0 + x1) / 2, halfD, x1 - x0, 0.25)),
    ...GATE_POSTS.map((x) => rect(x, halfD, 0.5, 0.5)),
    rect(NAME_WALL.x, halfD + 0.2, NAME_WALL.w + 0.2, 0.4),
    rect(-4, -halfD + 2.4, 1.2, 1.2),
    rect(-4, -halfD + 3.6, 0.6, 2.4),
    ...[2, 4].flatMap((x) => [rect(x, -halfD + 2.2, 0.15, 0.15), rect(x, -halfD + 3.2, 0.15, 0.15)]),
    ...TREES.map(([x, z]) => rect(x, z, 0.4, 0.4)),
  ]);
}
