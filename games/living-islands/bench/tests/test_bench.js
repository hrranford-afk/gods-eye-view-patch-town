/* THE WORKBENCH TOP model, tested.   Run:  node bench/tests/test_bench.js
   It drives bench/bench_model.js the way the game's builder will: steps in order, and it tries
   the wrong ones too.  Every check prints PASS or FAIL with plain words; the last line is the count. */
'use strict';
const path = require('path');
const M = require(path.join(__dirname, '..', 'bench_model.js'));
const BP = JSON.parse(require('fs').readFileSync(path.join(__dirname, '..', '..', 'atlas', 'blueprints', 'A_Workbench_Three_Boards.json'), 'utf8'));

let n = 0, bad = 0;
function check(name, cond, extra) {
  n++;
  if (cond) { console.log('PASS ' + name); return true; }
  bad++;
  console.log('FAIL ' + name + (extra ? '  ' + extra : ''));
  return false;
}
const ids = BP.pieces.map(p => p.id);
const byId = {};
for (const p of BP.pieces) byId[p.id] = p;
const near = (a, b) => Math.abs(a - b) < 1e-9;

/* ---- 1. a new bench ---- */
let s = M.create();
check('create() is not done', M.done(s) === false);
check('create() has nothing installed', M.installed(s).length === 0);
check('create() has no offcuts', M.offcuts(s).length === 0);
check('create() has all 15 pieces in stock', s.stock.length === 15);
check('create() passes audit', M.audit(s).ok === true);
check('the model reads the blueprint file', M.blueprint().name === BP.name);

/* ---- 2. wrong order is refused, and a refusal changes nothing ---- */
const before = JSON.stringify(s);
let r = M.step(s, 2);
check('step 2 before step 1 is refused', r && r.ok === false && !!r.why);
r = M.step(s, 3);
check('step 3 before step 1 is refused', r && r.ok === false && !!r.why);
r = M.step(s, 12);
check('step 12 before step 1 is refused', r && r.ok === false && !!r.why);
r = M.step(s, 0);
check('step 0 is refused', r && r.ok === false && !!r.why);
r = M.step(s, 13);
check('step 13 is refused', r && r.ok === false && !!r.why);
r = M.step(s, '1');
check('a string step number is refused', r && r.ok === false && !!r.why);
check('a refused step changed nothing', JSON.stringify(s) === before);

/* ---- 3. step 1: the frame is checked, nothing is installed ---- */
r = M.step(s, 1);
check('step 1 is accepted', r && r.ok === true);
check('step 1 installs nothing', M.installed(s).length === 0);
check('step 1 cuts nothing', M.offcuts(s).length === 0);
check('step 1 leaves the audit true', M.audit(s).ok === true);
const afterOne = JSON.stringify(s);
r = M.step(s, 1);
check('step 1 cannot be done twice', r && r.ok === false && !!r.why);
check('a refused repeat changed nothing', JSON.stringify(s) === afterOne);

/* ---- 4. step 2: all the cutting ---- */
r = M.step(s, 2);
check('step 2 is accepted', r && r.ok === true);
check('step 2 leaves four offcuts', M.offcuts(s).length === 4);
const lens = M.offcuts(s).map(o => +(+o.length).toFixed(3)).sort().join();
check('the offcuts are 0.094 and three 0.597', lens === '0.094,0.597,0.597,0.597', 'got ' + lens);
const stocks = M.offcuts(s).map(o => o.stock).sort().join();
check('the offcuts name their stock', stocks === 'new_strip,scaffold1,scaffold2,scaffold3', 'got ' + stocks);
check('step 2 cut the five timber pieces', s.cut.length === 5);
check('step 2 leaves the screws in stock', s.stock.length === 10);
check('step 2 leaves the audit true', M.audit(s).ok === true);
r = M.step(s, 2);
check('step 2 cannot be done twice', r && r.ok === false && !!r.why);

/* ---- 5. steps 3 to 12, in order ---- */
const seq = { 3: ['batL'], 4: ['F1', 'F2'], 5: ['batR'], 6: ['F3', 'F4'], 7: ['board1'], 8: ['F5', 'F6'], 9: ['board2'], 10: ['F7', 'F8'], 11: ['board3'], 12: ['F9', 'F10'] };
let exp = [];
for (let k = 3; k <= 12; k++) {
  r = M.step(s, k);
  check('step ' + k + ' is accepted', r && r.ok === true, r && r.why);
  exp = exp.concat(seq[k]);
  const got = M.installed(s).slice().sort();
  check('after step ' + k + ' installed() is right', got.join() === exp.slice().sort().join(), 'got [' + got.join(',') + ']');
  check('after step ' + k + ' the audit holds', M.audit(s).ok === true, M.audit(s).why);
  check('after step ' + k + ' done() is only true at 12', M.done(s) === (k === 12));
  r = M.step(s, k);
  check('step ' + k + ' cannot be done twice', r && r.ok === false && !!r.why);
}
check('the build is done after step 12', M.done(s) === true);
check('installed() is exactly the 15 piece ids', M.installed(s).slice().sort().join() === ids.slice().sort().join());
check('nothing is left in stock or cut', s.stock.length === 0 && s.cut.length === 0);
check('the audit still holds at the end', M.audit(s).ok === true);
check('a refused step after the build changed nothing', M.installed(s).length === 15);

/* ---- 6. the geometry the blueprint asks for ---- */
const boards = ['board1', 'board2', 'board3'].map(id => byId[id].centre_m[1]);
check('the board y centres are 0, 0.225, 0.45', near(boards[0], 0) && near(boards[1], 0.225) && near(boards[2], 0.45), 'got ' + boards.join(','));
const t = byId.board1.LWT_m[2];
const top = byId.board1.centre_m[2] + t / 2;
check('the finished top is at 0.960', near(top, 0.96), 'got ' + top);
const front = byId.board1.centre_m[1] - byId.board1.LWT_m[1] / 2;
const rear = byId.board3.centre_m[1] + byId.board3.LWT_m[1] / 2;
check('the top is 0.675 deep', near(rear - front, 0.675), 'got ' + (rear - front));
check('the battens sit under the boards', near(byId.batL.centre_m[2] + byId.batL.LWT_m[2] / 2, byId.board1.centre_m[2] - t / 2));

/* ---- 7. audit bites: a lost, doubled or unknown piece is caught ---- */
function tamper(fn) { const c = M.create(); M.step(c, 1); M.step(c, 2); M.step(c, 3); fn(c); return M.audit(c); }
check('audit catches a lost piece', tamper(c => c.cut.splice(0, 1)).ok === false);
check('audit catches a doubled piece', tamper(c => c.installed.push(c.installed[0])).ok === false);
check('audit catches an unknown piece', tamper(c => c.installed.push('F99')).ok === false);
check('audit catches a bad offcut', tamper(c => c.offcuts.push({ stock: 'x', length: 0 })).ok === false);
check('audit refuses a state that is not a bench', M.audit(null).ok === false);
check('installed() hands back a copy', (() => { const c = M.create(); M.step(c, 1); M.step(c, 2); M.step(c, 3); const a = M.installed(c); a.push('F1'); return c.installed.length === 1; })());
check('offcuts() hands back a copy', (() => { const c = M.create(); M.step(c, 1); M.step(c, 2); const a = M.offcuts(c); a.length = 0; return c.offcuts.length === 4; })());

console.log(bad ? 'FAILURES: ' + bad + ' of ' + n + ' checks' : 'ALL PASS (' + n + ' checks)');
process.exitCode = bad ? 1 : 0;