// Project data from the real blueprint (drawings A-101 / A-201, G-101): stilt
// parking + 9 residential floors, 4 × 2BHK flats (A, B, C, D) per floor
// around a central lift lobby. Availability is still a placeholder.
export const PROJECT = Object.freeze({
  developer: 'Skyline Realities',
  name: 'Prime',
  nameItalic: 'Tower',
  signText: 'PRIME TOWER',
  tagline: 'Road-facing 2 BHK residency · Stilt + 9 floors',
  location: 'Near Podar School, Kathora Road, Amravati',
});

/** Sales contact: WhatsApp needs country code + number, no '+'. */
export const CONTACT = Object.freeze({
  whatsapp: '919356919179',
  phone: '+919356919179',
});

export const FLOORS = 9;
export const UNITS_PER_FLOOR = 4;

// Flats A + B face the garden (north); C + D face the main road (south).
const WINGS = Object.freeze([
  Object.freeze({ letter: 'A', facing: 'North · garden' }),
  Object.freeze({ letter: 'B', facing: 'North · garden' }),
  Object.freeze({ letter: 'C', facing: 'South · main road' }),
  Object.freeze({ letter: 'D', facing: 'South · main road' }),
]);
const FLAT_TYPE = '2 BHK';
const CARPET_SQFT = 1020;
const SUPER_SQFT = 1400;

export const STATUS_COLORS = Object.freeze({ available: 0x2ecc71, booked: 0xf1c40f, sold: 0xe74c3c });
export const STATUS_LABELS = Object.freeze({ available: 'Available', booked: 'Booked', sold: 'Sold' });

function statusFor(floor, unit) {
  const n = (floor * 7 + unit * 3) % 10;
  if (n < 6) return 'available';
  if (n < 8) return 'booked';
  return 'sold';
}

export const FLATS = Object.freeze(
  Array.from({ length: FLOORS * UNITS_PER_FLOOR }, (_, i) => {
    const floor = Math.floor(i / UNITS_PER_FLOOR) + 1;
    const unit = (i % UNITS_PER_FLOOR) + 1;
    const wing = WINGS[unit - 1];
    return Object.freeze({
      id: `${floor}0${unit}`,
      floor,
      unit,
      wing: wing.letter,
      type: FLAT_TYPE,
      area: CARPET_SQFT,
      superArea: SUPER_SQFT,
      facing: wing.facing,
      status: statusFor(floor, unit),
    });
  }),
);

const FLAT_ID_PATTERN = /^\d{3,4}$/;

export function findFlat(rawId) {
  const id = String(rawId ?? '').trim();
  if (!FLAT_ID_PATTERN.test(id)) return null;
  return FLATS.find((f) => f.id === id) ?? null;
}

export function flatAt(floor, unit) {
  return FLATS.find((f) => f.floor === floor && f.unit === unit) ?? null;
}

// Photoreal 360° renders (Blender Cycles, built by blender/*.py) per room.
// Rooms not listed fall back to the live 3D view.
export const RENDERS_360 = Object.freeze({});

export function ordinal(n) {
  const teen = n % 100 > 10 && n % 100 < 14;
  const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${suffix}`;
}
