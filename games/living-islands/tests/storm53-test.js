/* STORM53 TEST (pure node): &storm53=1 makes the first storm wash up exactly 53 pieces (heaps now + left over for later); flag off leaves storm.js unchanged.
   Run: node games/living-islands/tests/storm53-test.js */
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
await import(path.join(here, '..', 'storm.js'));
const A = globalThis.LI_STORM;
const W = createRequire(import.meta.url)(path.join(here, '..', 'wrack', 'story_haul.js'));
let fails = 0;
process.on('uncaughtException', e => { console.log('FAIL crash: ' + e.message); process.exit(1); });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const H = (x, z) => { const r = Math.hypot(x, z); return 3.4 * Math.exp(-(r * r) / (2 * 20 * 20)) - .45 + .12 * Math.sin(x * .31) * Math.cos(z * .27) - .9 * Math.max(0, (r - 44) / 18); };
const posts = []; for (let i = 0; i < 6; i++) posts.push({ x: 24 + i * 1.5, z: 3, r: .14, kind: 'post' });
const mkEnv = (seed, extra) => Object.assign({ seed, H, half: 64, step: .8, tableR: 60, hw: A.SURGE_HW, obstacles: [{ x: 21, z: -4, r: 1, kind: 'rock' }, { x: 17, z: 12, r: .8, kind: 'rock' }, { x: 26, z: -10, r: .3, kind: 'tree' }].concat(posts), cell: 1, dir: [-1, 0], focus: { x: 22, z: 0 }, avoid: [{ x: 0, z: 0, r: 4 }] }, extra || {});

/* ---- the flag ---- */
ok(A.options('?game=gift&storm53=1').t53 === true && A.options('?game=gift').t53 === false && A.options('?game=gift&storm53=0').t53 === false, 'storm53 is off unless it is exactly 1');

/* ---- the table is the wrack ledger's own 53, in the four stock kinds ---- */
{
  const map = { plank: 'planks', tin: 'metal', metal: 'metal', rope: 'rope', net: 'rope', glass: 'glass', float: 'glass', shell: 'glass' };
  for (const seed of [1, 2, 3, 99, 4242]) {
    const items = W.planHaul(seed, 53), t = {};
    for (const it of items) { const k = it.source + '|' + it.place + '|' + map[it.kind]; t[k] = (t[k] || 0) + 1; }
    const mine = {}; for (const w of A.T53_SOURCES) for (const pl of ['beach', 'adrift', 'sunk']) for (const [st, n] of Object.entries(A.T53_TABLE[w][pl])) mine[w + '|' + pl + '|' + st] = n;
    ok(JSON.stringify(Object.entries(t).sort()) === JSON.stringify(Object.entries(mine).sort()), 'table equals the wrack ledger haul for seed ' + seed + ' (' + items.length + ' pieces)');
  }
  const sum = Object.values(A.T53_TABLE).reduce((s, w) => s + Object.values(w).reduce((a, pl) => a + Object.values(pl).reduce((x, y) => x + y, 0), 0), 0);
  ok(sum === 53 && A.T53_TOTAL === 53, 'the table adds to 53');
}

