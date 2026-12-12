// Emberfin Cove sound: every noise is synthesized with WebAudio — waves,
// cast whoosh, splash, bite plip, reel clicks, catch fanfare, coin chime.
// No audio files, no network. Starts on the first user gesture.

let ctx = null;
let master = null;
let muted = false;
let waveGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
  startWaves();
  startPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}
export const isMuted = () => muted;

function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// Slow filtered-noise surf, swelling on an LFO — the cove breathing.
function startWaves() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  waveGain = ctx.createGain();
  waveGain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain).connect(waveGain.gain);
  src.connect(filter).connect(waveGain).connect(master);
  src.start();
  lfo.start();
}

// A quiet dusk pad: two detuned triangles on a warm chord.
function startPad() {
  const notes = [196, 246.9, 293.7, 392];
  for (const f of notes) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = 0.012;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + Math.random() * 0.04;
    const lg = ctx.createGain();
    lg.gain.value = 0.006;
    lfo.connect(lg).connect(g.gain);
    osc.connect(g).connect(master);
    osc.start();
    lfo.start();
  }
}

function tone(freq, dur, { type = 'sine', vol = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, { freq = 900, vol = 0.14, type = 'bandpass', slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(Math.max(0.2, dur));
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  if (slide) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', vol: 0.08 }); },
  cast() { noiseBurst(0.45, { freq: 500, slide: 1600, vol: 0.10 }); },
  splash(big = false) {
    noiseBurst(big ? 0.6 : 0.35, { freq: 1400, slide: -900, vol: big ? 0.22 : 0.13, type: 'lowpass' });
    tone(big ? 220 : 330, 0.18, { slide: -140, vol: 0.06 });
  },
  plip() { tone(880, 0.12, { slide: -420, vol: 0.12 }); },
  bite() { tone(1180, 0.1, { type: 'square', vol: 0.05 }); tone(1560, 0.14, { delay: 0.08, vol: 0.1 }); },
  hook() { noiseBurst(0.2, { freq: 2000, slide: -1200, vol: 0.12 }); tone(520, 0.16, { slide: 260, vol: 0.1 }); },
  reelTick() { tone(1900 + Math.random() * 500, 0.03, { type: 'square', vol: 0.018 }); },
  strain() { tone(140, 0.25, { type: 'sawtooth', slide: 60, vol: 0.045 }); },
  snap() { noiseBurst(0.16, { freq: 3200, slide: -2400, vol: 0.2, type: 'highpass' }); tone(240, 0.4, { slide: -160, vol: 0.1 }); },
  escape() { tone(620, 0.35, { slide: -380, vol: 0.1 }); sfx.splash(); },
  coin() { tone(1320, 0.09, { type: 'square', vol: 0.045 }); tone(1760, 0.16, { type: 'square', vol: 0.045, delay: 0.07 }); },
  buy() { sfx.coin(); tone(880, 0.2, { delay: 0.14, vol: 0.08 }); },
  denied() { tone(190, 0.18, { type: 'square', vol: 0.06 }); },
  catchFanfare(rare = false) {
    const base = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046];
    base.forEach((f, i) => tone(f, 0.34, { type: 'triangle', vol: 0.13, delay: i * 0.09 }));
    if (rare) tone(1568, 0.6, { delay: 0.48, vol: 0.1 });
  },
  gull() { tone(1450, 0.22, { slide: -500, vol: 0.028 }); tone(1320, 0.18, { slide: -420, vol: 0.02, delay: 0.24 }); },
  dayEnd() { [392, 330, 262].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.1, delay: i * 0.22 })); },
};
