import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FACADE, nightMap, shopFront, shopSign, seeded } from './neighbourhoodTextures.js';

// The town round Prime Tower, in site coordinates (building centred at the
// origin, main road along +z). A 6 m lane on the west, east and north, then
// neighbouring apartment blocks (G+2 to G+7, some on stilts) with balconies,
// grilled windows and black water tanks on the roof; across the main road a
// low row of shop-houses (shops below, one home floor above, so the road
// side never hides Prime Tower) with signs and shutters;
// further out a ring of taller towers. At night their windows light up.

const FLOOR_H = 3;
const BAY_W = 3;
const SHOP_H = 4;
const SHOP_W = 4;
const STILT_H = 3;
const PLOT_HALF = Object.freeze({ w: 15, d: 17.5 });
const ROAD = Object.freeze({ z0: 17.5, z1: 29.5 });

/** shops: side facing a street ('north' faces the main road from across it). */
const NEIGHBOURS = Object.freeze([
  { x: -29, z: -9, w: 16, d: 17, floors: 6, paint: '#e9dcc3', stilt: true },
  { x: -27, z: 9.5, w: 12, d: 13, floors: 3, paint: '#f0c9a8', shops: 'south' },
  { x: 30, z: -8, w: 17, d: 19, floors: 8, paint: '#d4dde2', stilt: true },
  { x: 27, z: 10, w: 11, d: 12, floors: 2, paint: '#efe3b8' },
  { x: -9, z: -33, w: 24, d: 16, floors: 7, paint: '#efe1a6', stilt: true },
  { x: 15, z: -31, w: 12, d: 12, floors: 4, paint: '#d8a885' },
  { x: -34, z: -33, w: 13, d: 14, floors: 5, paint: '#c9d9bb' },
  { x: 34, z: -32, w: 14, d: 14, floors: 5, paint: '#e6d2d8' },
  { x: -16, z: 39, w: 22, d: 12, floors: 2, paint: '#f2e6cf', shops: 'north' },
  { x: 12, z: 39, w: 20, d: 12, floors: 2, paint: '#d9e4ea', shops: 'north' },
  { x: -38, z: 38, w: 12, d: 10, floors: 1, paint: '#f4d7a1', shops: 'north' },
  { x: 34, z: 38, w: 14, d: 10, floors: 2, paint: '#e8c4c0', shops: 'north' },
].map(Object.freeze));

/** Distant towers, simpler: no balconies or shops. */
const FAR_TOWERS = Object.freeze([
  [-52, -64, 11], [12, -80, 14], [54, -60, 9], [-78, -22, 10], [80, -18, 12], [-74, 62, 9],
  [72, 64, 13], [22, 88, 10], [-26, 92, 12], [98, 40, 8], [-98, 36, 11], [0, -112, 15],
].map(Object.freeze));

const SHOP_NAMES = Object.freeze([
  ['SHREE GANESH KIRANA', '#b03a2e', '#fff3d6'], ['SAI MEDICAL', '#1e8449', '#ffffff'],
  ['MOBILE POINT', '#1f4e79', '#ffd447'], ['ANNAPURNA SWEETS', '#d35400', '#fffbe6'],
  ['VIDARBHA HARDWARE', '#34495e', '#f7dc6f'], ['NEW STYLE TAILORS', '#6c3483', '#ffffff'],
  ['FRESH DAIRY', '#2e86c1', '#ffffff'], ['BOOK CORNER', '#7b241c', '#f9e79f'],
  ['CHAI KATTA', '#784212', '#fdebd0'], ['PHOTO STUDIO', '#212f3d', '#f4d03f'],
  ['OM ELECTRICALS', '#a04000', '#ffffff'], ['GREEN VEG MART', '#196f3d', '#fcf3cf'],
].map(Object.freeze));

const MATS = Object.freeze({
  roof: new THREE.MeshStandardMaterial({ color: 0x9c968c, roughness: 0.95 }),
  slab: new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: 0.8 }),
  rail: new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.5, metalness: 0.5 }),
  tank: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.6 }),
  stilt: new THREE.MeshStandardMaterial({ color: 0x55585c, roughness: 0.9 }),
  lane: new THREE.MeshStandardMaterial({ color: 0x55575b, roughness: 0.95 }),
  path: new THREE.MeshStandardMaterial({ color: 0xb7b0a3, roughness: 0.9 }),
  kerb: new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.8 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x6b7075, roughness: 0.5, metalness: 0.6 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 0 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f7f3d, roughness: 0.9 }),
  awning: new THREE.MeshStandardMaterial({ color: 0x2f6f8f, roughness: 0.7 }),
});

function mesh(geometry, material, x, y, z, { shadow = false } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  return m;
}

