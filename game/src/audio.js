// Synthesized sound (Web Audio, no files): gong, kenong, kempul and saron of the night gamelan, steps, alerts, clatter.
const PELOG = [293.7, 311.1, 349.2, 415.3, 440.0, 466.2, 523.3];
const MELODY = [0, 2, 3, 2, 4, 3, 2, 0, 1, 2, 4, 5, 4, 2, 3, 2];

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  let note = 0;
  let grain = 0;

  function ensure() {
    if (ctx) return true;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < data.length; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    return true;
  }

  function tone(freq, start, dur, gain, type = 'sine', attack = 0.005) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noise(start, dur, gain, freq, q = 1) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    grain = (grain + 0.137) % 0.5; // walk through the noise buffer so repeats differ, without randomness
    src.start(start, grain, dur + 0.05);
  }

  const voices = {
    gong(v) {
      const t = ctx.currentTime;
      tone(68, t, 4.5, 0.5 * v, 'sine', 0.03);
      tone(70.6, t, 4.2, 0.35 * v, 'sine', 0.03);
      tone(137, t, 2.6, 0.12 * v, 'sine', 0.02);
      tone(205, t, 1.4, 0.05 * v);
    },
    kenong(v) {
      const t = ctx.currentTime;
      tone(587.3, t, 1.4, 0.16 * v);
      tone(587.3 * 2.76, t, 0.5, 0.03 * v);
    },
    kempul(v) {
      const t = ctx.currentTime;
      tone(196, t, 2.0, 0.22 * v);
      tone(198.5, t, 1.8, 0.12 * v);
    },
    saron(v) {
      const t = ctx.currentTime;
      const f = PELOG[MELODY[note % MELODY.length]];
      note += 1;
      tone(f, t, 0.6, 0.07 * v, 'triangle');
      tone(f * 2, t, 0.25, 0.02 * v);
    },
    stepHeard(run) {
      const t = ctx.currentTime;
      noise(t, run ? 0.14 : 0.09, run ? 0.5 : 0.32, run ? 260 : 420, 1.4);
    },
    stepSilent() {
      noise(ctx.currentTime, 0.05, 0.04, 900, 2);
    },
    clatter() {
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i += 1) noise(t + i * 0.06, 0.05, 0.35 - i * 0.08, 2400, 5);
    },
    curious() {
      const t = ctx.currentTime;
      tone(440, t, 0.18, 0.08, 'triangle');
      tone(523, t + 0.12, 0.25, 0.08, 'triangle');
    },
    alarm() {
      const t = ctx.currentTime;
      for (let i = 0; i < 6; i += 1) noise(t + i * 0.16, 0.08, 0.5, 700, 6);
    },
    nearMiss() {
      const t = ctx.currentTime;
      tone(880, t, 0.3, 0.05, 'sine');
      tone(830, t + 0.05, 0.3, 0.04, 'sine');
    },
    keris() {
      const t = ctx.currentTime;
      [523.3, 659.3, 784].forEach((f, i) => tone(f, t + i * 0.09, 0.9, 0.09, 'triangle'));
    },
    won() {
      voices.gong(1.2);
      const t = ctx.currentTime;
      [349.2, 440, 523.3, 698.5].forEach((f, i) => tone(f, t + 0.2 + i * 0.12, 1.4, 0.07, 'triangle'));
    },
    caught() {
      const t = ctx.currentTime;
      tone(110, t, 0.9, 0.3, 'sawtooth');
      tone(82, t + 0.15, 1.2, 0.25, 'sawtooth');
    },
    kendang() {
      // The drummer leads a new tempo: dhe-dhung-dhang on the kendang.
      const t = ctx.currentTime;
      [[110, 0], [82, 0.14], [147, 0.28]].forEach(([f, d]) => {
        tone(f, t + d, 0.22, 0.28, 'sine', 0.002);
        noise(t + d, 0.05, 0.18, 300, 1.2);
      });
    },
    bark() {
      const t = ctx.currentTime;
      for (const d of [0, 0.22]) {
        noise(t + d, 0.11, 0.4, 820, 3);
        tone(330, t + d, 0.1, 0.06, 'sawtooth');
      }
    },
    guardStep(near, dog) {
      noise(ctx.currentTime, dog ? 0.04 : 0.05, 0.12 * near, dog ? 500 : 1700, dog ? 1.5 : 4);
    },
    snuff() {
      noise(ctx.currentTime, 0.3, 0.15, 1200, 0.7);
    },
    click() {
      tone(660, ctx.currentTime, 0.08, 0.05, 'triangle');
    },
  };

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.55;
    },
    get muted() {
      return muted;
    },
    play(name, arg) {
      if (!ctx || muted) return;
      voices[name]?.(arg ?? 1);
    },
    /** Sound a frame's mission events; strikes of the courier's own gamelan are loudest. */
    events(events, playerZone) {
      if (!ctx || muted) return;
      for (const e of events) {
        if (e.type === 'strike') {
          const v = e.zone === playerZone ? 1 : 0.35;
          voices[e.kind]?.(v);
          voices.saron(v);
        } else if (e.type === 'step') {
          if (e.silent) voices.stepSilent();
          else voices.stepHeard(e.run);
        } else if (e.type === 'clatter') voices.clatter();
        else if (e.type === 'alert') e.level >= 3 ? voices.alarm() : e.kind === 'dog' ? voices.bark() : voices.curious();
        else if (e.type === 'tempo') voices.kendang();
        else if (e.type === 'guardStep') voices.guardStep(e.near, e.dog);
        else if (e.type === 'nearMiss') voices.nearMiss();
        else if (e.type === 'keris') voices.keris();
        else if (e.type === 'won') voices.won();
        else if (e.type === 'caught') voices.caught();
        else if (e.type === 'snuff') voices.snuff();
      }
    },
  };
}
