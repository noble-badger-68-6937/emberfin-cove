// Emberfin Cove rendering: a painted sunset cove on one canvas. Sky, sun
// path on the water, pier and angler, visible fish under the surface, the
// line always drawn from rod tip to bobber/fish, and big readable HUD:
// counted catch, basket value, purse, clock, tension meter, shop and log.

import {
  W, H, WATER_Y, PIER_X, DECK_Y, DAY_GOAL, SPECIES, LOCATIONS, SHOP,
  ROD_NAMES, BAIT_NAMES, LINE_NAMES, RARITY_COLOR,
  clamp, lerp, hash2, clockLabel, speciesById,
} from './config.js';
import { basketValue, rodTip } from './world.js';

export const UI = { buttons: [] };

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(8,32,48,0.78)', stroke = 'rgba(255,209,102,0.55)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff7e6', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function button(ctx, id, x, y, w, h, label, opts = {}) {
  const { fill = '#ffb35c', color = '#40260a', size = 19, disabled = false } = opts;
  rr(ctx, x, y, w, h, 11);
  ctx.fillStyle = disabled ? 'rgba(120,130,140,0.55)' : fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, disabled ? '#d7dee5' : color, 'center', 800);
  if (!disabled) UI.buttons.push({ id, x, y, w, h });
}

