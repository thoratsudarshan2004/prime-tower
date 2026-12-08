import * as THREE from 'three';
import { registerWood, loadPreviewPhoto } from './realTextures.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  fabricTexture, woodTexture, rugTexture, marbleTexture, tvScreenTexture,
} from './materials.js';

// Detailed props (sofa, TV wall, split AC, ceiling fan, curtains, beds).
// Each maker returns a THREE.Group built in local space; the caller places it.

const SHADOWS = { castShadow: true, receiveShadow: true };

function part(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  Object.assign(mesh, SHADOWS);
  return mesh;
}

function rounded(w, h, d, r = 0.04) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
}

const materials = {
  fabric: (tone) => new THREE.MeshPhysicalMaterial({ map: fabricTexture(tone), roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.8 }),
  wood: (tone, repeat) => registerWood(new THREE.MeshStandardMaterial({ map: woodTexture(tone, repeat), roughness: 0.45 }), tone),
  brass: () => new THREE.MeshStandardMaterial({ color: 0xc8a165, metalness: 0.9, roughness: 0.3 }),
  white: () => new THREE.MeshPhysicalMaterial({ color: 0xfbfbf9, roughness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
};

/**
 * 3-seater sofa, 2.4 m wide, seat facing local +z.
 * @param {string} tone fabric colour
 * @param {{ pillows?: string[], velvet?: boolean }} [opts]
 */
export function makeSofa(tone = '#b9a88f', { pillows = ['#c9962e', '#3f6f73'], velvet = false } = {}) {
  const g = new THREE.Group();
  const fabric = velvet
    ? new THREE.MeshPhysicalMaterial({ color: tone, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0x9fb8e0), sheenRoughness: 0.35 })
    : materials.fabric(tone);
  const legMat = velvet ? materials.brass() : materials.wood('#4a2f1c');
  const legGeo = new THREE.CylinderGeometry(0.025, 0.018, 0.1, 12);
  for (const [x, z] of [[-1.1, -0.38], [1.1, -0.38], [-1.1, 0.38], [1.1, 0.38]]) g.add(part(legGeo, legMat, x, 0.05, z));
  g.add(part(rounded(2.4, 0.24, 0.92, 0.05), fabric, 0, 0.22, 0));
  for (const x of [-1.1, 1.1]) g.add(part(rounded(0.2, 0.62, 0.92, 0.08), fabric, x, 0.41, 0));
  g.add(part(rounded(2.0, 0.55, 0.2, 0.06), fabric, 0, 0.56, -0.36));
  for (const x of [-0.67, 0, 0.67]) {
    g.add(part(rounded(0.66, 0.16, 0.66, 0.07), fabric, x, 0.42, 0.1));
    const back = part(rounded(0.64, 0.46, 0.18, 0.08), fabric, x, 0.7, -0.2);
    back.rotation.x = -0.18;
    g.add(back);
  }
  [-0.85, 0.85].forEach((x, i) => {
    const pillow = part(rounded(0.42, 0.42, 0.12, 0.06), materials.fabric(pillows[i % pillows.length]), x, 0.68, -0.06);
    pillow.rotation.set(-0.25, 0, x > 0 ? -0.15 : 0.15);
    g.add(pillow);
  });
  return g;
}

/**
 * Coffee table, 1.0 x 0.6 m (or 0.8 m round).
 * @param {{ top?: 'marble'|'wood', base?: string, round?: boolean }} [opts]
 */
export function makeCoffeeTable({ top = 'marble', base = '#5b3a22', round = false } = {}) {
  const g = new THREE.Group();
  const topMat = top === 'wood'
    ? materials.wood(base)
    : new THREE.MeshPhysicalMaterial({ map: marbleTexture(), roughness: 0.15, clearcoat: 1 });
  if (round) {
    g.add(part(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 40), topMat, 0, 0.4, 0));
    g.add(part(new THREE.CylinderGeometry(0.12, 0.22, 0.38, 24), materials.wood(base), 0, 0.19, 0));
  } else {
    g.add(part(rounded(1.0, 0.04, 0.6, 0.02), topMat, 0, 0.4, 0));
    g.add(part(rounded(0.8, 0.36, 0.4, 0.02), materials.wood(base), 0, 0.2, 0));
  }
  const vase = part(new THREE.CylinderGeometry(0.05, 0.07, 0.18, 20), materials.white(), 0.28, 0.51, 0.1);
  g.add(vase);
  const books = part(rounded(0.26, 0.05, 0.2, 0.01), new THREE.MeshStandardMaterial({ color: 0x2f4858, roughness: 0.7 }), -0.25, 0.445, -0.05);
  g.add(books);
  return g;
}

