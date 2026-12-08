import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { woodTexture, fabricTexture } from './materials.js';
import { registerWood } from './realTextures.js';

// Furniture and fittings from "Flat Furniture Layout List.xlsx" that the
// sample-flat props did not cover. Each maker builds in local space, standing
// on y = 0, with its front facing local +z; the caller places it.

const SHADOWS = { castShadow: true, receiveShadow: true };

function part(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  Object.assign(mesh, SHADOWS);
  return mesh;
}

/** Box resting on y (base, not centre). */
function slab(w, h, d, material, x = 0, y = 0, z = 0, r = 0) {
  const geo = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
  return part(geo, material, x, y + h / 2, z);
}

export const decorMats = {
  // Procedural grain first; upgradeWood() swaps in the real oak veneer.
  wood: (tone) => registerWood(new THREE.MeshStandardMaterial({ map: woodTexture(tone), roughness: 0.45 }), tone),
  paint: (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness }),
  fabric: (tone) => new THREE.MeshStandardMaterial({ map: fabricTexture(tone), roughness: 0.95 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a44c, metalness: 0.9, roughness: 0.28 }),
  black: new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.5, roughness: 0.4 }),
  white: new THREE.MeshPhysicalMaterial({ color: 0xfbfbf9, roughness: 0.3, clearcoat: 0.5 }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xcfe0ea, metalness: 0.9, roughness: 0.05 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xa7d0e8, transparent: true, opacity: 0.35, roughness: 0.05 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f7f39, roughness: 0.85 }),
};

/** Full-height wardrobe: shutters split every ~0.55 m, with slim handles. */
export function makeWardrobe(width, { tone = '#c8b496', height = 2.2, sliding = false, handle = decorMats.black } = {}) {
  const g = new THREE.Group();
  const body = decorMats.wood(tone);
  g.add(slab(width, height, 0.58, body, 0, 0, 0));
  const doors = Math.max(2, Math.round(width / 0.55));
  const w = width / doors;
  for (let i = 0; i < doors; i += 1) {
    const x = -width / 2 + w * (i + 0.5);
    const zOff = sliding && i % 2 ? 0.03 : 0;
    g.add(slab(w - 0.008, height - 0.04, 0.02, body, x, 0.02, 0.3 + zOff));
    if (!sliding || i % 2 === 0) g.add(slab(0.015, 0.4, 0.02, handle, x + (i % 2 ? -1 : 1) * (w / 2 - 0.06), 0.95, 0.33 + zOff));
  }
  return g;
}

/** Study desk with a drawer pedestal and an office chair in front. */
export function makeDesk(width, { tone = '#B98A5A', chair = '#3a3e44' } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(width, 0.04, 0.6, wood, 0, 0.72, 0));
  g.add(slab(0.4, 0.72, 0.56, wood, width / 2 - 0.22, 0, 0));
  g.add(slab(0.04, 0.72, 0.56, wood, -width / 2 + 0.02, 0, 0));
  g.add(slab(0.32, 0.22, 0.02, decorMats.black, -0.1, 0.76, -0.2));
  const seat = decorMats.fabric(chair);
  g.add(slab(0.46, 0.08, 0.46, seat, -0.1, 0.45, 0.55, 0.03));
  g.add(slab(0.44, 0.5, 0.06, seat, -0.1, 0.55, 0.8, 0.03));
  g.add(part(new THREE.CylinderGeometry(0.025, 0.025, 0.42), decorMats.black, -0.1, 0.24, 0.55));
  g.add(part(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 5), decorMats.black, -0.1, 0.03, 0.55));
  return g;
}

