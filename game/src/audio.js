// Cinderwood — tiny synthesized sounds, no audio files, no network.
// Everything is a WebAudio oscillator started on the first user gesture.
let audioCtx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function ensureAudio() {
  if (!audioCtx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function tone(freq, dur, type, gain, slideTo) {
  if (!audioCtx || muted) return;
  try {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

/** Play one named sound; unknown names are silent. */
export function playSound(name) {
  if (!audioCtx || muted) return;
  switch (name) {
    case 'gather': tone(320, 0.09, 'triangle', 0.12, 180); break;
    case 'eat': tone(520, 0.12, 'sine', 0.14, 700); break;
    case 'build': tone(180, 0.15, 'square', 0.09, 90); tone(520, 0.1, 'triangle', 0.07); break;
    case 'craft': tone(660, 0.08, 'triangle', 0.1); window.setTimeout(() => tone(880, 0.1, 'triangle', 0.09), 70); break;
    case 'hurt': tone(140, 0.25, 'sawtooth', 0.15, 70); break;
    case 'swing': tone(300, 0.12, 'sine', 0.07, 900); break;
    case 'howl': tone(420, 0.7, 'sine', 0.06, 620); break;
    case 'die': tone(220, 0.8, 'sawtooth', 0.11, 55); break;
    case 'wolfDie': tone(200, 0.3, 'square', 0.09, 60); break;
    case 'deny': tone(160, 0.12, 'square', 0.07, 120); break;
    case 'dawn': tone(440, 0.2, 'sine', 0.07, 660); break;
    case 'click': tone(600, 0.05, 'triangle', 0.07); break;
    default: break;
  }
}
