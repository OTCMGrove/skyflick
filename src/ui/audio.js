// Tiny synthesized sound effects (Web Audio oscillators): original, no audio files.
export function createAudio() {
  let ac = null;
  let muted = false;
  try { muted = localStorage.getItem('skyflick.muted') === '1'; } catch { /* private mode */ }

  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ac = new AC();
    }
    if (ac && ac.state === 'suspended') ac.resume();
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, delay = 0) {
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function play(type, data) {
    switch (type) {
      case 'go': tone(1320, 0.12, 'square', 0.08); break;
      case 'react': tone(880, 0.1); break;
      case 'early': case 'timeout': case 'miss': tone(140, 0.18, 'sawtooth', 0.07); break;
      case 'hit': tone(520 + Math.min(12, (data && data.streak) || 0) * 40, 0.08, 'triangle', 0.12); break;
      case 'stage': tone(660, 0.12, 'sine', 0.1); tone(990, 0.16, 'sine', 0.1, 0.12); break;
      case 'finish': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.1)); break;
      case 'type': tone(700, 0.04, 'square', 0.04); break;
      case 'saved': tone(784, 0.15, 'triangle', 0.1); tone(1175, 0.25, 'triangle', 0.1, 0.15); break;
      default: break;
    }
  }

  return {
    unlock,
    play,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      try { localStorage.setItem('skyflick.muted', muted ? '1' : '0'); } catch { /* ignore */ }
      return muted;
    }
  };
}