/** Open bookshelf, 0.35 m deep, with rows of books. */
export function makeBookshelf(width, height, { tone = '#D6B48C' } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(width, height, 0.02, wood, 0, 0, -0.165));
  for (const x of [-width / 2 + 0.01, width / 2 - 0.01]) g.add(slab(0.02, height, 0.35, wood, x, 0, 0));
  const shelves = Math.round(height / 0.38);
  const bookColors = [0x8a9a7b, 0xc47a5a, 0x2f4858, 0xe8c4b8, 0xd9a441, 0x5a3e2b];
  for (let i = 0; i <= shelves; i += 1) {
    const y = (i * (height - 0.02)) / shelves;
    g.add(slab(width - 0.04, 0.02, 0.33, wood, 0, y, 0));
    if (i === shelves) continue;
    let x = -width / 2 + 0.06;
    let k = i;
    while (x < width / 2 - 0.25) {
      const bw = 0.03 + (k % 3) * 0.012;
      g.add(slab(bw, 0.2 + (k % 4) * 0.025, 0.22, decorMats.paint(bookColors[k % bookColors.length], 0.8), x, y + 0.02, 0));
      x += bw + 0.004;
      k += 1;
      if (k % 9 === 0) x += 0.18;
    }
  }
  return g;
}

/** Crockery unit: closed base, glass-fronted top, optional gold handles. */
export function makeCrockeryUnit(width, { tone = '#B98A5A', handle = decorMats.brass } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(width, 0.85, 0.42, wood, 0, 0, 0));
  g.add(slab(width - 0.1, 0.9, 0.34, wood, 0, 1.0, -0.04));
  g.add(slab(width - 0.16, 0.84, 0.01, decorMats.glass, 0, 1.03, 0.14));
  for (const x of [-width / 4, width / 4]) g.add(slab(0.12, 0.015, 0.02, handle, x, 0.72, 0.22));
  for (let i = 0; i < 4; i += 1) {
    g.add(part(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 24), decorMats.white, -width / 2 + 0.25 + i * (width - 0.5) / 3, 1.28, -0.05));
  }
  return g;
}

/** Wooden mandir unit (or a smaller wall puja niche) with a lit diya. */
export function makeMandir({ tone = '#8B5A2B', width = 0.9, niche = false } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  const base = niche ? 0.9 : 0;
  if (!niche) g.add(slab(width, 0.85, 0.45, wood, 0, 0, 0));
  g.add(slab(width, 0.04, 0.45, wood, 0, base + (niche ? 0 : 0.85), 0));
  const top = base + (niche ? 0.04 : 0.89);
  for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) g.add(slab(0.06, 0.8, 0.06, wood, x, top, 0.15));
  g.add(slab(width, 0.14, 0.45, wood, 0, top + 0.8, 0));
  g.add(slab(width - 0.1, 0.8, 0.02, decorMats.paint(0xd9a441, 0.5), 0, top, -0.2));
  const diya = part(new THREE.CylinderGeometry(0.035, 0.025, 0.025, 14), decorMats.brass, 0, top + 0.01, 0.05);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  flame.position.set(0, top + 0.045, 0.05);
  flame.scale.y = 1.8;
  const glow = new THREE.PointLight(0xffa64d, 0.6, 1.5, 2);
  glow.position.set(0, top + 0.2, 0.1);
  g.add(diya, flame, glow);
  return g;
}

/** Shoe cabinet with a mirror above it (foyer). */
export function makeShoeCabinet(width, { tone = '#B98A5A', mirror = true } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(width, 0.9, 0.38, wood, 0, 0.08, 0));
  g.add(slab(width - 0.1, 0.08, 0.3, decorMats.black, 0, 0, -0.02));
  for (let i = 1; i < 3; i += 1) g.add(slab(0.006, 0.86, 0.01, decorMats.black, -width / 2 + (i * width) / 3, 0.1, 0.19));
  if (mirror) g.add(slab(width * 0.7, 0.9, 0.02, decorMats.mirror, 0, 1.2, -0.18));
  return g;
}

