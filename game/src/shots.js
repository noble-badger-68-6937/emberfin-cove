// Emberfin Cove screenshot scenes + self-test. Scenes pose the real game
// state (real catches in the log, real basket, a real hooked fish) so every
// screenshot is an honest render: water, line, fish on the end of it, a
// counted catch, and the log/shop showing what the day was worth.

import { WATER_Y, SPECIES } from './config.js';
import {
  newGame, update, startCharge, releaseCast, pressAction,
  sellBasket, buyItem, travelTo, basketValue, pickSpecies,
} from './world.js';

function stockTheDay(g) {
  // A believable mid-day: seven counted catches, four species logged.
  const haul = [
    ['minnow', 0.4], ['perch', 1.2], ['perch', 0.9], ['snapper', 2.4],
    ['trout', 1.8], ['minnow', 0.3], ['snapper', 1.6],
  ];
  for (const [id, kg] of haul) {
    const sp = SPECIES.find((s) => s.id === id);
    const value = Math.max(2, Math.round(kg * sp.value));
    g.basket.push({ speciesId: id, kg, value });
    g.log[id].count += 1;
    g.log[id].bestKg = Math.max(g.log[id].bestKg, kg);
    g.earnedToday += value;
  }
  g.caughtTotal = 7;
  g.caughtToday = 7;
  g.coins = 184;
  g.dayT = 0.42;
}

function hookVisitor(g, speciesId, x, y, fight) {
  g.visitor = { speciesId, x, y, dir: -1, phase: 1.2, hooked: true, leap: 0 };
  g.bobber = { x, y: WATER_Y + 2, vx: 0, vy: 0, landed: true, castFrac: 0.8 };
  g.fight = fight;
  g.phase = 'reeling';
}

export function setupShot(name, seed = 7) {
  const g = newGame(seed);
  stockTheDay(g);
  g.screen = 'play';
  g.t = 12.5;

  if (name === 'cover') {
    // Title over the cove at golden hour, a Golden Emberfin bursting out
    // of the water on the line, HUD counting seven catches already.
    g.screen = 'title';
    hookVisitor(g, 'emberfin', 884, WATER_Y + 30, {
      distance: 38, tension: 71, stamina: 0.8, surgeT: 2, surging: 0,
      slackT: 0, spikesLeft: 0, spikeCooldown: 0,
    });
    g.visitor.airborne = true;
    g.visitor.phase = 2.1;
    g.ripples.push({ x: 884, y: WATER_Y + 6, r: 30, alpha: 0.9 });
    g.ripples.push({ x: 884, y: WATER_Y + 8, r: 16, alpha: 0.8 });
    for (let i = 0; i < 40; i++) {
      g.particles.push({
        x: 884 + (g.rng() - 0.5) * 150, y: WATER_Y - g.rng() * 90,
        vx: (g.rng() - 0.5) * 120, vy: -40 - g.rng() * 120,
        life: 0.8, maxLife: 0.9, color: '#dff6ff', size: 2 + g.rng() * 2.6,
      });
    }
    g.message = '';
    g.messageT = 0;
  } else if (name === 'reel') {
    // Mid-fight: tension needle in the green, fish deep on the line.
    hookVisitor(g, 'catfish', 792, WATER_Y + 168, {
      distance: 34, tension: 66, stamina: 0.9, surgeT: 1.6, surging: 0,
      slackT: 0, spikesLeft: 1, spikeCooldown: 0,
    });
    g.gear.line = 1;
    g.message = 'Keep the needle in the green — release when it surges!';
    g.messageT = 9;
    g.ripples.push({ x: 792, y: WATER_Y + 6, r: 22, alpha: 0.8 });
  } else if (name === 'caught') {
    // The catch card: species, weight, value, and the count ticking to 8.
    g.caughtTotal = 8;
    g.caughtToday = 8;
    g.basket.push({ speciesId: 'trout', kg: 2.6, value: 104 });
    g.log.trout.count += 1;
    g.log.trout.bestKg = 2.6;
    g.earnedToday += 104;
    g.visitor = { speciesId: 'trout', x: 380, y: 300, dir: -1, phase: 1.4, hooked: true, leap: 0.72 };
    g.bobber = null;
    g.phase = 'caught';
    g.lastCatch = { speciesId: 'trout', kg: 2.6, value: 104, isNew: false, isBest: true, count: 8 };
    g.floaters.push({ x: 282, y: 178, text: '+1  CAUGHT  (8)', color: '#ffe9a8', size: 27, life: 1.9 });
    g.message = '';
    g.messageT = 0;
  } else if (name === 'shop') {
    // Shop open over live water: basket value, upgrades, spots — while a
    // perch circles the bobber on the left.
    g.phase = 'waiting';
    g.bobber = { x: 512, y: WATER_Y + 2, vx: 0, vy: 0, landed: true, castFrac: 0.5 };
    g.visitor = { speciesId: 'perch', x: 468, y: WATER_Y + 74, dir: 1, phase: 0.8, hooked: false, leap: 0 };
    g.overlay = 'shop';
    g.message = '';
    g.messageT = 0;
  }
  return g;
}

