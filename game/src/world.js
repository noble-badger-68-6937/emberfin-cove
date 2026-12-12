// Emberfin Cove world: the fishing simulation. Cast -> wait -> bite ->
// tension reel-in -> counted catch -> basket -> shop/log. Pure logic, no
// drawing; update() returns event names the audio layer turns into sound.

import {
  W, H, WATER_Y, PIER_X, DECK_Y, DAY_SECONDS, DAY_GOAL, SPECIES, LOCATIONS, SHOP,
  mulberry32, clamp, lerp, speciesById,
} from './config.js';

export function newGame(seed = 7) {
  const rng = mulberry32(seed);
  const g = {
    rng,
    screen: 'title',          // title | play | dayend
    phase: 'aim',             // aim | charging | flying | waiting | bite | reeling | caught
    overlay: null,            // null | 'shop' | 'log'
    paused: false,
    t: 0,
    day: 1,
    dayT: 0.18,               // 0..1 across 16:00-20:00
    location: 0,
    coins: 40,
    caughtTotal: 0,           // the counted catch, all days
    caughtToday: 0,
    earnedToday: 0,           // basket + sold value today ("what the day was worth")
    basket: [],               // {speciesId, kg, value}
    log: {},                  // speciesId -> {count, bestKg}
    gear: { rod: 0, bait: 0, line: 0 },
    unlocked: [true, false, false],
    aimAngle: -0.62,          // radians from horizontal
    charge: 0,
    bobber: null,             // {x,y,vx,vy,landed}
    ripples: [],
    particles: [],
    floaters: [],
    ambient: [],              // decorative fish cruising the cove
    visitor: null,            // the fish approaching / hooked
    waitT: 0, biteAt: 0, biteWindow: 0,
    fight: null,              // {distance, tension, stamina, surgeT, slackT, spikesLeft}
    lastCatch: null,
    message: '', messageT: 0,
    rodBend: 0,
    bestDayValue: 0,
  };
  for (const s of SPECIES) g.log[s.id] = { count: 0, bestKg: 0 };
  seedAmbient(g);
  return g;
}

function seedAmbient(g) {
  g.ambient = [];
  for (let i = 0; i < 11; i++) {
    const sp = SPECIES[Math.floor(g.rng() * 6)];
    g.ambient.push({
      speciesId: sp.id,
      x: 360 + g.rng() * 860,
      y: WATER_Y + 46 + sp.depth * 300 + g.rng() * 40,
      dir: g.rng() < 0.5 ? -1 : 1,
      speed: 14 + g.rng() * 26,
      phase: g.rng() * Math.PI * 2,
      scale: 0.55 + g.rng() * 0.5,
    });
  }
}

export function basketValue(g) {
  return g.basket.reduce((sum, f) => sum + f.value, 0);
}

export function rodTip(g) {
  // The rod flexes with charge and fight tension; tip is where line starts.
  const bend = g.rodBend;
  const len = 168 + g.gear.rod * 16;
  const ang = g.phase === 'reeling' || g.phase === 'bite'
    ? -0.98 + bend * 0.35
    : g.aimAngle - 0.55 + bend * 0.5;
  return {
    x: 252 + Math.cos(ang) * len,
    y: 268 + Math.sin(ang) * len,
    angle: ang,
    len,
  };
}

function say(g, text, secs = 2.6) {
  g.message = text;
  g.messageT = secs;
}

function burst(g, x, y, n, color, speed = 130, life = 0.7, size = 3) {
  for (let i = 0; i < n; i++) {
    const a = g.rng() * Math.PI * 2;
    const v = speed * (0.3 + g.rng() * 0.9);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: life * (0.5 + g.rng()), maxLife: life, color, size: size * (0.6 + g.rng() * 0.8),
    });
  }
}

function splashAt(g, x, big = false) {
  g.ripples.push({ x, y: WATER_Y + 4, r: big ? 16 : 8, alpha: 0.85 });
  g.ripples.push({ x, y: WATER_Y + 6, r: big ? 6 : 3, alpha: 0.7 });
  burst(g, x, WATER_Y, big ? 46 : 22, '#dff6ff', big ? 210 : 130, 0.75, 3.2);
}

