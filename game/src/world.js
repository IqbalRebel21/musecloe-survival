// Cinderwood — the world: its state, its rules, one fixed step at a time.
// No drawing here; render.js reads this state. No input polling here either;
// main.js hands in one `input` object per step.
import {
  FIELD, STEP, DAY_LENGTH, PHASES, PLAYER, HUNGER_DRAIN, STARVE_DPS, COLD_DPS,
  FIRE_REGEN, SHELTER_REGEN, BERRY_HUNGER, BERRY_HEAL, NODE_YIELD, NODE_HITS,
  NODE_REGROW, RECIPES, WOLF, wolvesForNight,
} from './config.js';
import { createRandom, randInt, randFloat } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** The pond: an ellipse the player cannot wade through, and nothing grows in. */
export const POND = { x: 990, y: 140, rx: 125, ry: 64 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function inPond(x, y, margin) {
  const dx = (x - POND.x) / (POND.rx + margin);
  const dy = (y - POND.y) / (POND.ry + margin);
  return dx * dx + dy * dy < 1;
}

/** Fraction of the day that has passed, 0 at dawn of day 1. */
export function timeOfDay(state) {
  return (state.time % DAY_LENGTH) / DAY_LENGTH;
}

export function phaseOf(state) {
  const t = timeOfDay(state);
  if (t < PHASES.dayEnd) return 'day';
  if (t < PHASES.duskEnd) return 'dusk';
  if (t < PHASES.nightEnd) return 'night';
  return 'dawn';
}

/** 1 is full daylight, 0 is the deep of night. */
export function lightLevel(state) {
  const t = timeOfDay(state);
  if (t < PHASES.dayEnd) return 1;
  if (t < PHASES.duskEnd) return 1 - ((t - PHASES.dayEnd) / (PHASES.duskEnd - PHASES.dayEnd)) * 0.85;
  if (t < PHASES.nightEnd) return 0.15;
  return 0.15 + ((t - PHASES.nightEnd) / (1 - PHASES.nightEnd)) * 0.85;
}

export function isNight(state) {
  return phaseOf(state) === 'night';
}

/** A fresh world from a seed: same seed, same trees, rocks and bushes. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const state = {
    seed,
    time: 0,
    day: 1,
    screen: SCREEN_TITLE,
    paused: false,
    muted: false,
    player: {
      x: 640, y: 540, hp: 100, hunger: 100, face: 1,
      moving: false, attackT: 0, attackCd: 0, gatherT: 0, gatherTarget: null, hurtT: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    crafted: { torch: false, spear: false },
    torchLit: false,
    structures: [],
    nodes: [],
    wolves: [],
    particles: [],
    floats: [],
    messages: [],
    stats: { gathered: 0, built: 0, wolvesSlain: 0, eaten: 0 },
    events: [],
    selected: 0,
    nightSpawned: 0,
    best: 0,
    coldWarned: false,
  };

  // Scatter the world, keeping the spawn clearing and the pond clear.
  const place = (kind, count, margin) => {
    let made = 0;
    let guard = 0;
    while (made < count && guard < 400) {
      guard += 1;
      const x = randFloat(random, 50, FIELD.width - 50);
      const y = randFloat(random, 60, FIELD.height - 50);
      if (dist(x, y, 640, 540) < 120) continue;
      if (inPond(x, y, margin)) continue;
      let clash = false;
      for (const n of state.nodes) if (dist(x, y, n.x, n.y) < 46) { clash = true; break; }
      if (clash) continue;
      state.nodes.push({ kind, x, y, hits: NODE_HITS[kind], maxHits: NODE_HITS[kind], regrowT: 0, sway: random() * Math.PI * 2 });
      made += 1;
    }
  };
  place('tree', 26, 30);
  place('rock', 12, 24);
  place('bush', 10, 24);
  place('grass', 64, 10);

  // A few decorative flowers, drawn but never gathered.
  state.flowers = [];
  for (let i = 0; i < 26; i += 1) {
    const x = randFloat(random, 40, FIELD.width - 40);
    const y = randFloat(random, 60, FIELD.height - 40);
    if (inPond(x, y, 6)) continue;
    state.flowers.push({ x, y, color: ['#e8a2c0', '#f2d06b', '#c9a2e8'][randInt(random, 0, 2)] });
  }
  return state;
}

/** The nearest living node within `range` of (x, y), or null. */
export function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    const d = dist(x, y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

export function canAfford(state, recipe) {
  for (const [key, need] of Object.entries(recipe.cost)) {
    if ((state.inv[key] ?? 0) < need) return false;
  }
  return true;
}

function addMessage(state, text) {
  if (state.messages.some((m) => m.text === text)) return;
  state.messages.push({ text, life: 4.5 });
  if (state.messages.length > 3) state.messages.shift();
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, life: 1.1, color: color ?? '#f2efe4' });
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.6 + Math.random() * 0.4, maxLife: 1, color, size: 2 + Math.random() * 3 });
  }
}

