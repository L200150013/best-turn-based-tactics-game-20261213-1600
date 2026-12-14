// audio.js — tiny WebAudio synth: every sound is an oscillator, no files,
// no network. Created lazily on the first user gesture.

let ctx = null;
let enabled = true;

export function isEnabled() { return enabled; }
export function toggleSound() { enabled = !enabled; return enabled; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select() { tone(660, 0.07, 'sine', 0.05); },
  move() { tone(330, 0.1, 'triangle', 0.05, 440); },
  shoot() { tone(920, 0.14, 'sawtooth', 0.05, 240); },
  hit() { tone(180, 0.16, 'square', 0.07, 90); },
  miss() { tone(520, 0.18, 'sine', 0.04, 300); },
  heal() { tone(523, 0.22, 'sine', 0.05, 784); },
  boom() { tone(120, 0.4, 'sawtooth', 0.1, 40); },
  hurt() { tone(220, 0.18, 'square', 0.06, 140); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.06), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 160)); },
};
