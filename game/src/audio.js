// Willowmere — synthesized sound. No audio files: every effect is a few
// oscillators and filtered noise, and a soft pad follows the time of day.

let ctx = null;
let master = null;
let padOsc = [];
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startPad();
  } catch (err) {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol || 0.16, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol, filterFreq, delay) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const gain = ctx.createGain();
  gain.gain.value = vol || 0.12;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

// A quiet two-note pad that retunes between day (major) and night (minor).
function startPad() {
  if (!ctx) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.028;
  gain.connect(master);
  for (const freq of [196, 294]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start();
    padOsc.push(osc);
  }
}

export function setPadMood(night) {
  if (!ctx || padOsc.length < 2) return;
  const t = ctx.currentTime;
  padOsc[0].frequency.linearRampToValueAtTime(night ? 174.6 : 196, t + 2.5);
  padOsc[1].frequency.linearRampToValueAtTime(night ? 261.6 : 294, t + 2.5);
}

export const sfx = {
  swing() { noise(0.14, 0.1, 1600); },
  hit() { tone(180, 0.12, 'square', 0.1, 90); noise(0.08, 0.08, 700); },
  hurt() { tone(140, 0.22, 'sawtooth', 0.12, 70); },
  gather() { tone(520, 0.12, 'triangle', 0.14, 780); },
  chop() { noise(0.09, 0.14, 500); tone(110, 0.09, 'triangle', 0.12, 70); },
  pickup() { tone(660, 0.1, 'sine', 0.14); tone(990, 0.16, 'sine', 0.12, null, 0.07); },
  coin() { tone(1180, 0.09, 'square', 0.06); tone(1560, 0.18, 'square', 0.05, null, 0.06); },
  quest() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, null, i * 0.11)); },
  beacon() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.15, null, i * 0.13)); },
  levelup() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.3, 'triangle', 0.14, null, i * 0.09)); },
  talk() { tone(440, 0.08, 'sine', 0.07, 520); },
  craft() { tone(330, 0.12, 'triangle', 0.13); tone(495, 0.2, 'triangle', 0.13, null, 0.1); },
  eat() { noise(0.12, 0.1, 600); tone(300, 0.15, 'sine', 0.1, 420, 0.08); },
  death() { tone(220, 0.7, 'sawtooth', 0.12, 55); },
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, null, i * 0.16)); },
  splash() { noise(0.2, 0.06, 800); },
  boss() { tone(98, 0.9, 'sawtooth', 0.16, 73); tone(147, 0.9, 'sawtooth', 0.1, 110, 0.1); },
};
