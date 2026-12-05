// audio.js — every sound is synthesised live with WebAudio: no audio files,
// no network. A soft pad hums under play; scans, pickups, bumps and the
// mission fanfare are short oscillator phrases.

export function createAudio() {
  let ctx = null;
  let master = null;
  let pad = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** A single note: oscillator + gain envelope. */
  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration; a failure never stops the game.
    }
  }

  function startPad() {
    if (!ensure() || muted || pad) return;
    try {
      pad = ctx.createGain();
      pad.gain.value = 0.045;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.value = 55;
      o2.frequency.value = 82.5;
      o1.connect(pad);
      o2.connect(pad);
      pad.connect(master);
      o1.start();
      o2.start();
      pad._osc = [o1, o2];
    } catch {
      pad = null;
    }
  }

  function stopPad() {
    if (!pad) return;
    try {
      pad._osc.forEach((o) => o.stop());
      pad.disconnect();
    } catch {
      // Already stopped.
    }
    pad = null;
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startPad();
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopPad();
      else startPad();
      return muted;
    },
    get muted() {
      return muted;
    },
    blip() {
      tone(660, 0.09, 'sine', 0.18);
    },
    scanStart() {
      tone(440, 0.5, 'sine', 0.14, 0, 880);
      tone(660, 0.5, 'triangle', 0.08, 0.05, 1320);
    },
    scanDone() {
      tone(523, 0.16, 'sine', 0.2);
      tone(784, 0.22, 'sine', 0.2, 0.12);
      tone(1047, 0.3, 'sine', 0.16, 0.24);
    },
    pickup() {
      tone(880, 0.12, 'triangle', 0.16);
      tone(1175, 0.18, 'triangle', 0.14, 0.07);
    },
    thud() {
      tone(140, 0.22, 'sawtooth', 0.22, 0, 70);
    },
    dock() {
      tone(392, 0.2, 'sine', 0.18);
      tone(587, 0.3, 'sine', 0.18, 0.14);
    },
    win() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.45, 'sine', 0.18, i * 0.13));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, i * 0.16));
    },
  };
}