/** Is the player close enough to any campfire / shelter to be warm? */
function nearWarmth(state) {
  for (const s of state.structures) {
    const r = s.kind === 'campfire' ? 200 : 175;
    if (dist(state.player.x, state.player.y, s.x, s.y) < r) return true;
  }
  return false;
}

function nearCampfire(state) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && dist(state.player.x, state.player.y, s.x, s.y) < 190) return true;
  }
  return false;
}

function nearShelter(state) {
  for (const s of state.structures) {
    if (s.kind === 'shelter' && dist(state.player.x, state.player.y, s.x, s.y) < 170) return true;
  }
  return false;
}

function spawnWolves(state) {
  const count = wolvesForNight(state.day);
  for (let i = 0; i < count; i += 1) {
    const edge = i % 4;
    const x = edge === 0 ? randFloat(Math.random, 40, FIELD.width - 40) : edge === 1 ? randFloat(Math.random, 40, FIELD.width - 40) : edge === 2 ? 30 : FIELD.width - 30;
    const y = edge === 0 ? 30 : edge === 1 ? FIELD.height - 30 : randFloat(Math.random, 40, FIELD.height - 40);
    state.wolves.push({ x, y, hp: WOLF.hp, attackCd: 0, hurtT: 0, state: 'hunt', fleeT: 0 });
  }
  state.events.push('howl');
  addMessage(state, 'Wolves howl in the dark — stay near the fire!');
}