function floater(g, x, y, text, color = '#ffe9a8', size = 26) {
  g.floaters.push({ x, y, text, color, size, life: 1.9 });
}

// Weighted species pick: location bias x bait rarity shift x cast distance
// (farther casts reach deeper, rarer water).
export function pickSpecies(g, castFrac) {
  const loc = LOCATIONS[g.location];
  const weights = SPECIES.map((s) => {
    let w = loc.bias[s.id] ?? 0.5;
    const rareBoost = [1, 1.9, 3.4][g.gear.bait];
    if (s.rarity === 'Rare') w *= Math.sqrt(rareBoost);
    if (s.rarity === 'Epic' || s.rarity === 'Legendary') w *= rareBoost;
    w *= 0.45 + castFrac * (0.4 + s.depth * 1.5);   // distance favours depth
    w *= 1.15 - Math.abs(s.depth - castFrac) * 0.7;
    return Math.max(0.02, w);
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = g.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function startCharge(g) {
  if (g.screen !== 'play' || g.phase !== 'aim' || g.overlay) return false;
  g.phase = 'charging';
  g.charge = 0;
  return true;
}

export function releaseCast(g, events) {
  if (g.phase !== 'charging') return;
  const tip = rodTip(g);
  const power = 380 + g.charge * (620 + g.gear.rod * 70);
  const ang = g.aimAngle;
  g.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(ang) * power,
    vy: Math.sin(ang) * power,
    landed: false, castFrac: g.charge,
  };
  g.phase = 'flying';
  g.rodBend = -0.6;
  events.push('cast');
}

function landBobber(g, events) {
  const b = g.bobber;
  b.landed = true;
  b.y = WATER_Y + 2;
  b.vx = 0; b.vy = 0;
  g.phase = 'waiting';
  g.waitT = 0;
  g.biteAt = 1.6 + g.rng() * 3.4 - g.gear.bait * 0.35;
  const sp = pickSpecies(g, b.castFrac);
  const fromLeft = g.rng() < 0.5;
  g.visitor = {
    speciesId: sp.id,
    x: clamp(b.x + (fromLeft ? -260 : 260), 360, W - 60),
    y: WATER_Y + 60 + sp.depth * 280,
    dir: fromLeft ? 1 : -1,
    phase: g.rng() * Math.PI * 2,
    hooked: false, leap: 0,
  };
  splashAt(g, b.x);
  say(g, 'The bobber settles… watch the water.', 2.2);
  events.push('splash');
}

export function pressAction(g, events) {
  // One button does the moment's job: start, hook the bite, or dismiss.
  if (g.screen === 'title') { g.screen = 'play'; say(g, 'Hold SPACE or mouse to charge your cast!', 3.4); events.push('click'); return; }
  if (g.screen === 'dayend') { nextDay(g); events.push('click'); return; }
  if (g.overlay) return;
  if (g.phase === 'bite') hookFish(g, events);
  else if (g.phase === 'caught') { g.phase = 'aim'; g.lastCatch = null; }
  else if (g.phase === 'waiting') {
    // A hopeful early yank scares the visitor off half the time.
    if (g.rng() < 0.5) { scareOff(g, events, 'Too soon — it darted away!'); }
    else { g.biteAt = Math.min(g.biteAt, g.waitT + 0.5); say(g, 'A nibble… wait for the !', 1.2); events.push('plip'); }
  }
}

function scareOff(g, events, text) {
  say(g, text, 2.4);
  if (g.visitor) burst(g, g.visitor.x, g.visitor.y, 14, '#bfe9ff', 90, 0.6, 2.6);
  g.visitor = null;
  g.bobber = null;
  g.phase = 'aim';
  events.push('escape');
}

function hookFish(g, events) {
  const sp = speciesById(g.visitor.speciesId);
  g.visitor.hooked = true;
  const dist = clamp((g.bobber.x - PIER_X) / 8.6, 26, 96);
  g.fight = {
    distance: dist,
    tension: 46,
    stamina: 0.55 + sp.fight * 0.55,
    surgeT: 1.1 + g.rng(),
    surging: 0,
    slackT: 0,
    spikesLeft: g.gear.line,
    spikeCooldown: 0,
  };
  g.phase = 'reeling';
  splashAt(g, g.bobber.x, true);
  say(g, 'HOOKED! Hold to reel — keep tension in the green!', 3);
  events.push('hook');
}

function landCatch(g, events) {
  const sp = speciesById(g.visitor.speciesId);
  const kg = Math.round((sp.kg[0] + g.rng() * (sp.kg[1] - sp.kg[0])) * 10) / 10;
  const value = Math.max(2, Math.round(kg * sp.value));
  const entry = { speciesId: sp.id, kg, value };
  g.basket.push(entry);
  g.caughtTotal += 1;
  g.caughtToday += 1;
  g.earnedToday += value;
  const rec = g.log[sp.id];
  const isNew = rec.count === 0;
  const isBest = kg > rec.bestKg;
  rec.count += 1;
  rec.bestKg = Math.max(rec.bestKg, kg);
  g.lastCatch = { ...entry, isNew, isBest, count: g.caughtTotal };
  g.phase = 'caught';
  splashAt(g, PIER_X + 26, true);
  burst(g, PIER_X + 10, DECK_Y - 70, 34, '#ffd166', 170, 0.9, 3.4);
  floater(g, PIER_X + 90, 210, `+1  CAUGHT  (${g.caughtTotal})`, '#ffe9a8', 30);
  floater(g, PIER_X + 90, 246, `worth ${value} coins`, '#9be7c4', 21);
  say(g, `${sp.name} — ${kg.toFixed(1)} kg! Basket now worth ${basketValue(g)} coins.`, 3.6);
  g.visitor.leap = 1;
  g.fight = null;
  events.push(sp.rarity === 'Epic' || sp.rarity === 'Legendary' ? 'catchRare' : 'catch');
}

function loseFish(g, events, reason) {
  say(g, reason, 2.8);
  if (g.visitor) splashAt(g, clamp(g.visitor.x, 340, W - 40), true);
  g.visitor = null;
  g.bobber = null;
  g.fight = null;
  g.phase = 'aim';
  events.push(reason.includes('snapped') ? 'snap' : 'escape');
}

export function sellBasket(g, events) {
  const value = basketValue(g);
  if (value <= 0) { say(g, 'The basket is empty — catch something first!', 2); events.push('denied'); return 0; }
  g.coins += value;
  g.basket = [];
  say(g, `Sold the day's catch for ${value} coins. Purse: ${g.coins}.`, 3);
  floater(g, 640, 180, `+${value} coins`, '#ffd166', 34);
  events.push('coin');
  checkUnlocks(g);
  return value;
}

function checkUnlocks(g) {
  LOCATIONS.forEach((loc, i) => {
    if (!g.unlocked[i] && g.coins >= loc.unlock) {
      g.unlocked[i] = true;
      say(g, `New spot unlocked: ${loc.name}! Press ${i + 1} to travel.`, 4);
    }
  });
}

export function buyItem(g, itemId, events) {
  const item = SHOP.find((s) => s.id === itemId);
  if (!item) return false;
  if (g.gear[item.kind] >= item.tier) { say(g, 'Already yours — or better.', 1.8); events.push('denied'); return false; }
  if (g.coins < item.price) { say(g, `Need ${item.price} coins — sell your basket (S) or catch more!`, 2.6); events.push('denied'); return false; }
  g.coins -= item.price;
  g.gear[item.kind] = item.tier;
  say(g, `${item.name} equipped! ${item.desc}`, 3.2);
  events.push('buy');
  return true;
}

export function travelTo(g, index, events) {
  checkUnlocks(g);
  if (index === g.location) return;
  if (!g.unlocked[index]) {
    say(g, `${LOCATIONS[index].name} unlocks at ${LOCATIONS[index].unlock} coins in purse.`, 2.8);
    events.push('denied');
    return;
  }
  g.location = index;
  g.bobber = null; g.visitor = null; g.fight = null;
  if (g.phase !== 'caught') g.phase = 'aim';
  seedAmbient(g);
  say(g, `${LOCATIONS[index].name} — ${LOCATIONS[index].blurb}`, 3.4);
  events.push('click');
}

function nextDay(g) {
  g.day += 1;
  g.dayT = 0.04;
  g.caughtToday = 0;
  g.earnedToday = 0;
  g.screen = 'play';
  g.phase = 'aim';
  g.overlay = null;
  say(g, `Day ${g.day} at ${LOCATIONS[g.location].name}. Goal: ${DAY_GOAL} coins of catch!`, 3.6);
}

function endDay(g, events) {
  g.screen = 'dayend';
  g.bestDayValue = Math.max(g.bestDayValue, g.earnedToday);
  g.bobber = null; g.visitor = null; g.fight = null; g.overlay = null;
  events.push('dayEnd');
}

// input: {reeling: bool} — whether the player holds reel right now.
export function update(g, dt, input, events) {
  if (g.paused) return;
  g.t += dt;
  if (g.messageT > 0) g.messageT -= dt;

  // Ambient life always swims, even behind the title.
  for (const f of g.ambient) {
    f.x += f.dir * f.speed * dt;
    f.phase += dt * 3;
    if (f.x < 340) { f.x = 340; f.dir = 1; }
    if (f.x > W - 50) { f.x = W - 50; f.dir = -1; }
  }
  for (const r of g.ripples) { r.r += 46 * dt; r.alpha -= dt * 0.55; }
  g.ripples = g.ripples.filter((r) => r.alpha > 0);
  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) { f.y -= 34 * dt; f.life -= dt; }
  g.floaters = g.floaters.filter((f) => f.life > 0);
  g.rodBend = lerp(g.rodBend, g.phase === 'reeling' && g.fight ? g.fight.tension / 130 : 0, dt * 6);

  if (g.screen !== 'play') return;

  g.dayT += dt / DAY_SECONDS;
  if (g.dayT >= 1) { endDay(g, events); return; }
  if (g.overlay) return;   // shop/log freeze the fishing, not the sky

  if (g.phase === 'charging') {
    g.charge = clamp(g.charge + dt * 0.85, 0, 1);
    g.rodBend = g.charge * 0.8;
  } else if (g.phase === 'flying' && g.bobber) {
    const b = g.bobber;
    b.vy += 640 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y >= WATER_Y && b.vy > 0) {
      if (b.x < PIER_X + 30) { say(g, 'Too short — it plopped by the pier. Charge longer!', 2.4); g.bobber = null; g.visitor = null; g.phase = 'aim'; events.push('splash'); }
      else landBobber(g, events);
    }
    if (b && b.x > W - 24) { b.x = W - 24; landBobber(g, events); }
  } else if (g.phase === 'waiting' && g.visitor && g.bobber) {
    g.waitT += dt;
    const v = g.visitor;
    const sp = speciesById(v.speciesId);
    const targetX = g.bobber.x + Math.sin(g.t * 1.7) * 26;
    const targetY = WATER_Y + 34 + sp.depth * 90;
    const dx = targetX - v.x;
    v.dir = dx >= 0 ? 1 : -1;
    v.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), (46 + g.waitT * 16) * dt);
    v.y = lerp(v.y, targetY, dt * 1.4);
    v.phase += dt * 5;
    // Nibbles telegraph the bite.
    if (g.waitT > g.biteAt - 0.9 && Math.random() < dt * 2.2) {
      g.ripples.push({ x: g.bobber.x, y: WATER_Y + 4, r: 5, alpha: 0.6 });
      events.push('plip');
    }
    if (g.waitT >= g.biteAt) {
      g.phase = 'bite';
      g.biteWindow = 0.85;
      splashAt(g, g.bobber.x);
      say(g, 'BITE! Press SPACE / click NOW!', 1.2);
      events.push('bite');
    }
  } else if (g.phase === 'bite') {
    g.biteWindow -= dt;
    if (g.visitor) { g.visitor.y = lerp(g.visitor.y, WATER_Y + 26, dt * 8); g.visitor.phase += dt * 9; }
    if (g.biteWindow <= 0) scareOff(g, events, 'It stole the bait and vanished…');
  } else if (g.phase === 'reeling' && g.fight && g.visitor) {
    updateFight(g, dt, input, events);
  } else if (g.phase === 'caught' && g.visitor) {
    g.visitor.leap = Math.max(0, g.visitor.leap - dt * 0.55);
    g.visitor.phase += dt * 6;
  }
}

