import * as THREE from 'three';

// 360° look-around camera, like a virtual-tour viewer: it stands still at a
// room's viewpoint while you drag to look in every direction. Wheel zooms via
// FOV, and it drifts slowly when idle, as real-estate tour players do.
// Rooms with a photoreal 360° render show it on a sphere around the camera
// (same eye point, so room labels still line up); others show the live 3D.

const DRAG_SENSITIVITY = 0.0032;
const MAX_PITCH = 1.3;
const IDLE_DRIFT = 0.05; // rad/s
const IDLE_AFTER_MS = 2500;
const EYE_HEIGHT = 1.45;
const FOV = { min: 35, max: 90, start: 78 };

/** @param {HTMLElement} surface element receiving drag / wheel */
export function createPanorama(surface) {
  const camera = new THREE.PerspectiveCamera(FOV.start, 1, 0.05, 600);
  camera.rotation.order = 'YXZ';
  const photoScene = new THREE.Scene();
  const sphereGeo = new THREE.SphereGeometry(50, 96, 64);
  sphereGeo.scale(-1, 1, 1);
  const photoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  photoScene.add(new THREE.Mesh(sphereGeo, photoMat));
  const textures = new Map();
  const loader = new THREE.TextureLoader();
  let photoUrl = null;
  let photoReady = false;
  let enabled = false;
  let yaw = 0;
  let pitch = 0;
  let drag = null;
  let lastInput = 0;

  surface.addEventListener('pointerdown', (e) => {
    if (!enabled) return;
    drag = { x: e.clientX, y: e.clientY };
    lastInput = performance.now();
  });
  surface.addEventListener('pointermove', (e) => {
    if (!enabled || !drag) return;
    // Drag the scene, like grabbing a photo sphere.
    yaw += (e.clientX - drag.x) * DRAG_SENSITIVITY * (camera.fov / FOV.start);
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * DRAG_SENSITIVITY, -MAX_PITCH, MAX_PITCH);
    drag = { x: e.clientX, y: e.clientY };
    lastInput = performance.now();
  });
  window.addEventListener('pointerup', () => { drag = null; });
  surface.addEventListener('wheel', (e) => {
    if (!enabled) return;
    e.preventDefault();
    camera.fov = THREE.MathUtils.clamp(camera.fov + Math.sign(e.deltaY) * 4, FOV.min, FOV.max);
    camera.updateProjectionMatrix();
    lastInput = performance.now();
  }, { passive: false });

  return {
    camera,
    setEnabled(value) { enabled = value; drag = null; },
    get dragging() { return drag !== null; },
    /** Stands at [x, z] looking towards [lx, lz]. */
    standAt([x, z], [lx, lz]) {
      camera.position.set(x, EYE_HEIGHT, z);
      yaw = Math.atan2(-(lx - x), -(lz - z));
      pitch = 0.08;
      lastInput = performance.now();
    },
    photoScene,
    /** True while a photoreal render is on screen (instead of live 3D). */
    get showingPhoto() { return photoReady; },
    /** Shows a 360° render (equirectangular JPEG); null returns to live 3D. */
    setPhoto(url, onState = () => {}) {
      photoUrl = url;
      photoReady = false;
      if (!url) return;
      const apply = (tex) => {
        if (photoUrl !== url) return;
        photoMat.map = tex;
        photoMat.needsUpdate = true;
        photoReady = true;
        onState('ready');
      };
      if (textures.has(url)) { apply(textures.get(url)); return; }
      onState('loading');
      loader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.generateMipmaps = true;
        textures.set(url, tex);
        apply(tex);
      }, undefined, () => { if (photoUrl === url) onState('failed'); });
    },
    /** Rotates the view by a yaw step (keyboard ← →). */
    turn(step) { yaw += step; lastInput = performance.now(); },
    update(dt) {
      if (enabled && !drag && performance.now() - lastInput > IDLE_AFTER_MS) yaw += IDLE_DRIFT * dt;
      camera.rotation.set(-pitch, yaw, 0);
      photoScene.position.copy(camera.position);
    },
  };
}
