import * as THREE from 'three';
import { EXTERIOR } from './themes.js';

// Day / night mood for the tower view: sky, fog, sun and the warm facade
// up-lights. Night is the dusk look with lit windows; day is a clear
// afternoon with the facade lights off.

const MOODS = Object.freeze({
  night: Object.freeze({
    sky: ['#0e1730', '#2c3a63', '#8a6d84', '#e9a46f', '#f6c98f'],
    fog: 0x3a3f5c, fogNear: 140, fogFar: 340,
    hemiSky: 0x9fb3d9, hemiGround: 0x3a2f2a, hemi: 1.0,
    sun: 0xffb27a, sunPower: 1.6, sunAt: [-50, 30, 60],
    upLights: 170, canopy: 30,
  }),
  day: Object.freeze({
    sky: ['#3f78c8', '#6d9ee0', '#a9cbef', '#d9e8f5', '#eef3f6'],
    fog: 0xcfdcea, fogNear: 160, fogFar: 460,
    hemiSky: 0xe4f0ff, hemiGround: 0xa89880, hemi: 2.0,
    sun: 0xfff3e2, sunPower: 3.0, sunAt: [-45, 70, 55],
    upLights: 0, canopy: 0,
  }),
});

export const MOOD_NAMES = Object.freeze(Object.keys(MOODS));

/** Vertical sky gradient, top colour first. */
function skyTexture(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const g = canvas.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  const at = [0, 0.45, 0.72, 0.88, 1];
  stops.forEach((c, i) => grad.addColorStop(at[i], c));
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Adds the tower lights to the scene and returns a setter for the mood.
 * @param {THREE.Scene} scene
 * @param {THREE.Light[]} extraLights lights that only burn at night
 * @returns {(mood: 'day' | 'night') => void}
 */
export function createSkyMood(scene, extraLights = []) {
  const skies = Object.fromEntries(MOOD_NAMES.map((name) => [name, skyTexture(MOODS[name].sky)]));
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 45, bottom: -20, far: 220 });
  scene.add(hemi, sun);
  // Warm 3000K up-lights washing the louvers and the road facade.
  const upLights = [[-13, -9], [-3, 0], [3, 0], [13, 9]].map(([x, aimX]) => {
    const up = new THREE.SpotLight(EXTERIOR.lighting, 170, 45, 0.45, 0.6, 1.6);
    up.position.set(x, 0.5, 15.5);
    up.target.position.set(aimX, 22, 11.5);
    scene.add(up, up.target);
    return up;
  });
  scene.fog = new THREE.Fog(0x000000, 1, 2);

  return (name) => {
    const m = MOODS[name] ?? MOODS.night;
    scene.background = skies[name] ?? skies.night;
    scene.fog.color.setHex(m.fog);
    scene.fog.near = m.fogNear;
    scene.fog.far = m.fogFar;
    hemi.color.setHex(m.hemiSky);
    hemi.groundColor.setHex(m.hemiGround);
    hemi.intensity = m.hemi;
    sun.color.setHex(m.sun);
    sun.intensity = m.sunPower;
    sun.position.set(...m.sunAt);
    for (const up of upLights) up.intensity = m.upLights;
    for (const l of extraLights) l.intensity = m.canopy;
  };
}
