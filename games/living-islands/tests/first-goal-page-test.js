/* LEVEL 1 (&level=1), headless page test (chromium, software GL: slow, allow up to 25 minutes).
   Run: NODE_PATH=/opt/node22/lib/node_modules node games/living-islands/tests/first-goal-page-test.js
   With ?game=gift&level=1 (and &menu=1 so the yellow goal box exists to be checked) it plays the first goals with real clicks and holds and asserts, from page state:
   one visible instruction at each goal; the goal's target inside the viewport within 2 seconds of GAME time (software GL draws about 1 frame a second and the game clamps a frame to 0.1 s,
   so wall time is also recorded); the player's drag is not fought and gives them the camera until they tap the goal hint; the stalled robot is awake after the battery step; the first goals are done with the boat
   never moved; no row goal before the shore goals; zero console errors. Then the flag OFF: the page is the old page, and gift-day-test.js still passes. */
import { launch, ROOT } from './shoot.js';
import { execSync } from 'node:child_process';
import path from 'node:path';
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const { browser, ctx } = await launch();
const NOISE = /GL Driver|GPU stall|ReadPixels/;
async function open(qs) {
  const p = await ctx.newPage(); p.setDefaultTimeout(180000); await p.setViewportSize({ width: 900, height: 620 }); const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !NOISE.test(m.text())) errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('file://' + ROOT + '/islands_look.html' + qs);
  await p.waitForFunction(() => window.__li && window.__li.ready && window.__liFrames > 2, null, { timeout: 900000 });
  await p.waitForFunction(() => window.__gift && window.__gift.spots(), null, { timeout: 300000 });
  await p.waitForFunction(() => __li.campstart.rt().ready(), null, { timeout: 300000 });
  return { p, errs };
}
const lvl = p => p.evaluate(() => __gift.level());
/* every element of the page that can carry an instruction, as the player sees it */
const shown = p => p.evaluate(() => {
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > .05; };
  const out = [];
  const hint = document.getElementById('gd-hint'); if (hint && vis(hint) && hint.textContent.trim()) out.push({ el: 'hint', text: hint.textContent.trim() });
  const toast = document.getElementById('gd-toast'); if (toast && toast.classList.contains('on') && toast.getBoundingClientRect().width > 0 && toast.textContent.trim()) out.push({ el: 'toast', text: toast.textContent.trim() });
  const chip = document.getElementById('mn-goal'); if (chip && vis(chip)) out.push({ el: 'goalbox', text: chip.textContent.trim() });
  return { out, chipExists: !!chip, hintText: hint ? hint.textContent.trim() : null };
});
async function waitGoal(p, id, ms = 600000) {
  await p.waitForFunction(i => { const l = __gift.level(); return l && l.goal && l.goal.id === i; }, id, { timeout: ms, polling: 200 });
}
/* at a goal: one instruction on screen, and the target inside the view within 2 s of game time */
async function checkGoal(p, id, label) {
  await waitGoal(p, id); const t0 = Date.now(); let first = null, rec = null;
  for (let k = 0; k < 600; k++) { const l = await lvl(p); if (l.goal && l.goal.id === id && l.inView) { first = l; break; } await p.waitForTimeout(150); }
  const wall = Date.now() - t0;
  await p.waitForTimeout(300); first = await lvl(p);
  ok(!!first && first.firstIn !== null && first.firstIn <= 2.0, label + ': the target was inside the view ' + (first && first.firstIn !== null ? first.firstIn.toFixed(2) : 'never') + ' s (game time) after the goal appeared (' + (wall / 1000).toFixed(1) + ' s of wall time under software GL)');
  await p.waitForTimeout(700); const sh = await shown(p), l = await lvl(p);
  ok(sh.out.length === 1 && sh.out[0].text === l.goal.text, label + ': exactly one instruction is on screen: ' + JSON.stringify(sh.out));
  ok(!sh.out.some(o => o.el === 'goalbox'), label + ': the yellow goal box is not a second place to read it (menu goal box exists: ' + sh.chipExists + ')');
  return l;
}
async function tapTarget(p, id) {
  for (let k = 0; k < 6; k++) {
    let t = null, prev = null, calm = 0;
    for (let q = 0; q < 40; q++) { t = await p.evaluate(i => __gift.targets().find(x => x.id === i) || null, id); if (t && prev && Math.hypot(t.x - prev.x, t.y - prev.y) < 2) { if (++calm >= 2) break; } else calm = 0; prev = t; await p.waitForTimeout(250); }
    if (!t) { await p.waitForTimeout(500); continue; }
    await p.mouse.click(t.x, t.y); await p.waitForTimeout(500); return true;
  }
  return false;
}
const clickCard = (p, txt) => p.evaluate(t => __gift.clickBtn(t), txt);

