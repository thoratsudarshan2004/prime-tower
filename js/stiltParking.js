import * as THREE from 'three';
import { makeCar } from './car.js';
import {
  STILT_HEIGHT, STILT_COLUMNS, AISLE, BAY, BAYS, VISITOR_BAYS, DG_YARD, TWO_WHEELER,
  PORTICO, METER_ROOM, GATES, GUARD_ROOM, NAME_WALL,
} from './parkingPlan.js';
import {
  safetySleeve, makeStackLift, makeBike, makeBoomBarrier, bayBoard, floorText, floorArrow,
  tubeLight, cctv, evCharger, PARKING_MATS, parkingBox as box, canvasTexture,
} from './parkingProps.js';
import { fasciaSign, nameWallFace, gatePlate } from './signage.js';

// Stilt parking as on drawing G-101: grey epoxy floor with white bay lines,
// 18 two-level stack lifts (36 cars, one per flat), 4 EV bays, 2 visitor
// bays, 16 two-wheelers, one-way yellow arrows, LED tubes, CCTV, the
// portico with drop-off and bollards, IN / OUT gates with boom barriers,
// the guard room, DG + transformer yard and the gate name wall.

const PLOT_HALF_D = 17.5;
// Ground lobby between the meter room and the portico: marble, not epoxy.
const LOBBY_Z = Object.freeze([METER_ROOM.z1, PORTICO.z0]);
// EV charger post behind the lift's rear posts, on the bay's left edge.
const EV_CHARGER = Object.freeze({ dx: 2.33, dz: -1.0 });
const CAR_COLORS = Object.freeze([0xb8bcc2, 0x8a1f24, 0x1f2a44, 0xe9e9e6, 0x3c3c3c, 0x6d7f8c, 0xf0f0ec, 0x23364f]);
const BIKE_COLORS = Object.freeze([0x5b6470, 0xb08a4e, 0xe9e9e6, 0x1f3a66, 0x8a1f24, 0xc9ccd1, 0x2b2d31, 0xb08a4e]);

// Floor layers sit millimetres apart; a stepped polygon offset (more for
// each layer up) keeps them from flickering when seen from far away.
const layer = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
const FLOOR_MATS = Object.freeze({
  epoxy: new THREE.MeshStandardMaterial({ color: 0x6f747a, roughness: 0.35, metalness: 0.05, ...layer(1) }),
  line: new THREE.MeshBasicMaterial({ color: 0xeeeeea, ...layer(3) }),
  visitor: new THREE.MeshBasicMaterial({ color: 0x5cc8f2, ...layer(3) }),
  evFloor: new THREE.MeshStandardMaterial({ color: 0x2f7d58, roughness: 0.4, ...layer(2) }),
  yellow: new THREE.MeshBasicMaterial({ color: 0xf2b630, ...layer(3) }),
});

function flat(x0, x1, z0, z1, y, material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), material);
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  return m;
}

/** One car model per colour, cloned so all bays share geometry. */
function carFactory() {
  const cache = new Map();
  return (color) => {
    if (!cache.has(color)) cache.set(color, makeCar(color));
    return cache.get(color).clone();
  };
}

function addFloors(g) {
  for (const s of [-1, 1]) g.add(flat(Math.min(s * 2, s * 14.8), Math.max(s * 2, s * 14.8), -12.6, 17.3, 0.03, FLOOR_MATS.epoxy));
  g.add(flat(-2, 2, -12.6, LOBBY_Z[0], 0.03, FLOOR_MATS.epoxy));
  g.add(flat(-2, 2, LOBBY_Z[1], 17.3, 0.03, FLOOR_MATS.epoxy));
  for (const s of [-1, 1]) g.add(flat(Math.min(s * 8.4, s * 14.8), Math.max(s * 8.4, s * 14.8), -17.3, -12.6, 0.03, FLOOR_MATS.epoxy));
}

function bayLines(g, x, z, material) {
  for (const dz of [-BAY.w / 2, BAY.w / 2]) g.add(flat(x - 2.25, x + 2.25, z + dz - 0.04, z + dz + 0.04, 0.036, material));
  const back = x + Math.sign(x) * 2.25;
  g.add(flat(back - 0.04, back + 0.04, z - BAY.w / 2, z + BAY.w / 2, 0.036, material));
}

