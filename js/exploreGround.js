import * as THREE from 'three';
import { createCore } from './exploreCore.js';
import { FOOTPRINT } from './building.js';
import { STILT_COLUMNS, STILT_HEIGHT, AISLE, BAY, BAYS, PORTICO, TWO_WHEELER, VISITOR_BAYS, GATES } from './parkingPlan.js';
import { parkingColliders } from './stiltParking.js';
import { siteColliders, PLOT } from './site.js';
import { rectBox } from './exploreKit.js';

// Walkable ground floor: the IN / OUT gates, compound, garden and kids' play
// area, the stack parking (G-101), portico and the entrance lobby with the
// lifts (G-103). It lives in the building scene, shown only in player mode.

const BOUNDS = Object.freeze({ minX: -40, maxX: 40, minZ: -PLOT.d / 2 + 0.2, maxZ: 30 });
const UNDER_STILT_CAM = STILT_HEIGHT - 0.3;
const OPEN_SKY_CAM = 9;
// On the road outside the IN gate, facing the building.
const GATE_SPOT = Object.freeze({ x: -(GATES.inner + GATES.outer) / 2, z: 20, heading: Math.PI });

function boundsColliders() {
  const t = 1;
  return [
    { minX: BOUNDS.minX - t, maxX: BOUNDS.maxX + t, minZ: BOUNDS.minZ - t, maxZ: BOUNDS.minZ },
    { minX: BOUNDS.minX - t, maxX: BOUNDS.maxX + t, minZ: BOUNDS.maxZ, maxZ: BOUNDS.maxZ + t },
    { minX: BOUNDS.minX - t, maxX: BOUNDS.minX, minZ: BOUNDS.minZ, maxZ: BOUNDS.maxZ },
    { minX: BOUNDS.maxX, maxX: BOUNDS.maxX + t, minZ: BOUNDS.minZ, maxZ: BOUNDS.maxZ },
  ].map(Object.freeze);
}

function stiltColliders() {
  const s = STILT_COLUMNS.size;
  const columns = STILT_COLUMNS.xs.flatMap((x) => STILT_COLUMNS.zs.map((z) => rectBox(x, z, s, s)));
  return [...columns, ...parkingColliders()];
}

/** Cool-white LED light along both aisles and the rear lane. */
function stiltLights() {
  const g = new THREE.Group();
  const mid = (AISLE.inner + AISLE.outer) / 2;
  const spots = [...[-mid, mid].flatMap((x) => [-8, 0, 8].map((z) => [x, z])), [0, -11]];
  for (const [x, z] of spots) {
    const lamp = new THREE.PointLight(0xf4f6ff, 10, 11, 1.5);
    lamp.position.set(x, STILT_HEIGHT - 0.3, z);
    g.add(lamp);
  }
  return g;
}

/** "P7 · flat 401 / 402" when standing in front of a bay. */
function bayAt(x, z) {
  const near = BAYS.find((b) => Math.sign(x) === b.side && Math.abs(x) > AISLE.outer - 1 && Math.abs(z - b.z) < BAY.w / 2);
  return near ? `Stack parking ${near.label} · flat ${near.flats.join(' / ')}` : null;
}

const underFootprint = (x, z) => Math.abs(x) < FOOTPRINT.halfW + 0.3 && Math.abs(z) < FOOTPRINT.halfD + 0.3;

function zoneName(core, x, z) {
  if (core.liftAt(x, z) >= 0) return 'Lift';
  if (Math.abs(x) < 2 && Math.abs(z) < 6.2) return core.atStairs(x, z) ? 'Staircase' : 'Entrance lobby';
  if (Math.abs(x) < PORTICO.halfW && z > PORTICO.z0 && z < PORTICO.z1) return 'Portico · drop-off';
  const bay = bayAt(x, z);
  if (bay) return bay;
  if (x < -BAY.x0 + 0.5 && Math.abs(z - (VISITOR_BAYS[0].z + VISITOR_BAYS[1].z) / 2) < BAY.w) return 'Visitor parking';
  if (Math.abs(x) > TWO_WHEELER[1].x0 - 0.5 && z < -14.4) return 'Two-wheeler parking';
  if (underFootprint(x, z) && z < -9.5) return 'Rear lane · one way';
  if (underFootprint(x, z) && Math.abs(x) < AISLE.outer) return x < 0 ? 'Entry aisle · one way' : 'Exit aisle · one way';
  if (underFootprint(x, z)) return 'Stilt parking';
  if (z > PLOT.d / 2) return 'Main road';
  if (z < -PLOT.d / 2 + 5) return "Garden & kids' play area";
  if (z > PLOT.d / 2 - 4) return x < 0 ? 'IN gate' : 'OUT gate';
  return 'Compound';
}

/**
 * @param {{ scene: THREE.Scene, setExploreMode: (on: boolean) => void }} building
 */
export function createGroundWorld(building) {
  const core = createCore({ ground: true, height: STILT_HEIGHT });
  const group = new THREE.Group();
  group.name = 'explore-ground';
  group.add(core.group, stiltLights());
  group.visible = false;
  building.scene.add(group);
  core.setFloor(0, '');
  const fixed = Object.freeze([...boundsColliders(), ...stiltColliders(), ...siteColliders()]);

  return {
    floor: 0,
    scene: building.scene,
    core,
    spawn: GATE_SPOT,
    colliders: () => [...fixed, ...core.colliders()],
    occluders: () => core.occluders,
    maxCamY: (x, z) => (underFootprint(x, z) ? UNDER_STILT_CAM : OPEN_SKY_CAM),
    // Inside the 4 m wide entrance lobby the camera stays close.
    maxCamDist: (x, z) => (Math.abs(x) < 2 && Math.abs(z) < 6.2 ? 3 : Infinity),
    zone: (x, z) => `Ground floor · ${zoneName(core, x, z)}`,
    setActive(on) {
      group.visible = on;
      building.setExploreMode(on);
    },
    update(dt, player) { core.update(dt, player); },
    doorNear: () => null,
  };
}
