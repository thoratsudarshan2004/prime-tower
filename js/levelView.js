import * as THREE from 'three';
import { UNITS_PER_FLOOR } from './data.js';
import { WINGS } from './themes.js';

// Floor-plate view: one whole level of the blueprint (A-101) seen from
// above with the roof cut away. Flat A's model is mirrored to make B, C and
// D around the central core, every flat furnished and warmly lit.

const FLAT_W = 9;
const FLAT_D = 11.5;
const CORE_HALF = 2;
const HALF_W = CORE_HALF + FLAT_W;
const SLAB_COLOR = 0xd8d4cc;
// Unit 1..4 = A, B, C, D: x sign (west/east) and z sign (garden/road).
const SIDES = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

/** Places a flat-A model as unit 1..4 (mirroring for B, C, D). */
function placeUnit(model, unit) {
  const [sx, sz] = SIDES[unit - 1];
  model.scale.set(-sx, 1, -sz);
  model.position.set(sx * HALF_W, 0, sz * FLAT_D);
}

/** Centre of a unit's living area, for its pin. */
function unitCenter(unit) {
  const [sx, sz] = SIDES[unit - 1];
  return new THREE.Vector3(sx * (CORE_HALF + FLAT_W / 2), 3.4, sz * FLAT_D / 2);
}

function addCore(scene) {
  const lobby = new THREE.Mesh(new THREE.BoxGeometry(CORE_HALF * 2, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x2d3b55, roughness: 0.6 }));
  lobby.position.set(0, 0.05, 0);
  scene.add(lobby);
  const gold = new THREE.LineBasicMaterial({ color: 0xe6b35a });
  const outline = (w, d, x, z) => {
    const line = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 2.6, d)), gold);
    line.position.set(x, 1.3, z);
    scene.add(line);
  };
  outline(1.6, 1.6, -0.9, 4.5); // lift 1
  outline(1.6, 1.6, 0.9, 4.5); // lift 2
  const steps = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.8 });
  for (let i = 0; i < 9; i += 1) {
    for (const x of [-0.95, 0.95]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15 + i * 0.15, 0.28), steps);
      step.position.set(x, (0.15 + i * 0.15) / 2, x < 0 ? -5.6 + i * 0.28 : -1.6 - i * 0.28);
      scene.add(step);
    }
  }
}

function addGarden(scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ color: 0x2c4327, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.6;
  ground.receiveShadow = true;
  scene.add(ground);

  const width = HALF_W * 2 + 3;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.5, (FLAT_D + 1.5) * 2 + 1), new THREE.MeshStandardMaterial({ color: SLAB_COLOR, roughness: 0.8 }));
  slab.position.set(0, -0.26, 0);
  slab.receiveShadow = true;
  scene.add(slab);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(width + 10, 3), new THREE.MeshStandardMaterial({ color: 0xb9b2a5, roughness: 0.9 }));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, -0.58, 16);
  scene.add(path);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3e28 });
  const leafMats = [0x4f8a3c, 0x6aa34a, 0x3c7432].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xd86fa8, roughness: 0.8 });
  for (let i = 0; i < 26; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (width / 2 + 3 + (i % 3) * 3);
    const z = -14 + (i * 7) % 28;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 2), trunkMat);
    trunk.position.set(x, 0.4, z);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.4 + (i % 3) * 0.4, 14, 10), leafMats[i % 3]);
    crown.position.set(x, 2.4, z);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }
  for (let x = -width / 2; x < width / 2; x += 2.2) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), (x | 0) % 3 === 0 ? flowerMat : leafMats[1]);
    bush.position.set(x, -0.3, 14.3);
    bush.scale.y = 0.7;
    scene.add(bush);
  }
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xc9d4f0, 0x2a3346, 0.8));
  const key = new THREE.DirectionalLight(0xffc59a, 1.5);
  key.position.set(-30, 45, -25);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -35, right: 35, top: 25, bottom: -25, far: 150 });
  key.target.position.set(0, 0, 0);
  scene.add(key, key.target);
  for (let unit = 1; unit <= UNITS_PER_FLOOR; unit += 1) {
    const glow = new THREE.PointLight(0xffc98e, 22, 14, 1.4);
    glow.position.copy(unitCenter(unit)).setY(2.6);
    scene.add(glow);
  }
}

function makeSelector() {
  const pts = [[0, -1.5], [FLAT_W, -1.5], [FLAT_W, FLAT_D], [0, FLAT_D]]
    .map(([x, z]) => new THREE.Vector3(x, 3.05, z));
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xe6b35a }));
  line.visible = false;
  return line;
}

/**
 * @param {{ cutaway: (wing: string) => THREE.Object3D, environment: THREE.Texture }} interior
 */
export function createLevelView(interior) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141b2b);
  scene.fog = new THREE.Fog(0x141b2b, 70, 160);
  scene.environment = interior.environment;
  scene.environmentIntensity = 0.45;

  addGarden(scene);
  addLights(scene);
  addCore(scene);

  const anchors = [];
  for (let unit = 1; unit <= UNITS_PER_FLOOR; unit += 1) {
    const flat = interior.cutaway(WINGS[unit - 1]);
    placeUnit(flat, unit);
    scene.add(flat);
    anchors.push({ unit, position: unitCenter(unit) });
  }

  const selector = makeSelector();
  scene.add(selector);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
  const home = { position: new THREE.Vector3(0, 44, 36), target: new THREE.Vector3(0, 0, 1) };

  return {
    scene,
    camera,
    home,
    anchors: Object.freeze(anchors),
    /** Unit number under a ground point, or null in the core / outside. */
    unitAt(point) {
      const ax = Math.abs(point.x);
      const az = Math.abs(point.z);
      if (ax < CORE_HALF || ax > HALF_W + 1 || az > FLAT_D + 1.5) return null;
      return SIDES.findIndex(([sx, sz]) => Math.sign(point.x) === sx && Math.sign(point.z || 1) === sz) + 1 || null;
    },
    setSelectedUnit(unit) {
      selector.visible = Boolean(unit);
      if (unit) placeUnit(selector, unit);
    },
  };
}
