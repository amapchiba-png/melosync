import type { GameTrackId } from '../types';

const SAMPLE_RATE = 44100;

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

interface ToneOptions {
  start: number;
  duration: number;
  freqStart: number;
  freqEnd?: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  pan?: number;
  cutoff?: number;
}

function createMasterBus(ctx: OfflineAudioContext, totalDuration: number): GainNode {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, 0);
  master.gain.linearRampToValueAtTime(0.88, 0.35);
  master.gain.setValueAtTime(0.88, Math.max(0.5, totalDuration - 2.2));
  master.gain.linearRampToValueAtTime(0.001, totalDuration);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 18;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.15;

  master.connect(comp);
  comp.connect(ctx.destination);
  return master;
}

function scheduleTone(ctx: OfflineAudioContext, dest: AudioNode, opts: ToneOptions): void {
  const {
    start,
    duration,
    freqStart,
    freqEnd = freqStart,
    type = 'sine',
    gain = 0.12,
    attack = 0.012,
    pan = 0,
    cutoff,
  } = opts;

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freqStart), start);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
  }

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.linearRampToValueAtTime(gain, start + Math.min(attack, duration * 0.4));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  let tail: AudioNode = osc;
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    tail.connect(filter);
    tail = filter;
  }

  tail.connect(amp);

  if (typeof ctx.createStereoPanner === 'function' && pan !== 0) {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, start);
    amp.connect(panner);
    panner.connect(dest);
  } else {
    amp.connect(dest);
  }

  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function createNoiseBuffer(ctx: OfflineAudioContext, seconds = 1): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function scheduleKick(ctx: OfflineAudioContext, dest: AudioNode, start: number, gain = 0.24): void {
  scheduleTone(ctx, dest, {
    start,
    duration: 0.14,
    freqStart: 145,
    freqEnd: 42,
    type: 'sine',
    gain,
    attack: 0.003,
  });
}

function scheduleHiHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  start: number,
  gain = 0.045,
  duration = 0.045
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6800;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  src.connect(hp);
  hp.connect(amp);
  amp.connect(dest);
  src.start(start);
  src.stop(start + duration + 0.01);
}

function scheduleSnare(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  start: number,
  gain = 0.11
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

  src.connect(bp);
  bp.connect(amp);
  amp.connect(dest);
  src.start(start);
  src.stop(start + 0.12);

  scheduleTone(ctx, dest, {
    start,
    duration: 0.08,
    freqStart: 220,
    freqEnd: 110,
    type: 'triangle',
    gain: gain * 0.6,
    attack: 0.002,
  });
}

/** 1. AXOLOTL GUNFIGHT — Battle BGM (faithful to audio.js startBgm + energetic ink-battle arrangement) */
function renderAxolotlBattle(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);
  const noise = createNoiseBuffer(ctx, 0.3);
  const stepSec = 0.185; // exact tempo from axolotl-gunfight/audio.js
  const bass = [130.8, 130.8, 164.8, 196.0, 146.8, 146.8, 196.0, 220.0];
  const leadA = [523.2, 659.2, 784.0, 659.2, 880.0, 784.0, 659.2, 587.3];
  const leadB = [659.2, 784.0, 1046.5, 880.0, 784.0, 659.2, 587.3, 523.2];
  const totalSteps = Math.floor((duration - 0.5) / stepSec);

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    const section = Math.floor(step / 32) % 3;
    const idx = step % bass.length;

    // Punchy triangle bass
    scheduleTone(ctx, master, {
      start: t,
      duration: 0.15,
      freqStart: bass[idx],
      type: 'triangle',
      gain: 0.16,
      attack: 0.006,
    });
    // Sub bass support
    scheduleTone(ctx, master, {
      start: t,
      duration: 0.14,
      freqStart: bass[idx] * 0.5,
      type: 'sine',
      gain: 0.11,
      attack: 0.005,
    });

    // Drums
    if (step % 4 === 0) scheduleKick(ctx, master, t, 0.22);
    if (step % 4 === 2) scheduleSnare(ctx, master, noise, t, 0.09);
    scheduleHiHat(ctx, master, noise, t, step % 2 === 0 ? 0.04 : 0.024);

    // Original lead melody
    if (step % 2 === 0) {
      const leadArr = section === 1 ? leadB : leadA;
      const l = leadArr[Math.floor(step / 2) % leadArr.length];
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.16,
        freqStart: l,
        freqEnd: l * 1.01,
        type: 'sine',
        gain: 0.13,
        pan: -0.18,
      });
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.13,
        freqStart: l * 1.002,
        type: 'square',
        gain: 0.032,
        cutoff: 2600,
        pan: 0.2,
      });
    }

    // Splatoon-style upbeat synth counter-arp in energetic sections
    if (section >= 1 && step % 4 === 1) {
      const arp = bass[idx] * 4;
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.11,
        freqStart: arp,
        freqEnd: arp * 1.02,
        type: 'triangle',
        gain: 0.055,
        pan: 0.35,
      });
    }
  }
}