export function makeRug(w, d, tint = 0xffffff) {
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: rugTexture(), color: tint, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.006;
  rug.receiveShadow = true;
  return rug;
}

// Real photo on the TV screens: Poly Haven's Mondello beach HDRI preview.
const TV_PHOTO = 'spiaggia_di_mondello';

/**
 * TV feature wall: fluted wood panel, floating console with LED glow,
 * 55" TV with a lit screen and a soundbar. Faces local +z, width 2.2 m.
 */
export function makeTvWall({ slat = '#7b4f2c', console: consoleTone = '#5b3a22', slats = true, width = 2.2 } = {}) {
  const g = new THREE.Group();
  if (slats) {
    const slatMat = materials.wood(slat);
    const slatGeo = new THREE.BoxGeometry(0.06, 2.6, 0.03);
    for (let x = -width / 2 + 0.02; x <= width / 2 - 0.02; x += 0.08) g.add(part(slatGeo, slatMat, x, 1.3, 0.015));
  }

  g.add(part(rounded(width - 0.2, 0.34, 0.4, 0.015), materials.wood(consoleTone, [1, 0.4]), 0, 0.47, 0.23));
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.01, 0.3), new THREE.MeshBasicMaterial({ color: 0xffc98a }));
  glow.position.set(0, 0.295, 0.23);
  g.add(glow);
  const glowLight = new THREE.PointLight(0xffb870, 0.6, 1.6, 2);
  glowLight.position.set(0, 0.2, 0.3);
  g.add(glowLight);

  const black = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.2, metalness: 0.4, clearcoat: 1 });
  g.add(part(rounded(1.25, 0.73, 0.04, 0.008), black, 0, 1.45, 0.09));
  // Glossy glass screen showing a real photo (Poly Haven HDRI preview) once
  // it loads; the painted sunset shows until then.
  const screenMat = new THREE.MeshPhysicalMaterial({
    map: tvScreenTexture(), emissive: 0xffffff, emissiveMap: tvScreenTexture(), emissiveIntensity: 0.75,
    roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03,
  });
  loadPreviewPhoto(TV_PHOTO).then((photo) => {
    Object.assign(screenMat, { map: photo, emissiveMap: photo });
    screenMat.needsUpdate = true;
  }).catch(() => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.21, 0.68), screenMat);
  screen.position.set(0, 1.45, 0.111);
  g.add(screen);
  // Slim aluminium chin, power LED and the soundbar under it.
  g.add(part(new THREE.BoxGeometry(1.25, 0.012, 0.042), new THREE.MeshStandardMaterial({ color: 0x8d9095, metalness: 0.9, roughness: 0.3 }), 0, 1.08, 0.09));
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
  led.position.set(0.55, 1.083, 0.112);
  g.add(led);
  g.add(part(rounded(0.9, 0.07, 0.09, 0.03), black, 0, 0.68, 0.3));
  const plant = new THREE.Group();
  plant.position.set(0.8, 0.64, 0.25);
  plant.userData.realModel = { id: 'potted_plant_04', height: 0.32 };
  plant.add(part(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3c7a3a, roughness: 0.9 }), 0, 0.18, 0));
  plant.add(part(new THREE.CylinderGeometry(0.08, 0.06, 0.16, 20), materials.white(), 0, 0.08, 0));
  g.add(plant);
  return g;
}

