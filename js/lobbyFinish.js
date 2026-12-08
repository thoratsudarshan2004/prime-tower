import * as THREE from 'three';
import { decorMats } from './decor.js';
import { PROJECT, FLATS } from './data.js';
import { attachRealModel } from './realModels.js';

// Lobby finishes from drawing G-103: marble-look 800 × 1600 tiles, stone
// frames round the lift doors with wood-finish fluted panels, brass call
// buttons, a big floor number facing the lifts, warm 3000K cove light, and
// on the ground floor the security desk side, visitor sofa, 36 letter boxes,
// bench, plants, granite door mat, video door phone and an auto glass door.

function texture(w, h, draw, repeat = null) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

/** Cream marble tiles, 0.8 × 1.6 m: the 4 × 12 m lobby is 5 × 7.5 tiles. */
function marble() {
  const map = texture(256, 512, (g, w, h) => {
    g.fillStyle = '#e7dfcf';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160, 145, 120, 0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      g.beginPath();
      g.moveTo((i * 61) % w, 0);
      g.bezierCurveTo(40 + i * 23, h * 0.3, (i * 97) % w, h * 0.6, (i * 37) % w, h);
      g.stroke();
    }
    g.strokeStyle = '#cfc5b3';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, [5, 7.5]);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.18, metalness: 0.05 });
}

function fluted() {
  const map = texture(128, 64, (g, w, h) => {
    for (let x = 0; x < w; x += 16) {
      const grad = g.createLinearGradient(x, 0, x + 16, 0);
      grad.addColorStop(0, '#7a4a26');
      grad.addColorStop(0.5, '#a8703f');
      grad.addColorStop(1, '#6a3f20');
      g.fillStyle = grad;
      g.fillRect(x, 0, 16, h);
    }
  }, [1, 1]);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
}

export const LOBBY_MATS = Object.freeze({
  marble: marble(),
  fluted: fluted(),
  stone: new THREE.MeshStandardMaterial({ color: 0xb8ad9b, roughness: 0.45 }),
  granite: new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.3 }),
  cove: new THREE.MeshBasicMaterial({ color: 0xffd9a8 }),
  sofa: new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.9 }),
  pot: new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xc0261f, roughness: 0.4 }),
  doorGlass: new THREE.MeshStandardMaterial({ color: 0xa9cfe0, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3 }),
});

/** Stone frame, brass call button and fluted wood round one lift door. */
export function liftDoorFinish(kit, s, doorC, doorW, wallZ) {
  const { slab } = kit;
  const a = s * (doorC - doorW / 2);
  const b = s * (doorC + doorW / 2);
  const [x0, x1] = [Math.min(a, b), Math.max(a, b)];
  const opts = { collide: false, occlude: false };
  slab(x0 - 0.12, x0, 0, 2.32, wallZ, wallZ + 0.03, LOBBY_MATS.stone, opts);
  slab(x1, x1 + 0.12, 0, 2.32, wallZ, wallZ + 0.03, LOBBY_MATS.stone, opts);
  slab(x0 - 0.12, x1 + 0.12, 2.2, 2.32, wallZ, wallZ + 0.03, LOBBY_MATS.stone, opts);
  const bx = s * (doorC + doorW / 2 + 0.22);
  slab(bx - 0.04, bx + 0.04, 1.02, 1.18, wallZ, wallZ + 0.02, decorMats.brass, opts);
}

/** Warm cove strips along both long sides of the ceiling. */
export function coveLight(kit, height, z0, z1) {
  for (const s of [-1, 1]) kit.slab(s * 1.9 - 0.03, s * 1.9 + 0.03, height - 0.06, height - 0.03, z0, z1, LOBBY_MATS.cove, { collide: false, occlude: false });
}

/** Big floor number (600 mm) with the floor's four flat numbers below it. */
export function floorSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 248;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.66), new THREE.MeshBasicMaterial({ map: tex }));
  function setFloor(n) {
    const floor = Number.isInteger(n) && n > 0 ? n : 0;
    g.fillStyle = '#6a3f20';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f6efe2';
    g.font = '800 170px "Montserrat", "Arial Black", Arial, sans-serif';
    g.fillText(String(floor), canvas.width / 2, 100);
    g.fillStyle = '#e8c987';
    g.font = '600 34px Georgia, serif';
    const flats = FLATS.filter((f) => f.floor === floor).map((f) => f.id).join('  ·  ');
    g.fillText(flats, canvas.width / 2, 216);
    tex.needsUpdate = true;
  }
  setFloor(0);
  return { mesh, setFloor };
}

