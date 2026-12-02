// BLOOMVALE — all sound is synthesised with WebAudio: no audio files, no
// network. Short blips for plant, water, harvest and coins; a little
// arpeggio when the day ends and a fanfare when the harvest comes in.
let context = null;
let muted = false;

function ac() {
  if (!context) {
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, at, dur, type, vol) {
  const ctx = ac();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime + at);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(vol || 0.12, ctx.currentTime + at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.05);
}

export function createAudio() {
  return {
    unlock() {
      ac();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(420, 0, 0.12, 'triangle', 0.14);
      tone(640, 0.07, 0.14, 'triangle', 0.12);
    },
    till() {
      tone(180, 0, 0.1, 'square', 0.07);
      tone(140, 0.08, 0.1, 'square', 0.06);
    },
    water() {
      tone(880, 0, 0.1, 'sine', 0.08);
      tone(660, 0.08, 0.1, 'sine', 0.08);
      tone(520, 0.16, 0.14, 'sine', 0.08);
    },
    harvest() {
      tone(523, 0, 0.1, 'triangle', 0.13);
      tone(659, 0.08, 0.1, 'triangle', 0.13);
      tone(784, 0.16, 0.18, 'triangle', 0.13);
    },
    coin() {
      tone(988, 0, 0.09, 'square', 0.06);
      tone(1319, 0.07, 0.16, 'square', 0.06);
    },
    error() {
      tone(220, 0, 0.14, 'sawtooth', 0.06);
    },
    dayEnd() {
      tone(392, 0, 0.14, 'triangle', 0.1);
      tone(523, 0.12, 0.14, 'triangle', 0.1);
      tone(659, 0.24, 0.22, 'triangle', 0.1);
    },
    win() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.22, 'triangle', 0.12));
    },
  };
}
