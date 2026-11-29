// Synthesised sound effects, made at run time with WebAudio: no audio files, no network.
// The context is created on the first user gesture; every call is guarded, so a browser
// without audio still plays silently.

let ctx = null;
let noiseBuffer = null;

export function initAudio() {
  try {
    if (ctx === null) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, endFreq, seconds, type, gainValue) {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), ctx.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noise(seconds, gainValue, filterFreq) {
  if (!ctx || !noiseBuffer) return;
  try {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export function playHit(heavy) {
  noise(heavy ? 0.16 : 0.09, heavy ? 0.5 : 0.35, heavy ? 900 : 1600);
  tone(heavy ? 160 : 220, 60, 0.12, 'square', 0.16);
}

export function playBlock() {
  tone(520, 340, 0.07, 'triangle', 0.14);
  noise(0.05, 0.16, 3200);
}

export function playJump() {
  tone(280, 520, 0.12, 'sine', 0.1);
}

export function playSpecial() {
  tone(180, 900, 0.28, 'sawtooth', 0.14);
  noise(0.25, 0.2, 2400);
}

export function playKO() {
  tone(320, 40, 0.7, 'sawtooth', 0.22);
  noise(0.5, 0.4, 700);
}

export function playSelect() {
  tone(660, 880, 0.09, 'triangle', 0.14);
}
