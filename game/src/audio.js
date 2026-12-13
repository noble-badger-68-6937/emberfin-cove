// Emberfin Cove — every sound is synthesized with WebAudio: filtered-noise
// surf, a quiet chord pad, and one-shot blips for casts, bites, reels and
// catches. Nothing is loaded; the context starts on the first gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, { gain = 0.14, from = 900, to = 300, delay = 0, q = 0.8 } = {}) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(master);
    src.start(t0);
  }

  // Looping surf: white noise through a lowpass whose gain swells on an LFO.
  function startSurf() {
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.94 + (Math.random() * 2 - 1) * 0.06;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const amp = ctx.createGain();
    amp.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain).connect(amp.gain);
    src.connect(filter).connect(amp).connect(master);
    src.start();
    lfo.start();
  }

  // A soft G-major pad under everything, barely there.
  function startPad() {
    for (const freq of [196, 246.9, 293.7, 392]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const amp = ctx.createGain();
      amp.gain.value = 0.011;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + freq / 9000;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.005;
      lfo.connect(lfoGain).connect(amp.gain);
      osc.connect(amp).connect(master);
      osc.start();
      lfo.start();
    }
  }

  const sounds = {
    click: () => tone(660, 0.07, { type: 'triangle', gain: 0.1 }),
    cast: () => noise(0.42, { gain: 0.1, from: 500, to: 2400, q: 1.6 }),
    splash: () => { noise(0.34, { gain: 0.16, from: 1400, to: 420 }); tone(220, 0.16, { slide: -120, gain: 0.07 }); },
    plip: () => tone(840, 0.09, { slide: -420, gain: 0.07 }),
    bite: () => { tone(1180, 0.12, { type: 'square', gain: 0.06 }); tone(1560, 0.16, { type: 'square', gain: 0.06, delay: 0.09 }); },
    hook: () => { tone(520, 0.14, { slide: 380, gain: 0.12 }); noise(0.2, { gain: 0.1, from: 1200, to: 500 }); },
    reelTick: () => tone(1900, 0.03, { type: 'square', gain: 0.018 }),
    strain: () => tone(140, 0.4, { type: 'sawtooth', slide: 90, gain: 0.045 }),
    snap: () => { noise(0.12, { gain: 0.2, from: 3200, to: 900, q: 2.4 }); tone(180, 0.3, { slide: -110, gain: 0.1, delay: 0.03 }); },
    escape: () => tone(620, 0.32, { slide: -380, gain: 0.08 }),
    catch: () => [523.3, 659.3, 784].forEach((f, i) => tone(f, 0.24, { type: 'triangle', gain: 0.13, delay: i * 0.1 })),
    catchRare: () => [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) =>
      tone(f, 0.34, { type: 'triangle', gain: 0.14, delay: i * 0.11 })),
    coin: () => { tone(1318.5, 0.1, { type: 'square', gain: 0.05 }); tone(1760, 0.22, { type: 'square', gain: 0.05, delay: 0.07 }); },
    buy: () => { tone(784, 0.12, { type: 'triangle', gain: 0.12 }); tone(1174.7, 0.2, { type: 'triangle', gain: 0.12, delay: 0.08 }); },
    denied: () => tone(196, 0.18, { type: 'square', gain: 0.06 }),
    gull: () => tone(1350, 0.28, { slide: -520, gain: 0.035 }),
    dayEnd: () => [392, 329.6, 261.6].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.22 })),
  };

  return {
    // Call from the first key/click: browsers refuse audio before a gesture.
    unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      startSurf();
      startPad();
    },
    play(name) {
      if (sounds[name]) sounds[name]();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    get muted() { return muted; },
  };
}