/* ============ 1. the flag ON ============ */
const { p, errs } = await open('?game=gift&level=1&menu=1&q=high&ui=0&seed=1122');
const boat0 = await p.evaluate(() => { const b = LI_BOAT_DRIVE.page.state(); return { x: b.b.x, z: b.b.z, mode: b.mode }; });
const seq = []; const poll = setInterval(async () => { try { const l = await p.evaluate(() => { const l = __gift.level(); return l && l.goal ? l.goal.id : null; }); if (l && seq[seq.length - 1] !== l) seq.push(l); } catch (e) { /* page busy */ } }, 400);

let l = await checkGoal(p, 'spares', 'goal 1 (the crate)');
await p.evaluate(() => __gift.say('Slow down. The boat is full.', 8000)); await p.waitForTimeout(400);
let tt = await shown(p);
await p.evaluate(() => document.getElementById('gd-toast').classList.remove('on'));
await p.evaluate(() => __gift.say('A gull sits on the roof.', 6000)); await p.waitForTimeout(400);
tt = await shown(p); ok(!tt.out.some(o => /gull/.test(o.text)) && (await lvl(p)).queued === 'A gull sits on the roof.', 'an ordinary message is held, not shown, and kept (latest only)');
/* the crew comes with level one: once the goal has been seen, the camera goes to the robots doing the first job, large enough to read. A tap on the goal hint brings the goal back. */
await p.waitForFunction(() => { const l = __gift.level(); return l.show && l.show.step === 'work' && !l.glide; }, null, { timeout: 600000, polling: 300 }).catch(async () => console.log('DIAG ' + JSON.stringify(await lvl(p))));
const sw = await lvl(p);
ok(!!sw.show && sw.show.step === 'work' && !!sw.work && sw.robotFrac >= 0.08, 'the opening shows the robots at work: the camera is on them and a robot is ' + (sw.robotFrac * 100).toFixed(1) + ' percent of the screen height (at least 8)');
await p.click('#gd-hint');
await p.waitForFunction(() => __gift.level().inView && !__gift.level().glide, null, { timeout: 120000, polling: 300 }).catch(async () => console.log('DIAG ' + JSON.stringify(await lvl(p))));
const sb = await lvl(p);
ok(sb.inView && sb.show.done, 'a tap on the goal hint brought the crate back into view and ended the show');
ok(await tapTarget(p, 'spares'), 'tapped the spares crate'); await p.waitForTimeout(800);
ok(await clickCard(p, 'Open it'), 'pressed "Open it"');

l = await checkGoal(p, 'robot', 'goal 2 (the stalled robot)');
const fi = await p.evaluate(() => __gift.state().fault.findIndex(Boolean));
ok(fi >= 0, 'the stalled robot is carrier ' + (fi + 1));
ok(await tapTarget(p, 'bot' + fi), 'tapped the stalled robot'); await p.waitForTimeout(600);
ok(await clickCard(p, 'Fit a battery'), 'pressed "Fit a battery"');