function addBays(g, car) {
  for (const bay of BAYS) {
    const face = -bay.side * Math.PI / 2; // nose / board towards the aisle
    bayLines(g, bay.x, bay.z, FLOOR_MATS.line);
    if (bay.ev) {
      g.add(flat(bay.x - 2.2, bay.x + 2.2, bay.z - 1.2, bay.z + 1.2, 0.033, FLOOR_MATS.evFloor));
      const charger = evCharger();
      charger.position.set(bay.x + bay.side * EV_CHARGER.dx, 0, bay.z + EV_CHARGER.dz);
      charger.rotation.y = face;
      g.add(charger);
    }
    const lift = makeStackLift();
    lift.position.set(bay.x, 0, bay.z);
    lift.rotation.y = bay.side > 0 ? Math.PI : 0;
    g.add(lift);
    for (const [deck, y] of [[0, 0.02], [1, 2.035]]) {
      const filled = deck === 0 ? bay.n % 7 !== 3 : bay.n % 3 !== 0;
      if (!filled) continue;
      const c = car(CAR_COLORS[(bay.n * 3 + deck * 5) % CAR_COLORS.length]);
      c.position.set(bay.x, y, bay.z);
      c.rotation.y = face;
      g.add(c);
    }
    const board = bayBoard(bay.label, bay.flats, bay.ev);
    board.position.set(bay.side * (BAY.x0 - 0.02), 3.75, bay.z);
    board.rotation.y = face;
    g.add(board);
  }
}

function addVisitorsAndDg(g, car) {
  for (const v of VISITOR_BAYS) {
    bayLines(g, v.x, v.z, FLOOR_MATS.visitor);
    const word = floorText(v.label, 2.2, 0.5, '#5cc8f2');
    word.position.set(v.x + 0.4, 0.04, v.z);
    word.rotation.z = -Math.PI / 2;
    g.add(word);
    if (!v.parked) continue;
    const c = car(0xe9e9e6);
    c.position.set(v.x, 0.02, v.z);
    c.rotation.y = Math.PI / 2;
    g.add(c);
  }
  const dg = box(DG_YARD.w, 2.4, DG_YARD.d, PARKING_MATS.steel, DG_YARD.x, 1.2, DG_YARD.z);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({
    map: canvasTexture(512, 116, (c, w, h) => {
      c.fillStyle = '#1f2329';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#f2c230';
      c.font = 'bold 54px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('DG + TRANSFORMER', w / 2, h / 2 + 3);
    }),
  }));
  label.position.set(DG_YARD.x - DG_YARD.w / 2 - 0.01, 1.8, DG_YARD.z);
  label.rotation.y = -Math.PI / 2;
  g.add(dg, label);
}

function addTwoWheelers(g) {
  for (const rack of TWO_WHEELER) {
    const x0 = rack.side * rack.x0;
    const x1 = rack.side * rack.x1;
    g.add(flat(Math.min(x0, x1), Math.max(x0, x1), rack.z - 1.2, rack.z - 1.12, 0.036, FLOOR_MATS.line));
    g.add(flat(Math.min(x0, x1), Math.max(x0, x1), rack.z + 1.12, rack.z + 1.2, 0.036, FLOOR_MATS.line));
    for (let i = 0; i < 8; i += 1) {
      const bike = makeBike(BIKE_COLORS[(i + (rack.side > 0 ? 3 : 0)) % BIKE_COLORS.length]);
      bike.position.set(rack.side * (rack.x0 + 0.35 + i * 0.68), 0, rack.z);
      bike.rotation.y = 0.12;
      g.add(bike);
    }
  }
}

