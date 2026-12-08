import * as THREE from 'three';

// Props for the stilt parking (drawing G-101): 2-level hydraulic stack lift,
// two-wheeler, boom barrier, bay board, CCTV camera, LED tube, EV charger,
// yellow arrows and the yellow-black safety stripes on the columns.

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

const MATS = Object.freeze({
  steel: mat(0x6e747b, { metalness: 0.7, roughness: 0.4 }),
  deck: mat(0x4a4f56, { metalness: 0.6, roughness: 0.5 }),
  rubber: mat(0x1a1a1a, { roughness: 0.9 }),
  chrome: mat(0xc9ccd1, { metalness: 0.9, roughness: 0.25 }),
  black: mat(0x202226, { roughness: 0.5 }),
  white: mat(0xf2f2ee),
  tube: new THREE.MeshBasicMaterial({ color: 0xf6f8ff }),
  arrow: new THREE.MeshBasicMaterial({ color: 0xf2b630 }),
  ev: mat(0x1f8a55, { roughness: 0.4 }),
  screen: new THREE.MeshBasicMaterial({ color: 0x9fe8c4 }),
});

function box(w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function stripes(colors, w = 128, h = 128) {
  return canvasTexture(w, h, (g) => {
    const band = 32;
    for (let i = -h / band; i < w / band + h / band; i += 1) {
      g.fillStyle = colors[((i % colors.length) + colors.length) % colors.length];
      g.beginPath();
      g.moveTo(i * band, 0);
      g.lineTo(i * band + band, 0);
      g.lineTo(i * band + band - h, h);
      g.lineTo(i * band - h, h);
      g.fill();
    }
  });
}

const SAFETY = new THREE.MeshStandardMaterial({ map: stripes(['#f2c230', '#1b1b1b']), roughness: 0.6 });
const BARRIER_ARM = new THREE.MeshStandardMaterial({ map: stripes(['#d8342c', '#f4f4f0'], 256, 32), roughness: 0.5 });

/** Yellow-black sleeve round the foot of a column. */
export function safetySleeve(size, x, z) {
  return box(size + 0.02, 1.0, size + 0.02, SAFETY, x, 0.5, z);
}

/**
 * Two-post hydraulic stack lift: upper deck at 1.95 m, so one car parks
 * below and one above. Length along local x, 4.5 × 2.5 m.
 */
export function makeStackLift() {
  const g = new THREE.Group();
  for (const x of [-2.1, 2.1]) {
    for (const z of [-1.15, 1.15]) g.add(box(0.14, 3.7, 0.14, MATS.steel, x, 1.85, z));
  }
  g.add(box(4.3, 0.08, 2.3, MATS.deck, 0, 1.95, 0));
  for (const z of [-0.78, 0.78]) g.add(box(4.3, 0.05, 0.5, MATS.steel, 0, 2.01, z));
  for (const z of [-1.15, 1.15]) g.add(box(4.3, 0.12, 0.06, MATS.steel, 0, 2.05, z));
  // Hydraulic cylinders on the rear posts.
  for (const z of [-1.0, 1.0]) g.add(box(0.1, 1.9, 0.1, MATS.chrome, -2.0, 0.95, z));
  return g;
}

/** Scooter / motorbike, length along local z. */
export function makeBike(color) {
  const g = new THREE.Group();
  const paint = mat(color, { roughness: 0.35, metalness: 0.3 });
  const wheel = new THREE.TorusGeometry(0.27, 0.06, 8, 20);
  for (const z of [-0.62, 0.62]) {
    const w = new THREE.Mesh(wheel, MATS.rubber);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.33, z);
    w.castShadow = true;
    g.add(w);
  }
  g.add(box(0.28, 0.32, 1.0, paint, 0, 0.55, -0.05), box(0.3, 0.1, 0.6, MATS.black, 0, 0.76, -0.2));
  g.add(box(0.12, 0.6, 0.12, paint, 0, 0.75, 0.55), box(0.62, 0.04, 0.04, MATS.chrome, 0, 1.08, 0.55));
  return g;
}

/** Boom barrier, arm raised (open). The post stands at the origin. */
export function makeBoomBarrier(length, towardX) {
  const g = new THREE.Group();
  g.add(box(0.32, 1.0, 0.32, mat(0xe9e6df), 0, 0.5, 0));
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.95, 0);
  const arm = box(length, 0.08, 0.08, BARRIER_ARM, (towardX * length) / 2, 0, 0);
  pivot.add(arm);
  pivot.rotation.z = towardX * 1.35;
  g.add(pivot);
  return g;
}

/** Bay board: "P1" with the two flats parked there; green for EV bays. */
export function bayBoard(label, flats, ev) {
  const tex = canvasTexture(256, 120, (g, w, h) => {
    g.fillStyle = ev ? '#1f7a4c' : '#1f2329';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2f2ee';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 62px Arial, sans-serif';
    g.fillText(ev ? `${label} · EV` : label, w / 2, 44);
    g.font = 'bold 30px Arial, sans-serif';
    g.fillText(`FLAT ${flats.join(' / ')}`, w / 2, 94);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.42), new THREE.MeshBasicMaterial({ map: tex }));
}

/** Words painted flat on the floor, reading from +z. */
export function floorText(text, w, h, color = '#f2f2ee') {
  const tex = canvasTexture(512, Math.round(512 * (h / w)), (g, cw, ch) => {
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.round(ch * 0.7)}px Arial, sans-serif`;
    g.fillText(text, cw / 2, ch / 2 + 4);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

const ARROW_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -1.1);
  s.lineTo(0.18, -1.1);
  s.lineTo(0.18, 0.2);
  s.lineTo(0.5, 0.2);
  s.lineTo(0, 1.1);
  s.lineTo(-0.5, 0.2);
  s.lineTo(-0.18, 0.2);
  s.closePath();
  return new THREE.ShapeGeometry(s);
})();

/** Yellow floor arrow pointing along `heading` (0 = +z, π/2 = +x). */
export function floorArrow(x, z, heading) {
  const m = new THREE.Mesh(ARROW_SHAPE, MATS.arrow);
  m.rotation.set(-Math.PI / 2, 0, heading + Math.PI);
  m.position.set(x, 0.04, z);
  return m;
}

/** Ceiling LED tube along z. */
export function tubeLight(x, y, z) {
  return box(0.08, 0.05, 1.2, MATS.tube, x, y, z);
}

/** CCTV bullet camera aimed along `heading`. */
export function cctv(x, y, z, heading) {
  const g = new THREE.Group();
  g.add(box(0.06, 0.18, 0.06, MATS.white, 0, -0.09, 0));
  const cam = box(0.14, 0.12, 0.32, MATS.white, 0, -0.2, 0.08);
  cam.rotation.x = 0.35;
  g.add(cam);
  g.position.set(x, y, z);
  g.rotation.y = heading;
  return g;
}

/** Wall-box EV charger facing +z. */
export function evCharger() {
  const g = new THREE.Group();
  g.add(box(0.32, 0.46, 0.14, MATS.ev, 0, 1.3, 0));
  // Floor-mounted post and base plate: the charger stands on its own.
  g.add(box(0.1, 1.5, 0.08, MATS.steel, 0, 0.75, -0.11), box(0.3, 0.03, 0.25, MATS.steel, 0, 0.015, -0.08));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), MATS.screen);
  screen.position.set(0, 1.4, 0.071);
  g.add(screen);
  return g;
}

export { MATS as PARKING_MATS, box as parkingBox, canvasTexture };
