// Locked test for PART 1 (mounts.js): mount and tool compatibility. Do not edit to make a broken version pass.
// Pure: no files, no network, no timers, no built-in random (a seeded generator lives inside this file).
const M = require('../mounts.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
const J = (o) => JSON.stringify(o);
function throws(fn) { try { fn(); } catch (e) { return e instanceof Error && e.name === 'Error' && typeof e.message === 'string' && e.message.length > 6; } return false; }
let groups = 0;
function pass(msg) { groups++; console.log('PASS: ' + msg); }

check(M && ['fits', 'wristPayload', 'massOf', 'mountOf', 'mountsOf', 'grossBudget'].every((k) => typeof M[k] === 'function'), 'fits, wristPayload, massOf, mountOf, mountsOf and grossBudget must be exported');
check(J(M.MOUNT_CLASSES) === J(['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1', 'B1', 'B2']), 'MOUNT_CLASSES must be W1, W2, F1, F2, D1, D2, H1, B1, B2 in that order');
check(J(M.TOOL_MOUNTS) === J(['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1']), 'TOOL_MOUNTS must be W1, W2, F1, F2, D1, D2, H1 in that order (the two drive bays are not tool mounts)');
check(J(M.FRAME_IDS) === J(['S', 'M']), 'FRAME_IDS must be S then M');
check(M.REDUCER === 'reducer' && M.REDUCER_MASS === 1, 'REDUCER must be the class "reducer" with mass 1');

// the vocabulary: [class, mount class, mass]
const TABLE = [
  ['jaw', 'W1', 1], ['grapple', 'W1', 1], ['suction', 'W1', 1], ['magnet', 'W1', 1], ['hook', 'W1', 1], ['planter', 'W1', 1], ['watering', 'W1', 1], ['inspect', 'W1', 1],
  ['blade', 'F1', 2], ['scoop', 'F1', 2], ['tamper', 'F1', 2],
  ['heavy_blade', 'F2', 3], ['heavy_scoop', 'F2', 3], ['heavy_tamper', 'F2', 3],
  ['fork', 'D2', 2], ['gantry', 'D2', 3], ['winch', 'D2', 2],
  ['basket', 'D1', 1], ['tank', 'D1', 1], ['cradle', 'D1', 1], ['saddle', 'D1', 1],
  ['trailer', 'H1', 0]
];
const FR = { S: { mounts: ['W1', 'F1', 'D1', 'H1'], budget: 4, wrist: 3 }, M: { mounts: ['W2', 'F2', 'D2', 'H1'], budget: 9, wrist: 7 } };
const ALL = TABLE.map((t) => t[0]).concat(['reducer']);
const CL = {}; TABLE.forEach(([c, m, k]) => { CL[c] = { mount: m, mass: k }; }); CL.reducer = { mount: 'W2', mass: 1 };

// ---------------------------------------------------------------- the vocabulary
{
  check(J(M.TOOL_CLASSES) === J(TABLE.map((t) => t[0])), 'TOOL_CLASSES must list the 22 tools in the table order and not the reducer');
  for (const [c, m, k] of TABLE) {
    check(M.mountOf(c) === m, 'the mount class of ' + c + ' must be ' + m + ', got ' + M.mountOf(c));
    check(M.massOf(c) === k, 'the mass of ' + c + ' must be ' + k + ', got ' + M.massOf(c));
  }
  check(M.mountOf('reducer') === 'W2' && M.massOf('reducer') === 1, 'the reducer must be a part of class W2 with mass 1');
  for (const bad of ['mud', '', 'JAW', 'constructor', 'toString', '__proto__', null, undefined, 5, {}, []]) {
    check(throws(() => M.massOf(bad)) && throws(() => M.mountOf(bad)), 'massOf and mountOf must throw a plain Error for ' + J(bad));
  }
  check(J(M.mountsOf('S')) === J(['W1', 'F1', 'D1', 'H1']) && J(M.mountsOf('M')) === J(['W2', 'F2', 'D2', 'H1']), 'frame S must have W1, F1, D1, H1 and frame M must have W2, F2, D2, H1');
  check(M.grossBudget('S') === 4 && M.grossBudget('M') === 9, 'the gross load budget must be 4 for S and 9 for M');
  for (const bad of ['X', 's', '', 'constructor', null, 3, undefined]) check(throws(() => M.mountsOf(bad)) && throws(() => M.grossBudget(bad)), 'mountsOf and grossBudget must throw for ' + J(bad));
  const a = M.mountsOf('S'); a.push('XX'); a[0] = 'Q';
  check(J(M.mountsOf('S')) === J(['W1', 'F1', 'D1', 'H1']), 'a list returned by mountsOf must be a copy');
  pass('the vocabulary: 22 tools with their mount class and mass, the reducer, frames S and M');
}

// ---------------------------------------------------------------- an independent oracle for fits
function oracle(frame, mount, tool, installed) {
  if (!FR[frame]) return { ok: false, reason: 'unknown frame class ' + frame };
  if (['W1', 'W2', 'F1', 'F2', 'D1', 'D2', 'H1', 'B1', 'B2'].indexOf(mount) < 0) return { ok: false, reason: 'unknown mount class ' + mount };
  if (!CL[tool]) return { ok: false, reason: 'unknown tool class ' + tool };
  if (mount === 'B1' || mount === 'B2') return { ok: false, reason: 'mount ' + mount + ' is a drive bay, not a tool mount' };
  if (FR[frame].mounts.indexOf(mount) < 0) return { ok: false, reason: 'wrong frame class: frame ' + frame + ' has no ' + mount + ' mount' };
  if (tool === 'reducer' && installed.indexOf('reducer') >= 0) return { ok: false, reason: 'a reducer is already installed' };
  if (CL[tool].mount !== mount) {
    if (mount === 'W2' && CL[tool].mount === 'W1') { if (installed.indexOf('reducer') < 0) return { ok: false, reason: 'W1 tool ' + tool + ' into W2 needs the reducer installed' }; }
    else return { ok: false, reason: 'mount class mismatch: ' + tool + ' fits ' + CL[tool].mount + ', not ' + mount };
  }
  const total = installed.reduce((t, c) => t + CL[c].mass, CL[tool].mass);
  if (total > FR[frame].budget) return { ok: false, reason: 'tool too heavy for the frame: ' + total + ' of ' + FR[frame].budget + ' load units' };
  return { ok: true, reason: '' };
}

// ---------------------------------------------------------------- fits against the oracle, exhaustively
{
  let n = 0, oks = 0;
  const lists = [[], ['reducer'], ['jaw'], ['gantry'], ['reducer', 'heavy_blade', 'gantry'], ['blade', 'basket'], ['blade', 'scoop'], ['reducer', 'reducer']];
  for (const f of ['S', 'M']) for (const m of M.MOUNT_CLASSES) for (const c of ALL) for (const inst of lists) {
    const got = M.fits(f, m, c, inst), exp = oracle(f, m, c, inst);
    check(J(Object.keys(got).sort()) === J(['ok', 'reason']), 'fits must return exactly ok and reason');
    check(got.ok === exp.ok && got.reason === exp.reason, 'fits(' + f + ', ' + m + ', ' + c + ', ' + J(inst) + ') must be ' + J(exp) + ', got ' + J(got));
    n++; if (got.ok) oks++;
  }
  check(n === 2 * 9 * 23 * 8, 'the table must cover every combination');
  check(oks > 40 && oks < 400, 'the table must hold both good and bad fits');
  pass('fits equals the oracle for every frame, mount, class and ' + lists.length + ' installed lists (' + n + ' cases)');
}

// ---------------------------------------------------------------- named cases with their plain reasons
{
  const f = (fr, m, t, i) => M.fits(fr, m, t, i || []);
  check(J(f('S', 'W1', 'jaw')) === J({ ok: true, reason: '' }), 'a jaw fits W1 on frame S');
  check(J(f('M', 'W2', 'jaw', ['reducer'])) === J({ ok: true, reason: '' }), 'a W1 jaw fits W2 on frame M when the reducer is installed');
  check(f('M', 'W2', 'jaw', []).reason === 'W1 tool jaw into W2 needs the reducer installed', 'a W1 tool into W2 without the reducer must say so, got ' + f('M', 'W2', 'jaw', []).reason);
  check(f('M', 'W2', 'jaw', ['basket']).ok === false, 'another installed part is not a reducer');
  check(f('S', 'W1', 'blade').reason === 'mount class mismatch: blade fits F1, not W1', 'a blade on W1 is a mount class mismatch, got ' + f('S', 'W1', 'blade').reason);
  check(f('S', 'F1', 'heavy_blade').reason === 'mount class mismatch: heavy_blade fits F2, not F1', 'a heavy blade on F1 is a mount class mismatch');
  check(f('M', 'F2', 'blade').reason === 'mount class mismatch: blade fits F1, not F2', 'a small blade on F2 is a mount class mismatch');
  check(f('S', 'W2', 'jaw', ['reducer']).reason === 'wrong frame class: frame S has no W2 mount', 'frame S has no W2 mount even with a reducer, got ' + f('S', 'W2', 'jaw', ['reducer']).reason);
  check(f('M', 'W1', 'jaw').reason === 'wrong frame class: frame M has no W1 mount', 'frame M has no W1 mount');
  check(f('S', 'F2', 'heavy_blade').reason === 'wrong frame class: frame S has no F2 mount', 'the wrong frame is reported before the mount class mismatch');
  check(f('S', 'B1', 'jaw').reason === 'mount B1 is a drive bay, not a tool mount' && f('M', 'B2', 'trailer').reason === 'mount B2 is a drive bay, not a tool mount', 'a drive bay is not a tool mount');
  check(f('Q', 'Z9', 'nothing').reason === 'unknown frame class Q', 'the frame is looked at first');
  check(f('S', 'Z9', 'nothing').reason === 'unknown mount class Z9', 'the mount is looked at second');
  check(f('S', 'W1', 'nothing').reason === 'unknown tool class nothing', 'the tool is looked at third');
  check(f('M', 'W2', 'reducer').ok === true && f('S', 'W2', 'reducer').ok === false, 'a reducer fits W2 of frame M only');
  check(f('M', 'W2', 'reducer', ['reducer']).reason === 'a reducer is already installed', 'a second reducer is refused');
  check(f('M', 'F2', 'reducer', ['reducer']).reason === 'a reducer is already installed', 'the second reducer is reported before the mount class mismatch');
  check(f('M', 'F2', 'reducer').reason === 'mount class mismatch: reducer fits W2, not F2', 'a reducer on F2 is a mount class mismatch');
  check(f('S', 'H1', 'trailer').ok && f('M', 'H1', 'trailer').ok, 'a trailer fits the hitch of both frames');
  check(f('M', 'D2', 'winch').ok && f('M', 'D2', 'gantry').ok && f('M', 'D2', 'fork').ok && f('M', 'D1', 'basket').reason === 'wrong frame class: frame M has no D1 mount', 'D2 tools fit the mule, D1 is not on the mule');
  // heaviness: the load already installed plus the new tool may reach the budget but not pass it
  check(f('S', 'W1', 'jaw', ['blade', 'basket']).ok === true, 'a load of exactly 4 on frame S is allowed');
  check(f('S', 'W1', 'jaw', ['blade', 'scoop']).reason === 'tool too heavy for the frame: 5 of 4 load units', 'a load of 5 on frame S must be too heavy and say 5 of 4, got ' + f('S', 'W1', 'jaw', ['blade', 'scoop']).reason);
  check(f('S', 'H1', 'trailer', ['blade', 'scoop']).ok === true && f('S', 'H1', 'trailer', ['blade', 'scoop', 'basket']).ok === false, 'a trailer has no mass but a load already over the budget is still refused');
  check(f('M', 'D2', 'gantry', ['reducer', 'jaw', 'heavy_blade']).ok === true && f('M', 'D2', 'gantry', ['reducer', 'jaw', 'heavy_blade', 'trailer']).ok === true, 'a load of exactly 9 on frame M is allowed');
  check(f('M', 'D2', 'gantry', ['reducer', 'jaw', 'heavy_blade', 'heavy_scoop']).reason === 'tool too heavy for the frame: 11 of 9 load units', 'a load of 11 on frame M must be too heavy, got ' + f('M', 'D2', 'gantry', ['reducer', 'jaw', 'heavy_blade', 'heavy_scoop']).reason);
  check(f('M', 'W2', 'jaw', ['reducer', 'heavy_blade', 'gantry', 'fork']).reason === 'tool too heavy for the frame: 10 of 9 load units', 'the reducer counts as a part of mass 1 in the load');
  check(f('M', 'W2', 'jaw', ['reducer', 'heavy_blade', 'gantry']).ok === true, 'the same load without the fork is allowed (8 of 9)');
  check(f('S', 'F1', 'blade', ['jaw', 'basket', 'trailer']).ok === true && f('S', 'F1', 'blade', ['jaw', 'basket', 'tank']).ok === false, 'a mismatch is reported before heaviness, a heavy load after the mount is right');
  check(f('S', 'F2', 'heavy_blade', ['blade', 'scoop']).reason === 'wrong frame class: frame S has no F2 mount', 'the wrong frame is reported before heaviness');
  check(f('S', 'F1', 'heavy_blade', ['blade', 'scoop']).reason === 'mount class mismatch: heavy_blade fits F2, not F1', 'a mismatch is reported before heaviness');
  pass('plain reasons in a fixed order: frame, mount, tool, drive bay, wrong frame, second reducer, mismatch or reducer, weight');
}

// ---------------------------------------------------------------- seeded random installed lists against the oracle
{
  let s = 20260702;
  const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
  let heavy = 0, good = 0;
  for (let k = 0; k < 4000; k++) {
    const fr = ['S', 'M'][rnd(2)], mt = M.MOUNT_CLASSES[rnd(9)], c = ALL[rnd(23)];
    const inst = []; const len = rnd(6); for (let i = 0; i < len; i++) inst.push(ALL[rnd(23)]);
    const frozen = Object.freeze(inst.slice());
    const got = M.fits(fr, mt, c, frozen), exp = oracle(fr, mt, c, inst);
    check(got.ok === exp.ok && got.reason === exp.reason, 'random fits(' + fr + ', ' + mt + ', ' + c + ', ' + J(inst) + ') must be ' + J(exp) + ', got ' + J(got));
    if (/too heavy/.test(exp.reason)) heavy++; if (exp.ok) good++;
  }
  check(heavy > 50 && good > 50, 'the random run must reach both heavy refusals and good fits');
  pass('4000 seeded random fits equal the oracle, frozen inputs accepted');
}

// ---------------------------------------------------------------- bad arguments throw, nothing is changed
{
  for (const bad of [[null, 'W1', 'jaw', []], ['S', null, 'jaw', []], ['S', 'W1', null, []], [5, 'W1', 'jaw', []], ['S', 5, 'jaw', []], ['S', 'W1', 5, []], ['S', 'W1', 'jaw', null], ['S', 'W1', 'jaw'], ['S', 'W1', 'jaw', 'reducer'], ['S', 'W1', 'jaw', {}], ['S', 'W1', 'jaw', ['nothing']], ['S', 'W1', 'jaw', [5]], ['S', 'W1', 'jaw', [null]], ['S', 'W1', 'jaw', ['constructor']]]) {
    check(throws(() => M.fits(...bad)), 'fits must throw a plain Error for ' + J(bad));
  }
  check(throws(() => M.fits()), 'fits must throw for no arguments');
  const inst = ['reducer', 'basket']; const before = J(inst);
  M.fits('M', 'W2', 'jaw', inst);
  check(J(inst) === before, 'fits must not change the installed list');
  const r1 = M.fits('S', 'W1', 'blade', []); r1.reason = 'changed'; r1.ok = true;
  check(M.fits('S', 'W1', 'blade', []).ok === false && M.fits('S', 'W1', 'blade', []).reason.indexOf('mismatch') > 0, 'every answer must be a fresh object');
  pass('bad argument types throw a plain Error; the installed list is never changed');
}

// ---------------------------------------------------------------- wrist payload
{
  for (const t of TABLE.filter((x) => x[1] === 'W1')) {
    check(M.wristPayload('S', 'W1', t[0]) === 3, 'a W1 tool on the small wrist lifts 3, got ' + M.wristPayload('S', 'W1', t[0]));
    check(M.wristPayload('M', 'W2', t[0]) === 3, 'a W1 tool on the large wrist through the reducer must never lift more than 3, got ' + M.wristPayload('M', 'W2', t[0]));
  }
  check(M.wristPayload('M', 'W2', 'reducer') === 7, 'any other class on the large wrist keeps the frame payload 7');
  for (const f of ['S', 'M']) for (const m of ['F1', 'F2', 'D1', 'D2', 'H1', 'B1', 'B2']) for (const c of ['jaw', 'blade', 'trailer', 'reducer']) check(M.wristPayload(f, m, c) === null, 'a mount that is not a wrist has no wrist payload: ' + f + ' ' + m + ' ' + c);
  check(throws(() => M.wristPayload('Q', 'W1', 'jaw')) && throws(() => M.wristPayload('S', 'W1', 'nothing')) && throws(() => M.wristPayload(null, 'W1', 'jaw')) && throws(() => M.wristPayload('S', 'W1', null)), 'wristPayload must throw for an unknown frame or class');
  pass('wristPayload: the reducer never increases the wrist payload');
}

console.log('ALL PASS: ' + groups + ' groups');
