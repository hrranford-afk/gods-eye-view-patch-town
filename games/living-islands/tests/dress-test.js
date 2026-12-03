/* dress.js: the pure placement rules (no DOM, no GL). Run: node games/living-islands/tests/dress-test.js
   The ground and the keep-outs are the real level-one camp (tests/fixtures/dress-env.json, written from the page), plus one made-up island so the rules are not fitted to one place. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
await import(path.join(here, '..', 'dress.js'));
const C = globalThis.LI_DRESS.core;
let n = 0, fails = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };

const fx = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'dress-env.json'), 'utf8')), g = fx.grid;
const H = (x, z) => { let fx2 = (x - g.x0) / g.cell, fz = (z - g.z0) / g.cell; fx2 = Math.min(g.n - 1.001, Math.max(0, fx2)); fz = Math.min(g.n - 1.001, Math.max(0, fz)); const i = Math.floor(fx2), j = Math.floor(fz), u = fx2 - i, v = fz - j, h = (a, b) => g.h[b * g.n + a]; return h(i, j) * (1 - u) * (1 - v) + h(i + 1, j) * u * (1 - v) + h(i, j + 1) * (1 - u) * v + h(i + 1, j + 1) * u * v; };
const env = () => ({ H, keep: fx.keep, yard: fx.yard, jetty: fx.jetty });
/* a made-up island: a dome 2.4 m high, a yard near the top, a jetty on the east shore, a few things in the way */
const env2 = () => ({ H: (x, z) => 2.4 - (x * x + z * z) / 900, yard: { x: -6, z: 0, yaw: 0, apron: { x: -3, z: 0 } }, jetty: { x: 33, z: 4, dx: 1, dz: 0 },
  keep: [{ x: -6, z: 0, r: 3.5, what: 'yard' }, { x: 8, z: 1, r: 3, what: 'building' }, { x: 16, z: -2, r: 1.5, what: 'heap' }, { x: 2, z: 6, r: 1.2, what: 'bay' }, { x: 12, z: 6, r: 1.15, what: 'corridor' }, { ax: 31, az: 4, bx: 46, bz: 4, r: 2.6, what: 'jetty' }] });

const SOLIDS = { post: 1, crate: 1, drum: 1, coil: 1, bag: 1, lantern: 1, bench: 1 };
function walk(P, e, name) {
  const fp = C.footprints(P); let wet = 0, onHard = 0, onCorr = 0, lowSolid = 0, worst = null;
  for (const f of fp) {
    if (e.H(f.x, f.z) < C.DRY_Y) wet++;
    if (SOLIDS[f.kind] && f.kind !== 'lantern' && f.kind !== 'post' && f.kind !== 'bench' && e.H(f.x, f.z) < C.SOLID_Y) lowSolid++;
    /* forbidden outright: buildings, robot bays, the yard pads, heap pads, the jetty, work sites, the shore spot */
    const k = C.hits(f.x, f.z, f.kind === 'stone' ? .15 : f.r, e.keep, { corridor: true, apron: true, rock: true, tree: true, shrub: true, log: true, boat: true }); if (k) { onHard++; worst = worst || (f.kind + ' on ' + k.what); }
    /* robot corridors: solid things stay right out; small things (stones, flowers, grass, shells) only at the edge, never in the track */
    const kc = C.hits(f.x, f.z, SOLIDS[f.kind] ? f.r : 0, e.keep.filter(q => q.what === 'corridor'), SOLIDS[f.kind] ? (f.kind === 'post' ? { corridor: .25 } : null) : { corridor: .45 }); if (kc) { onCorr++; worst = worst || (f.kind + ' in a corridor'); }
  }
  ok(wet === 0, name + ': nothing below the tide line (' + fp.length + ' things, all at or above ' + C.DRY_Y + ' m)');
  ok(lowSolid === 0, name + ': crates, drums, coils and floats all stand at or above ' + C.SOLID_Y + ' m, up the beach from the storm line');
  ok(onHard === 0, name + ': nothing on a building, a robot bay, the yard, a heap pad, a work site or the jetty' + (worst ? ' (' + worst + ')' : ''));
  ok(onCorr === 0, name + ': nothing solid in a robot corridor, nothing small in its track');
  return fp;
}

