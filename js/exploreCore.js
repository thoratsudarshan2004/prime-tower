import * as THREE from 'three';
import { createKit, std, textPanel, rectBox } from './exploreKit.js';
import { decorMats } from './decor.js';
import { LOBBY_MATS, LOBBY_NAME, liftDoorFinish, coveLight, floorSign, groundLobbyFurniture, slidingDoor } from './lobbyFinish.js';

// Walkable core between the four flats (drawing A-101): lift lobby with the
// four main doors, two lifts with sliding doors, and the stair. On the
// ground floor it is the double-height glass entrance lobby under the 4.2 m
// stilt. Finishes and furniture follow drawing G-103 (lobbyFinish.js).
//
// Plan (world metres, core x -2..2, z -6..6):
//   z  -6 .. -3.4  stair (left flight up, right flight down)
//   z -3.2 .. -1.5 lift 1 (x -1.95..-0.5) | passage | lift 2 (x 0.5..1.95)
//   z -1.5 ..  6   lobby; flat doors at x = ±2, |z| 0.45..1.35

const HALF = 2;
const LIFT_Z0 = -3.2;
const LIFT_Z1 = -1.5;
const LIFT_IN = 0.5;
const LIFT_OUT = 1.95;
const DOOR_W = 0.8;
const DOOR_C = 1.2;
const STAIR_Z = -3.4;
const WALL_T = 0.08;
const OPEN_DIST = 2;
const DOOR_SPEED = 1.6;

const MATS = Object.freeze({
  floor: LOBBY_MATS.marble,
  inlay: std(0x3a3e44, { roughness: 0.3 }),
  ceiling: std(0xf6f4ef, { roughness: 0.9 }),
  wall: std(0xeee8dc, { roughness: 0.85 }),
  stone: std(0x8c8478, { roughness: 0.6 }),
  steel: std(0xb9bcc0, { roughness: 0.3, metalness: 0.8 }),
  car: std(0x9a9da2, { roughness: 0.25, metalness: 0.85 }),
  carFloor: std(0x2b2d31, { roughness: 0.5 }),
  stair: std(0xcfc8bb, { roughness: 0.55 }),
  rail: std(0x30343a, { roughness: 0.4, metalness: 0.6 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fc4d6, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.3 }),
  light: new THREE.MeshBasicMaterial({ color: 0xfff1d8 }),
});

function addLiftShafts(kit, group, height) {
  const { slab } = kit;
  for (const s of [-1, 1]) {
    const inner = s * LIFT_IN;
    const outer = s * LIFT_OUT;
    const [xa, xb] = [Math.min(inner, outer), Math.max(inner, outer)];
    // Car walls (steel inside), back wall, outer wall and the floor.
    slab(inner - (s * WALL_T) / 2, inner + (s * WALL_T) / 2, 0, height, LIFT_Z0, LIFT_Z1, MATS.car);
    slab(xa, xb, 0, height, LIFT_Z0 - WALL_T, LIFT_Z0, MATS.car);
    slab(s > 0 ? LIFT_OUT : -HALF, s > 0 ? HALF : -LIFT_OUT, 0, height, LIFT_Z0, LIFT_Z1, MATS.car);
    kit.plane(xa, xb, LIFT_Z0, LIFT_Z1, 0.012, MATS.carFloor);
    kit.plane(xa, xb, LIFT_Z0, LIFT_Z1, 2.4, MATS.steel, true);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.0), MATS.light);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(s * DOOR_C, 2.39, (LIFT_Z0 + LIFT_Z1) / 2);
    group.add(panel);
    // Front wall with the door opening (stone frame on the lobby side).
    const open0 = s * (DOOR_C - DOOR_W / 2);
    const open1 = s * (DOOR_C + DOOR_W / 2);
    const frontPieces = [[inner, open0], [open1, s * HALF]];
    for (const [a, b] of frontPieces) slab(Math.min(a, b), Math.max(a, b), 0, height, LIFT_Z1 - WALL_T, LIFT_Z1, LOBBY_MATS.fluted);
    slab(Math.min(open0, open1), Math.max(open0, open1), 2.2, height, LIFT_Z1 - WALL_T, LIFT_Z1, LOBBY_MATS.fluted, { collide: false });
    liftDoorFinish(kit, s, DOOR_C, DOOR_W, LIFT_Z1);
  }
}