/* ---- exactly 53 under 25 seeds ---- */
const seeds = []; for (let i = 0; i < 25; i++) seeds.push(1 + i * 37 + (i * i) % 11);
{
  let allOk = true, heapSums = new Set(), nHeaps = new Set(), msg = '';
  for (const sd of seeds) {
    try {
      const hs = A.planHeaps(mkEnv(sd, { t53: true })), L = A.ledger53(hs);
      if (L.total !== 53 || L.byPlace.heaps + L.leftover !== 53) allOk = false;
      if (hs.some(h => h.n0 < 1 || h.n0 > 5 || !h.src || h.src.storm !== 1)) allOk = false;
      heapSums.add(L.heaps); nHeaps.add(hs.length);
      const tot = Object.values(L.byStock).reduce((a, b) => a + b, 0); if (tot !== 53) allOk = false;
    } catch (e) { allOk = false; msg = e.message; }
  }
  ok(allOk, 'flag on: exactly 53 pieces (heaps + left over) under ' + seeds.length + ' seeds ' + msg);
  ok(heapSums.size === 1 && [...heapSums][0] === 47, 'flag on: 47 lie in heaps now, 6 are left over (' + [...heapSums].join(',') + ')');
  ok(nHeaps.size === 1 && [...nHeaps][0] === 11, 'flag on: 11 heaps (' + [...nHeaps].join(',') + ')');
  const L = A.ledger53(A.planHeaps(mkEnv(seeds[0], { t53: true })));
  ok(JSON.stringify(L.byStock) === JSON.stringify({ planks: 16, rope: 8, glass: 19, metal: 10 }), 'split by stock: ' + JSON.stringify(L.byStock));
  ok(L.byPlace.adrift === 5 && L.byPlace.sunk === 1 && L.byPlace.unplaced === 0, 'left over: 5 adrift, 1 sunk, 0 unplaced');
}
/* a field with no land: nothing lies in a heap, nothing is lost, still 53 */
{
  const flat = mkEnv(5, { t53: true, H: () => -2 }), hs = A.planHeaps(flat), L = A.ledger53(hs);
  ok(hs.length === 0 && L.total === 53 && L.byPlace.unplaced === 47, 'no ground: all 47 shore pieces are carried over as unplaced, total still 53');
}
/* heaps that cannot be placed are carried, not dropped (force by tiny land) */
{
  const hs = A.planHeaps(mkEnv(8, { t53: true, tableR: 5, half: 8 })), L = A.ledger53(hs); ok(L.total === 53, 'a small table still accounts for 53 (' + hs.length + ' heaps, ' + L.byPlace.unplaced + ' unplaced)');
}
/* heaps with no free ground (the whole island is a keep-clear zone): the units are carried, not dropped */
{
  const hs = A.planHeaps(mkEnv(8, { t53: true, avoid: [{ x: 0, z: 0, r: 300 }] })), L = A.ledger53(hs);
  ok(hs.length === 0 && hs.unplaced.length === 11 && L.byPlace.unplaced === 47 && L.total === 53, 'every heap blocked: 11 heaps carried as unplaced, 47 units, total still 53');
  const rows = A.reserve53(hs).filter(e => e.place === 'unplaced'); ok(rows.reduce((s, e) => s + e.n, 0) === 47 && rows.every(e => A.T53_SOURCES.includes(e.src)), 'the unplaced rows name their wreck and add to 47');
}
/* the account refuses to be wrong */
{
  const hs = A.planHeaps(mkEnv(4, { t53: true })); hs[0].n0 += 1;
  let threw = false; try { A.ledger53(hs); } catch (e) { threw = /54/.test(e.message); } ok(threw, 'a heap with one unit too many makes the account throw (54, not 53)');
}
/* determinism and tier independence */
{
  const a = A.planHeaps(mkEnv(11, { t53: true })), b = A.planHeaps(mkEnv(11, { t53: true })), c = A.planHeaps(mkEnv(12, { t53: true }));
  ok(JSON.stringify(a) === JSON.stringify(b), 'the same seed gives the same 53-piece heaps');
  ok(JSON.stringify(a) !== JSON.stringify(c), 'another seed gives other places');
  const p1 = A.plan(mkEnv(11, { t53: true }), 400, true), p2 = A.plan(mkEnv(11, { t53: true }), 3000, false);
  ok(JSON.stringify(p1.heaps) === JSON.stringify(p2.heaps), 'the same heaps on every tier');
}

