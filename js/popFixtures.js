import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { makeJaali, makeChandelier, decorMats } from './decor.js';
import { COVE_WARM, glow, woodStrip } from './popParts.js';

// Decorative pieces that sit inside the POP recesses: pendants, back-lit
// jaali, the mandir dome and wooden slat infills.

const wire = (x, z, fromY, toY) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, toY - fromY, 6), decorMats.black);
  mesh.position.set(x, (fromY + toY) / 2, z);
  return mesh;
};

/** Woven rattan bell pendant with a warm bulb (flat A dining). */
export function makeRattanPendant(x, z, bottomY = 2.2) {
  const g = new THREE.Group();
  const profile = [
    [0.02, 0.42], [0.08, 0.4], [0.2, 0.3], [0.28, 0.15], [0.3, 0.02], [0.29, 0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const rattan = new THREE.MeshStandardMaterial({
    color: 0xb58a57, roughness: 0.9, side: THREE.DoubleSide,
    emissive: 0x6b4520, emissiveIntensity: 0.35,
  });
  const shade = new THREE.Mesh(new THREE.LatheGeometry(profile, 32), rattan);
  shade.position.set(x, bottomY, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), glow(0xfff0c8));
  bulb.position.set(x, bottomY + 0.1, z);
  const light = new THREE.PointLight(0xffd08a, 3, 5, 1.6);
  light.position.set(x, bottomY + 0.05, z);
  g.add(shade, bulb, light, wire(x, z, bottomY + 0.42, CEILING_H));
  return g;
}

/** Long slim linear pendant over a table, along x (flat C dining). */
export function makeLinearPendant(x, z, length = 1.4, bottomY = 2.15) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, 0.06), decorMats.black);
  body.position.set(x, bottomY + 0.02, z);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(length - 0.04, 0.006, 0.04), glow(0xfff1d8));
  lens.position.set(x, bottomY - 0.002, z);
  const light = new THREE.PointLight(0xffe2b8, 3, 5, 1.6);
  light.position.set(x, bottomY - 0.15, z);
  g.add(body, lens, light);
  for (const dx of [-length / 2 + 0.1, length / 2 - 0.1]) g.add(wire(x + dx, z, bottomY + 0.04, CEILING_H));
  return g;
}

/** Crystal ring chandelier (flat B living), hung from the tray centre. */
export function makeCrystalChandelier(x, z) {
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8ff, roughness: 0.05, metalness: 0.1, transmission: 0.6, thickness: 0.05,
    emissive: 0xfff2d6, emissiveIntensity: 0.25,
  });
  const c = makeChandelier({ material: crystal });
  c.position.set(x, 0, z);
  return c;
}

/** Brass ring chandelier (flat D dining). */
export function makeBrassChandelier(x, z) {
  const c = makeChandelier();
  c.position.set(x, 0, z);
  return c;
}

/**
 * CNC jaali laid flat in a recess with a warm LED panel behind it.
 * @param {string} tone wood tone of the jaali
 */
export function makeBackLitJaali(x, z, size, tone) {
  const g = new THREE.Group();
  const jaali = makeJaali(size, size, { tone });
  jaali.position.y = -size / 2;
  const flat = new THREE.Group();
  flat.add(jaali);
  flat.rotation.x = Math.PI / 2; // lattice front faces down
  flat.position.set(x, CEILING_H - 0.05, z);
  const backlight = new THREE.Mesh(new THREE.PlaneGeometry(size, size), glow(COVE_WARM, 0.85));
  backlight.rotation.x = Math.PI / 2;
  backlight.position.set(x, CEILING_H - 0.006, z);
  g.add(backlight, flat);
  return g;
}

/** Small white dome over the mandir, seen through a round cut-out. */
export function makeDome(x, z, radius) {
  const geo = new THREE.SphereGeometry(radius, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.9, side: THREE.BackSide }));
  dome.position.set(x, CEILING_H - 0.15, z);
  const light = new THREE.PointLight(0xffd08a, 1.2, 2.5, 2);
  light.position.set(x, CEILING_H - 0.1, z);
  const g = new THREE.Group();
  g.add(dome, light);
  return g;
}

/** Rafter-style wooden strips across a recess, running along z. */
export function makeRafters([x0, x1, z0, z1], tone, spacing = 0.45) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  for (let x = x0 + spacing / 2; x < x1; x += spacing) {
    g.add(woodStrip(wood, x, (z0 + z1) / 2, 0.08, z1 - z0, CEILING_H - 0.005, 0.06));
  }
  return g;
}

/** Diagonal (45°) wooden slats clipped to a rectangle (flat D bedroom 2). */
export function makeDiagonalSlats([x0, x1, z0, z1], tone, spacing = 0.28) {
  const g = new THREE.Group();
  const wood = decorMats.wood(tone);
  // Lines x - z = c, clipped to the rectangle.
  for (let c = x0 - z1 + spacing / 2; c < x1 - z0; c += spacing) {
    const ax = Math.max(x0, z0 + c);
    const bx = Math.min(x1, z1 + c);
    if (bx - ax < 0.15) continue;
    const len = (bx - ax) * Math.SQRT2;
    const mx = (ax + bx) / 2;
    g.add(woodStrip(wood, mx, mx - c, len, 0.06, CEILING_H - 0.005, 0.04, -Math.PI / 4));
  }
  return g;
}