for (const tier of ['low', 'high', 'ultra']) {
  const P = C.plan(fx.seed, tier, env()), Q = C.plan(fx.seed, tier, env()), T = C.TIERS[tier], c = P.counts;
  ok(JSON.stringify(C.footprints(P)) === JSON.stringify(C.footprints(Q)) && C.planHash(P) === C.planHash(Q), tier + ': the same seed gives the same plan (hash ' + C.planHash(P) + ')');
  walk(P, env(), tier);
  ok(c.thrift <= T.thrift && c.grass <= T.grass && c.shells <= T.shells && c.posts <= T.posts && c.crates <= T.crates && c.drums <= T.drums && c.coils <= T.coils && c.bags <= T.bags && c.lanterns <= T.lanterns && c.bench <= 1, tier + ': counts within the tier (' + JSON.stringify(c) + ')');
  ok(P.tris <= C.BUDGET[tier].tris, tier + ': at most ' + P.tris + ' triangles by the worst-case count, budget ' + C.BUDGET[tier].tris);
  ok(c.thrift >= T.thrift * .6 && c.grass >= T.grass * .6 && c.posts >= Math.min(3, T.posts) && c.bench === 1 && c.crates >= 2, tier + ': the camp is actually dressed (thrift ' + c.thrift + ', grass ' + c.grass + ', posts ' + c.posts + ', a bench, crates ' + c.crates + ')');
  /* solid things do not overlap each other */
  const S = P.solid; let clash = 0; for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) if (Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z) < S[i].r + S[j].r - 1e-9) clash++;
  ok(clash === 0, tier + ': no two solid props overlap (' + S.length + ' of them)');
  /* the way: starts at the yard apron, ends at the jetty, posts beside it in order, only on dry ground */
  const a = P.path[0], b = P.path[P.path.length - 1];
  ok(Math.hypot(a.x - fx.yard.apron.x, a.z - fx.yard.apron.z) < 3.2 && Math.hypot(b.x - fx.jetty.x, b.z - fx.jetty.z) < 1, tier + ': the way runs from the edge of the yard apron to the foot of the jetty (' + P.path[P.path.length - 1].s.toFixed(0) + ' m)');
  let inOrder = true, beside = true; for (let i = 0; i < P.posts.length; i++) { if (i && P.posts[i].s < P.posts[i - 1].s) inOrder = false; let d = 1e9; for (const p of P.path) d = Math.min(d, Math.hypot(p.x - P.posts[i].x, p.z - P.posts[i].z)); if (d < .9 || d > 2.2) beside = false; }
  ok(inOrder && beside, tier + ': the lantern posts stand beside the way (0.9 to 2.2 m from its middle), in order from the yard');
  let hardPath = 0; for (const p of P.path) { const k = p.dry && C.hits(p.x, p.z, .85, env().keep, { corridor: true, apron: true, yard: true, jetty: true, shore: true, work: true }); if (k) { hardPath++; if (hardPath < 3) console.log('   way at', p.x.toFixed(1), p.z.toFixed(1), 'hits', JSON.stringify(k)); } }
  ok(hardPath === 0, tier + ': the dry part of the way crosses no building, bay, heap pad, rock or tree');
}
/* another seed moves things; the made-up island obeys the same rules */
{ const A = C.plan(fx.seed, 'high', env()), B = C.plan(fx.seed + 1, 'high', env());
  ok(C.planHash(A) !== C.planHash(B), 'a different seed gives a different plan');
  const P = C.plan(77, 'high', env2()); walk(P, env2(), 'made-up island');
  ok(P.counts.posts >= 3 && P.counts.bench === 1 && P.tris <= C.BUDGET.high.tris, 'made-up island: dressed and within budget (' + P.tris + ' triangles, ' + P.counts.posts + ' posts)'); }
