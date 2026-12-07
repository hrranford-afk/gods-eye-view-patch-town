/* THE WORKBENCH FRAME model, tested. Run: node test_frame.js.
   Drive the same public API as the game. Check the locked geometry independently. */
'use strict';
const fs = require('fs'), path = require('path');
const M = require('../frame_model.js');
const BP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'atlas', 'blueprints', 'A0_Workbench_Frame.json'), 'utf8'));
let n = 0, bad = 0;
function check(name, good) {
  n++;
  if (!good) bad++;
  console.log((good ? 'PASS ' : 'FAIL ') + name);
}
const copy = s => JSON.parse(JSON.stringify(s));
const sorted = ids => ids.slice().sort().join(',');
const near = (a,b) => Math.abs(a-b) < 1e-9;
function refused(s, step, label) {
  const before = JSON.stringify(s), r = M.step(s, step);
  check(label + ' is refused in plain words', r.ok === false && typeof r.why === 'string' && !!r.why.trim());
  check(label + ' changes nothing', JSON.stringify(s) === before);
}

/* ---- a new site and invalid requests ---- */
let s = M.create();
check('site starts bare', !M.done(s) && !s.frame_ready && !M.installed(s).length);
check('all pieces start in stock', sorted(s.stock) === sorted(BP.pieces.map(p => p.id)));
check('nothing staged or left over', !M.staged(s).length && !M.offcuts(s).length);
check('fresh state passes audit', M.audit(s).ok);
for (const k of [0, 2, '1', BP.steps.length + 1]) refused(s,k,'early or invalid request ' + JSON.stringify(k));
check('broken state is refused', !M.step(null, 1).ok);

/* ---- walk every step. Check the ledger, the visible pieces, and save/resume ---- */
const expected = [], last = BP.steps[BP.steps.length-1].n;
let beforeFinal;
for (const row of BP.steps) {
  if (row.n === last) beforeFinal = copy(s);
  if (row.n === 6) {
    const damaged = copy(s);
    damaged.cut.splice(damaged.cut.indexOf('A0_F02'),1);
    refused(damaged,row.n,'a post with its last screw missing');
  }
  const r = M.step(s,row.n);
  check('accept step ' + row.n, r.ok);
  expected.push(...(row.piece_ids || []));
  check('installed ids after step ' + row.n, sorted(M.installed(s)) === sorted(expected));
  check('audit after step ' + row.n, M.audit(s).ok);
  check('ready only after the level check at step ' + row.n, M.done(s) === (row.n === last));
  refused(s,row.n,'repeat step ' + row.n);
  if (row.n === 2) {
    const keyedScrews = BP.joints.filter(j => j.fixing && j.pieces[0].startsWith('key_')).map(j => j.fixing);
    const woodAndSteel = BP.cutting.flatMap(c => (c.ordered_crosscuts || []).map(p => p.piece));
    check('cut stock and attached post hardware wait at camp', sorted(M.staged(s)) === sorted(woodAndSteel.concat(keyedScrews)));
    const read = M.staged(s); read.length = 0;
    check('staged view is a copy', M.staged(s).length > 0);
  }
  if (row.n === 5) check('first bed goes in before its post', M.installed(s).join() === 'bed_Lfront');
  if (row.n === 6) check('the first keyed post goes in as one unit',
    sorted(M.installed(s)) === sorted(['bed_Lfront','existing_Lfront','key_Lfront','A0_F01','A0_F02']));
  s = copy(s);
}
check('site consumed every part exactly once', !s.stock.length && !M.staged(s).length && s.installed.length === 54);
const installedView = M.installed(s); installedView.length = 0;
check('installed view is a copy', M.installed(s).length === 54);
refused(s, last+1,'a further step after completion');

/* ---- fixed top interface and the measured level gate ---- */
const fixed = { existing_Lfront:[.1,-.075], existing_Lrear:[.1,.525],
  existing_Rfront:[1.7,-.075], existing_Rrear:[1.7,.525] };
check('exactly four installed head readings', sorted(Object.keys(s.head_z_m)) === sorted(Object.keys(fixed)));
for (const [id,[x,y]] of Object.entries(fixed)) {
  const p = BP.pieces.find(p => p.id === id);
  check(id + ' has its locked x and y', near(p.centre_m[0],x) && near(p.centre_m[1],y));
  check(id + ' is upright and 100 mm square', near(Math.abs(p.roll_pitch_yaw_deg[1]),90) &&
    near(p.LWT_m[1],.100) && near(p.LWT_m[2],.100));
  check(id + ' ends at 900 mm', near(s.head_z_m[id],.900) && near(p.centre_m[2]+p.LWT_m[0]/2,.900));
}
const crooked = copy(beforeFinal);
crooked.head_z_m.existing_Lfront = .898;
crooked.head_z_m.existing_Rrear = .902;
refused(crooked,last,'a frame with 4 mm of spread');
crooked.head_z_m.existing_Lfront=.899;
crooked.head_z_m.existing_Rrear=.901;
check('corrected readings on the 2 mm boundary pass on retry', M.step(crooked,last).ok && M.done(crooked));
const high = copy(beforeFinal);
for (const id of Object.keys(fixed)) high.head_z_m[id] = .903;
refused(high,last,'four equally high heads at the wrong elevation');
const missing = copy(beforeFinal);
delete missing.head_z_m.existing_Rrear;
refused(missing,last,'a missing probe reading');

/* ---- offcut dimensions, including the two strips made by ripping ---- */
const off = M.offcuts(s), rows = BP.cutting.filter(r => r.offcut_LWT);
check('one offcut per row that returns material', off.length === rows.length && off.length === 7);
for (const row of rows) {
  const found = off.find(o => o.stock === row.stock_id);
  check('all dimensions match ' + row.stock_id, !!found && [found.length,found.width,found.thickness]
    .every((v,i) => near(v,row.offcut_LWT[i])));
  const used = row.ordered_crosscuts.reduce((sum,c) => sum+c.length+c.kerf,0);
  check('crosscuts balance ' + row.stock_id, near(row.stock_LWT[0],used+row.offcut_LWT[0]));
}
const rip = BP.cutting.find(r => r.operation === 'rip');
check('rip width balances with kerf', near(Object.values(rip.outputs).reduce((w,a)=>w+a[1],rip.rip_kerf_m),rip.stock_LWT[1]));
off[0].length = -1;
check('offcut objects are copies', M.offcuts(s)[0].length > 0);
for (const [label,change] of [
  ['lost piece',c => c.installed.pop()],
  ['duplicate in same list',c => c.installed.push(c.installed[0])],
  ['duplicate across lists',c => c.stock.push(c.installed[0])],
  ['unknown piece',c => c.installed.push('mystery')],
  ['missing offcut',c => c.offcuts.pop()],
  ['duplicate offcut',c => { c.offcuts[0] = c.offcuts[1]; }],
  ['wrong offcut thickness',c => { c.offcuts[0].thickness += .001; }]
]) {
  const broken = copy(s); change(broken);
  check('audit catches ' + label, !M.audit(broken).ok);
}
console.log(bad ? 'FAILURES: ' + bad + ' of ' + n + ' checks' : 'ALL PASS (' + n + ' checks)');
process.exitCode = bad ? 1 : 0;
