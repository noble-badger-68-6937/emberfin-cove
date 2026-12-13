// Emberfin Cove — all drawing. A side-view sunset cove painted fresh every
// frame: gradient sky, sinking sun, lighthouse, glittering water, a wooden
// pier, the angler, and fish whose colours come from config.js. The HUD
// always shows the counted catch, the basket value and the day goal, so
// every screenshot tells the whole story at a glance.

import {
  W, H, WATER_Y, PIER_Y, PIER_END_X, ANGLER_X, ROD_BASE, DAY_GOAL,
  SPECIES, LOCATIONS, SHOP_ITEMS, ROD_NAMES, BAIT_NAMES, LINE_NAMES,
  RARITY_COLORS, clamp, lerp, hash2, clockLabel,
} from './config.js';
import { basketValue, speciesFound, rodTip } from './world.js';

// Clickable regions, rebuilt every frame for main.js to hit-test.
export const UI = { buttons: [] };

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

function txt(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.84) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(14, 22, 42, ${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function button(ctx, id, x, y, w, h, label, { fill = '#e85d2a', size = 20, disabled = false } = {}) {
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = disabled ? 'rgba(90, 104, 128, 0.85)' : fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  txt(ctx, label, x + w / 2, y + h / 2 + 1, size, disabled ? '#c8d2de' : '#ffffff', 'center', 800);
  if (!disabled) UI.buttons.push({ id, x, y, w, h });
}

// ---- sky and scenery -------------------------------------------------------

function drawSky(ctx, w, loc) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, loc.sky[0]);
  g.addColorStop(0.45, loc.sky[1]);
  g.addColorStop(0.78, loc.sky[2]);
  g.addColorStop(1, loc.sky[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  // Stars fade in at night or as dusk deepens.
  const starAlpha = loc.night ? 0.95 : clamp((w.dayT - 0.62) / 0.3, 0, 0.8);
  if (starAlpha > 0.02) {
    for (let i = 0; i < 90; i++) {
      const x = hash2(i, 7) * W;
      const y = hash2(i, 13) * 240;
      const tw = 0.55 + 0.45 * Math.sin(w.t * 2.2 + i * 1.7);
      ctx.globalAlpha = starAlpha * tw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

function drawSunMoon(ctx, w, loc) {
  const x = 1076;
  const y = lerp(96, 292, w.dayT);
  const glow = ctx.createRadialGradient(x, y, 8, x, y, loc.night ? 130 : 210);
  glow.addColorStop(0, loc.glow);
  glow.addColorStop(1, 'rgba(255, 179, 92, 0)');
  ctx.globalAlpha = loc.night ? 0.35 : 0.55;
  ctx.fillStyle = glow;
  ctx.fillRect(x - 220, y - 220, 440, 440);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, loc.night ? 34 : 44, 0, Math.PI * 2);
  ctx.fillStyle = loc.sun;
  ctx.fill();
  if (loc.night) {
    ctx.fillStyle = 'rgba(180, 190, 205, 0.55)';
    for (const [dx, dy, r] of [[-11, -6, 7], [9, 8, 5], [13, -13, 4], [-4, 14, 4]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return { x, y };
}

function drawClouds(ctx, w, loc) {
  const color = loc.night ? 'rgba(110, 130, 180, 0.32)'
    : loc.reef ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 196, 160, 0.72)';
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const speed = 5 + hash2(i, 3) * 7;
    const x = ((hash2(i, 5) * 1500 + w.t * speed) % 1500) - 120;
    const y = 52 + hash2(i, 9) * 150;
    const s = 0.7 + hash2(i, 11) * 0.9;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -14, 24]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * s, y + dy * s, r * s * 1.5, r * s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBirds(ctx, w, loc) {
  if (loc.night) return;
  ctx.strokeStyle = 'rgba(43, 24, 64, 0.75)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = ((hash2(i, 21) * 1400 + w.t * (16 + i * 4)) % 1450) - 60;
    const y = 84 + hash2(i, 23) * 90 + Math.sin(w.t * 1.3 + i * 2) * 6;
    const flap = Math.sin(w.t * 7 + i * 1.9) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + flap);
    ctx.quadraticCurveTo(x - 4, y - 5, x, y);
    ctx.quadraticCurveTo(x + 4, y - 5, x + 13, y + flap);
    ctx.stroke();
  }
}

function drawHills(ctx, loc) {
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      const y = WATER_Y - (layer === 0
        ? 34 + Math.sin(x * 0.004 + 1.2) * 30 + Math.sin(x * 0.011) * 12
        : 12 + Math.sin(x * 0.006 + 4) * 18 + Math.sin(x * 0.017 + 2) * 7);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fillStyle = loc.hills[layer];
    ctx.globalAlpha = layer === 0 ? 0.75 : 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawLighthouse(ctx, w, loc) {
  const x = 1208;
  // Rocky foot in the water.
  ctx.fillStyle = loc.hills[1];
  ctx.beginPath();
  ctx.ellipse(x, WATER_Y + 8, 62, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  // Striped tower.
  for (let i = 0; i < 5; i++) {
    const y0 = WATER_Y - 8 - i * 32;
    const half = 21 - i * 2.2;
    ctx.fillStyle = i % 2 ? '#e8452c' : '#f6ead8';
    ctx.beginPath();
    ctx.moveTo(x - half, y0);
    ctx.lineTo(x + half, y0);
    ctx.lineTo(x + half - 2.2, y0 - 32);
    ctx.lineTo(x - half + 2.2, y0 - 32);
    ctx.closePath();
    ctx.fill();
  }
  const lampY = WATER_Y - 182;
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(x - 15, lampY - 4, 30, 8); // gallery
  ctx.fillRect(x - 10, lampY - 26, 20, 22); // lamp room
  ctx.beginPath(); // roof
  ctx.moveTo(x - 14, lampY - 26);
  ctx.lineTo(x, lampY - 44);
  ctx.lineTo(x + 14, lampY - 26);
  ctx.closePath();
  ctx.fill();
  const lit = loc.night || w.dayT > 0.45;
  ctx.fillStyle = lit ? '#ffe66d' : '#9db8cc';
  ctx.fillRect(x - 6, lampY - 22, 12, 14);
  if (lit) {
    const glow = ctx.createRadialGradient(x, lampY - 15, 2, x, lampY - 15, 70);
    glow.addColorStop(0, 'rgba(255, 230, 109, 0.75)');
    glow.addColorStop(1, 'rgba(255, 230, 109, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, lampY - 85, 140, 140);
    // Sweeping beam.
    const ang = Math.PI + Math.sin(w.t * 0.45) * 0.38;
    ctx.save();
    ctx.translate(x, lampY - 15);
    ctx.rotate(ang);
    const beam = ctx.createLinearGradient(0, 0, 300, 0);
    beam.addColorStop(0, 'rgba(255, 238, 160, 0.30)');
    beam.addColorStop(1, 'rgba(255, 238, 160, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(300, -34);
    ctx.lineTo(300, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawWater(ctx, w, loc, sun) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, loc.water[0]);
  g.addColorStop(0.45, loc.water[1]);
  g.addColorStop(1, loc.water[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Sun glitter path under the sun (or moon).
  for (let i = 0; i < 46; i++) {
    const yy = WATER_Y + 8 + i * 8.4;
    const spread = 26 + i * 2.6;
    const xx = sun.x + (hash2(i, Math.floor(w.t * 2.4)) - 0.5) * spread * 2;
    const len = 12 + hash2(i, 31) * 34;
    ctx.globalAlpha = (loc.night ? 0.20 : 0.34) * (1 - i / 60);
    ctx.fillStyle = loc.night ? '#cfe0ff' : '#ffd9a0';
    ctx.fillRect(xx - len / 2, yy, len, 3);
  }
  ctx.globalAlpha = 1;
  // Rolling wave lines.
  for (let row = 0; row < 4; row++) {
    const baseY = WATER_Y + 16 + row * 62;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = baseY + Math.sin(x * 0.018 + w.t * (1.1 + row * 0.22) + row * 2.1) * 3.4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.20 - row * 0.035})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Slanted light rays under the surface.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(w.t * 0.3 + i) * 14;
    const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
    grad.addColorStop(0, loc.night ? 'rgba(140, 170, 230, 0.10)' : 'rgba(255, 205, 140, 0.13)');
    grad.addColorStop(1, 'rgba(255, 205, 140, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y);
    ctx.lineTo(x + 54, WATER_Y);
    ctx.lineTo(x - 60, H);
    ctx.lineTo(x - 150, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Bright surface line.
  ctx.fillStyle = 'rgba(255, 240, 210, 0.65)';
  ctx.fillRect(0, WATER_Y - 1, W, 2.5);
}

function drawSeabed(ctx, w, loc) {
  ctx.fillStyle = loc.reef ? '#e6d29a' : loc.deep;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, 656 + Math.sin(x * 0.008 + 2) * 12);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  if (loc.reef) {
    // Coral fans and branches on the sand.
    const corals = ['#ff7a9e', '#ff9a5a', '#c792ff', '#ff5d73'];
    for (let i = 0; i < 14; i++) {
      const x = 350 + hash2(i, 41) * 900;
      const y = 668 + hash2(i, 43) * 34;
      const s = 0.7 + hash2(i, 47) * 0.9;
      ctx.strokeStyle = corals[i % corals.length];
      ctx.lineWidth = 4 * s;
      ctx.lineCap = 'round';
      for (let b = -2; b <= 2; b++) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + b * 9 * s, y - 22 * s, x + b * 16 * s, y - (34 - Math.abs(b) * 6) * s);
        ctx.stroke();
      }
    }
  } else {
    // Kelp strands swaying up from the deep floor.
    ctx.strokeStyle = loc.night ? 'rgba(40, 110, 90, 0.8)' : 'rgba(46, 160, 110, 0.75)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = 330 + hash2(i, 51) * 920;
      const tall = 54 + hash2(i, 53) * 80;
      ctx.beginPath();
      ctx.moveTo(x, H - 6);
      for (let s = 1; s <= 4; s++) {
        ctx.lineTo(x + Math.sin(w.t * 0.9 + i + s * 1.1) * 7 * s * 0.4, H - 6 - (tall / 4) * s);
      }
      ctx.stroke();
    }
  }
  // Rising bubbles.
  ctx.strokeStyle = 'rgba(220, 245, 255, 0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const x = 340 + hash2(i, 61) * 910 + Math.sin(w.t * 2 + i) * 4;
    const y = 700 - ((w.t * (16 + hash2(i, 63) * 22) + hash2(i, 67) * 380) % 356);
    ctx.beginPath();
    ctx.arc(x, y, 2 + hash2(i, 71) * 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---- fish ------------------------------------------------------------------

// One fish, head toward +x before the dir flip. Wagging tail, teardrop body
// with a pale belly, fins, spots, gill and eye; the lanternfish carries a
// glowing lure and the catfish whiskers. Silhouette mode for the catch log.
export function drawFish(ctx, species, x, y, len, dir, t, opts = {}) {
  const { alpha = 1, silhouette = false, tilt = 0 } = opts;
  const slim = species.id === 'eel' ? 0.55 : 1;
  const halfH = len * 0.21 * slim;
  const wag = Math.sin(t * 8 + x * 0.02) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * dir);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const body = silhouette ? '#22304a' : species.body;
  const belly = silhouette ? '#22304a' : species.belly;
  const fin = silhouette ? '#1a2740' : species.fin;
  // Tail fin, wagging.
  ctx.save();
  ctx.translate(-len * 0.40, 0);
  ctx.rotate(wag);
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-len * 0.24, -halfH * 1.25);
  ctx.quadraticCurveTo(-len * 0.16, 0, -len * 0.24, halfH * 1.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Dorsal fin.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.18, -halfH * 0.82);
  ctx.quadraticCurveTo(len * 0.02, -halfH * 1.55, len * 0.20, -halfH * 0.78);
  ctx.quadraticCurveTo(0, -halfH * 0.55, -len * 0.18, -halfH * 0.82);
  ctx.fill();
  // Body.
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.quadraticCurveTo(len * 0.28, -halfH * 1.12, -len * 0.05, -halfH);
    ctx.quadraticCurveTo(-len * 0.34, -halfH * 0.8, -len * 0.44, 0);
    ctx.quadraticCurveTo(-len * 0.34, halfH * 0.8, -len * 0.05, halfH);
    ctx.quadraticCurveTo(len * 0.28, halfH * 1.12, len * 0.5, 0);
    ctx.closePath();
  };
  bodyPath();
  const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
  grad.addColorStop(0, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.fill();
  if (!silhouette) {
    // Spots, clipped to the body.
    ctx.save();
    bodyPath();
    ctx.clip();
    ctx.fillStyle = species.spots;
    ctx.globalAlpha = alpha * 0.75;
    for (let i = 0; i < 6; i++) {
      const sx = -len * 0.3 + hash2(i, species.len) * len * 0.62;
      const sy = (hash2(i, species.len + 3) - 0.5) * halfH * 1.3;
      ctx.beginPath();
      ctx.arc(sx, sy, len * (0.028 + hash2(i, 5) * 0.03), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = alpha;
  }
  // Pectoral fin.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, halfH * 0.25);
  ctx.quadraticCurveTo(len * 0.02, halfH * 1.05, -len * 0.10, halfH * 0.95);
  ctx.quadraticCurveTo(len * 0.02, halfH * 0.45, len * 0.16, halfH * 0.25);
  ctx.fill();
  if (!silhouette) {
    // Gill curve.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = Math.max(1.4, len * 0.016);
    ctx.beginPath();
    ctx.arc(len * 0.30, 0, halfH * 0.78, -1.05, 1.05);
    ctx.stroke();
    // Eye and mouth.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(len * 0.36, -halfH * 0.30, len * 0.052, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14202e';
    ctx.beginPath();
    ctx.arc(len * 0.375, -halfH * 0.30, len * 0.028, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = Math.max(1.2, len * 0.014);
    ctx.beginPath();
    ctx.arc(len * 0.47, halfH * 0.12, len * 0.045, 0.4, 2.2);
    ctx.stroke();
    if (species.whiskers) {
      ctx.strokeStyle = species.belly;
      ctx.lineWidth = Math.max(1.4, len * 0.016);
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, halfH * 0.18 * s);
        ctx.quadraticCurveTo(len * 0.66, halfH * 0.55 * s, len * 0.60, halfH * 1.15 * s);
        ctx.stroke();
      }
    }
    if (species.lure) {
      ctx.strokeStyle = species.fin;
      ctx.lineWidth = Math.max(1.6, len * 0.02);
      ctx.beginPath();
      ctx.moveTo(len * 0.30, -halfH * 0.9);
      ctx.quadraticCurveTo(len * 0.52, -halfH * 1.9, len * 0.68, -halfH * 1.35);
      ctx.stroke();
      const glow = ctx.createRadialGradient(len * 0.68, -halfH * 1.35, 1, len * 0.68, -halfH * 1.35, len * 0.30);
      glow.addColorStop(0, 'rgba(255, 230, 109, 0.95)');
      glow.addColorStop(1, 'rgba(255, 230, 109, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(len * 0.68, -halfH * 1.35, len * 0.30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(len * 0.68, -halfH * 1.35, len * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---- pier, angler, rod -----------------------------------------------------

function drawPier(ctx, w, loc) {
  // Pilings and cross braces down into the water.
  ctx.fillStyle = loc.pierDark;
  for (const x of [36, 126, 216, 278]) ctx.fillRect(x, PIER_Y, 15, 128);
  ctx.strokeStyle = loc.pierDark;
  ctx.lineWidth = 8;
  for (const [x0, x1] of [[43, 133], [133, 223], [223, 285]]) {
    ctx.beginPath();
    ctx.moveTo(x0, PIER_Y + 96);
    ctx.lineTo(x1, PIER_Y + 16);
    ctx.stroke();
  }
  // Deck planks.
  ctx.fillStyle = loc.pier;
  ctx.fillRect(0, PIER_Y, PIER_END_X + 6, 15);
  ctx.fillStyle = loc.pierDark;
  ctx.fillRect(0, PIER_Y + 15, PIER_END_X + 6, 6);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 18; x < PIER_END_X; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, PIER_Y + 1);
    ctx.lineTo(x, PIER_Y + 14);
    ctx.stroke();
  }
  // Lantern post, glowing harder as dusk falls.
  const lx = 62;
  ctx.fillStyle = loc.pierDark;
  ctx.fillRect(lx - 4, 218, 8, PIER_Y - 218);
  ctx.fillRect(lx - 4, 214, 34, 7);
  const lampGlow = 0.35 + w.dayT * 0.65;
  const glow = ctx.createRadialGradient(lx + 26, 238, 2, lx + 26, 238, 66);
  glow.addColorStop(0, `rgba(255, 196, 92, ${0.65 * lampGlow})`);
  glow.addColorStop(1, 'rgba(255, 196, 92, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 44, 168, 140, 140);
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(lx + 15, 221, 22, 5);
  ctx.fillStyle = '#ffcf7d';
  ctx.fillRect(lx + 18, 226, 16, 20);
  ctx.strokeStyle = '#2b2f3a';
  ctx.lineWidth = 2;
  ctx.strokeRect(lx + 18, 226, 16, 20);
  // Bucket with the latest catch peeking out, and a tackle box.
  const bx = 148;
  ctx.fillStyle = '#4a6b8a';
  ctx.beginPath();
  ctx.moveTo(bx - 24, PIER_Y - 34);
  ctx.lineTo(bx + 24, PIER_Y - 34);
  ctx.lineTo(bx + 18, PIER_Y);
  ctx.lineTo(bx - 18, PIER_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#38536e';
  ctx.fillRect(bx - 26, PIER_Y - 38, 52, 7);
  if (w.basket.length > 0) {
    const latest = SPECIES.find((s) => s.id === w.basket[w.basket.length - 1].speciesId);
    drawFish(ctx, latest, bx + 2, PIER_Y - 44, 52, 1, w.t, { tilt: -0.5 });
  }
  ctx.fillStyle = '#c73e3e';
  roundRect(ctx, 188, PIER_Y - 26, 44, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#8f2a2a';
  ctx.fillRect(188, PIER_Y - 26, 44, 7);
  ctx.strokeStyle = '#5e1c1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(210, PIER_Y - 26, 11, Math.PI, 0);
  ctx.stroke();
}

function drawAngler(ctx, w) {
  const x = ANGLER_X;
  const lean = w.phase === 'charging' ? -7 : w.phase === 'reeling' ? -10
    : w.phase === 'caught' ? 5 : -2;
  // Boots and legs.
  ctx.fillStyle = '#37424f';
  ctx.fillRect(x - 16, PIER_Y - 52, 12, 52);
  ctx.fillRect(x + 5, PIER_Y - 52, 12, 52);
  ctx.fillStyle = '#22303e';
  ctx.fillRect(x - 20, PIER_Y - 9, 20, 9);
  ctx.fillRect(x + 3, PIER_Y - 9, 20, 9);
  // Orange coat, leaning with the phase.
  const coat = ctx.createLinearGradient(x, 252, x, PIER_Y - 40);
  coat.addColorStop(0, '#ff8c42');
  coat.addColorStop(1, '#e85d2a');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 19, PIER_Y - 42);
  ctx.lineTo(x - 15 + lean, 258);
  ctx.quadraticCurveTo(x + lean, 246, x + 16 + lean, 258);
  ctx.lineTo(x + 20, PIER_Y - 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a4a1f';
  ctx.fillRect(x - 18, PIER_Y - 58, 37, 8); // belt
  // Teal scarf, fluttering in the sea breeze.
  const flutter = Math.sin(w.t * 5.2) * 5;
  ctx.fillStyle = '#1b9aaa';
  ctx.beginPath();
  ctx.moveTo(x - 8 + lean, 256);
  ctx.quadraticCurveTo(x - 40, 262 + flutter, x - 52, 282 + flutter * 1.6);
  ctx.quadraticCurveTo(x - 34, 282, x - 6 + lean, 270);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 11 + lean, 248, 24, 11);
  // Head and straw hat.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(x + 2 + lean, 232, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2f3a';
  ctx.beginPath();
  ctx.arc(x + 10 + lean, 230, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.ellipse(x + 2 + lean, 219, 27, 6.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 2 + lean, 214, 15, 10, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c73e3e';
  ctx.fillRect(x - 13 + lean, 215, 30, 5);
  // Arms reaching to the rod grip.
  ctx.strokeStyle = '#e85d2a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12 + lean, 266);
  ctx.quadraticCurveTo(x + 26, 276, ROD_BASE.x + 2, ROD_BASE.y + 2);
  ctx.stroke();
  ctx.strokeStyle = '#d9511f';
  ctx.beginPath();
  ctx.moveTo(x + 8 + lean, 274);
  ctx.quadraticCurveTo(x + 20, 288, ROD_BASE.x - 8, ROD_BASE.y + 14);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(ROD_BASE.x + 2, ROD_BASE.y + 2, 6, 0, Math.PI * 2);
  ctx.arc(ROD_BASE.x - 8, ROD_BASE.y + 14, 6, 0, Math.PI * 2);
  ctx.fill();
}

// Rod as a tapered flexing curve, line sagging by tension, bobber with its
// red bite badge. Returns nothing; draws over the angler's hands.
function drawRodLineBobber(ctx, w) {
  const tip = rodTip(w);
  const rodColors = ['#8a6a42', '#c9a35c', '#ff9a5a'];
  const ctrl = {
    x: (ROD_BASE.x + tip.x) / 2,
    y: (ROD_BASE.y + tip.y) / 2 - w.rodBend * 26,
  };
  for (let i = 0; i < 8; i++) {
    const t0 = i / 8;
    const t1 = (i + 1) / 8;
    const p = (t) => ({
      x: (1 - t) * (1 - t) * ROD_BASE.x + 2 * (1 - t) * t * ctrl.x + t * t * tip.x,
      y: (1 - t) * (1 - t) * ROD_BASE.y + 2 * (1 - t) * t * ctrl.y + t * t * tip.y,
    });
    const a = p(t0);
    const b = p(t1);
    ctx.strokeStyle = rodColors[w.gear.rod];
    ctx.lineWidth = lerp(5.5, 1.6, t0);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Reel spool.
  ctx.fillStyle = '#2b2f3a';
  ctx.beginPath();
  ctx.arc(ROD_BASE.x + 4, ROD_BASE.y + 13, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8d2de';
  ctx.beginPath();
  ctx.arc(ROD_BASE.x + 4, ROD_BASE.y + 13, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Where the line ends: fish mouth, bobber, or dangling at the tip.
  let target = null;
  const v = w.visitor;
  if (v && (w.phase === 'reeling' || w.phase === 'caught' || w.screen === 'title')) {
    target = { x: v.x + v.dir * v.species.len * 0.48, y: v.y };
  } else if (w.bobber) {
    target = { x: w.bobber.x, y: w.bobber.y };
  } else {
    target = { x: tip.x + 7 + Math.sin(w.t * 1.8) * 4, y: tip.y + 48 };
  }
  const tension = w.phase === 'reeling' && w.fight ? w.fight.tension : 30;
  const sag = clamp(64 - tension * 0.6, 4, 64);
  ctx.strokeStyle = tension > 84 ? 'rgba(255, 84, 84, 0.95)' : 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();

  // Bobber (not while the fish itself is on the line end).
  const showBobber = !(v && (w.phase === 'caught' || w.screen === 'title'));
  if (showBobber) {
    const bx = w.bobber ? w.bobber.x : target.x;
    const by = w.bobber ? w.bobber.y : target.y;
    ctx.fillStyle = '#f6f2ea';
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath();
    ctx.arc(bx, by, 9, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8452c';
    ctx.fillRect(bx - 1.6, by - 17, 3.2, 9);
    if (w.phase === 'bite') {
      const pulse = 1 + Math.sin(w.t * 14) * 0.16;
      ctx.save();
      ctx.translate(bx, by - 46);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e8452c';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      txt(ctx, '!', 0, 1, 26, '#ffffff', 'center', 900);
      ctx.restore();
    }
  }
}

// ---- HUD and panels --------------------------------------------------------

function drawHud(ctx, w, loc) {
  panel(ctx, 14, 12, 858, 62);
  txt(ctx, `🎣 CAUGHT ${w.caughtTotal}`, 36, 44, 31, '#ffd166', 'left', 900);
  txt(ctx, `🧺 Basket ${basketValue(w)}c`, 322, 44, 25, '#b8f1cc');
  txt(ctx, `🪙 ${w.coins}`, 548, 44, 25, '#ffe9a3');
  txt(ctx, `🕓 ${clockLabel(w.dayT)}  Day ${w.day}`, 662, 44, 23, '#cfe0ff');
  panel(ctx, 886, 12, 380, 62);
  txt(ctx, loc.name, 1076, 33, 23, '#ffffff', 'center', 800);
  txt(ctx, `Day goal ${DAY_GOAL}c · earned ${w.earnedToday}c`, 1076, 58, 18,
    w.earnedToday >= DAY_GOAL ? '#7be0a3' : '#c8d2de', 'center', 600);
  // Day-progress ribbon with a travelling sun dot.
  roundRect(ctx, 14, 80, W - 28, 7, 3.5);
  ctx.fillStyle = 'rgba(14, 22, 42, 0.55)';
  ctx.fill();
  const fillW = (W - 28) * clamp(w.dayT, 0, 1);
  if (fillW > 4) {
    const g = ctx.createLinearGradient(14, 0, W - 14, 0);
    g.addColorStop(0, '#ffd166');
    g.addColorStop(1, '#ff7a45');
    roundRect(ctx, 14, 80, fillW, 7, 3.5);
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(14 + fillW, 83.5, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3b0';
  ctx.fill();
  // Message banner.
  if (w.message && w.messageT > 0) {
    ctx.font = `700 21px ${FONT}`;
    const tw = ctx.measureText(w.message).width;
    panel(ctx, 640 - tw / 2 - 26, 98, tw + 52, 42, 0.78);
    txt(ctx, w.message, 640, 120, 21, '#fff6e0', 'center');
  }
  // Controls hint and overlay buttons.
  txt(ctx, 'SPACE hold/release: cast & reel · B shop · L log · 1–3 spots · P pause · M mute',
    18, H - 18, 16, 'rgba(255,255,255,0.72)', 'left', 600);
  if (w.screen === 'play' && !w.overlay) {
    button(ctx, 'shop', 1036, H - 56, 112, 42, '🛒 Shop', { fill: '#1b7f8e', size: 19 });
    button(ctx, 'log', 1156, H - 56, 112, 42, '📖 Log', { fill: '#4c3575', size: 19 });
  }
}

function drawAimGuide(ctx, w) {
  if (w.screen !== 'play' || w.overlay) return;
  if (w.phase !== 'aim' && w.phase !== 'charging') return;
  const tip = rodTip(w);
  const charge = w.phase === 'charging' ? w.charge : 0.62;
  const power = 262 + charge * (402 + w.gear.rod * 56);
  let x = tip.x;
  let y = tip.y;
  let vx = Math.cos(w.aimAngle) * power;
  let vy = Math.sin(w.aimAngle) * power;
  const step = 0.085;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 40 && y < WATER_Y; i++) {
    vy += 640 * step;
    x += vx * step;
    y += vy * step;
    if (i % 2 === 0 && y < WATER_Y) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const landX = clamp(x, 60, W - 40);
  const label = landX < 560 ? 'SHALLOWS' : landX < 900 ? 'MID WATER' : 'DEEP · rare fish';
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(landX, WATER_Y + 5, 34, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `800 16px ${FONT}`;
  const tw = ctx.measureText(label).width;
  panel(ctx, landX - tw / 2 - 12, WATER_Y - 42, tw + 24, 30, 0.72);
  txt(ctx, label, landX, WATER_Y - 26, 16, '#ffd166', 'center', 800);
  if (w.phase === 'charging') {
    panel(ctx, 360, 168, 560, 72);
    txt(ctx, 'CAST POWER', 384, 192, 19, '#cfe0ff');
    txt(ctx, `${Math.round(w.charge * 100)}%`, 896, 192, 22, '#ffd166', 'right', 900);
    roundRect(ctx, 384, 208, 512, 18, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    if (w.charge > 0.01) {
      const g = ctx.createLinearGradient(384, 0, 896, 0);
      g.addColorStop(0, '#7be0a3');
      g.addColorStop(0.65, '#ffd166');
      g.addColorStop(1, '#ff7a45');
      roundRect(ctx, 384, 208, 512 * w.charge, 18, 9);
      ctx.fillStyle = g;
      ctx.fill();
    }
  }
}

function drawFightHud(ctx, w) {
  if (w.screen !== 'play' || w.phase !== 'reeling' || !w.fight) return;
  const f = w.fight;
  panel(ctx, 382, 152, 596, 122);
  const title = f.surging ? '⚠ IT SURGES — EASE OFF!'
    : '🎣 REELING — hold to pull, release to rest';
  txt(ctx, title, 680, 178, 23, f.surging ? '#ff9a8a' : '#ffffff', 'center', 900);
  // Tension bar: green zone 32-78, red past 86, needle on top.
  const bx = 402;
  const bw = 556;
  const by = 196;
  roundRect(ctx, bx, by, bw, 30, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.fillStyle = 'rgba(123, 224, 163, 0.75)';
  ctx.fillRect(bx + bw * 0.32, by + 3, bw * 0.46, 24);
  ctx.fillStyle = 'rgba(232, 69, 44, 0.8)';
  ctx.fillRect(bx + bw * 0.86, by + 3, bw * 0.14 - 3, 24);
  const nx = bx + bw * clamp(f.tension, 0, 100) / 100;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, by - 7);
  ctx.lineTo(nx - 8, by - 19);
  ctx.lineTo(nx + 8, by - 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(nx - 2, by - 4, 4, 38);
  txt(ctx, `${Math.round(f.tension)}`, bx + bw - 8, by + 16, 19, '#ffffff', 'right', 900);
  // Distance and stamina row.
  txt(ctx, `📏 ${Math.max(0, f.distance).toFixed(0)} m`, bx, 252, 20, '#cfe0ff');
  roundRect(ctx, bx + 104, 244, 300, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  roundRect(ctx, bx + 104, 244, 300 * clamp(1 - f.distance / 96, 0, 1), 14, 7);
  ctx.fillStyle = '#6ec6ff';
  ctx.fill();
  if (f.tension < 9) {
    txt(ctx, '⚠ SLACK LINE!', bx + bw, 252, 20, '#ff9a8a', 'right', 900);
  } else {
    const hearts = clamp(Math.ceil(f.stamina / 0.45), 1, 3);
    txt(ctx, '♥'.repeat(hearts) + '♡'.repeat(3 - hearts), bx + bw, 252, 22, '#ff8fa3', 'right', 900);
  }
}

function drawCatchCard(ctx, w) {
  if (w.phase !== 'caught' || !w.lastCatch) return;
  const c = w.lastCatch;
  panel(ctx, 470, 150, 540, 252, 0.9);
  txt(ctx, c.isNew ? '✦ NEW SPECIES! ✦' : '🎣 CAUGHT!', 740, 186, 34,
    c.isNew ? '#ffd166' : '#ffffff', 'center', 900);
  drawFish(ctx, c.species, 740, 252, c.species.len * 1.12, 1, w.t);
  txt(ctx, c.species.name, 740, 316, 32, '#ffffff', 'center', 900);
  const best = c.isBest ? ' · ★ personal best' : '';
  txt(ctx, `${c.species.rarity} · ${c.kg.toFixed(1)} kg · worth ${c.value}c${best}`,
    740, 348, 20, RARITY_COLORS[c.species.rarity], 'center', 700);
  txt(ctx, `Catch #${c.count} counted · basket ${basketValue(w)}c · press SPACE`,
    740, 380, 18, '#c8d2de', 'center', 600);
}

function drawShopPanel(ctx, w) {
  if (w.overlay !== 'shop') return;
  panel(ctx, 600, 96, 656, 596, 0.92);
  txt(ctx, '🛒 TACKLE SHOP', 628, 134, 34, '#ffd166', 'left', 900);
  button(ctx, 'close', 1132, 112, 100, 38, 'CLOSE (B)', { fill: '#4a5a72', size: 16 });
  txt(ctx, `🪙 ${w.coins} coins`, 1228, 168, 22, '#ffe9a3', 'right', 800);
  txt(ctx, `Basket ${basketValue(w)}c · earned today ${w.earnedToday}c / goal ${DAY_GOAL}c`,
    628, 168, 19, '#c8d2de');
  const value = basketValue(w);
  button(ctx, 'sell', 628, 192, 600, 52,
    value > 0 ? `SELL BASKET  +${value}c` : 'BASKET IS EMPTY — GO CATCH SOMETHING!',
    { fill: '#2e9e5b', size: 23, disabled: value <= 0 });
  txt(ctx, `Equipped: ${ROD_NAMES[w.gear.rod]} · ${BAIT_NAMES[w.gear.bait]} · ${LINE_NAMES[w.gear.line]}`,
    628, 272, 18, '#9fd8e8');
  SHOP_ITEMS.forEach((item, i) => {
    const y = 300 + i * 54;
    const owned = w.gear[item.kind] >= item.tier;
    roundRect(ctx, 628, y, 600, 48, 10);
    ctx.fillStyle = owned ? 'rgba(123, 224, 163, 0.13)' : 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    txt(ctx, item.name, 646, y + 16, 21, '#ffffff', 'left', 800);
    txt(ctx, item.desc, 646, y + 36, 16, '#aebdd2', 'left', 600);
    button(ctx, `buy:${item.id}`, 1084, y + 5, 130, 38,
      owned ? 'OWNED ✓' : `🪙 ${item.price}c`,
      { fill: '#e85d2a', size: 18, disabled: owned || w.coins < item.price });
  });
  const spots = LOCATIONS.map((loc, i) => {
    const lock = w.unlocked[i] || w.coins >= loc.unlock ? '' : ` (🔒${loc.unlock}c)`;
    const short = loc.name.replace(' Shallows', '').replace('Emberfin Cove', 'Emberfin Cove');
    return `${i + 1} ${short}${lock}`;
  }).join(' · ');
  txt(ctx, `Spots: ${spots}`, 628, 654, 17, '#ffd9a0');
}

function drawLogPanel(ctx, w) {
  if (w.overlay !== 'log') return;
  panel(ctx, 600, 96, 656, 596, 0.92);
  txt(ctx, '📖 CATCH LOG', 628, 134, 34, '#ffd166', 'left', 900);
  button(ctx, 'close', 1132, 112, 100, 38, 'CLOSE (L)', { fill: '#4a5a72', size: 16 });
  txt(ctx, `${speciesFound(w)} / 8 species · ${w.caughtTotal} caught all-time`,
    628, 170, 20, '#c8d2de');
  txt(ctx, `Today: ${w.caughtToday} caught · ${w.earnedToday}c earned · goal ${DAY_GOAL}c`,
    1228, 170, 18, '#9fd8e8', 'right');
  SPECIES.forEach((s, i) => {
    const y = 196 + i * 60;
    const entry = w.log[s.id];
    const found = entry.count > 0;
    roundRect(ctx, 628, y, 600, 54, 10);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    drawFish(ctx, s, 692, y + 27, 76, 1, w.t, { silhouette: !found });
    txt(ctx, found ? s.name : '???', 752, y + 18, 21, found ? '#ffffff' : '#7d8ea6', 'left', 800);
    const sub = found
      ? `${s.rarity} · best ${entry.bestKg.toFixed(1)} kg · ${s.coinsPerKg}c/kg`
      : `${s.rarity} · not yet — ${s.depth > 0.55 ? 'try a long cast into deep water' : 'try the shallows at dusk'}`;
    txt(ctx, sub, 752, y + 40, 16, found ? RARITY_COLORS[s.rarity] : '#7d8ea6', 'left', 600);
    txt(ctx, found ? `×${entry.count}` : '×0', 1206, y + 27, 24,
      found ? '#ffd166' : '#5c6c84', 'right', 900);
  });
}

function drawTitle(ctx, w) {
  if (w.screen !== 'title') return;
  panel(ctx, 330, 84, 620, 178, 0.82);
  txt(ctx, '✦ EMBERFIN COVE ✦', 640, 126, 50, '#ffd166', 'center', 900);
  txt(ctx, 'Cast far, hook the bite, ride the tension!', 640, 164, 23, '#ffffff', 'center', 700);
  txt(ctx, '8 species · 3 fishing spots · tackle upgrades · a day that ends at dusk',
    640, 192, 17, '#c8d2de', 'center', 600);
  button(ctx, 'start', 490, 206, 300, 46, '▶ START FISHING', { fill: '#e85d2a', size: 22 });
}

function drawDayEnd(ctx, w) {
  if (w.screen !== 'dayend') return;
  panel(ctx, 340, 118, 600, 436, 0.92);
  txt(ctx, `🌅 DAY ${w.day} OVER`, 640, 164, 40, '#ffd166', 'center', 900);
  const goalMet = w.earnedToday >= DAY_GOAL;
  txt(ctx, goalMet ? `🏆 Day goal smashed — ${w.earnedToday}c of ${DAY_GOAL}c!`
    : `Day goal ${DAY_GOAL}c — you landed ${w.earnedToday}c. Tomorrow!`,
    640, 206, 21, goalMet ? '#7be0a3' : '#c8d2de', 'center', 700);
  const rows = [
    ['🎣 Fish caught today', `${w.caughtToday}`],
    ['🧺 Basket still unsold', `${basketValue(w)}c`],
    ['🪙 Coins in purse', `${w.coins}c`],
    ['📖 Species in the log', `${speciesFound(w)} / 8`],
    ['⭐ Best day so far', `${Math.max(w.bestDayValue, w.earnedToday)}c`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 256 + i * 46;
    txt(ctx, label, 396, y, 22, '#e8eef7');
    txt(ctx, value, 884, y, 22, '#ffd166', 'right', 900);
  });
  button(ctx, 'nextday', 490, 478, 300, 50, `▶ DAY ${w.day + 1}`, { fill: '#e85d2a', size: 23 });
}

function drawFx(ctx, w) {
  for (const r of w.ripples) {
    ctx.strokeStyle = `rgba(230, 248, 255, ${Math.max(0, r.a)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of w.particles) {
    ctx.globalAlpha = clamp(1 - p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of w.floaters) {
    ctx.globalAlpha = clamp(1 - Math.max(0, f.life - 1.5) / 0.9, 0, 1);
    ctx.font = `900 ${f.size}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 16, 32, 0.75)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

// ---- frame -----------------------------------------------------------------

export function draw(ctx, w) {
  UI.buttons = [];
  const loc = LOCATIONS[w.location];
  drawSky(ctx, w, loc);
  const sun = drawSunMoon(ctx, w, loc);
  drawClouds(ctx, w, loc);
  drawBirds(ctx, w, loc);
  drawHills(ctx, loc);
  drawLighthouse(ctx, w, loc);
  drawWater(ctx, w, loc, sun);
  drawSeabed(ctx, w, loc);
  // Ambient fish under the surface.
  for (const f of w.ambient) {
    drawFish(ctx, f.species, f.x, f.y + Math.sin(w.t * 1.6 + f.phase) * 5,
      f.species.len * 0.72, f.dir, w.t, { alpha: 0.62 });
  }
  // The visitor / hooked / caught fish — the star of every frame.
  if (w.visitor) {
    const v = w.visitor;
    const tilt = v.airborne ? -0.42 : Math.sin(w.t * 3) * 0.05;
    drawFish(ctx, v.species, v.x, v.y, v.species.len, v.dir, w.t, { tilt });
  }
  drawPier(ctx, w, loc);
  drawAngler(ctx, w);
  drawRodLineBobber(ctx, w);
  drawFx(ctx, w);
  drawHud(ctx, w, loc);
  drawAimGuide(ctx, w);
  drawFightHud(ctx, w);
  drawCatchCard(ctx, w);
  drawShopPanel(ctx, w);
  drawLogPanel(ctx, w);
  drawTitle(ctx, w);
  drawDayEnd(ctx, w);
  if (w.paused) {
    ctx.fillStyle = 'rgba(6, 10, 22, 0.55)';
    ctx.fillRect(0, 0, W, H);
    txt(ctx, '⏸ PAUSED', 640, 330, 46, '#ffffff', 'center', 900);
    txt(ctx, 'Press P to keep fishing', 640, 378, 21, '#c8d2de', 'center', 600);
  }
}
