import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { decorMats } from './decor.js';
import {
  rectPath, insetRect, circlePath, ellipsePath, polygonPath, archPath, offsetPath,
  popSlab, cove, trimRing, spotlights, linearLight, floatingPanel, shadowGapCeiling,
  band, flatCeiling, woodStrip,
} from './popParts.js';
import {
  makeRattanPendant, makeLinearPendant, makeCrystalChandelier, makeBrassChandelier, makeBackLitJaali,
  makeDome, makeRafters, makeDiagonalSlats,
} from './popFixtures.js';

// False ceilings from "Flat POP Ceiling Design List.xlsx", one style per
// flat, room by room, in flat-A coordinates (see interior.js ROOMS). Fan
// and AC points follow the furniture layout sheets.

const R = Object.freeze({
  living: [0, 5.4, 0, 5.5],
  dining: [3.6, 9, 5.5, 9.7],
  foyer: [5.4, 9, 9.7, 11.5],
  master: [5.4, 9, 0, 3.7],
  bed2: [0, 3.6, 8, 11.5],
  kitchen: [0, 3.6, 5.5, 8],
  mtoilet: [7, 9, 3.7, 5.5],
  dress: [5.4, 7, 3.7, 5.5],
  toilet: [3.6, 5.4, 9.7, 11.5],
});
const SOFT_BLUE = 0xb9d4ff;
const gold = decorMats.brass;

/** Kitchen, both toilets and the dress area: flat moisture-resistant boards. */
function wetAreas(drop) {
  const g = new THREE.Group();
  g.add(
    flatCeiling(R.kitchen, drop, [[0.9, 6.1], [2.7, 6.1], [0.9, 7.4], [2.7, 7.4]]),
    flatCeiling(R.mtoilet, drop, [[8.0, 4.6]]),
    flatCeiling(R.toilet, drop, [[4.5, 10.6]]),
    flatCeiling(R.dress, drop, [[6.2, 4.6]]),
  );
  return g;
}

/** A · Warm wood and cove (6" drop). */
function popA(theme) {
  const d = 0.15;
  const low = CEILING_H - d;
  const g = new THREE.Group();
  // Living: 2 ft band with cove, rafter strips in the centre, spots on the band.
  g.add(band(R.living, 0.6, d), makeRafters(insetRect(R.living, 0.75), theme.wood));
  g.add(spotlights([[0.3, 1.0], [0.3, 2.75], [0.3, 4.5], [1.8, 0.3], [3.6, 0.3], [5.1, 1.4], [5.1, 4.1]], low));
  // Dining: 5 ft round recess over the table with cove, rattan pendant.
  const round = circlePath(6.3, 7.5, 0.76);
  g.add(popSlab(rectPath(R.dining), [round], d), cove(round), makeRattanPendant(6.3, 7.5));
  // Foyer: flat POP, one linear light, 2 spots.
  g.add(popSlab(rectPath(R.foyer), [], d), linearLight(6.0, 10.6, 8.4, 10.6, low), spotlights([[6.0, 11.1], [8.4, 11.1]], low));
  // Master: tray over the bed with cove; wooden panel from headboard into the ceiling.
  const tray = rectPath([5.9, 8.5, 0.6, 3.1]);
  g.add(popSlab(rectPath(R.master), [tray], d), cove(tray));
  const wood = decorMats.wood(theme.wood);
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.03, CEILING_H - 1.25, 1.2), wood);
  riser.position.set(5.5, (CEILING_H + 1.25) / 2, 1.85);
  g.add(riser, woodStrip(wood, 5.7, 1.85, 0.4, 1.2, low, 0.02), woodStrip(wood, 6.45, 1.85, 1.1, 1.2, CEILING_H - 0.004, 0.02));
  // Bedroom 2: simple band with cove and 4 spots.
  g.add(band(R.bed2, 0.45, d), spotlights([[0.25, 8.25], [3.35, 8.25], [0.25, 11.25], [3.35, 11.25]], low));
  g.add(wetAreas(d));
  return g;
}

/** B · Royal double-step (5" + 3" = 8" drop), gold lines. */
function popB() {
  const g = new THREE.Group();
  const outer = 0.125;
  const inner = 0.075;
  const lowest = CEILING_H - outer - inner;
  // Living: double-step tray, cove on both steps, gold moulding, crystal chandelier.
  const step1 = rectPath(insetRect(R.living, 0.55));
  const step2 = rectPath(insetRect(R.living, 0.95));
  g.add(popSlab(rectPath(R.living), [step1], outer + inner));
  g.add(popSlab(step1, [step2], inner), cove(step1, CEILING_H - inner - 0.004), cove(step2));
  g.add(trimRing(offsetPath(step1, 0.1), 0.025, lowest, gold), makeCrystalChandelier(2.7, 2.75));
  // Dining: coffered, 4 square panels with gold edges round the chandelier.
  const coffers = [[5.75, 6.85], [6.85, 6.85], [5.75, 7.95], [6.85, 7.95]].map(([x, z]) => rectPath([x - 0.45, x + 0.45, z - 0.45, z + 0.45]));
  g.add(popSlab(rectPath(R.dining), coffers, outer + inner));
  for (const c of coffers) g.add(cove(c), trimRing(c, 0.03, lowest, gold));
  // Foyer: mirror-finish centre panel, 2 spots.
  const mirror = rectPath(insetRect(R.foyer, 0.35));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.1), decorMats.mirror);
  glass.rotation.x = Math.PI / 2;
  glass.position.set(7.2, CEILING_H - 0.004, 10.6);
  g.add(popSlab(rectPath(R.foyer), [mirror], outer + inner), glass, trimRing(mirror, 0.03, lowest, gold));
  g.add(spotlights([[5.6, 10.6], [8.8, 10.6]], lowest));
  // Master: layered rectangle with cove, profile light line, gold-trimmed inner panel.
  const tray = rectPath(insetRect(R.master, 0.5));
  const innerPanel = rectPath(insetRect(R.master, 0.95));
  g.add(popSlab(rectPath(R.master), [tray], outer + inner), cove(tray));
  g.add(floatingPanel(innerPanel, CEILING_H - 0.12, 0.04), trimRing(innerPanel, 0.03, CEILING_H - 0.12, gold));
  g.add(linearLight(5.7, 3.45, 8.7, 3.45, lowest));
  // Bedroom 2: 6 ft round cove, soft blue light.
  const round = circlePath(1.8, 9.75, 0.915);
  g.add(popSlab(rectPath(R.bed2), [round], outer + inner), cove(round, CEILING_H - 0.004, SOFT_BLUE));
  g.add(wetAreas(outer + inner));
  return g;
}

