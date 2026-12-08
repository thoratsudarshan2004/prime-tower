// Where the four flats sit on a floor plate. Every flat is built in flat-A
// plan coordinates; flat n is flat A turned / mirrored by SIDES[n - 1]:
// site point (x, z) = (sx * (HALF_W - fx), sz * (FLAT_D - fz)).

export const HALF_W = 11;
export const FLAT_D = 11.5;
/** Unit 1..4 = A, B, C, D: x sign (west / east) and z sign (garden / road). */
export const SIDES = Object.freeze([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(Object.freeze));

/**
 * Puts a site-coordinate group (town, plot) into flat-A plan coordinates as
 * seen from flat `unit`. Returns true when that view is mirrored (B, C).
 */
export function siteToFlat(group, unit) {
  const [sx, sz] = SIDES[unit - 1] ?? SIDES[0];
  group.scale.set(-sx, 1, -sz);
  group.position.x = HALF_W;
  group.position.z = FLAT_D;
  return sx * sz < 0;
}
