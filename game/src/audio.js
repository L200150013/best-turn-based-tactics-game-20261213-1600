// audio.js — tiny WebAudio synth: every sound is an oscillator, no files.
let ctx = null;
let enabled = true;

export function isEnabled() {
  return enabled;
}

export function toggleSound() {
  enabled = !enabled;
  return enabled;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, when = 0) {
  if (!enabled) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'sine', 0.08); },
  move() { tone(330, 0.1, 'triangle', 0.1); tone(440, 0.1, 'triangle', 0.08, 0.06); },
  hit() { tone(180, 0.16, 'square', 0.12); tone(90, 0.2, 'sawtooth', 0.1, 0.02); },
  miss() { tone(220, 0.12, 'sine', 0.08); tone(160, 0.16, 'sine', 0.06, 0.08); },
  heal() { tone(520, 0.12, 'sine', 0.09); tone(780, 0.18, 'sine', 0.09, 0.1); },
  mark() { tone(880, 0.08, 'square', 0.06); tone(1174, 0.1, 'square', 0.06, 0.07); },
  boom() { tone(120, 0.3, 'sawtooth', 0.16); tone(60, 0.4, 'square', 0.14, 0.05); },
  enemyTurn() { tone(196, 0.14, 'triangle', 0.1); tone(147, 0.2, 'triangle', 0.1, 0.12); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'sine', 0.1, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, i * 0.16)); },
};