/** Wall-mounted split AC indoor unit, 0.9 m wide, front at local +z. */
export function makeSplitAC() {
  const g = new THREE.Group();
  g.add(part(rounded(0.92, 0.3, 0.22, 0.05), materials.white(), 0, 0, 0));
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 });
  g.add(part(new THREE.BoxGeometry(0.82, 0.035, 0.02), dark, 0, -0.115, 0.1));
  const louver = part(new THREE.BoxGeometry(0.8, 0.012, 0.07), materials.white(), 0, -0.135, 0.11);
  louver.rotation.x = 0.5;
  g.add(louver);
  g.add(part(new THREE.BoxGeometry(0.86, 0.004, 0.005), new THREE.MeshStandardMaterial({ color: 0xd9dadc }), 0, 0.06, 0.112));
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.004), new THREE.MeshBasicMaterial({ color: 0x46b4ff }));
  led.position.set(0.32, -0.06, 0.112);
  g.add(led);
  g.add(part(new THREE.BoxGeometry(0.12, 0.012, 0.004), new THREE.MeshStandardMaterial({ color: 0x9aa0a6 }), -0.32, -0.06, 0.112));
  return g;
}

function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.14, -0.035);
  s.lineTo(0.66, -0.07);
  s.quadraticCurveTo(0.74, 0, 0.66, 0.07);
  s.lineTo(0.14, 0.035);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Ceiling fan with canopy, downrod, motor housing and 3 pitched blades. */
export function makeCeilingFan({ ceilingY = 3, hubY = 2.6, blade = 0x6b4a2e } = {}) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x3a3532, metalness: 0.7, roughness: 0.35 });
  const brass = materials.brass();
  const rodLen = ceilingY - hubY;
  g.add(part(new THREE.CylinderGeometry(0.05, 0.08, 0.08, 24), body, 0, rodLen - 0.04, 0));
  g.add(part(new THREE.CylinderGeometry(0.012, 0.012, rodLen, 10), body, 0, rodLen / 2, 0));
  const motor = new THREE.LatheGeometry([
    new THREE.Vector2(0.02, 0.07), new THREE.Vector2(0.11, 0.05), new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.11, -0.05), new THREE.Vector2(0.03, -0.07),
  ], 32);
  g.add(part(motor, body, 0, 0, 0));
  g.add(part(new THREE.TorusGeometry(0.14, 0.006, 8, 40).rotateX(Math.PI / 2), brass, 0, 0, 0));

  const blades = new THREE.Group();
  blades.name = 'fanBlades';
  const bladeMat = new THREE.MeshStandardMaterial({ color: blade, roughness: 0.5, metalness: 0.2 });
  const geo = bladeGeometry();
  for (let i = 0; i < 3; i += 1) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 3;
    const b = part(geo, bladeMat, 0, -0.01, 0);
    b.rotation.x = 0.12;
    arm.add(b, part(new THREE.BoxGeometry(0.12, 0.012, 0.04), brass, 0.15, -0.005, 0));
    blades.add(arm);
  }
  g.add(blades);
  g.position.y = hubY;
  return { group: g, blades };
}

/** One pleated curtain panel, hanging from local y=height down to 0, facing +z. */
export function makeCurtainPanel(width, height, tone = 0xe9e1d2) {
  const geo = new THREE.PlaneGeometry(width, height, 48, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, Math.sin((pos.getX(i) / width) * Math.PI * 9) * 0.035);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: tone, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
  const mesh = part(geo, mat, 0, height / 2, 0);
  return mesh;
}

/** Curtain pair + rod across an opening of `span` metres (local x), facing +z. */
export function makeCurtains(span, height = 2.3, tone) {
  const g = new THREE.Group();
  const panel = 0.55;
  for (const side of [-1, 1]) {
    const c = makeCurtainPanel(panel, height, tone);
    c.position.x = side * (span / 2 + panel / 2 - 0.05);
    g.add(c);
  }
  const rod = part(new THREE.CylinderGeometry(0.012, 0.012, span + panel * 2 + 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, metalness: 0.8, roughness: 0.3 }), 0, height + 0.02, 0);
  rod.rotation.z = Math.PI / 2;
  g.add(rod);
  return g;
}

