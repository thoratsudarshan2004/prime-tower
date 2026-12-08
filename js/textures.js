import * as THREE from 'three';

// Procedural canvas textures so the demo needs no image assets.

/** Building crown sign, e.g. "PRIME TOWER"; long names shrink to fit. */
export function signTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#3e3f43';
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#f3efe6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const family = '"Montserrat", "Arial Black", "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  g.font = `800 150px ${family}`;
  const size = Math.min(150, Math.floor((150 * 940) / Math.max(1, g.measureText(text).width)));
  g.font = `800 ${size}px ${family}`;
  g.fillText(text, 512, 135);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Wall mural similar in spirit to the sample flat's dining wall art. */
export function muralTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 768);
  sky.addColorStop(0, '#efe2c9');
  sky.addColorStop(1, '#d9c3a0');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 768);
  g.fillStyle = '#b5532f';
  g.fillRect(150, 180, 212, 330);
  g.beginPath();
  g.arc(256, 180, 106, Math.PI, 0);
  g.fill();
  g.fillStyle = '#7d8a5a';
  for (const x of [60, 450]) {
    g.fillRect(x - 4, 300, 8, 260);
    g.beginPath();
    g.arc(x, 290, 60, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f5efe4';
  g.fillRect(190, 400, 130, 70);
  g.fillStyle = '#6e6a63';
  for (let i = 0; i < 8; i += 1) g.fillRect(0, 600 + i * 14, 512, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Big tropical-leaf wallpaper like the sample flat's entrance wall. */
export function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, 512, 512);
  const greens = ['#2f5d50', '#3f7a64', '#6c9a7c', '#c98b4a'];
  for (let i = 0; i < 14; i += 1) {
    g.save();
    g.translate(Math.random() * 512, Math.random() * 512);
    g.rotate(Math.random() * Math.PI * 2);
    g.fillStyle = greens[i % greens.length];
    g.beginPath();
    g.ellipse(0, 0, 90, 30, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
