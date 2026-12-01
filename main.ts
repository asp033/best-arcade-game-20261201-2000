// Nebula Salvage — make.fun entry program (Node 22, standard library only).
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the kit's
// vendor/makefun-game.ts. Outside the grader, MAKEFUN_OUTPUT_DIR stands in
// for /output.
//
// The program is deterministic: it writes the same bytes on every run. It
// only ever writes inside the output directory, and it clears the output
// directory's contents without ever deleting the directory itself.
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Remove every entry inside dir, leaving dir itself in place.
function clearDirectoryContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  const entries = readdirSync(dir).sort();
  for (const entry of entries) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

// Copy a directory tree of plain files and directories, in sorted order so
// the copy is deterministic. Symbolic links are refused: the gate only
// accepts plain files and directories under game/.
function copyTree(src: string, dest: string): void {
  const stat = lstatSync(src);
  if (stat.isSymbolicLink()) {
    throw new Error(`refusing to copy symbolic link: ${src}`);
  }
  if (stat.isDirectory()) {
    mkdirSync(dest, { recursive: true });
    const entries = readdirSync(src).sort();
    for (const entry of entries) {
      copyTree(join(src, entry), join(dest, entry));
    }
    return;
  }
  if (stat.isFile()) {
    cpSync(src, dest);
    return;
  }
  throw new Error(`refusing to copy special file: ${src}`);
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');

  // Fail fast with a readable error instead of letting buildDossier report
  // a missing page or an empty screenshots directory.
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing: the entry has no playable page');
  }
  if (!existsSync(shotsDir) || readdirSync(shotsDir).length === 0) {
    throw new Error('screenshots/ is empty: the entry needs 3 or 4 renders of the game');
  }

  clearDirectoryContents(OUTPUT_DIR);
  copyTree(gameDir, join(OUTPUT_DIR, 'game'));
  copyTree(shotsDir, join(OUTPUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