/** Facade material for one face width: window bays tiled to fit. */
function facadeMaterial(paint, width, floors, night) {
  const map = FACADE.clone();
  map.repeat.set(Math.max(1, Math.round(width / BAY_W)), floors);
  map.needsUpdate = true;
  const glow = night.clone();
  glow.repeat.set(map.repeat.x / 4, floors / 4);
  glow.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    color: paint, map, roughness: 0.9, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 0,
  });
}

/** Box body with the facade on four sides and a roof on top. */
function body(b, y0, floors, lit) {
  const night = nightMap(Math.round(b.x * 7 + b.z * 13 + floors));
  const wide = facadeMaterial(b.paint, b.w, floors, night);
  const deep = facadeMaterial(b.paint, b.d, floors, night);
  lit.push(wide, deep);
  const h = floors * FLOOR_H;
  return mesh(new THREE.BoxGeometry(b.w, h, b.d), [deep, deep, MATS.roof, MATS.roof, wide, wide], b.x, y0 + h / 2, b.z, { shadow: true });
}

/** Balcony slabs + railings on the two long faces, merged into 2 meshes. */
function balconies(g, b, y0, floors) {
  const slabs = [];
  const rails = [];
  const piece = (list, w, h, d, x, y, z) => list.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const faces = b.w >= b.d ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
  for (const [fx, fz] of faces) {
    const along = fx === 0 ? b.w : b.d;
    const len = Math.min(along * 0.4, 5);
    for (let f = 1; f < floors; f += 1) {
      const y = y0 + f * FLOOR_H;
      for (const s of [-1, 1]) {
        const off = s * along * 0.25;
        const cx = b.x + (fx === 0 ? off : fx * (b.w / 2 + 0.5));
        const cz = b.z + (fz === 0 ? off : fz * (b.d / 2 + 0.5));
        const [sw, sd] = fx === 0 ? [len, 1] : [1, len];
        piece(slabs, sw, 0.12, sd, cx, y, cz);
        const rx = cx + fx * 0.48;
        const rz = cz + fz * 0.48;
        const [rw, rd] = fx === 0 ? [len, 0.04] : [0.04, len];
        piece(rails, rw, 0.9, rd, rx, y + 0.51, rz);
      }
    }
  }
  if (slabs.length) g.add(mesh(mergeGeometries(slabs), MATS.slab, 0, 0, 0), mesh(mergeGeometries(rails), MATS.rail, 0, 0, 0));
}

/** Roof: two black water tanks and the stair headroom. */
function roofTop(g, b, top, rand) {
  const tank = new THREE.CylinderGeometry(0.6, 0.6, 1.3, 14);
  for (const s of [-1, 1]) g.add(mesh(tank, MATS.tank, b.x + s * b.w * 0.2, top + 0.65, b.z - b.d * 0.2 + rand() * 0.6));
  g.add(mesh(new THREE.BoxGeometry(3, 2.6, 3.2), MATS.slab, b.x, top + 1.3, b.z + b.d * 0.15));
  // Parapet.
  for (const [w, d, x, z] of [[b.w, 0.2, 0, b.d / 2], [b.w, 0.2, 0, -b.d / 2], [0.2, b.d, b.w / 2, 0], [0.2, b.d, -b.w / 2, 0]]) {
    g.add(mesh(new THREE.BoxGeometry(w, 0.9, d), MATS.slab, b.x + x, top + 0.45, b.z + z));
  }
}

/** Ground-floor shops on one side, each with a front and a sign. */
function shops(g, b, mirrored, counter) {
  const facingZ = b.shops === 'north' ? -1 : 1;
  const count = Math.max(1, Math.floor(b.w / SHOP_W));
  const faceZ = b.z + facingZ * (b.d / 2 + 0.01);
  for (let i = 0; i < count; i += 1) {
    const x = b.x - b.w / 2 + SHOP_W * (i + 0.5) + (b.w - count * SHOP_W) / 2;
    const n = counter.next();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(SHOP_W - 0.3, 2.9), new THREE.MeshStandardMaterial({
      map: shopFront(n % 3 !== 1, n), roughness: 0.6, emissive: 0xffe2b0, emissiveIntensity: 0,
    }));
    front.position.set(x, 1.45, faceZ);
    front.rotation.y = facingZ > 0 ? 0 : Math.PI;
    if (n % 3 !== 1) counter.lit.push(front.material); // open shops glow at night
    const [name, bg, fg] = SHOP_NAMES[n % SHOP_NAMES.length];
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(SHOP_W - 0.4, 0.75), new THREE.MeshBasicMaterial({ map: shopSign(name, bg, fg, mirrored) }));
    sign.position.set(x, 3.4, faceZ + facingZ * 0.02);
    sign.rotation.y = front.rotation.y;
    g.add(front, sign);
  }
  // Awning over the shop row.
  g.add(mesh(new THREE.BoxGeometry(b.w, 0.08, 1.4), MATS.awning, b.x, 3.0, b.z + facingZ * (b.d / 2 + 0.7)));
}