function addTraffic(g) {
  const mid = (AISLE.inner + AISLE.outer) / 2;
  for (const z of [11, 3, -5]) g.add(floorArrow(-mid, z, Math.PI));
  for (const z of [-5, 3, 11]) g.add(floorArrow(mid, z, 0));
  g.add(floorArrow(-0.2, -11.2, Math.PI / 2), floorArrow(5, -11.2, Math.PI / 2), floorArrow(-5, -11.2, Math.PI / 2));
  const oneWay = floorText('ONE WAY', 2.4, 0.6, '#f2b630');
  oneWay.position.set(-mid, 0.04, 14.2);
  g.add(oneWay);
  for (const x of STILT_COLUMNS.xs) {
    for (const z of STILT_COLUMNS.zs) {
      const inLobby = Math.abs(x) <= 2 && z > LOBBY_Z[0] && z < LOBBY_Z[1];
      if (!inLobby) g.add(safetySleeve(STILT_COLUMNS.size, x, z));
    }
  }
}

function addServices(g) {
  const room = box(4, STILT_HEIGHT, METER_ROOM.z1 - METER_ROOM.z0, new THREE.MeshStandardMaterial({ color: 0xd7d1c5, roughness: 0.85 }), 0, STILT_HEIGHT / 2, (METER_ROOM.z0 + METER_ROOM.z1) / 2);
  g.add(room, box(0.9, 2.1, 0.05, PARKING_MATS.steel, 0, 1.05, METER_ROOM.z0 - 0.02));
  const sign = floorText('METER + PUMP ROOM', 2.2, 0.32, '#1f2329');
  sign.rotation.set(0, Math.PI, 0);
  sign.position.set(0, 2.5, METER_ROOM.z0 - 0.03);
  g.add(sign);
  const y = STILT_HEIGHT - 0.05;
  const mid = (AISLE.inner + AISLE.outer) / 2;
  for (const x of [-mid, mid]) for (let z = -10; z <= 10; z += 4) g.add(tubeLight(x, y, z));
  for (const [x, z, h] of [[-10.7, 11.2, -2.4], [10.7, 11.2, 2.4], [-10.7, -11.2, -0.7], [10.7, -11.2, 0.7]]) g.add(cctv(x, y, z, h));
}

/** Portico canopy, paver floor, dashed drop-off box, bollards and fascia. */
function addPortico(g, nightLights) {
  const { halfW, z0, z1, h } = PORTICO;
  const pavers = new THREE.MeshStandardMaterial({
    roughness: 0.8,
    ...layer(2),
    map: canvasTexture(256, 256, (c, w) => {
      c.fillStyle = '#b9ae9c';
      c.fillRect(0, 0, w, w);
      c.strokeStyle = '#8f8573';
      c.lineWidth = 3;
      for (let i = 0; i <= w; i += 32) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i, w); c.stroke();
        c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke();
      }
    }),
  });
  pavers.map.wrapS = THREE.RepeatWrapping;
  pavers.map.wrapT = THREE.RepeatWrapping;
  pavers.map.repeat.set(2, 3);
  g.add(flat(-halfW, halfW, z0, z1, 0.035, pavers));
  for (let z = z0 + 0.2; z < z1; z += 0.8) for (const s of [-1, 1]) g.add(flat(s * halfW - 0.05, s * halfW + 0.05, z, z + 0.45, 0.04, FLOOR_MATS.yellow));
  const charcoal = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 });
  g.add(box(halfW * 2 + 0.3, 0.25, z1 - z0 + 0.1, charcoal, 0, h + 0.125, (z0 + z1) / 2 + 0.05));
  g.add(box(halfW * 2 + 0.3, 0.7, 0.2, charcoal, 0, h - 0.1, z1 + 0.1));
  for (const s of [-1, 1]) g.add(box(0.16, h, 0.16, PARKING_MATS.chrome, s * (halfW - 0.1), h / 2, z1 - 0.1));
  const sign = fasciaSign();
  sign.position.set(0, h - 0.1, z1 + 0.205);
  g.add(sign, box(4.6, 0.03, 0.03, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, h - 0.47, z1 + 0.19));
  for (const z of [7.6, 10.4]) {
    const lamp = new THREE.PointLight(0xffd6a0, 30, 9, 1.6);
    lamp.position.set(0, h - 0.3, z);
    g.add(lamp);
    nightLights.push(lamp);
  }
  for (let x = -1.8; x <= 1.81; x += 0.9) g.add(box(0.16, 0.9, 0.16, PARKING_MATS.steel, x, 0.45, z1 - 0.2));
}

