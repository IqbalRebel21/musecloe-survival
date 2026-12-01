// Cinderwood — the entrypoint the grader runs (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline, no network request. This program hands it in: it
// copies game/ and screenshots/ to the output directory and writes
// output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: more than 4 screenshots or one over 256 KiB, more
// than 993 files in game/ or 48 MiB of game files, or a game path over 1000
// bytes, is refused — so the build fails loudly here instead of at submit.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

/** A one-line manifest of what the output holds: game files, bytes, shots. */
function manifest(dir) {
  let files = 0;
  let bytes = 0;
  const shots = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(p).size;
        if (d.endsWith('screenshots')) shots.push(entry.name);
      }
    }
  };
  walk(join(dir, 'game'));
  walk(join(dir, 'screenshots'));
  return { files, bytes, shots: shots.sort() };
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const m = manifest(out);
  console.log(
    `Cinderwood: dossier.json written (${dossier.length} bytes); game/ holds ${m.files} files (${m.bytes} bytes); screenshots: ${m.shots.join(', ')}.`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Cinderwood: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
