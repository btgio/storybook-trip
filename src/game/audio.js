// Sounds and music, all made here with the iPad's synthesizer. No audio files.
// The tune is an original music-box waltz written for this game.

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'E5' -> frequency in hertz
function pitch(name) {
  const semis = NOTE[name[0]] + (name[1] === '#' ? 1 : 0);
  const octave = Number(name[name.length - 1]);
  return 440 * 2 ** ((semis - 9) / 12 + (octave - 4));
}

// One bar per row: [chord root for the bass, the two chord notes that answer it, melody on beats 1 2 3].
// A dash holds the note before it.
const WALTZ = [
  ['C3', ['E4', 'G4'], ['E5', 'G5', 'C6']],
  ['C3', ['E4', 'G4'], ['B5', '-', 'G5']],
  ['F3', ['F4', 'A4'], ['A5', 'C6', 'F6']],
  ['C3', ['E4', 'G4'], ['E6', '-', 'C6']],
  ['A2', ['E4', 'A4'], ['C6', 'B5', 'A5']],
  ['D3', ['F4', 'A4'], ['F5', 'A5', 'D6']],
  ['G2', ['D4', 'G4'], ['B5', '-', 'D6']],
  ['G2', ['D4', 'F4'], ['G5', '-', '-']],
  ['C3', ['E4', 'G4'], ['E5', 'G5', 'C6']],
  ['C3', ['E4', 'G4'], ['D6', 'E6', 'G6']],
  ['F3', ['F4', 'A4'], ['F6', '-', 'A5']],
  ['F3', ['F4', 'A4'], ['C6', '-', 'F5']],
  ['C3', ['E4', 'G4'], ['E5', 'G5', 'C6']],
  ['G2', ['D4', 'F4'], ['B5', 'D6', 'B5']],
  ['C3', ['E4', 'G4'], ['C6', '-', '-']],
  ['C3', ['E4', 'G4'], ['G5', '-', '-']],
];
const BEAT = 0.46; // seconds

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let noise = null;
  let muted = localStorage.getItem('omft.mute') === '1';
  // How loud everything is: a grown-up picks quiet, medium or loud in the gear panel.
  const LOUDNESS = { quiet: 0.16, medium: 0.3, loud: 0.5 };
  let volume = LOUDNESS[localStorage.getItem('omft.volume')] ? localStorage.getItem('omft.volume') : 'loud';
  const music = { on: false, timer: 0, nextTime: 0, step: 0, tempo: 1 };

  function unlock() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      const limiter = context.createDynamicsCompressor();
      master = context.createGain();
      master.gain.value = muted ? 0 : LOUDNESS[volume];
      master.connect(limiter);
      limiter.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.55;
      musicGain.connect(master);
      // A second of soft hiss, used for firework crackle.
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      // Keep playing when the iPad's ringer switch is off, where supported.
      if (navigator.audioSession) {
        try {
          navigator.audioSession.type = 'playback';
        } catch {
          /* not supported here */
        }
      }
    }
    if (context.state === 'suspended') context.resume();
  }

  function tone(frequency, start, length, type = 'sine', volume = 0.4, out = master, absolute = false) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    const t = absolute ? start : context.currentTime + start;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  // A music-box note: a clear bell with a quiet shimmer above it.
  function bell(frequency, t, volume = 0.3, length = 1.5) {
    tone(frequency, t, length, 'sine', volume, musicGain, true);
    tone(frequency * 3.01, t, length * 0.35, 'sine', volume * 0.22, musicGain, true);
    tone(frequency * 2, t, length * 0.6, 'triangle', volume * 0.12, musicGain, true);
  }

  function scheduleMusic() {
    if (!context || !music.on) return;
    // Queue every beat that starts in the next little while.
    while (music.nextTime < context.currentTime + 0.5) {
      const bar = WALTZ[Math.floor(music.step / 3) % WALTZ.length];
      const beat = music.step % 3;
      const t = Math.max(music.nextTime, context.currentTime + 0.02);
      if (beat === 0) tone(pitch(bar[0]), t, 1.2, 'triangle', 0.2, musicGain, true);
      else for (const name of bar[1]) bell(pitch(name), t, 0.07, 0.7);
      const melody = bar[2][beat];
      if (melody !== '-') {
        let held = 1;
        while (beat + held < 3 && bar[2][beat + held] === '-') held += 1;
        bell(pitch(melody), t, 0.26, 0.9 + held * 0.6);
      }
      if (music.parade) {
        // The parade's drum: a thump on the first beat, a tap on the others, and a brass note under the tune.
        if (beat === 0) {
          tone(110, t, 0.22, 'sine', 0.34, musicGain, true);
          tone(pitch(bar[0]) * 2, t, 0.5, 'sawtooth', 0.035, musicGain, true);
        } else {
          tone(1900, t, 0.05, 'square', 0.02, musicGain, true);
          tone(330, t, 0.07, 'triangle', 0.07, musicGain, true);
        }
      }
      music.step += 1;
      music.nextTime += BEAT / music.tempo;
    }
  }

  function startMusic() {
    unlock();
    if (!context || music.on) return;
    music.on = true;
    music.nextTime = context.currentTime + 0.15;
    music.timer = setInterval(scheduleMusic, 120);
    scheduleMusic();
  }

  // The iPad pauses timers when the game is put away. Start the beat afresh
  // on return so the tune does not rush to catch up.
  function resume() {
    if (!context) return;
    if (context.state === 'suspended') context.resume();
    if (music.on) music.nextTime = context.currentTime + 0.15;
  }

  // Everything goes quiet (while her own video plays); resume() brings it back.
  function pause() {
    if (context && context.state === 'running') context.suspend();
  }

  // 1 is the usual pace; rides play the tune faster.
  function setTempo(value) {
    music.tempo = value;
  }

  // While the parade is out the tune picks up and a drum joins in.
  function setParade(on) {
    music.parade = on;
    music.tempo = on ? 1.3 : 1;
  }

  // Ding ding: the ride is starting.
  const rideBell = () => {
    [0, 0.28].forEach((start) => {
      tone(1568, start, 0.9, 'sine', 0.3);
      tone(3136, start, 0.5, 'sine', 0.1);
    });
  };

  const chime = (step = 0) => {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093, 2349.32];
    const f = scale[step % scale.length];
    tone(f, 0, 0.5, 'triangle', 0.35);
    tone(f * 1.5, 0.08, 0.5, 'sine', 0.25);
    tone(f * 2, 0.16, 0.7, 'sine', 0.2);
  };

  // A quick glittery run of notes, for the wand.
  const sparkle = () => {
    const base = 1318.5;
    [0, 4, 7, 12, 16].forEach((semis, i) => tone(base * 2 ** (semis / 12), i * 0.05, 0.4, 'sine', 0.16));
  };

  function crackle(start, length, volume) {
    if (!context || !noise) return;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2600;
    const gain = context.createGain();
    const t = context.currentTime + start;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t, Math.random() * 0.4, length + 0.05);
  }

  // A soft, far-away firework: never a bang.
  const boom = () => {
    tone(84, 0, 0.6, 'sine', 0.34);
    tone(126, 0, 0.3, 'sine', 0.14);
    crackle(0.05, 0.7, 0.07);
  };

  const whoosh = () => {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const t = context.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, t);
    osc.frequency.exponentialRampToValueAtTime(1500, t + 0.7);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.05, t + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.8);
  };

  // A sliding tone: the base of the jump, bounce and roar sounds.
  function sweep(from, to, length, type = 'sine', volume = 0.2) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const t = context.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
  const jump = (second = false) => sweep(second ? 520 : 360, second ? 1040 : 720, 0.16, 'triangle', 0.18);
  const land = () => sweep(140, 70, 0.09, 'sine', 0.2);
  const boing = () => {
    sweep(180, 620, 0.28, 'sine', 0.24);
    sweep(360, 1240, 0.28, 'triangle', 0.08);
  };
  // Coins ring a little higher each time while she keeps collecting.
  let coinStep = 0;
  let coinLast = 0;
  const coin = () => {
    if (!context) return;
    coinStep = context.currentTime - coinLast < 1.1 ? Math.min(coinStep + 1, 9) : 0;
    coinLast = context.currentTime;
    const f = 1175 * 2 ** (coinStep / 12);
    tone(f, 0, 0.09, 'square', 0.05);
    tone(f * 1.5, 0.05, 0.22, 'triangle', 0.12);
  };
  const smash = () => {
    crackle(0, 0.25, 0.16);
    sweep(220, 90, 0.14, 'triangle', 0.2);
  };
  // Water: a soft splash for jumping in, and a quieter one for each wading step.
  const splash = (big = true) => {
    crackle(0, big ? 0.32 : 0.12, big ? 0.13 : 0.045);
    if (big) sweep(520, 160, 0.2, 'sine', 0.1);
  };
  // A treasure chest opening: a rising run of bright notes.
  const treasure = () => {
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.13));
    tone(2637, 0.3, 0.6, 'sine', 0.1);
  };
  // A friendly dinosaur roar: more "rawr" than scary.
  const roar = () => {
    sweep(170, 260, 0.18, 'sawtooth', 0.12);
    setTimeout(() => sweep(260, 120, 0.5, 'sawtooth', 0.14), 150);
    crackle(0.1, 0.5, 0.05);
  };
  const stomp = () => sweep(90, 45, 0.12, 'sine', 0.22);

  // A friendly ghost's giggle: three quick wobbly "hee"s going up.
  const giggle = () => {
    [0, 0.11, 0.22].forEach((start, i) => {
      const f = 880 * 2 ** (i / 5);
      setTimeout(() => sweep(f, f * 1.35, 0.09, 'sine', 0.13), start * 1000);
    });
  };
  // A silly-spooky organ note: a note and its fifth on reedy triangles, a little wobbly.
  const ORGAN = [294, 349, 392, 440, 523, 587, 698];
  const organ = (step = 0) => {
    const f = ORGAN[((step % ORGAN.length) + ORGAN.length) % ORGAN.length];
    tone(f, 0, 0.6, 'triangle', 0.12);
    tone(f * 1.5, 0, 0.5, 'triangle', 0.06);
    tone(f * 2, 0, 0.35, 'sine', 0.05);
  };

  // The click of a coaster chain pulling the train uphill.
  const clack = () => {
    tone(1900, 0, 0.03, 'square', 0.035);
    tone(240, 0, 0.05, 'triangle', 0.08);
  };

  // A cheerful little whistled tune (the game's own): pure tones with a wobble, like a person whistling.
  const whistle = () => {
    if (!context) return;
    const notes = [[784, 0, 0.17], [880, 0.19, 0.17], [988, 0.38, 0.17], [784, 0.57, 0.3], [659, 0.92, 0.17], [784, 1.11, 0.17], [1047, 1.3, 0.5]];
    for (const [frequency, start, length] of notes) {
      const t = context.currentTime + start;
      const osc = context.createOscillator();
      const wobble = context.createOscillator();
      const depth = context.createGain();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency * 0.97, t);
      osc.frequency.linearRampToValueAtTime(frequency, t + 0.04);
      wobble.frequency.value = 6.5;
      depth.gain.value = frequency * 0.012;
      wobble.connect(depth);
      depth.connect(osc.frequency);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.03);
      gain.gain.setValueAtTime(0.15, t + length - 0.05);
      gain.gain.linearRampToValueAtTime(0, t + length);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      wobble.start(t);
      osc.stop(t + length + 0.05);
      wobble.stop(t + length + 0.05);
    }
  };
  // A steamboat's whistle: a soft, breathy chord, twice.
  const steamWhistle = () => {
    if (!context) return;
    for (const [start, length] of [[0, 0.45], [0.6, 0.95]]) {
      const t = context.currentTime + start;
      for (const frequency of [370, 466, 554]) {
        const osc = context.createOscillator();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = frequency;
        filter.type = 'lowpass';
        filter.frequency.value = 1100;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.045, t + 0.06);
        gain.gain.setValueAtTime(0.045, t + length - 0.12);
        gain.gain.linearRampToValueAtTime(0, t + length);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + length + 0.05);
      }
    }
  };

  // A friendly little trumpet, for the flying elephants.
  const toot = () => {
    if (!context) return;
    const t = context.currentTime;
    [[233, 0, 0.16], [311, 0.14, 0.34]].forEach(([frequency, start, length]) => {
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(frequency * 0.94, t + start);
      osc.frequency.linearRampToValueAtTime(frequency, t + start + 0.06);
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0, t + start);
      gain.gain.linearRampToValueAtTime(0.16, t + start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + start + length);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start(t + start);
      osc.stop(t + start + length + 0.05);
    });
  };

  const fanfare = () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.13, 0.7, 'triangle', 0.3));

  function setMuted(value) {
    muted = value;
    localStorage.setItem('omft.mute', value ? '1' : '0');
    if (master) master.gain.value = muted ? 0 : LOUDNESS[volume];
  }

  function setVolume(value) {
    if (!LOUDNESS[value]) return;
    volume = value;
    localStorage.setItem('omft.volume', value);
    if (master) master.gain.value = muted ? 0 : LOUDNESS[volume];
  }

  return { whistle, steamWhistle, setVolume, volume: () => volume, unlock, startMusic, resume, pause, setTempo, setParade, bell: rideBell, toot, clack, giggle, organ, jump, land, boing, coin, smash, splash, treasure, roar, stomp, chime, sparkle, boom, whoosh, fanfare, setMuted, isMuted: () => muted };
}
