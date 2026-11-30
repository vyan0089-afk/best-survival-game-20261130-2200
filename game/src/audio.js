// Synthesised sound effects: every sound is an oscillator or filtered noise,
// so the game ships no audio files at all.
let ctx = null;
let master = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted || !ensureContext()) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; a failure here never stops the game.
  }
}

function noise(dur, vol, lowFreq) {
  if (muted || !ensureContext()) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  } catch {
    // Audio is decoration; a failure here never stops the game.
  }
}

/** Resume the audio context from a user gesture (browsers block it before one). */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

export function playPickup() {
  tone(660, 0.09, 'sine', 0.5, 880);
}

export function playChop() {
  noise(0.08, 0.5, 900);
  tone(140, 0.07, 'triangle', 0.4, 90);
}

export function playCraft() {
  tone(392, 0.1, 'triangle', 0.45);
  setTimeout(() => tone(523, 0.12, 'triangle', 0.45), 90);
  setTimeout(() => tone(659, 0.16, 'triangle', 0.45), 180);
}

export function playEat() {
  tone(300, 0.1, 'sine', 0.5, 520);
}

export function playHurt() {
  tone(180, 0.25, 'sawtooth', 0.5, 70);
  noise(0.18, 0.35, 500);
}

export function playSnarl() {
  tone(90, 0.5, 'sawtooth', 0.35, 60);
  noise(0.4, 0.25, 350);
}

export function playVictory() {
  [523, 659, 784, 1047].forEach((freq, i) => {
    setTimeout(() => tone(freq, 0.28, 'triangle', 0.5), i * 140);
  });
}

export function playClick() {
  tone(520, 0.05, 'square', 0.25);
}
