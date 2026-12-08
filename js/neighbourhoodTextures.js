import * as THREE from 'three';

// Canvas textures for the neighbourhood: one window bay of a typical
// Amravati apartment (grilled window, sunshade, floor band), a night map of
// lit windows, shop fronts (rolling shutter or open shop) and shop signs.
// All are drawn in near-white so one texture serves every paint colour.

function canvasTex(w, h, draw, { repeat = true, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 4;
  return tex;
}

/** Small seeded random numbers, so every load draws the same town. */
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** One 3 m bay × one 3 m floor: plaster, grilled window, chajja, band. */
function drawBay(g, w, h) {
  g.fillStyle = '#f6f4ef';
  g.fillRect(0, 0, w, h);
  // Floor band (slab edge) at the bottom of the bay.
  g.fillStyle = '#d8d4cc';
  g.fillRect(0, h - 10, w, 10);
  // Window 1.5 m wide, 1.35 m tall on a 0.9 m sill.
  const wx = w * 0.25;
  const ww = w * 0.5;
  const wy = h * 0.26;
  const wh = h * 0.45;
  const glass = g.createLinearGradient(0, wy, 0, wy + wh);
  glass.addColorStop(0, '#5d6e7c');
  glass.addColorStop(1, '#2f3a44');
  g.fillStyle = '#e9e6df';
  g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
  g.fillStyle = glass;
  g.fillRect(wx, wy, ww, wh);
  // MS grill: verticals plus two rails.
  g.strokeStyle = 'rgba(40, 40, 40, 0.55)';
  g.lineWidth = 2;
  for (let x = wx + 8; x < wx + ww; x += 10) {
    g.beginPath(); g.moveTo(x, wy); g.lineTo(x, wy + wh); g.stroke();
  }
  for (const y of [wy + wh * 0.33, wy + wh * 0.66]) {
    g.beginPath(); g.moveTo(wx, y); g.lineTo(wx + ww, y); g.stroke();
  }
  // Chajja (sunshade) and its shadow above the window.
  g.fillStyle = '#cfcac0';
  g.fillRect(wx - 14, wy - 16, ww + 28, 8);
  g.fillStyle = 'rgba(0, 0, 0, 0.12)';
  g.fillRect(wx - 14, wy - 8, ww + 28, 6);
}

export const FACADE = canvasTex(128, 128, drawBay);

/**
 * Night glow: a 4 × 4 block of bays, some windows lit warm, the rest dark.
 * Drawn per seed so neighbouring buildings do not light up the same way.
 */
export function nightMap(seed) {
  const rand = seeded(seed);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000000';
    g.fillRect(0, 0, w, h);
    const cell = w / 4;
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (rand() > 0.42) continue;
        const warm = rand() > 0.3;
        g.fillStyle = warm ? '#ffcf8a' : '#d9ecff';
        g.fillRect(c * cell + cell * 0.25, r * cell + cell * 0.26, cell * 0.5, cell * 0.45);
      }
    }
  });
}

const GOODS = Object.freeze(['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#ecf0f1']);

/** A 4 m shop front: rolling shutter down, or open with lit shelves. */
export function shopFront(open, seed) {
  const rand = seeded(seed);
  return canvasTex(256, 256, (g, w, h) => {
    if (!open) {
      g.fillStyle = '#9aa0a6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#7d838a';
      for (let y = 0; y < h; y += 9) g.fillRect(0, y, w, 3);
      g.fillStyle = '#5f6469';
      g.fillRect(w / 2 - 14, h - 22, 28, 8);
      return;
    }
    g.fillStyle = '#fff4dc';
    g.fillRect(0, 0, w, h);
    // Shelves with coloured goods, a counter in front.
    for (let shelf = 0; shelf < 4; shelf += 1) {
      const y = 30 + shelf * 44;
      g.fillStyle = '#8b6b4a';
      g.fillRect(8, y + 30, w - 16, 5);
      for (let x = 12; x < w - 20; x += 14) {
        g.fillStyle = GOODS[Math.floor(rand() * GOODS.length)];
        g.fillRect(x, y + 8 + rand() * 6, 10, 22);
      }
    }
    g.fillStyle = '#6d4c33';
    g.fillRect(20, h - 70, w - 40, 60);
    g.fillStyle = '#c9a26b';
    g.fillRect(20, h - 74, w - 40, 6);
  }, { repeat: false });
}

/** Shop sign: coloured board with the name, auto-fitted, optional mirror. */
export function shopSign(name, bg, fg, mirrored) {
  const tex = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    g.lineWidth = 4;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const family = '"Montserrat", "Arial Black", Arial, sans-serif';
    g.font = `800 56px ${family}`;
    const size = Math.min(56, Math.floor((56 * (w - 40)) / Math.max(1, g.measureText(name).width)));
    g.font = `800 ${size}px ${family}`;
    g.fillText(name, w / 2, h / 2 + 3);
  }, { repeat: false });
  if (mirrored) {
    // Seen from a mirrored flat (B, C), flip so the name still reads.
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = -1;
    tex.offset.x = 1;
  }
  return tex;
}
