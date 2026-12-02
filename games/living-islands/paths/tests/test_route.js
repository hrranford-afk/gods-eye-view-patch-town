// Locked test for PART 2 (route.js): route planner and cost query. Do not edit to make a broken version pass.
// Loads only terrain.js (part 1) and route.js. Pure: no files, no network, no timers, no built-in random
// (a seeded generator lives inside this file).
const T = require('../terrain.js');
const R = require('../route.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error'; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(R && ['planRoute', 'routeCost', 'stepCost'].every((k) => typeof R[k] === 'function'), 'planRoute, routeCost and stepCost must be exported');

const G = (slope, surface) => ({ slope, wetness: 0, protectedHabitat: false, surface });  // legal ground
const PROT = { slope: 0, wetness: 0, protectedHabitat: true, surface: 'grass' };
const WET = { slope: 0, wetness: 2, protectedHabitat: false, surface: 'grass' };
const STEEP = { slope: 30, wetness: 0, protectedHabitat: false, surface: 'bare' };
const grass = () => G(0, 'grass');
function R2g() { return grid(3, 3); }
function grid(w, h, f) { const cells = []; for (let i = 0; i < w * h; i++) cells.push(f ? f(i) : grass()); return T.makeGrid({ w, h, cells }); }

// ---------------------------------------------------------------- stepCost
{
  const g = grid(3, 2, (i) => [G(0, 'grass'), G(0, 'sand'), G(15, 'sand'), PROT, WET, STEEP][i]);
  check(R.stepCost(g, 0) === 4 && R.stepCost(g, 1) === 5 && R.stepCost(g, 2) === 8, 'stepCost with no options must be the base cost: grass 4, sand 5, steepest legal sand 8');
  check(R.stepCost(g, 3) === null && R.stepCost(g, 4) === null && R.stepCost(g, 5) === null, 'stepCost of a protected, wet or steep cell must be null');
  check(R.stepCost(g, 0, { finished: [0] }) === 2 && R.stepCost(g, 2, { finished: [2] }) === 2, 'a finished cell must cost exactly 2 whatever its ground');
  check(R.stepCost(g, 1, { finished: [0] }) === 5, 'only the cells listed as finished get the finished cost');
  check(R.stepCost(g, 3, { finished: [3] }) === null && R.stepCost(g, 4, { finished: [4] }) === null && R.stepCost(g, 5, { finished: [5] }) === null, 'listing an illegal cell as finished must never make it enterable');
  check(R.stepCost(g, 0, { avoid: [0] }) === null && R.stepCost(g, 0, { finished: [0], avoid: [0] }) === null, 'an avoided cell can never be entered, finished or not');
  check(R.stepCost(g, 1, { avoid: [0] }) === 5 && R.stepCost(g, 0, {}) === 4 && R.stepCost(g, 0, { finished: [], avoid: [] }) === 4, 'empty or unrelated options change nothing');
  for (const [name, o] of [['null options', null], ['a list', []], ['text', 'x'], ['an unknown key', { bonus: [0] }], ['finished not a list', { finished: 3 }], ['avoid not a list', { avoid: 'a' }], ['finished outside the grid', { finished: [6] }], ['finished negative', { finished: [-1] }], ['avoid fractional', { avoid: [1.5] }], ['avoid text', { avoid: ['1'] }]]) {
    check(throws(() => R.stepCost(g, 0, o)), 'stepCost must throw for ' + name);
  }
  check(throws(() => R.stepCost(g, '1')) && throws(() => R.stepCost(g, 6)) && throws(() => R.stepCost(g, -1)) && throws(() => R.stepCost(g, 1.5)) && throws(() => R.stepCost({ w: 1 }, 0)), 'stepCost must throw for a cell outside the grid or a bad grid');
  const o = Object.freeze({ finished: Object.freeze([0]), avoid: Object.freeze([1]) });
  check(R.stepCost(g, 0, o) === 2, 'stepCost must work with frozen options');
  pass('stepCost: base cost, finished cost only for listed legal cells, never for illegal or avoided cells');
}

// ---------------------------------------------------------------- routeCost
{
  const g = grid(3, 3, (i) => ({ 1: G(0, 'sand'), 4: G(10, 'grass'), 5: PROT, 7: WET, 8: STEEP }[i] || grass()));
  const c = (cells, o) => R.routeCost(g, cells, o);
  check(J(c([0])) === J({ ok: true, cost: 0 }), 'a one-cell route must cost 0');
  check(J(c([0, 1, 2])) === J({ ok: true, cost: 9 }), 'the cost of 0,1,2 must be 5 + 4 = 9: the start cell is not counted');
  check(J(c([2, 1, 0])) === J({ ok: true, cost: 9 }), 'the cost of 2,1,0 must be 5 for cell 1 plus 4 for cell 0, which is 9');
  check(c([1, 0]).cost === 4 && c([0, 1]).cost === 5, 'the cost of a step is the cost of the cell entered, so 1,0 costs 4 and 0,1 costs 5');
  check(c([0, 3, 4]).cost === 4 + 6, 'a slope of 10 adds 2 to a grass cell: 4 + 6 = 10');
  check(c([0, 1, 2], { finished: [1] }).cost === 6 && c([0, 1, 2], { finished: [1, 2] }).cost === 4 && c([0, 1, 2], { finished: [0] }).cost === 9, 'finished cells cost 2 each when entered; the start cell never counts');
  check(c([0, 1, 2], { finished: [3, 4] }).cost === 9, 'finished cells off the route change nothing');
  check(c([0, 1, 2], { finished: [0, 1, 2] }).cost === 4, 'a fully finished route of three cells costs 2 + 2');
  check(c([0, 1], { finished: [5] }).ok === true, 'a finished list that names an illegal cell off the route is allowed');
  const r5 = c([1, 2, 5]);
  check(r5.ok === false && r5.reason === 'cell 5 is protected habitat', 'a route into a protected cell must be refused with "cell 5 is protected habitat", got ' + J(r5));
  check(c([3, 6, 7]).reason === 'cell 7 is wetland' && c([6, 7], { finished: [7] }).ok === false, 'a wet cell must refuse the route, even if it is listed as finished');
  check(c([5]).ok === false && c([5]).reason === 'cell 5 is protected habitat', 'a route that starts on an illegal cell is refused');
  check(c([0, 4]).reason === 'cell 0 and cell 4 are not neighbours' && c([0, 1, 0]).reason === 'cell 0 is used twice' && c([]).reason === 'the chain has no cells' && c([0, 9]).reason === 'cell 9 is outside the grid', 'a broken chain must be refused with the plain reason for that fault');
  check(c(null).ok === false && c('01').ok === false, 'a route that is not a list is refused');
  check(c([0, 1, 2], { avoid: [1] }).ok === false && c([0, 1, 2], { avoid: [1] }).reason === 'cell 1 is not available', 'a route through an avoided cell is refused as "cell 1 is not available"');
  check(c([0, 1], { avoid: [0] }).ok === false && c([0, 1], { avoid: [0] }).reason === 'cell 0 is not available', 'an avoided start cell refuses the route too');
  check(c([0, 1], { avoid: [2, 3] }).ok === true, 'avoided cells off the route change nothing');
  check(throws(() => c([0, 1], { finished: [9] })) && throws(() => c([0, 1], { nope: [] })) && throws(() => R.routeCost({ w: 1 }, [0])), 'routeCost must throw for bad options or a bad grid');
  const chain = [0, 1, 2], o = { finished: [1] };
  c(chain, o);
  check(J(chain) === J([0, 1, 2]) && J(o) === J({ finished: [1] }), 'routeCost must not change what it is given');
  pass('routeCost: entering cost summed, start not counted, finished only when listed, illegal never allowed');
}

// ---------------------------------------------------------------- planRoute: exact answers
{
  const g = grid(3, 3);
  const p = R.planRoute(g, 0, 8);
  check(p.ok === true && J(p.cells) === J([0, 1, 2, 5, 8]) && p.cost === 16, 'on open grass from 0 to 8 the route must be 0,1,2,5,8 at cost 16 (equal routes: the list that is smaller number by number), got ' + J(p));
  check(J(R.planRoute(g, 8, 0).cells) === J([8, 5, 2, 1, 0]), 'from 8 to 0 the equal routes tie-break on the list from the start: 8,5,2,1,0 is smaller than 8,7,6,3,0');
  check(J(R.planRoute(g, 4, 4)) === J({ ok: true, cells: [4], cost: 0 }), 'from a cell to itself the route is that one cell at cost 0');
  check(J(R.planRoute(g, 0, 1).cells) === J([0, 1]) && R.planRoute(g, 0, 1).cost === 4, 'one step costs the cost of the cell entered');

  // a wall with one gap: the route must go round, and must not cross the wall
  const w = grid(3, 3, (i) => (i === 1 || i === 4 ? PROT : grass()));   // column 1 blocked except the bottom cell 7
  const q = R.planRoute(w, 0, 2);
  check(q.ok && J(q.cells) === J([0, 3, 6, 7, 8, 5, 2]) && q.cost === 24, 'the route round a wall must go through the only gap: 0,3,6,7,8,5,2 at cost 24, got ' + J(q));
  check(R.routeCost(w, q.cells).cost === q.cost, 'the cost reported by planRoute must equal routeCost of the same cells');
  const w2 = grid(3, 3, (i) => (i === 1 || i === 4 || i === 7 ? WET : grass()));
  const q2 = R.planRoute(w2, 0, 2);
  check(q2.ok === false && q2.reason === 'no legal route from 0 to 2', 'a closed wall of wetland must give the reason "no legal route from 0 to 2", got ' + J(q2));
  check(R.planRoute(grid(3, 3, (i) => (i === 1 || i === 4 || i === 7 ? STEEP : grass())), 0, 2).ok === false, 'a wall of steep cells also closes the way');
  check(R.planRoute(w2, 0, 2, { finished: [1, 4, 7] }).ok === false, 'a wall of illegal cells stays closed even if every one of them is listed as finished');

  // cheaper but longer: five wide, the top row has three costly cells
  const row = grid(5, 2, (i) => ([1, 2, 3].indexOf(i) >= 0 ? G(15, 'sand') : G(0, 'bare')));
  const lo = R.planRoute(row, 0, 4);
  check(lo.ok && J(lo.cells) === J([0, 5, 6, 7, 8, 9, 4]) && lo.cost === 18, 'the cheaper longer way round must win: 0,5,6,7,8,9,4 at cost 18, got ' + J(lo));
  const fin = R.planRoute(row, 0, 4, { finished: [1, 2, 3] });
  check(fin.ok && J(fin.cells) === J([0, 1, 2, 3, 4]) && fin.cost === 9, 'with the three costly cells finished the direct way costs 2+2+2+3 = 9 and must win, got ' + J(fin));
  const part = R.planRoute(row, 0, 4, { finished: [1, 2] });
  check(part.ok && J(part.cells) === J([0, 1, 2, 3, 4]) && part.cost === 15, 'with two of the three costly cells finished the direct way costs 2+2+8+3 = 15, cheaper than 18, got ' + J(part));
  const part1 = R.planRoute(row, 0, 4, { finished: [1] });
  check(part1.ok && J(part1.cells) === J([0, 1, 6, 7, 8, 9, 4]) && part1.cost === 17, 'with cell 1 finished the best route steps onto it then drops to the lower row: 2+3+3+3+3+3 = 17, got ' + J(part1));
  const av = R.planRoute(row, 0, 4, { finished: [1, 2, 3], avoid: [2] });
  check(av.ok && J(av.cells) === J([0, 1, 6, 7, 8, 3, 4]) && av.cost === 16, 'an avoided cell must be routed around even when it is the finished shortcut');
  check(R.planRoute(row, 0, 4, { avoid: [1, 6] }).ok === false || R.planRoute(row, 0, 4, { avoid: [1, 6] }).cells.indexOf(6) < 0, 'an avoided cell must never be in a route');
  check(R.planRoute(row, 0, 4, { avoid: [1, 6] }).ok === false && R.planRoute(row, 0, 4, { avoid: [1, 6] }).reason === 'no legal route from 0 to 4', 'with cells 1 and 6 avoided in a two-row grid there is no way through, so "no legal route from 0 to 4"');

  const t2 = grid(2, 2, () => G(0, 'bare'));
  check(J(R.planRoute(t2, 0, 3).cells) === J([0, 1, 3]), 'two equal routes in a 2 x 2 grid: the smaller list 0,1,3 wins over 0,2,3');
  // equal cost, different length: direct 0,3,6 costs 6 + 2 = 8; round 0,1,4,7,6 costs 2+2+2+2 = 8. Fewer cells wins, even though 0,1,... is the smaller list.
  const tl = grid(3, 3, (i) => (i === 3 ? G(10, 'grass') : G(0, 'bare')));
  const tr = R.planRoute(tl, 0, 6, { finished: [1, 4, 7, 6] });
  check(tr.ok && tr.cost === 8 && J(tr.cells) === J([0, 3, 6]), 'at equal cost the route with fewer cells must win: 0,3,6 at cost 8 (not 0,1,4,7,6), got ' + J(tr));
  // equal cost and equal length: the smaller list wins
  const tm = grid(3, 3, () => G(0, 'bare'));
  check(J(R.planRoute(tm, 6, 2).cells) === J([6, 3, 0, 1, 2]), 'from 6 to 2 on level ground the smaller list 6,3,0,1,2 wins over 6,3,4,5,2 and 6,7,8,5,2');
  // two routes of equal cost, one of them with fewer cells: the one with fewer cells must win
  const mk4 = (list) => T.makeGrid({ w: 4, h: 4, cells: list.map(([slope, surface]) => ({ slope, wetness: 0, protectedHabitat: false, surface })) });
  const e1 = mk4([[15, 'sand'], [0, 'grass'], [15, 'sand'], [10, 'shingle'], [0, 'sand'], [0, 'shingle'], [0, 'sand'], [15, 'bare'], [0, 'grass'], [0, 'sand'], [15, 'grass'], [0, 'sand'], [0, 'bare'], [0, 'shingle'], [10, 'sand'], [15, 'shingle']]);
  const x1 = R.planRoute(e1, 12, 11, { finished: [2, 3, 4, 5, 7, 11] });
  check(x1.ok && x1.cost === 17 && J(x1.cells) === J([12, 13, 9, 10, 11]), 'two routes cost 17; the one with 5 cells, 12,13,9,10,11, must win over the one with 7 cells, got ' + J(x1));
  const e2 = mk4([[10, 'shingle'], [0, 'grass'], [0, 'bare'], [0, 'shingle'], [0, 'grass'], [15, 'grass'], [10, 'grass'], [0, 'grass'], [10, 'shingle'], [10, 'shingle'], [15, 'sand'], [10, 'bare'], [10, 'grass'], [0, 'bare'], [0, 'bare'], [0, 'shingle']]);
  const x2 = R.planRoute(e2, 3, 8, { finished: [3, 6, 9, 11, 13, 14, 15] });
  check(x2.ok && x2.cost === 19 && J(x2.cells) === J([3, 2, 6, 5, 9, 8]), 'two routes cost 19; the one with 6 cells, 3,2,6,5,9,8, must win over the one with 8 cells, got ' + J(x2));
  check(throws(() => R.planRoute(R2g(), 1, '2')) && throws(() => R.planRoute(R2g(), 1.5, 2)), 'planRoute must throw for an end that is text or a start that is fractional');
  check(J(R.planRoute(grid(2, 1), 0, 1).cells) === J([0, 1]) && J(R.planRoute(grid(1, 1), 0, 0).cells) === J([0]), 'tiny grids work');
  pass('planRoute: the cheapest legal route, round walls, finished cells make a shortcut worth taking, ties by fewer cells then by smaller list');
}

// ---------------------------------------------------------------- planRoute: refusals
{
  const g = grid(3, 3, (i) => ({ 0: PROT, 8: WET, 3: STEEP }[i] || grass()));
  let r = R.planRoute(g, 0, 2);
  check(r.ok === false && r.reason === 'start cell 0 is protected habitat', 'a protected start must read "start cell 0 is protected habitat", got ' + J(r));
  r = R.planRoute(g, 2, 8);
  check(r.ok === false && r.reason === 'end cell 8 is wetland', 'a wet end must read "end cell 8 is wetland", got ' + J(r));
  r = R.planRoute(g, 3, 2);
  check(r.ok === false && r.reason === 'start cell 3 is too steep', 'a steep start must read "start cell 3 is too steep"');
  check(R.planRoute(g, 0, 8).reason === 'start cell 0 is protected habitat', 'when both ends are bad the start is reported');
  check(R.planRoute(g, 0, 0).reason === 'start cell 0 is protected habitat', 'an illegal single cell is refused');
  check(R.planRoute(g, 1, 2, { avoid: [1] }).reason === 'start cell 1 is not available' && R.planRoute(g, 1, 2, { avoid: [2] }).reason === 'end cell 2 is not available', 'an avoided start or end is "not available"');
  check(R.planRoute(g, 1, 1, { avoid: [1] }).ok === false, 'an avoided single cell is refused');
  check(R.planRoute(g, 1, 2, { finished: [0, 1] }).ok === true, 'finished lists with an illegal cell do not stop other routes');
  const keep = R.planRoute(g, 1, 2);
  check(J(keep) === J(R.planRoute(g, 1, 2, { finished: [0, 3, 8] })), 'listing illegal cells as finished must change nothing at all');
  check(throws(() => R.planRoute(g, 9, 2)) && throws(() => R.planRoute(g, 1, 9)) && throws(() => R.planRoute(g, -1, 2)) && throws(() => R.planRoute(g, 1, 2.5)) && throws(() => R.planRoute(g, '1', 2)), 'start or end outside the grid or not a whole number must throw');
  check(throws(() => R.planRoute({ w: 2 }, 0, 1)) && throws(() => R.planRoute(g, 1, 2, { avoid: [99] })) && throws(() => R.planRoute(g, 1, 2, 5)), 'a bad grid or bad options must throw');
  pass('planRoute: plain reasons for an illegal or avoided end, "no legal route" when walled in, throws for bad arguments');
}

// ---------------------------------------------------------------- planRoute against brute force
function lcg(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
function bruteBest(g, from, o) {
  // every simple path from `from`; best per destination by cost, then length, then smaller list
  const best = new Map();
  const w = g.w, n = g.w * g.h;
  const fin = new Set(o.finished), av = new Set(o.avoid);
  const ok = (i) => !av.has(i) && T.isLegal(g.cells[i]);
  const step = (i) => (fin.has(i) ? 2 : T.baseCost(g.cells[i]));
  const better = (a, b) => { if (!b) return true; if (a.cost !== b.cost) return a.cost < b.cost; if (a.cells.length !== b.cells.length) return a.cells.length < b.cells.length; for (let k = 0; k < a.cells.length; k++) if (a.cells[k] !== b.cells[k]) return a.cells[k] < b.cells[k]; return false; };
  if (!ok(from)) return best;
  const used = new Array(n).fill(false), path = [from];
  used[from] = true;
  const nbs = (i) => { const x = i % w, r = []; if (i - w >= 0) r.push(i - w); if (x > 0) r.push(i - 1); if (x < w - 1) r.push(i + 1); if (i + w < n) r.push(i + w); return r; };
  (function dfs(cur, cost) {
    const cand = { cells: path.slice(), cost };
    if (better(cand, best.get(cur))) best.set(cur, cand);
    for (const nb of nbs(cur)) { if (used[nb] || !ok(nb)) continue; used[nb] = true; path.push(nb); dfs(nb, cost + step(nb)); path.pop(); used[nb] = false; }
  })(from, 0);
  return best;
}
{
  const rnd = lcg(20261202);
  const SFS = ['grass', 'sand', 'bare', 'shingle'];
  let pairs = 0, routed = 0, refused = 0, shortcuts = 0;
  for (let t = 0; t < 48; t++) {
    const w = [4, 4, 5, 3][t % 4], h = [4, 3, 3, 5][t % 4];
    const g = grid(w, h, () => {
      const r = rnd();
      if (r < 0.1) return PROT;
      if (r < 0.18) return WET;
      if (r < 0.24) return STEEP;
      return { slope: Math.floor(rnd() * 16), wetness: Math.floor(rnd() * 2), protectedHabitat: false, surface: SFS[Math.floor(rnd() * 4)] };
    });
    const n = w * h;
    const finished = [], avoid = [];
    for (let i = 0; i < n; i++) { if (rnd() < (t % 3 === 0 ? 0.55 : 0.3)) finished.push(i); if (rnd() < 0.08) avoid.push(i); }
    const o = { finished, avoid };
    for (let from = 0; from < n; from++) {
      const best = bruteBest(g, from, o);
      for (let to = 0; to < n; to++) {
        const r = R.planRoute(g, from, to, o);
        pairs++;
        const b = best.get(to);
        if (!b) { check(r.ok === false && typeof r.reason === 'string' && r.reason.length > 0, 'grid ' + t + ': there is no legal route ' + from + ' to ' + to + ' but planRoute did not refuse with a reason: ' + J(r)); refused++; continue; }
        check(r.ok === true, 'grid ' + t + ': a legal route ' + from + ' to ' + to + ' exists but planRoute refused: ' + J(r));
        check(r.cost === b.cost, 'grid ' + t + ': route ' + from + ' to ' + to + ' must cost ' + b.cost + ', got ' + r.cost);
        check(J(r.cells) === J(b.cells), 'grid ' + t + ': route ' + from + ' to ' + to + ' must be ' + J(b.cells) + ' (cheapest, then fewer cells, then the smaller list), got ' + J(r.cells));
        const rc = R.routeCost(g, r.cells, o);
        check(rc.ok && rc.cost === r.cost, 'grid ' + t + ': routeCost of a planned route must equal the planned cost');
        routed++;
        // finished cells can only help
        const base = R.planRoute(g, from, to, { avoid });
        if (base.ok) { check(r.cost <= base.cost, 'grid ' + t + ': finished cells must never make the best route dearer'); if (r.cost < base.cost) shortcuts++; }
      }
    }
  }
  check(routed > 1000 && refused > 100 && shortcuts > 50, 'the random grids must exercise routes, refusals and shortcuts (' + routed + ', ' + refused + ', ' + shortcuts + ')');
  pass('planRoute equals an exhaustive search on 48 random grids: ' + pairs + ' start and end pairs, cost, length and tie order');
}

// ---------------------------------------------------------------- rules between runs
{
  const rnd = lcg(77);
  const g = grid(8, 8, () => { const r = rnd(); if (r < 0.12) return PROT; if (r < 0.2) return WET; if (r < 0.26) return STEEP; return G(Math.floor(rnd() * 16), ['grass', 'sand', 'bare', 'shingle'][Math.floor(rnd() * 4)]); });
  const illegal = []; for (let i = 0; i < 64; i++) if (!T.isLegal(g.cells[i])) illegal.push(i);
  const legal = []; for (let i = 0; i < 64; i++) if (T.isLegal(g.cells[i])) legal.push(i);
  let compared = 0;
  for (let k = 0; k < 40; k++) {
    const from = legal[Math.floor(rnd() * legal.length)], to = legal[Math.floor(rnd() * legal.length)];
    const fin = legal.filter(() => rnd() < 0.25);
    const a = R.planRoute(g, from, to, { finished: fin });
    const b = R.planRoute(g, from, to, { finished: fin.concat(illegal) });
    const c = R.planRoute(g, from, to, { finished: fin.slice().reverse() });
    const d = R.planRoute(g, from, to, { finished: fin });
    check(J(a) === J(b), 'listing illegal cells as finished must change nothing (' + from + ' to ' + to + ')');
    check(J(a) === J(c) && J(a) === J(d), 'the order of the finished list and repeating the question must change nothing');
    const none = R.planRoute(g, from, to);
    if (a.ok) { check(none.ok && a.cost <= none.cost, 'finished cells must never make the route dearer'); compared++; }
    else check(!none.ok, 'finished cells cannot open a way that is closed');
    if (a.ok) for (const cell of a.cells) check(T.isLegal(g.cells[cell]), 'a route must never enter an illegal cell');
    // a route with nothing finished costs exactly the sum of base costs of the cells entered
    if (none.ok) { let s = 0; for (let j = 1; j < none.cells.length; j++) s += T.baseCost(g.cells[none.cells[j]]); check(s === none.cost, 'with nothing finished the cost must be the sum of base costs of the cells entered'); }
  }
  check(compared > 15, 'enough routes were compared');
  // results are copies
  const r1 = R.planRoute(g, legal[0], legal[legal.length - 1]);
  if (r1.ok) { const keep = J(r1); r1.cells.push(99); r1.cost = -1; check(J(R.planRoute(g, legal[0], legal[legal.length - 1])) === keep, 'changing a returned route must not change the next answer'); }
  // the grid is not changed
  const before = J(g);
  R.planRoute(g, legal[0], legal[3]); R.routeCost(g, [legal[0]]);
  check(J(g) === before, 'planning must not change the grid');
  const fz = Object.freeze({ w: g.w, h: g.h, cells: Object.freeze(g.cells.map((c) => Object.freeze(Object.assign({}, c)))) });
  check(J(R.planRoute(fz, legal[0], legal[5])) === J(R.planRoute(g, legal[0], legal[5])), 'planning must work on a frozen grid');
  pass('planRoute: illegal cells listed as finished change nothing, finished cells never make a route dearer, answers repeat exactly');
}

// ---------------------------------------------------------------- a full-size grid
{
  const g = grid(16, 16);
  const r = R.planRoute(g, 0, 255);
  const exp = []; for (let x = 0; x <= 15; x++) exp.push(x); for (let y = 1; y <= 15; y++) exp.push(y * 16 + 15);
  check(r.ok && J(r.cells) === J(exp) && r.cost === 120, 'across an open 16 x 16 grid the route must run along the top row and down the right side, 31 cells at cost 120');
  const fin = []; for (let y = 0; y <= 15; y++) fin.push(y * 16);
  for (let x = 1; x <= 15; x++) fin.push(15 * 16 + x);
  const r2 = R.planRoute(g, 0, 255, { finished: fin });
  check(r2.ok && r2.cost === 30 * 2 && r2.cells[1] === 16 && r2.cells[15] === 240 && r2.cells.length === 31, 'a finished left column and bottom row make the route down the left and along the bottom, 30 cells at 2 each');
  // a snake maze: walls of protected cells leave one gap per row
  const maze = grid(16, 16, (i) => { const y = Math.floor(i / 16), x = i % 16; if (y % 2 === 1) { const gap = (y % 4 === 1) ? 15 : 0; return x === gap ? grass() : PROT; } return grass(); });
  const mr = R.planRoute(maze, 0, 15 * 16);
  check(mr.ok && mr.cells.length > 100 && R.routeCost(maze, mr.cells).cost === mr.cost, 'a snake maze across a 16 x 16 grid must be solved by one long legal route');
  for (const c of mr.cells) check(T.isLegal(maze.cells[c]), 'the maze route must stay on legal cells');
  pass('planRoute: full-size 16 x 16 grids, open and as a maze');
}

console.log('PASS: ' + groups + ' test groups passed');
