// 2026 trend palettes, one per flat, built from this year's "colour of the
// year" picks: Pantone Cloud Dancer (soft white), Benjamin Moore Silhouette
// (espresso-charcoal), Sherwin-Williams Universal Khaki (midtone tan), Behr
// Hidden Gem (smoky jade), Valspar Warm Eucalyptus and Glidden Warm
// Mahogany. Hex values are close matches, not official swatches.
// Only colours change: layouts, POP and furniture stay as the client sheets.

const freeze = (o) => Object.freeze(o);

export const TRENDS_2026 = freeze({
  A: freeze({
    name: 'Cloud Dancer & Mocha',
    look: 'Soft cloud-white, espresso mocha, khaki and warm oak',
    walls: '#F0EEE9',
    floor: '#e9e4dc',
    accent: freeze({ living: '#4B3F38', dining: '#B7A27F', master: '#8C6A55', bed2: '#C9B9A3', bath: '#DCD6CC', bathStrip: '#4B3F38' }),
    wood: '#A87B54',
    sofa: '#E7DFD3',
    pillows: freeze(['#8C6A55', '#B7A27F']),
    curtain: 0xede7dc,
    duvet: freeze({ master: '#E9E2D6', bed2: '#C9B9A3' }),
    headboard: freeze({ master: '#6E5444', bed2: '#DCCFBC' }),
    dining: freeze({ wood: '#7A5A43', chair: '#D8CBB8' }),
    kitchen: freeze({ base: '#4B3F38', upper: '#F0EEE9', tile: '#ECE7DF', handle: 0xb08d57 }),
  }),
  B: freeze({
    name: 'Hidden Gem Jade & Brass',
    look: 'Smoky jade, brass and dark walnut on white marble',
    walls: '#F2F0EA',
    accent: freeze({ living: '#3F5F5A', dining: '#6E8B84', master: '#3F5F5A', bed2: '#A8BDB6', bath: '#E4E1DA', bathStrip: '#C9A44C' }),
    wood: '#5C3F2E',
    sofa: '#3F5F5A',
    pillows: freeze(['#C9A44C', '#D9C7B0']),
    curtain: 0xd9d2c3,
    duvet: freeze({ master: '#EEE8DC', bed2: '#F3F1EC' }),
    headboard: freeze({ master: '#2F4A46', bed2: '#E7E2D8' }),
    dining: freeze({ wood: '#5C3F2E', chair: '#3F5F5A' }),
    kitchen: freeze({ base: '#3F5F5A', upper: '#F2F0EA', tile: '#F1EEE8', handle: 0xc9a44c }),
  }),
  C: freeze({
    name: 'Warm Eucalyptus Japandi',
    look: 'Eucalyptus green, linen and pale ash wood',
    walls: '#F5F3EE',
    floor: '#ECE8E1',
    accent: freeze({ living: '#9AA58C', dining: '#D9CBB6', master: '#B9C1A8', bed2: '#E3D5C3', bath: '#E5E3DE', bathStrip: '#9AA58C' }),
    wood: '#CDAE86',
    sofa: '#E6DED2',
    pillows: freeze(['#9AA58C', '#C9A98A']),
    curtain: 0xf2eee6,
    duvet: freeze({ master: '#ECE6DB', bed2: '#B9C1A8' }),
    headboard: freeze({ master: '#C9B9A2', bed2: '#F1EEE8' }),
    dining: freeze({ wood: '#D8BE98', chair: '#9AA58C' }),
    kitchen: freeze({ base: '#9AA58C', upper: '#F5F3EE', tile: '#F2F0EB' }),
  }),
  D: freeze({
    name: 'Warm Mahogany & Ochre',
    look: 'Mahogany, ochre, terracotta and khaki with teak',
    walls: '#F3EADB',
    floor: '#ECE2D2',
    accent: freeze({ living: '#C58B3A', dining: '#7A3B2E', master: '#7A3B2E', bed2: '#D9A88E', bath: '#DCCFB8', bathStrip: '#7A3B2E' }),
    wood: '#7A4A2C',
    sofa: '#B8A68A',
    pillows: freeze(['#B5523B', '#C58B3A']),
    curtain: 0xe4cfaf,
    duvet: freeze({ master: '#B5523B', bed2: '#E8C9B3' }),
    headboard: freeze({ master: '#7A3B2E', bed2: '#7A4A2C' }),
    dining: freeze({ wood: '#6B3A26', chair: '#7A3B2E' }),
    kitchen: freeze({ base: '#7A3B2E', upper: '#F3EADB', tile: '#F0E5D3' }),
  }),
});
