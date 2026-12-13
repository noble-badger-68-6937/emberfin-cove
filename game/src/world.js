// Emberfin Cove — the simulation. One world object holds the screen, the
// fishing phase, the purse, the basket, the catch log and every timer;
// update() advances it in fixed steps and pushes sound-event names onto
// w.events for audio.js. Rendering never mutates this state.

import {
  W, WATER_Y, PIER_END_X, ROD_BASE, DAY_SECONDS, DAY_GOAL, START_COINS,
  SPECIES, LOCATIONS, SHOP_ITEMS, speciesById, mulberry32, clamp, lerp,
} from './config.js';

export function createWorld(seed = 7) {
  const w = {
    rng: mulberry32(seed),
    screen: 'title', // title | play | dayend
    phase: 'aim', // aim | charging | flying | waiting | bite | reeling | caught
    overlay: null, // null | shop | log
    paused: false,
    holding: false,
    t: 0,
    day: 1,
    dayT: 0.18,
    location: 0,
    coins: START_COINS,
    caughtTotal: 0,
    caughtToday: 0,
    earnedToday: 0,
    bestDayValue: 0,
    basket: [], // { speciesId, kg, value }
    log: {}, // speciesId -> { count, bestKg }
    gear: { rod: 0, bait: 0, line: 0 },
    unlocked: [true, false, false],
    aimAngle: -0.62,
    charge: 0,
    bobber: null, // { x, y, vx, vy, landed }
    visitor: null, // { species, x, y, dir, airborne }
    waitT: 0,
    biteAt: 0,
    biteWindow: 0,
    nibbleT: 0,
    fight: null, // { distance, tension, stamina, surgeT, surging, surgeDur, slackT, spikesLeft, spikeCooldown }
    lastCatch: null, // { species, kg, value, count, isNew, isBest }
    caughtT: 0,
    caughtFrom: { x: 700, y: WATER_Y + 120 },
    message: '',
    messageT: 0,
    rodBend: 0,
    ripples: [], // { x, y, r, max, a }
    particles: [], // { x, y, vx, vy, life, maxLife, color, size, grav }
    floaters: [], // { x, y, text, color, life, size }
    ambient: [],
    events: [],
  };
  for (const s of SPECIES) w.log[s.id] = { count: 0, bestKg: 0 };
  seedAmbient(w);
  return w;
}

// Eleven decorative fish cruising the mid-water, species 0-5 only.
export function seedAmbient(w) {
  w.ambient = [];
  for (let i = 0; i < 11; i++) {
    const species = SPECIES[Math.floor(w.rng() * 6)];
    w.ambient.push({
      species,
      x: 360 + w.rng() * 860,
      y: WATER_Y + 46 + species.depth * 250 + w.rng() * 40,
      dir: w.rng() < 0.5 ? -1 : 1,
      speed: 14 + w.rng() * 26,
      phase: w.rng() * Math.PI * 2,
    });
  }
}

export const basketValue = (w) => w.basket.reduce((sum, f) => sum + f.value, 0);
export const speciesFound = (w) => SPECIES.filter((s) => w.log[s.id].count > 0).length;

export function say(w, text, seconds = 3.2) {
  w.message = text;
  w.messageT = seconds;
}

// Rod tip position: length grows with rod tier, angle follows the aim (or
// the fight) and flexes with rodBend.
export function rodTip(w) {
  const len = 168 + w.gear.rod * 16;
  const base = w.phase === 'reeling' ? -0.98 + w.rodBend * 0.35
    : w.aimAngle - 0.55 + w.rodBend * 0.5;
  return { x: ROD_BASE.x + Math.cos(base) * len, y: ROD_BASE.y + Math.sin(base) * len };
}