/** Double bed with padded headboard, mattress, duvet and pillows; head at local -z. */
export function makeBed(width, { duvet = '#5f7d8c', frame = '#6b4528', headboard = '#cbbba2' } = {}) {
  const g = new THREE.Group();
  const len = 2.05;
  g.add(part(rounded(width + 0.1, 0.3, len, 0.03), materials.wood(frame), 0, 0.15, 0));
  g.add(part(rounded(width, 0.22, len - 0.1, 0.08), materials.fabric('#f3efe8'), 0, 0.41, 0.02));
  g.add(part(rounded(width + 0.06, 0.08, 1.3, 0.04), materials.fabric(duvet), 0, 0.54, 0.38));
  g.add(part(rounded(width + 0.2, 1.15, 0.12, 0.05), materials.fabric(headboard), 0, 0.58, -len / 2 - 0.02));
  const pillowW = width / 2 - 0.12;
  for (const side of [-1, 1]) {
    const p = part(rounded(pillowW, 0.14, 0.42, 0.07), materials.fabric('#ffffff'), side * (pillowW / 2 + 0.06), 0.6, -len / 2 + 0.3);
    p.rotation.x = -0.3;
    g.add(p);
  }
  return g;
}

/** Upholstered dining chair, back toward local -z. */
function makeDiningChair(tone, legTone) {
  const g = new THREE.Group();
  const seat = materials.fabric(tone);
  const leg = materials.wood(legTone);
  const legGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.45, 10);
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) g.add(part(legGeo, leg, x, 0.225, z));
  g.add(part(rounded(0.46, 0.08, 0.46, 0.035), seat, 0, 0.49, 0));
  const back = part(rounded(0.44, 0.55, 0.07, 0.035), seat, 0, 0.8, -0.2);
  back.rotation.x = -0.1;
  g.add(back);
  return g;
}

/**
 * Dining table with chairs. Rectangular tables run along local x.
 * @param {{ wood?: string, chair?: string, seats?: 4|6, round?: boolean, marble?: boolean, bench?: boolean }} [opts]
 */
export function makeDiningSet({ wood: tone = '#6e4528', chair = '#f4f1ec', seats = 4, round = false, marble = false, bench = false } = {}) {
  const g = new THREE.Group();
  const wood = materials.wood(tone, [1, 0.6]);
  const topMat = marble ? new THREE.MeshPhysicalMaterial({ map: marbleTexture(), roughness: 0.12, clearcoat: 1 }) : wood;
  const addChair = (x, z, rotY) => {
    const c = makeDiningChair(chair, tone);
    c.position.set(x, 0, z);
    c.rotation.y = rotY;
    g.add(c);
  };
  if (round) {
    g.add(part(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 48), topMat, 0, 0.75, 0));
    g.add(part(new THREE.CylinderGeometry(0.08, 0.3, 0.73, 24), materials.brass(), 0, 0.365, 0));
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      addChair(Math.sin(a) * 0.82, Math.cos(a) * 0.82, a + Math.PI);
    }
    return g;
  }
  const len = seats === 6 ? 1.9 : 1.6;
  g.add(part(rounded(len, 0.05, 0.95, 0.02), topMat, 0, 0.75, 0));
  for (const [x, z] of [[-len / 2 + 0.1, -0.38], [len / 2 - 0.1, -0.38], [-len / 2 + 0.1, 0.38], [len / 2 - 0.1, 0.38]]) {
    g.add(part(new THREE.BoxGeometry(0.06, 0.73, 0.06), wood, x, 0.365, z));
  }
  g.add(part(new THREE.BoxGeometry(len - 0.4, 0.005, 0.3), materials.fabric('#c9962e'), 0, 0.778, 0));
  const xs = seats === 6 && bench ? [-0.6, 0, 0.6] : [-0.45, 0.45];
  for (const x of xs) addChair(x, -0.72, 0);
  if (bench) g.add(part(rounded(len - 0.2, 0.06, 0.36, 0.02), wood, 0, 0.45, 0.72), part(new THREE.BoxGeometry(len - 0.3, 0.42, 0.04), wood, 0, 0.21, 0.72));
  else for (const x of xs) addChair(x, 0.72, Math.PI);
  if (seats === 6 && !bench) {
    addChair(-len / 2 - 0.32, 0, Math.PI / 2);
    addChair(len / 2 + 0.32, 0, -Math.PI / 2);
  }
  return g;
}
