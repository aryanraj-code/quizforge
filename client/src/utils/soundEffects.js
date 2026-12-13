// Pure Web Audio API UI sound synthesizer (no external audio assets required).

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone({
  freq = 440,
  endFreq = null,
  type = 'sine',
  duration = 0.08,
  delay = 0,
  volume = 0.06,
}) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  } catch {
    // Ignore audio context restrictions cleanly
  }
}

export const uiSounds = {
  click() {
    playTone({ freq: 520, endFreq: 380, type: 'sine', duration: 0.045, volume: 0.045 });
  },
  select() {
    playTone({ freq: 620, endFreq: 840, type: 'triangle', duration: 0.065, volume: 0.055 });
  },
  flip() {
    playTone({ freq: 380, endFreq: 680, type: 'sine', duration: 0.09, volume: 0.045 });
  },
  correct() {
    playTone({ freq: 523.25, type: 'triangle', duration: 0.11, delay: 0, volume: 0.065 });
    playTone({ freq: 659.25, type: 'triangle', duration: 0.14, delay: 0.075, volume: 0.07 });
    playTone({ freq: 783.99, type: 'sine', duration: 0.18, delay: 0.15, volume: 0.065 });
  },
  wrong() {
    playTone({ freq: 240, type: 'sine', duration: 0.12, delay: 0, volume: 0.055 });
    playTone({ freq: 185, type: 'sine', duration: 0.16, delay: 0.09, volume: 0.055 });
  },
  celebration() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone({
        freq,
        type: 'triangle',
        duration: idx === notes.length - 1 ? 0.28 : 0.13,
        delay: idx * 0.085,
        volume: 0.07,
      });
    });
  },
  tickWarning() {
    playTone({ freq: 880, type: 'sine', duration: 0.045, volume: 0.035 });
  },
  toggleOn() {
    playTone({ freq: 540, endFreq: 820, type: 'sine', duration: 0.09, volume: 0.06 });
  },
};
