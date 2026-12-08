import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Realistic player: the rigged "Josh" human (Mixamo character and clips,
// taken from the hh-hang/three-player-controller examples) with idle, walk
// and run animations blended by ground speed. The model starts loading
// with the page.

const URL = './assets/characters/josh.glb';
const HEIGHT_M = 1.72;
const CLIPS = Object.freeze({ idle: 'idle1', walk: 'walk', run: 'run' });
// Ground speed (m/s) each clip was animated at, and where a run starts.
const NATURAL = Object.freeze({ walk: 1.45, run: 3.6 });
const IDLE_BELOW = 0.15;
const RUN_FROM = 2.3;
const FADE = 0.25;
// The model already faces +z, the way the controller walks.
const FACING_FIX = 0;

function prepare(gltf) {
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  const box = new THREE.Box3().setFromObject(model);
  const height = box.max.y - box.min.y;
  if (!(height > 0)) throw new Error('Character model has no height');
  const s = HEIGHT_M / height;
  model.scale.setScalar(s);
  model.position.y = -box.min.y * s;
  model.rotation.y = FACING_FIX;
  return model;
}

function makeActions(mixer, animations) {
  const actions = {};
  for (const [key, name] of Object.entries(CLIPS)) {
    const clip = animations.find((a) => a.name === name);
    if (!clip) throw new Error(`Character clip "${name}" is missing`);
    actions[key] = mixer.clipAction(clip);
  }
  return actions;
}

/**
 * The player's body: { root, animate(dt, speed) }.
 * @param {(message: string) => void} onError called if the model cannot load
 */
export function createRealCharacter(onError = () => {}) {
  const root = new THREE.Group();
  let rig = null;

  new GLTFLoader().loadAsync(URL).then((gltf) => {
    const model = prepare(gltf);
    const mixer = new THREE.AnimationMixer(model);
    const actions = makeActions(mixer, gltf.animations);
    actions.idle.play();
    root.add(model);
    rig = { mixer, actions, current: 'idle' };
  }).catch(() => {
    onError('Player could not load - please refresh the page');
  });

  function animate(dt, speed) {
    if (!rig) return;
    const want = speed < IDLE_BELOW ? 'idle' : speed < RUN_FROM ? 'walk' : 'run';
    if (want !== rig.current) {
      const next = rig.actions[want].reset().play();
      rig.actions[rig.current].crossFadeTo(next, FADE, false);
      rig.current = want;
    }
    if (want !== 'idle') {
      rig.actions[want].timeScale = THREE.MathUtils.clamp(speed / NATURAL[want], 0.6, 1.6);
    }
    rig.mixer.update(dt);
  }

  return { root, animate };
}