l = await checkGoal(p, 'post', 'goal 3 (the charging post)');
ok((await p.evaluate(() => __gift.fitState())) !== null, 'the fit is under way (the game has the robot and the kit)');
/* the camera stays with it: the post is still the goal and still in view a few seconds later (it did not leave for the boat) */
await p.waitForTimeout(5000); l = await lvl(p);
ok(l.goal.id === 'post' && l.inView, 'the camera stayed on the post: goal "' + l.goal.id + '", in view ' + l.inView);
await p.evaluate(() => __gift.handHold('fitpost', 10));
await p.waitForFunction(i => __gift.state().fault[i] === null && __gift.state().robots[i] === true, fi, { timeout: 300000, polling: 300 });
const woke = await p.evaluate(i => { const b = __li.campstart.rt().sim().robots[i]; return { off: b.off, fault: b.fault, st: b.state, s: __gift.state() }; }, fi);
ok(woke.off === false && !woke.fault && woke.s.robots[fi] === true && !!(woke.s.jobs || [])[fi], 'the stalled robot is awake and has an order (' + (woke.s.jobs || [])[fi] + '), state ' + woke.st);
await p.waitForFunction(i => { const b = __li.campstart.rt().sim().robots[i]; return b.state !== 'bay'; }, fi, { timeout: 300000, polling: 400 });
ok(true, 'the robot left its bay and went to work');
ok((await p.evaluate(() => __gift.stage())) === 'dock', 'the battery step did not need the boat (still the dock stage)');

/* goal 4: the plank on the beach. A drag by the player is not fought: the camera is theirs until they tap the goal hint. */
l = await checkGoal(p, 'plank', 'goal 4 (the plank on the beach)');
const plank0 = await p.evaluate(() => { const l = __gift.level(); return { i: l.plankI, planks: __gift.state().stock.planks }; });
ok(plank0.i >= 0, 'a real wood pile on the shore (work site ' + plank0.i + ') is the first plank');
await p.mouse.move(450, 300); await p.mouse.down(); await p.mouse.move(470, 310, { steps: 3 }); await p.mouse.up();
await p.evaluate(() => { const t = __gift.level().goal.target; __li.setView({ tx: t.x + 70, tz: t.z + 70, dist: 30, phi: .7, theta: .6 }); });   /* the player pans away */
await p.waitForTimeout(1500);
let a = await lvl(p);
/* the page logs each glide and each touch with a time (seconds): none between the player's last touch and 3.8 s later, and no re-centre at all until the goal hint is tapped */
const tl = a.log.map(x => { const m = /^([\d.]+) (\w+)/.exec(x); return { t: +m[1], k: m[2] }; }), tu = tl.filter(x => x.k === 'user').pop().t;
ok(tl.filter(x => x.k === 'glide' && x.t > tu && x.t < tu + 3.8).length === 0, 'the player has panned away: no glide in the 3.8 s after their touch (the game does not fight them)');
/* a drag gives the player the camera for good: 6 s later it has still not come back. A tap on the goal hint brings it back. */
await p.waitForTimeout(6000);
const kept = await lvl(p), tlk = kept.log.map(x => { const m = /^([\d.]+) (\w+)/.exec(x); return { t: +m[1], k: m[2] }; });
await p.click('#gd-hint');
await p.waitForFunction(() => __gift.level().inView, null, { timeout: 120000, polling: 300 }).catch(async () => console.log('DIAG ' + JSON.stringify(await lvl(p))));
a = await lvl(p); const tl2 = a.log.map(x => { const m = /^([\d.]+) (\w+)/.exec(x); return { t: +m[1], k: m[2] }; }), th = (tl2.filter(x => x.k === 'hint').pop() || { t: 1e9 }).t, after = tl2.filter(x => x.k === 'glide' && x.t > tu);
const dragC = { ownKept: kept.own === true, goalStillOut: !kept.inView, noGlideWhileOwned: tlk.filter(x => x.k === 'glide' && x.t > tu).length === 0, backInView: a.inView, ownGivenBack: a.own === false, glideAfterHintTap: after.length >= 1 && after[0].t >= th };   /* each part by name: none of them reads the wall clock (the 6 s wait only gives a wrong re-centre time to happen) */
ok(Object.values(dragC).every(Boolean), 'the drag gave the player the camera for good and a tap on the goal hint brought it back to the plank: ' + JSON.stringify(dragC));
const hand = await p.evaluate(id => __gift.handHold('litter' + id, 20), plank0.i);
ok(hand.ok && hand.got >= 1, 'picked the plank up by hand (the existing hold): +' + hand.got);
const plank1 = await p.evaluate(() => __gift.level());
ok(plank1.plankGot === true, 'the game knows the plank is picked up (the dock build may use planks from the stock, so the count is not compared)');