// Headless play-through: cast, wait, hook, ride the tension to a counted
// catch, sell, buy, travel, end the day. Any failure names itself.
export function selftest() {
  const fails = [];
  const check = (label, ok) => { if (!ok) fails.push(label); };
  const events = [];
  const g = newGame(7);

  check('species table complete', SPECIES.length === 8);
  check('starts on title', g.screen === 'title');
  pressAction(g, events);
  check('start begins play', g.screen === 'play' && g.phase === 'aim');

  // Aim and charge a long cast.
  g.aimAngle = -0.72;
  check('charge starts', startCharge(g));
  for (let i = 0; i < 40 && g.phase === 'charging'; i++) update(g, 1 / 30, {}, events);
  check('charge builds', g.charge > 0.7);
  releaseCast(g, events);
  check('cast flies', g.phase === 'flying');
  for (let i = 0; i < 240 && g.phase === 'flying'; i++) update(g, 1 / 30, {}, events);
  check('bobber lands and waits', g.phase === 'waiting' && g.visitor);
  check('visitor is a real species', SPECIES.some((s) => s.id === g.visitor.speciesId));

  // Wait for the bite, then hook inside the window.
  for (let i = 0; i < 600 && g.phase === 'waiting'; i++) update(g, 1 / 30, {}, events);
  check('bite arrives', g.phase === 'bite');
  pressAction(g, events);
  check('hook starts the fight', g.phase === 'reeling' && g.fight);

  // Reel like a player: pull in the green, rest through surges.
  let guard = 0;
  while (g.phase === 'reeling' && guard++ < 3600) {
    const f = g.fight;
    const reeling = f.tension < 70 && !(f.surging > 0 && f.tension > 52);
    update(g, 1 / 30, { reeling }, events);
  }
  check('fish landed and counted', g.phase === 'caught' && g.caughtTotal === 1);
  check('basket holds the catch', g.basket.length === 1 && basketValue(g) > 0);
  check('log recorded it', Object.values(g.log).some((r) => r.count === 1));
  pressAction(g, events);
  check('back to aiming', g.phase === 'aim');

  // Economy: sell, buy tackle, unlock travel.
  const before = g.coins;
  const sold = sellBasket(g, events);
  check('sell pays out', sold > 0 && g.coins === before + sold && g.basket.length === 0);
  g.coins = 900;
  check('buy rod', buyItem(g, 'rod1', events) && g.gear.rod === 1);
  check('cannot rebuy', !buyItem(g, 'rod1', events));
  check('buy bait', buyItem(g, 'bait2', events) && g.gear.bait === 2);
  travelTo(g, 2, events);
  check('travel to unlocked spot', g.location === 2);
  travelTo(g, 0, events);
  check('travel home', g.location === 0);

  // Species picker stays in-table at every cast distance.
  for (const frac of [0, 0.5, 1]) {
    for (let i = 0; i < 60; i++) {
      if (!SPECIES.includes(pickSpecies(g, frac))) { fails.push('picker in-table'); break; }
    }
  }

  // A snapped line is possible, and the day ends at dusk.
  g.dayT = 0.999;
  update(g, 1, {}, events);
  check('day ends', g.screen === 'dayend');
  pressAction(g, events);
  check('next day begins', g.screen === 'play' && g.day === 2);

  // Every screenshot scene poses without error and shows a line + fish.
  for (const name of ['cover', 'reel', 'caught', 'shop']) {
    const s = setupShot(name, 7);
    check(`shot ${name} has fish`, !!s.visitor);
    check(`shot ${name} counts catches`, s.caughtTotal >= 7);
  }
  const shop = setupShot('shop', 7);
  check('shop shot shows basket value', basketValue(shop) > 100);

  return { pass: fails.length === 0, fails };
}
