/* ISLAND SURVEY (g-plan-1): reads the real Gift level-1 island from the page and writes atlas/island_survey.json.
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/island-survey.js
   Ground height on a 1 m grid (__li.H), every obstacle: scene triangles standing 0.4..12 m above the ground mark the 0.25 m cells under them
   (the occupancy approach copied from bench_build.js occGrid: a roof marks the ground beneath it), instanced meshes by their boxes, plus trees, rocks,
   tents (grass tuft blades under 0.85 m with a footprint under 0.7 m are skipped; rocks and shrubs get their own discs: grass is not an obstacle), the yard, the robots' work sites and lanes, the jetty and the camp fire. Read-only: nothing on the page is changed. */
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist'] });
const c = await browser.newContext({ viewport: { width: 1024, height: 768 } });
/* catch the scene: the page calls LI_CART.frame(dt, scene, ...) each frame when LI_CART exists (cart.js is only loaded with &cart=demo) */
await c.addInitScript(() => { window.LI_CART = { frame: (dt, s) => { window.__SURVEY_SCENE = s; } }; });
const p = await c.newPage(); p.setDefaultTimeout(900000);
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + ROOT + '/islands_look.html?game=gift&level=1&q=low');
await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2 && window.__SURVEY_SCENE, null, { timeout: 900000 });
await p.waitForFunction(() => { try { return !!window.__li.campstart.rt().sim(); } catch (e) { return false; } }, null, { timeout: 900000 });
await p.waitForFunction(f => window.__liFrames > f + 30, await p.evaluate(() => window.__liFrames), { timeout: 900000 });
const S = await p.evaluate(() => {
  const li = window.__li, H = li.H, T = window.THREE, scene = window.__SURVEY_SCENE, R = 100, C = .25;
  const grid = { x0: -R, z0: -R, n: 2 * R + 1, h: [] };
  for (let j = 0; j < grid.n; j++) for (let i = 0; i < grid.n; i++) grid.h.push(+H(grid.x0 + i, grid.z0 + j).toFixed(2));
  /* occupancy: bench_build.js occGrid, standalone */
  const m = new Map(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), m4 = new T.Matrix4(), bb = new T.Box3(), tags = {};
  const mark = (x0, x1, z0, z1, tag) => { tags[tag] = (tags[tag] || 0) + 1; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i + ',' + j; if (!m.has(k)) m.set(k, tag); } };
  const rel = v => v.y - H(v.x, v.z), up = r => r > .4 && r < 12;
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (!o.isMesh || !o.geometry || !o.visible || (o.material && (o.material.transparent || o.material.colorWrite === false))) return; const g = o.geometry, pos = g.attributes.position; if (!pos) return;
    const tag = o.name || (o.parent && o.parent.name) || ('mesh' + pos.count + (o.material && o.material.name ? ':' + o.material.name : ''));
    if (o.isInstancedMesh) { if (/grass|thrift/.test(tag)) return; if (!g.boundingBox) g.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(m4); const cy = H((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2);
      if (bb.max.y - Math.max(bb.min.y, cy) > .5 && bb.max.x - bb.min.x < 10 && bb.min.y < cy + 12) mark(bb.min.x, bb.max.x, bb.min.z, bb.max.z, 'inst:' + tag); } return; }
    const idx = g.index, n = idx ? idx.count : pos.count, M = o.matrixWorld;
    for (let t = 0; t + 2 < n; t += 3) { const i0 = idx ? idx.getX(t) : t, i1 = idx ? idx.getX(t + 1) : t + 1, i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(M); b.fromBufferAttribute(pos, i1).applyMatrix4(M); d.fromBufferAttribute(pos, i2).applyMatrix4(M);
      const x0 = Math.min(a.x, b.x, d.x), x1 = Math.max(a.x, b.x, d.x), z0 = Math.min(a.z, b.z, d.z), z1 = Math.max(a.z, b.z, d.z); if (x1 - x0 > 10 || z1 - z0 > 10) continue;
      const top = Math.max(rel(a), rel(b), rel(d)); if (top < .85 && Math.max(x1 - x0, z1 - z0) < .7) continue;   /* a grass blade (li_kit addTuft: 0.1 m wide, up to 0.8 m tall, leaning up to 0.5 m): grass is not an obstacle */
      if (up(rel(a)) || up(rel(b)) || up(rel(d))) mark(x0, x1, z0, z1, tag); } });
  const occ = []; for (const [k, t] of m) { const [i, j] = k.split(',').map(Number); if (H((i + .5) * C, (j + .5) * C) > .3) occ.push([i, j, t]); }   /* land and the wet shore only: the sea surface over the sea bed is not an obstacle */
  const sim = li.campstart.rt().sim(), pl = sim.pl, YP = sim.YP, W = li.world;
  const lanes = (pl.work || []).map(w => ({ x: w.x, z: w.z, yaw: w.yaw, via: w.via || [] }));
  let hauls = null; try { hauls = li.seabed && li.seabed.hauls ? li.seabed.hauls() : null; } catch (e) { }
  return { cell: C, grid, occ, tags, items: W ? W.items() : null, jetty: (() => { try { const j = W.jetty(); return j ? JSON.parse(JSON.stringify(j, (k, v) => (v && v.isObject3D) ? undefined : v)) : null; } catch (e) { return String(e); } })(),
    fire: W ? W.camp() : null, landing: W ? W.landing() : null, islands: li.islands, tableR: W ? W.tableR : null,
    yard: { x: pl.yard.x, z: pl.yard.z, yaw: pl.yard.yaw, rect: pl.yard.rect || null, nBays: pl.yard.nBays }, apron: YP.apron, bench: YP.bench, bays: YP.bays, piles: YP.piles, lanes, clearAll: pl.clearAll || [], pieces: (pl.pieces || []).map(q => ({ x: q.x, z: q.z, kind: q.kind, padR: q.padR })), hauls,
    tideRange: 1.1, seed: li.seed, spots: window.__gift && window.__gift.spots ? JSON.parse(JSON.stringify(window.__gift.spots())) : null, maps: (() => {
      /* the world's own vegetation, wetness and shore class (world_view.js layout: nx x nx cells of dx m centred on 0), sampled on the same 1 m grid */
      try { const man = window.LI_WORLDS[W.seed], nx = man.nx, dx = man.dx, half = (nx - 1) * dx / 2, A = man.arrays, bin = atob(man.b64), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
        const view = n => new Uint8Array(u8.buffer, A[n].offset, nx * nx), ci = v => Math.max(0, Math.min(nx - 1, Math.round((v + half) / dx))), out = { veg: [], wet: [], shore: [], rock: [] }, M = { veg: view('veg'), wet: view('wetness'), shore: view('shore'), rock: view('rock') };
        for (let j = 0; j < grid.n; j++) for (let i = 0; i < grid.n; i++) { const k = ci(grid.z0 + j) * nx + ci(grid.x0 + i); for (const q in M) out[q].push(M[q][k]); }
        out.gift = man.gift || null; out.dx = dx; return out; } catch (e) { return { err: String(e) }; } })() };
});
S.errors = errs;
fs.writeFileSync(path.join(ROOT, 'atlas/island_survey.json'), JSON.stringify(S));
console.log('cells', S.occ.length, 'tags', JSON.stringify(S.tags).slice(0, 1500), '\nyard', JSON.stringify(S.yard), 'fire', JSON.stringify(S.fire), 'landing', JSON.stringify(S.landing), 'jetty', JSON.stringify(S.jetty).slice(0, 400), 'islands', JSON.stringify(S.islands), 'lanes', S.lanes.length, 'hauls', JSON.stringify(S.hauls).slice(0, 300), 'errs', errs.length);
await browser.close();
