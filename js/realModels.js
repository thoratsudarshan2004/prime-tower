import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Swaps the simple procedural furniture for real, photo-scanned style CC0
// models from Poly Haven (polyhaven.com, public domain). Each placeholder stays
// visible until its model has loaded, so the flat never looks empty.

const FILES_API = 'https://api.polyhaven.com/files';
const MODEL_ID = /^[a-z0-9_]{3,60}$/i;
const RESOLUTIONS = new Set(['1k', '2k']);
const ALLOWED_HOST = 'https://dl.polyhaven.org/';

const cache = new Map();

/**
 * Poly Haven keeps each model's .bin and textures at their own URLs; the files
 * API lists them, so the loader can be pointed at the right place.
 */
async function fetchFileMap(id, res) {
  if (!MODEL_ID.test(id) || !RESOLUTIONS.has(res)) throw new Error(`Invalid model: ${id} @ ${res}`);
  const response = await fetch(`${FILES_API}/${id}`);
  if (!response.ok) throw new Error(`Model list failed for ${id}: ${response.status}`);
  const entry = (await response.json())?.gltf?.[res]?.gltf;
  if (!entry?.url?.startsWith(ALLOWED_HOST)) throw new Error(`No glTF for ${id}`);
  const includes = Object.entries(entry.include ?? {})
    .filter(([, file]) => file?.url?.startsWith(ALLOWED_HOST))
    .map(([path, file]) => [path, file.url]);
  return { url: entry.url, includes: new Map(includes) };
}

async function loadScene(id, res) {
  const { url, includes } = await fetchFileMap(id, res);
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((requested) => (
    requested.startsWith(base) ? (includes.get(requested.slice(base.length)) ?? requested) : requested
  ));
  const gltf = await new GLTFLoader(manager).loadAsync(url);
  return gltf.scene;
}

/** Loads a model once; later calls get a fresh clone of the cached scene. */
function loadModel(id, res) {
  const key = `${id}@${res}`;
  if (!cache.has(key)) cache.set(key, loadScene(id, res));
  return cache.get(key).then((scene) => scene.clone(true));
}

function prepare(root, { hide = [] }) {
  root.traverse((o) => {
    if (hide.includes(o.name)) o.visible = false;
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.material.map) o.material.map.anisotropy = 8;
  });
}

/**
 * Puts a real model inside `group` (same local frame), scaled to `height`
 * metres, and hides the group's procedural parts once it has loaded.
 * @returns {Promise<boolean>} false if the model could not load
 */
export async function attachRealModel(group, id, { height, res = '1k' } = {}) {
  try {
    const root = await loadModel(id, res);
    prepare(root, {});
    const box = new THREE.Box3().setFromObject(root);
    const h = box.max.y - box.min.y;
    if (!(h > 0)) return false;
    const s = (height ?? h) / h;
    root.scale.setScalar(s);
    root.position.y = -box.min.y * s;
    for (const child of group.children) child.visible = false;
    group.add(root);
    return true;
  } catch {
    return false;
  }
}

/** Every group in `root` tagged with userData.realModel = { id, height }. */
export function upgradeTagged(root) {
  const tagged = [];
  root.traverse((o) => { if (o.userData.realModel) tagged.push(o); });
  return Promise.all(tagged.map((o) => {
    const { id, height } = o.userData.realModel;
    return attachRealModel(o, id, { height });
  })).then((done) => ({ loaded: done.filter(Boolean).length, failed: done.filter((ok) => !ok).length }));
}

/**
 * A placement puts one model in the flat.
 * @typedef {{ id: string, x: number, z: number, y?: number, rotY?: number,
 *   res?: '1k' | '2k', scale?: number | [number, number, number], hide?: string[],
 *   replaces?: THREE.Object3D[], onLoad?: (root: THREE.Object3D) => void }} Placement
 */

/**
 * @param {THREE.Object3D} parent
 * @param {ReadonlyArray<Placement>} placements
 * @returns {Promise<{ loaded: number, failed: number }>}
 */
export async function placeRealModels(parent, placements) {
  const results = await Promise.allSettled(placements.map(async (p) => {
    const root = await loadModel(p.id, p.res ?? '1k');
    prepare(root, p);
    const s = p.scale ?? 1;
    if (Array.isArray(s)) root.scale.set(...s); else root.scale.setScalar(s);
    root.position.set(p.x, p.y ?? 0, p.z);
    root.rotation.y = p.rotY ?? 0;
    parent.add(root);
    for (const old of p.replaces ?? []) old.visible = false;
    p.onLoad?.(root);
  }));
  const failed = results.filter((r) => r.status === 'rejected').length;
  return { loaded: results.length - failed, failed };
}
