# Cinderwood — Survival

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/IqbalRebel21/musecloe-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/IqbalRebel21/musecloe-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete survival game that plays offline in a desktop browser, built for the
[make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

You wake in a pinewood clearing with nothing but the clothes on your back.
Gather wood, stone, berries and fiber, build a campfire and a shelter, eat
when you are hungry — and when night falls, the wolves come out. Stay in the
light, or fight back with a spear. How many dawns can you see?

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No network request, no install, no account.

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E (hold) or mouse hold | Gather the nearest tree, rock, bush or grass |
| 1–4 | Choose what to build: campfire, shelter, torch, spear |
| F | Build / craft the chosen recipe (costs resources) |
| Q | Eat a berry (+25 hunger, +5 health) |
| Space | Strike with the spear (once crafted) |
| P | Pause · M mute · R restart after game over |

## The rules

- **Day and night.** One full day lasts 4 minutes: daylight, dusk, night, dawn.
  At night the woods go dark except for the light you carry or build.
- **Health and hunger.** Hunger drains over time; at zero, health drains too.
  Berries restore hunger. Resting near a campfire or shelter restores health
  while you are fed.
- **Cold.** A night away from warmth costs health. A lit campfire, a shelter,
  or a torch keeps you warm — and wolves keep their distance from firelight.
- **Wolves.** They hunt at nightfall, up to six by the later nights, and flee
  at dawn. A spear strike does 34 damage; a wolf has 40 health.
- **Gather and build.** Trees give wood, rocks give stone, bushes give
  berries, grass gives fiber. Nodes regrow after a while. A campfire costs
  3 wood + 2 stone, a shelter 5 wood + 4 fiber, a torch 1 wood + 2 fiber,
  a spear 2 wood + 1 stone.

## Tech

- Vanilla JavaScript (ES modules) + Canvas 2D, no libraries, no assets: all
  art is drawn in code and all sound is synthesized with WebAudio.
- Seeded world generation (mulberry32), so the same seed always grows the
  same wood — and the screenshots are staged from the real rules
  (`?shot=day|build|night|dawn&seed=N`).
- `main.ts` (Node 22) hands the game in: it copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with the
  vendored make.fun library (`vendor/makefun-game.ts`, unchanged from the kit).

## License

MIT — see [LICENSE](LICENSE).
