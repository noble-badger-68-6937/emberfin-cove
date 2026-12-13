// Emberfin Cove — boot, input and the fixed-step loop. Keyboard and mouse
// both drive the same press/release verbs in world.js; render.js paints;
// audio.js drains the world's sound events. ?seed= reseeds, ?shot= poses a
// screenshot scene, ?selftest=1 plays a scripted day and reports in the title.

import { W, H, SPECIES, SHOP_ITEMS, clamp } from './config.js';
import {
  createWorld, update, pressAction, releaseAction, toggleOverlay,
  sellBasket, buyItem, travelTo, nextDay, restartDay, basketValue, pickSpecies,
} from './world.js';
import { draw, UI } from './render.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const audio = createAudio();
let shotMode = false;
if (shotName) shotMode = applyShot(world, shotName);

window.addEventListener('error', (e) => {
  document.title = `GAME ERROR: ${e.message}`;
});

// Letterbox the 1280x720 canvas into whatever window it gets.
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

function handleButton(id) {
  audio.unlock();
  if (id === 'start') pressAction(world);
  else if (id === 'shop') toggleOverlay(world, 'shop');
  else if (id === 'log') toggleOverlay(world, 'log');
  else if (id === 'close') { world.overlay = null; world.events.push('click'); }
  else if (id === 'sell') sellBasket(world);
  else if (id === 'nextday') nextDay(world);
  else if (id.startsWith('buy:')) {
    const item = SHOP_ITEMS.find((i) => i.id === id.slice(4));
    if (item) buyItem(world, item);
  }
}

let pressWasButton = false;
canvas.addEventListener('mousedown', (e) => {
  audio.unlock();
  const p = toGameCoords(e);
  const hit = UI.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  pressWasButton = Boolean(hit);
  if (hit) { handleButton(hit.id); return; }
  world.holding = true;
  pressAction(world);
});
addEventListener('mouseup', () => {
  world.holding = false;
  if (!pressWasButton) releaseAction(world);
  pressWasButton = false;
});
canvas.addEventListener('mousemove', (e) => {
  const p = toGameCoords(e);
  // Mouse right = flatter, farther cast; mouse left = steep and close.
  world.aimAngle = clamp(-1.05 + clamp((p.x - 300) / 900, 0, 1) * 0.8, -1.15, -0.18);
});
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  audio.unlock();
  world.holding = true;
  pressAction(world);
}, { passive: false });
canvas.addEventListener('touchend', (e) => {
  e.preventDefault();
  world.holding = false;
  releaseAction(world);
}, { passive: false });

const keysDown = new Set();
addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  audio.unlock();
  keysDown.add(e.code);
  if (e.code === 'Space') {
    world.holding = true;
    pressAction(world);
  } else if (e.code === 'KeyB' && world.screen === 'play') toggleOverlay(world, 'shop');
  else if ((e.code === 'KeyL' || e.code === 'Tab') && world.screen === 'play') toggleOverlay(world, 'log');
  else if (e.code === 'KeyS' && world.screen === 'play') sellBasket(world);
  else if (e.code === 'Digit1') travelTo(world, 0);
  else if (e.code === 'Digit2') travelTo(world, 1);
  else if (e.code === 'Digit3') travelTo(world, 2);
  else if (e.code === 'KeyP') world.paused = !world.paused;
  else if (e.code === 'Escape') {
    if (world.overlay) world.overlay = null;
    else world.paused = !world.paused;
  } else if (e.code === 'KeyM') {
    const muted = audio.toggleMute();
    world.message = muted ? '🔇 Sound off' : '🔊 Sound on';
    world.messageT = 1.6;
  } else if (e.code === 'KeyR' && world.screen !== 'title') restartDay(world);
});
addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
  if (e.code === 'Space') {
    world.holding = false;
    releaseAction(world);
  }
});

// ---- scripted self-test ------------------------------------------------------