/** One fixed step of the game. `input` carries the keys and mouse for this step. */
export function stepWorld(state, input, dt) {
  const p = state.player;
  p.attackT = Math.max(0, p.attackT - dt);
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);

  // --- selection ---
  if (input.selectIndex >= 0 && input.selectIndex < RECIPES.length) state.selected = input.selectIndex;

  // --- movement ---
  const mx = input.moveX ?? 0;
  const my = input.moveY ?? 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const nx = mx / (len || 1);
    const ny = my / (len || 1);
    p.x += nx * PLAYER.speed * dt;
    p.y += ny * PLAYER.speed * dt;
    p.face = nx !== 0 ? Math.sign(nx) : p.face;
  }
  p.x = Math.max(22, Math.min(FIELD.width - 22, p.x));
  p.y = Math.max(22, Math.min(FIELD.height - 22, p.y));

  // Solid trunks and rocks push the player out; the pond does too.
  for (const node of state.nodes) {
    if ((node.kind !== 'tree' && node.kind !== 'rock') || node.hits <= 0) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    const min = node.kind === 'tree' ? 26 : 24;
    if (d < min && d > 0.01) {
      p.x = node.x + ((p.x - node.x) / d) * min;
      p.y = node.y + ((p.y - node.y) / d) * min;
    }
  }
  if (inPond(p.x, p.y, 0)) {
    const dx = (p.x - POND.x) / POND.rx;
    const dy = (p.y - POND.y) / POND.ry;
    const d = Math.hypot(dx, dy) || 1;
    p.x = POND.x + (dx / d) * POND.rx;
    p.y = POND.y + (dy / d) * POND.ry;
  }

  // --- gathering: hold E (or the mouse) beside a node ---
  const target = nearestNode(state, p.x, p.y, PLAYER.gatherRange);
  if (input.gather && target) {
    if (p.gatherTarget !== target) { p.gatherTarget = target; p.gatherT = 0; }
    p.gatherT += dt;
    if (Math.random() < dt * 14) {
      const colors = { tree: '#5d8a48', rock: '#9aa0a8', bush: '#d84a5a', grass: '#7fb069' };
      burst(state, target.x, target.y - 10, colors[target.kind], 1, 40);
    }
    if (p.gatherT >= PLAYER.gatherTime) {
      p.gatherT = 0;
      target.hits -= 1;
      const what = NODE_YIELD[target.kind];
      state.inv[what] += 1;
      state.stats.gathered += 1;
      state.events.push('gather');
      addFloat(state, target.x, target.y - 26, `+1 ${what}`, '#ffe9a8');
      if (target.hits <= 0) {
        target.regrowT = NODE_REGROW[target.kind];
        addFloat(state, target.x, target.y - 44, 'depleted', '#b9bfae');
      }
    }
  } else {
    p.gatherTarget = null;
    p.gatherT = 0;
  }

  // --- eating a berry ---
  if (input.eatPressed) {
    if (state.inv.berry > 0 && (p.hunger < 100 || p.hp < 100)) {
      state.inv.berry -= 1;
      p.hunger = Math.min(100, p.hunger + BERRY_HUNGER);
      p.hp = Math.min(100, p.hp + BERRY_HEAL);
      state.stats.eaten += 1;
      state.events.push('eat');
      addFloat(state, p.x, p.y - 30, `+${BERRY_HUNGER} hunger`, '#ff9db0');
    } else if (state.inv.berry <= 0) {
      addMessage(state, 'No berries — gather from a bush (E).');
    }
  }

  // --- building / crafting ---
  if (input.buildPressed) {
    const recipe = RECIPES[state.selected];
    if (!canAfford(state, recipe)) {
      const missing = Object.entries(recipe.cost).filter(([k, need]) => (state.inv[k] ?? 0) < need).map(([k, need]) => `${need - (state.inv[k] ?? 0)} ${k}`).join(', ');
      addMessage(state, `Need ${missing} more for a ${recipe.name}.`);
      state.events.push('deny');
    } else if (recipe.key === 'campfire' || recipe.key === 'shelter') {
      const bx = p.x + p.face * 44;
      const by = p.y + 30;
      const clash = state.structures.some((s) => dist(bx, by, s.x, s.y) < 64);
      if (clash || inPond(bx, by, 10)) {
        addMessage(state, 'No room to build here — step aside.');
        state.events.push('deny');
      } else {
        for (const [k, need] of Object.entries(recipe.cost)) state.inv[k] -= need;
        state.structures.push({ kind: recipe.key, x: bx, y: by, born: state.time });
        state.stats.built += 1;
        state.events.push('build');
        addFloat(state, bx, by - 30, recipe.name, '#ffd23e');
        addMessage(state, recipe.key === 'campfire' ? 'Campfire lit — its light keeps wolves back.' : 'Shelter raised — rest beside it to heal.');
      }
    } else {
      for (const [k, need] of Object.entries(recipe.cost)) state.inv[k] -= need;
      if (recipe.key === 'torch') { state.crafted.torch = true; state.torchLit = true; }
      if (recipe.key === 'spear') state.crafted.spear = true;
      state.stats.built += 1;
      state.events.push('craft');
      addFloat(state, p.x, p.y - 30, recipe.name, '#ffd23e');
    }
  }

  // --- spear attack ---
  if (input.attackPressed && state.crafted.spear && p.attackCd <= 0) {
    p.attackT = 0.25;
    p.attackCd = PLAYER.attackCooldown;
    state.events.push('swing');
    let hitAny = false;
    for (const wolf of state.wolves) {
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      if (d > PLAYER.attackRange) continue;
      const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      const facing = p.face > 0 ? 0 : Math.PI;
      let diff = Math.abs(ang - facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc / 2) continue;
      wolf.hp -= PLAYER.attackDamage;
      wolf.hurtT = 0.3;
      const kb = 26;
      wolf.x += Math.cos(ang) * kb;
      wolf.y += Math.sin(ang) * kb;
      hitAny = true;
      addFloat(state, wolf.x, wolf.y - 20, `-${PLAYER.attackDamage}`, '#ff8a7a');
      burst(state, wolf.x, wolf.y, '#c94a3a', 6, 90);
      if (wolf.hp <= 0) {
        state.stats.wolvesSlain += 1;
        state.events.push('wolfDie');
        addFloat(state, wolf.x, wolf.y - 34, 'wolf down', '#f2efe4');
        burst(state, wolf.x, wolf.y, '#7a7f8a', 12, 120);
      }
    }
    if (!hitAny) state.events.push('swingMiss');
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);

  // --- wolves ---
  const night = isNight(state);
  for (const wolf of state.wolves) {
    wolf.attackCd = Math.max(0, wolf.attackCd - dt);
    wolf.hurtT = Math.max(0, wolf.hurtT - dt);
    const dPlayer = dist(wolf.x, wolf.y, p.x, p.y);
    let fireNear = null;
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const d = dist(wolf.x, wolf.y, s.x, s.y);
      if (d < WOLF.fearRadius) { fireNear = s; break; }
    }
    let vx = 0;
    let vy = 0;
    if (!night) {
      wolf.state = 'flee';
      wolf.fleeT += dt;
      vx = (wolf.x - p.x) / (dPlayer || 1);
      vy = (wolf.y - p.y) / (dPlayer || 1);
    } else if (fireNear) {
      wolf.state = 'flee';
      vx = (wolf.x - fireNear.x) / (dist(wolf.x, wolf.y, fireNear.x, fireNear.y) || 1);
      vy = (wolf.y - fireNear.y) / (dist(wolf.x, wolf.y, fireNear.x, fireNear.y) || 1);
    } else {
      // Wolves smell the player across the whole wood; the '!' shows once
      // they are close enough to see. They never stand idle at the edge.
      wolf.state = dPlayer < WOLF.sight ? 'hunt' : 'stalk';
      vx = (p.x - wolf.x) / (dPlayer || 1);
      vy = (p.y - wolf.y) / (dPlayer || 1);
    }
    wolf.x += vx * WOLF.speed * dt;
    wolf.y += vy * WOLF.speed * dt;
    wolf.x = Math.max(14, Math.min(FIELD.width - 14, wolf.x));
    wolf.y = Math.max(14, Math.min(FIELD.height - 14, wolf.y));
    if (dPlayer < 30 && wolf.attackCd <= 0 && night) {
      wolf.attackCd = WOLF.attackCooldown;
      p.hp -= WOLF.damage;
      p.hurtT = 0.5;
      state.events.push('hurt');
      addFloat(state, p.x, p.y - 30, `-${WOLF.damage}`, '#ff5a4e');
      burst(state, p.x, p.y, '#ff5a4e', 5, 80);
      const kb = 18;
      p.x += ((p.x - wolf.x) / (dPlayer || 1)) * kb;
      p.y += ((p.y - wolf.y) / (dPlayer || 1)) * kb;
    }
  }
  // Wolves drift apart from each other.
  for (let i = 0; i < state.wolves.length; i += 1) {
    for (let j = i + 1; j < state.wolves.length; j += 1) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d < 30 && d > 0.01) {
        const push = (30 - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  // Wolves that fled past dawn fade away at the edges.
  state.wolves = state.wolves.filter((w) => !(w.state === 'flee' && w.fleeT > 4 && !night));

  // --- regrowth ---
  for (const node of state.nodes) {
    if (node.hits <= 0 && node.regrowT > 0) {
      node.regrowT -= dt;
      if (node.regrowT <= 0) node.hits = node.maxHits;
    }
  }

  // --- time, hunger, health ---
  const prevPhase = phaseOf(state);
  state.time += dt;
  const newDay = Math.floor(state.time / DAY_LENGTH) + 1;
  if (newDay !== state.day) {
    state.day = newDay;
    addMessage(state, `Day ${state.day} — you survived the night.`);
    state.events.push('dawn');
  }
  if (prevPhase !== 'night' && phaseOf(state) === 'night' && state.nightSpawned < state.day) {
    state.nightSpawned = state.day;
    spawnWolves(state);
  }

  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
  if (night && !nearWarmth(state) && !state.torchLit) {
    p.hp -= COLD_DPS * dt;
    if (!state.coldWarned) {
      state.coldWarned = true;
      addMessage(state, 'Freezing! Get to a campfire or light your torch.');
    }
  } else if (!night) {
    state.coldWarned = false;
  }
  if (p.hunger > 30) {
    if (nearCampfire(state)) p.hp = Math.min(100, p.hp + FIRE_REGEN * dt);
    if (nearShelter(state)) p.hp = Math.min(100, p.hp + SHELTER_REGEN * dt);
  }

  // Campfire embers drift up.
  for (const s of state.structures) {
    if (s.kind === 'campfire' && Math.random() < dt * 8) {
      state.particles.push({
        x: s.x + (Math.random() - 0.5) * 14, y: s.y - 6,
        vx: (Math.random() - 0.5) * 8, vy: -28 - Math.random() * 22,
        life: 0.8, maxLife: 0.8, color: Math.random() < 0.5 ? '#ff9d2e' : '#ffd23e', size: 2,
      });
    }
  }

  // --- particles and floats age ---
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);

  // --- death ---
  if (p.hp <= 0) {
    p.hp = 0;
    state.screen = SCREEN_OVER;
    state.best = Math.max(state.best, state.day);
    state.events.push('die');
  }
}

/** The objective line the HUD shows, from the state of the run. */
export function objectiveOf(state) {
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  const phase = phaseOf(state);
  if (state.wolves.length > 0 && phase === 'night') return 'Wolves! Fight with your spear or run to the fire.';
  if (phase === 'night' && !hasFire) return 'Night is here — build a campfire (F) or light your torch.';
  if (!hasFire && phase === 'day') return 'Gather wood and stone — build a campfire before nightfall.';
  if (phase === 'dusk') return 'Dusk — finish your camp before dark.';
  if (state.player.hunger < 30) return 'You are starving — eat a berry (Q).';
  return 'Survive — gather, build, eat, and see the dawn.';
}

export { STEP };