/** Two telescopic door leaves per lift; returns a door per lift. */
function addLiftDoors(group) {
  return [-1, 1].map((s) => {
    const leaves = [0, 1].map((i) => {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W / 2, 2.2, 0.03), MATS.steel);
      const closedX = s * (DOOR_C - DOOR_W / 4 + (i === 0 ? DOOR_W / 2 : 0));
      leaf.position.set(closedX, 1.1, LIFT_Z1 - WALL_T - 0.03 - i * 0.035);
      group.add(leaf);
      return { leaf, closedX, travel: s * (DOOR_W / 2) * (i + 1) };
    });
    const display = textPanel(0.44, 0.18, { font: 'bold 150px Arial, sans-serif', fg: '#ff9d3d', bg: '#0c0f14' });
    display.mesh.position.set(s * DOOR_C, 2.45, LIFT_Z1 + 0.005);
    group.add(display.mesh);
    const blocker = rectBox(s * DOOR_C, LIFT_Z1 - WALL_T / 2, DOOR_W, WALL_T);
    return { side: s, leaves, open: 0, display, blocker };
  });
}

function addStairs(kit, ground, height) {
  const { slab } = kit;
  const steps = 10;
  const rise = 1.65 / steps;
  const run = (2.5 - 0.6) / steps;
  // Left flight climbs toward -z; right flight goes down to the floor below.
  for (let i = 0; i < steps; i += 1) {
    const z0 = STAIR_Z - i * run;
    slab(-HALF, -0.06, 0, rise * (i + 1), z0 - run, z0, MATS.stair, { collide: false, occlude: false });
    if (!ground) slab(0.06, HALF, -rise * (i + 1), -rise * i, z0 - run, z0, MATS.stair, { collide: false, occlude: false });
  }
  slab(-HALF, HALF, ground ? 0 : 1.55, 1.65, -6, -5.3, MATS.stair, { collide: false, occlude: false });
  if (ground) slab(0.06, HALF, 0, 0.02, -6, STAIR_Z, MATS.stair, { collide: false, occlude: false });
  slab(-0.06, 0.06, 0, 1.0 + (ground ? 0 : 0.6), -5.3, STAIR_Z, MATS.wall, { collide: false, occlude: false });
  slab(-0.08, 0.08, 1.0, 1.05, -5.3, STAIR_Z, MATS.rail, { collide: false, occlude: false });
  // The whole stair well is blocked; the stair panel moves you between floors.
  kit.colliders.push(Object.freeze({ minX: -HALF, maxX: HALF, minZ: -6.2, maxZ: STAIR_Z - 0.05 }));
  slab(-HALF, HALF, 0, height, -6.2, -6, MATS.wall, { collide: false });
}

function addLobbyFinish(kit, group, height, ground) {
  kit.plane(-HALF, HALF, -6, 6, 0.008, MATS.floor);
  kit.plane(-0.35, 0.35, LIFT_Z1, ground ? 6 : 5.8, 0.01, MATS.inlay);
  kit.plane(-HALF, HALF, -6.2, 6.2, height, MATS.ceiling, true);
  const lights = new THREE.Group();
  for (const z of [-0.5, 1.6, 3.7]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), MATS.light);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, height - 0.01, z);
    const lamp = new THREE.PointLight(0xffe2b8, 6, 7, 1.6);
    lamp.position.set(0, height - 0.3, z);
    lights.add(disc, lamp);
  }
  coveLight(kit, height, -1.4, 5.9);
  const liftLamp = new THREE.PointLight(0xf4f6ff, 2.5, 4, 1.6);
  liftLamp.position.set(0, 2.2, (LIFT_Z0 + LIFT_Z1) / 2);
  lights.add(liftLamp);
  for (const s of [-1, 1]) {
    const carLamp = new THREE.PointLight(0xf4f6ff, 2, 3, 1.6);
    carLamp.position.set(s * DOOR_C, 2.2, (LIFT_Z0 + LIFT_Z1) / 2);
    lights.add(carLamp);
  }
  group.add(lights);
}

/** Upper floors: window to the light well at z = +6 and number plates. */
function addResidentialEnds(kit, group, height) {
  const { slab } = kit;
  slab(-HALF, HALF, 0, 0.9, 6, 6.15, MATS.wall);
  slab(-HALF, HALF, 2.3, height, 6, 6.15, MATS.wall, { collide: false });
  for (const x of [-HALF, HALF - 0.4]) slab(x, x + 0.4, 0.9, 2.3, 6, 6.15, MATS.wall, { collide: false });
  slab(-1.6, 1.6, 0.9, 2.3, 6.05, 6.08, MATS.glass, { collide: true, occlude: false });
  const plates = [];
  for (const [sx, sz, unit] of [[-1, -1, 1], [1, -1, 2], [-1, 1, 3], [1, 1, 4]]) {
    const plate = textPanel(0.36, 0.16, { bg: '#2a2318', fg: '#f2c877', font: 'bold 130px Georgia, serif' });
    plate.mesh.position.set(sx * (HALF - 0.09), 1.65, sz * 1.6);
    plate.mesh.rotation.y = -sx * Math.PI / 2;
    group.add(plate.mesh);
    plates.push({ unit, plate });
  }
  // Big floor number facing the lifts, above the light-well window.
  const sign = floorSign();
  sign.mesh.position.set(0, 2.64, 6 - 0.01);
  sign.mesh.rotation.y = Math.PI;
  group.add(sign.mesh);
  return { plates, sign };
}

