#!/usr/bin/env node
/* Night 3 self-check for Qwen 4. Run from games/living-islands:   node orders/night3/check.js        (all jobs)
                                                                    node orders/night3/check.js J3     (one job)
   It prints PASS or NOT YET for each job, with the reason. NOT YET is not a failure: read the reason, fix, run again.
   It only reads files and runs the game's own tests. It changes nothing. Plain Node, no installs. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), want = process.argv[2];
const run = f => { try { return cp.execFileSync('node', [f], { cwd: ROOT, encoding: 'utf8', timeout: 600000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return (e.stdout || '') + (e.stderr || '') + '\nEXIT ' + e.status; } };
const last = s => s.trim().split('\n').pop();
const passed = s => /^(ALL PASS|OK \d+ of \d+)/.test(last(s)) && !/EXIT \d/.test(s) && (!/OK (\d+) of (\d+)/.test(last(s)) || RegExp.$1 === RegExp.$2);
const count = s => (s.match(/^PASS/gm) || []).length;
const OLD = ['head/tests/test_road.js', 'head/tests/test_mounts.js', 'crew/tests/test_crew.js', 'parts/tests/test_parts.js', 'garden/tests/test_garden.js'];
const BASE = { crew: null, garden: 101 };   /* garden had 101 checks at the start of the night */
const jobs = {
  J1() { const bad = OLD.filter(f => !passed(run(f))); return bad.length ? 'these tests do not end in a pass: ' + bad.join(', ') : null; },
  J2() { const f = path.join(__dirname, 'answers', 'J2_fits.json'); if (!fs.existsSync(f)) return 'write orders/night3/answers/J2_fits.json first';
    let a; try { a = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return 'J2_fits.json is not valid JSON: ' + e.message; }
    const M = require(path.join(ROOT, 'head/road_model.js')), wrong = [];
    for (const row of M.compat()) { const mine = a[row.part]; if (!mine) { wrong.push(row.part + ': missing'); continue; }
      for (const k of M.ROBOT_KINDS) { const c = row.cells[k], truth = c.ok ? 'fits' : c.trailer ? 'trailer' : 'no'; if (mine[k] !== truth) wrong.push(row.part + ' on ' + k + ': you say ' + JSON.stringify(mine[k]) + ', the game says something else. Run compatText() and read that cell again'); } }
    return wrong.length ? wrong.slice(0, 6).join('\n          ') : null; },
  J3() { const src = fs.readFileSync(path.join(ROOT, 'crew/crew_model.js'), 'utf8'), line = src.split('\n').find(l => l.includes('if (!routeClear(J, T))'));
    if (!line) return 'the line with "if (!routeClear(J, T))" is gone; it should be changed, not removed';
    if (!/TEAM_WALK_MAX|teamStop/.test(line)) return 'that line still waits for ever: it has no limit and no teamStop yet';
    return passed(run('crew/tests/test_crew.js')) ? null : 'crew/tests/test_crew.js no longer passes: ' + last(run('crew/tests/test_crew.js')); },
  J4() { const t = fs.readFileSync(path.join(ROOT, 'crew/tests/test_crew.js'), 'utf8'); if (!/NIGHT3-J4/.test(t)) return 'put the words NIGHT3-J4 in the message of your new check, so it can be found';
    const o = run('crew/tests/test_crew.js'); if (!passed(o)) return 'test_crew.js does not pass: ' + last(o); if (!/PASS.*NIGHT3-J4/.test(o)) return 'your NIGHT3-J4 check did not print a PASS line';
    return null; },   /* whether it BITES (fails without the J3 fix) is graded by the game's Claude; you prove it by pasting both outputs */
  J5() { const M = require(path.join(ROOT, 'garden/garden_model.js')); if (typeof M.harvest !== 'function') return 'garden_model.js does not export a function called harvest yet';
    const o = run('garden/tests/test_garden.js'); if (!passed(o)) return 'garden/tests/test_garden.js does not pass: ' + last(o);
    const m = /\((\d+) checks\)/.exec(last(o)), n = m ? +m[1] : count(o); if (n < BASE.garden + 8) return 'add at least 8 new checks for harvest (now ' + n + ', was ' + BASE.garden + ')';
    return null; },
  J6() { const f = 'reef/tests/test_reef.js'; if (!fs.existsSync(path.join(ROOT, f))) return 'no reef/tests/test_reef.js yet'; const o = run(f); if (!passed(o)) return f + ' does not pass: ' + last(o);
    const m = /\((\d+) checks\)/.exec(last(o)); if (!m || +m[1] < 40) return 'the reef test needs at least 40 checks and a last line like "ALL PASS (40 checks)"'; return null; },
  J8() { const mf = path.join(ROOT, 'bench/bench_model.js'); if (!fs.existsSync(mf)) return 'no bench/bench_model.js yet';
    if (!fs.existsSync(path.join(ROOT, 'bench/package.json'))) return 'bench/package.json is missing: one line, { "type": "commonjs" }';
    const M = require(mf); for (const k of ['create', 'step', 'installed', 'offcuts', 'audit', 'done']) if (typeof M[k] !== 'function') return 'bench_model.js does not export a function called ' + k;
    const BP = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/blueprints/A_Workbench_Three_Boards.json'), 'utf8')), ids = BP.pieces.map(p => p.id).sort();
    let s = M.create(); if (M.done(s)) return 'a new bench says it is done already'; if (M.installed(s).length) return 'a new bench already has pieces installed';
    let r = M.step(s, 2); if (!r || r.ok !== false || !r.why) return 'step 2 before step 1 must be refused: return { ok: false, why: "..." }';
    const seq = { 3: ['batL'], 4: ['F1', 'F2'], 5: ['batR'], 6: ['F3', 'F4'], 7: ['board1'], 8: ['F5', 'F6'], 9: ['board2'], 10: ['F7', 'F8'], 11: ['board3'], 12: ['F9', 'F10'] }; let exp = [];
    for (let n = 1; n <= 12; n++) { r = M.step(s, n); if (!r || r.ok !== true) return 'step ' + n + ' in the right order was refused: ' + (r && r.why);
      exp = exp.concat(seq[n] || []); const got = M.installed(s).slice().sort(); if (got.join() !== exp.slice().sort().join()) return 'after step ' + n + ' installed() should be [' + exp.join(', ') + '] but is [' + got.join(', ') + ']';
      const a = M.audit(s); if (!a || a.ok !== true) return 'audit fails after step ' + n + ': ' + (a && a.why);
      if (n === 1 && M.offcuts(s).length) return 'there are offcuts before anything was cut (cutting is step 2)';
      if (M.done(s) !== (n === 12)) return 'done() is wrong after step ' + n; }
    const oc = M.offcuts(s).map(o => +(+o.length).toFixed(3)).sort().join(); if (oc !== '0.094,0.597,0.597,0.597') return 'offcuts() should give four pieces with length 0.094, 0.597, 0.597, 0.597 but gives ' + oc;
    if (M.installed(s).slice().sort().join() !== ids.join()) return 'at the end, installed() is not exactly the 15 piece ids of the blueprint';
    r = M.step(s, 12); if (!r || r.ok !== false) return 'doing step 12 a second time must be refused (no screw is used twice)';
    if (M.installed(s).length !== 15) return 'a refused step changed the bench';
    const f = 'bench/tests/test_bench.js'; if (!fs.existsSync(path.join(ROOT, f))) return 'the model works. Now write bench/tests/test_bench.js'; const o = run(f); if (!passed(o)) return f + ' does not pass: ' + last(o);
    const m = /\((\d+) checks\)/.exec(last(o)); if (!m || +m[1] < 20) return 'the bench test needs at least 20 checks and a last line like "ALL PASS (20 checks)"'; return null; }
};
let ok = 0, n = 0;
for (const k of Object.keys(jobs)) { if (want && want !== k) continue; n++; let why; try { why = jobs[k](); } catch (e) { why = 'the check itself could not run: ' + e.message; }
  if (!why) ok++; console.log(k + ': ' + (why ? 'NOT YET\n          ' + why : 'PASS')); }
if (!want) { const bad = OLD.filter(f => !passed(run(f))); console.log(bad.length ? 'OLD TESTS BROKEN (fix before anything else): ' + bad.join(', ') : 'Old tests: all still pass'); }
console.log(ok + ' of ' + n + ' passed');
