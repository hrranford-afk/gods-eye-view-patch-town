/* PIECE SHOTS: play a piece page and take its 12 pictures, at iPad upright (698x890) and wide (1280x720).
   Run (from the repo root or games/living-islands):
     NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/piece-shots.js <name> [--dir other/folder]
   Opens games/living-islands/pieces/<name>/index.html over a local server in chromium (swiftshader), waits for window.__piece.ready,
   then for each of __piece.shots[i] = {name, setup()} (setup may return a promise) waits 3 frames and saves
     pieces/<name>/shots/NN_<shot>_ipad.png and NN_<shot>_wide.png
   Reports page errors, frames/sec (over 3 s of normal play) and triangles / draw calls per shot. Exit 1 on any page error or < 12 shots. */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const H = require('../pieces/lib/harness.js');
const name = process.argv[2];
if (!name || name.startsWith('-')) { console.log('usage: node tests/piece-shots.js <name> [--dir folder]'); process.exit(2); }
const OUT = path.join(H.REPO, 'games/living-islands/pieces', name, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const sizes = [['ipad', { width: 698, height: 890 }], ['wide', { width: 1280, height: 720 }]];
let bad = 0;
for (const [tag, viewport] of sizes) {
  const c = await H.open(name, { dir: H.argDir(), viewport });
  if (!c.ready) { console.log(tag, 'NOT READY', c.errors.join(' | ')); await c.close(); process.exit(1); }
  const { page } = c;
  const fps = await page.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now();
    (function f() { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); })(); }));
  const n = await page.evaluate(() => (window.__piece.shots || []).length);
  console.log(`[${tag}] ${viewport.width}x${viewport.height} frames/sec ${fps.toFixed(1)} (swiftshader, not the iPad) shots ${n}`);
  if (n !== 12) { console.log('  WARNING: the contract asks for 12 shots'); bad++; }
  for (let i = 0; i < n; i++) {
    const shot = await page.evaluate(async i => { const s = window.__piece.shots[i]; await (s.setup && s.setup());
      await new Promise(r => { let k = 0; (function f() { if (++k > 3) r(); else requestAnimationFrame(f); })(); });
      return { name: s.name, stats: __H.stats() }; }, i);
    const file = path.join(OUT, `${String(i + 1).padStart(2, '0')}_${String(shot.name).replace(/[^a-z0-9_-]+/gi, '_')}_${tag}.png`);
    await page.screenshot({ path: file });
    console.log(`  ${path.relative(H.REPO, file)}  triangles ${shot.stats.triangles}  draw calls ${shot.stats.drawCalls}`);
  }
  if (c.errors.length) { bad++; console.log('  PAGE ERRORS:'); for (const e of c.errors) console.log('   ', e); } else console.log('  page errors: none');
  await c.close();
}
console.log(bad ? 'SHOTS DONE WITH PROBLEMS' : 'SHOTS DONE');
process.exit(bad ? 1 : 0);
