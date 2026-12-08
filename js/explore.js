import * as THREE from 'three';
import { createRealCharacter } from './realCharacter.js';
import { createPlayerController } from './playerController.js';
import { createGroundWorld } from './exploreGround.js';
import { createFloorWorld } from './exploreFloor.js';
import { FLOORS, ordinal } from './data.js';
import { createJoystick } from './joystick.js';

// Player mode: walk a game-style character through the whole apartment -
// in from the gate, across the stilt parking into the lobby, up by lift or
// stairs, along the lift lobby and into any of the four flats on any floor.

const $ = (id) => document.getElementById(id);
// A wider lens makes the 2BHK rooms read roomier behind the player.
const FOV = 72;
const HOLD_MS = 1200;
const floorLabel = (n) => (n === 0 ? 'Ground floor' : `${ordinal(n)} floor`);

/**
 * @param {{
 *   canvas: HTMLElement,
 *   building: ReturnType<import('./building.js').createBuilding>,
 *   interior: ReturnType<import('./interior.js').createInterior>,
 *   renderer: THREE.WebGLRenderer,
 *   fadeThen: (fn: () => void) => void,
 * }} deps
 */
export function createExplore({ canvas, building, interior, renderer, fadeThen }) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 800);
  const character = createRealCharacter((message) => { $('exploreZone').textContent = message; });
  const player = createPlayerController(camera, canvas, character);
  const ground = createGroundWorld(building);
  let floorWorld = null;
  let world = null;
  let zoneText = '';
  let panel = null;
  let door = null;
  let doorText = '';
  let holdMessageUntil = 0;

  const floorWorldFor = () => {
    floorWorld ??= createFloorWorld(interior);
    return floorWorld;
  };

  /** Moves the player into floor n (0 = ground) at a spot in that world. */
  function enterFloor(n, spot) {
    const next = n === 0 ? ground : floorWorldFor();
    if (next !== world) {
      world?.setActive(false);
      next.setActive(true);
      world = next;
    }
    if (next !== ground) next.setFloor(n, `${floorLabel(n).toUpperCase()} · FLATS ${n}01-${n}04`);
    next.scene.add(character.root);
    player.setWorld({ colliders: next.colliders, occluders: next.occluders, maxCamY: next.maxCamY, maxCamDist: next.maxCamDist ?? (() => Infinity) });
    player.place(spot.x, spot.z, spot.heading);
    $('exploreFloor').textContent = floorLabel(n);
    zoneText = '';
    panel = null; // force the lift / stair panel to refresh
  }

  const currentFloor = () => (world === ground ? 0 : floorWorld?.floor ?? 0);

  function rideLift(target) {
    const lift = Math.max(0, world.core.liftAt(player.position.x, player.position.z));
    fadeThen(() => enterFloor(target, world.core.liftSpot(lift)));
  }

  function takeStairs(step) {
    const target = THREE.MathUtils.clamp(currentFloor() + step, 0, FLOORS);
    if (target === currentFloor()) return;
    fadeThen(() => enterFloor(target, world.core.stairSpot()));
  }

  function buildLiftButtons() {
    const box = $('liftButtons');
    for (let n = 0; n <= FLOORS; n += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.floor = String(n);
      btn.textContent = n === 0 ? 'G' : String(n);
      btn.setAttribute('aria-label', floorLabel(n));
      btn.addEventListener('click', () => { if (n !== currentFloor()) rideLift(n); });
      box.appendChild(btn);
    }
  }

  function showPanel(which) {
    if (which === panel) return;
    panel = which;
    $('liftPanel').hidden = which !== 'lift';
    $('stairPanel').hidden = which !== 'stairs';
    const here = currentFloor();
    for (const btn of $('liftButtons').children) btn.setAttribute('aria-current', String(Number(btn.dataset.floor) === here));
    $('stairUp').disabled = here >= FLOORS;
    $('stairDown').disabled = here <= 0;
  }

  /** Shows "F · Open …" when a flat door is within reach. */
  function updateDoorPrompt(x, z) {
    door = world.doorNear(x, z);
    if (door && performance.now() < holdMessageUntil) return;
    const text = door ? `${door.isOpen ? 'Close' : 'Open'} ${door.name.toLowerCase()}` : '';
    if (text === doorText) return;
    doorText = text;
    $('doorPrompt').hidden = !door;
    $('doorPromptText').textContent = text;
  }

  function toggleDoor() {
    if (!world || !door) return;
    if (world.toggleDoor(door, player.position)) {
      doorText = '';
      return;
    }
    $('doorPromptText').textContent = 'Step out of the doorway first';
    doorText = '';
    holdMessageUntil = performance.now() + HOLD_MS;
  }

  function updateHud() {
    const { x, z } = player.position;
    updateDoorPrompt(x, z);
    const text = world.zone(x, z);
    if (text !== zoneText) {
      zoneText = text;
      $('exploreZone').textContent = text;
    }
    if (world.core.liftAt(x, z) >= 0) showPanel('lift');
    else if (world.core.atStairs(x, z)) showPanel('stairs');
    else showPanel('');
  }

  function bindControls() {
    buildLiftButtons();
    window.addEventListener('keydown', (e) => {
      if (world && e.code === 'KeyF' && !e.repeat && !(e.target instanceof HTMLInputElement)) toggleDoor();
    });
    $('doorPrompt').addEventListener('click', toggleDoor);
    createJoystick($('exploreStick'), (x, y) => player.setStick(x, y));
    $('stairUp').addEventListener('click', () => takeStairs(1));
    $('stairDown').addEventListener('click', () => takeStairs(-1));
    const run = $('exploreRun');
    const release = () => player.press('ShiftLeft', false);
    run.addEventListener('pointerdown', (e) => { e.preventDefault(); player.press('ShiftLeft', true); });
    run.addEventListener('pointerup', release);
    run.addEventListener('pointerleave', release);
    run.addEventListener('pointercancel', release);
  }
  bindControls();

  return {
    camera,
    /** Starts outside the main gate on the road, facing the building. */
    startAtGate() {
      enterFloor(0, ground.spawn);
      player.setEnabled(true);
    },
    /**
     * Starts inside a flat where the tour walker stands.
     * @param {{ floor: number, unit: number }} flat
     * @param {{ x: number, z: number }} at flat-A plan position
     * @param {number} yaw tour walker yaw (flat-A frame)
     */
    startInFlat(flat, at, yaw) {
      const fw = floorWorldFor();
      const p = fw.toWorld(flat.unit, at.x, at.z);
      const heading = Math.atan2(p.sx * Math.sin(yaw), p.sz * Math.cos(yaw));
      enterFloor(flat.floor, { x: p.x, z: p.z, heading });
      player.setEnabled(true);
    },
    stop() {
      player.setEnabled(false);
      character.root.removeFromParent();
      world?.setActive(false);
      world = null;
      showPanel('');
      door = null;
      doorText = '';
      $('doorPrompt').hidden = true;
    },
    update(dt) {
      if (!world) return;
      player.update(dt);
      world.update(dt, player.position);
      updateHud();
      renderer.render(world.scene, camera);
    },
  };
}
