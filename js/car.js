import * as THREE from 'three';

// Parked car for the stilt parking: a compact sedan with a shaped body,
// tinted glass, pillars, wheels with alloy rims, head / tail lamps,
// bumpers, mirrors and a number plate. 4.2 m long, 1.75 m wide; the
// length runs along local z with the bonnet towards +z.

const LENGTH = 4.2;
const WIDTH = 1.72;
const WHEEL_R = 0.31;
const WHEEL_W = 0.2;
const AXLE = 1.33;

const shared = {
  glass: new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.08, metalness: 0.6 }),
  tyre: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.25, metalness: 0.9 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.5 }),
  head: new THREE.MeshStandardMaterial({ color: 0xf6f3e8, emissive: 0xfff4d6, emissiveIntensity: 0.4, roughness: 0.1 }),
  tail: new THREE.MeshStandardMaterial({ color: 0x8a1010, emissive: 0x6a0000, emissiveIntensity: 0.5, roughness: 0.2 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.6 }),
};

const v = (x, y) => new THREE.Vector2(x, y);

/** Side profile (x = along the car, y = up) extruded across the width. */
function extrudeProfile(points, width, material, bevel = 0.05) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function bodyProfile() {
  const h = LENGTH / 2;
  return [
    v(-h, 0.32), v(h, 0.32), v(h + 0.02, 0.62), v(h - 0.08, 0.78), v(h - 0.75, 0.9),
    v(0.75, 0.98), v(0.15, 1.38), v(-0.95, 1.4), v(-1.5, 1.03), v(-h + 0.1, 0.98), v(-h - 0.02, 0.72),
  ];
}

function glassProfile() {
  return [v(0.7, 1.0), v(0.15, 1.35), v(-0.93, 1.37), v(-1.42, 1.04)];
}

function wheel(x, z) {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W, 24), shared.tyre);
  tyre.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.62, WHEEL_R * 0.62, WHEEL_W + 0.01, 10), shared.rim);
  rim.rotation.x = Math.PI / 2;
  g.add(tyre, rim);
  g.position.set(x, WHEEL_R, z);
  return g;
}

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

/**
 * @param {number} color body paint
 * @returns {THREE.Group} car standing on y = 0, bonnet towards +z
 */
export function makeCar(color) {
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 });
  const car = new THREE.Group();
  // Built along x (bonnet +x), then turned so the length runs along z.
  const side = new THREE.Group();
  side.add(extrudeProfile(bodyProfile(), WIDTH, paint));
  side.add(extrudeProfile(glassProfile(), WIDTH + 0.01, shared.glass, 0.02));
  // B-pillar and roof rails in body colour over the glass.
  side.add(box(0.08, 0.36, WIDTH + 0.02, paint, -0.38, 1.18, 0));
  for (const x of [AXLE, -AXLE]) for (const z of [WIDTH / 2 - 0.08, -(WIDTH / 2 - 0.08)]) side.add(wheel(x, z));
  // Bumpers, lamps, grille and plates.
  const h = LENGTH / 2;
  side.add(box(0.12, 0.16, WIDTH - 0.06, shared.trim, h + 0.02, 0.4, 0), box(0.12, 0.16, WIDTH - 0.06, shared.trim, -h - 0.02, 0.42, 0));
  side.add(box(0.04, 0.14, 0.6, shared.trim, h + 0.02, 0.62, 0));
  for (const z of [0.6, -0.6]) {
    side.add(box(0.05, 0.1, 0.34, shared.head, h - 0.03, 0.7, z));
    side.add(box(0.05, 0.1, 0.3, shared.tail, -h + 0.02, 0.86, z));
  }
  side.add(box(0.02, 0.1, 0.42, shared.plate, h + 0.09, 0.4, 0), box(0.02, 0.1, 0.42, shared.plate, -h - 0.09, 0.44, 0));
  for (const z of [WIDTH / 2 + 0.06, -(WIDTH / 2 + 0.06)]) side.add(box(0.12, 0.07, 0.1, paint, 0.62, 1.02, z));
  side.rotation.y = -Math.PI / 2;
  car.add(side);
  return car;
}
