// Emberfin Cove — shared data: species, locations, tackle shop, palettes.
// Everything the world and renderer agree on lives here so the source
// outline reads like the game's design sheet.

export const W = 1280;
export const H = 720;
export const WATER_Y = 318;          // surface line of the cove
export const PIER_X = 292;           // end of the wooden pier
export const DECK_Y = 352;           // pier deck height
export const ANGLER = { x: 238, y: DECK_Y };
export const DAY_SECONDS = 360;      // one fishing day, 16:00 -> 20:00
export const DAY_GOAL = 320;         // coins of catch value to "win" a day

// Eight original species. depth: 0 surface .. 1 abyss. fight: how hard it
// pulls during the reel-in. value: coins per kilogram.
export const SPECIES = [
  { id: 'minnow',   name: 'Ember Minnow',    rarity: 'Common',    depth: 0.12, fight: 0.35, kg: [0.1, 0.5],  value: 14,  body: '#ffb35c', belly: '#ffe3b3', fin: '#ff7a45', spots: '#e85d2a', len: 46 },
  { id: 'perch',    name: 'Coral Perch',     rarity: 'Common',    depth: 0.30, fight: 0.55, kg: [0.4, 1.6],  value: 22,  body: '#ff8fa3', belly: '#ffd9de', fin: '#e75480', spots: '#c73e63', len: 74 },
  { id: 'snapper',  name: 'Pearl Snapper',   rarity: 'Uncommon',  depth: 0.45, fight: 0.75, kg: [0.8, 3.2],  value: 34,  body: '#f2e6c9', belly: '#fffaf0', fin: '#d9b26a', spots: '#b98a3e', len: 96 },
  { id: 'trout',    name: 'Velvet Trout',    rarity: 'Uncommon',  depth: 0.38, fight: 0.85, kg: [0.7, 2.8],  value: 40,  body: '#7a5fa8', belly: '#cdbcf0', fin: '#4c3575', spots: '#ffd166', len: 92 },
  { id: 'catfish',  name: 'Dusk Catfish',    rarity: 'Rare',      depth: 0.72, fight: 1.05, kg: [1.5, 6.0],  value: 48,  body: '#3e5c76', belly: '#9db8cc', fin: '#22384c', spots: '#748cab', len: 128 },
  { id: 'eel',      name: 'Glass Eel',       rarity: 'Rare',      depth: 0.60, fight: 0.95, kg: [0.5, 2.0],  value: 72,  body: '#a8e6e0', belly: '#eafffb', fin: '#4fb8ad', spots: '#2a8f84', len: 118 },
  { id: 'lantern',  name: 'Abyss Lanternfish', rarity: 'Epic',    depth: 0.92, fight: 1.20, kg: [1.0, 4.5],  value: 110, body: '#1d3557', belly: '#457b9d', fin: '#0f2238', spots: '#ffe66d', len: 110 },
  { id: 'emberfin', name: 'Golden Emberfin', rarity: 'Legendary', depth: 0.55, fight: 1.45, kg: [2.0, 8.0],  value: 160, body: '#ffc300', belly: '#fff3b0', fin: '#ff8500', spots: '#e85d04', len: 142 },
];

export const RARITY_COLOR = {
  Common: '#b8c4ce', Uncommon: '#7be0a3', Rare: '#6ec6ff',
  Epic: '#c792ff', Legendary: '#ffd166',
};

// Three fishing spots, each with its own sky/water palette and species bias.
export const LOCATIONS = [
  {
    id: 'cove', name: 'Emberfin Cove', unlock: 0,
    blurb: 'Sunset water, warm and generous.',
    sky: ['#2b1055', '#7597de', '#ff9a5a', '#ffd194'], sun: '#fff3b0', sunGlow: '#ffb35c',
    water: ['#1b7f8e', '#0d5a6e', '#07384a'], deep: '#04222e',
    hill: '#3a2a5e', hillFar: '#5b4a8a', pier: '#6b4632', pierTop: '#8a5f43',
    bias: { minnow: 3, perch: 3, snapper: 2, trout: 2, catfish: 1, eel: 1, lantern: 0.4, emberfin: 0.5 },
  },
  {
    id: 'reef', name: 'Coral Reef Shallows', unlock: 150,
    blurb: 'Bright shallows over coral gardens.',
    sky: ['#3a86ff', '#7fc8f8', '#cdeffd', '#fef9c3'], sun: '#ffffff', sunGlow: '#fef08a',
    water: ['#2ec4b6', '#15919b', '#0a5c6e'], deep: '#063f4d',
    hill: '#2a7f62', hillFar: '#57a773', pier: '#7a5238', pierTop: '#9c6f4c',
    bias: { minnow: 2, perch: 4, snapper: 3, trout: 1, catfish: 0.6, eel: 2, lantern: 0.2, emberfin: 0.6 },
  },
  {
    id: 'moon', name: 'Moonlit Pier', unlock: 400,
    blurb: 'Night water. The lanternfish rise.',
    sky: ['#050816', '#101b3c', '#24365e', '#3d5a80'], sun: '#f4f6fb', sunGlow: '#bcd3ff',
    water: ['#14506e', '#0b3550', '#051e30'], deep: '#03121f',
    hill: '#0d1b2e', hillFar: '#1b2f4a', pier: '#4a3226', pierTop: '#63452f',
    bias: { minnow: 1, perch: 1, snapper: 1.4, trout: 2.4, catfish: 2.6, eel: 2.2, lantern: 3.2, emberfin: 0.8 },
  },
];

// Tackle shop: rods calm the tension meter, bait shifts rarity, line
// forgives a maxed-out tension spike.
export const SHOP = [
  { id: 'rod1', kind: 'rod',  tier: 1, name: 'Bamboo Rod',     price: 90,  desc: 'Longer casts, steadier tension.' },
  { id: 'rod2', kind: 'rod',  tier: 2, name: 'Emberglass Rod', price: 260, desc: 'Feather-light. Rare fish feel close.' },
  { id: 'bait1', kind: 'bait', tier: 1, name: 'Glow Shrimp',   price: 70,  desc: 'Uncommon fish bite far more often.' },
  { id: 'bait2', kind: 'bait', tier: 2, name: 'Golden Lure',   price: 220, desc: 'Epic and Legendary fish take notice.' },
  { id: 'line1', kind: 'line', tier: 1, name: 'Braided Line',  price: 80,  desc: 'Survives one tension spike per fight.' },
  { id: 'line2', kind: 'line', tier: 2, name: 'Moon-silk Line', price: 240, desc: 'Survives two spikes. Nearly unbreakable.' },
];

export const ROD_NAMES = ['Driftwood Rod', 'Bamboo Rod', 'Emberglass Rod'];
export const BAIT_NAMES = ['Garden Worms', 'Glow Shrimp', 'Golden Lure'];
export const LINE_NAMES = ['Cotton Line', 'Braided Line', 'Moon-silk Line'];

// Deterministic RNG so screenshots and the self-test are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, salt = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function clockLabel(dayT) {
  const mins = 16 * 60 + Math.floor(clamp(dayT, 0, 1) * 240);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}