/** Jhula: a hanging swing seat on chains from the balcony ceiling. */
export function makeSwing({ tone = '#8B5A2B', cushion = '#c47a5a', ceiling = CEILING_H } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(1.2, 0.06, 0.55, wood, 0, 0.45, 0));
  g.add(slab(1.2, 0.45, 0.05, wood, 0, 0.5, -0.25));
  g.add(slab(1.1, 0.08, 0.48, decorMats.fabric(cushion), 0, 0.51, 0.02, 0.03));
  for (const x of [-0.58, 0.58]) {
    for (const z of [-0.22, 0.22]) g.add(part(new THREE.CylinderGeometry(0.008, 0.008, ceiling - 0.5), decorMats.black, x, (ceiling + 0.5) / 2, z));
  }
  return g;
}

/** Small round table with two chairs, set along local x. */
export function makeBistroSet({ table = decorMats.white, chair = '#D6B48C' } = {}) {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 28), table, 0, 0.72, 0));
  g.add(part(new THREE.CylinderGeometry(0.03, 0.18, 0.7, 16), decorMats.black, 0, 0.35, 0));
  for (const side of [-1, 1]) {
    const c = makeLoungeChair({ tone: chair, low: false });
    c.position.x = side * 0.62;
    c.rotation.y = -side * Math.PI / 2;
    g.add(c);
  }
  return g;
}

/** Simple upholstered lounge / reading chair on wooden legs. */
export function makeLoungeChair({ tone = '#d8cdbd', wood = '#B98A5A', low = true } = {}) {
  const g = new THREE.Group();
  const fabric = decorMats.fabric(tone);
  const legs = decorMats.wood(wood);
  const seatY = low ? 0.38 : 0.45;
  for (const [x, z] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) g.add(slab(0.04, seatY, 0.04, legs, x, 0, z));
  g.add(slab(0.66, 0.12, 0.62, fabric, 0, seatY, 0, 0.04));
  const back = slab(0.66, 0.55, 0.1, fabric, 0, seatY + 0.08, -0.28, 0.04);
  back.rotation.x = -0.2;
  g.add(back);
  for (const x of [-0.32, 0.32]) g.add(slab(0.06, 0.22, 0.56, legs, x, seatY + 0.08, 0));
  return g;
}

/** Bunk bed for two (single mattresses), with a side ladder. */
export function makeBunkBed({ tone = '#f4f4f2', duvet = '#BFD8C9' } = {}) {
  const g = new THREE.Group();
  const frame = decorMats.paint(tone, 0.5);
  for (const x of [-0.98, 0.98]) for (const z of [-0.47, 0.47]) g.add(slab(0.06, 1.7, 0.06, frame, x, 0, z));
  for (const y of [0.25, 1.3]) {
    g.add(slab(2.02, 0.1, 1.0, frame, 0, y, 0));
    g.add(slab(1.9, 0.16, 0.9, decorMats.fabric('#f3efe8'), 0, y + 0.1, 0, 0.04));
    g.add(slab(1.3, 0.06, 0.92, decorMats.fabric(duvet), 0.28, y + 0.24, 0, 0.03));
    g.add(slab(0.45, 0.1, 0.32, decorMats.fabric('#ffffff'), -0.7, y + 0.26, 0, 0.04));
  }
  g.add(slab(2.02, 0.2, 0.04, frame, 0, 1.55, 0.49));
  for (let i = 0; i < 5; i += 1) g.add(slab(0.36, 0.03, 0.03, frame, 0.7, 0.3 + i * 0.28, 0.52));
  return g;
}

/** Single bed (or diwan) 0.95 m wide, head at local -z. */
export function makeSingleBed({ tone = '#8B5A2B', duvet = '#E3B7A0', headboard = true } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(1.0, 0.3, 2.0, wood, 0, 0, 0));
  g.add(slab(0.92, 0.18, 1.94, decorMats.fabric('#f3efe8'), 0, 0.3, 0, 0.05));
  g.add(slab(0.96, 0.06, 1.3, decorMats.fabric(duvet), 0, 0.47, 0.3, 0.03));
  if (headboard) g.add(slab(1.0, 0.95, 0.06, wood, 0, 0, -1.0));
  g.add(slab(0.6, 0.12, 0.35, decorMats.fabric('#ffffff'), 0, 0.48, -0.75, 0.05));
  return g;
}

