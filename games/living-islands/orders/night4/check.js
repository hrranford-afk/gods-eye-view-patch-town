#!/usr/bin/env node
/* Night 4 self-check. Run from games/living-islands:   node orders/night4/check.js        (all jobs)
                                                         node orders/night4/check.js K1     (one job)
   PASS or NOT YET per job, with the first thing that is wrong. Fix that one thing, run again.
   This checker is STRICT: it tests everything the order asks for. A PASS here means the job is done.
   K2 tries the old line in a COPY of the crew folder (in the temp directory). It never changes your files. */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..'), want = process.argv[2];
const run = f => { try { return cp.execFileSync('node', [f], { cwd: ROOT, encoding: 'utf8', timeout: 600000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return (e.stdout || '') + (e.stderr || '') + '\nEXIT ' + e.status; } };
const last = s => s.trim().split('\n').pop();
const failed = s => /EXIT \d/.test(s) || /^FAIL/m.test(s);
const OLD = ['head/tests/test_road.js', 'head/tests/test_mounts.js', 'crew/tests/test_crew.js', 'parts/tests/test_parts.js', 'garden/tests/test_garden.js', 'bench/tests/test_bench.js'];
const failLine = s => (s.split('\n').find(l => /^FAIL/.test(l)) || '');
const jobs = {
  K1() { const M = require(path.join(ROOT, 'garden/garden_model.js')); if (typeof M.harvest !== 'function') return 'garden_model.js has no harvest';
    const G = M.create({ x: 2, z: 3, yaw: .4 }); M.approve(G, [{ id: 'family', kind: 'family', x: -6, z: -3, yaw: 1 }]); M.arrive(G, G.bot.x, G.bot.z, G.bot.yaw);
    const go = (f, tmax) => { let t = 0; while (!f(G) && t < tmax) { M.step(G, 1 / 30); t += 1 / 30; } };
    go(g => !g.tasks.length, 900); for (let d = 0; d < 6 && !M.allGrown(G); d++) { M.skipToMorning(G); go(g => !g.ff, 4000); go(g => !g.tasks.length, 400); }
    if (!M.allGrown(G)) return 'the checker could not grow a plot (this is not your fault: tell the game\'s Claude)';
    if (M.audit(G).length) return 'the count was already wrong before any pick: ' + M.audit(G)[0];
    const water0 = JSON.stringify(M.water(G)); let snap = JSON.stringify(G);
    let r = M.harvest(G, 9, 0); if (r.ok || JSON.stringify(G) !== snap) return 'picking in a row that does not exist must be refused and change nothing';
    r = M.harvest(G, 0, 0); if (!r.ok) return 'picking a grown plant was refused: ' + r.text;
    let a = M.audit(G); if (a.length) return 'after ONE pick the game\'s own audit fails: ' + a.join(' | ') + '\n          (the seed went to the crate, so it is no longer in the ground: the count of seeds in the ground must go down by one)';
    let L = M.load(M.save(G)); if (!L.G) return 'after one pick the saved plot will not load: ' + L.text;
    if (M.crate(L.G).corn !== 1) return 'the crate is lost in save and load';
    snap = JSON.stringify(G); r = M.harvest(G, 0, 0); if (r.ok || JSON.stringify(G) !== snap) return 'picking the same place twice must be refused and change nothing';
    for (let ri = 0; ri < G.rows.length; ri++) for (let i = 0; i < G.rows[ri].cells.length; i++) { if (ri === 0 && i === 0) continue; r = M.harvest(G, ri, i); if (!r.ok) return 'pick ' + ri + ',' + i + ' refused: ' + r.text; a = M.audit(G); if (a.length) return 'audit fails after pick ' + ri + ',' + i + ': ' + a[0]; }
    const c = M.crate(G); if (c.corn !== 6 || c.flower !== 6) return 'after picking everything the crate should hold 6 corn and 6 flowers, it holds ' + JSON.stringify(c);
    if (JSON.stringify(M.water(G)) !== water0) return 'picking changed the water counts; water must stay as it was';
    if (/6 sown/.test(M.seedLine(G))) return 'seedLine still says "6 sown" after every plant was picked: "' + M.seedLine(G) + '". Say what is true now (for example "0 in the ground")';
    L = M.load(M.save(G)); if (!L.G) return 'after picking everything the saved plot will not load: ' + L.text;
    const o = run('garden/tests/test_garden.js'); if (failed(o) || !/^ALL PASS/.test(last(o))) return 'garden/tests/test_garden.js does not pass: ' + last(o);
    const n = +(/\((\d+) checks\)/.exec(last(o)) || [0, 0])[1]; if (n < 125) return 'the model is right. Now add at least 8 checks about harvest to garden/tests/test_garden.js (it has ' + n + ', it needs 125 or more)';
    const src = fs.readFileSync(path.join(ROOT, 'garden/tests/test_garden.js'), 'utf8'); if ((src.match(/M\.harvest\(/g) || []).length < 4) return 'the new checks must really call M.harvest( (at least 4 calls in test_garden.js)';
    return null; },
  K2() { const mf = path.join(ROOT, 'crew/crew_model.js'), fixed = fs.readFileSync(mf, 'utf8'), old = fs.readFileSync(path.join(__dirname, 'crew_line_before_the_fix.txt'), 'utf8').replace(/\n$/, '');
    const lines = fixed.split('\n'), k = lines.findIndex(l => l.includes('if (!routeClear(J, T))')); if (k < 0) return 'the fixed line with "if (!routeClear(J, T))" is gone from crew_model.js. Do not touch crew_model.js in this job';
    if (!/TEAM_WALK_MAX/.test(lines[k])) return 'crew_model.js has lost its fix. Do not touch crew_model.js in this job';
    const withFix = run('crew/tests/test_crew.js'); if (failed(withFix)) return 'with the fix in place test_crew.js must pass, but: ' + (withFix.split('\n').find(l => /^FAIL/.test(l)) || last(withFix));
    if (!/^PASS.*NIGHT3-J4/m.test(withFix)) return 'no PASS line with NIGHT3-J4 in it';
    /* the old line is tried in a COPY of the crew folder in the temp directory; your files are never changed */
    const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'night4-')); let without;
    try { for (const e of fs.readdirSync(ROOT)) { if (e === 'crew') continue; try { fs.symlinkSync(path.join(ROOT, e), path.join(tmp, e)); } catch (x) {} }
      fs.cpSync(path.join(ROOT, 'crew'), path.join(tmp, 'crew'), { recursive: true }); const b = lines.slice(); b[k] = old; fs.writeFileSync(path.join(tmp, 'crew/crew_model.js'), b.join('\n'));
      try { without = cp.execFileSync('node', ['crew/tests/test_crew.js'], { cwd: tmp, encoding: 'utf8', timeout: 600000, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { without = (e.stdout || '') + (e.stderr || '') + '\nEXIT ' + e.status; }
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    if (!failed(without)) return 'your NIGHT3-J4 checks do NOT BITE: with the old line put back, test_crew.js still passes.\n          The team is being stopped by some other limit. Check WHY it stopped (T0.stopWhy) and HOW LONG it waited (T0.waitedRoute), not only that it stopped.\n          Read orders/night3/answers/J4_bite_proposal_by_4bit.md';
    if (!/^FAIL.*NIGHT3-J4/m.test(without)) return 'with the old line back the test fails, but not on a NIGHT3-J4 check: ' + (without.split('\n').find(l => /^FAIL/.test(l)) || last(without)).slice(0, 200);
    return null; },
  K4() { const mf = path.join(ROOT, 'bin/bin_model.js'); if (!fs.existsSync(mf)) return 'no bin/bin_model.js yet';
    if (!fs.existsSync(path.join(ROOT, 'bin/package.json'))) return 'bin/package.json is missing: one line, { "type": "commonjs" }';
    const M = require(mf); for (const k of ['create', 'step', 'installed', 'staged', 'offcuts', 'audit', 'done']) if (typeof M[k] !== 'function') return 'bin_model.js does not export a function called ' + k;
    if (!/readFileSync/.test(fs.readFileSync(mf, 'utf8'))) return 'bin_model.js must READ atlas/blueprints/B1_Stone_Bin.json, not copy its numbers';
    const BP = JSON.parse(fs.readFileSync(path.join(ROOT, 'atlas/blueprints/B1_Stone_Bin.json'), 'utf8'));
    const s = M.create(); if (M.done(s) || M.installed(s).length || M.offcuts(s).length) return 'a new bin must have nothing installed, no offcuts, not done';
    let r = M.step(s, 2); if (!r || r.ok !== false || !r.why) return 'step 2 before step 1 must be refused: { ok: false, why }';
    let exp = [];
    for (const st of BP.steps) { const b = JSON.stringify(s); for (const k of [st.n + 1, st.n - 1, 0, 99]) { if (k === st.n) continue; const rr = M.step(s, k); if (rr && rr.ok) return 'step ' + k + ' was accepted when step ' + st.n + ' is next'; if (JSON.stringify(s) !== b) return 'a refused step changed the bin'; }
      r = M.step(s, st.n); if (!r || r.ok !== true) return 'step ' + st.n + ' in order was refused: ' + (r && r.why); exp = exp.concat(st.installs);
      const got = M.installed(s).slice().sort().join(); if (got !== exp.slice().sort().join()) return 'after step ' + st.n + ' installed() should be [' + exp.join(', ') + '] but is [' + got + ']';
      const a = M.audit(s); if (!a || a.ok !== true) return 'audit fails after step ' + st.n + ': ' + (a && a.why);
      if (st.n >= 2 && M.staged(s).indexOf('shelf') < 0) return 'after the cutting the shelf must be in staged() (cut and kept for the shed), it is not';
      if (M.done(s) !== (st.n === BP.steps.length)) return 'done() is wrong after step ' + st.n; }
    const oc = M.offcuts(s).map(o => (+o.length).toFixed(3)).sort().join(); const want = BP.cutting.map(c => (+c.offcut_LWT[0]).toFixed(3)).sort().join(); if (oc !== want) return 'offcuts should be ' + want + ' but are ' + oc;
    if (M.installed(s).length !== BP.totals.installed_at_end) return 'at the end ' + BP.totals.installed_at_end + ' pieces must be installed, not ' + M.installed(s).length;
    const t = JSON.parse(JSON.stringify(s)); t.installed = (t.installed || []).concat(['F68']); if (M.audit(t).ok) return 'audit must catch a screw counted twice (it did not)';
    const f = 'bin/tests/test_bin.js'; if (!fs.existsSync(path.join(ROOT, f))) return 'the model works. Now write bin/tests/test_bin.js'; const o = run(f); if (failed(o) || !/^ALL PASS/.test(last(o))) return f + ' does not pass: ' + last(o);
    const m = /\((\d+) checks\)/.exec(last(o)); if (!m || +m[1] < 20) return 'the bin test needs at least 20 checks and a last line like "ALL PASS (20 checks)"'; return null; },
  K3() { const f = 'reef/tests/test_reef.js'; if (!fs.existsSync(path.join(ROOT, f))) return 'no reef/tests/test_reef.js yet'; if (!fs.existsSync(path.join(ROOT, 'reef/package.json'))) return 'reef/package.json is missing';
    const o = run(f); if (failed(o) || !/^ALL PASS/.test(last(o))) return f + ' does not pass. First failing line: ' + (o.split('\n').find(l => /^FAIL/.test(l)) || last(o)).slice(0, 200);
    const n = +(/\((\d+) checks\)/.exec(last(o)) || [0, 0])[1]; if (n < 40) return 'the reef test needs at least 40 checks (it has ' + n + ')'; return null; }
};
let ok = 0, n = 0;
for (const k of Object.keys(jobs)) { if (want && want !== k) continue; n++; let why; try { why = jobs[k](); } catch (e) { why = 'the check itself could not run: ' + e.message; }
  if (!why) ok++; console.log(k + ': ' + (why ? 'NOT YET\n          ' + why : 'PASS')); }
if (!want) { const bad = OLD.filter(f => failed(run(f))); console.log(bad.length ? 'OLD TESTS BROKEN (fix before anything else): ' + bad.join(', ') : 'Old tests: all still pass'); }
console.log(ok + ' of ' + n + ' passed');