function runSelftest() {
  const failures = [];
  const check = (cond, label) => { if (!cond) failures.push(label); };
  const step = (w, n) => { for (let i = 0; i < n; i++) update(w, 1 / 60); };

  const w = createWorld(7);
  pressAction(w); // title -> play
  check(w.screen === 'play' && w.phase === 'aim', 'start');
  pressAction(w); // begin charging
  step(w, 50);
  check(w.phase === 'charging' && w.charge > 0.6, 'charge');
  releaseAction(w); // cast flies
  check(w.phase === 'flying', 'cast');
  for (let i = 0; i < 600 && w.phase === 'flying'; i++) update(w, 1 / 60);
  check(w.phase === 'waiting' && w.visitor, 'bobber lands, visitor approaches');
  for (let i = 0; i < 900 && w.phase === 'waiting'; i++) update(w, 1 / 60);
  check(w.phase === 'bite', 'bite window opens');
  pressAction(w); // strike
  check(w.phase === 'reeling' && w.fight, 'hooked');
  // Ride the tension: hold below 72, ease off through surges.
  for (let i = 0; i < 60 * 90 && w.phase === 'reeling'; i++) {
    w.holding = !w.fight.surging && w.fight.tension < 72;
    update(w, 1 / 60);
  }
  w.holding = false;
  check(w.phase === 'caught' && w.caughtTotal === 1, 'catch landed and counted');
  check(w.basket.length === 1 && basketValue(w) > 0, 'basket holds the catch');
  check(SPECIES.reduce((n, s) => n + w.log[s.id].count, 0) === 1, 'log updated');
  pressAction(w); // dismiss the card
  check(w.phase === 'aim', 'back to aiming');
  const coinsBefore = w.coins;
  check(sellBasket(w) > 0 && w.coins > coinsBefore && w.basket.length === 0, 'sell pays out');
  w.coins = 600;
  const rod = SHOP_ITEMS.find((i) => i.id === 'rod1');
  check(buyItem(w, rod) && w.gear.rod === 1, 'buy rod');
  check(!buyItem(w, rod), 'rebuy refused');
  check(travelTo(w, 1) && w.location === 1, 'travel to reef');
  check(travelTo(w, 2) && w.location === 2, 'travel to moonlit pier');
  check(travelTo(w, 0) && w.location === 0, 'travel home');
  for (const x of [380, 640, 900, 1220]) {
    for (let i = 0; i < 40; i++) {
      check(SPECIES.includes(pickSpecies(w, x)), `species picker in-table at ${x}`);
    }
  }
  w.dayT = 0.99999;
  step(w, 30);
  check(w.screen === 'dayend', 'day ends at dusk');
  pressAction(w);
  check(w.screen === 'play' && w.day === 2, 'next day starts');
  const coinsKept = w.coins;
  restartDay(w);
  check(w.coins === coinsKept && w.gear.rod === 1, 'restart keeps purse and gear');
  // Every screenshot scene poses with its fish and counted basket.
  const scenes = { cover: 264, reel: 264, caught: 368, shop: 264 };
  for (const [name, basket] of Object.entries(scenes)) {
    const s = createWorld(7);
    check(applyShot(s, name), `shot ${name} applies`);
    check(basketValue(s) === basket, `shot ${name} basket ${basket}c`);
    check(Boolean(s.visitor), `shot ${name} has a fish on the line`);
  }
  const caughtShot = createWorld(7);
  applyShot(caughtShot, 'caught');
  check(caughtShot.lastCatch.count === 8 && caughtShot.lastCatch.value === 104,
    'caught shot is catch #8 worth 104c');
  return failures;
}

if (params.get('selftest')) {
  const failures = runSelftest();
  document.title = failures.length ? `SELFTEST FAIL: ${failures.join('; ')}` : 'SELFTEST PASS';
  console.log(document.title);
}

// ---- main loop ----------------------------------------------------------------

let last = performance.now();
let accumulator = 0;
let gullTimer = 9;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    if (keysDown.has('ArrowLeft') || keysDown.has('KeyA')) {
      world.aimAngle = clamp(world.aimAngle - dt * 0.55, -1.15, -0.18);
    }
    if (keysDown.has('ArrowRight') || keysDown.has('KeyD')) {
      world.aimAngle = clamp(world.aimAngle + dt * 0.55, -1.15, -0.18);
    }
    accumulator += dt;
    let steps = 0;
    while (accumulator >= 1 / 60 && steps < 5) {
      update(world, 1 / 60);
      accumulator -= 1 / 60;
      steps++;
    }
    if (steps === 5) accumulator = 0;
    for (const name of world.events) audio.play(name);
    world.events.length = 0;
    gullTimer -= dt;
    if (gullTimer <= 0) {
      gullTimer = 11 + Math.random() * 9;
      if (world.screen === 'play') audio.play('gull');
    }
  }
  draw(ctx, world);
}
requestAnimationFrame(frame);