/* goal 5: only now the boat */
await waitGoal(p, 'row'); clearInterval(poll);
ok(seq.join(',') === 'spares,robot,post,plank,row', 'the goals came in this order: ' + seq.join(' > '));
const boat1 = await p.evaluate(() => { const b = LI_BOAT_DRIVE.page.state(); return { x: b.b.x, z: b.b.z, mode: b.mode, avail: b.avail }; });
ok(Math.hypot(boat1.x - boat0.x, boat1.z - boat0.z) < 0.01 && boat1.mode === 'idle', 'the boat never moved through the first four goals (moved ' + Math.hypot(boat1.x - boat0.x, boat1.z - boat0.z).toFixed(3) + ' m, mode ' + boat1.mode + ')');
const tgt = await p.evaluate(() => __gift.targets().some(t => t.id === 'boat'));
ok(boat1.avail && tgt, 'the boat is still usable (it can be tapped)');
const sh = await shown(p); ok(sh.out.length === 1, 'goal 5 (the boat): exactly one instruction on screen: ' + JSON.stringify(sh.out));
ok(errs.length === 0, 'flag on: zero console errors' + (errs.length ? ' ' + errs.slice(0, 3).join(' | ') : ''));
const gerr = await p.evaluate(() => __gift.err()); ok(gerr.length === 0, 'flag on: no errors inside the game layer ' + JSON.stringify(gerr.slice(0, 3)));
await p.close();

/* ============ 1b. q=low: two robots, the fault must still be fixable ============ */
{
  const { p: q, errs: e3 } = await open('?game=gift&level=1&q=low&ui=0&seed=1122');
  await checkGoal(q, 'spares', 'q=low goal 1'); ok(await tapTarget(q, 'spares'), 'q=low: tapped the crate'); await q.waitForTimeout(800); await clickCard(q, 'Open it');
  const f = await checkGoal(q, 'robot', 'q=low goal 2'); const fi2 = await q.evaluate(() => __gift.state().fault.findIndex(Boolean));
  ok(fi2 >= 0 && f.goal.target !== null, 'q=low: the stalled robot is carrier ' + (fi2 + 1) + ' and the goal has a target');
  ok(await tapTarget(q, 'bot' + fi2), 'q=low: tapped the stalled robot'); await q.waitForTimeout(600); ok(await clickCard(q, 'Fit a battery'), 'q=low: pressed "Fit a battery"');
  await checkGoal(q, 'post', 'q=low goal 3'); await q.evaluate(() => __gift.handHold('fitpost', 10));
  await q.waitForFunction(i => __gift.state().fault[i] === null && __gift.state().robots[i] === true, fi2, { timeout: 300000, polling: 300 });
  await waitGoal(q, 'plank'); ok(true, 'q=low: the robot is awake and the goal moved on to the plank');
  ok(e3.length === 0, 'q=low: zero console errors' + (e3.length ? ' ' + e3[0] : '')); await q.close();
}

/* ============ 2. the flag OFF: the old page ============ */
{
  const { p: q, errs: e2 } = await open('?game=gift&menu=1&q=high&ui=0&seed=1122');
  await q.waitForTimeout(2500);
  const r = await q.evaluate(() => ({ lvl: __gift.level(), hint: document.getElementById('gd-hint').textContent.trim(), chip: (document.getElementById('mn-goal') || {}).textContent || null, chipShown: !!document.getElementById('mn-goal') && getComputedStyle(document.getElementById('mn-goal')).display !== 'none', boat: LI_BOAT_DRIVE.page.state().mode }));
  ok(r.lvl === null && /spares crate/i.test(r.hint) && r.chipShown && r.boat === 'drive', 'flag off: no level layer, the old hint "' + r.hint + '", the goal box still shows ("' + r.chip + '"), the boat in drive mode');
  ok(e2.length === 0, 'flag off: zero console errors' + (e2.length ? ' ' + e2[0] : ''));
  await q.close();
}
let g = '';
try { g = execSync('node ' + path.join(ROOT, 'tests/gift-day-test.js'), { encoding: 'utf8', timeout: 600000 }); } catch (e) { g = String(e.stdout || '') + 'EXIT ' + e.status; }
ok(/115 of 115 checks passed/.test(g), 'flag off: the existing gift-day test still passes (' + (g.trim().split('\n').pop()) + ')');
await browser.close();
console.log(n - fails + ' of ' + n + ' passed');
process.exit(fails ? 1 : 0);
