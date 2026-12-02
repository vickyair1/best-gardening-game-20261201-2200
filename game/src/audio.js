// SUNLOAM's sound, synthesised live with WebAudio — no audio files. Soft pops
// for planting, a splash for the can, a chime for harvests, coins for sales,
// birdsong at dawn, and a slow plucked pentatonic loop under it all. M mutes.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let noteIdx = 0;
  const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
  const MELODY = [0, 2, 4, 3, 2, 1, 2, 4, 5, 4, 2, 1, 0, 1, 2, 0];

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, freq, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    plant() {
      if (!ensure()) return;
      tone(180, 0.12, 'sine', 0.25, 90);
      noise(0.08, 0.12, 700);
    },
    water() {
      if (!ensure()) return;
      noise(0.5, 0.22, 1600);
      tone(520, 0.3, 'sine', 0.05, 340, 0.05);
    },
    ripe() {
      if (!ensure()) return;
      // A soft two-note chime: something just turned ripe somewhere in the beds.
      tone(1175, 0.18, 'sine', 0.09);
      tone(1568, 0.26, 'sine', 0.08, null, 0.09);
    },
    harvest() {
      if (!ensure()) return;
      tone(659, 0.16, 'triangle', 0.22);
      tone(880, 0.22, 'triangle', 0.2, null, 0.07);
      tone(1318, 0.3, 'sine', 0.14, null, 0.14);
    },
    sell() {
      if (!ensure()) return;
      tone(988, 0.1, 'square', 0.08);
      tone(1319, 0.16, 'square', 0.08, null, 0.06);
      tone(1568, 0.24, 'triangle', 0.16, null, 0.12);
    },
    error() {
      if (!ensure()) return;
      tone(160, 0.18, 'sawtooth', 0.1, 110);
    },
    dawn() {
      if (!ensure()) return;
      for (let i = 0; i < 3; i += 1) {
        tone(2400 + i * 300, 0.09, 'sine', 0.07, 2900 + i * 300, i * 0.14);
        tone(2600 + i * 260, 0.07, 'sine', 0.05, 2100 + i * 260, i * 0.14 + 0.08);
      }
      tone(523, 0.5, 'triangle', 0.1, null, 0.3);
    },
    upgrade() {
      if (!ensure()) return;
      tone(392, 0.14, 'triangle', 0.2);
      tone(523, 0.14, 'triangle', 0.2, null, 0.09);
      tone(659, 0.14, 'triangle', 0.2, null, 0.18);
      tone(784, 0.34, 'triangle', 0.22, null, 0.27);
    },
    year() {
      if (!ensure()) return;
      const notes = [523, 659, 784, 1047, 784, 1047, 1319];
      notes.forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, null, i * 0.16));
    },
    /** Advance the gentle background pluck loop; call once per frame. */
    music(dt, playing) {
      if (!ctx || muted || !playing) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer = 0.62;
      const step = MELODY[noteIdx % MELODY.length];
      noteIdx += 1;
      tone(SCALE[step], 0.55, 'triangle', 0.045);
      if (noteIdx % 4 === 0) tone(SCALE[step] / 2, 1.1, 'sine', 0.05);
    },
  };
}
