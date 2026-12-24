/**
 * Willowmere — entry point for the make.fun program/v1 grader.
 *
 * The playable game lives in game/ as plain static files (Canvas 2D,
 * no network, no assets). This program hands it in: it copies game/
 * and screenshots/ into the output directory and writes dossier.json
 * there using buildDossier from the vendored make.fun library
 * (vendor/makefun-game.ts, kept byte-identical to the kit's copy).
 *
 * The output directory is $MAKEFUN_OUTPUT_DIR when set, else /output.
 * For a local trial run:
 *   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
 *
 * Only the contents of the output directory are cleared, never the
 * directory itself. Every copied file is normalised to mode 0644
 * (directories 0755) with a fixed timestamp, and traversal is sorted,
 * so two runs over the same tree produce byte-identical output.
 * Node standard library only; runs under built-in type stripping.
 */
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const fixedTime = new Date('2026-01-01T00:00:00Z');

/* The scorer's caps. text_max_bytes shapes the dossier text; the rest
   refuse an entry the scorer would refuse anyway (over 4 screenshots
   or one over 256 KiB; over 993 entries in game/, 48 MiB of game
   files, or a game/ path longer than 1000 bytes). */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/* Recursively pin modes and timestamps so the copied tree does not
   depend on the umask or clock of the machine that ran this. */
function normaliseTree(path: string): void {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path).sort()) {
      normaliseTree(join(path, name));
    }
    chmodSync(path, 0o755);
  } else {
    chmodSync(path, 0o644);
  }
  utimesSync(path, fixedTime, fixedTime);
}

/* Start from an empty output directory: remove what a previous run
   left behind, but keep the directory itself in place. */
mkdirSync(outputDir, { recursive: true });
for (const name of readdirSync(outputDir)) {
  rmSync(join(outputDir, name), { recursive: true, force: true });
}

/* Copy the game and its screenshots across. */
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), {
    recursive: true,
  });
}

/* Normalise only the contents: the output directory itself may be a
   mount point owned by another user, so chmod/utimes on it would fail
   with EPERM in the grader even though it works locally. */
for (const name of readdirSync(outputDir).sort()) {
  normaliseTree(join(outputDir, name));
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
