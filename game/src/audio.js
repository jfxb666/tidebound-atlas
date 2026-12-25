// Fully procedural WebAudio: a slow dusk waltz (music box arpeggio, warm pad,
// soft bass, surf noise) plus short hand-tuned sound effects. No audio files.

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

const PROGRESSION = [
  { bass: 38, chord: [50, 57, 61, 66], mel: [78, 76, 81, 74] }, // Dmaj7
  { bass: 35, chord: [47, 54, 57, 62], mel: [74, 78, 76, 73] }, // Bm7
  { bass: 43, chord: [43, 50, 54, 59], mel: [71, 74, 78, 81] }, // Gmaj7
  { bass: 45, chord: [45, 52, 55, 62], mel: [76, 74, 73, 69] }, // A7sus
];
const ARP_ORDER = [0, 1, 2, 3, 2, 1];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let noiseBuffer = null;
  let timer = null;
  let nextBar = 0;
  let barIndex = 0;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.4;
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.7;
    sfxBus.connect(master);

    const len = Math.floor(ctx.sampleRate * 2.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }
    return true;
  }

  function start() {
    if (!ensure()) return;
    if (started) return;
    started = true;
    nextBar = ctx.currentTime + 0.15;
    startSurf();
    timer = setInterval(schedule, 90);
    schedule();
  }

  function startSurf() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = 0.045;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.085;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.035;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    src.connect(lp);
    lp.connect(g);
    g.connect(musicBus);
    src.start();
    lfo.start();
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const barDur = (60 / 74) * 3;
    let guard = 0;
    while (nextBar < ctx.currentTime + 0.7 && guard++ < 4) {
      scheduleBar(barIndex, nextBar, barDur);
      barIndex++;
      nextBar += barDur;
    }
  }

  function scheduleBar(index, t0, barDur) {
    const prog = PROGRESSION[index % PROGRESSION.length];
    const beat = barDur / 3;
    // warm pad
    for (let i = 0; i < prog.chord.length; i++) {
      const f = midi(prog.chord[i]);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.028, t0 + 0.7);
      g.gain.setValueAtTime(0.028, t0 + barDur - 0.6);
      g.gain.linearRampToValueAtTime(0.0001, t0 + barDur + 0.5);
      for (let d = 0; d < 2; d++) {
        const o = ctx.createOscillator();
        o.type = d === 0 ? 'triangle' : 'sine';
        o.frequency.value = f * (d === 0 ? 1 : 2);
        o.detune.value = (d === 0 ? -5 : 6) + i * 2;
        const og = ctx.createGain();
        og.gain.value = d === 0 ? 0.6 : 0.22;
        o.connect(og);
        og.connect(g);
        o.start(t0);
        o.stop(t0 + barDur + 0.6);
      }
      g.connect(musicBus);
    }
    // soft bass
    const bass = ctx.createOscillator();
    bass.type = 'sine';
    bass.frequency.value = midi(prog.bass);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t0);
    bg.gain.linearRampToValueAtTime(0.11, t0 + 0.12);
    bg.gain.exponentialRampToValueAtTime(0.0001, t0 + beat * 2.4);
    bass.connect(bg);
    bg.connect(musicBus);
    bass.start(t0);
    bass.stop(t0 + beat * 2.6);
    // music box arpeggio, six eighth notes across the waltz
    for (let s = 0; s < 6; s++) {
      const ts = t0 + s * (beat / 2);
      const note = prog.chord[ARP_ORDER[s]] + 12;
      const accent = s === 0 ? 1 : s === 3 ? 0.8 : 0.55;
      bell(midi(note), ts, 0.55, 0.04 * accent, 'triangle', musicBus);
    }
    // sparse melody on bar 2 and 4 of each cycle
    if (index % 4 === 2 || index % 4 === 3) {
      const m = prog.mel[index % prog.mel.length];
      bell(midi(m), t0 + beat * (index % 4 === 2 ? 1 : 2), 1.35, 0.045, 'sine', musicBus);
    }
  }

  function bell(freq, t, dur, gain, type, bus) {
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function thump(freq, t, dur, gain, bus) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(t, dur, gain, type, freq, q = 0.8) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(sfxBus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  function play(name) {
    if (!ensure() || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime + 0.01;
    switch (name) {
      case 'click':
        bell(680, t, 0.09, 0.09, 'triangle');
        break;
      case 'start':
        [62, 66, 69, 74].forEach((n, i) => bell(midi(n), t + i * 0.09, 0.7, 0.07, 'triangle'));
        break;
      case 'step':
        noise(t, 0.055, 0.035, 'bandpass', 900 + Math.random() * 500, 1.2);
        break;
      case 'splash':
        noise(t, 0.24, 0.07, 'lowpass', 780, 0.6);
        thump(150, t, 0.12, 0.03);
        break;
      case 'shell':
        bell(midi(88), t, 0.22, 0.08, 'sine');
        bell(midi(95), t + 0.07, 0.4, 0.07, 'sine');
        break;
      case 'oil':
        thump(170, t, 0.18, 0.12);
        bell(midi(76), t + 0.05, 0.35, 0.07, 'triangle');
        break;
      case 'board':
        thump(130, t, 0.14, 0.12);
        noise(t, 0.3, 0.07, 'lowpass', 620, 0.7);
        break;
      case 'wake':
        noise(t, 0.35, 0.035, 'bandpass', 480, 0.7);
        break;
      case 'deliver':
        [72, 76, 79, 83, 88].forEach((n, i) => bell(midi(n), t + i * 0.1, 1.1, 0.075, 'triangle'));
        noise(t, 0.9, 0.045, 'highpass', 1600, 0.5);
        thump(110, t, 0.4, 0.07);
        break;
      case 'complete':
        [62, 66, 69, 74, 78, 81, 86].forEach((n, i) => bell(midi(n), t + i * 0.13, 1.7, 0.075, 'triangle'));
        [50, 57, 62, 66].forEach((n) => bell(midi(n), t + 0.3, 2.4, 0.05, 'sine', musicBus));
        noise(t + 0.1, 1.6, 0.05, 'highpass', 1900, 0.5);
        break;
      case 'swept':
        thump(220, t, 0.5, 0.09);
        noise(t, 0.6, 0.07, 'lowpass', 520, 0.6);
        break;
      case 'tide':
        thump(90 + Math.random() * 20, t, 0.22, 0.04);
        break;
      case 'gull':
        bell(1560, t, 0.16, 0.028, 'sawtooth');
        bell(1320, t + 0.13, 0.22, 0.022, 'sawtooth');
        break;
      case 'page':
        noise(t, 0.16, 0.04, 'bandpass', 2200, 0.8);
        break;
      default:
        break;
    }
  }

  function setMuted(m) {
    muted = !!m;
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, ctx.currentTime + 0.12);
    }
  }

  return {
    start, play, setMuted,
    toggleMuted() { setMuted(!muted); return muted; },
    isMuted() { return muted; },
  };
}
