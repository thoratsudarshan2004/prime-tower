import * as THREE from 'three';
import { CEILING_H } from './dims.js';
import { makeSofa, makeCoffeeTable, makeRug, makeTvWall, makeBed, makeDiningSet, makeCurtains } from './props.js';
import {
  makeWardrobe, makeDesk, makeBookshelf, makeCrockeryUnit, makeMandir, makeSwing,
  makeLoungeChair, makeBunkBed, makeSingleBed, makeDressingTable, makeBistroSet,
  makePlanter, makeJaali, makeUrli, makeDiya, decorMats,
} from './decor.js';

// Road-side flats from "Flat Furniture Layout List.xlsx", in flat-A
// coordinates. Wall names map as described in layoutsGarden.js.

// Undersides of flat C's floating POP panels (popDesigns.js popC: 78 mm
// shadow-gap board, master panel 120 mm below it, clouds 100 mm below it).
const C_POP_LOW = CEILING_H - 0.078;
const C_PANEL_Y = C_POP_LOW - 0.12;
const C_CLOUD_Y = C_POP_LOW - 0.1;


/** Flat C · Scandi Calm: bright whites, blush pink and pale wood. */
export function layoutC(ctx) {
  const { place, panel, collide, box, fan, ac, curtains, theme, wood } = ctx;
  const a = theme.accent;
  // 8 · 3-seater linen sofa on the window wall; double curtains for road noise.
  place(makeSofa(theme.sofa, { pillows: theme.pillows }), 0.66, 2.75, Math.PI / 2);
  collide(0.2, 1.125, 1.55, 3.95);
  curtains(2.6, 0.16, 2.7, Math.PI / 2);
  place(makeCurtains(2.9, 2.3, 0x9a9e9f), 0.11, 2.7, Math.PI / 2);
  curtains(4.2, 2.7, 0.16, 0);
  place(makeCurtains(4.5, 2.3, 0x9a9e9f), 2.7, 0.11, 0);
  // 9 · Pale-wood TV unit on a light-grey wall opposite the sofa.
  panel({ axis: 'z', at: 5.4, from: 0.3, to: 5.2, face: -1, color: a.living });
  place(makeTvWall({ slats: false, console: theme.wood, width: 2.4 }), 5.325, 2.75, -Math.PI / 2);
  collide(4.85, 5.35, 1.55, 3.95);
  // 10 · Two lounge chairs at the sofa ends, facing each other.
  place(makeLoungeChair({ tone: '#e9e4dc', wood: theme.wood }), 1.5, 0.75, 0);
  place(makeLoungeChair({ tone: '#e9e4dc', wood: theme.wood }), 1.5, 4.7, Math.PI);
  collide(1.15, 1.85, 0.4, 1.1);
  collide(1.15, 1.85, 4.35, 5.05);
  // 11 · Round coffee table + rug in the middle; 14 · fan above it.
  place(makeCoffeeTable({ round: true, top: 'wood', base: theme.wood }), 2.4, 2.75);
  collide(2.0, 2.8, 2.35, 3.15);
  place(makeRug(2.4, 2.4, 0xf1ece4), 2.4, 2.75, 0, 0.006);
  fan(2.4, 2.75);
  // 12 · Bookshelf on the dining wall behind the sofa; 15 · AC above it.
  place(makeBookshelf(1.3, 2.0, { tone: theme.wood }), 0.75, 5.25, Math.PI);
  collide(0.1, 1.4, 5.07, 5.43);
  ac(0.75, 2.45, 5.31, Math.PI);

  // 16 · White 4-seater (keeps the walkway free); 19 · fan above; blush wall.
  panel({ axis: 'z', at: 9, from: 5.6, to: 8.3, face: -1, color: a.dining });
  place(makeDiningSet({ seats: 4, wood: '#efe9df', chair: theme.dining.chair }), 6.4, 7.6);
  collide(5.55, 7.25, 6.65, 8.55);
  fan(4.8, 8.85); // off the table: the linear pendant hangs over it
  // 17 · Fridge inside the kitchen by its dining opening (as in A and D):
  // the 0.65 m wall between the kitchen and bed-2 doors is too narrow for it.
  place(ctx.fridge(), 3.0, 7.575, Math.PI);
  collide(2.6, 3.4, 7.2, 7.95);
  // 18 · Crockery unit + round mirror on the lobby wall.
  place(makeCrockeryUnit(1.3, { tone: theme.wood, handle: decorMats.white }), 8.715, 7.0, -Math.PI / 2);
  collide(8.45, 8.93, 6.3, 7.7);
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), decorMats.mirror);
  place(mirror, 8.9, 8.05, -Math.PI / 2, 1.55);

  // 20 · Queen bed, headboard on the living wall: greige wall + wooden slats.
  panel({ axis: 'z', at: 5.4, from: 0.2, to: 3.55, face: 1, color: a.master });
  for (let z = 0.95; z <= 2.75; z += 0.12) box({ x: 5.5, z, w: 0.03, d: 0.06, h: 2.4, color: 0xffffff, collide: false, extra: wood() });
  place(makeBed(1.5, { duvet: theme.duvet.master, frame: theme.wood, headboard: theme.headboard.master }), 6.6, 1.85, Math.PI / 2);
  collide(5.45, 7.7, 1.0, 2.7);
  for (const z of [0.62, 3.08]) box({ x: 5.75, z, w: 0.45, d: 0.45, h: 0.5, color: 0xffffff, extra: wood() });
  // 21 · Wall TV on the toilet wall (not facing the bed); 23 · fan + AC over the window.
  box({ x: 8.55, z: 3.6, w: 0.68, d: 0.03, h: 0.4, y: 1.25, color: 0x111111, collide: false });
  fan(7.0, 1.85, C_PANEL_Y); // hangs from the floating panel
  ac(7.2, 2.62, 0.19, 0);
  curtains(2.2, 7.2, 0.16, 0);

  // 24 · Bunk bed on the back wall (mint); 25 · 6 ft desk under the window.
  panel({ axis: 'x', at: 11.5, from: 0.15, to: 3.45, face: -1, color: a.bed2 });
  place(makeBunkBed({ duvet: a.bed2 }), 1.3, 10.92, Math.PI); // ladder faces the room
  collide(0.27, 2.33, 10.4, 11.45);
  place(makeDesk(1.2, { tone: theme.wood, chair: a.bed2 }), 0.375, 9.75, Math.PI / 2);
  collide(0.075, 1.15, 9.15, 10.35);
  // 26 · Wardrobe by the door; 27 · fan in the middle, AC beside the wardrobe.
  place(makeWardrobe(1.68, { tone: '#f2f0ec', handle: decorMats.white }), 3.235, 10.35, -Math.PI / 2);
  collide(2.94, 3.53, 9.5, 11.2);
  fan(1.8, 9.75, C_CLOUD_Y); // hangs from the centre cloud
  ac(2.4, 2.58, 11.31, Math.PI);
  curtains(1.8, 0.16, 9.9, Math.PI / 2);

  // 28 · Balcony: bistro set and a green screen of planters towards the road.
  place(makeBistroSet({ chair: theme.wood }), 2.4, -0.68);
  collide(1.6, 3.2, -1.03, -0.33);
  for (let x = 0.45; x <= 8.6; x += 1.35) place(makePlanter({ pot: 0xf2f0ec }), x, -1.26);
}

