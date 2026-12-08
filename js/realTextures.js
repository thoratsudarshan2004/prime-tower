import * as THREE from 'three';

// Real CC0 textures and photos from Poly Haven (polyhaven.com, public
// domain), loaded in the browser like the real furniture models:
//   - oak veneer PBR set (colour, normal, roughness) for every wooden
//     cupboard, wardrobe, desk and shelf, tinted to its theme tone
//   - an HDRI preview photo for the TV screens
// Wood materials start with the procedural grain and switch over once the
// real set has loaded, so nothing is ever left blank.

const FILES_API = 'https://api.polyhaven.com/files';
const TEXTURE_HOST = 'https://dl.polyhaven.org/';
const PREVIEW_URL = 'https://cdn.polyhaven.com/asset_img/thumbs';
const ASSET_ID = /^[a-z0-9_]{3,60}$/i;
const WOOD_SET = 'oak_veneer_01';
// Above this lightness a tone is white / pastel laminate: it keeps its paint.
const LAMINATE_LIGHTNESS = 0.78;

const loader = new THREE.TextureLoader();
const pbrCache = new Map();
const previewCache = new Map();
const woods = [];

function checkedId(id) {
  if (!ASSET_ID.test(id)) throw new Error(`Invalid Poly Haven id: ${id}`);
  return id;
}

/** Colour, normal and roughness maps (1k) of one Poly Haven texture set. */
export function loadPbrSet(id) {
  if (!pbrCache.has(id)) {
    pbrCache.set(id, (async () => {
      const response = await fetch(`${FILES_API}/${checkedId(id)}`);
      if (!response.ok) throw new Error(`Texture list failed for ${id}: ${response.status}`);
      const files = await response.json();
      const url = (key) => {
        const u = files?.[key]?.['1k']?.jpg?.url;
        if (typeof u !== 'string' || !u.startsWith(TEXTURE_HOST)) throw new Error(`No ${key} map for ${id}`);
        return u;
      };
      const [map, normalMap, roughnessMap] = await Promise.all(['Diffuse', 'nor_gl', 'Rough'].map((k) => loader.loadAsync(url(k))));
      map.colorSpace = THREE.SRGBColorSpace;
      for (const t of [map, normalMap, roughnessMap]) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
      }
      return { map, normalMap, roughnessMap, average: averageColor(map.image) };
    })());
  }
  return pbrCache.get(id);
}

/** Mean colour of an image (linear), used to tint the veneer to a tone. */
function averageColor(image) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const g = canvas.getContext('2d');
  g.drawImage(image, 0, 0, 16, 16);
  const data = g.getImageData(0, 0, 16, 16).data;
  let [r, gr, b] = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) { r += data[i]; gr += data[i + 1]; b += data[i + 2]; }
  const n = data.length / 4;
  return new THREE.Color().setRGB(r / n / 255, gr / n / 255, b / n / 255, THREE.SRGBColorSpace);
}

/**
 * Remembers a procedural wood material so upgradeWood() can give it the
 * real veneer. Returns the material for chaining.
 */
export function registerWood(material, tone) {
  woods.push({ material, tone: new THREE.Color(tone) });
  return material;
}

/** Swaps every registered wood material onto the oak veneer, tinted per tone. */
export async function upgradeWood() {
  const set = await loadPbrSet(WOOD_SET);
  const hsl = { h: 0, s: 0, l: 0 };
  for (const { material, tone } of woods.splice(0)) {
    tone.getHSL(hsl);
    if (hsl.l > LAMINATE_LIGHTNESS) continue;
    const tint = new THREE.Color(
      Math.min(2, tone.r / Math.max(0.01, set.average.r)),
      Math.min(2, tone.g / Math.max(0.01, set.average.g)),
      Math.min(2, tone.b / Math.max(0.01, set.average.b)),
    );
    Object.assign(material, { map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1 });
    material.color.copy(tint);
    material.normalScale.set(0.6, 0.6);
    material.needsUpdate = true;
  }
}

/**
 * 16:9 crop of a Poly Haven HDRI preview (a real landscape photo), for TV
 * screens. The preview's bottom third (test spheres) is cut away.
 */
export function loadPreviewPhoto(id) {
  if (!previewCache.has(id)) {
    previewCache.set(id, loader.loadAsync(`${PREVIEW_URL}/${checkedId(id)}.png?width=640&height=320`).then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.repeat.set(0.56, 0.62);
      tex.offset.set(0.22, 0.38);
      return tex;
    }));
  }
  return previewCache.get(id);
}