/** 2. AXOLOTL GUNFIGHT — Title Marimba BGM (faithful to audio.js startTitleBgm) */
function renderAxolotlTitle(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);
  const stepSec = 0.34; // exact tempo from axolotl-gunfight/audio.js
  const chords = [
    [174.6, 261.6, 329.6], // Fmaj
    [196.0, 293.7, 392.0], // G6
    [164.8, 246.9, 329.6], // Em
    [220.0, 261.6, 329.6], // Am
  ];
  const melody = [
    523.2, 0, 659.2, 587.3, 784.0, 0, 659.2, 0,
    659.2, 587.3, 523.2, 0, 440.0, 523.2, 587.3, 0,
    523.2, 0, 784.0, 880.0, 784.0, 0, 659.2, 587.3,
    523.2, 0, 659.2, 0, 523.2, 0, 0, 0,
  ];
  const totalSteps = Math.floor((duration - 1.0) / stepSec);

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    const mIdx = step % melody.length;

    if (mIdx % 8 === 0) {
      const ch = chords[Math.floor(mIdx / 8) % chords.length];
      ch.forEach((f, i) => {
        scheduleTone(ctx, master, {
          start: t + i * 0.045,
          duration: 2.2,
          freqStart: f,
          type: 'sine',
          gain: 0.075,
          attack: 0.06,
          pan: (i - 1) * 0.25,
        });
      });
    }

    const m = melody[mIdx];
    if (m > 0) {
      // Warm marimba tone + music-box overtone
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.42,
        freqStart: m,
        freqEnd: m * 1.004,
        type: 'sine',
        gain: 0.16,
        attack: 0.008,
        pan: -0.1,
      });
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.18,
        freqStart: m * 2,
        type: 'triangle',
        gain: 0.04,
        attack: 0.005,
        pan: 0.15,
      });
    }
  }
}

/** 3. Backrooms — Level 0 Fluorescent Drift */
function renderBackroomsLevel0(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);

  // Subtle classic Level 0 fluorescent hum (60 / 120 / 180.5 Hz)
  [
    { f: 60, type: 'sawtooth' as OscillatorType, g: 0.035 },
    { f: 120, type: 'sine' as OscillatorType, g: 0.042 },
    { f: 180.5, type: 'triangle' as OscillatorType, g: 0.025 },
  ].forEach((h) => {
    scheduleTone(ctx, master, {
      start: 0,
      duration,
      freqStart: h.f,
      type: h.type,
      gain: h.g,
      attack: 1.2,
      cutoff: 260,
    });
  });

  // Liminal lo-fi chord pads (Dm9 -> Bbmaj7 -> Gm7 -> A7sus4)
  const pads = [
    [146.83, 220.0, 261.63, 329.63],
    [116.54, 174.61, 220.0, 293.66],
    [98.0, 146.83, 174.61, 233.08],
    [110.0, 164.81, 196.0, 293.66],
  ];
  const barSec = 4.0;
  const totalBars = Math.floor((duration - 1.5) / barSec);

  for (let bar = 0; bar < totalBars; bar++) {
    const t = bar * barSec;
    const chord = pads[bar % pads.length];
    chord.forEach((f, idx) => {
      scheduleTone(ctx, master, {
        start: t,
        duration: barSec + 0.6,
        freqStart: f,
        freqEnd: f * 0.997,
        type: idx === 0 ? 'triangle' : 'sine',
        gain: idx === 0 ? 0.08 : 0.055,
        attack: 0.7,
        cutoff: 720,
        pan: (idx - 1.5) * 0.25,
      });
    });

    // Distant eerie piano-like notes
    const motif = [chord[3] * 2, chord[2] * 2, chord[1] * 2, chord[3] * 1.5];
    motif.forEach((n, i) => {
      scheduleTone(ctx, master, {
        start: t + i * 1.0 + 0.25,
        duration: 1.4,
        freqStart: n,
        type: 'sine',
        gain: 0.06,
        attack: 0.02,
        pan: i % 2 === 0 ? -0.35 : 0.35,
      });
    });
  }
}