/** C · Minimal and airy: 3" shadow gap only. */
function popC() {
  const d = 0.075;
  const low = CEILING_H - d - 0.003;
  const g = new THREE.Group();
  for (const r of [R.living, R.dining, R.foyer, R.master, R.bed2]) g.add(shadowGapCeiling(r, d));
  // Living: 3 slim linear profile lights.
  for (const x of [1.4, 2.7, 4.0]) g.add(linearLight(x, 0.9, x, 4.6, low, 0.035));
  // Dining: one long linear pendant over the table. Foyer: one linear light.
  g.add(makeLinearPendant(6.4, 7.6), linearLight(6.0, 10.6, 8.4, 10.6, low, 0.035));
  // Master: floating rectangular panel with back-light glow.
  g.add(floatingPanel(rectPath([5.95, 8.45, 0.75, 2.95]), low - 0.12, 0.04));
  // Bedroom 2: cloud POP with cove glow and tiny star spots for the kids.
  const clouds = [[1.8, 9.75, 0.62], [1.15, 9.95, 0.45], [2.45, 9.95, 0.42], [1.55, 9.3, 0.4], [2.15, 9.35, 0.38]];
  clouds.forEach(([x, z, r], i) => {
    const cloud = floatingPanel(circlePath(x, z, r, 40), low - 0.1, 0.05);
    cloud.position.y = -0.002 * i; // overlapping clouds and glows never coplanar
    g.add(cloud);
  });
  const underCloud = ([sx, sz]) => clouds.some(([x, z, r]) => Math.hypot(sx - x, sz - z) < r + 0.06);
  const stars = [];
  for (let i = 0; i < 18; i += 1) {
    const a = i * 2.39996; // golden-angle spread, no randomness
    const rr = 0.9 + (i % 4) * 0.18;
    stars.push([1.8 + Math.cos(a) * rr * 1.2, 9.75 + Math.sin(a) * rr]);
  }
  const starGroup = spotlights(stars.filter((s) => !underCloud(s)), low);
  starGroup.traverse((o) => { if (o.isMesh) o.scale.setScalar(0.35); });
  g.add(starGroup, wetAreas(d));
  return g;
}

/** D · Jaali and curves (6" drop). */
function popD(theme) {
  const d = 0.15;
  const low = CEILING_H - d;
  const g = new THREE.Group();
  const wood = decorMats.wood(theme.wood);
  // Living: octagonal recess with cove, back-lit CNC jaali in the centre.
  const octagon = polygonPath(2.7, 2.75, 2.05, 8);
  g.add(popSlab(rectPath(R.living), [octagon], d), cove(octagon), makeBackLitJaali(2.7, 2.75, 1.6, theme.wood));
  // Dining + mandir: round jaali ceiling over the table, small dome over the mandir.
  const round = circlePath(6.3, 7.5, 0.82);
  const domeHole = circlePath(8.45, 7.85, 0.38, 40);
  g.add(popSlab(rectPath(R.dining), [round, domeHole], d), cove(round), cove(domeHole));
  g.add(makeBackLitJaali(6.3, 7.5, 1.1, theme.wood), makeBrassChandelier(6.3, 7.5), makeDome(8.45, 7.85, 0.38));
  // Foyer: arch-shaped POP panel with 2 spotlights.
  g.add(popSlab(archPath([6.1, 8.3, 9.95, 11.35]), [], d), spotlights([[6.7, 10.35], [7.7, 10.35]], low));
  // Master: oval recess with cove over the bed, wooden border.
  const oval = ellipsePath(7.6, 1.85, 1.25, 1.0);
  g.add(popSlab(rectPath(R.master), [oval], d), cove(oval), trimRing(oval, 0.1, low, wood));
  // Bedroom 2: band with diagonal wooden slats in the centre.
  g.add(band(R.bed2, 0.45, d), makeDiagonalSlats(insetRect(R.bed2, 0.5), theme.wood));
  g.add(wetAreas(d));
  return g;
}

const DESIGNS = Object.freeze({ A: popA, B: popB, C: popC, D: popD });

/**
 * POP false ceilings for one themed flat. The group is tagged as ceiling,
 * so the cut-away floor plate and the 3D layout view hide it.
 * @param {'A'|'B'|'C'|'D'} wing
 * @param {object} theme THEMES[wing]
 */
export function makePopCeilings(wing, theme) {
  const g = (DESIGNS[wing] ?? popA)(theme);
  g.name = `pop-${wing}`;
  g.userData.ceiling = true;
  return g;
}