/** Dressing table with a tall mirror and a stool. */
export function makeDressingTable({ tone = '#8B5A2B' } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  g.add(slab(0.9, 0.75, 0.42, wood, 0, 0, 0));
  g.add(slab(0.6, 0.9, 0.03, decorMats.mirror, 0, 0.85, -0.18));
  g.add(slab(0.7, 0.04, 0.05, wood, 0, 1.75, -0.18));
  g.add(part(new THREE.CylinderGeometry(0.18, 0.16, 0.45, 20), decorMats.fabric('#B5523B'), 0, 0.225, 0.45));
  return g;
}

/** Front-load washing machine. */
export function makeWashingMachine() {
  const g = new THREE.Group();
  g.add(slab(0.6, 0.85, 0.58, decorMats.white, 0, 0, 0, 0.02));
  const door = part(new THREE.TorusGeometry(0.17, 0.025, 10, 32), decorMats.paint(0xb8bcc2, 0.3), 0, 0.42, 0.3);
  const glass = part(new THREE.CircleGeometry(0.16, 32), decorMats.glass, 0, 0.42, 0.295);
  g.add(door, glass, slab(0.5, 0.08, 0.01, decorMats.paint(0x2a2c30, 0.4), 0, 0.72, 0.29));
  return g;
}

/** Wall RO water purifier (front +z). */
export function makeROPurifier() {
  const g = new THREE.Group();
  g.add(slab(0.28, 0.42, 0.14, decorMats.white, 0, 0, 0, 0.03));
  g.add(slab(0.18, 0.08, 0.01, decorMats.paint(0x2f6fb0, 0.3), 0, 0.28, 0.075));
  g.add(slab(0.03, 0.06, 0.06, decorMats.black, 0, -0.04, 0.06));
  return g;
}

/** Bathroom set: shower glass, overhead shower and (optionally) a geyser. */
export function makeShowerCorner({ geyser = false } = {}) {
  const g = new THREE.Group();
  const chrome = decorMats.paint(0xd0d4d8, 0.15);
  chrome.metalness = 0.9;
  g.add(slab(0.02, 2.0, 0.85, decorMats.glass, 0.45, 0, 0));
  g.add(part(new THREE.CylinderGeometry(0.012, 0.012, 1.1), chrome, -0.3, 1.55, -0.38));
  g.add(part(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24), chrome, -0.3, 2.1, -0.28));
  if (geyser) g.add(part(new THREE.CylinderGeometry(0.17, 0.17, 0.55, 24), decorMats.white, 0.2, 2.25, -0.3));
  return g;
}

// Real Poly Haven plant per pot colour: white pots get the succulent in a
// white pot, dark pots the leafy one, the rest the terracotta bonsai.
function realPlantFor(pot) {
  const l = new THREE.Color(pot).getHSL({ h: 0, s: 0, l: 0 }).l;
  if (l > 0.8) return { id: 'potted_plant_04', height: 0.55 };
  if (l < 0.25) return { id: 'potted_plant_02', height: 0.95 };
  return { id: 'potted_plant_01', height: 0.8 };
}

/** Planter with a leafy shrub; tulsi uses a raised square vrindavan pot. */
export function makePlanter({ tulsi = false, pot = 0xb86a45 } = {}) {
  const g = new THREE.Group();
  if (!tulsi) g.userData.realModel = realPlantFor(pot);
  const potMat = decorMats.paint(pot, 0.8);
  if (tulsi) {
    g.add(slab(0.4, 0.55, 0.4, potMat, 0, 0, 0));
    g.add(slab(0.46, 0.06, 0.46, potMat, 0, 0.55, 0));
  } else {
    g.add(part(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 18), potMat, 0, 0.2, 0));
  }
  const top = tulsi ? 0.6 : 0.4;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const blob = part(new THREE.SphereGeometry(tulsi ? 0.1 : 0.16, 10, 8), decorMats.leaf, Math.cos(a) * 0.09, top + 0.12 + (i % 3) * 0.08, Math.sin(a) * 0.09);
    g.add(blob);
  }
  return g;
}