/** Flat D · Indian Contemporary: mustard, teal and teak with jaali. */
export function layoutD(ctx) {
  const { place, panel, collide, box, fan, ac, curtains, theme, wood } = ctx;
  const a = theme.accent;
  // 8 · 3+2 teal sofa set: 3-seater on the window wall, 2-seater on the dining wall.
  place(makeSofa(theme.sofa, { pillows: theme.pillows }), 0.66, 2.75, Math.PI / 2);
  collide(0.2, 1.125, 1.55, 3.95);
  const two = place(makeSofa(theme.sofa, { pillows: theme.pillows }), 2.3, 4.97, Math.PI);
  two.scale.x = 0.67;
  collide(1.45, 3.15, 4.5, 5.43);
  // 9 · Teak TV unit with jaali screens on a mustard accent wall.
  panel({ axis: 'z', at: 5.4, from: 0.3, to: 5.2, face: -1, color: a.living });
  place(makeTvWall({ slats: false, console: theme.wood, width: 2.4 }), 5.325, 2.75, -Math.PI / 2);
  for (const z of [1.05, 4.45]) place(makeJaali(0.8, 2.4, { tone: theme.wood }), 5.3, z, -Math.PI / 2);
  collide(4.85, 5.35, 0.6, 4.9);
  // 10 · Wooden coffee table + dhurrie; 12 · chandelier-style fan; 13 · AC.
  place(makeCoffeeTable({ top: 'wood', base: theme.wood }), 2.4, 2.75, Math.PI / 2);
  collide(2.1, 2.7, 2.25, 3.25);
  const rug = place(makeRug(2.8, 2.0, 0xe9b87a), 2.4, 2.75, 0, 0.006);
  rug.rotation.z = Math.PI / 2;
  fan(2.7, 1.3); // beside the back-lit jaali square, not through it
  ac(0.19, 2.62, 4.6, Math.PI / 2);
  curtains(2.6, 0.16, 2.7, Math.PI / 2);
  curtains(4.2, 2.7, 0.16, 0);

  // 14 · Sheesham 4-seater (keeps the walkway free); 17 · fan above; teal wall.
  panel({ axis: 'z', at: 9, from: 5.6, to: 7.3, face: -1, color: a.dining });
  place(makeDiningSet({ seats: 4, wood: theme.dining.wood, chair: theme.pillows[0] }), 6.3, 7.5);
  collide(5.45, 7.15, 6.55, 8.45);
  fan(4.8, 8.85); // off the table: the jaali ceiling + chandelier sit over it
  // 15 · Mandir unit on the lobby wall near the foyer.
  place(makeMandir({ tone: theme.wood, width: 0.9 }), 8.7, 7.85, -Math.PI / 2);
  collide(8.45, 8.93, 7.4, 8.3);
  // 16 · Crockery unit on the bedroom-2 side wall, brass urli in the foyer.
  place(makeCrockeryUnit(1.6, { tone: theme.wood }), 4.45, 9.415, Math.PI);
  collide(3.65, 5.3, 9.2, 9.65);
  box({ x: 6.4, z: 11.15, w: 0.6, d: 0.45, h: 0.45, color: 0xffffff, extra: wood() });
  place(makeUrli(), 6.4, 11.15, 0, 0.45);

  // 18 · Carved king bed, headboard on the core wall (by the toilet), teal wall.
  panel({ axis: 'z', at: 9, from: 0.3, to: 3.4, face: -1, color: a.master });
  for (const z of [0.55, 3.15]) box({ x: 8.9, z, w: 0.04, d: 0.12, h: 2.5, color: 0xffffff, collide: false, extra: wood() });
  box({ x: 8.9, z: 1.85, w: 0.04, d: 2.72, h: 0.12, y: 2.45, color: 0xffffff, collide: false, extra: wood() });
  place(makeBed(1.6, { duvet: theme.duvet.master, frame: theme.wood, headboard: theme.headboard.master }), 7.8, 1.85, -Math.PI / 2);
  collide(6.7, 8.95, 0.95, 2.75);
  // 19 · Clothes go in the dress-area wardrobe; 20 · dressing table near the window.
  place(makeDressingTable({ tone: theme.wood }), 5.69, 0.6, Math.PI / 2);
  collide(5.45, 6.05, 0.15, 1.05);
  // 21 · Fan in front of the bed, AC above the headboard.
  fan(7.6, 1.85);
  ac(8.81, 2.78, 1.85, -Math.PI / 2);
  curtains(2.2, 7.2, 0.16, 0);

  // 23 · Single bed on the window wall; block-print curtains; peach wall.
  panel({ axis: 'x', at: 11.5, from: 0.15, to: 3.45, face: -1, color: a.bed2 });
  place(makeSingleBed({ tone: theme.wood, duvet: a.bed2 }), 0.72, 10.4, Math.PI); // clear of the curtains
  collide(0.22, 1.225, 9.4, 11.45);
  place(makeCurtains(1.8, 2.3, 0xe9a979), 0.16, 9.9, Math.PI / 2);
  // 25 · Teak study table on the back wall; 26 · wardrobe by the door, fan, AC.
  place(makeDesk(1.2, { tone: theme.wood, chair: theme.accent.master }), 2.2, 11.125, Math.PI);
  collide(1.6, 2.8, 10.55, 11.45);
  place(makeWardrobe(1.4, { tone: theme.wood, handle: decorMats.brass }), 3.235, 10.0, -Math.PI / 2);
  collide(2.94, 3.53, 9.3, 10.7);
  fan(1.8, 9.9);
  ac(2.2, 2.58, 11.31, Math.PI);

  // 27 · Fridge by the kitchen's dining opening.
  place(ctx.fridge(), 3.0, 7.575, Math.PI);
  collide(2.6, 3.4, 7.2, 7.95);
  // 28 · Balcony: jhula towards the master, tulsi planter towards the living, diyas.
  place(makeSwing({ tone: theme.wood, cushion: theme.pillows[1] }), 7.3, -0.75, Math.PI);
  collide(6.6, 8.0, -1.1, -0.4);
  place(makePlanter({ tulsi: true, pot: 0xb5523b }), 1.2, -0.75);
  collide(0.95, 1.45, -1.0, -0.5);
  for (const x of [0.75, 1.65]) place(makeDiya(), x, -0.75);
}
