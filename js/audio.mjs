/** Small synthesized effects. Nothing is loaded from a file. */

let ctx;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(ac, freq, when, dur, type, gain) {
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  amp.gain.setValueAtTime(gain, when);
  amp.gain.exponentialRampToValueAtTime(0.0008, when + dur);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

export function play(name) {
  if (muted) return;
  const ac = context();
  if (!ac) return;
  const t = ac.currentTime;
  if (name === "tap") tone(ac, 520, t, 0.05, "square", 0.03);
  else if (name === "buy") {
    tone(ac, 392, t, 0.08, "triangle", 0.05);
    tone(ac, 523, t + 0.07, 0.1, "triangle", 0.05);
  } else if (name === "praise") tone(ac, 660, t, 0.12, "sine", 0.04);
  else if (name === "freebie") {
    tone(ac, 587, t, 0.08, "triangle", 0.04);
    tone(ac, 784, t + 0.08, 0.12, "triangle", 0.04);
  } else if (name === "deal") {
    [523, 659, 784].forEach((f, i) => tone(ac, f, t + i * 0.07, 0.18, "triangle", 0.05));
  } else if (name === "walk") {
    tone(ac, 311, t, 0.16, "sine", 0.05);
    tone(ac, 196, t + 0.12, 0.28, "sine", 0.05);
  } else if (name === "warn") tone(ac, 180, t, 0.12, "square", 0.03);
  else if (name === "open") {
    tone(ac, 440, t, 0.08, "triangle", 0.04);
    tone(ac, 660, t + 0.09, 0.14, "triangle", 0.05);
  } else if (name === "star") {
    [523, 659, 784, 1046].forEach((f, i) => tone(ac, f, t + i * 0.06, 0.16, "sine", 0.04));
  } else if (name === "fail") {
    tone(ac, 294, t, 0.16, "triangle", 0.04);
    tone(ac, 220, t + 0.14, 0.24, "triangle", 0.04);
  } else if (name === "coin") tone(ac, 988, t, 0.09, "square", 0.03);
}
