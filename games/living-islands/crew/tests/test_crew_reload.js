// Reload tests for the clearing crew (pure Node, no timers, no random). Prints PASS: lines; exits 1 with a plain FAIL: line on the first failure.
//  1  a stall recorded on the page after a reload (fixture_stall.json): two robots in a pocket at the edge of the yard; the job must finish
//  2  save and restore at 24 different moments of a full job: every piece arrives, the audit passes, no piece twice, the stock is the pieces on the heaps
//  3  the page glue: a restored job takes the saved battery charge back into the camp robots (the camp does not save its batteries)
// CREW_MODEL=path runs the same tests against another copy of the model (used to prove that test 1 fails on the model before the fix).
const fs = require('fs'), path = require('path');
const M = require(process.env.CREW_MODEL ? path.resolve(process.env.CREW_MODEL) : '../crew_model.js');
const TEAM = require('../../team/team.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
function pass(m) { console.log('PASS: ' + m); }

// ---------------- 1 the recorded stall ----------------
{
  const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixture_stall.json'), 'utf8')), g = fx.grid;
  let bits = ''; { let c = g.first; for (const n of g.runs) { bits += c.repeat(n); c = c === '1' ? '0' : '1'; } }
  check(bits.length === g.W * Math.round((g.Z1 - g.Z0) / g.R), 'the recorded ground has the wrong size');
  const walkable = (x, z) => { const i = Math.floor((x - g.X0) / g.R), j = Math.floor((z - g.Z0) / g.R); if (i < 0 || j < 0 || i >= g.W) return false; return bits[j * g.W + i] === '1'; };
  const J = M.restore(JSON.parse(JSON.stringify(fx.snap)), { walkable, team: TEAM, external: true });
  const start = M.progress(J).cleared;
  check(start < J.pieces.length && !J.done, 'the recorded job must be in the middle (cleared ' + start + ')');
  // the page's part, as far as the model can see it: a robot that is charged and parked is handed back (rejoin); a robot that works keeps its charge
  let still = 0, lastCleared = start, lastMove = 0;
  for (let t = 0, s = 0; t < 6000 && !J.done; t += .1, s++) {
    M.step(J, .1);
    J.robots.forEach(r => { if (r.state !== 'recharge' && r.state !== 'home') r.charge = Math.max(r.charge, .8); else if (r.parked) M.rejoin(J, r.id, r.x, r.z, r.yaw, .9); });
    if (s % 25 === 0) { try { M.audit(J); } catch (e) { check(false, 'the audit failed at t ' + J.t.toFixed(0) + ': ' + e.message); } }
    const c = M.progress(J).cleared; if (c !== lastCleared) { lastCleared = c; lastMove = t; }
    check(t - lastMove < 900, 'the crew stalled: nothing was cleared for 900 s of play after the reload (cleared ' + c + ' of ' + J.pieces.length + '; ' + J.robots.map(r => r.id + ' ' + r.state + ' ' + (r.why || '')).join(' | ') + ')');
  }
  check(J.done, 'the job after the recorded reload must finish (cleared ' + M.progress(J).cleared + ')');
  const ids = J.pieces.map(p => p.id); check(new Set(ids).size === ids.length && ids.length === 24, 'no piece twice, 24 in all');
  check(M.audit(J) === true, 'the audit must pass at the end');
  pass('recorded page stall after a reload: all ' + ids.length + ' pieces arrive (' + J.t.toFixed(0) + ' s), audit clean, no piece twice');
}

// ---------------- 2 save and restore at many moments ----------------
{
  const src = fs.readFileSync(path.join(__dirname, 'test_crew.js'), 'utf8');
  const scene = new Function('M', 'TEAM', src.match(/function scene\(o\) \{[\s\S]*?\n\}\n/)[0] + '; return scene;')(M, TEAM);
  const moments = []; for (let k = 1; k <= 24; k++) moments.push(k * 9.3 + (k % 3) * .7);
  const seen = { hand: 0, team: 0, intake: 0, heap: 0, walking: 0 };
  for (const T of moments) {
    const j = M.create(scene()); for (let t = 0; t < T && !j.done; t += .1) M.step(j, .1);
    const c0 = M.counts(j); if (c0.hand) seen.hand++; if (c0.team) seen.team++; if (c0.intake) seen.intake++; if (c0.heap) seen.heap++; if (j.robots.some(r => r.state === 'to_pick')) seen.walking++;
    const snap = JSON.parse(JSON.stringify(M.snapshot(j)));
    const j2 = M.restore(snap, { team: TEAM });
    check(JSON.stringify(M.counts(j2)) === JSON.stringify(c0), 'save at ' + T.toFixed(1) + ' s: the restored job has other counts');
    for (let t = 0, s = 0; t < 3000 && !j2.done; t += .1, s++) { M.step(j2, .1); if (s % 50 === 0) { try { M.audit(j2); } catch (e) { check(false, 'save at ' + T.toFixed(1) + ' s: the audit failed at t ' + j2.t.toFixed(0) + ': ' + e.message); } } }
    check(j2.done, 'save at ' + T.toFixed(1) + ' s: only ' + M.progress(j2).cleared + ' of 24 arrived after the restore (' + j2.robots.map(r => r.state + ' ' + (r.why || '')).join(' | ') + ')');
    const ids = j2.pieces.map(p => p.id); check(new Set(ids).size === 24 && ids.length === 24, 'save at ' + T.toFixed(1) + ' s: a piece twice or lost');
    const c = M.counts(j2); check(M.KINDS.every(k => j2.stock[k] === c.byHeap[k]) && M.audit(j2) === true, 'save at ' + T.toFixed(1) + ' s: stock and heaps differ at the end');
  }
  check(seen.hand > 0 && seen.team > 0 && seen.intake > 0 && seen.heap > 0 && seen.walking > 0, 'the saves must cover pieces in hand, in a team, on the pad, on heaps and robots walking: ' + JSON.stringify(seen));
  pass('save and restore at ' + moments.length + ' moments (' + JSON.stringify(seen) + '): all 24 arrive each time, audit clean, no piece twice');
}

// ---------------- 3 the page glue: the battery ----------------
{
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'crew.js'), 'utf8');
  const fn = src.slice(src.indexOf('function restoreFrom'), src.indexOf('function start()'));
  check(/sr\.charge = mr\.charge/.test(fn), 'crew.js restoreFrom must give the saved battery back to the camp robots (it copies the camp\'s charge into the model every tick, and the camp does not save its batteries)');
  pass('crew.js restoreFrom hands the saved battery charge back to the camp robots');
}
