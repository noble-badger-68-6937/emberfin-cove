// Emberfin Cove entry point: canvas, fixed-step loop, keyboard + mouse,
// button routing, sound-event playback, ?shot= scenes and ?selftest=1.

import { W, H } from './config.js';
import {
  newGame, update, startCharge, releaseCast, pressAction,
  sellBasket, buyItem, travelTo,
} from './world.js';
import { draw, UI } from './render.js';
import { setupShot, selftest } from './shots.js';
import { initAudio, toggleMute, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('error', (e) => {
  document.title = `GAME ERROR: ${e.message}`;
});

let game = shotName ? setupShot(shotName, seed) : newGame(seed);
const held = { space: false, mouse: false };
const events = [];

function playEvents() {
  for (const ev of events) {
    if (ev === 'catch') sfx.catchFanfare(false);
    else if (ev === 'catchRare') sfx.catchFanfare(true);
    else if (sfx[ev]) sfx[ev]();
  }
  events.length = 0;
}

// Press = the moment's action (start / hook / dismiss) or begin charging;
// release = let the cast fly. Holding during a fight reels.
function press() {
  initAudio();
  if (game.overlay) return;
  if (game.screen !== 'play' || game.phase === 'bite' || game.phase === 'caught' || game.phase === 'waiting') {
    pressAction(game, events);
  } else if (game.phase === 'aim') {
    startCharge(game);
  }
  playEvents();
}

function release() {
  if (game.phase === 'charging') {
    releaseCast(game, events);
    playEvents();
  }
}

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousedown', (e) => {
  initAudio();
  const p = canvasPos(e);
  const hit = UI.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { routeButton(hit.id); return; }
  held.mouse = true;
  press();
});
window.addEventListener('mouseup', () => {
  if (held.mouse) { held.mouse = false; release(); }
});
canvas.addEventListener('mousemove', (e) => {
  // Mouse aims the cast while you are deciding.
  if (game.screen === 'play' && (game.phase === 'aim' || game.phase === 'charging')) {
    const p = canvasPos(e);
    const dx = p.x - 252;
    const dy = p.y - 268;
    if (dx > 30) {
      const ang = Math.atan2(dy, dx);
      game.aimAngle = Math.max(-1.15, Math.min(-0.18, ang));
    }
  }
});

function routeButton(id) {
  initAudio();
  if (id === 'start' || id === 'nextday') pressAction(game, events);
  else if (id === 'sell') sellBasket(game, events);
  else if (id === 'close') { game.overlay = null; sfx.click(); }
  else if (id.startsWith('buy:')) buyItem(game, id.slice(4), events);
  playEvents();
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') {
    e.preventDefault();
    held.space = true;
    press();
  } else if (k === 'arrowleft' || k === 'a') {
    game.aimAngle = Math.max(-1.15, game.aimAngle - 0.045);
  } else if (k === 'arrowright' || k === 'd') {
    game.aimAngle = Math.min(-0.18, game.aimAngle + 0.045);
  } else if (k === 'b') {
    initAudio();
    game.overlay = game.overlay === 'shop' ? null : 'shop';
    sfx.click();
  } else if (k === 'l' || k === 'tab') {
    e.preventDefault();
    initAudio();
    game.overlay = game.overlay === 'log' ? null : 'log';
    sfx.click();
  } else if (k === 's') {
    initAudio();
    sellBasket(game, events);
    playEvents();
  } else if (k === '1' || k === '2' || k === '3') {
    initAudio();
    travelTo(game, Number(k) - 1, events);
    playEvents();
  } else if (k === 'm') {
    initAudio();
    toggleMute();
  } else if (k === 'p' || k === 'escape') {
    if (game.overlay) game.overlay = null;
    else game.paused = !game.paused;
  } else if (k === 'r' && game.screen === 'play') {
    const keep = { coins: game.coins, log: game.log, gear: game.gear, caughtTotal: game.caughtTotal, unlocked: game.unlocked };
    game = newGame(seed);
    Object.assign(game, keep);
    game.screen = 'play';
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    held.space = false;
    release();
  }
});

// Fixed-step simulation; screenshot scenes freeze after posing so the
// capture is deterministic, with only gentle idle time advancing.
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function frame(now) {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (acc >= STEP) {
    if (shotName) {
      game.t += STEP;   // water, clouds and fish keep breathing in shots
    } else {
      update(game, STEP, { reeling: held.space || held.mouse }, events);
      playEvents();
    }
    acc -= STEP;
  }
  draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (params.get('selftest')) {
  try {
    const result = selftest();
    document.title = result.pass ? 'SELFTEST PASS' : `SELFTEST FAIL: ${result.fails.join('; ')}`;
  } catch (err) {
    document.title = `SELFTEST FAIL: ${err.message}`;
  }
}
