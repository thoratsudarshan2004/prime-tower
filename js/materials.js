import * as THREE from 'three';

// Procedural PBR-ish textures (canvas) so the tour needs no image downloads.

const cache = new Map();

function canvasTexture(key, size, draw, { repeat = [1, 1], color = true } = {}) {
  const cacheKey = `${key}:${repeat.join('x')}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  const canvas = document.createElement('canvas');
  canvas.width = size[0];
  canvas.height = size[1];
  draw(canvas.getContext('2d'), size[0], size[1]);
  const tex = new THREE.CanvasTexture(canvas);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  cache.set(cacheKey, tex);
  return tex;
}

// Small deterministic PRNG so textures look the same on every load.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function speckle(g, w, h, rand, count, alpha, colors) {
  for (let i = 0; i < count; i += 1) {
    g.fillStyle = colors[i % colors.length];
    g.globalAlpha = alpha * rand();
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
  g.globalAlpha = 1;
}

/** Glossy 2x2 ft vitrified tiles with soft marble veins and thin grout. */
export function tileTexture(tilesX, tilesZ, base = '#eeebe5') {
  return canvasTexture(`tile${base}`, [512, 512], (g, w, h) => {
    const rand = rng(7);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,140,128,0.18)';
    for (let v = 0; v < 7; v += 1) {
      g.lineWidth = 1 + rand() * 3;
      g.beginPath();
      let x = rand() * w;
      let y = 0;
      g.moveTo(x, y);
      while (y < h) {
        x += (rand() - 0.5) * 60;
        y += 30 + rand() * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, w, h, rand, 1500, 0.08, ['#bdb4a6', '#ffffff']);
    g.strokeStyle = 'rgba(120,112,100,0.55)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [tilesX, tilesZ] });
}

/** Warm teak wood grain for doors, TV console and wall panels. */
export function woodTexture(tone = '#8a5a33', repeat = [1, 1]) {
  return canvasTexture(`wood${tone}`, [256, 1024], (g, w, h) => {
    const rand = rng(11);
    g.fillStyle = tone;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      const x = rand() * w;
      g.strokeStyle = rand() > 0.5 ? 'rgba(40,20,5,0.18)' : 'rgba(255,220,170,0.10)';
      g.lineWidth = 0.5 + rand() * 2.5;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 64) g.lineTo(x + Math.sin(y * 0.01 + i) * 6 * rand(), y);
      g.stroke();
    }
  }, { repeat });
}

/** Woven upholstery fabric. */
export function fabricTexture(tone = '#b9a88f') {
  return canvasTexture(`fabric${tone}`, [256, 256], (g, w, h) => {
    const rand = rng(23);
    g.fillStyle = tone;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      g.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      g.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 2) {
      g.fillStyle = 'rgba(0,0,0,0.04)';
      g.fillRect(x, 0, 1, h);
    }
    speckle(g, w, h, rand, 1200, 0.12, ['#ffffff', '#3a3026']);
  }, { repeat: [3, 3] });
}

/** Hand-tufted rug with a border and soft geometric motif. */
export function rugTexture() {
  return canvasTexture('rug', [512, 768], (g, w, h) => {
    const rand = rng(31);
    g.fillStyle = '#e6dccb';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a5a43';
    g.lineWidth = 18;
    g.strokeRect(24, 24, w - 48, h - 48);
    g.strokeStyle = '#c08a5a';
    g.lineWidth = 4;
    g.strokeRect(54, 54, w - 108, h - 108);
    g.strokeStyle = 'rgba(90,110,120,0.55)';
    g.lineWidth = 5;
    for (let y = 120; y < h - 100; y += 90) {
      for (let x = 110; x < w - 80; x += 100) {
        g.beginPath();
        g.moveTo(x, y - 30);
        g.lineTo(x + 30, y);
        g.lineTo(x, y + 30);
        g.lineTo(x - 30, y);
        g.closePath();
        g.stroke();
      }
    }
    speckle(g, w, h, rand, 6000, 0.15, ['#ffffff', '#5a4636']);
  });
}

/** White Carrara-style marble for table tops and the kitchen counter. */
export function marbleTexture() {
  return canvasTexture('marble', [512, 512], (g, w, h) => {
    const rand = rng(41);
    g.fillStyle = '#f2f1ee';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(110,110,115,0.35)';
    for (let v = 0; v < 10; v += 1) {
      g.lineWidth = 0.6 + rand() * 1.8;
      g.beginPath();
      let x = 0;
      let y = rand() * h;
      g.moveTo(x, y);
      while (x < w) {
        x += 20 + rand() * 30;
        y += (rand() - 0.5) * 50;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

/** A landscape on the TV so the screen reads as "switched on". */
export function tvScreenTexture() {
  return canvasTexture('tv', [640, 360], (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2b4c7e');
    sky.addColorStop(0.55, '#f2a65a');
    sky.addColorStop(1, '#f7d9a0');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.arc(w * 0.62, h * 0.58, 34, 0, Math.PI * 2);
    g.fill();
    const hills = [['#5b4a6b', 0.62], ['#3c3452', 0.72], ['#221f33', 0.84]];
    for (const [color, base] of hills) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) g.lineTo(x, h * base - Math.sin(x * 0.012 + base * 9) * 30);
      g.lineTo(w, h);
      g.fill();
    }
  });
}

/** Sheer curtain: vertical folds rendered as light/dark stripes. */
export function curtainTexture() {
  return canvasTexture('curtain', [256, 16], (g, w, h) => {
    for (let x = 0; x < w; x += 1) {
      const shade = 225 + Math.round(Math.sin((x / w) * Math.PI * 12) * 18);
      g.fillStyle = `rgb(${shade},${shade - 6},${shade - 16})`;
      g.fillRect(x, 0, 1, h);
    }
  });
}

/** Glossy subway tiles in a running bond, for kitchen backsplashes. */
export function subwayTexture(repeat = [1, 1], base = '#e9efe9') {
  return canvasTexture(`subway${base}`, [512, 512], (g, w, h) => {
    const rand = rng(11);
    const rows = 8;
    const cols = 4;
    const th = h / rows;
    const tw = w / cols;
    g.fillStyle = '#cfd3cf';
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r += 1) {
      const shift = r % 2 ? tw / 2 : 0;
      for (let c = -1; c <= cols; c += 1) {
        const x = c * tw + shift;
        const tone = 0.96 + rand() * 0.06;
        const grad = g.createLinearGradient(0, r * th, 0, (r + 1) * th);
        grad.addColorStop(0, base);
        grad.addColorStop(1, `rgba(200,208,200,${1 - tone + 0.3})`);
        g.fillStyle = grad;
        g.fillRect(x + 3, r * th + 3, tw - 6, th - 6);
      }
    }
  }, { repeat });
}
