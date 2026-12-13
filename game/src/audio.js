// All sound is synthesised with WebAudio: short oscillator blips for steps and
// pickups, a chime for the key, a low thud for spikes, and a little arpeggio
// for the Moon Gate. No audio files, no network. M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      // A soft low drone under the game, so the dark maze never feels silent.
      const gain = context.createGain();
      gain.gain.value = 0.03;
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 55;
      const osc2 = context.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 55 * 1.5;
      const gain2 = context.createGain();
      gain2.gain.value = 0.015;
      osc.connect(gain);
      osc2.connect(gain2);
      gain.connect(context.destination);
      gain2.connect(context.destination);
      osc.start();
      osc2.start();
      drone = { osc, osc2, gain, gain2 };
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, seconds, type, volume, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  return {
    /** Unlock the audio context from a user gesture (click or key). */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (drone) {
        drone.gain.gain.value = muted ? 0 : 0.03;
        drone.gain2.gain.value = muted ? 0 : 0.015;
      }
      return muted;
    },
    get muted() {
      return muted;
    },
    step() {
      blip(190, 0.07, 'triangle', 0.05);
    },
    pickup() {
      blip(660, 0.12, 'sine', 0.12);
      blip(990, 0.16, 'sine', 0.1, 0.06);
    },
    key() {
      blip(523, 0.12, 'sine', 0.12);
      blip(659, 0.12, 'sine', 0.12, 0.09);
      blip(784, 0.22, 'sine', 0.12, 0.18);
    },
    door() {
      blip(140, 0.25, 'sawtooth', 0.08);
      blip(392, 0.18, 'sine', 0.1, 0.12);
    },
    spike() {
      blip(90, 0.3, 'sawtooth', 0.14);
      blip(70, 0.25, 'square', 0.06, 0.05);
    },
    floor() {
      blip(392, 0.15, 'sine', 0.1);
      blip(523, 0.15, 'sine', 0.1, 0.1);
      blip(659, 0.3, 'sine', 0.12, 0.2);
    },
    win() {
      const notes = [523, 659, 784, 1047, 1319];
      notes.forEach((note, i) => blip(note, 0.35, 'sine', 0.12, i * 0.13));
    },
    over() {
      blip(220, 0.4, 'sine', 0.1);
      blip(165, 0.6, 'sine', 0.1, 0.25);
    },
  };
}
