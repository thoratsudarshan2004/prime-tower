import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { makeSofa, makeCoffeeTable, makeRug, makeTvWall, makeBed, makeDiningSet } from './props.js';
import {
  makeWardrobe, makeCrockeryUnit, makeMandir, makeSwing, makeLoungeChair,
  makeChandelier, makePlanter, makeLamp, decorMats,
} from './decor.js';

// Garden-side flats from "Flat Furniture Layout List.xlsx", in flat-A
// coordinates (see interior.js). Wall names in the sheet map to:
//   living  "window wall" x = 0, "dining wall" z = 5.5, "partition" x = 5.4
//   master  "living wall" x = 5.4, "toilet wall" z = 3.7 (doors) / core x = 9
//   bed 2   "back wall" z = 11.5, "door wall" x = 3.6, "kitchen wall" z = 8
//   dining  "lobby wall" x = 9, "bedroom 2 wall" z = 9.7


/** Flat A · Earthy Modern: sage, terracotta and warm oak. */
export function layoutA(ctx) {
  const { place, panel, collide, box, fan, ac, curtains, theme, real, wood } = ctx;
  const a = theme.accent;
  // 8 · L-shape sofa (7 ft + 6 ft) on the window wall and the dining wall.
  const long = place(makeSofa(theme.sofa, { pillows: theme.pillows }), 0.66, 3.0, Math.PI / 2);
  long.scale.x = 0.875;
  const short = place(makeSofa(theme.sofa, { pillows: theme.pillows }), 1.9, 4.97, Math.PI);
  short.scale.x = 0.75;
  box({ x: 0.66, z: 4.97, w: 0.92, d: 0.92, h: 0.46, color: new THREE.Color(theme.sofa).getHex() });
  collide(0.2, 1.125, 1.95, 4.05);
  collide(0.2, 2.8, 4.5, 5.43);
  // 9 · 9 ft TV unit with fluted oak on a sage accent wall, opposite the sofa.
  panel({ axis: 'z', at: 5.4, from: 0.3, to: 5.2, face: -1, color: a.living });
  place(makeTvWall({ slat: theme.wood, console: theme.wood, width: 2.75 }), 5.325, 3.0, -Math.PI / 2);
  collide(4.85, 5.35, 1.6, 4.4);
  // 10 · Coffee table + rug between sofa and TV (real CC0 model).
  const table = place(makeCoffeeTable({ base: theme.wood }), 2.6, 3.0, Math.PI / 2);
  real.push({ id: 'modern_coffee_table_01', res: '2k', x: 2.6, z: 3.0, replaces: [table] });
  collide(2.3, 2.9, 2.4, 3.6);
  const rug = place(makeRug(3.0, 2.3, 0xe8dcc6), 2.5, 3.0, 0, 0.006);
  rug.rotation.z = Math.PI / 2;
  // 12, 13 · Fan in the middle under the cove; AC on the side wall by the window.
  fan(2.7, 2.75);
  ac(0.19, 2.62, 4.6, Math.PI / 2);
  curtains(2.6, 0.16, 2.7, Math.PI / 2);
  curtains(4.2, 2.7, 0.16, 0);

  // 14, 15 · Oak dining table (4 chairs, keeps the walkway free); the fan sits
  // off the table so the round POP recess and rattan pendant stay clear.
  panel({ axis: 'z', at: 9, from: 5.6, to: 8.3, face: -1, color: a.dining });
  place(makeDiningSet({ wood: theme.dining.wood, chair: theme.dining.chair, seats: 4 }), 6.3, 7.5);
  collide(5.45, 7.15, 6.55, 8.45);
  fan(4.8, 8.85);
  // 16 · Puja niche + crockery unit on the bedroom-2 side wall.
  place(makeCrockeryUnit(1.1, { tone: theme.wood }), 4.2, 9.415, Math.PI);
  place(makeMandir({ tone: theme.wood, width: 0.55, niche: true }), 5.05, 9.4, Math.PI);
  collide(3.65, 5.35, 9.15, 9.65);

  // 17 · Queen bed, headboard on the living wall, terracotta accent; 2 side tables.
  panel({ axis: 'z', at: 5.4, from: 0.2, to: 3.55, face: 1, color: a.master });
  place(makeBed(1.5, { duvet: theme.duvet.master, frame: theme.wood, headboard: theme.headboard.master }), 6.55, 1.85, Math.PI / 2);
  collide(5.45, 7.65, 1.0, 2.7);
  for (const z of [0.62, 3.08]) {
    const side = box({ x: 5.72, z, w: 0.45, d: 0.45, h: 0.5, color: 0xffffff, extra: wood() });
    real.push({ id: 'side_table_01', x: 5.72, z, rotY: Math.PI / 2, replaces: [side] });
  }
  // 19, 20 · Fan above the bed; AC facing the bed on the toilet wall.
  fan(6.9, 1.85);
  ac(8.45, 2.58, 3.51, Math.PI);
  curtains(2.2, 7.2, 0.16, 0);

  // 22 · Queen bed, headboard on the back wall (sage).
  panel({ axis: 'x', at: 11.5, from: 0.15, to: 3.45, face: -1, color: a.bed2 });
  place(makeBed(1.35, { duvet: theme.duvet.bed2, frame: theme.wood, headboard: theme.headboard.bed2 }), 1.8, 10.3, Math.PI);
  collide(1.08, 2.52, 9.2, 11.45);
  // 23 · 5.5 ft wardrobe on the door wall (desk left out for walking space).
  place(makeWardrobe(1.68, { tone: theme.wood }), 3.235, 10.35, -Math.PI / 2);
  collide(2.94, 3.53, 9.5, 11.2);
  // 25, 26 · Fan in the middle, AC above the headboard.
  fan(1.8, 9.75);
  ac(2.0, 2.58, 11.31, Math.PI);
  curtains(1.8, 0.16, 9.9, Math.PI / 2);

  // 27 · Double-door fridge by the kitchen's dining opening.
  place(ctx.fridge(), 3.0, 7.575, Math.PI);
  collide(2.6, 3.4, 7.2, 7.95);
  // 28 · Balcony: jhula towards the master, chairs towards the living room.
  place(makeSwing({ tone: theme.wood, cushion: a.master }), 7.3, -0.75, Math.PI);
  collide(6.6, 8.0, -1.1, -0.4);
  for (const x of [1.5, 2.6]) place(makeLoungeChair({ tone: a.living, wood: theme.wood, low: false }), x, -0.7, Math.PI);
  collide(1.1, 3.0, -1.1, -0.3);
  for (const x of [0.45, 8.55]) place(makePlanter({ pot: 0xb86a45 }), x, -1.15);
}

