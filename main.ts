// Ember Isle — hand-in program (Node 22, standard library only).
//
// The game is plain static files under game/ (index.html plus ES modules, no
// library, no network request) and 3-4 screenshots under screenshots/. This
// program copies both into the output directory and writes dossier.json with
// the kit's vendored library, exactly the summary the judge reads.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally:  node serve.ts, then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function fail(message: string): never {
  console.error(message);
  process.exitCode = 1;
  throw new Error(message);
}

mkdirSync(outDir, { recursive: true });

// game/ — the whole playable game, plain files only.
const gameSrc = join(repoRoot, 'game');
if (!existsSync(gameSrc)) fail('game/ is missing from the repository');
cpSync(gameSrc, join(outDir, 'game'), { recursive: true });

// screenshots/ — 3 or 4 real renders of the game, first by name is the cover.
const shotsSrc = join(repoRoot, 'screenshots');
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(shotsSrc)) cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
const shots = existsSync(join(outDir, 'screenshots'))
  ? readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'))
  : [];
if (shots.length < 3 || shots.length > 4) fail(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
for (const name of shots) {
  const bytes = statSync(join(outDir, 'screenshots', name)).size;
  if (bytes > 262144) fail(`screenshot ${name} is ${bytes} bytes, over the 256 KiB cap`);
}

// dossier.json — the judge's view of the game, built by the kit's library.
try {
  writeFileSync(
    join(outDir, 'dossier.json'),
    buildDossier(outDir, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }),
  );
} catch (err) {
  if (err instanceof DossierError) fail(`dossier refused: ${err.message}`);
  throw err;
}

console.log(`Ember Isle handed in: ${shots.length} screenshots, dossier written to ${join(outDir, 'dossier.json')}`);
