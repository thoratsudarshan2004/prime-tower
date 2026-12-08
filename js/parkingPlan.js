// Stilt floor plan from drawing G-101 (ground floor · stilt parking), fitted
// to the 22 × 23 m tower on the 30 × 35 m plot. World metres: x across the
// plot (IN gate on the -x side), z towards the main road (+z).
//
//   |x| 2.0 .. 8.0   one-way aisle, 6 m (left in to the rear, right out)
//   |x| 8.6 .. 13.1  stack-parking bays, 2-level hydraulic lift per bay
//   z  -13 .. -9.5   rear lane behind the meter + pump room
//   |x| < 2.4, z 6 .. 12.5  portico + drop-off in front of the lobby
//
// Pure data, so the tower, the site and player mode share one layout.

/** Stilt clear height: 4.2 m so a 2-level stack lift fits under the slab. */
export const STILT_HEIGHT = 4.2;
/** Floor-to-floor height of the residential floors. */
export const FLOOR_HEIGHT = 3;

export const STILT_COLUMNS = Object.freeze({
  xs: Object.freeze([-11, -8.3, -2, 2, 8.3, 11]),
  zs: Object.freeze([-11.5, -5.75, 0, 5.75, 11.5]),
  size: 0.55,
});

export const AISLE = Object.freeze({ inner: 2, outer: 8 });
export const BAY = Object.freeze({ x0: 8.6, x1: 13.1, w: 2.5 });
/** Bay centres along z, rear to front; two bays between each pair of columns. */
const SLOT_Z = Object.freeze([-13.125, -9.875, -7.375, -4.125, -1.625, 1.625, 4.125, 7.375, 9.875, 13.125, 15.625]);
const BAYS_PER_SIDE = 9;
const EV_BAYS = Object.freeze(new Set([1, 2, 10, 11]));

/** Flats parked in bay n (1..18): lower and upper deck of the stack lift. */
function flatsFor(n) {
  const k = (n - 1) * 2;
  const id = (i) => `${Math.floor(i / 4) + 1}0${(i % 4) + 1}`;
  return Object.freeze([id(k), id(k + 1)]);
}

/** P1-P9 on the left (-x), P10-P18 on the right (+x), rear to front. */
export const BAYS = Object.freeze(
  [-1, 1].flatMap((side, s) => SLOT_Z.slice(0, BAYS_PER_SIDE).map((z, i) => {
    const n = s * BAYS_PER_SIDE + i + 1;
    return Object.freeze({
      n,
      label: `P${n}`,
      side,
      x: side * (BAY.x0 + BAY.x1) / 2,
      z,
      ev: EV_BAYS.has(n),
      flats: flatsFor(n),
    });
  })),
);

/** Two visitor bays at the front left; DG + transformer at the front right. */
export const VISITOR_BAYS = Object.freeze(SLOT_Z.slice(BAYS_PER_SIDE).map((z, i) => Object.freeze({
  label: `VISITOR ${i + 1}`, x: -(BAY.x0 + BAY.x1) / 2, z, parked: i === 0,
})));
export const DG_YARD = Object.freeze({ x: (BAY.x0 + BAY.x1) / 2, z: 14.4, w: 4.2, d: 4.6 });

/** 2-wheeler racks in the two rear corners (8 bikes each). */
export const TWO_WHEELER = Object.freeze([-1, 1].map((side) => Object.freeze({ side, x0: 8.9, x1: 14.4, z: -15.9 })));

export const PORTICO = Object.freeze({ halfW: 2.4, z0: 6, z1: 12.5, h: 3.6 });
export const METER_ROOM = Object.freeze({ z0: -9.5, z1: -6.2 });

/** Front boundary: IN gate on the left, OUT gate on the right (|x| 2.5..8.5). */
export const GATES = Object.freeze({ inner: 2.5, outer: 8.5, barrierZ: 16.4 });
export const GUARD_ROOM = Object.freeze({ x: -1.25, z: 15.9, w: 2.1, d: 2.3 });
export const NAME_WALL = Object.freeze({ x: 0.9, w: 2.4, h: 1.6 });
