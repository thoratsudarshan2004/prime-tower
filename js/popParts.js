import * as THREE from 'three';
import { CEILING_H } from './dims.js';

// Building blocks for false (POP) ceilings. Shapes are drawn in plan as
// (x, z) points in flat-A coordinates; every piece hangs from the slab at
// y = CEILING_H. Cove lights are 3000K warm LED strips, spotlights 7 W
// downlights ("Flat POP Ceiling Design List.xlsx", contractor notes).

export const COVE_WARM = 0xffc887;
const SPOT_GLOW = 0xfff1d8;
const POP_WHITE = new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.92 });
const SHADOW_GAP = new THREE.MeshStandardMaterial({ color: 0x3a3836, roughness: 1 });
const SPOT_RIM = new THREE.MeshStandardMaterial({ color: 0xb9b6b0, metalness: 0.6, roughness: 0.35 });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({
  color, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1,
});

const v = (x, z) => new THREE.Vector2(x, z);

/** @typedef {[number, number, number, number]} Rect x0, x1, z0, z1 */

export const rectPath = ([x0, x1, z0, z1]) => [v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)];
export const insetRect = ([x0, x1, z0, z1], d) => [x0 + d, x1 - d, z0 + d, z1 - d];

export function ellipsePath(cx, cz, rx, rz, segments = 64, rotation = 0) {
  return Array.from({ length: segments }, (_, i) => {
    const a = rotation + (i / segments) * Math.PI * 2;
    return v(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz);
  });
}
export const circlePath = (cx, cz, r, segments = 64) => ellipsePath(cx, cz, r, r, segments);
/** Regular polygon; an octagon has a flat side facing each wall. */
export const polygonPath = (cx, cz, r, sides) => ellipsePath(cx, cz, r, r, sides, Math.PI / sides);

/** Rectangle whose far (+z) end is a half circle. */
export function archPath([x0, x1, z0, z1], segments = 24) {
  const r = (x1 - x0) / 2;
  const cx = x0 + r;
  const curve = Array.from({ length: segments + 1 }, (_, i) => {
    const a = (i / segments) * Math.PI;
    return v(cx + Math.cos(a) * r, z1 - r + Math.sin(a) * r);
  });
  return [v(x0, z0), v(x1, z0), ...curve, v(x0, z1 - r)];
}

/** Scales a convex path about its bounding-box centre so each side moves by d. */
export function offsetPath(path, d) {
  const xs = path.map((p) => p.x);
  const zs = path.map((p) => p.y);
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const kx = (maxX - minX + 2 * d) / (maxX - minX);
  const kz = (maxZ - minZ + 2 * d) / (maxZ - minZ);
  return path.map((p) => v(cx + (p.x - cx) * kx, cz + (p.y - cz) * kz));
}

const toShape = (outer, holes = []) => {
  const shape = new THREE.Shape(outer);
  shape.holes = holes.map((h) => new THREE.Path(h));
  return shape;
};

/** Flat plan shape laid horizontally at height y, facing down. */
function flatMesh(outer, holes, y, material) {
  const geo = new THREE.ShapeGeometry(toShape(outer, holes), 32);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = y;
  return mesh;
}

/**
 * Solid POP board: plan outline with optional cut-outs, `drop` thick,
 * its top `top` (default: against the slab).
 */
export function popSlab(outer, holes = [], drop = 0.15, top = CEILING_H, material = POP_WHITE) {
  const geo = new THREE.ExtrudeGeometry(toShape(outer, holes), { depth: drop, bevelEnabled: false, curveSegments: 32 });
  geo.rotateX(Math.PI / 2); // plan z -> world z; extrusion hangs downwards
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = top;
  mesh.receiveShadow = true;
  return mesh;
}

/** Warm LED glow washing the recess just inside a cut-out's edge. */
export function cove(path, y = CEILING_H - 0.004, color = COVE_WARM) {
  const g = new THREE.Group();
  g.add(flatMesh(path, [offsetPath(path, -0.05)], y, glow(color)));
  g.add(flatMesh(offsetPath(path, -0.05), [offsetPath(path, -0.32)], y + 0.001, glow(color, 0.3)));
  return g;
}

/** Thin flat ring (gold moulding, wooden border) on a ceiling underside. */
export function trimRing(path, width, y, material) {
  return flatMesh(offsetPath(path, width), [path], y - 0.002, material);
}

/** Recessed 7 W downlights at plan points, set into a ceiling at height y. */
export function spotlights(points, y) {
  const g = new THREE.Group();
  for (const [x, z] of points) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 24), SPOT_RIM);
    rim.position.set(x, y - 0.003, z);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.042, 24), glow(SPOT_GLOW));
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(x, y - 0.007, z);
    g.add(rim, lamp);
  }
  return g;
}

/** Slim linear profile light from (x0, z0) to (x1, z1) on a ceiling at height y. */
export function linearLight(x0, z0, x1, z1, y, width = 0.04) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.012, width), glow(SPOT_GLOW));
  mesh.position.set((x0 + x1) / 2, y - 0.006, (z0 + z1) / 2);
  mesh.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
  return mesh;
}

/** Board hanging below the slab with a hidden LED behind it (back-lit halo). */
export function floatingPanel(path, bottomY, thickness = 0.04, color = COVE_WARM) {
  const g = new THREE.Group();
  g.add(popSlab(path, [], thickness, bottomY + thickness));
  g.add(flatMesh(offsetPath(path, 0.12), [path], CEILING_H - 0.004, glow(color, 0.45)));
  g.add(flatMesh(offsetPath(path, 0.04), [path], CEILING_H - 0.003, glow(color)));
  return g;
}

/**
 * Minimal ceiling: one board covering the room, held 75 mm (3") off the
 * walls so a dark shadow gap runs round the edge.
 */
export function shadowGapCeiling(rect, drop = 0.075) {
  const g = new THREE.Group();
  g.add(flatMesh(rectPath(rect), [], CEILING_H - 0.002, SHADOW_GAP));
  g.add(popSlab(rectPath(insetRect(rect, 0.075)), [], drop, CEILING_H - 0.003));
  return g;
}

/** Peripheral band of `width` round a room, with a cove inside its edge. */
export function band(rect, width, drop, { coveColor = COVE_WARM } = {}) {
  const hole = rectPath(insetRect(rect, width));
  const g = new THREE.Group();
  g.add(popSlab(rectPath(rect), [hole], drop), cove(hole, CEILING_H - 0.004, coveColor));
  return g;
}

/** Plain moisture-resistant ceiling (kitchen, toilets, dress) with downlights. */
export function flatCeiling(rect, drop, spots) {
  const g = new THREE.Group();
  g.add(popSlab(rectPath(rect), [], drop), spotlights(spots, CEILING_H - drop));
  return g;
}

/** Plain wooden strip of given plan size hanging at height y. */
export function woodStrip(material, x, z, w, d, y, thickness = 0.04, rotY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, thickness, d), material);
  mesh.position.set(x, y - thickness / 2, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  return mesh;
}

/** Centre-of-room helper for a rect. */
export const rectCenter = ([x0, x1, z0, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2];

export { POP_WHITE, glow, flatMesh };