/** IN / OUT plates, boom barriers, guard room and the name wall. */
function addGate(g, nightLights) {
  for (const [s, text] of [[-1, 'IN'], [1, 'OUT']]) {
    const plate = gatePlate(text);
    plate.position.set(s * GATES.outer, 1.75, PLOT_HALF_D + 0.26);
    g.add(plate);
    const barrier = makeBoomBarrier(GATES.outer - GATES.inner - 0.6, -s);
    barrier.position.set(s * (GATES.outer - 0.35), 0, GATES.barrierZ);
    g.add(barrier);
  }
  const guard = box(GUARD_ROOM.w, 2.6, GUARD_ROOM.d, new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.8 }), GUARD_ROOM.x, 1.3, GUARD_ROOM.z);
  const window = box(1.2, 0.8, 0.04, new THREE.MeshStandardMaterial({ color: 0x2f3b47, roughness: 0.1 }), GUARD_ROOM.x, 1.5, GUARD_ROOM.z - GUARD_ROOM.d / 2 - 0.01);
  g.add(guard, window);
  const stone = new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.85 });
  g.add(box(NAME_WALL.w + 0.2, NAME_WALL.h + 0.3, 0.4, stone, NAME_WALL.x, (NAME_WALL.h + 0.3) / 2, PLOT_HALF_D + 0.2));
  const face = nameWallFace();
  face.position.set(NAME_WALL.x, NAME_WALL.h / 2 + 0.2, PLOT_HALF_D + 0.41);
  g.add(face);
  const up = new THREE.PointLight(0xffc98a, 30, 3.5, 1.8);
  up.position.set(NAME_WALL.x, 0.15, PLOT_HALF_D + 0.9);
  g.add(up);
  nightLights.push(up);
}

/**
 * Builds the whole stilt floor into `root`.
 * @returns {THREE.Light[]} lights that only burn at night
 */
export function addStiltParking(root) {
  const g = new THREE.Group();
  g.name = 'stilt-parking';
  const nightLights = [];
  const car = carFactory();
  addFloors(g);
  addBays(g, car);
  addVisitorsAndDg(g, car);
  addTwoWheelers(g);
  addTraffic(g);
  addServices(g);
  addPortico(g, nightLights);
  addGate(g, nightLights);
  root.add(g);
  return nightLights;
}

const rect = (x, z, w, d) => Object.freeze({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

/** Plan boxes the walking player bumps into on the stilt floor. */
export function parkingColliders() {
  const bays = BAYS.map((b) => rect(b.x, b.z, 4.5, BAY.w - 0.1));
  const visitors = VISITOR_BAYS.filter((v) => v.parked).map((v) => rect(v.x, v.z, 4.5, BAY.w - 0.1));
  const racks = TWO_WHEELER.map((r) => rect(r.side * (r.x0 + r.x1) / 2, r.z, r.x1 - r.x0, 1.6));
  const bollards = [-1.8, -0.9, 0, 0.9, 1.8].map((x) => rect(x, PORTICO.z1 - 0.2, 0.2, 0.2));
  const chargers = BAYS.filter((b) => b.ev).map((b) => rect(b.x + b.side * (EV_CHARGER.dx + 0.05), b.z + EV_CHARGER.dz, 0.3, 0.36));
  return Object.freeze([
    ...bays, ...visitors, ...racks, ...bollards, ...chargers,
    rect(DG_YARD.x, DG_YARD.z, DG_YARD.w, DG_YARD.d),
    rect(0, (METER_ROOM.z0 + METER_ROOM.z1) / 2, 4, METER_ROOM.z1 - METER_ROOM.z0),
    rect(GUARD_ROOM.x, GUARD_ROOM.z, GUARD_ROOM.w, GUARD_ROOM.d),
    ...[-1, 1].map((s) => rect(s * (PORTICO.halfW - 0.1), PORTICO.z1 - 0.1, 0.2, 0.2)),
    ...[-1, 1].map((s) => rect(s * (GATES.outer - 0.35), GATES.barrierZ, 0.35, 0.35)),
  ]);
}