// Weighted species pick: spot bias, bait rarity boost, and a depth match
// that favours deep rare fish on long casts and shallow commons in close.
export function pickSpecies(w, castX) {
  const loc = LOCATIONS[w.location];
  const reach = clamp((castX - 340) / 880, 0, 1); // 0 shallows, 1 far deep
  const baitBoost = [1, 1.9, 3.4][w.gear.bait];
  let total = 0;
  const weights = SPECIES.map((s) => {
    let weight = loc.bias[s.id] ?? 0;
    if (s.rarity === 'Rare') weight *= Math.sqrt(baitBoost);
    if (s.rarity === 'Epic' || s.rarity === 'Legendary') weight *= baitBoost;
    const depthFit = 1 - Math.abs(s.depth - (0.15 + reach * 0.75));
    weight *= 0.25 + depthFit * depthFit * 1.6;
    total += weight;
    return weight;
  });
  let roll = w.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function addRipple(w, x, y, max = 46) {
  w.ripples.push({ x, y, r: 4, max, a: 0.55 });
}

export function splash(w, x, y, count, color = '#dff6ff', power = 1) {
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (w.rng() - 0.5) * 1.7;
    const spd = (60 + w.rng() * 190) * power;
    w.particles.push({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      life: 0, maxLife: 0.45 + w.rng() * 0.5, color,
      size: 2 + w.rng() * 3.4, grav: 620,
    });
  }
}

function goldBurst(w, x, y) {
  for (let i = 0; i < 26; i++) {
    const ang = w.rng() * Math.PI * 2;
    const spd = 40 + w.rng() * 170;
    w.particles.push({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 60,
      life: 0, maxLife: 0.6 + w.rng() * 0.6,
      color: i % 3 ? '#ffd166' : '#fff3b0', size: 2 + w.rng() * 3, grav: 260,
    });
  }
}

export function addFloater(w, x, y, text, color = '#ffffff', size = 30) {
  w.floaters.push({ x, y, text, color, size, life: 0 });
}

// ---- player actions -------------------------------------------------------

export function startGame(w) {
  if (w.screen !== 'title') return;
  w.screen = 'play';
  w.phase = 'aim';
  say(w, 'Hold SPACE to charge your cast — release to let it fly!');
  w.events.push('click');
}

// One press, meaning depends on the phase: start, begin charging, strike
// at the bite, or dismiss the catch card.
export function pressAction(w) {
  if (w.paused || w.overlay) return;
  if (w.screen === 'title') { startGame(w); return; }
  if (w.screen === 'dayend') { nextDay(w); return; }
  switch (w.phase) {
    case 'aim':
      w.phase = 'charging';
      w.charge = 0;
      break;
    case 'waiting':
      // Striking early: half the time the visitor bolts, half it lunges.
      if (w.rng() < 0.5) {
        say(w, 'Too soon — it spooked and darted away!');
        w.events.push('escape');
        resetCast(w);
      } else {
        w.biteAt = Math.min(w.biteAt, w.waitT + 0.15);
        say(w, 'It lunges for the bait…', 1.4);
      }
      break;
    case 'bite':
      hookFish(w);
      break;
    case 'caught':
      w.phase = 'aim';
      w.visitor = null;
      w.bobber = null;
      break;
    default:
      break;
  }
}

export function releaseAction(w) {
  if (w.phase === 'charging' && w.screen === 'play' && !w.overlay) castLine(w);
}

function castLine(w) {
  const tip = rodTip(w);
  const power = 262 + w.charge * (402 + w.gear.rod * 56);
  w.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(w.aimAngle) * power,
    vy: Math.sin(w.aimAngle) * power,
    landed: false,
  };
  w.phase = 'flying';
  w.charge = 0;
  w.events.push('cast');
}

function resetCast(w) {
  w.phase = 'aim';
  w.bobber = null;
  w.visitor = null;
  w.fight = null;
  w.charge = 0;
}

function landBobber(w) {
  const b = w.bobber;
  b.y = WATER_Y;
  b.landed = true;
  splash(w, b.x, WATER_Y, 12);
  addRipple(w, b.x, WATER_Y + 4, 52);
  w.events.push('splash');
  if (b.x < PIER_END_X + 30) {
    say(w, 'Plop — too short! Charge longer for deeper water.');
    resetCast(w);
    return;
  }
  const species = pickSpecies(w, b.x);
  const side = w.rng() < 0.5 ? -1 : 1;
  w.visitor = {
    species,
    x: clamp(b.x + side * 260, 360, 1220),
    y: WATER_Y + 34 + species.depth * 252,
    dir: -side,
    airborne: false,
  };
  w.phase = 'waiting';
  w.waitT = 0;
  w.nibbleT = 0;
  w.biteAt = Math.max(0.9, 1.6 + w.rng() * 3.4 - w.gear.bait * 0.35);
  const zone = b.x < 560 ? 'the shallows' : b.x < 900 ? 'mid-water' : 'the deep — rare fish!';
  say(w, `Bobber down in ${zone}. Wait for the !`, 2.6);
}