/* the budget can never be passed, wherever the game puts the yard and the jetty: long ways, short ways, every tier, many seeds */
{ let worst = 0, over = 0, runs = 0, trimmedRuns = 0, same = true;
  for (const tier of ['low', 'high', 'ultra']) for (const far of [12, 33, 60, 95, 140]) for (const seed of [1, 77, 9001, 424242]) {
    const mk = () => ({ H: (x, z) => 2.4 - (x * x) / 40000 - (z * z) / 900, yard: { x: -6, z: 0, yaw: 0, apron: { x: -3, z: 0 } }, jetty: { x: far, z: 4, dx: 1, dz: 0 }, keep: [{ x: -6, z: 0, r: 3.5, what: 'yard' }, { x: 8, z: 1, r: 3, what: 'building' }] });
    const P = C.plan(seed, tier, mk()), Q = C.plan(seed, tier, mk()), cap = C.BUDGET[tier].tris * (1 - C.HEADROOM); runs++; if (P.trimmed || P.pathStep > (C.TIERS[tier].pathStep || 1)) trimmedRuns++;
    worst = Math.max(worst, P.tris / C.BUDGET[tier].tris); if (P.tris > cap || C.triEstimate(P) !== P.tris) over++; if (C.planHash(P) !== C.planHash(Q) || P.tris !== Q.tris) same = false; }
  ok(over === 0, 'budget: in ' + runs + ' layouts (ways of 15 to 143 m, three tiers, four seeds) the worst-case count never passes the budget less ' + (C.HEADROOM * 100) + ' percent headroom (highest ' + (worst * 100).toFixed(1) + ' percent of budget)');
  ok(trimmedRuns > 0 && same, 'budget: ' + trimmedRuns + ' of those layouts needed trimming, and the trim is the same every time');
  for (const tier of ['low', 'high']) { const P = C.plan(fx.seed, tier, env()); ok(P.tris <= P.cap && P.cap === Math.floor(C.BUDGET[tier].tris * (1 - C.HEADROOM)), tier + ': the real camp sits under the cap (' + P.tris + ' of ' + P.cap + ', ' + P.trimmed + ' small things trimmed)'); } }
/* the lamps: one after another at dusk, out one after another at dawn */
{ const N = 12, lit = e => { let c = 0; for (let i = 0; i < N; i++) if (C.lampOn(i, N, e)) c++; return c; };
  ok(lit(30) === 0 && lit(9) === 0, 'lamps: none lit by day (sun 30 and 9 degrees up)');
  ok(lit(-6) === N && lit(-30) === N, 'lamps: all lit at night');
  let mono = true, steps = 0, prev = 0; for (let e = 10; e >= -6; e -= .1) { const c = lit(e); if (c < prev) mono = false; if (c > prev) { if (c - prev > 1) mono = false; steps++; } prev = c; }
  ok(mono && steps === N, 'lamps: through dusk they come on one at a time, ' + steps + ' steps for ' + N + ' lamps, never two at once');
  ok(C.lampOn(0, N, 3) && !C.lampOn(N - 1, N, 3) && C.lampOn(0, 1, 3), 'lamps: the first lights at golden hour, the last after sunset; a single lamp works too'); }
/* the switch */
ok(C.wanted('?game=gift&level=1') && C.wanted('?game=gift&dress=1') && C.wanted('?game=gift&level=1&crew=1&moods=1'), 'switch: on with game=gift and level=1 or dress=1');
ok(!C.wanted('') && !C.wanted('?game=gift') && !C.wanted('?level=1') && !C.wanted('?game=gift&level=1&dress=0') && !C.wanted('?game=gift&dress=0') && !C.wanted('?dress=1'), 'switch: off on the default page, on the plain Gift, without game=gift, and with dress=0');
/* the page loads the file by the same rule */
{ const html = fs.readFileSync(path.join(here, '..', 'islands_look.html'), 'utf8'), m = html.match(/<script>if\(([^<]*?)\)document\.write\('<script src="dress\.js">/);
  ok(!!m && /game=gift/.test(m[1]) && /\(level\|dress\)=1/.test(m[1]) && /dress=0/.test(m[1]) && (html.match(/dress\.js/g) || []).length <= 4, 'page: dress.js is written into the page only behind game=gift, level=1 or dress=1, and not dress=0');
  const src = fs.readFileSync(path.join(here, '..', 'dress.js'), 'utf8'); ok(!/Math\.random/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'dress.js never calls Math.random'); }

console.log(`\n${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