/** 4. Backrooms — Level 37 Poolrooms Oasis */
function renderBackroomsPoolrooms(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);

  // Serene Poolrooms harmonic bed (based on Level 37: 174.6, 220, 261.6)
  const progressions = [
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [130.81, 196.0, 246.94, 329.63], // Cmaj7
    [146.83, 220.0, 261.63, 349.23], // Dm7
    [196.0, 246.94, 293.66, 392.0], // G6
  ];
  const barSec = 4.0;
  const totalBars = Math.floor((duration - 1.5) / barSec);

  for (let bar = 0; bar < totalBars; bar++) {
    const t = bar * barSec;
    const ch = progressions[bar % progressions.length];
    ch.forEach((f, idx) => {
      scheduleTone(ctx, master, {
        start: t,
        duration: barSec + 0.9,
        freqStart: f,
        type: 'sine',
        gain: 0.072,
        attack: 0.85,
        cutoff: 900,
        pan: (idx - 1.5) * 0.28,
      });
    });

    // Water-droplet crystalline bells
    const bells = [ch[2] * 2, ch[3] * 2, ch[1] * 4, ch[2] * 2, ch[3] * 2];
    bells.forEach((freq, i) => {
      const start = t + i * 0.78 + 0.15;
      scheduleTone(ctx, master, {
        start,
        duration: 1.35,
        freqStart: freq,
        type: 'sine',
        gain: 0.068,
        attack: 0.015,
        pan: Math.sin(bar + i) * 0.45,
      });
      // Echo
      scheduleTone(ctx, master, {
        start: start + 0.34,
        duration: 1.0,
        freqStart: freq,
        type: 'sine',
        gain: 0.028,
        attack: 0.02,
        pan: -Math.sin(bar + i) * 0.45,
      });
    });
  }
}

/** 5. LEVEL 52 DEFENSE — Party Pooper's Last Stand (Chiptune Action Theme) */
function renderLevel52Defense(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);
  const noise = createNoiseBuffer(ctx, 0.3);
  const stepSec = 0.145; // 103 BPM 16th-note energetic defense pulse
  const bassLine = [
    110, 110, 220, 110, 130.8, 130.8, 261.6, 130.8,
    146.8, 146.8, 293.7, 146.8, 164.8, 164.8, 196.0, 164.8,
  ];
  const heroMelody = [
    523.25, 0, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
    659.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 523.25,
    440.0, 0, 523.25, 659.25, 880.0, 0, 783.99, 659.25,
    587.33, 659.25, 783.99, 880.0, 1046.5, 0, 0, 0,
  ];
  const totalSteps = Math.floor((duration - 0.6) / stepSec);

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepSec;
    const b = bassLine[step % bassLine.length];
    scheduleTone(ctx, master, {
      start: t,
      duration: 0.12,
      freqStart: b,
      type: 'sawtooth',
      gain: 0.095,
      attack: 0.004,
      cutoff: 900,
    });

    if (step % 4 === 0) scheduleKick(ctx, master, t, 0.23);
    if (step % 8 === 4) scheduleSnare(ctx, master, noise, t, 0.11);
    if (step % 2 === 1) scheduleHiHat(ctx, master, noise, t, 0.042);

    const m = heroMelody[step % heroMelody.length];
    if (m > 0) {
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.21,
        freqStart: m,
        type: 'square',
        gain: 0.072,
        attack: 0.005,
        cutoff: 3200,
        pan: -0.15,
      });
      scheduleTone(ctx, master, {
        start: t,
        duration: 0.2,
        freqStart: m * 0.5,
        type: 'triangle',
        gain: 0.07,
        pan: 0.15,
      });
    }
  }
}

