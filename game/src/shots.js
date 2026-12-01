// Cinderwood — the screenshot scenes behind ?shot=day|build|night|dawn&seed=N.
// Each one sets the real world to a moment a short game really reaches, then
// lets the rules run a few steps, so the frame is drawn by the same code as
// the game, from the same rules, and the same seed always gives the same frame.
import { DAY_LENGTH } from './config.js';
import { createWorld, stepWorld, SCREEN_PLAY } from './world.js';

const IDLE = {
  moveX: 0, moveY: 0, gather: false, eatPressed: false, buildPressed: false,
  attackPressed: false, pausePressed: false, mutePressed: false,
  restartPressed: false, startPressed: false, selectIndex: -1,
};

function settle(state, steps) {
  for (let i = 0; i < steps; i += 1) stepWorld(state, IDLE, 1 / 60);
}

function nearestKind(state, kind, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (node.kind !== kind || node.hits <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

/** Build the staged world for one named scene and return it, ready to draw. */
export function stageShot(name, seed) {
  const state = createWorld(seed);
  state.screen = SCREEN_PLAY;
  const p = state.player;

  if (name === 'build') {
    // Dusk: the camp is up — a lit campfire, a shelter, torch in hand.
    state.time = 0.58 * DAY_LENGTH;
    p.x = 600;
    p.y = 480;
    state.structures.push({ kind: 'campfire', x: 660, y: 520, born: state.time });
    state.structures.push({ kind: 'shelter', x: 540, y: 540, born: state.time });
    state.inv = { wood: 6, stone: 4, berry: 5, fiber: 3 };
    state.crafted.torch = true;
    state.torchLit = true;
    state.crafted.spear = true;
    state.selected = 1;
    p.hp = 92;
    p.hunger = 78;
    settle(state, 20);
  } else if (name === 'night') {
    // Deep night: the fire is the only safe place, three wolves closing in.
    state.time = 0.8 * DAY_LENGTH;
    state.nightSpawned = 1;
    p.x = 640;
    p.y = 430;
    state.structures.push({ kind: 'campfire', x: 640, y: 500, born: state.time });
    state.inv = { wood: 2, stone: 1, berry: 1, fiber: 0 };
    state.crafted.torch = true;
    state.torchLit = true;
    state.crafted.spear = true;
    p.hp = 62;
    p.hunger = 41;
    state.wolves = [
      { x: 420, y: 300, hp: 40, attackCd: 0, hurtT: 0, state: 'hunt', fleeT: 0 },
      { x: 860, y: 320, hp: 40, attackCd: 0, hurtT: 0, state: 'hunt', fleeT: 0 },
      { x: 700, y: 220, hp: 28, attackCd: 0, hurtT: 0.2, state: 'hunt', fleeT: 0 },
    ];
    settle(state, 12);
  } else if (name === 'dawn') {
    // Dawn: the night survived, a wolf slinking away at the treeline.
    state.time = 0.97 * DAY_LENGTH;
    p.x = 620;
    p.y = 460;
    state.structures.push({ kind: 'campfire', x: 680, y: 510, born: state.time });
    state.structures.push({ kind: 'shelter', x: 550, y: 530, born: state.time });
    state.inv = { wood: 9, stone: 6, berry: 4, fiber: 5 };
    state.crafted.torch = true;
    state.torchLit = true;
    state.crafted.spear = true;
    p.hp = 88;
    p.hunger = 70;
    state.wolves = [{ x: 1150, y: 120, hp: 40, attackCd: 0, hurtT: 0, state: 'flee', fleeT: 3.5 }];
    settle(state, 20);
  } else {
    // 'day' and anything else: a bright morning, mid-chop at a pine.
    state.time = 0.12 * DAY_LENGTH;
    p.x = 560;
    p.y = 420;
    const tree = nearestKind(state, 'tree', p.x, p.y);
    if (tree) {
      p.x = tree.x - 52;
      p.y = tree.y + 10;
    }
    state.inv = { wood: 4, stone: 2, berry: 2, fiber: 1 };
    p.hp = 100;
    p.hunger = 92;
    settle(state, 6);
    // Re-apply the gather pose after settling (settling clears it).
    if (tree) {
      p.gatherTarget = tree;
      p.gatherT = 0.35;
    }
  }
  return state;
}