/** Flat B · Royal Navy and Gold: navy, emerald and brass. */
export function layoutB(ctx) {
  const { place, panel, collide, box, fan, ac, curtains, theme, wood } = ctx;
  const a = theme.accent;
  const gold = { color: 0xc9a44c, collide: false, extra: { metalness: 0.9, roughness: 0.28 } };
  // 9 · 65" TV on a 9 ft navy panel on the dining wall, with gold trim strips.
  panel({ axis: 'x', at: 5.5, from: 0.1, to: 3.7, face: -1, color: a.living });
  for (const x of [0.5, 3.3]) box({ x, z: 5.41, w: 0.03, d: 0.01, h: 2.6, ...gold });
  place(makeTvWall({ slats: false, console: theme.wood, width: 2.75 }), 1.9, 5.425, Math.PI);
  collide(0.5, 3.3, 4.95, 5.45);
  // 8 · 3-seater navy velvet sofa facing the TV, 3 ft in from the balcony door.
  place(makeSofa(theme.sofa, { pillows: theme.pillows, velvet: true }), 1.9, 1.4, 0);
  collide(0.7, 3.1, 0.94, 1.86);
  // 10 · Two emerald armchairs by the partition wall, facing the sofa.
  for (const z of [2.4, 3.6]) place(makeLoungeChair({ tone: a.dining, wood: theme.wood }), 4.7, z, -Math.PI / 2);
  collide(4.35, 5.05, 2.05, 3.95);
  // 11 · Marble coffee table + rug; 12 · fan above it; 13 · AC behind armchairs.
  place(makeCoffeeTable({ top: 'marble', base: theme.wood }), 1.9, 3.2);
  collide(1.4, 2.4, 2.9, 3.5);
  place(makeRug(2.6, 2.0, 0xc9d2e4), 1.9, 3.1, 0, 0.006);
  fan(1.4, 3.9); // off-centre: the crystal chandelier hangs in the POP tray
  ac(5.21, 2.35, 3.0, -Math.PI / 2);
  curtains(4.2, 2.7, 0.16, 0);
  curtains(2.6, 0.16, 2.7, Math.PI / 2);

  // 14 · Round marble 4-seater under a gold chandelier, emerald wall.
  panel({ axis: 'z', at: 9, from: 5.6, to: 8.3, face: -1, color: a.dining });
  place(makeDiningSet({ round: true, marble: true, wood: theme.wood, chair: theme.dining.chair }), 6.3, 7.4);
  collide(5.4, 7.2, 6.5, 8.3);
  place(makeChandelier(), 6.3, 7.4);
  // 15 · Fan by the bedroom-2 door; 16 · crockery + bar unit on the lobby wall.
  fan(4.8, 8.85); // away from the dining camera spot and the coffers
  place(makeCrockeryUnit(1.8, { tone: theme.wood }), 8.715, 6.9, -Math.PI / 2);
  collide(8.45, 8.93, 6.0, 7.8);
  // Foyer mirror panel.
  panel({ axis: 'x', at: 11.5, from: 6.1, to: 7.7, face: -1, y0: 0.3, y1: 2.4, material: decorMats.mirror });

  // 17 · King bed, headboard on the core wall (by the toilet), emerald + brass.
  panel({ axis: 'z', at: 9, from: 0.3, to: 3.4, face: -1, color: a.master });
  for (const z of [0.6, 3.1]) box({ x: 8.91, z, w: 0.01, d: 0.03, h: 2.6, ...gold });
  place(makeBed(1.6, { duvet: theme.duvet.master, frame: theme.wood, headboard: theme.headboard.master }), 7.8, 1.85, -Math.PI / 2);
  collide(6.7, 8.95, 0.95, 2.75);
  for (const z of [0.6, 3.1]) box({ x: 8.65, z, w: 0.45, d: 0.45, h: 0.5, color: 0xffffff, extra: wood() });
  // 19 · Wall TV over a slim dresser on the living-side wall; 20 · fan; 21 · AC.
  box({ x: 5.66, z: 1.85, w: 0.32, d: 1.2, h: 0.75, color: 0xffffff, extra: wood() });
  box({ x: 5.5, z: 1.85, w: 0.04, d: 1.0, h: 0.58, y: 1.2, color: 0x111111, collide: false });
  fan(7.2, 1.85, CEILING_H - 0.12); // hangs from the floating gold-trim panel
  ac(8.81, 2.58, 1.85, -Math.PI / 2);
  curtains(2.2, 7.2, 0.16, 0);

  // 22 · Queen bed, headboard on the door wall; powder-blue walls, white furniture.
  panel({ axis: 'x', at: 11.5, from: 0.15, to: 3.45, face: -1, color: a.bed2 });
  panel({ axis: 'z', at: 3.6, from: 9.2, to: 11.4, face: -1, color: a.bed2 });
  place(makeBed(1.5, { duvet: theme.duvet.bed2, frame: '#f2f0ec', headboard: theme.headboard.bed2 }), 2.455, 10.3, -Math.PI / 2);
  collide(1.4, 3.53, 9.5, 11.1);
  // 23 · 8 ft wardrobe on the kitchen wall (desk left out for walking space).
  place(makeWardrobe(2.44, { tone: '#f2f0ec', handle: decorMats.brass }), 1.35, 8.365, 0);
  collide(0.13, 2.57, 8.07, 8.66);
  fan(1.8, 9.9);
  ac(3.41, 2.58, 10.3, -Math.PI / 2);
  curtains(1.8, 0.16, 9.9, Math.PI / 2);

  // 27 · Fridge by the kitchen's dining opening (clear of the utility door).
  place(ctx.fridge(), 3.0, 7.575, Math.PI);
  collide(2.6, 3.4, 7.2, 7.95);
  // 28 · Balcony: grass mat + 2-seater outside the living room, planters + brass lamps outside the master.
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.35), new THREE.MeshStandardMaterial({ color: 0x5c8f3a, roughness: 1 }));
  mat.rotation.x = -Math.PI / 2;
  place(mat, 2.5, -0.75, 0, 0.008);
  const seat = place(makeSofa(theme.sofa, { pillows: [theme.pillows[0]], velvet: true }), 2.4, -0.55, Math.PI);
  seat.scale.set(0.6, 1, 0.85);
  collide(1.65, 3.15, -1.0, -0.1);
  for (const x of [6.4, 7.4, 8.4]) place(makePlanter({ pot: 0x2f3a46 }), x, -1.15);
  for (const x of [5.6, 8.7]) place(makeLamp(), x, -0.4);
}