/** 6. Axolotl Big Adventure — Abyssal Axolotl Overture (Underwater Fantasy RPG) */
function renderAxolotlAdventure(ctx: OfflineAudioContext, duration: number): void {
  const master = createMasterBus(ctx, duration);

  // Soft underwater brown-noise swell (faithful to axolotl-big-adventure/js/sound.js)
  const ambBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = ambBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const w = Math.random() * 2 - 1;
    data[i] = ((last + 0.02 * w) / 1.02) * 2.2;
    last = data[i] / 2.2;
  }
  const ambSrc = ctx.createBufferSource();
  ambSrc.buffer = ambBuf;
  ambSrc.loop = true;
  const ambFilter = ctx.createBiquadFilter();
  ambFilter.type = 'bandpass';
  ambFilter.frequency.value = 340;
  ambFilter.Q.value = 0.85;
  const ambGain = ctx.createGain();
  ambGain.gain.value = 0.032;
  ambSrc.connect(ambFilter);
  ambFilter.connect(ambGain);
  ambGain.connect(master);
  ambSrc.start(0);
  ambSrc.stop(duration);

  // Fantasy RPG chord progression (C -> G -> Am -> Em -> F -> C -> F -> G)
  const chords = [
    [130.81, 196.0, 261.63, 329.63],
    [98.0, 196.0, 246.94, 293.66],
    [110.0, 220.0, 261.63, 329.63],
    [82.41, 164.81, 246.94, 329.63],
    [87.31, 174.61, 261.63, 349.23],
    [130.81, 196.0, 261.63, 329.63],
    [87.31, 174.61, 220.0, 261.63],
    [98.0, 196.0, 246.94, 392.0],
  ];
  const melody = [
    523.25, 659.25, 783.99, 1046.5,
    783.99, 659.25, 587.33, 783.99,
    659.25, 523.25, 440.0, 523.25,
    659.25, 783.99, 659.25, 587.33,
    523.25, 659.25, 880.0, 783.99,
    659.25, 523.25, 659.25, 783.99,
    880.0, 1046.5, 880.0, 783.99,
    783.99, 659.25, 587.33, 523.25,
  ];
  const barSec = 3.0;
  const totalBars = Math.floor((duration - 1.2) / barSec);

  for (let bar = 0; bar < totalBars; bar++) {
    const t = bar * barSec;
    const ch = chords[bar % chords.length];

    // Warm string pad
    ch.forEach((f, idx) => {
      scheduleTone(ctx, master, {
        start: t,
        duration: barSec + 0.5,
        freqStart: f,
        type: idx === 0 ? 'triangle' : 'sine',
        gain: idx === 0 ? 0.09 : 0.058,
        attack: 0.4,
        cutoff: 1200,
        pan: (idx - 1.5) * 0.25,
      });
    });

    // Shimmering harp arpeggio
    for (let k = 0; k < 6; k++) {
      const f = ch[k % ch.length] * 2;
      scheduleTone(ctx, master, {
        start: t + k * 0.5,
        duration: 0.85,
        freqStart: f,
        type: 'triangle',
        gain: 0.055,
        attack: 0.01,
        pan: (k % 2 === 0 ? -1 : 1) * 0.35,
      });
    }

    // Soaring flute/ocarina adventure melody
    for (let m = 0; m < 4; m++) {
      const note = melody[(bar * 4 + m) % melody.length];
      scheduleTone(ctx, master, {
        start: t + m * 0.75,
        duration: 0.9,
        freqStart: note,
        freqEnd: note * 1.003,
        type: 'sine',
        gain: 0.135,
        attack: 0.04,
      });
    }
  }
}

const TRACK_DURATIONS: Record<GameTrackId, number> = {
  'axolotl-gunfight-battle': 48,
  'axolotl-gunfight-title': 44,
  'backrooms-level0': 48,
  'backrooms-poolrooms': 48,
  'level52-defense-theme': 46,
  'axolotl-adventure-overture': 48,
};

export async function synthesizeGameTrackWav(trackId: GameTrackId): Promise<Blob> {
  const duration = TRACK_DURATIONS[trackId] ?? 48;
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    throw new Error('このブラウザはゲーム音楽の合成再生（Web Audio API）に対応していません。');
  }

  const ctx = new OfflineCtx(2, Math.floor(SAMPLE_RATE * duration), SAMPLE_RATE);

  switch (trackId) {
    case 'axolotl-gunfight-battle':
      renderAxolotlBattle(ctx, duration);
      break;
    case 'axolotl-gunfight-title':
      renderAxolotlTitle(ctx, duration);
      break;
    case 'backrooms-level0':
      renderBackroomsLevel0(ctx, duration);
      break;
    case 'backrooms-poolrooms':
      renderBackroomsPoolrooms(ctx, duration);
      break;
    case 'level52-defense-theme':
      renderLevel52Defense(ctx, duration);
      break;
    case 'axolotl-adventure-overture':
      renderAxolotlAdventure(ctx, duration);
      break;
  }

  const rendered = await ctx.startRendering();
  return audioBufferToWavBlob(rendered);
}