/** Brass urli bowl with floating flowers, on a small stand. */
export function makeUrli() {
  const g = new THREE.Group();
  const bowl = new THREE.LatheGeometry([[0, 0], [0.12, 0.01], [0.24, 0.08], [0.27, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  g.add(part(bowl, decorMats.brass, 0, 0, 0));
  const petals = decorMats.paint(0xf08a1c, 0.7);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    g.add(part(new THREE.SphereGeometry(0.035, 10, 6), petals, Math.cos(a) * 0.12, 0.08, Math.sin(a) * 0.12));
  }
  return g;
}

/** Tiered ring chandelier with a warm light (hangs from y = 2.45). */
export function makeChandelier({ material = decorMats.brass } = {}) {
  const g = new THREE.Group();
  const glow = material.clone();
  glow.emissive = new THREE.Color(0xffe2a8);
  glow.emissiveIntensity = 0.8;
  [0.45, 0.33, 0.22].forEach((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 8, 40), glow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.45 - i * 0.16;
    g.add(ring);
  });
  g.add(part(new THREE.CylinderGeometry(0.01, 0.01, CEILING_H - 2.45), glow, 0, (CEILING_H + 2.45) / 2, 0));
  const light = new THREE.PointLight(0xffe3b5, 4, 6, 1.5);
  light.position.y = 2.25;
  g.add(light);
  return g;
}

/** Carved jaali (lattice) screen, front +z, standing on y = 0. */
export function makeJaali(width, height, { tone = '#8B5A2B' } = {}) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  const step = 0.12;
  g.add(slab(width, 0.04, 0.04, wood, 0, 0, 0), slab(width, 0.04, 0.04, wood, 0, height - 0.04, 0));
  for (let x = -width / 2; x <= width / 2 + 0.001; x += step) g.add(slab(0.02, height, 0.03, wood, x, 0, 0));
  for (let y = step; y < height; y += step) g.add(slab(width, 0.02, 0.03, wood, 0, y, 0));
  // Diamond motif: small rotated squares in every other cell.
  for (let x = -width / 2 + step / 2; x < width / 2; x += step * 2) {
    for (let y = step / 2; y < height; y += step * 2) {
      const d = slab(0.05, 0.05, 0.02, decorMats.brass, x, y - 0.025, 0.01);
      d.rotation.z = Math.PI / 4;
      g.add(d);
    }
  }
  return g;
}

/** Brass floor lamp with a warm glow (balcony / reading corner). */
export function makeLamp({ height = 1.2 } = {}) {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(0.12, 0.14, 0.03, 20), decorMats.brass, 0, 0.015, 0));
  g.add(part(new THREE.CylinderGeometry(0.012, 0.012, height), decorMats.brass, 0, height / 2, 0));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.2, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd08a, emissiveIntensity: 0.7, side: THREE.DoubleSide }));
  shade.position.y = height;
  const light = new THREE.PointLight(0xffd08a, 1.2, 3, 2);
  light.position.y = height - 0.05;
  g.add(shade, light);
  return g;
}

/** Diya on a brass plate, lit. */
export function makeDiya() {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(0.06, 0.05, 0.02, 16), decorMats.brass, 0, 0.01, 0));
  g.add(part(new THREE.CylinderGeometry(0.035, 0.025, 0.03, 14), decorMats.paint(0xb86a45, 0.8), 0, 0.035, 0));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  flame.position.y = 0.07;
  flame.scale.y = 1.8;
  g.add(flame);
  return g;
}
