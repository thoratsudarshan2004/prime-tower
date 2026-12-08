import { TRENDS_2026 } from './themes2026.js';

// Colour schemes from "Flat Interior and Exterior Colour Scheme.xlsx".
// One theme per flat (A, B, C, D on every floor). Hex strings as in the sheet.
// The 2026 trend palettes (themes2026.js) recolour these themes; the flats
// always use them (the colour switch button was removed on request).

const freeze = (o) => Object.freeze(o);

const CLIENT_THEMES = freeze({
  A: freeze({
    name: 'Earthy Modern',
    // Camera for the master bedroom: the bed sits on the living-room wall.
    views: freeze({ bed1: freeze({ spawn: [8.55, 3.35], look: [5.6, 1.2] }) }),
    look: 'Sage, terracotta and warm oak',
    walls: '#F2EBDD',
    floor: '#ece6dc',
    accent: freeze({ living: '#8A9A7B', dining: '#C9A27E', master: '#C47A5A', bed2: '#A9B79A', bath: '#D8D2C6', bathStrip: '#8A9A7B' }),
    wood: '#B98A5A',
    sofa: '#d9cdb8',
    pillows: freeze(['#C47A5A', '#8A9A7B']),
    curtain: 0xeee6d6,
    duvet: freeze({ master: '#C47A5A', bed2: '#A9B79A' }),
    headboard: freeze({ master: '#b86f52', bed2: '#d8ccb6' }),
    dining: freeze({ wood: '#B98A5A', chair: '#c9a46c' }),
    kitchen: freeze({ base: '#6B7A4F', upper: '#f4efe6', top: 'quartz', tile: '#efe9dc', handle: 0x1d1d1f }),
  }),
  B: freeze({
    name: 'Royal Navy and Gold',
    look: 'Deep navy, emerald and brass',
    walls: '#F4F0E6',
    floor: '#f2f0ec',
    marbleFloor: true,
    accent: freeze({ living: '#1F3A5F', dining: '#2F5D50', master: '#2F5D50', bed2: '#A9C3D6', bath: '#E6E2DA', bathStrip: '#C9A44C' }),
    wood: '#5A3E2B',
    sofa: '#1F3A5F',
    pillows: freeze(['#C9A44C', '#2F5D50']),
    curtain: 0x2a3550,
    duvet: freeze({ master: '#e8e2d4', bed2: '#f4f6f8' }),
    headboard: freeze({ master: '#2F5D50', bed2: '#f4f4f2' }),
    dining: freeze({ wood: '#5A3E2B', chair: '#1F3A5F' }),
    kitchen: freeze({ base: '#1F3A5F', upper: '#1F3A5F', top: 'quartz', tile: '#f3f1ec', handle: 0xc9a44c }),
  }),
  C: freeze({
    name: 'Scandi Calm',
    // Camera for the master bedroom: the bed sits on the living-room wall.
    views: freeze({ bed1: freeze({ spawn: [8.55, 3.35], look: [5.6, 1.2] }) }),
    look: 'Bright whites, blush pink and pale wood',
    walls: '#F7F5F2',
    floor: '#efedea',
    accent: freeze({ living: '#D9D9D6', dining: '#E8C4B8', master: '#CBBFB2', bed2: '#BFD8C9', bath: '#E3E3E0', bathStrip: '#D6B48C' }),
    wood: '#D6B48C',
    sofa: '#e4ddd2',
    pillows: freeze(['#E8C4B8', '#BFD8C9']),
    curtain: 0xf4f1ec,
    duvet: freeze({ master: '#e9e4dc', bed2: '#BFD8C9' }),
    headboard: freeze({ master: '#CBBFB2', bed2: '#f4f4f2' }),
    dining: freeze({ wood: '#e2c9a4', chair: '#D6B48C' }),
    kitchen: freeze({ base: '#fbfbf9', upper: '#fbfbf9', top: 'quartz', tile: '#f6f6f4', handle: null, openShelf: true }),
  }),
  D: freeze({
    name: 'Indian Contemporary',
    look: 'Mustard, teal and teak with jaali details',
    walls: '#F5EBD9',
    floor: '#eee4d4',
    accent: freeze({ living: '#D9A441', dining: '#2E6E73', master: '#2E6E73', bed2: '#E3B7A0', bath: '#D9CBB3', bathStrip: '#2E6E73' }),
    wood: '#8B5A2B',
    sofa: '#2E6E73',
    pillows: freeze(['#B5523B', '#D9A441']),
    curtain: 0xe9c9a8,
    duvet: freeze({ master: '#B5523B', bed2: '#E3B7A0' }),
    headboard: freeze({ master: '#2E6E73', bed2: '#8B5A2B' }),
    dining: freeze({ wood: '#7a4a24', chair: '#7a4a24' }),
    kitchen: freeze({ base: '#8B5A2B', upper: '#8B5A2B', top: 'granite', tile: '#f1e6d2', handle: 0xc9a35f, teak: true }),
  }),
});

/** Exterior sheet: one finish per part of the building. */
export const EXTERIOR = freeze({
  walls: 0xede6da,
  bands: 0x3a3e44,
  louvers: 0xa0693b,
  stilt: 0x8c8478,
  railing: 0x7fb8c9,
  lighting: 0xffd08a,
});

export const WINGS = Object.freeze(['A', 'B', 'C', 'D']);

function withTrend(wing) {
  const base = CLIENT_THEMES[wing];
  const trend = TRENDS_2026[wing];
  return freeze({ ...base, ...trend, kitchen: freeze({ ...base.kitchen, ...trend.kitchen }) });
}

// The flats use the 2026 trend colours over the client sheet's themes
// (the sheet still supplies everything the trend does not change).
export const THEMES = freeze(Object.fromEntries(WINGS.map((w) => [w, withTrend(w)])));

export function themeFor(wing) {
  return THEMES[wing] ?? THEMES.A;
}
