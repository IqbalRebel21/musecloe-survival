// Cinderwood — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds in one full day: day, dusk, night, then dawn. */
export const DAY_LENGTH = 240;
/** Time-of-day fractions: [0, dayEnd) day, [dayEnd, duskEnd) dusk, [duskEnd, nightEnd) night, [nightEnd, 1) dawn. */
export const PHASES = { dayEnd: 0.55, duskEnd: 0.65, nightEnd: 0.95 };

export const PLAYER = {
  radius: 14,
  speed: 178,
  gatherRange: 68,
  attackRange: 84,
  attackArc: 1.9,
  attackDamage: 34,
  attackCooldown: 0.45,
  gatherTime: 0.6,
};

export const HUNGER_DRAIN = 0.35; // hunger points lost per second
export const STARVE_DPS = 2; // health lost per second while hunger is 0
export const COLD_DPS = 1; // health lost per second at night, away from warmth
export const FIRE_REGEN = 1.5; // health regained per second near a campfire (fed)
export const SHELTER_REGEN = 2.5; // health regained per second near a shelter (fed)
export const BERRY_HUNGER = 25;
export const BERRY_HEAL = 5;

/** What each node gives per gather, how many gathers it survives, how long to regrow. */
export const NODE_YIELD = { tree: 'wood', rock: 'stone', bush: 'berry', grass: 'fiber' };
export const NODE_HITS = { tree: 3, rock: 2, bush: 3, grass: 1 };
export const NODE_REGROW = { tree: 60, rock: 90, bush: 45, grass: 30 };

/** Build recipes, in HUD order. Costs are in inventory units. */
export const RECIPES = [
  { key: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, blurb: 'Light and warmth — wolves keep their distance' },
  { key: 'shelter', name: 'Shelter', cost: { wood: 5, fiber: 4 }, blurb: 'Rest beside it to heal faster' },
  { key: 'torch', name: 'Torch', cost: { wood: 1, fiber: 2 }, blurb: 'Carry your own light into the dark' },
  { key: 'spear', name: 'Spear', cost: { wood: 2, stone: 1 }, blurb: 'Fight back — Space to strike' },
];

/** Wolves: how fast, how hard they hit, how much health, how far fire scares them. */
export const WOLF = {
  speed: 150,
  damage: 8,
  attackCooldown: 1.0,
  hp: 40,
  fearRadius: 175,
  sight: 430,
};

/** How many wolves arrive at nightfall on each night (night 1, 2, 3, ...). */
export function wolvesForNight(night) {
  return Math.min(2 + night, 6);
}

export const PALETTE = {
  grassDay: '#5d8a48',
  grassNight: '#1d2f22',
  ground: '#6b9a52',
  dirt: '#8a6b46',
  pond: '#4d8fb5',
  pondNight: '#1e3d55',
  treeTrunk: '#6b4a2b',
  treePine: '#2e6b34',
  treePineDark: '#1e4d26',
  treeCanopy: '#3f7d3a',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#d84a5a',
  bush: '#2f6b2f',
  grassTuft: '#7fb069',
  player: '#e8b64c',
  playerCloak: '#b8452c',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  fire: '#ff9d2e',
  fireCore: '#ffd23e',
  shelter: '#a9805a',
  shelterDark: '#7d5c3d',
  hud: 'rgba(12, 16, 12, 0.72)',
  hudBorder: 'rgba(255, 255, 255, 0.16)',
  text: '#f2efe4',
  muted: '#b9bfae',
  danger: '#ff5a4e',
  ok: '#7ddc7d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