export function drawFish(ctx, sp, x, y, len, dir, phase, opts = {}) {
  const { alpha = 1, silhouette = false, flip = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(flip);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(phase) * 0.16;
  const hgt = len * 0.34;
  const body = silhouette ? '#0a2e3f' : sp.body;
  const belly = silhouette ? '#0a2e3f' : sp.belly;
  const fin = silhouette ? '#082635' : sp.fin;

  // Tail fin, wagging.
  ctx.save();
  ctx.translate(-len * 0.42, 0);
  ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-len * 0.30, -hgt * 0.85, -len * 0.34, -hgt * 0.55);
  ctx.quadraticCurveTo(-len * 0.22, 0, -len * 0.34, hgt * 0.55);
  ctx.quadraticCurveTo(-len * 0.30, hgt * 0.85, 0, 0);
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.restore();

  // Body: a teardrop with a pale belly.
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.18, -hgt * 0.58, -len * 0.22, -hgt * 0.34);
  ctx.quadraticCurveTo(-len * 0.46, -hgt * 0.12, -len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.46, hgt * 0.12, -len * 0.22, hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.18, hgt * 0.58, len * 0.5, 0);
  ctx.fillStyle = grad;
  ctx.fill();

  // Dorsal + pectoral fins.
  ctx.beginPath();
  ctx.moveTo(-len * 0.05, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.95, len * 0.24, -hgt * 0.40);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.30, -len * 0.05, -hgt * 0.42);
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.save();
  ctx.translate(len * 0.16, hgt * 0.18);
  ctx.rotate(0.7 + Math.sin(phase * 1.3) * 0.25);
  ctx.beginPath();
  ctx.ellipse(0, len * 0.09, len * 0.055, len * 0.13, 0, 0, Math.PI * 2);
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.restore();

  if (!silhouette) {
    // Spots / stripes, gill curve, eye, mouth.
    ctx.fillStyle = sp.spots;
    for (let i = 0; i < 7; i++) {
      const sx = -len * 0.3 + i * len * 0.1;
      const sy = Math.sin(i * 2.4 + len) * hgt * 0.16;
      ctx.globalAlpha = alpha * 0.75;
      ctx.beginPath();
      ctx.arc(sx, sy, len * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = Math.max(1.4, len * 0.016);
    ctx.beginPath();
    ctx.arc(len * 0.30, 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
    if (sp.id === 'lantern') {
      // The glowing lure that gives the Abyss Lanternfish its name.
      ctx.strokeStyle = sp.spots;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(len * 0.34, -hgt * 0.4);
      ctx.quadraticCurveTo(len * 0.52, -hgt * 0.95, len * 0.66, -hgt * 0.72);
      ctx.stroke();
      const glow = ctx.createRadialGradient(len * 0.68, -hgt * 0.7, 1, len * 0.68, -hgt * 0.7, len * 0.22);
      glow.addColorStop(0, 'rgba(255,230,109,0.95)');
      glow.addColorStop(1, 'rgba(255,230,109,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(len * 0.68, -hgt * 0.7, len * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    if (sp.id === 'catfish') {
      ctx.strokeStyle = sp.belly;
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.46, s * hgt * 0.08);
        ctx.quadraticCurveTo(len * 0.68, s * hgt * 0.3, len * 0.8, s * hgt * 0.18);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.13, len * 0.052, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202b';
    ctx.beginPath(); ctx.arc(len * 0.385, -hgt * 0.13, len * 0.03, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(len * 0.47, hgt * 0.05, len * 0.045, 0.4, 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, g, loc) {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, loc.sky[0]);
  grad.addColorStop(0.45, loc.sky[1]);
  grad.addColorStop(0.78, loc.sky[2]);
  grad.addColorStop(1, loc.sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  const night = g.location === 2;
  if (night || g.dayT > 0.62) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const x = hash2(i, 3) * W;
      const y = hash2(i, 7) * 210;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(g.t * 1.4 + i));
      ctx.globalAlpha = tw * (night ? 0.95 : (g.dayT - 0.62) * 2.2);
      ctx.fillRect(x, y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun (or moon) sinking as the day runs out.
  const sunX = 1076;
  const sunY = lerp(96, WATER_Y - 26, clamp(g.dayT, 0, 1));
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, loc.sunGlow + 'cc');
  glow.addColorStop(1, loc.sunGlow + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, night ? 34 : 44, 0, Math.PI * 2);
  ctx.fillStyle = loc.sun;
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(160,180,210,0.5)';
    for (const [dx, dy, r] of [[-10, -6, 7], [12, 8, 5], [4, -14, 4]]) {
      ctx.beginPath(); ctx.arc(sunX + dx, sunY + dy, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Clouds drifting, lit from below.
  for (let i = 0; i < 7; i++) {
    const cx = ((hash2(i, 11) * 1500 + g.t * (5 + i * 1.6)) % 1500) - 120;
    const cy = 42 + hash2(i, 13) * 130;
    const s = 0.7 + hash2(i, 17) * 0.9;
    ctx.fillStyle = night ? 'rgba(30,44,74,0.75)' : 'rgba(255,214,190,0.72)';
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, r * s * 1.5, r * s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Birds heading home.
  if (!night) {
    ctx.strokeStyle = 'rgba(43,16,85,0.75)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const bx = ((g.t * 22 + i * 150) % 1500) - 100;
      const by = 84 + i * 22 + Math.sin(g.t * 2 + i) * 6;
      const flap = Math.sin(g.t * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 13, by + flap);
      ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
      ctx.stroke();
    }
  }

  // Layered headlands.
  const hills = (base, amp, color, salt) => {
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + salt)) * amp - hash2(x >> 5, salt) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  hills(WATER_Y - 38, 74, loc.hillFar, 5);
  hills(WATER_Y - 8, 46, loc.hill, 9);

  // Lighthouse on the far headland, beam sweeping at dusk.
  const lx = 1208, ly = WATER_Y - 118;
  ctx.fillStyle = night ? '#dfe7f2' : '#fff4e0';
  ctx.beginPath();
  ctx.moveTo(lx - 13, ly + 92); ctx.lineTo(lx - 8, ly); ctx.lineTo(lx + 8, ly); ctx.lineTo(lx + 13, ly + 92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e85d4a';
  ctx.fillRect(lx - 10.5, ly + 26, 21, 15);
  ctx.fillRect(lx - 12, ly + 58, 24, 15);
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(lx - 9, ly - 14, 18, 15);
  ctx.beginPath();
  ctx.moveTo(lx - 12, ly - 14); ctx.lineTo(lx, ly - 30); ctx.lineTo(lx + 12, ly - 14);
  ctx.closePath(); ctx.fill();
  const lampOn = night || g.dayT > 0.45;
  ctx.fillStyle = lampOn ? '#ffe66d' : '#9db8cc';
  ctx.fillRect(lx - 5, ly - 11, 10, 10);
  if (lampOn) {
    const beamA = Math.sin(g.t * 0.45) * 0.5 + Math.PI * 0.94;
    const beam = ctx.createLinearGradient(lx, ly - 6, lx + Math.cos(beamA) * 420, ly - 6 + Math.sin(beamA) * 420);
    beam.addColorStop(0, 'rgba(255,230,109,0.34)');
    beam.addColorStop(1, 'rgba(255,230,109,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 6);
    ctx.lineTo(lx + Math.cos(beamA - 0.07) * 430, ly - 6 + Math.sin(beamA - 0.07) * 430);
    ctx.lineTo(lx + Math.cos(beamA + 0.07) * 430, ly - 6 + Math.sin(beamA + 0.07) * 430);
    ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, g, loc) {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, loc.water[0]);
  grad.addColorStop(0.45, loc.water[1]);
  grad.addColorStop(1, loc.water[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun path glittering on the surface.
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + hash2(i, 21) * 190;
    const spread = 26 + (y - WATER_Y) * 0.55;
    const x = 1076 + (hash2(i, 23) - 0.5) * spread * 2 + Math.sin(g.t * 2 + i * 2.7) * 9;
    const wdt = 14 + hash2(i, 29) * 44 * (1 - (y - WATER_Y) / 260);
    ctx.fillStyle = `rgba(255,${205 + Math.floor(hash2(i, 31) * 40)},130,${0.34 - (y - WATER_Y) / 700})`;
    rr(ctx, x - wdt / 2, y, wdt, 3.4, 2);
    ctx.fill();
  }

  // Rolling surface waves.
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    const baseY = WATER_Y + 6 + row * 30;
    for (let x = 0; x <= W; x += 16) {
      const y = baseY + Math.sin(x * 0.02 + g.t * (1.5 + row * 0.3) + row * 2) * 3.2;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(220,246,255,${0.30 - row * 0.06})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Light rays slanting into the deep.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(g.t * 0.4 + i) * 22;
    const ray = ctx.createLinearGradient(x, WATER_Y, x + 130, H);
    ray.addColorStop(0, 'rgba(255,230,170,0.10)');
    ray.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 62, WATER_Y);
    ctx.lineTo(x + 220, H);
    ctx.lineTo(x + 110, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Seabed: sand, rocks, kelp, coral at the reef.
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H - 26 - hash2(x >> 4, 37) * 22);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = g.location === 1 ? '#d9c49a' : loc.deep;
  ctx.fill();
  for (let i = 0; i < 16; i++) {
    const x = 330 + hash2(i, 41) * 920;
    const baseY = H - 18 - hash2(i, 43) * 18;
    if (g.location === 1 && i % 2 === 0) {
      // Coral fans.
      ctx.strokeStyle = ['#ff8fa3', '#ffb35c', '#c792ff'][i % 3];
      ctx.lineWidth = 4;
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.quadraticCurveTo(x + b * 10, baseY - 26, x + b * 16 + Math.sin(g.t + i) * 3, baseY - 44 - Math.abs(b) * -4);
        ctx.stroke();
      }
    } else {
      // Kelp strands swaying.
      ctx.strokeStyle = 'rgba(46,160,113,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      const sway = Math.sin(g.t * 1.2 + i * 1.9) * 13;
      ctx.quadraticCurveTo(x + sway, baseY - 52, x + sway * 1.7, baseY - 96 - hash2(i, 47) * 40);
      ctx.stroke();
    }
  }
  // Rising bubbles.
  ctx.strokeStyle = 'rgba(220,246,255,0.55)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const bx = 350 + hash2(i, 53) * 890;
    const by = H - ((g.t * (16 + hash2(i, 59) * 22) + hash2(i, 61) * 380) % 380);
    if (by < WATER_Y + 14) continue;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(g.t * 2 + i) * 4, by, 2 + hash2(i, 67) * 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPierAndAngler(ctx, g, loc) {
  // Pilings into the water, then the deck planks.
  ctx.fillStyle = '#4a3226';
  for (const px of [36, 128, 220, 282]) {
    ctx.fillRect(px, DECK_Y, 17, 190);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(px, WATER_Y + 8, 17, 5);
    ctx.fillStyle = '#4a3226';
  }
  ctx.fillStyle = loc.pier;
  ctx.fillRect(0, DECK_Y, PIER_X + 14, 17);
  ctx.fillStyle = loc.pierTop;
  ctx.fillRect(0, DECK_Y, PIER_X + 14, 6);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (let x = 26; x < PIER_X + 10; x += 34) {
    ctx.beginPath(); ctx.moveTo(x, DECK_Y + 2); ctx.lineTo(x, DECK_Y + 16); ctx.stroke();
  }
  // Lantern post + bucket + tackle box: the pier feels lived-in.
  ctx.fillStyle = '#3a2a20';
  ctx.fillRect(56, DECK_Y - 96, 7, 96);
  const lampGlow = ctx.createRadialGradient(60, DECK_Y - 104, 2, 60, DECK_Y - 104, 58);
  lampGlow.addColorStop(0, 'rgba(255,214,120,0.85)');
  lampGlow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(0, DECK_Y - 164, 122, 122);
  ctx.fillStyle = '#2b2d42';
  rr(ctx, 48, DECK_Y - 118, 24, 28, 4); ctx.fill();
  ctx.fillStyle = '#ffe3a3';
  rr(ctx, 52, DECK_Y - 114, 16, 20, 3); ctx.fill();
  ctx.fillStyle = '#c73e63';
  ctx.beginPath();
  ctx.moveTo(150, DECK_Y); ctx.lineTo(156, DECK_Y - 30); ctx.lineTo(188, DECK_Y - 30); ctx.lineTo(194, DECK_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8f4f8';
  ctx.fillRect(156, DECK_Y - 32, 32, 5);
  if (g.basket.length) {
    const sp = speciesById(g.basket[g.basket.length - 1].speciesId);
    drawFish(ctx, sp, 172, DECK_Y - 36, 52, 1, g.t * 7, { flip: -0.5 });
  }
  ctx.fillStyle = '#2a7f62';
  rr(ctx, 96, DECK_Y - 24, 42, 24, 4); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(96, DECK_Y - 24, 42, 6);

  // The angler: orange coat, teal scarf, straw hat — a warm silhouette
  // leaning into the cast or the fight.
  const ax = 238, ay = DECK_Y;
  const lean = g.phase === 'reeling' ? -0.10 - g.rodBend * 0.10
    : g.phase === 'charging' ? 0.08 + g.charge * 0.1 : 0.02;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(lean);
  // Legs + boots.
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -52); ctx.lineTo(-14, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(20, -4); ctx.stroke();
  ctx.fillStyle = '#5c3d2e';
  rr(ctx, -26, -9, 24, 9, 4); ctx.fill();
  rr(ctx, 12, -9, 24, 9, 4); ctx.fill();
  // Coat.
  const coat = ctx.createLinearGradient(0, -118, 0, -44);
  coat.addColorStop(0, '#ff8c42');
  coat.addColorStop(1, '#e85d2a');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-17, -46);
  ctx.quadraticCurveTo(-21, -96, -8, -114);
  ctx.lineTo(13, -114);
  ctx.quadraticCurveTo(22, -88, 18, -46);
  ctx.quadraticCurveTo(0, -38, -17, -46);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-3, -112, 6, 62);
  // Scarf fluttering.
  ctx.strokeStyle = '#2ec4b6';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-4, -110);
  ctx.quadraticCurveTo(-30, -104 + Math.sin(g.t * 5) * 4, -44, -90 + Math.sin(g.t * 5 + 1) * 6);
  ctx.stroke();
  // Head + hat.
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(3, -128, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath(); ctx.arc(9, -130, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b3543f';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, -122, 5, 0.3, 1.9); ctx.stroke();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath(); ctx.ellipse(2, -140, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, -146, 15, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e85d2a';
  ctx.fillRect(-13, -143, 28, 5);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#e85d2a';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(10, -104); ctx.lineTo(30, -84); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -98); ctx.lineTo(20, -72); ctx.stroke();
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(30, -84, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(20, -72, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // The rod itself: a flexing tapered curve from grip to tip.
  const tip = rodTip(g);
  const grip = { x: ax + 22, y: ay - 78 };
  const mid = {
    x: lerp(grip.x, tip.x, 0.55) + g.rodBend * 26,
    y: lerp(grip.y, tip.y, 0.55) - 12 - g.rodBend * 8,
  };
  ctx.strokeStyle = ['#8a5f43', '#c9a86a', '#ff9a5a'][g.gear.rod];
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const t0 = i / 8, t1 = (i + 1) / 8;
    const pt = (t) => ({
      x: (1 - t) * (1 - t) * grip.x + 2 * (1 - t) * t * mid.x + t * t * tip.x,
      y: (1 - t) * (1 - t) * grip.y + 2 * (1 - t) * t * mid.y + t * t * tip.y,
    });
    ctx.lineWidth = lerp(6.5, 1.8, t0);
    ctx.beginPath();
    const a = pt(t0), b = pt(t1);
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Reel spool.
  ctx.fillStyle = '#2b2d42';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 12, 4, 0, Math.PI * 2); ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, g, tip) {
  if (!g.bobber && g.phase !== 'caught') return;
  let end = null;
  if (g.phase === 'reeling' && g.visitor) {
    end = { x: g.visitor.x - speciesById(g.visitor.speciesId).len * 0.42, y: g.visitor.y - 6 };
  } else if (g.phase === 'caught' && g.visitor) {
    end = { x: PIER_X + 34, y: DECK_Y - 96 - Math.sin(clamp(g.visitor.leap, 0, 1) * Math.PI) * 46 };
  } else if (g.bobber) {
    end = { x: g.bobber.x, y: g.bobber.y };
  }
  if (!end) return;
  const tension = g.fight ? g.fight.tension : 20;
  const sag = g.phase === 'flying' ? 6 : lerp(64, 4, clamp(tension / 100, 0, 1));
  ctx.strokeStyle = tension > 84 ? 'rgba(255,120,120,0.95)' : 'rgba(255,250,230,0.9)';
  ctx.lineWidth = tension > 84 ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y);
  ctx.stroke();

  if (g.bobber && g.phase !== 'reeling' && g.phase !== 'caught') {
    const b = g.bobber;
    const bob = b.landed ? Math.sin(g.t * 3.2) * 2.4 : 0;
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7e6';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob, 8, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(b.x - 1.6, b.y + bob - 15, 3.2, 8);
    if (g.phase === 'bite') {
      const pulse = 1 + Math.sin(g.t * 16) * 0.18;
      ctx.save();
      ctx.translate(b.x, b.y - 58);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e63946';
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, '!', 0, 2, 30, '#fff', 'center', 900);
      ctx.restore();
    }
  }
}

function drawHud(ctx, g) {
  // Top bar: counted catch, basket, purse, clock, spot. Big and glanceable.
  panel(ctx, 14, 12, 858, 62, 'rgba(8,32,48,0.72)');
  text(ctx, `🎣 CAUGHT ${g.caughtTotal}`, 34, 44, 30, '#ffe9a8');
  text(ctx, `🧺 Basket ${basketValue(g)}c`, 300, 44, 24, '#bfe9ff');
  text(ctx, `🪙 ${g.coins}`, 520, 44, 26, '#ffd166');
  text(ctx, `🕓 ${clockLabel(g.dayT)}  Day ${g.day}`, 640, 44, 23, '#fff7e6');
  panel(ctx, 886, 12, 380, 62, 'rgba(8,32,48,0.72)');
  text(ctx, `📍 ${LOCATIONS[g.location].name}`, 1076, 34, 21, '#9be7c4', 'center');
  text(ctx, `Day goal ${DAY_GOAL}c · earned ${g.earnedToday}c`, 1076, 58, 17, '#d7e8f2', 'center', 600);

  // Day progress ribbon under the bar.
  rr(ctx, 14, 82, 858, 9, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  const grad = ctx.createLinearGradient(14, 0, 872, 0);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(1, '#ff7a45');
  rr(ctx, 14, 82, 858 * clamp(g.dayT, 0, 1), 9, 5);
  ctx.fillStyle = grad;
  ctx.fill();

  // Message banner.
  if (g.messageT > 0 && g.message) {
    ctx.font = `700 23px ${FONT}`;
    const wdt = Math.min(920, ctx.measureText(g.message).width + 52);
    panel(ctx, (W - wdt) / 2, 104, wdt, 44, 'rgba(20,16,48,0.78)', 'rgba(255,209,102,0.7)');
    text(ctx, g.message, W / 2, 127, 23, '#fff3d6', 'center');
  }

  // Controls hint, bottom-left over the water.
  panel(ctx, 14, H - 52, 760, 40, 'rgba(8,32,48,0.55)', 'rgba(255,255,255,0.18)');
  text(ctx, 'Hold SPACE/click: cast & reel · ←→ aim · B shop · L log · S sell · 1-3 spots · M mute',
    30, H - 31, 17, '#e6f2f8', 'left', 600);
}

function drawChargeAndAim(ctx, g, tip) {
  if (g.phase === 'aim' || g.phase === 'charging') {
    // Dotted cast arc preview.
    const power = 380 + (g.phase === 'charging' ? g.charge : 0.45) * (620 + g.gear.rod * 70);
    let x = tip.x, y = tip.y;
    let vx = Math.cos(g.aimAngle) * power;
    let vy = Math.sin(g.aimAngle) * power;
    ctx.fillStyle = 'rgba(255,243,214,0.75)';
    for (let i = 0; i < 42; i++) {
      vy += 640 * 0.045;
      x += vx * 0.045;
      y += vy * 0.045;
      if (y > WATER_Y) break;
      if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); }
    }
    if (y <= WATER_Y + 30 && x > PIER_X) {
      ctx.strokeStyle = 'rgba(255,209,102,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(x, WATER_Y + 5, 26, 7, 0, 0, Math.PI * 2); ctx.stroke();
      const depthLabel = x > 980 ? 'DEEP · rare' : x > 700 ? 'MID WATER' : 'SHALLOWS';
      text(ctx, depthLabel, x, WATER_Y - 22, 16, '#ffe9a8', 'center', 800);
    }
  }
  if (g.phase === 'charging') {
    const x = 360, y = 168, w = 420, h = 30;
    panel(ctx, x - 14, y - 34, w + 28, 84, 'rgba(8,32,48,0.8)');
    text(ctx, 'CAST POWER', x + w / 2, y - 14, 19, '#ffe9a8', 'center', 800);
    rr(ctx, x, y, w, h, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#2ec4b6');
    grad.addColorStop(0.65, '#ffd166');
    grad.addColorStop(1, '#ff7a45');
    rr(ctx, x, y, w * g.charge, h, 9);
    ctx.fillStyle = grad;
    ctx.fill();
    text(ctx, `${Math.round(g.charge * 100)}%`, x + w / 2, y + h / 2 + 1, 20, '#14202b', 'center', 900);
  }
}

function drawFightHud(ctx, g) {
  if (g.screen !== 'play' || g.phase !== 'reeling' || !g.fight) return;
  const f = g.fight;
  const x = 400, y = 198, w = 560;
  panel(ctx, x - 18, y - 46, w + 36, 132, 'rgba(8,32,48,0.84)', 'rgba(255,122,69,0.8)');
  text(ctx, f.surging > 0 ? '⚠ IT SURGES — EASE OFF!' : '🎣 REELING — hold to pull, release to rest',
    x + w / 2, y - 24, 21, f.surging > 0 ? '#ffb3a0' : '#ffe9a8', 'center', 800);
  // Tension meter with the green sweet spot.
  const ty = y;
  rr(ctx, x, ty, w, 30, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.fillStyle = 'rgba(123,224,163,0.55)';
  ctx.fillRect(x + w * 0.32, ty + 3, w * 0.46, 24);
  ctx.fillStyle = 'rgba(230,57,70,0.6)';
  ctx.fillRect(x + w * 0.86, ty + 3, w * 0.14 - 3, 24);
  const tx = x + w * clamp(f.tension / 100, 0, 1);
  ctx.fillStyle = f.tension > 84 ? '#e63946' : f.tension >= 32 && f.tension <= 78 ? '#7be0a3' : '#ffd166';
  rr(ctx, tx - 7, ty - 6, 14, 42, 6);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'TENSION', x + 4, ty + 15, 15, '#fff', 'left', 800);
  text(ctx, `${Math.round(f.tension)}`, x + w - 8, ty + 15, 17, '#fff', 'right', 900);
  // Distance + stamina.
  const dy = y + 44;
  text(ctx, `Distance ${Math.max(0, f.distance).toFixed(0)} m`, x + 4, dy + 8, 18, '#bfe9ff', 'left', 700);
  rr(ctx, x + 170, dy, 240, 16, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  rr(ctx, x + 170, dy, 240 * clamp(1 - f.distance / 96, 0, 1), 16, 7);
  ctx.fillStyle = '#6ec6ff';
  ctx.fill();
  text(ctx, f.slackT > 0.35 ? '⚠ SLACK LINE!' : `Fish stamina ${'♥'.repeat(Math.max(0, Math.ceil(f.stamina * 3)))}`,
    x + w - 4, dy + 8, 18, f.slackT > 0.35 ? '#ffb3a0' : '#ffc2d1', 'right', 700);
}

function drawCatchCard(ctx, g) {
  if (g.phase !== 'caught' || !g.lastCatch) return;
  const c = g.lastCatch;
  const sp = speciesById(c.speciesId);
  const x = 470, y = 150, w = 540, h = 252;
  panel(ctx, x, y, w, h, 'rgba(10,36,54,0.92)', RARITY_COLOR[sp.rarity]);
  text(ctx, c.isNew ? '✦ NEW SPECIES! ✦' : '🎣 CAUGHT!', x + w / 2, y + 36, 30, '#ffe9a8', 'center', 900);
  drawFish(ctx, sp, x + w / 2, y + 104, Math.min(230, sp.len * 1.55), 1, g.t * 6, { flip: Math.sin(g.t * 3) * 0.08 });
  text(ctx, sp.name, x + w / 2, y + 162, 32, '#ffffff', 'center', 900);
  text(ctx, `${sp.rarity} · ${c.kg.toFixed(1)} kg · worth ${c.value} coins${c.isBest ? ' · ★ personal best!' : ''}`,
    x + w / 2, y + 196, 19, RARITY_COLOR[sp.rarity], 'center', 700);
  text(ctx, `Catch #${c.count} counted · basket ${basketValue(g)}c · press SPACE to cast again`,
    x + w / 2, y + 226, 17, '#bfe9ff', 'center', 600);
}

function drawShop(ctx, g) {
  const x = 600, y = 96, w = 656, h = 596;
  panel(ctx, x, y, w, h, 'rgba(8,34,52,0.94)', 'rgba(255,209,102,0.85)');
  text(ctx, '🛒 TACKLE SHOP', x + 28, y + 38, 32, '#ffe9a8', 'left', 900);
  text(ctx, `🪙 ${g.coins} coins`, x + w - 28, y + 38, 26, '#ffd166', 'right', 900);
  text(ctx, `Basket: ${g.basket.length} fish worth ${basketValue(g)}c · day so far ${g.earnedToday}c of ${DAY_GOAL}c goal`,
    x + 28, y + 74, 18, '#bfe9ff', 'left', 600);
  button(ctx, 'sell', x + 28, y + 92, 290, 44, `SELL BASKET  +${basketValue(g)}c`, { fill: '#7be0a3', size: 20 });
  button(ctx, 'close', x + w - 188, y + 92, 160, 44, 'CLOSE  (B)', { fill: '#d7e8f2', size: 18 });

  text(ctx, `Equipped: ${ROD_NAMES[g.gear.rod]} · ${BAIT_NAMES[g.gear.bait]} · ${LINE_NAMES[g.gear.line]}`,
    x + 28, y + 162, 18, '#9be7c4', 'left', 700);
  let rowY = y + 188;
  for (const item of SHOP) {
    const owned = g.gear[item.kind] >= item.tier;
    const afford = g.coins >= item.price;
    rr(ctx, x + 24, rowY, w - 48, 56, 11);
    ctx.fillStyle = owned ? 'rgba(123,224,163,0.14)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    text(ctx, `${owned ? '✓ ' : ''}${item.name}`, x + 42, rowY + 20, 21, owned ? '#7be0a3' : '#ffffff', 'left', 800);
    text(ctx, item.desc, x + 42, rowY + 42, 16, '#b8cddd', 'left', 600);
    if (owned) text(ctx, 'OWNED', x + w - 46, rowY + 28, 19, '#7be0a3', 'right', 900);
    else button(ctx, `buy:${item.id}`, x + w - 196, rowY + 8, 150, 40, `🪙 ${item.price}`,
      { fill: afford ? '#ffd166' : '#8a97a5', size: 20 });
    rowY += 64;
  }
  text(ctx, 'Spots: 1 Emberfin Cove · 2 Coral Reef (🔒150c) · 3 Moonlit Pier (🔒400c)',
    x + w / 2, y + h - 22, 16, '#d7e8f2', 'center', 600);
}

function drawLog(ctx, g) {
  const x = 600, y = 96, w = 656, h = 596;
  panel(ctx, x, y, w, h, 'rgba(8,34,52,0.94)', 'rgba(110,198,255,0.85)');
  const found = SPECIES.filter((s) => g.log[s.id].count > 0).length;
  text(ctx, '📖 CATCH LOG', x + 28, y + 38, 32, '#bfe9ff', 'left', 900);
  text(ctx, `${found} / ${SPECIES.length} species · ${g.caughtTotal} caught`,
    x + w - 28, y + 38, 21, '#ffe9a8', 'right', 800);
  text(ctx, `Today: ${g.caughtToday} fish, ${g.earnedToday}c earned (goal ${DAY_GOAL}c) · basket ${basketValue(g)}c unsold`,
    x + 28, y + 74, 18, '#bfe9ff', 'left', 600);
  let rowY = y + 104;
  for (const sp of SPECIES) {
    const rec = g.log[sp.id];
    const known = rec.count > 0;
    rr(ctx, x + 24, rowY, w - 48, 54, 11);
    ctx.fillStyle = known ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.fill();
    drawFish(ctx, sp, x + 104, rowY + 27, 104, 1, g.t * 4 + rowY, { silhouette: !known, alpha: known ? 1 : 0.8 });
    text(ctx, known ? sp.name : '??? undiscovered', x + 188, rowY + 19, 21,
      known ? '#ffffff' : '#7d93a5', 'left', 800);
    text(ctx, known
      ? `${sp.rarity} · caught ×${rec.count} · best ${rec.bestKg.toFixed(1)} kg`
      : `${sp.rarity} · ${sp.depth > 0.8 ? 'lives in the deep' : sp.depth > 0.5 ? 'lives mid-depth' : 'lives near the surface'}`,
      x + 188, rowY + 41, 16, RARITY_COLOR[sp.rarity], 'left', 600);
    if (known) text(ctx, `×${rec.count}`, x + w - 46, rowY + 27, 24, '#ffd166', 'right', 900);
    rowY += 60;
  }
  button(ctx, 'close', x + w - 188, y + h - 58, 160, 42, 'CLOSE  (L)', { fill: '#d7e8f2', size: 18 });
  text(ctx, 'Farther casts + better bait reach rarer fish.', x + 28, y + h - 37, 16, '#b8cddd', 'left', 600);
}

function drawTitle(ctx, g) {
  // Title sits top-centre; the cove, line and leaping fish stay visible.
  panel(ctx, 330, 84, 620, 178, 'rgba(10,24,52,0.62)', 'rgba(255,209,102,0.8)');
  text(ctx, '✦ EMBERFIN COVE ✦', 640, 128, 50, '#ffe9a8', 'center', 900);
  text(ctx, 'Cast far, hook the bite, ride the tension!',
    640, 168, 20, '#e6f2f8', 'center', 600);
  text(ctx, '8 species · 3 fishing spots · tackle upgrades · a day that ends at dusk',
    640, 194, 17, '#9be7c4', 'center', 600);
  button(ctx, 'start', 490, 210, 300, 46, '▶  START FISHING', { size: 23 });
}

function drawDayEnd(ctx, g) {
  panel(ctx, 340, 150, 600, 400, 'rgba(10,24,52,0.9)', 'rgba(255,209,102,0.85)');
  text(ctx, `🌇 DAY ${g.day} DONE`, W / 2, 206, 42, '#ffe9a8', 'center', 900);
  const rows = [
    ['Fish caught today', `${g.caughtToday}`],
    ['Catch value earned', `${g.earnedToday} coins`],
    ['Day goal', `${DAY_GOAL} coins ${g.earnedToday >= DAY_GOAL ? '✓ beaten!' : ''}`],
    ['Basket still unsold', `${basketValue(g)} coins (sell tomorrow)`],
    ['Purse', `${g.coins} coins`],
    ['Species in log', `${SPECIES.filter((s) => g.log[s.id].count > 0).length} / ${SPECIES.length}`],
    ['Best day ever', `${Math.max(g.bestDayValue, g.earnedToday)} coins`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 420, 262 + i * 36, 21, '#bfe9ff', 'left', 600);
    text(ctx, v, 860, 262 + i * 36, 21, '#ffffff', 'right', 800);
  });
  button(ctx, 'nextday', 500, 478, 280, 50, `▶  DAY ${g.day + 1}`, { size: 23 });
}

export function draw(ctx, g) {
  UI.buttons = [];
  const loc = LOCATIONS[g.location];
  drawSky(ctx, g, loc);
  drawWater(ctx, g, loc);

  // Ambient fish under the surface.
  for (const f of g.ambient) {
    const sp = speciesById(f.speciesId);
    drawFish(ctx, sp, f.x, f.y + Math.sin(f.phase * 0.7) * 5, sp.len * f.scale,
      f.dir, f.phase, { alpha: 0.62 });
  }

  // The visitor / hooked fish — the star of the line.
  if (g.visitor && g.phase !== 'caught') {
    const sp = speciesById(g.visitor.speciesId);
    const leaping = g.visitor.airborne || (g.phase === 'reeling' && g.fight && g.fight.surging > 0.45);
    const vy = g.visitor.airborne ? g.visitor.y : leaping ? WATER_Y - 54 : g.visitor.y;
    drawFish(ctx, sp, g.visitor.x, vy, sp.len * 1.18, g.visitor.dir, g.visitor.phase,
      { flip: leaping ? -0.55 : Math.sin(g.visitor.phase * 0.5) * 0.06 });
    if (g.phase === 'waiting' || g.phase === 'bite') {
      text(ctx, 'something is circling…', g.visitor.x, Math.min(H - 70, g.visitor.y + 58),
        16, 'rgba(220,246,255,0.85)', 'center', 600);
    }
  }

  // Ripples + particles.
  for (const r of g.ripples) {
    ctx.strokeStyle = `rgba(220,246,255,${clamp(r.alpha, 0, 1)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r * 1.7, r.r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tip = drawPierAndAngler(ctx, g, loc);
  drawLineAndBobber(ctx, g, tip);

  // Caught fish arcing onto the pier.
  if (g.phase === 'caught' && g.visitor) {
    const sp = speciesById(g.visitor.speciesId);
    const leap = clamp(g.visitor.leap, 0, 1);
    const fx = lerp(PIER_X + 120, PIER_X + 34, 1 - leap);
    const fy = DECK_Y - 40 - Math.sin(leap * Math.PI) * 120;
    drawFish(ctx, sp, fx, fy, sp.len * 1.25, -1, g.visitor.phase, { flip: -0.7 * leap });
  }

  for (const p of g.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawHud(ctx, g);
  drawChargeAndAim(ctx, g, tip);
  drawFightHud(ctx, g);
  drawCatchCard(ctx, g);
  if (g.overlay === 'shop') drawShop(ctx, g);
  if (g.overlay === 'log') drawLog(ctx, g);
  if (g.screen === 'title') drawTitle(ctx, g);
  if (g.screen === 'dayend') drawDayEnd(ctx, g);
  if (g.paused) {
    panel(ctx, 490, 300, 300, 110, 'rgba(10,24,52,0.88)');
    text(ctx, '⏸ PAUSED', W / 2, 342, 34, '#ffe9a8', 'center', 900);
    text(ctx, 'Press P to resume', W / 2, 380, 18, '#bfe9ff', 'center', 600);
  }

  for (const f of g.floaters) {
    ctx.globalAlpha = clamp(f.life / 1.2, 0, 1);
    text(ctx, f.text, f.x, f.y, f.size, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}