/* ---- traceable: every unit has a wreck; tags add up ---- */
{
  const hs = A.planHeaps(mkEnv(21, { t53: true })); let bad = 0; const by = {};
  for (const h of hs) { const s = Object.values(h.src.wrecks).reduce((x, y) => x + y, 0); if (s !== h.n0) bad++; for (const [w, n] of Object.entries(h.src.wrecks)) { if (!A.T53_SOURCES.includes(w)) bad++; by[w] = (by[w] || 0) + n; } }
  ok(bad === 0, 'every heap\'s source tag adds up to its units and names a real wreck');
  const res = A.reserve53(hs); for (const e of res) by[e.src] = (by[e.src] || 0) + e.n;
  ok(by.boathouse === 24 && by.pier_line === 14 && by.barge === 15, 'by wreck, heaps + left over: ' + JSON.stringify(by) + ' (the ledger shares 24 / 14 / 15)');
}

/* ---- left over, recorded for a later storm ---- */
{
  const res = A.reserve53(A.planHeaps(mkEnv(3, { t53: true }))), co = A.carryOver(res);
  ok(res.length === 3 && res.every(e => e.n >= 1), 'left over is recorded as ' + res.length + ' rows: ' + res.map(e => e.n + ' ' + e.stock + ' ' + e.place + ' (' + e.src + ')').join('; '));
  ok(co.arrive.rope === 1 && co.arrive.glass === 4 && co.stay.metal === 1 && co.arrive.metal === 0 && co.stay.glass === 0, 'a later storm may bring in 1 rope and 4 glass; 1 metal stays sunk');
  const s = Object.assign(A.newStorm(), { n: 1, phase: 'haul', t53: true, res });
  const t = A.sanitize(JSON.parse(JSON.stringify(s)));
  ok(JSON.stringify(t) === JSON.stringify(s), 'the record survives the save round trip');
  const junk = A.sanitize({ n: 1, phase: 'haul', t53: true, res: [{ stock: 'gold', src: 'barge', place: 'sunk', n: 1 }, { stock: 'rope', src: 'barge', place: 'sunk', n: -4 }, { stock: 'rope', src: 'barge', place: 'adrift', n: 1 }, 7] });
  ok(junk.res.length === 1 && junk.res[0].place === 'adrift', 'junk rows in a save are dropped');
  const j2 = A.sanitize({ n: 1, phase: 'haul', t53: true, res: [{ stock: 'rope', src: 'barge', place: 'beach', n: 1 }, { stock: 'rope', src: 'the_moon', place: 'sunk', n: 1 }, { stock: 'rope', src: 'barge', place: 'sunk', n: 0 }, { stock: 'rope', src: 'barge', place: 'sunk', n: 1 }] });
  ok(j2.res.length === 1 && j2.res[0].place === 'sunk', 'a row in the beach place, with an unknown wreck, or with no units is dropped');
  ok(A.sanitize({ n: 1, t53: 'yes' }).t53 === undefined && A.sanitize({ n: 1, t53: 1 }).t53 === undefined && A.sanitize({ n: 1, t53: false }).t53 === undefined, 'only a true flag is kept in a save');
  ok(A.sanitize({ n: 1, phase: 'haul', res }).res === undefined && A.sanitize({ n: 1 }).t53 === undefined, 'no flag in the save, no record');
}

/* ---- flag off: unchanged ---- */
{
  const a = A.planHeaps(mkEnv(777, { small: true })), b = A.planHeaps(mkEnv(777, { small: true, t53: false }));
  ok(a.length === A.NHEAP_SMALL && JSON.stringify(a) === JSON.stringify(b) && a.every(h => !('src' in h)) && a.unplaced === undefined, 'flag off: 8 small heaps, no source tags, same as before');
  const g = A.planHeaps(mkEnv(777)); ok(g.length === A.NHEAP && g.every(h => !('src' in h)), 'flag off: 24 heaps for the big storm, untouched');
  const s0 = A.newStorm(); ok(!('t53' in s0) && !('res' in s0) && JSON.stringify(A.sanitize(JSON.parse(JSON.stringify(s0)))) === JSON.stringify(s0), 'flag off: the save has no new keys');
  const p = A.plan(mkEnv(777, { small: true }), 3000, false); ok(p.hash === A.plan(mkEnv(777, { small: true, t53: false }), 3000, false).hash, 'flag off: same plan hash ' + p.hash);
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
