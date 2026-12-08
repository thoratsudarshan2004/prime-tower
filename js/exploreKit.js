import * as THREE from 'three';

// Small helpers shared by the walkable worlds (player mode): boxes that can
// block the player and the camera, canvas text panels and AABB maths.

/** @typedef {{minX:number,maxX:number,minZ:number,maxZ:number}} Box */

const matCache = new Map();
/** Shared standard material per colour + options key. */
export function std(color, extra = {}) {
  const key = `${color}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
  return matCache.get(key);
}

/** AABB from centre + size in plan. */
export const rectBox = (x, z, w, d) => Object.freeze({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

/**
 * Collects meshes into a group with the colliders and camera occluders
 * they make.
 */
export function createKit(group) {
  const colliders = [];
  const occluders = [];
  /** Box from x0..x1 / y0..y1 / z0..z1. */
  function slab(x0, x1, y0, y1, z0, z1, material, { collide = true, occlude = true, shadow = false } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.receiveShadow = true;
    m.castShadow = shadow;
    group.add(m);
    if (collide) colliders.push(Object.freeze({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 }));
    if (occlude) occluders.push(m);
    return m;
  }
  /** Horizontal plane (floor faces up, ceiling faces down). */
  function plane(x0, x1, z0, z1, y, material, faceDown = false) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), material);
    m.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    group.add(m);
    return m;
  }
  return { slab, plane, colliders, occluders };
}

/**
 * Canvas text panel; returns the mesh and a setter that redraws the text.
 * @param {number} w width in metres
 * @param {number} h height in metres
 */
export function textPanel(w, h, { bg = '#1d2430', fg = '#f2c877', font = 'bold 120px Georgia, serif' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * (h / w));
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
  function setText(text) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text), canvas.width / 2, canvas.height / 2 + 4);
    texture.needsUpdate = true;
  }
  setText('');
  return { mesh, setText };
}

/** Moves / mirrors a flat-A box the way placeUnit places the model. */
export function transformBox(box, sx, sz, offsetX, offsetZ) {
  const xs = [-sx * box.minX + offsetX, -sx * box.maxX + offsetX];
  const zs = [-sz * box.minZ + offsetZ, -sz * box.maxZ + offsetZ];
  return Object.freeze({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
}

export const inBox = (b, x, z) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
