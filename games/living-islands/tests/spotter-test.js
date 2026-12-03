/* The lookout robot (spotter.js, PART A, pure): tests in plain node. Run: node tests/spotter-test.js
   Prints PASS or FAIL lines and "N of N checks passed". tests/spotter_mutants.py breaks spotter.js one line at a time and demands a FAIL from this file. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.resolve(ROOT, process.env.SPOTTER_FILE || 'spotter.js');
const SRC = fs.readFileSync(FILE, 'utf8');
await import(pathToFileURL(FILE).href);
const K = globalThis.LI_SPOTTER;
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const near = (a, b, e) => Math.abs(a - b) <= (e === undefined ? 1e-9 : e);
const C = K.CFG;

/* ---- the source: pure part is pure; the lookout stays out of the custody chain and the camp routine ---- */
const partA = SRC.slice(0, SRC.indexOf('PART B: the page'));
const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
ok(!/Math\.random|Date\.now|performance\.now|new Date|document\.|window\./.test(partA.replace(/\/\*[\s\S]*?\*\//g, '').replace(/typeof window[^;]*;/g, '')), 'part A uses no random, no wall clock and no DOM');
ok(!/LI_CUSTODY|custody_bridge|__custody|plank|armHold|\.grip\b|arm_tip|finger_/.test(code), 'the code has no custody, plank, arm or grip token: the lookout carries nothing and is not in the plank chain');
ok(!/sim\.robots|campstart\.rt\(\)\.sim|LI_PHYS|borrow\(|state = 'task'|\.state === 'task'/.test(code), 'it is not a robot of the camp routine and does not borrow or lend one');
ok(!/setS\(|A\.patch|A\.save|localStorage|sessionStorage|addStock|\bstock\b/.test(code), 'it writes no state, no stock and no save');
ok(!/teleport/.test(code) && (code.match(/\bS\.x\s*=[^=]/g) || []).length === 1 && (code.match(/\bS\.z\s*=[^=]/g) || []).length === 1 && /S\.x = b\.x; S\.z = b\.z;/.test(code), 'the body position is written in one place only, from the step (no teleport)');
const gd = fs.readFileSync(path.join(ROOT, 'gift_day.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'islands_look.html'), 'utf8');   /* the hooks are read from the repo, whichever copy of spotter.js is under test */
ok(/Q0\.get\('spotter'\) !== '1'\) return/.test(gd) && /G\.spotOn \? root\.LI_SPOTTER\.page : null/.test(gd), 'gift_day.js: the attach and the handle are gated by the flag and by the attach result');
ok(/\/\[\?&\]spotter=1\/\.test\(location\.search\)\)document\.write\('<script src="spotter\.js"/.test(html) && /game=gift\/\.test\(location\.search\)&&\/\[\?&\]spotter=1/.test(html), 'islands_look.html: one loader line, only on a gift page with spotter=1');
ok((html.match(/spotter\.js/g) || []).length === 1, 'islands_look.html names spotter.js once (the one loader line)');

/* ---- the numbers that make it a slow machine (TUNING, but bounded: the physical layer's robots top out at 0.9 m/s) ---- */
ok(C.speed >= 0.3 && C.speed <= 0.9, 'walking speed ' + C.speed + ' m/s is between 0.3 and the physical layer\'s robot maximum 0.9');
ok(C.bodyTurn > 0.3 && C.bodyTurn <= 2.5 && C.headTurn > 0.3 && C.headTurn <= 2.5, 'turn rates are those of a slow machine (body ' + C.bodyTurn + ', head ' + C.headTurn + ' rad/s)');
ok(C.scan > 0.2 && C.scan <= 0.8 && C.headMax > 0.8 && C.headMax <= 1.6 && C.faceTol > 0.1 && C.faceTol <= 1.0 && C.arrive > 0.05 && C.arrive <= 0.6, 'head range, facing tolerance and arrive radius are bounded');
ok(C.lead > 0 && C.lead <= 3, 'the lead is a positive number of game hours, at most 3 (' + C.lead + ')');
ok(C.dryAlert >= 1.3 && C.dryWatch > 0 && C.dryWatch < C.dryAlert && C.lateral >= 2.5 && C.hyst >= 0.5, 'dry margins: alert ground clears the surge peak 1.3 m; the post is beside the dock\'s stand posts; the post hysteresis is at least half a metre');
ok(C.E === 1.6 && C.hash === '596e2ce906' && /robot_596e2ce906_live\.glb$/.test(C.file), 'the model is the committed spotter robot_596e2ce906_live.glb at the camp robots\' exaggeration 1.6');

/* ---- angle helpers ---- */
ok(near(K.wrap(Math.PI * 3), Math.PI) || near(K.wrap(Math.PI * 3), -Math.PI), 'wrap folds 3 pi to pi');
ok(near(K.wrap(0.25 + 2 * Math.PI), 0.25) && near(K.wrap(-0.25 - 4 * Math.PI), -0.25), 'wrap keeps small angles');
ok(near(K.turnToward(0, 1, 0.3), 0.3) && near(K.turnToward(0, -1, 0.3), -0.3) && near(K.turnToward(0, 0.2, 0.3), 0.2), 'turnToward is limited by its step and stops on target');
ok(near(K.turnToward(3.0, -3.0, 1), 3.0 + (2 * Math.PI - 6.0)) || near(K.wrap(K.turnToward(3.0, -3.0, 1)), K.wrap(3.0 + (2 * Math.PI - 6.0))), 'turnToward takes the short way round');

/* ---- the step: nothing by magic ---- */
{
  let s = { x: 0, z: 0, yaw: 0 }, worst = 0, moves = 0, wrongWay = 0, turnWorst = 0, offAxis = 0;
  const goals = [{ x: 10, z: 0 }, { x: -7, z: 4 }, { x: 3, z: -9 }, { x: 0.1, z: 0.1 }, { x: 20, z: 20 }];
  for (const g of goals) for (const dt of [0.016, 0.05, 0.1, 0.25]) {
    s = { x: 0, z: 0, yaw: 0.3 };
    for (let k = 0; k < 800; k++) {
      const r = K.stepBody(s, g, dt), d = Math.hypot(r.x - s.x, r.z - s.z);
      worst = Math.max(worst, d / dt); turnWorst = Math.max(turnWorst, Math.abs(K.wrap(r.yaw - s.yaw)) / dt);
      if (d > 1e-12) { moves++; const dir = Math.atan2(r.x - s.x, r.z - s.z); if (Math.abs(K.wrap(dir - r.yaw)) > 1e-6) offAxis++; }
      if (Math.abs(K.wrap(Math.atan2(g.x - s.x, g.z - s.z) - r.yaw)) > C.faceTol + 1e-9 && d > 1e-12 && Math.hypot(g.x - s.x, g.z - s.z) > C.arrive) wrongWay++;
      s = { x: r.x, z: r.z, yaw: r.yaw };
    }
  }
  ok(worst <= C.speed + 1e-9, 'no step is longer than speed * dt (fastest ' + worst.toFixed(4) + ' m/s of ' + C.speed + ', dt 0.016 to 0.25)');
  ok(moves > 1000, 'it does move (' + moves + ' steps)');
  ok(turnWorst <= C.bodyTurn + 1e-9, 'the body turns no faster than ' + C.bodyTurn + ' rad/s (fastest ' + turnWorst.toFixed(3) + ')');
  ok(wrongWay === 0, 'it steps only while facing its goal within the tolerance (a turn is not a move)');
  ok(offAxis === 0, 'every step is along the way it faces (no sideways slide)');
}
{
  const r = K.stepBody({ x: 0, z: 0, yaw: Math.PI }, { x: 0, z: 10 }, 0.1);
  ok(r.moved === 0 && r.turned > 0, 'a goal behind it: it turns first and does not move');
  const r2 = K.stepBody({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0.1 }, 0.1);
  ok(r2.arrived && r2.moved === 0, 'inside the arrive radius it is there and stays');
  const r3 = K.stepBody({ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0.5 }, 5);
  ok(near(r3.z, 0.5) && r3.moved <= 0.5 + 1e-9, 'a long dt does not overshoot the goal');
  const r4 = K.stepBody({ x: 1, z: 2, yaw: 0.7 }, null, 0.1);
  ok(r4.x === 1 && r4.z === 2 && r4.arrived, 'no goal: no move');
}

/* ---- the post ---- */
const frame = K.frameOf({ ox: 100, oz: 50, psi: 0.7 });
{
  const W0 = frame.W(0, 0);
  ok(near(W0.x, 100) && near(W0.z, 50), 'the dock frame: local origin is the dock origin');
  const e = frame.W(1, 0); ok(near(e.x - 100, Math.cos(0.7)) && near(e.z - 50, -Math.sin(0.7)), 'local x runs out to sea as physical.js dockInfo does');
  ok(near(Math.sin(frame.seaYaw), Math.cos(0.7)) && near(Math.cos(frame.seaYaw), -Math.sin(0.7)), 'the sea bearing is the direction of local +x (yaw 0 faces +z)');
  const sl = frame.W(0, 1); ok(near(sl.x - 100, Math.sin(0.7)) && near(sl.z - 50, Math.cos(0.7)), 'local z is across the dock');
}
const ramp = lxOf => (x, z) => 3 - 0.5 * lxOf(x, z);          /* ground falls 0.5 m per metre of local x: 3 m at the dock origin */
const lxOf = (x, z) => ((x - 100) * Math.cos(0.7) - (z - 50) * Math.sin(0.7));
const Hr = ramp(lxOf);
{
  const p = K.choosePost(frame, Hr, 0.5, {});
  const need = 0.5 + C.dryWatch;
  ok(Hr(p.x, p.z) >= need - 1e-9, 'the post stands on dry ground (' + Hr(p.x, p.z).toFixed(2) + ' m, needs ' + need.toFixed(2) + ')');
  ok(Hr(p.x - Math.cos(0.7) * C.scanStep, p.z + Math.sin(0.7) * C.scanStep) > Hr(p.x, p.z) - 1e-9 && K.choosePost(frame, (x, z) => Hr(x, z) - 0.2, 0.5, {}).lx < p.lx + 1e-9, 'it is the most seaward dry point (lower ground moves the post inland)');
  ok(p.lx > 3.9 && p.lx < 5.1 && p.kind === 'tide-line' || p.kind === 'dock-end', 'kind: ' + p.kind + ' at lx ' + p.lx.toFixed(2));
  const hi = K.choosePost(frame, (x, z) => 3, 0.5, {});
  ok(hi.kind === 'dock-end' && near(hi.lx, C.scanFrom), 'ground all the way out: the lookout stands at the dock end');
  const lowT = K.choosePost(frame, Hr, 1.8, {});
  ok(lowT.lx < p.lx - 1, 'a higher tide moves the post inland (lx ' + lowT.lx.toFixed(2) + ' against ' + p.lx.toFixed(2) + ')');
  ok(near(p.yaw, frame.seaYaw), 'the post faces the sea');
  const q = K.choosePost(frame, Hr, 0.5, { side: -1 }); ok(near(lxOf(q.x, q.z), lxOf(p.x, p.z), 1e-6) && Math.hypot(q.x - p.x, q.z - p.z) > 2 * C.lateral - 0.01, 'side -1 stands on the other side of the dock');
  const side = frame.W(p.lx, C.lateral); ok(near(side.x, p.x) && near(side.z, p.z), 'the post is ' + C.lateral + ' m beside the dock axis');
  const fr = K.choosePost(frame, Hr, 0.5, { free: (x, z) => lxOf(x, z) < 2.0 }); ok(fr.lx < 2.0 && fr.lx > 1.5, 'a blocked place is skipped (free callback): post at lx ' + fr.lx.toFixed(2));
  const al = K.choosePost(frame, Hr, 0.5, { dry: C.dryAlert, abs: true }); ok(Hr(al.x, al.z) >= C.dryAlert - 1e-9 && al.lx < p.lx - 1, 'weather coming: the post is on ground above ' + C.dryAlert + ' m (the surge peaks at 1.3) and further inland');
  const ab = K.choosePost(frame, Hr, 2.5, { dry: C.dryAlert, abs: true }); ok(Hr(ab.x, ab.z) >= 2.5 + C.dryWatch - 1e-9, 'weather coming at a high tide: never wetter than the watch rule');
  const hump = (x, z) => 0.2 + 0.9 * Math.exp(-Math.pow((lxOf(x, z) + 3) / 2, 2));   /* never reaches the alert level, highest at lx -3 */
  const hb = K.choosePost(frame, hump, 0.5, { dry: C.dryAlert, abs: true }); ok(hb.kind === 'fallback' && near(hb.lx, -3, C.scanStep), 'no ground dry enough: it stands on the highest free ground of the scan (lx ' + hb.lx.toFixed(2) + ')');
  const hf = K.choosePost(frame, hump, 0.5, { dry: C.dryAlert, abs: true, free: (x, z) => lxOf(x, z) > -2.5 }); ok(hf.kind === 'fallback' && hf.lx > -2.5, 'the highest ground that is blocked is skipped in the fallback too');
  const nf = K.choosePost(frame, () => -5, 0.5, {}); ok(nf.kind === 'fallback' && near(nf.lx, C.scanTo), 'no dry ground: a fallback at the inland end, never nothing');
}

/* ---- the lookout rule ---- */
{
  const L = i => K.lookout(Object.assign({ phase: 'none', gh: 10, due: 32.5, n: 0, warnedFor: 0, weather: 'fair' }, i));
  ok(L({}).mode === 'watch' && !L({}).raise, 'far from a storm: watching, nothing raised');
  const edge = 32.5 - C.lead;
  ok(L({ gh: edge }).mode === 'alert' && L({ gh: edge }).raise, 'exactly lead hours before the storm: alert, raised');
  ok(L({ gh: edge - 0.01 }).mode === 'watch', 'a little earlier than that: still watching');
  ok(L({ gh: 31 }).raise && !L({ gh: 31, warnedFor: 1 }).raise && L({ gh: 31, warnedFor: 1 }).mode === 'alert', 'raised once: after the storm number is noted, still alert but no second raise');
  ok(L({ gh: 31, n: 2, due: 100, warnedFor: 1 }).mode === 'watch' || L({ gh: 99, n: 2, due: 100, warnedFor: 1 }).raise, 'the next storm (number n+1) is a new raise');
  ok(!L({ phase: 'run', gh: 32.6 }).raise && L({ phase: 'run', gh: 32.6 }).mode === 'storm', 'the storm is on: storm mode, nothing new raised');
  ok(L({ phase: 'haul', gh: 40 }).mode === 'watch', 'after the water has gone it goes back to watching');
  ok(L({ weather: 'rain' }).mode === 'alert' && !L({ weather: 'rain' }).raise, 'rain in the sky turns the head but raises nothing');
  ok(L({ due: Infinity, gh: 1e6 }).mode === 'watch', 'no storm layer: always watching');
  ok(L({ gh: 33 }).mode === 'alert' && L({ gh: 33 }).raise, 'a storm that is due and not yet started (waiting for night) is still alert');
  ok(K.warnLeadGh(32.5, 31) === 1.5 && K.warnLeadGh(32.5, 33) === 0, 'warnLeadGh: game hours of notice, never negative');
  ok(C.lead > 0 && L({ gh: 32.5 - C.lead }).raise && !(32.5 - C.lead >= 32.5), 'the warning comes before hand play would hear (the storm layer speaks at gh >= due)');
}

/* ---- head and lamp ---- */
{
  const sea = 1.0, wx = 1.8;
  const idle = [0, 3, 6, 9, 12, 15, 18].map(t => K.headWant('watch', sea, sea, wx, t));
  ok(Math.max(...idle) <= C.scan + 1e-9 && Math.min(...idle) >= -C.scan - 1e-9 && Math.max(...idle) - Math.min(...idle) > 0.5, 'watching: the head sweeps across the sea, within +-' + C.scan + ' rad');
  ok(near(K.headWant('alert', sea, sea, wx, 3), wx - sea) && near(K.headWant('storm', sea, sea, wx, 3), wx - sea), 'weather coming: the head points at the weather');
  ok(Math.abs(K.headWant('alert', 0, 0, 3.0, 0)) <= C.headMax + 1e-9 && K.headWant('alert', 0, 0, 3.0, 0) === C.headMax, 'the head never turns past ' + C.headMax + ' rad from the front');
  ok(K.headWant('alert', 0, 0, -3.0, 0) === -C.headMax, 'nor the other way');
  ok(K.lampCode('watch') === 'dim' && K.lampCode('alert') === 'blink' && K.lampCode('storm') === 'steady', 'lamp: dim pulse, quick blink, steady');
  const blink = [0, .1, .2, .3, .4, .5, .6, .7].map(t => K.lampLevel('blink', t));
  ok(blink.some(v => v > .9) && blink.some(v => v < .2) && K.lampLevel('steady', 1) === .9 && K.lampLevel('dim', 0) > .1 && K.lampLevel('dim', 0) < .4, 'the lamp levels: a blink goes on and off, steady is high, dim is low');
}

/* ---- the whole tick: a day of watching, a walk, a warning ---- */
function run(o) {
  o = o || {}; const S = K.newSpot(o.start || frame.W(-8.5, -5), frame.seaYaw), log = { raises: [], steps: 0, maxStep: 0, maxHead: 0, headRate: 0, posts: new Set(), eager: 0, flagWrong: 0, walkTicks: 0 };
  let prev = { x: S.x, z: S.z, head: S.head }, gh = o.gh0 === undefined ? 5 : o.gh0, tide = o.tide === undefined ? 0.5 : o.tide;
  const seconds = o.seconds || 120, dt = o.dt || 0.1;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    gh += (o.ghPerSec || 0) * dt; if (o.tideFn) tide = o.tideFn(t);
    const env = { frame, H: Hr, tide, free: () => true, gh, phase: o.phaseFn ? o.phaseFn(t, gh) : 'none', n: 0, due: o.due === undefined ? 32.5 : o.due, weather: 'fair', weatherYaw: o.weatherYaw === undefined ? null : o.weatherYaw, seed: 7, side: 1 };
    const out = K.tickSpot(S, env, dt); log.steps++;
    const d = Math.hypot(S.x - prev.x, S.z - prev.z); log.maxStep = Math.max(log.maxStep, d / dt); log.headRate = Math.max(log.headRate, Math.abs(S.head - prev.head) / dt); log.maxHead = Math.max(log.maxHead, Math.abs(S.head));
    if (!!S.walking !== (d > 1e-9)) log.flagWrong++; if (d > 1e-9) log.walkTicks++;
    if (out.raise) log.raises.push({ t, gh, early: out.early }); if (S.post) log.posts.add(S.post.x.toFixed(2) + ',' + S.post.z.toFixed(2));
    prev = { x: S.x, z: S.z, head: S.head };
  }
  log.S = S; return log;
}
{
  const a = run({ seconds: 90 });
  ok(a.maxStep <= C.speed + 1e-9, 'a minute and a half of play: it never moves faster than ' + C.speed + ' m/s (fastest ' + a.maxStep.toFixed(3) + ')');
  ok(a.headRate <= C.headTurn + 1e-9 && a.maxHead <= C.headMax + 1e-9, 'the head turns no faster than ' + C.headTurn + ' rad/s (' + a.headRate.toFixed(3) + ') and stays inside its range');
  ok(a.S.walkD > 8 && a.S.walkD <= C.speed * 90 + 1e-9, 'it walked ' + a.S.walkD.toFixed(1) + ' m in 90 s (at most ' + (C.speed * 90).toFixed(1) + '): real walking, from the yard side to the post');
  ok(a.flagWrong === 0 && a.walkTicks > 100, 'the walking flag (which drives the leg clip) is true exactly when it moved (' + a.walkTicks + ' walking ticks, ' + a.flagWrong + ' mismatches)');
  const post = a.S.post; ok(Math.hypot(a.S.x - post.x, a.S.z - post.z) <= C.arrive + 1e-6 && !a.S.walking, 'it arrives at its post and stops');
  ok(Math.abs(K.wrap(a.S.yaw - frame.seaYaw)) < 0.05, 'standing, it faces the sea (' + K.wrap(a.S.yaw - frame.seaYaw).toFixed(3) + ' rad off)');
  ok(a.S.mode === 'watch' && a.raises.length === 0 && a.S.lamp === 'dim', 'a quiet day: watching, no warning, dim lamp');
  const b = run({ seconds: 90 }); ok(JSON.stringify(a.S) === JSON.stringify(b.S), 'deterministic: the same run twice gives the same state');
  const w = run({ seconds: 140, gh0: 30.0, ghPerSec: 0.05, tideFn: () => 0.5 });   /* 0.05 game hours a second: the due hour (32.5) is crossed at 50 s; the lead is 1.5 so the warning is at 20 s */
  ok(w.raises.length === 1, 'the storm warning is raised exactly once (' + w.raises.length + ')');
  ok(w.raises[0] && near(w.raises[0].gh, 32.5 - C.lead, 0.06) && w.raises[0].early <= C.lead + 1e-9, 'it is raised at lead hours before the storm is due (at gh ' + (w.raises[0] && w.raises[0].gh.toFixed(2)) + ', due 32.5)');
  ok(w.raises[0].gh < 32.5, 'earlier than hand play, which hears at gh >= 32.5');
  ok(w.S.mode === 'alert' && w.S.lamp === 'blink', 'afterwards it stays on alert with the blinking lamp');
  const p0 = a.S.post, p1 = w.S.post;
  ok(p1.lx < p0.lx - 1 && Math.hypot(w.S.x - p1.x, w.S.z - p1.z) <= C.arrive + 1e-6, 'on alert it walked up the beach to higher ground and stands there (post lx ' + p1.lx.toFixed(1) + ' against ' + p0.lx.toFixed(1) + ')');
  ok(w.maxStep <= C.speed + 1e-9 && w.headRate <= C.headTurn + 1e-9, 'the walk up the beach still obeys the speed and the head rate');
  const wy = frame.seaYaw + 0.6; const h = run({ seconds: 60, gh0: 31.5, weatherYaw: wy });
  ok(Math.abs(K.wrap(h.S.yaw + h.S.head - wy)) < 0.05, 'on alert the head ends up pointing at the weather (' + K.wrap(h.S.yaw + h.S.head - wy).toFixed(3) + ' rad off)');
  const st = run({ seconds: 60, gh0: 33, phaseFn: () => 'run' }); ok(st.S.mode === 'storm' && st.S.lamp === 'steady', 'while the storm is on: storm mode and a steady lamp');
  const wob = run({ seconds: 200, tideFn: t => 0.5 + 0.25 * Math.sin(t / 7) });
  ok(wob.posts.size <= 2, 'a tide that wobbles by a quarter metre does not make it pace (posts adopted: ' + wob.posts.size + ')');
  const slow = run({ seconds: 400, tideFn: t => 0.3 + 0.004 * t }); ok(slow.posts.size >= 2 && slow.posts.size <= 6 && slow.maxStep <= C.speed + 1e-9, 'a rising tide moves the post inland a few times and it follows on foot (' + slow.posts.size + ' posts)');
}
ok(K.hashI(7, 77) === K.hashI(7, 77) && K.hashI(7, 77) !== K.hashI(8, 77) && K.hashI(7, 77) >= 0 && K.hashI(7, 77) < 1, 'the seeded side of the weather is deterministic');

console.log('\n' + (bad ? bad + ' FAILED. ' : '') + (n - bad) + ' of ' + n + ' checks passed');
process.exitCode = bad ? 1 : 0;