function hookFish(w) {
  const species = w.visitor.species;
  w.phase = 'reeling';
  w.fight = {
    distance: clamp((w.bobber.x - PIER_END_X) / 8.6, 26, 96),
    tension: 46,
    stamina: 0.55 + species.fight * 0.55,
    surgeT: 1.4 + w.rng() * 1.2,
    surging: false,
    surgeDur: 0,
    slackT: 0,
    spikesLeft: w.gear.line,
    spikeCooldown: 0,
  };
  w.visitor.x = w.bobber.x;
  say(w, 'Hooked! Hold to reel — keep the needle in the green!', 2.8);
  splash(w, w.bobber.x, WATER_Y, 16);
  w.events.push('hook');
}

function landCatch(w) {
  const species = w.visitor.species;
  const kg = Math.round(lerp(species.kg[0], species.kg[1], w.rng()) * 10) / 10;
  const value = Math.max(2, Math.round(kg * species.coinsPerKg));
  const entry = w.log[species.id];
  const isNew = entry.count === 0;
  const isBest = kg > entry.bestKg;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, kg);
  w.basket.push({ speciesId: species.id, kg, value });
  w.caughtTotal += 1;
  w.caughtToday += 1;
  w.earnedToday += value;
  w.lastCatch = { species, kg, value, count: w.caughtTotal, isNew, isBest };
  w.caughtFrom = { x: w.visitor.x, y: w.visitor.y };
  w.caughtT = 0;
  w.phase = 'caught';
  w.fight = null;
  addFloater(w, 300, 250, `+1 CAUGHT (${w.caughtTotal})`, '#ffd166', 34);
  addFloater(w, 300, 292, `worth ${value} coins`, '#b8f1cc', 24);
  splash(w, w.visitor.x, WATER_Y, 22);
  goldBurst(w, 330, 300);
  w.events.push(species.rarity === 'Rare' || species.rarity === 'Epic' ||
    species.rarity === 'Legendary' ? 'catchRare' : 'catch');
}

function loseFish(w, reason) {
  say(w, reason);
  w.events.push(reason.includes('snapped') ? 'snap' : 'escape');
  resetCast(w);
}

// ---- economy --------------------------------------------------------------

export function sellBasket(w) {
  const value = basketValue(w);
  if (value <= 0) { w.events.push('denied'); return 0; }
  w.coins += value;
  w.basket = [];
  w.events.push('coin');
  let note = `Sold the basket for ${value} coins!`;
  LOCATIONS.forEach((loc, i) => {
    if (!w.unlocked[i] && w.coins >= loc.unlock) {
      w.unlocked[i] = true;
      note = `🎉 ${loc.name} unlocked — press ${i + 1} to travel!`;
    }
  });
  say(w, note, 4);
  return value;
}

export function buyItem(w, item) {
  if (w.gear[item.kind] >= item.tier) { w.events.push('denied'); return false; }
  if (w.coins < item.price) {
    say(w, `Not enough coins for the ${item.name} (${item.price}c).`);
    w.events.push('denied');
    return false;
  }
  w.coins -= item.price;
  w.gear[item.kind] = item.tier;
  say(w, `${item.name} equipped!`);
  w.events.push('buy');
  return true;
}

export function travelTo(w, index) {
  if (index === w.location) return false;
  if (!w.unlocked[index] && w.coins < LOCATIONS[index].unlock) {
    say(w, `${LOCATIONS[index].name} needs ${LOCATIONS[index].unlock} coins in your purse.`);
    w.events.push('denied');
    return false;
  }
  w.unlocked[index] = true;
  w.location = index;
  resetCast(w);
  seedAmbient(w);
  say(w, `🎣 ${LOCATIONS[index].name} — new water, new fish!`, 3.6);
  w.events.push('click');
  return true;
}

export function toggleOverlay(w, name) {
  w.overlay = w.overlay === name ? null : name;
  w.events.push('click');
}

function endDay(w) {
  w.screen = 'dayend';
  w.overlay = null;
  w.bestDayValue = Math.max(w.bestDayValue, w.earnedToday);
  w.events.push('dayEnd');
}

