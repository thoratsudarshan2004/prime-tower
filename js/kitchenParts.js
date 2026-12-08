import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Kitchen appliances and counter props. Every maker builds in local space with
// y = 0 at the surface it stands on; the caller places it.

const SHADOWS = { castShadow: true, receiveShadow: true };

export const kitchenMats = {
  steel: new THREE.MeshPhysicalMaterial({ color: 0xc3c8cd, metalness: 0.85, roughness: 0.28, clearcoat: 0.3 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.8, roughness: 0.35 }),
  blackGlass: new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc9a35f, metalness: 0.9, roughness: 0.25 }),
  ledGlow: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
};

export function piece(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  Object.assign(mesh, SHADOWS);
  return mesh;
}

/** Box with its base (not centre) at y. */
export function slab(w, h, d, material, x, y, z, radius = 0) {
  const geo = radius > 0 ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d);
  return piece(geo, material, x, y + h / 2, z);
}

/** Single-bowl steel sink set into the counter, with a gooseneck tap. */
export function makeSink() {
  const g = new THREE.Group();
  g.add(slab(0.62, 0.006, 0.46, kitchenMats.steel, 0, 0, 0));
  g.add(slab(0.5, 0.004, 0.36, kitchenMats.darkSteel, 0, 0.004, 0));
  g.add(piece(new THREE.CylinderGeometry(0.025, 0.025, 0.008, 20), kitchenMats.steel, 0, 0.01, 0));
  const tapX = 0;
  const tapZ = -0.27;
  g.add(slab(0.06, 0.02, 0.06, kitchenMats.steel, tapX, 0, tapZ));
  g.add(piece(new THREE.CylinderGeometry(0.014, 0.016, 0.34, 16), kitchenMats.steel, tapX, 0.18, tapZ));
  const neck = piece(new THREE.TorusGeometry(0.1, 0.013, 10, 24, Math.PI), kitchenMats.steel, tapX, 0.35, tapZ + 0.1);
  neck.rotation.y = Math.PI / 2;
  g.add(neck);
  g.add(piece(new THREE.CylinderGeometry(0.014, 0.012, 0.07, 16), kitchenMats.steel, tapX, 0.32, tapZ + 0.2));
  const lever = piece(new THREE.BoxGeometry(0.012, 0.012, 0.09), kitchenMats.steel, tapX + 0.03, 0.26, tapZ);
  lever.rotation.x = -0.4;
  g.add(lever);
  return g;
}

/** Four-burner black glass hob with brass burner caps. */
export function makeHob() {
  const g = new THREE.Group();
  g.add(slab(0.76, 0.012, 0.5, kitchenMats.blackGlass, 0, 0, 0, 0.005));
  const spots = [[-0.2, -0.12, 0.085], [0.2, -0.12, 0.065], [-0.2, 0.12, 0.065], [0.2, 0.12, 0.095]];
  for (const [x, z, r] of spots) {
    const ring = piece(new THREE.TorusGeometry(r, 0.008, 8, 32), kitchenMats.darkSteel, x, 0.02, z);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    g.add(piece(new THREE.CylinderGeometry(r * 0.45, r * 0.5, 0.022, 24), kitchenMats.brass, x, 0.023, z));
    for (let k = 0; k < 4; k += 1) {
      const bar = piece(new THREE.BoxGeometry(r * 2.3, 0.01, 0.012), kitchenMats.darkSteel, x, 0.04, z);
      bar.rotation.y = (k * Math.PI) / 4;
      g.add(bar);
    }
  }
  return g;
}

/** Wall chimney: slim steel hood, glass canopy and a duct up to the ceiling. */
export function makeChimney(ceilingAbove) {
  const g = new THREE.Group();
  g.add(slab(0.9, 0.08, 0.5, kitchenMats.steel, 0, 0, 0.25));
  const canopy = slab(0.9, 0.012, 0.32, kitchenMats.blackGlass, 0, 0.17, 0.26);
  canopy.rotation.x = -0.6;
  g.add(canopy);
  g.add(slab(0.32, ceilingAbove - 0.08, 0.26, kitchenMats.steel, 0, 0.08, 0.13));
  for (const x of [-0.25, 0.25]) {
    const lamp = piece(new THREE.CircleGeometry(0.025, 16), kitchenMats.ledGlow, x, -0.001, 0.32);
    lamp.rotation.x = Math.PI / 2;
    g.add(lamp);
  }
  return g;
}