function updateFight(g, dt, input, events) {
  const f = g.fight;
  const sp = speciesById(g.visitor.speciesId);
  const rodCalm = [1, 0.82, 0.64][g.gear.rod];

  // The fish surges in bursts; between surges it tires.
  f.surgeT -= dt;
  if (f.surgeT <= 0) {
    f.surging = 0.7 + g.rng() * 0.8;
    f.surgeT = 1.5 + g.rng() * 1.6 - sp.fight * 0.35;
    burst(g, g.visitor.x, WATER_Y + 6, 10, '#dff6ff', 110, 0.5, 2.6);
  }
  const surging = f.surging > 0;
  if (surging) f.surging -= dt;

  if (input.reeling) {
    f.tension += (30 + sp.fight * 13) * rodCalm * dt * (surging ? 1.85 : 1);
    const inGreen = f.tension >= 32 && f.tension <= 78;
    const pull = (inGreen ? 15.5 : 8.5) * (1.15 - sp.fight * 0.22) * (surging ? 0.35 : 1);
    f.distance -= pull * dt;
    f.stamina -= dt * (inGreen ? 0.16 : 0.09);
    if (Math.random() < dt * 9) events.push('reelTick');
    if (f.tension > 84 && Math.random() < dt * 3) events.push('strain');
  } else {
    f.tension -= 34 * dt * (surging ? 0.45 : 1);
    f.distance += (surging ? 7.5 : 1.6) * sp.fight * dt;   // it runs while you rest
    f.stamina = Math.min(1.4, f.stamina + dt * 0.03);
  }
  f.tension = clamp(f.tension, 0, 100);
  f.spikeCooldown = Math.max(0, f.spikeCooldown - dt);

  // Slack line for too long and the hook shakes free.
  if (f.tension < 9) {
    f.slackT += dt;
    if (f.slackT > 1.5) { loseFish(g, events, 'Slack line — the hook shook free!'); return; }
  } else f.slackT = Math.max(0, f.slackT - dt * 2);

  // Maxed tension snaps the line, unless the line upgrade saves you.
  if (f.tension >= 99.5 && f.spikeCooldown <= 0) {
    if (f.spikesLeft > 0) {
      f.spikesLeft -= 1;
      f.tension = 62;
      f.spikeCooldown = 1.2;
      say(g, 'The line screamed — but held! Ease off!', 2);
      events.push('strain');
    } else {
      loseFish(g, events, 'The line snapped! Release during surges.');
      return;
    }
  }

  // Fish position follows distance: far right when fresh, at the pier when beaten.
  const v = g.visitor;
  const targetX = PIER_X + 40 + f.distance * 8.4;
  v.x = lerp(v.x, targetX, dt * 2.6);
  v.y = lerp(v.y, WATER_Y + 40 + sp.depth * 130 + Math.sin(g.t * 2.4) * 16, dt * 2.2);
  v.dir = -1;
  v.phase += dt * (surging ? 11 : 6);
  if (g.bobber) { g.bobber.x = v.x; g.bobber.y = WATER_Y + 2; }
  if (surging && Math.random() < dt * 6) {
    g.ripples.push({ x: v.x, y: WATER_Y + 5, r: 9, alpha: 0.7 });
  }

  if (f.distance <= 2.5 || f.stamina <= 0) landCatch(g, events);
}

export { DAY_GOAL, H };