export function nextDay(w) {
  w.day += 1;
  w.dayT = 0.04;
  w.caughtToday = 0;
  w.earnedToday = 0;
  w.screen = 'play';
  resetCast(w);
  say(w, `Day ${w.day} — the ember light is back. Beat ${DAY_GOAL}c!`);
  w.events.push('click');
}

// R restarts the day but keeps purse, log, gear and unlocked spots.
export function restartDay(w) {
  w.dayT = 0.04;
  w.caughtToday = 0;
  w.earnedToday = 0;
  w.screen = 'play';
  w.overlay = null;
  resetCast(w);
  say(w, 'A fresh afternoon — cast away!');
}

// ---- per-step simulation ----------------------------------------------------

function updateAmbient(w, dt) {
  for (const f of w.ambient) {
    f.x += f.dir * f.speed * dt;
    if (f.x < 340) { f.x = 340; f.dir = 1; }
    if (f.x > 1240) { f.x = 1240; f.dir = -1; }
  }
}

function updateFx(w, dt) {
  for (const r of w.ripples) { r.r += dt * 56; r.a = 0.55 * (1 - r.r / r.max); }
  w.ripples = w.ripples.filter((r) => r.r < r.max);
  for (const p of w.particles) {
    p.life += dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  w.particles = w.particles.filter((p) => p.life < p.maxLife);
  for (const f of w.floaters) { f.life += dt; f.y -= dt * 34; }
  w.floaters = w.floaters.filter((f) => f.life < 2.4);
}

function updateWaiting(w, dt) {
  const v = w.visitor;
  const b = w.bobber;
  w.waitT += dt;
  // The visitor cruises in, then circles the bobber at its own depth.
  const targetY = WATER_Y + 30 + v.species.depth * 252;
  const dx = b.x - v.x;
  if (Math.abs(dx) > 52) {
    v.dir = Math.sign(dx);
    v.x += v.dir * 150 * dt;
  } else {
    v.x = b.x + Math.sin(w.t * 1.7) * 52;
    v.dir = Math.cos(w.t * 1.7) >= 0 ? 1 : -1;
  }
  v.y += (targetY - v.y) * Math.min(1, dt * 2.2);
  b.y = WATER_Y + Math.sin(w.t * 2.4) * 3;
  // Nibbles in the last stretch before the bite.
  if (w.biteAt - w.waitT < 0.9) {
    w.nibbleT -= dt;
    if (w.nibbleT <= 0) {
      w.nibbleT = 0.28;
      addRipple(w, b.x, WATER_Y + 4, 34);
      w.events.push('plip');
    }
  }
  if (w.waitT >= w.biteAt) {
    w.phase = 'bite';
    w.biteWindow = 0.85;
    v.x = b.x;
    v.y = WATER_Y + 26 + v.species.depth * 120;
    splash(w, b.x, WATER_Y, 10);
    addRipple(w, b.x, WATER_Y + 4, 58);
    w.events.push('bite');
  }
}

function updateFight(w, dt) {
  const f = w.fight;
  const species = w.visitor.species;
  const rodCalm = [1, 0.82, 0.64][w.gear.rod];
  // Surges: rarer fish surge oftener and longer.
  f.surgeT -= dt;
  if (!f.surging && f.surgeT <= 0) {
    f.surging = true;
    f.surgeDur = 0.7 + w.rng() * 0.8;
    w.events.push('strain');
  } else if (f.surging) {
    f.surgeDur -= dt;
    if (f.surgeDur <= 0) {
      f.surging = false;
      f.surgeT = Math.max(0.9, 3.1 - species.fight * 1.1) * (0.7 + w.rng() * 0.7);
    }
  }
  f.spikeCooldown = Math.max(0, f.spikeCooldown - dt);
  const inGreen = f.tension >= 32 && f.tension <= 78;
  if (w.holding) {
    f.tension += (30 + species.fight * 13) * rodCalm * (f.surging ? 1.85 : 1) * dt;
    let reel = inGreen ? 15.5 : 8.5;
    reel *= (1.15 - species.fight * 0.22) * (f.surging ? 0.35 : 1);
    f.distance -= reel * dt;
    f.stamina -= dt * (inGreen ? 0.17 : 0.08);
    if (Math.floor(w.t * 9) !== Math.floor((w.t - dt) * 9)) w.events.push('reelTick');
  } else {
    f.tension -= 34 * (f.surging ? 0.45 : 1) * dt;
    f.distance += (f.surging ? 7.5 : 1.6) * species.fight * dt;
    f.stamina += dt * 0.012;
  }
  f.tension = clamp(f.tension, 0, 100);
  f.distance = clamp(f.distance, 0, 110);
  // Slack line: leave it loose too long and the hook shakes free.
  if (f.tension < 9) {
    f.slackT += dt;
    if (f.slackT > 1.5) { loseFish(w, 'Slack line — the hook shook free!'); return; }
  } else f.slackT = 0;
  // A spike past the limit snaps the line unless the line tier saves it.
  if (f.tension >= 99.5) {
    if (f.spikesLeft > 0 && f.spikeCooldown <= 0) {
      f.spikesLeft -= 1;
      f.spikeCooldown = 1.2;
      f.tension = 62;
      say(w, 'The line screamed — but held!', 2.2);
      w.events.push('strain');
    } else {
      loseFish(w, '💥 The line snapped! Ease off when it surges.');
      return;
    }
  }
  // Fish position follows the distance; surging fish leap clear of the water.
  const v = w.visitor;
  v.x = 332 + f.distance * 8.4;
  const deepY = WATER_Y + 36 + species.depth * 250;
  if (f.surging) {
    const leap = Math.sin(clamp(1 - f.surgeDur / 1.2, 0, 1) * Math.PI);
    v.y = lerp(deepY, WATER_Y - 64, leap);
    v.airborne = v.y < WATER_Y;
    if (v.airborne && w.rng() < dt * 14) splash(w, v.x, WATER_Y, 3, '#dff6ff', 0.6);
  } else {
    v.y = deepY + Math.sin(w.t * 3.1) * 7;
    v.airborne = false;
  }
  v.dir = -1;
  if (w.bobber) { w.bobber.x = v.x; w.bobber.y = WATER_Y + Math.sin(w.t * 3) * 3; }
  if (f.distance <= 2.5 || f.stamina <= 0) landCatch(w);
}

export function update(w, dt) {
  if (w.paused) return;
  w.t += dt;
  if (w.messageT > 0) w.messageT -= dt;
  updateAmbient(w, dt);
  updateFx(w, dt);
  // Rod bend eases toward the load: charge, then fight tension.
  const bendTarget = w.phase === 'charging' ? w.charge * 0.7
    : w.phase === 'reeling' && w.fight ? w.fight.tension / 130 : 0;
  w.rodBend += (bendTarget - w.rodBend) * Math.min(1, dt * 7);

  if (w.screen !== 'play') return;
  if (!w.overlay) {
    w.dayT += dt / DAY_SECONDS;
    if (w.dayT >= 1) { w.dayT = 1; endDay(w); return; }
  }
  if (w.overlay) return; // shop/log freeze the fishing, not the sky

  switch (w.phase) {
    case 'charging':
      w.charge = clamp(w.charge + dt * 0.85, 0, 1);
      break;
    case 'flying': {
      const b = w.bobber;
      b.vy += 640 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x >= W - 40) { b.x = W - 40; landBobber(w); }
      else if (b.y >= WATER_Y && b.vy > 0) landBobber(w);
      break;
    }
    case 'waiting':
      updateWaiting(w, dt);
      break;
    case 'bite':
      w.biteWindow -= dt;
      w.bobber.y = WATER_Y + 7 + Math.sin(w.t * 16) * 3;
      if (w.biteWindow <= 0) loseFish(w, 'It stole the bait and slipped away…');
      break;
    case 'reeling':
      updateFight(w, dt);
      break;
    case 'caught':
      w.caughtT = Math.min(1, w.caughtT + dt / 1.15);
      if (w.visitor) {
        const t = w.caughtT;
        w.visitor.x = lerp(w.caughtFrom.x, 168, t);
        w.visitor.y = lerp(w.caughtFrom.y, 318, t) - Math.sin(t * Math.PI) * 150;
        w.visitor.dir = -1;
        w.visitor.airborne = w.visitor.y < WATER_Y;
      }
      break;
    default:
      break;
  }
}

export { SHOP_ITEMS, speciesById };
