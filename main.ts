// main.ts — Thunder Derby hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output directory
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts,
// so the dossier is byte for byte what the scorer rebuilds from the same files.
// Runs twice in grading; both runs write the same bytes.

import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// The grader runs `node /bot/main.ts` from working directory `/`, never /bot,
// so the game and screenshots must be found beside this file, not beside the
// working directory (the kit starter does the same with `here`).
const REPO_DIR = fileURLToPath(new URL('.', import.meta.url));
const GAME_DIR = join(REPO_DIR, 'game');
const SHOTS_DIR = join(REPO_DIR, 'screenshots');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  throw new Error('Thunder Derby build: ' + message);
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) n += countFiles(join(dir, entry.name));
    else if (entry.isFile()) n += 1;
  }
  return n;
}

function main(): void {
  const gameIndex = join(GAME_DIR, 'index.html');
  if (!existsSync(gameIndex) || !statSync(gameIndex).isFile()) {
    fail('game/index.html is missing');
  }
  if (!existsSync(SHOTS_DIR) || !statSync(SHOTS_DIR).isDirectory()) {
    fail('screenshots/ is missing');
  }
  const shots = readdirSync(SHOTS_DIR).filter((name) => !name.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) {
    fail('screenshots/ must hold 3 or 4 images, found ' + shots.length);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(join(OUT_DIR, 'game'), { recursive: true });
  mkdirSync(join(OUT_DIR, 'screenshots'), { recursive: true });

  // Copy the game and its screenshots, file by file, in sorted order so the
  // two grading runs write identical bytes.
  cpSync(GAME_DIR, join(OUT_DIR, 'game'), { recursive: true, dereference: false });
  cpSync(SHOTS_DIR, join(OUT_DIR, 'screenshots'), { recursive: true, dereference: false });

  const dossier = buildDossier(OUT_DIR, DOSSIER_CAPS);
  if (dossier.length > 1572864) {
    fail('dossier.json is ' + dossier.length + ' bytes, over the 1.5 MiB cap');
  }
  const indexBytes = statSync(gameIndex).size;
  if (indexBytes > 1048576) {
    fail('game/index.html is ' + indexBytes + ' bytes, over the 1 MiB cap');
  }
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);

  const gameFiles = countFiles(join(OUT_DIR, 'game'));
  console.log(
    'Thunder Derby build OK: ' + gameFiles + ' game files, ' + shots.length +
    ' screenshots, dossier ' + dossier.length + ' bytes -> ' + OUT_DIR,
  );
}

main();