function building(g, b, mirrored, counter) {
  const rand = seeded(Math.round(Math.abs(b.x * 31 + b.z * 17)));
  let y0 = 0;
  let floors = b.floors;
  if (b.stilt) {
    g.add(mesh(new THREE.BoxGeometry(b.w - 1.2, STILT_H, b.d - 1.2), MATS.stilt, b.x, STILT_H / 2, b.z));
    y0 = STILT_H;
  } else if (b.shops) {
    g.add(mesh(new THREE.BoxGeometry(b.w, SHOP_H, b.d), MATS.slab, b.x, SHOP_H / 2, b.z, { shadow: true }));
    shops(g, b, mirrored, counter);
    y0 = SHOP_H;
    floors = Math.max(1, floors - 1);
  }
  if (floors > 0 && !(b.shops && b.floors === 1)) {
    g.add(body(b, y0, floors, counter.lit));
    balconies(g, b, y0, floors);
    roofTop(g, b, y0 + floors * FLOOR_H, rand);
  }
}

function farTower(g, [x, z, floors], lit) {
  const b = { x, z, w: 14, d: 14, paint: '#dcd6cb' };
  const tower = body(b, 0, floors, lit);
  tower.castShadow = false;
  g.add(tower);
}

/** Lanes round the plot, footpath and kerb across the main road. */
function streets(g) {
  const lane = (w, d, x, z) => {
    const m = mesh(new THREE.PlaneGeometry(w, d), MATS.lane, x, 0.012, z);
    m.rotation.x = -Math.PI / 2;
    g.add(m);
  };
  lane(6, 47, -(PLOT_HALF.w + 3), -6);
  lane(6, 47, PLOT_HALF.w + 3, -6);
  lane(PLOT_HALF.w * 2 + 12, 6, 0, -(PLOT_HALF.d + 3));
  const path = mesh(new THREE.PlaneGeometry(140, 3), MATS.path, 0, 0.1, ROAD.z1 + 1.5);
  path.rotation.x = -Math.PI / 2;
  g.add(path, mesh(new THREE.BoxGeometry(140, 0.15, 0.2), MATS.kerb, 0, 0.075, ROAD.z1 + 0.1));
}

/** Street lights and trees along both sides of the main road. */
function streetLife(g, lamps) {
  const pole = new THREE.CylinderGeometry(0.07, 0.09, 6, 8);
  const arm = new THREE.BoxGeometry(0.08, 0.08, 1.4);
  const head = new THREE.BoxGeometry(0.35, 0.12, 0.6);
  const trunk = new THREE.CylinderGeometry(0.14, 0.2, 2.4, 8);
  const crown = new THREE.SphereGeometry(1.5, 12, 10);
  for (let x = -60; x <= 60; x += 18) {
    for (const [z, dir] of [[ROAD.z0 + 0.4, 1], [ROAD.z1 + 0.6, -1]]) {
      if (Math.abs(x) < 10 && dir > 0) continue; // keep the gates clear
      g.add(mesh(pole, MATS.pole, x, 3, z), mesh(arm, MATS.pole, x, 5.9, z + dir * 0.7));
      g.add(mesh(head, MATS.lamp, x, 5.8, z + dir * 1.3));
    }
    const tx = x + 9;
    if (tx < 60) g.add(mesh(trunk, MATS.trunk, tx, 1.2, ROAD.z1 + 1.6), mesh(crown, MATS.leaf, tx, 3.4, ROAD.z1 + 1.6, { shadow: true }));
  }
  lamps.push(MATS.lamp);
}

/**
 * Builds the neighbourhood.
 * @param {{ mirrored?: boolean }} [opts] mirrored: flip shop names for a
 *   mirrored view (flats B and C see the world through a mirror transform)
 * @returns {{ group: THREE.Group, setMood: (mood: string) => void }}
 */
export function createNeighbourhood({ mirrored = false } = {}) {
  const g = new THREE.Group();
  g.name = 'neighbourhood';
  const lit = [];
  let n = 0;
  const counter = { lit, next: () => { n += 1; return n; } };
  streets(g);
  for (const b of NEIGHBOURS) building(g, b, mirrored, counter);
  for (const t of FAR_TOWERS) farTower(g, t, lit);
  const lamps = [];
  streetLife(g, lamps);
  return {
    group: g,
    setMood(mood) {
      const night = mood !== 'day';
      for (const m of lit) m.emissiveIntensity = night ? 0.9 : 0;
      for (const m of lamps) m.emissiveIntensity = night ? 2 : 0;
    },
  };
}
