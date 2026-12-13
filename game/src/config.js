// Emberfin Cove — static data: canvas geometry, species, fishing spots,
// shop stock and the small deterministic helpers every module shares.
// No libraries, no network: everything the game draws or plays is made
// from the numbers in this file plus code.

export const W = 1280;
export const H = 720;
export const WATER_Y = 318; // where the surface line sits
export const PIER_Y = 352; // deck height of the wooden pier
export const PIER_END_X = 292; // the pier reaches this far into the water
export const ANGLER_X = 238; // where the angler stands
export const ROD_BASE = { x: 252, y: 268 }; // hands / reel position

export const DAY_SECONDS = 360; // one fishing day, 16:00 to 20:00
export const DAY_GOAL = 320; // coins of catch value to beat before dusk
export const START_COINS = 40;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// mulberry32: tiny seeded RNG so ?seed= and the screenshot scenes are stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Deterministic 0..1 hash for decoration (stars, kelp, coral) that must not
// consume the gameplay RNG stream.
export function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// dayT 0..1 maps onto the clock 16:00 -> 20:00.
export function clockLabel(dayT) {
  const mins = 16 * 60 + Math.floor(clamp(dayT, 0, 1) * 240);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const RARITY_COLORS = {
  Common: '#b8c4ce',
  Uncommon: '#7be0a3',
  Rare: '#6ec6ff',
  Epic: '#c792ff',
  Legendary: '#ffd166',
};

// depth: 0 hugs the surface, 1 hugs the seabed. fight scales the tension
// battle. len is the drawn length in pixels at full size.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow', rarity: 'Common', depth: 0.12, fight: 0.35,
    kg: [0.1, 0.5], coinsPerKg: 14, len: 46,
    body: '#ffb35c', belly: '#ffe3b3', fin: '#ff7a45', spots: '#e85d2a' },
  { id: 'perch', name: 'Coral Perch', rarity: 'Common', depth: 0.30, fight: 0.55,
    kg: [0.4, 1.6], coinsPerKg: 22, len: 74,
    body: '#ff8fa3', belly: '#ffd9de', fin: '#e75480', spots: '#c73e63' },
  { id: 'snapper', name: 'Pearl Snapper', rarity: 'Uncommon', depth: 0.45, fight: 0.75,
    kg: [0.8, 3.2], coinsPerKg: 34, len: 96,
    body: '#f2e6c9', belly: '#fffaf0', fin: '#d9b26a', spots: '#b98a3e' },
  { id: 'trout', name: 'Velvet Trout', rarity: 'Uncommon', depth: 0.38, fight: 0.85,
    kg: [0.7, 2.8], coinsPerKg: 40, len: 92,
    body: '#7a5fa8', belly: '#cdbcf0', fin: '#4c3575', spots: '#ffd166' },
  { id: 'catfish', name: 'Dusk Catfish', rarity: 'Rare', depth: 0.72, fight: 1.05,
    kg: [1.5, 6.0], coinsPerKg: 48, len: 128, whiskers: true,
    body: '#3e5c76', belly: '#9db8cc', fin: '#22384c', spots: '#748cab' },
  { id: 'eel', name: 'Glass Eel', rarity: 'Rare', depth: 0.60, fight: 0.95,
    kg: [0.5, 2.0], coinsPerKg: 72, len: 118,
    body: '#a8e6e0', belly: '#eafffb', fin: '#4fb8ad', spots: '#2a8f84' },
  { id: 'lantern', name: 'Abyss Lanternfish', rarity: 'Epic', depth: 0.92, fight: 1.20,
    kg: [1.0, 4.5], coinsPerKg: 110, len: 110, lure: true,
    body: '#1d3557', belly: '#457b9d', fin: '#0f2238', spots: '#ffe66d' },
  { id: 'emberfin', name: 'Golden Emberfin', rarity: 'Legendary', depth: 0.55, fight: 1.45,
    kg: [2.0, 8.0], coinsPerKg: 160, len: 142,
    body: '#ffc300', belly: '#fff3b0', fin: '#ff8500', spots: '#e85d04' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Three spots, unlocked by the coins in your purse. bias weights feed the
// species picker; the palettes drive sky, water, hills and pier colours.
export const LOCATIONS = [
  {
    name: 'Emberfin Cove', unlock: 0, night: false, reef: false,
    sky: ['#2b1055', '#7597de', '#ff9a5a', '#ffd194'],
    sun: '#fff3b0', glow: '#ffb35c',
    water: ['#1b7f8e', '#0d5a6e', '#07384a'], deep: '#052b3a',
    hills: ['#6b4470', '#452a52'], pier: '#8a5a3b', pierDark: '#65401f',
    bias: { minnow: 3, perch: 3, snapper: 2, trout: 2, catfish: 1, eel: 1, lantern: 0.4, emberfin: 0.5 },
  },
  {
    name: 'Coral Reef Shallows', unlock: 150, night: false, reef: true,
    sky: ['#5fc8e8', '#93e0ef', '#c9f2e4', '#fff3d6'],
    sun: '#fff8d6', glow: '#ffe9a3',
    water: ['#2ec4b6', '#15917b', '#0b5e63'], deep: '#083f4a',
    hills: ['#3a9a8c', '#22685a'], pier: '#a9744f', pierDark: '#7d5230',
    bias: { minnow: 2, perch: 4, snapper: 3, trout: 1, catfish: 0.6, eel: 2, lantern: 0.2, emberfin: 0.6 },
  },
  {
    name: 'Moonlit Pier', unlock: 400, night: true, reef: false,
    sky: ['#070d24', '#16264a', '#2e4370', '#4a5f8a'],
    sun: '#f4f1de', glow: '#b8c7e6',
    water: ['#14476b', '#0d3350', '#071f33'], deep: '#04141f',
    hills: ['#1a2a47', '#0e1830'], pier: '#6e4f33', pierDark: '#4c3520',
    bias: { minnow: 1, perch: 1, snapper: 1.4, trout: 2.4, catfish: 2.6, eel: 2.2, lantern: 3.2, emberfin: 0.8 },
  },
];

export const ROD_NAMES = ['Driftwood Rod', 'Bamboo Rod', 'Emberglass Rod'];
export const BAIT_NAMES = ['Garden Worms', 'Glow Shrimp', 'Golden Lure'];
export const LINE_NAMES = ['Cotton Line', 'Braided Line', 'Moon-silk Line'];

// Rods cast farther and calm the tension needle, bait draws rarer species,
// lines survive tension spikes that would otherwise snap.
export const SHOP_ITEMS = [
  { id: 'rod1', kind: 'rod', tier: 1, name: 'Bamboo Rod', price: 90,
    desc: 'Longer casts, steadier tension' },
  { id: 'rod2', kind: 'rod', tier: 2, name: 'Emberglass Rod', price: 260,
    desc: 'Longest casts, calmest tension' },
  { id: 'bait1', kind: 'bait', tier: 1, name: 'Glow Shrimp', price: 70,
    desc: 'Rarer fish come to look' },
  { id: 'bait2', kind: 'bait', tier: 2, name: 'Golden Lure', price: 220,
    desc: 'Legendary fish take notice' },
  { id: 'line1', kind: 'line', tier: 1, name: 'Braided Line', price: 80,
    desc: 'Survives 1 tension spike' },
  { id: 'line2', kind: 'line', tier: 2, name: 'Moon-silk Line', price: 240,
    desc: 'Survives 2 tension spikes' },
];
