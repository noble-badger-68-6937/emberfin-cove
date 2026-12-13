// Emberfin Cove — the four screenshot scenes (?shot=cover|reel|caught|shop).
// Each one poses the real simulation mid-story: a counted catch in the HUD,
// a fish on the line, and the basket/shop showing what the day was worth.
// Idle time only — main.js freezes the world while a shot is posed.

import { WATER_Y, speciesById } from './config.js';
import { addFloater, splash } from './world.js';

// The shared story behind every shot: seven counted catches worth 264c in
// the basket, 184 coins in the purse, late-afternoon light (17:40).
function stockTheDay(w) {
  const catches = [
    ['minnow', 0.4], ['perch', 1.2], ['perch', 0.9], ['snapper', 2.4],
    ['snapper', 1.6], ['trout', 1.8], ['minnow', 0.3],
  ];
  w.basket = catches.map(([id, kg]) => {
    const s = speciesById(id);
    return { speciesId: id, kg, value: Math.max(2, Math.round(kg * s.coinsPerKg)) };
  });
  for (const [id, kg] of catches) {
    w.log[id].count += 1;
    w.log[id].bestKg = Math.max(w.log[id].bestKg, kg);
  }
  w.caughtTotal = 7;
  w.caughtToday = 7;
  w.earnedToday = 264;
  w.coins = 184;
  w.day = 1;
  w.dayT = 0.42;
  w.t = 12.5;
  w.location = 0;
  w.unlocked = [true, true, false];
  w.aimAngle = -0.62;
  w.message = '';
  w.messageT = 0;
  w.overlay = null;
}

function rippleAt(w, x, r, max) {
  w.ripples.push({ x, y: WATER_Y + 4, r, max, a: 0.5 * (1 - r / max) });
}

export function applyShot(w, name) {
  stockTheDay(w);
  if (name === 'cover') {
    // Title screen, but the Golden Emberfin is already airborne on the line,
    // clear of the title panel, sun and lighthouse behind it.
    w.screen = 'title';
    w.phase = 'aim';
    w.rodBend = 0.55;
    w.visitor = {
      species: speciesById('emberfin'), x: 908, y: WATER_Y - 14, dir: -1, airborne: true,
    };
    w.bobber = null;
    splash(w, 908, WATER_Y, 34, '#dff6ff', 1.35);
    splash(w, 908, WATER_Y, 14, '#ffd166', 0.9);
    // Pre-advance the splash so the frozen frame shows droplets mid-air,
    // not a single dot where the fish broke the surface.
    for (const p of w.particles) {
      p.life = 0.22;
      p.x += p.vx * 0.22;
      p.y += p.vy * 0.22 + 0.5 * p.grav * 0.22 * 0.22;
    }
    rippleAt(w, 908, 18, 92);
    rippleAt(w, 908, 44, 120);
    return true;
  }
  if (name === 'reel') {
    // Deep Dusk Catfish on the line, tension needle riding the green zone.
    w.screen = 'play';
    w.phase = 'reeling';
    w.rodBend = 0.5;
    w.visitor = {
      species: speciesById('catfish'), x: 792, y: WATER_Y + 168, dir: -1, airborne: false,
    };
    w.bobber = { x: 792, y: WATER_Y, vx: 0, vy: 0, landed: true };
    w.fight = {
      distance: 34, tension: 66, stamina: 1.2, surgeT: 2, surging: false,
      surgeDur: 0, slackT: 0, spikesLeft: 0, spikeCooldown: 0,
    };
    w.message = 'Keep the needle in the green — release when it surges!';
    w.messageT = 9;
    rippleAt(w, 792, 22, 80);
    splash(w, 792, WATER_Y, 8, '#dff6ff', 0.7);
    return true;
  }
  if (name === 'caught') {
    // Catch #8 lands: a personal-best Velvet Trout arcing toward the pier.
    w.screen = 'play';
    w.phase = 'caught';
    w.rodBend = 0.3;
    const trout = speciesById('trout');
    w.basket.push({ speciesId: 'trout', kg: 2.6, value: 104 });
    w.log.trout.count += 1;
    w.log.trout.bestKg = 2.6;
    w.caughtTotal = 8;
    w.caughtToday = 8;
    w.earnedToday = 368;
    w.lastCatch = { species: trout, kg: 2.6, value: 104, count: 8, isNew: false, isBest: true };
    w.caughtFrom = { x: 560, y: WATER_Y + 152 };
    w.caughtT = 0.45;
    w.visitor = { species: trout, x: 384, y: 254, dir: -1, airborne: true };
    w.bobber = null;
    addFloater(w, 92, 188, '+1 CAUGHT (8)', '#ffd166', 36);
    addFloater(w, 92, 230, 'worth 104 coins', '#b8f1cc', 25);
    splash(w, 560, WATER_Y, 16, '#dff6ff', 0.9);
    rippleAt(w, 560, 26, 86);
    return true;
  }
  if (name === 'shop') {
    // Tackle shop open on the right; on the left the bobber still fishes,
    // a Coral Perch circling it on live water.
    w.screen = 'play';
    w.phase = 'waiting';
    w.overlay = 'shop';
    w.rodBend = 0.12;
    w.bobber = { x: 432, y: WATER_Y, vx: 0, vy: 0, landed: true };
    w.visitor = {
      species: speciesById('perch'), x: 492, y: WATER_Y + 106, dir: -1, airborne: false,
    };
    rippleAt(w, 432, 16, 64);
    rippleAt(w, 432, 38, 88);
    return true;
  }
  return false;
}