/** Front of the 36 letter boxes: 6 × 6 doors numbered by flat. */
function letterBoxFace() {
  return texture(384, 384, (g, w) => {
    g.fillStyle = '#3b3f45';
    g.fillRect(0, 0, w, w);
    const cell = w / 6;
    g.font = 'bold 18px Arial, sans-serif';
    g.textAlign = 'center';
    FLATS.forEach((f, i) => {
      const x = (i % 6) * cell;
      const y = Math.floor(i / 6) * cell;
      g.fillStyle = '#8b9096';
      g.fillRect(x + 4, y + 4, cell - 8, cell - 8);
      g.fillStyle = '#c9a44c';
      g.fillRect(x + cell / 2 - 14, y + 16, 28, 4);
      g.fillStyle = '#1d1f22';
      g.fillText(f.id, x + cell / 2, y + cell - 14);
    });
  });
}

/** Tall lobby plant: real Poly Haven model, simple pot + leaves until then. */
function plant(group, x, z) {
  const holder = new THREE.Group();
  holder.position.set(x, 0, z);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.5, 18), LOBBY_MATS.pot);
  pot.position.y = 0.25;
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), decorMats.leaf);
  leaves.scale.set(1, 1.5, 1);
  leaves.position.y = 0.95;
  holder.add(pot, leaves);
  group.add(holder);
  attachRealModel(holder, 'potted_plant_02', { height: 1.3 });
}

/** Furniture and services of the ground-floor entrance lobby. */
export function groundLobbyFurniture(kit, group) {
  const { slab } = kit;
  const quiet = { collide: false, occlude: false };
  kit.plane(-2, 2, 5, 6, 0.014, LOBBY_MATS.granite);
  // Visitor sofa (left), bench by the lifts (right).
  slab(-1.95, -1.25, 0, 0.42, 2.2, 4.0, LOBBY_MATS.sofa, { occlude: false, shadow: true });
  slab(-1.95, -1.8, 0.42, 0.85, 2.2, 4.0, LOBBY_MATS.sofa, quiet);
  slab(1.28, 1.68, 0, 0.45, -1.2, 0.4, decorMats.black, { occlude: false });
  // 36 letter boxes on the left, facing the lobby.
  slab(-1.7, -1.44, 0, 1.85, -1.25, 0.55, decorMats.black, { occlude: false });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshStandardMaterial({ map: letterBoxFace(), roughness: 0.5, metalness: 0.4 }));
  face.position.set(-1.435, 0.95, -0.35);
  face.rotation.y = Math.PI / 2;
  group.add(face);
  for (const s of [-1, 1]) plant(group, s * 1.3, 5.35);
  kit.colliders.push(...[-1, 1].map((s) => Object.freeze({ minX: s * 1.3 - 0.25, maxX: s * 1.3 + 0.25, minZ: 5.1, maxZ: 5.6 })));
  // Video door phone outside the door, fire extinguisher cabinet inside.
  slab(1.0, 1.2, 1.3, 1.6, 6.06, 6.1, decorMats.black, quiet);
  slab(1.93, 1.99, 0.9, 1.6, 4.6, 5.0, LOBBY_MATS.red, quiet);
}

/** Auto sliding glass door at the entrance (x -0.75..0.75, z = 6). */
export function slidingDoor(group) {
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.3, 0.03), LOBBY_MATS.doorGlass);
    const closedX = s * 0.375;
    leaf.position.set(closedX, 1.15, 5.97);
    group.add(leaf);
    return { leaf, closedX, s };
  });
  const state = { open: 0 };
  const blocker = Object.freeze({ minX: -0.75, maxX: 0.75, minZ: 5.93, maxZ: 6.03 });
  return {
    blocker,
    get shut() { return state.open < 0.85; },
    update(dt, player) {
      const near = Math.hypot(player.x, player.z - 6) < 2.4;
      state.open = THREE.MathUtils.clamp(state.open + (near ? 1 : -1) * 1.8 * dt, 0, 1);
      const k = state.open * state.open * (3 - 2 * state.open);
      for (const { leaf, closedX, s } of leaves) leaf.position.x = closedX + s * 0.74 * k;
    },
  };
}

export const LOBBY_NAME = `${PROJECT.name} ${PROJECT.nameItalic}`.toUpperCase();
