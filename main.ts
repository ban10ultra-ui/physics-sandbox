// WRECKYARD hand-in (Node 22, standard library only): the game is this
// directory's game/ folder, plain static files a desktop browser loads
// offline, and this program hands it in. It copies game/ and screenshots/
// from beside this file to /output and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse, so a local run reads them here
// instead of after submitting.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The grader runs the program twice and both runs must write identical bytes,
// so verify the copied entry point matches its source before the dossier is built.
verifyCopy(join(root, 'game', 'index.html'), join(out, 'game', 'index.html'));

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`WRECKYARD handed in to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(listRefusals(out, caps, err));
  process.exitCode = 1;
}

/** Fail loudly when a copied file does not match its source byte for byte. */
function verifyCopy(source: string, dest: string): void {
  if (!existsSync(dest) || !readFileSync(source).equals(readFileSync(dest))) {
    console.error(`main.ts: copied ${dest} does not match ${source}`);
    process.exit(1);
  }
}

// Every reason buildDossier would refuse this entry, one line each:
// a cap with the path over it, or a rule a file breaks. It walks the
// trees the same way buildDossier does, so what it finds is what the
// scorer would find.
function listRefusals(dir: string, limits: DossierCaps, err: Error): string {
  const found: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir)) {
    found.push('dossier: game/ is missing (it holds the static files, its index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    const walk = (path: string, rel: string): void => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        const childRel = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(childRel) > (limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
          found.push(`dossier cap: game/${childRel} is a path of ${fmt(Buffer.byteLength(childRel))} bytes`);
        }
        entries++;
        const full = join(path, entry.name);
        const stat = lstatSync(full);
        if (stat.isDirectory()) walk(full, childRel);
        else if (stat.isFile()) bytes += stat.size;
        else found.push(`dossier: game/${childRel} is a symbolic link or special file`);
      }
    };
    walk(gameDir, '');
    if (entries > (limits.game_max_files ?? 993)) {
      found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(limits.game_max_files ?? 993)})`);
    }
    if (bytes > (limits.game_max_bytes ?? 50331648)) {
      found.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(limits.game_max_bytes ?? 50331648)})`);
    }
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`dossier cap: game/index.html is ${fmt(lstatSync(index).size)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)})`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${fmt(lstatSync(path).size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
