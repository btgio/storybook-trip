// Tiny synthesized sounds. No audio files.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = localStorage.getItem('omft.mute') === '1';

  function unlock() {
    if (!context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      context = new Ctor();
      const limiter = context.createDynamicsCompressor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(limiter);
      limiter.connect(context.destination);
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

  function tone(frequency, start, length, type = 'sine', volume = 0.4) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    const t = context.currentTime + start;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  const chime = (step = 0) => {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093, 2349.32];
    const f = scale[step % scale.length];
    tone(f, 0, 0.5, 'triangle', 0.35);
    tone(f * 1.5, 0.08, 0.5, 'sine', 0.25);
    tone(f * 2, 0.16, 0.7, 'sine', 0.2);
  };

  const boom = () => {
    tone(90, 0, 0.5, 'sine', 0.5);
    tone(1400 + Math.random() * 800, 0.05, 0.35, 'triangle', 0.12);
    tone(2200 + Math.random() * 900, 0.12, 0.3, 'sine', 0.08);
  };

  const fanfare = () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.14, 0.6, 'triangle', 0.35));

  function setMuted(value) {
    muted = value;
    localStorage.setItem('omft.mute', value ? '1' : '0');
    if (master) master.gain.value = muted ? 0 : 0.5;
  }

  return { unlock, chime, boom, fanfare, setMuted, isMuted: () => muted };
}
