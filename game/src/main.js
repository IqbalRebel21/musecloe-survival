// Cinderwood — boot, the fixed-step loop, and the screenshot staging hook.
// With ?shot=day|build|night|dawn&seed=N in the URL it draws one staged frame
// from the real rules and stops; without it, it runs the game.
import { FIELD, STEP } from './config.js';
import { createWorld, stepWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { playSound, ensureAudio, setMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let lastW = -1;
let lastH = -1;
let lastDpr = -1;

/** The logical 1280x720 field, scaled to the window and centred. */
function viewFor() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (w !== lastW || h !== lastH || dpr !== lastDpr) {
    lastW = w;
    lastH = h;
    lastDpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  return {
    w: canvas.width,
    h: canvas.height,
    scale,
    ox: (canvas.width - FIELD.width * scale) / 2,
    oy: (canvas.height - FIELD.height * scale) / 2,
  };
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let state;
if (shotName) {
  state = stageShot(shotName, seed);
  draw(ctx, state, viewFor());
  window.__shotReady = true;
} else {
  state = createWorld(1);
  const input = createInput(canvas);
  let last = performance.now();
  let acc = 0;
  let statusAt = 0;

  const SOUNDS = {
    gather: 'gather', eat: 'eat', build: 'build', craft: 'craft', hurt: 'hurt',
    swing: 'swing', howl: 'howl', die: 'die', wolfDie: 'wolfDie', deny: 'deny', dawn: 'dawn',
  };

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const polled = input.poll();

    if (polled.mutePressed) {
      state.muted = !state.muted;
      setMuted(state.muted);
    }
    if (state.screen === SCREEN_TITLE && polled.startPressed) {
      ensureAudio();
      state.screen = SCREEN_PLAY;
      playSound('click');
    } else if (state.screen === SCREEN_OVER && polled.restartPressed) {
      const best = state.best;
      const fresh = createWorld((Math.random() * 1e9) | 0);
      fresh.best = best;
      state = fresh;
      playSound('click');
    } else if (state.screen === SCREEN_PLAY && polled.pausePressed) {
      state.paused = !state.paused;
      playSound('click');
    }

    if (state.screen === SCREEN_PLAY && !state.paused) {
      acc += dt;
      let n = 0;
      let stepInput = polled;
      while (acc >= STEP && n < 5) {
        stepWorld(state, stepInput, STEP);
        acc -= STEP;
        n += 1;
        if (n === 1) {
          // Pressed edges fire on the first step only, never five times a frame.
          stepInput = {
            ...polled,
            eatPressed: false, buildPressed: false, attackPressed: false,
            restartPressed: false, startPressed: false, pausePressed: false,
            mutePressed: false, selectIndex: -1,
          };
        }
      }
      if (n === 5) acc = 0;
      for (const ev of state.events) {
        const sound = SOUNDS[ev];
        if (sound) playSound(sound);
      }
      state.events.length = 0;
    }

    input.endStep();
    draw(ctx, state, viewFor());
    if (now - statusAt > 600) {
      statusAt = now;
      statusEl.textContent = `Cinderwood: day ${state.day}, health ${Math.ceil(state.player.hp)}, hunger ${Math.ceil(state.player.hunger)}, wood ${state.inv.wood}, stone ${state.inv.stone}, berries ${state.inv.berry}, fiber ${state.inv.fiber}.`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