/** Double-door steel refrigerator, 0.8 m wide, doors facing local +z. */
export function makeFridge() {
  const g = new THREE.Group();
  g.add(slab(0.8, 1.85, 0.68, kitchenMats.steel, 0, 0, 0, 0.02));
  g.add(slab(0.004, 1.82, 0.01, kitchenMats.darkSteel, 0, 0.015, 0.341));
  for (const x of [-0.04, 0.04]) g.add(slab(0.018, 0.9, 0.035, kitchenMats.darkSteel, x, 0.6, 0.36, 0.006));
  const display = slab(0.1, 0.14, 0.006, kitchenMats.blackGlass, -0.2, 1.3, 0.343);
  g.add(display);
  return g;
}

/** Built-in style microwave with a dark glass door. */
export function makeMicrowave() {
  const g = new THREE.Group();
  g.add(slab(0.5, 0.29, 0.38, new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.4, metalness: 0.5 }), 0, 0, 0, 0.01));
  g.add(slab(0.34, 0.22, 0.006, kitchenMats.blackGlass, -0.06, 0.035, 0.192));
  g.add(slab(0.008, 0.18, 0.02, kitchenMats.steel, 0.12, 0.055, 0.2));
  return g;
}

/** Steel electric kettle (lathe body, arched handle). */
export function makeKettle() {
  const g = new THREE.Group();
  const profile = [[0, 0], [0.085, 0], [0.095, 0.03], [0.09, 0.17], [0.06, 0.22], [0.02, 0.23], [0, 0.235]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  g.add(piece(new THREE.LatheGeometry(profile, 28), kitchenMats.steel, 0, 0.02, 0));
  g.add(piece(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 28), kitchenMats.darkSteel, 0, 0, 0));
  const handle = piece(new THREE.TorusGeometry(0.07, 0.012, 8, 20, Math.PI), kitchenMats.darkSteel, -0.06, 0.18, 0);
  handle.rotation.z = Math.PI / 2;
  g.add(handle);
  return g;
}

/** Ceramic bowl of oranges and green apples. */
export function makeFruitBowl() {
  const g = new THREE.Group();
  const bowl = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.15, 0.07], [0.16, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  g.add(piece(bowl, new THREE.MeshPhysicalMaterial({ color: 0xf1ece2, roughness: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }), 0, 0, 0));
  const orange = new THREE.MeshStandardMaterial({ color: 0xf08a1c, roughness: 0.55 });
  const apple = new THREE.MeshPhysicalMaterial({ color: 0x8fbf3a, roughness: 0.35, clearcoat: 0.6 });
  const fruit = [[0, 0.08, 0, orange], [0.06, 0.07, 0.05, apple], [-0.06, 0.07, 0.04, orange], [0.03, 0.08, -0.06, orange], [-0.04, 0.13, -0.01, apple]];
  for (const [x, y, z, m] of fruit) g.add(piece(new THREE.SphereGeometry(0.042, 18, 14), m, x, y, z));
  return g;
}

/** Amber oil bottles and a small herb pot. */
export function makeCounterBottles() {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xc98a2a, roughness: 0.05, transmission: 0.6, thickness: 0.02, transparent: true, opacity: 0.85 });
  for (const [x, h] of [[0, 0.26], [0.08, 0.21], [0.15, 0.17]]) {
    g.add(piece(new THREE.CylinderGeometry(0.03, 0.03, h, 18), glass, x, h / 2, 0));
    g.add(piece(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10), kitchenMats.darkSteel, x, h + 0.02, 0));
  }
  return g;
}

export function makeHerbPot() {
  const g = new THREE.Group();
  g.add(piece(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0xe7e1d6, roughness: 0.6 }), 0, 0.06, 0));
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4f8f3a, roughness: 0.7 });
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const blob = piece(new THREE.SphereGeometry(0.045, 10, 8), leaf, Math.cos(a) * 0.04, 0.15 + (i % 3) * 0.03, Math.sin(a) * 0.04);
    blob.scale.set(1, 0.7, 1);
    g.add(blob);
  }
  return g;
}