/**
 * Ground floor: double-height glass lobby, auto door at z = +6, security
 * desk, visitor sofa, letter boxes and plants. Returns the sliding door.
 */
function addGroundEnds(kit, group, height) {
  const { slab } = kit;
  for (const s of [-1, 1]) slab(s * HALF - 0.03, s * HALF + 0.03, 0, height, LIFT_Z1, 6, MATS.glass, { occlude: false });
  for (const s of [-1, 1]) slab(s * HALF - 0.04, s * HALF + 0.04, 0, height, -6.2, LIFT_Z0, MATS.wall);
  for (const [a, b] of [[-HALF, -0.75], [0.75, HALF]]) slab(a, b, 0, height, 6, 6.06, MATS.glass, { occlude: false });
  slab(-0.75, 0.75, 2.3, height, 6, 6.06, MATS.stone, { collide: false });
  slab(0.95, 1.7, 0, 1.05, 2.6, 4.2, std(0x6b4428, { roughness: 0.5 }), { occlude: false, shadow: true });
  slab(0.93, 1.72, 1.05, 1.09, 2.58, 4.22, decorMats.brass, { collide: false, occlude: false });
  groundLobbyFurniture(kit, group);
  const sign = textPanel(1.4, 0.26, { bg: '#1d2430', fg: '#f2c877', font: 'bold 64px Georgia, serif' });
  sign.setText(LOBBY_NAME);
  sign.mesh.position.set(0, 2.65, 5.94);
  sign.mesh.rotation.y = Math.PI;
  group.add(sign.mesh);
  return slidingDoor(group);
}

/**
 * @param {{ ground: boolean, height: number }} opts
 */
export function createCore({ ground, height }) {
  const group = new THREE.Group();
  group.name = ground ? 'core-ground' : 'core-floor';
  const kit = createKit(group);
  addLobbyFinish(kit, group, height, ground);
  addLiftShafts(kit, group, height);
  const doors = addLiftDoors(group);
  addStairs(kit, ground, height);
  const ends = ground ? null : addResidentialEnds(kit, group, height);
  const entrance = ground ? addGroundEnds(kit, group, height) : null;
  const staticColliders = Object.freeze([...kit.colliders]);

  return {
    group,
    occluders: Object.freeze([...kit.occluders]),
    /** Static colliders plus any lift door that is not open yet. */
    colliders() {
      const shut = doors.filter((d) => d.open < 0.85).map((d) => d.blocker);
      if (entrance?.shut) shut.push(entrance.blocker);
      return shut.length ? [...staticColliders, ...shut] : staticColliders;
    },
    update(dt, player) {
      entrance?.update(dt, player);
      for (const d of doors) {
        const near = Math.hypot(player.x - d.side * DOOR_C, player.z - LIFT_Z1) < OPEN_DIST;
        d.open = THREE.MathUtils.clamp(d.open + (near ? 1 : -1) * DOOR_SPEED * dt, 0, 1);
        const k = d.open * d.open * (3 - 2 * d.open);
        for (const { leaf, closedX, travel } of d.leaves) leaf.position.x = closedX + travel * k;
      }
    },
    setFloor(floor) {
      for (const d of doors) d.display.setText(floor === 0 ? 'G' : floor);
      if (!ends) return;
      for (const { unit, plate } of ends.plates) plate.setText(`${floor}0${unit}`);
      ends.sign.setFloor(floor);
    },
    /** 0 = left lift, 1 = right lift, -1 = not inside a lift car. */
    liftAt(x, z) {
      if (z < LIFT_Z0 || z > LIFT_Z1 - 0.15) return -1;
      if (Math.abs(x) < LIFT_IN || Math.abs(x) > LIFT_OUT) return -1;
      return x < 0 ? 0 : 1;
    },
    atStairs: (x, z) => Math.abs(x) < 0.5 && z < -2.6,
    /** Where to stand inside lift i, facing out of the doors. */
    liftSpot: (i) => ({ x: (i === 0 ? -1 : 1) * DOOR_C, z: -2.55, heading: 0 }),
    stairSpot: () => ({ x: 0, z: -2.9, heading: 0 }),
  };
}
