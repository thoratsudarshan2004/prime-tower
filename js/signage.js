import * as THREE from 'three';
import { PROJECT } from './data.js';

// Building name in three places (drawing G-102), one font and one warm
// gold / warm-white colour everywhere:
//   1. tower crown: P-R-I-M-E / T-O-W-E-R down the road-side wood louver
//      strip, 4th to 9th floor, 1.0 m letters with a 3000K halo at night
//   2. portico fascia: brass letters on the charcoal band, LED line below
//   3. gate name wall: grey sandstone, monogram, name and address

const FONT = '"Montserrat", "Arial Black", "Segoe UI Black", Arial, sans-serif';
const GOLD = '#d9b469';
const WARM_WHITE = '#fff1d6';
const STEEL = '#cfd3d8';
const NAME = `${PROJECT.name} ${PROJECT.nameItalic}`.toUpperCase();
const MONOGRAM = `${PROJECT.name[0]}${PROJECT.nameItalic[0]}`.toUpperCase();

function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function spaced(g, text, x, y, spacing) {
  if ('letterSpacing' in g) g.letterSpacing = `${spacing}px`;
  g.fillText(text, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
}

/** Vertical letters, one per metre; `lit` adds the warm halo. */
function crownTexture(letters, lit) {
  const perLetter = 120;
  return texture(160, perLetter * letters.length, (g, w) => {
    g.font = `900 104px ${FONT}`;
    g.fillStyle = lit ? WARM_WHITE : STEEL;
    if (lit) {
      g.shadowColor = '#ffcf8a';
      g.shadowBlur = 26;
    }
    letters.forEach((ch, i) => g.fillText(ch, w / 2, perLetter * (i + 0.5) + 6));
  });
}

/**
 * Tower crown sign for the road-side louver strip.
 * @param {number} bottomY top of the 3rd floor
 * @param {number} topY top of the 9th floor
 * @returns {{ mesh: THREE.Mesh, setMood: (mood: string) => void }}
 */
export function crownSign(bottomY, topY) {
  const words = NAME.split(' ');
  const letters = [...words[0], ' ', ...(words[1] ?? '')];
  const height = topY - bottomY - 0.6;
  const maps = { day: crownTexture(letters, false), night: crownTexture(letters, true) };
  const material = new THREE.MeshBasicMaterial({ map: maps.night, transparent: true, toneMapped: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(height * (160 / (120 * letters.length)), height), material);
  mesh.position.y = (bottomY + topY) / 2;
  return {
    mesh,
    setMood(mood) {
      material.map = mood === 'day' ? maps.day : maps.night;
      material.needsUpdate = true;
    },
  };
}

/** Portico fascia: name in brass on charcoal, 4.6 × 0.7 m. */
export function fasciaSign() {
  const tex = texture(1024, 156, (g, w, h) => {
    g.fillStyle = '#26282c';
    g.fillRect(0, 0, w, h);
    g.font = `900 86px ${FONT}`;
    g.fillStyle = GOLD;
    spaced(g, NAME, w / 2, h / 2 + 4, 14);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.7), new THREE.MeshBasicMaterial({ map: tex }));
}

function stoneCourses(g, w, h) {
  g.fillStyle = '#8f8a80';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(60, 56, 50, 0.45)';
  g.lineWidth = 3;
  for (let y = 0; y < h; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
    const shift = (y / 64) % 2 ? 0 : 90;
    for (let x = shift; x < w; x += 180) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 64);
      g.stroke();
    }
  }
}

/** Gate name wall face: sandstone, monogram, name and address (2.4 × 1.6 m). */
export function nameWallFace() {
  const tex = texture(768, 512, (g, w, h) => {
    stoneCourses(g, w, h);
    g.strokeStyle = GOLD;
    g.lineWidth = 8;
    g.strokeRect(w / 2 - 70, 70, 140, 120);
    g.fillStyle = GOLD;
    g.font = `900 84px ${FONT}`;
    g.fillText(MONOGRAM, w / 2, 134);
    g.font = `900 76px ${FONT}`;
    spaced(g, NAME, w / 2, 290, 8);
    const address = PROJECT.location.toUpperCase();
    g.font = '600 30px Georgia, serif';
    const size = Math.min(30, Math.floor((30 * (w - 90)) / Math.max(1, g.measureText(address).width + address.length * 2)));
    g.font = `600 ${size}px Georgia, serif`;
    g.fillStyle = '#efe6d2';
    spaced(g, address, w / 2, 372, 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
}

/** Small IN / OUT plate for the gate posts. */
export function gatePlate(text) {
  const tex = texture(256, 128, (g, w, h) => {
    g.fillStyle = '#1f2329';
    g.fillRect(0, 0, w, h);
    g.fillStyle = GOLD;
    g.font = `900 64px ${FONT}`;
    g.fillText(text, w / 2, h / 2 + 4);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: tex }));
}
