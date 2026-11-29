// Synthesised sounds: no audio files, everything comes from the Web Audio
// API. The context is created on the first user gesture, as browsers
// require, and every call is safe before that (it simply does nothing).
let ctx = null;
let master = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = value ? 0 : 0.5;
}

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start();
}

export function playThud(strength) {
  tone(70 + strength * 8, 0.14, 'sine', Math.min(0.5, 0.15 + strength * 0.05), 40);
  noise(0.08, Math.min(0.3, strength * 0.03), 400);
}

export function playCreak() {
  tone(180, 0.25, 'sawtooth', 0.08, 90);
}

export function playBoom() {
  noise(0.7, 0.6, 300);
  tone(55, 0.6, 'sine', 0.6, 28);
}

export function playClick() {
  tone(660, 0.06, 'square', 0.08);
}

export function playPop() {
  tone(320, 0.1, 'sine', 0.15, 640);
}

export function playWin() {
  tone(523, 0.16, 'sine', 0.2);
  setTimeout(() => tone(659, 0.16, 'sine', 0.2), 140);
  setTimeout(() => tone(784, 0.3, 'sine', 0.25), 280);
}
