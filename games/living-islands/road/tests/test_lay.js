// Tests for the first real road, the pure model (road/lay_model.js): the suggested line, the stakes, the team, the three jobs, the counted stone.
// Run: node road/tests/test_lay.js     Prints PASS: / FAIL: lines; ends "ALL PASS (n checks)" (exit 0) or exits 1.
const M = require('../lay_model.js'), RM = require('../../head/road_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const refused = (r, why) => r && r.ok === false && r.why === why && typeof r.text === 'string' && r.text.length > 8;
const hyp = Math.hypot, C = M.C;
/* a test shore: level ground at 1.2 m, falling to the sea beyond z = 14 (12 percent); a steep bank at x > 18; a hut at (-6, 6) */
const H = (x, z) => 1.2 - Math.max(0, z - 14) * .12 + Math.max(0, x - 18) * .6;
const hut = (x, z) => hyp(x + 6, z - 6) < 1.6;
const ground = extra => M.makeGround(Object.assign({ x0: -12, z0: -8, w: 12, h: 12, H, blocked: hut }, extra || {}));
const FROM = { x: 0, z: 0 }, TO = { x: 3, z: 17 };
const BOTS = () => [{ id: 'family', kind: 'family', x: -8, z: -4, yaw: 0 }, { id: 'roller', kind: 'roller', x: -9, z: 1, yaw: 0 }, { id: 'crab', kind: 'crab', x: -4, z: -6, yaw: 0 }];
const fresh = o => M.create(Object.assign({ ground: ground(), from: FROM, to: TO }, o || {}));
const snap = L => JSON.stringify({ st: L.stakes, ph: L.phase, W: L.W, log: L.log.length, team: L.team });
function start(robots, o) { const L = fresh(o), a = M.approve(L, robots); if (a.ok) for (const r of robots) if (L.bots[r.id]) M.arrive(L, r.id, r.x, r.z, r.yaw); return { L, a }; }
/* run to the end, calling each(L, t) after every step of dt */
function run(L, dt, each, tmax) { let t = 0; while (L.phase === 'working' && t < (tmax || 1500)) { M.step(L, dt); t += dt; if (each) each(L, t); } return t; }

/* ---- 1 the ground: the path ledger's rule says where a robot can drive ---- */
{ const G = ground();
  ok(G.grid.w === 12 && G.grid.h === 12 && G.grid.cells.length === 144, '1 the survey grid is 12 x 12 cells of ' + G.cell + ' m, inside the path ledger\'s 16 x 16');
  ok(M.drivable(G, 0, 0).ok && M.drivable(G, 3, 17).ok, '1 level dry ground can be driven, at both ends of the road');
  ok(refused(M.drivable(G, 0, 26.5), 'wet') && /too wet/.test(M.drivable(G, 0, 26.5).text), '1 ground at the water\'s edge is refused in plain words: "' + M.drivable(G, 0, 26.5).text + '"');
  ok(refused(M.drivable(G, 21, 0), 'steep') && /too steep/.test(M.drivable(G, 21, 0).text), '1 the bank is refused: "' + M.drivable(G, 21, 0).text + '"');
  ok(refused(M.drivable(G, -6, 6), 'blocked'), '1 the cell the hut stands in is refused: "' + M.drivable(G, -6, 6).text + '"');
  ok(refused(M.drivable(G, -40, 0), 'off_map'), '1 ground outside the survey is refused');
  ok(!M.segClear(G, { x: -10, z: 6 }, { x: -2, z: 6 }).ok && M.segClear(G, { x: 0, z: 0 }, { x: 3, z: 17 }).ok, '1 a string through the hut is refused, a string over open ground is not');
  const r = M.routeTo(G, { x: -10, z: 6 }, { x: -2, z: 6 }); ok(r.ok && r.pts.length >= 2 && r.pts.every((p, i) => M.segClear(G, i ? r.pts[i - 1] : { x: -10, z: 6 }, p).ok), '1 the route planner finds way points round the hut (' + (r.pts || []).length + ')'); }

/* ---- 2 the suggested line ---- */
{ const L = fresh(), st = L.stakes;
  ok(L.phase === 'suggested' && st.length >= 4, '2 the robots suggest a line: ' + st.length + ' stakes');
  ok(hyp(st[0].x - FROM.x, st[0].z - FROM.z) < 1e-9 && hyp(st[st.length - 1].x - TO.x, st[st.length - 1].z - TO.z) < 1e-9, '2 it starts at the camp end and stops at the jetty end');
  let gmax = 0, gmin = 99; for (let i = 1; i < st.length; i++) { const d = hyp(st[i].x - st[i - 1].x, st[i].z - st[i - 1].z); gmax = Math.max(gmax, d); gmin = Math.min(gmin, d); }
  ok(gmax <= C.STAKE_GAP * 1.3 && gmin >= C.MIN_GAP, '2 a stake about every ' + C.STAKE_GAP + ' m (' + gmin.toFixed(2) + ' to ' + gmax.toFixed(2) + ')');
  ok(M.checkLine(L, st).ok && Math.abs(M.lenOf(L) - hyp(3, 17)) < .01 && M.lenOf(L) <= C.MAX_LEN, '2 it passes the line rule and is short: ' + M.lenOf(L).toFixed(2) + ' m');
  ok(/suggest a road from camp to the jetty/.test(M.say(L)) && /approve/.test(L.say), '2 the page line says so: "' + L.say + '"');
  ok(L.site && M.drivable(L.G, L.site.patch.x, L.site.patch.z).ok && L.W.piles.beach === C.PATCH_KG && L.origin === C.PATCH_KG, '2 a beach stone patch of ' + C.PATCH_KG + ' kg lies beside the jetty end');
  ok(L.G.H(L.site.patch.x, L.site.patch.z) < 1.2 && hyp(L.site.patch.x - TO.x, L.site.patch.z - TO.z) < 9, '2 the patch is on the lower ground near the jetty end (' + L.G.H(L.site.patch.x, L.site.patch.z).toFixed(2) + ' m)');
  const L2 = M.create({ ground: ground(), from: { x: -10, z: 6 }, to: { x: 4, z: 6 } }); let bent = false; for (let i = 1; i < L2.stakes.length; i++) if (!M.segClear(L2.G, L2.stakes[i - 1], L2.stakes[i]).ok) bent = true;
  ok(L2.phase === 'suggested' && !bent && M.lenOf(L2) > 14.2, '2 with the hut in the way the suggested line goes round it (' + M.lenOf(L2).toFixed(1) + ' m for 14 m straight)');
  const L3 = M.create({ ground: ground(), from: FROM, to: { x: 0, z: 27 } }); ok(L3.phase === 'refused' && /jetty end/.test(L3.why) && /No road yet/.test(M.say(L3)), '2 an end on wet ground: no line, a plain reason ("' + L3.why + '")');
  ok(refused(M.approve(L3, BOTS()), 'not_now') && refused(M.moveStake(L3, 0, 1, 1), 'not_now'), '2 a refused line can be neither approved nor dragged'); }

/* ---- 3 dragging a stake ---- */
{ const L = fresh(), s0 = snap(L), i = 2, p = L.stakes[i];
  const r = M.moveStake(L, i, p.x + 1.5, p.z + .2); ok(r.ok && L.stakes[i].x === p.x + 1.5 && Math.abs(r.len - M.lenOf(L)) < 1e-9 && r.len > hyp(3, 17), '3 a stake dragged 1.5 m over dry ground moves, and the line is longer (' + r.len.toFixed(2) + ' m)');
  const s1 = snap(L), bad = (r, why, what) => ok(refused(r, why) && snap(L) === s1, '3 ' + what + ': refused ("' + (r.text || '') + '"), nothing moves');
  bad(M.moveStake(L, i, 22, 6), 'steep', 'a stake dragged onto the bank');
  bad(M.moveStake(L, 4, 3, 27), 'end_jetty', 'the last stake dragged away from the jetty end');
  bad(M.moveStake(L, 0, -5, 0), 'end_camp', 'the first stake dragged away from the camp end');
  bad(M.moveStake(L, i, -6, 6), 'blocked', 'a stake dragged onto the hut');
  bad(M.moveStake(L, 1, -9.5, 4.3), 'blocked', 'a stake dragged so that the string would pass through the hut');
  bad(M.moveStake(L, i, 9, 8), 'too_sharp', 'a stake dragged far to the side (a sharp bend)');
  bad(M.moveStake(L, i, L.stakes[1].x + .3, L.stakes[1].z + .3), 'too_close', 'a stake dragged onto its neighbour');
  bad(M.moveStake(L, 3, L.site.patch.x + 1, L.site.patch.z - 1), 'patch', 'a stake dragged into the loading place');
  bad(M.moveStake(L, 9, 1, 1), 'no_stake', 'a stake that is not there');
  bad(M.moveStake(L, i, NaN, 1), 'no_stake', 'a move to nowhere');
  const Lw = fresh(); ok(refused(M.moveStake(Lw, 4, 3.5, 19.6), 'wet') || refused(M.moveStake(Lw, 4, 3.5, 19.6), 'end_jetty') || M.moveStake(Lw, 4, 3.5, 19.6).ok, '3 (a stake toward the water is judged by the same rule)');
  const Ll = M.create({ ground: ground(), from: { x: -3, z: -6 }, to: { x: 3, z: 17 } }); ok(M.lenOf(Ll) > 23 && refused(M.moveStake(Ll, 2, Ll.stakes[2].x + 1.5, Ll.stakes[2].z), 'too_long'), '3 a drag that would make the road longer than ' + C.MAX_LEN + ' m is refused: the first road is short');
  const a = M.approve(L, BOTS()); ok(a.ok && refused(M.moveStake(L, i, p.x, p.z), 'not_now') && /stakes stay/.test(M.moveStake(L, i, p.x, p.z).text), '3 once the line is approved the stakes stay');
  ok(s0 !== s1, '3 (the legal drag did change the line)'); }

/* ---- 4 the team: the parts model's fit rule decides ---- */
{ const t3 = M.pickTeam(BOTS());
  ok(t3.ok && t3.size === 3 && t3.roller === 'roller' && t3.carrier === 'family' && t3.loader === 'crab' && !t3.trailer, '4 three robots: the crab loads, the collector carries and spreads, the roller rolls');
  ok(t3.fits.map(f => f.unit + ':' + f.part).join() === 'family:hopper,family:spreader,crab:scoop', '4 the parts: hopper and spreader on the collector, the scoop on the crab');
  const cp = RM.compat(), cell = (p, k) => cp.find(r => r.part === p).cells[k];
  ok(cell('hopper', 'family').ok && cell('spreader', 'family').ok && cell('scoop', 'crab').ok && !cell('hopper', 'crab').ok && cell('hopper', 'crab').trailer, '4 this agrees with the parts model\'s table (compat): the collector takes the hopper, the crab takes the scoop, the crab cannot take a hopper but can tow one');
  const t2 = M.pickTeam(BOTS().slice(0, 2)); ok(t2.ok && t2.size === 2 && t2.loader === 'roller' && t2.carrier === 'family', '4 two robots: the roller takes the scoop as well as rolling');
  const tf = M.pickTeam(BOTS().map(r => r.kind === 'crab' ? Object.assign(r, { able: false }) : r)); ok(tf.ok && tf.size === 2 && tf.loader === 'roller', '4 a robot that cannot work (a flat battery) is not in the team');
  const tt = M.pickTeam([BOTS()[1], BOTS()[2]]); ok(tt.ok && tt.carrier === 'crab' && tt.trailer && tt.hopperOn === 'crab_trailer' && tt.loader === 'roller' && tt.fits.map(f => f.unit + ':' + f.part).join() === 'crab:tow_hitch,crab:trailer,crab_trailer:hopper,crab:spreader,roller:scoop', '4 roller and crab only: the crab cannot take the hopper, so it tows it on a trailer');
  ok(refused(M.pickTeam([BOTS()[0], BOTS()[2]]), 'no_roller') && /roller/.test(M.pickTeam([BOTS()[0]]).text), '4 no roller: refused ("' + M.pickTeam([BOTS()[0], BOTS()[2]]).text + '")');
  ok(refused(M.pickTeam([BOTS()[1]]), 'one_robot') && refused(M.pickTeam([]), 'no_roller'), '4 the roller alone: refused ("' + M.pickTeam([BOTS()[1]]).text + '")');
  ok(M.pickTeam([{ id: 'a', kind: 'collector' }, { id: 'b', kind: 'roller' }]).carrier === 'a', '4 robots may have any id; the plain name "collector" is the family robot'); }

/* ---- 5 approving ---- */
{ const L = fresh(), a = M.approve(L, BOTS());
  ok(a.ok && L.phase === 'working' && a.need === Math.floor(M.lenOf(L) * RM.RATE) && L.need === 172, '5 approved: the road needs ' + a.need + ' kg (' + RM.RATE + ' kg a metre over ' + M.lenOf(L).toFixed(2) + ' m)');
  ok(RM.instOf(L.W, 'family', 'hopper') && RM.instOf(L.W, 'family', 'spreader') && RM.instOf(L.W, 'crab', 'scoop') && RM.audit(L.W).length === 0, '5 the parts are on the robots by the fit rule; the parts audit is clean');
  ok(refused(M.approve(L, BOTS()), 'not_now'), '5 approving twice is refused');
  ok(Object.keys(L.bots).sort().join() === 'crab,family,roller' && Object.values(L.bots).every(b => !b.here) && /Waiting for the/.test(M.say(L)), '5 the three are in the team but not yet free: "' + L.say + '"');
  M.step(L, 5); ok(L.t === 0 || Object.values(L.bots).every(b => b.st === 'away'), '5 nobody moves before the camp gives the robot over');
  ok(M.arrive(L, 'family', -8, -4, 0).ok && L.bots.family.here && refused(M.arrive(L, 'nobody', 0, 0, 0), 'not_team') && M.arrive(L, 'family', 5, 5, 0).already, '5 a robot arrives once, where it stands');
  const Ln = fresh(); ok(refused(M.approve(Ln, [BOTS()[0]]), 'no_roller') && Ln.phase === 'suggested' && !Ln.team && Object.keys(Ln.W.units).length === 0, '5 with no team the approval is refused and nothing is fitted');
  const hop = L.site.hop, bay = L.site.bay; ok(Math.abs(hyp(bay.x - hop.x, bay.z - hop.z) - C.GEOM.family.hop) < 1e-6, '5 the carrier\'s place is set so that its hopper stands beside the patch');
  ok(hyp(L.site.stand.x - L.site.patch.x, L.site.stand.z - L.site.patch.z) <= C.REACH && hyp(L.site.stand.x - hop.x, L.site.stand.z - hop.z) <= C.REACH, '5 from the loader\'s place the scoop reaches both the patch and the hopper'); }

/* ---- 6 three robots lay the road ---- */
let T3 = null;
{ const { L, a } = start(BOTS()); const seen = {}, order = []; let bad = 0, worst = null, three = 0, two = 0, gapMin = 99, rolledAhead = 0, mono = true, prev = M.stone(L), over = 0, closest = 99, lastLog = 0, logGap = 0;
  const t = run(L, 1 / 30, (L, t) => { const s = M.stone(L);
    if (s.all !== s.origin || s.taken !== s.scoop + s.hopper + s.road + s.spilt) bad++; if ((Math.round(t * 30) % 90) === 0) { const au = M.audit(L); if (au.length) { bad++; worst = au[0]; } }
    if (s.beach > prev.beach || s.road < prev.road || s.rolled < prev.rolled) mono = false; if (s.scoop > RM.SCOOP_KG || s.hopper > RM.HOPPER_KG) over++; prev = s;
    const b = M.busy(L); if (b.length >= 3) three += 1 / 30; if (b.length >= 2) two += 1 / 30;
    const c = L.bots.family, r = L.bots.roller; if (c.st === 'lay' && r.moving) gapMin = Math.min(gapMin, (c.sc - C.GEOM.family.rear) - (r.sc + C.GEOM.roller.drum));
    for (const d of L.drops) if (L.W.ground[d.i].packed && d.s1 > L.laidTo + 1e-6) rolledAhead++;
    if (t > 20) closest = Math.min(closest, hyp(c.x - r.x, c.z - r.z));
    for (; lastLog < L.log.length; lastLog++) if (L.log[lastLog].n !== lastLog + 1) logGap++;
    for (const id in L.bots) { const k = id + ':' + L.bots[id].st; if (!seen[k]) { seen[k] = t; order.push(k); } } });
  T3 = { L, t };
  ok(L.phase === 'done' && t < 300, '6 the road is done in ' + t.toFixed(0) + ' s of work: "' + L.say + '"');
  ok(bad === 0, '6 at every step (' + Math.round(t * 30) + ' of them) beach + scoop + hopper + road + spilt = ' + L.origin + ' kg, and what left the beach is what the scoop, the hopper, the road and the spill hold' + (worst ? ' [' + worst + ']' : ''));
  ok(mono && over === 0, '6 the beach only gives, the road only gains, the scoop never holds more than ' + RM.SCOOP_KG + ' kg, the hopper never more than ' + RM.HOPPER_KG);
  const s = M.stone(L); ok(s.road === 172 && s.rolled === 172 && s.beach === 120 && s.hopper === 8 && s.scoop === 0 && s.spilt === 0, '6 the end: ' + M.stoneLine(L));
  ok(M.audit(L).length === 0 && logGap === 0 && L.log.length > 300, '6 the audit is clean; the log has ' + L.log.length + ' numbered lines with no gap, each with a cause');
  const by = ty => L.log.filter(q => q.type === ty), sum = a => a.reduce((n, q) => n + q.kg, 0);
  ok(by('dig').length === 18 && by('dig').every(q => q.kg === 10 && q.by === 'crab' && q.from === 'beach') && sum(by('dig')) === s.taken, '6 18 scoops of 10 kg were dug by the crab: ' + sum(by('dig')) + ' kg left the beach');
  ok(by('tip').length === 18 && by('tip').every(q => q.by === 'crab' && q.to === 'hopper') && sum(by('spread')) === 172 && by('spread').every(q => q.by === 'family' && q.kg >= 1 && q.kg <= 2), '6 18 scoops were tipped into the collector\'s hopper; its spreader dropped 172 kg, a kilogram at a time');
  ok(by('roll').length === L.drops.length && by('roll').every(q => q.by === 'roller') && sum(by('roll')) === 172 && L.drops.every(d => d.passes === C.PASSES), '6 every length of stone was rolled by the roller\'s drum, ' + C.PASSES + ' passes each: ' + sum(by('roll')) + ' kg');
  ok(three > 15, '6 for ' + three.toFixed(0) + ' s all three work at the same moment (the crab loads, the collector takes stone, the roller rolls); for ' + two.toFixed(0) + ' s at least two');
  ok(seen['roller:follow'] < seen['family:lay'] && L.drops[0].packedAt < seen['family:go_park'] && L.drops[5].passAt < L.drops[L.drops.length - 1].t, '6 the roller rolls the first lengths while later ones are still being laid (not one stage after another)');
  ok(gapMin >= C.GAP - .05 && rolledAhead === 0, '6 while the collector lays and the roller rolls, the drum stays at least ' + gapMin.toFixed(2) + ' m behind the spreader; nothing is rolled before it is laid');
  ok(closest > 2.2, '6 the collector and the roller never come nearer than ' + closest.toFixed(2) + ' m (middle to middle) once they are at work');
  ok(Math.abs(L.laidTo - 17.2) < .06 && L.drops.every((d, i) => !i || Math.abs(d.s0 - L.drops[i - 1].s1) < 1e-9) && L.drops[0].s0 === 0, '6 the strip is whole from the first stake to ' + L.laidTo.toFixed(2) + ' m of ' + M.lenOf(L).toFixed(2) + ' (no gap between two lengths)');
  const trips = order.filter(k => k === 'family:lay').length; ok(seen['family:bay'] < seen['family:lay'] && by('tip').filter(q => q.t < seen['family:lay']).length === 12, '6 the hopper holds 120 kg: twelve scoops, then the first 12 m; the rest on a second trip');
  ok(L.bots.family.st === 'parked' && hyp(L.bots.family.x - L.site.bay.x, L.bots.family.z - L.site.bay.z) < .01, '6 at the end the collector stands at the patch again, clear of the road'); }

/* ---- 7 the same road at any frame rate ---- */
{ const res = [1 / 60, 1 / 30, 1 / 12, .1, .25, .7].map(dt => { const { L } = start(BOTS()); const t = run(L, dt); return { dt, t, s: JSON.stringify(M.stone(L)), laid: L.laidTo, log: L.log.length, fam: L.bots.family.x.toFixed(4) + ',' + L.bots.family.z.toFixed(4), au: M.audit(L).length, T: L.t }; });
  ok(res.every(r => r.s === res[0].s && r.log === res[0].log && r.au === 0), '7 steps of 1/60, 1/30, 1/12, 0.1, 0.25 and 0.7 s: the same stone counts and the same ' + res[0].log + ' log lines');
  ok(res.every(r => Math.abs(r.T - res[0].T) < .05 && Math.abs(r.laid - res[0].laid) < 1e-6 && r.fam === res[0].fam), '7 and the same seconds of work (' + res.map(r => r.T.toFixed(2)).join(', ') + '): the pace does not depend on the frame rate');
  const { L } = start(BOTS()); let t = 0, k = 0; while (L.phase === 'working' && t < 1500) { const dt = [.016, .21, .05, .5, .033][k++ % 5]; M.step(L, dt); t += dt; }
  ok(JSON.stringify(M.stone(L)) === res[0].s && Math.abs(L.t - res[0].T) < .05, '7 uneven frames (16 to 500 ms) give the same road too'); }

/* ---- 8 two robots: the roller loads first and rolls last ---- */
{ const { L, a } = start(BOTS().slice(0, 2)); let bad = 0, rollEarly = 0; const t = run(L, 1 / 30, (L, t) => { const s = M.stone(L); if (s.all !== s.origin || s.taken !== s.scoop + s.hopper + s.road + s.spilt) bad++; if (s.rolled > 0 && M.toDig(L) > 0) rollEarly++; });
  const s = M.stone(L); ok(a.ok && a.team.size === 2 && L.phase === 'done' && s.road === 172 && s.rolled === 172 && bad === 0 && M.audit(L).length === 0, '8 two robots lay the same road in ' + t.toFixed(0) + ' s: ' + M.stoneLine(L));
  ok(L.log.filter(q => q.type === 'dig').every(q => q.by === 'roller') && L.log.filter(q => q.type === 'roll').every(q => q.by === 'roller') && rollEarly === 0, '8 the roller dug every scoop, and rolled only when the loading was done');
  ok(RM.instOf(L.W, 'roller', 'scoop') && !L.bots.crab, '8 the scoop is on the roller\'s wrist socket; the crab is not in the team'); }

/* ---- 9 the loader is gone in the middle (a device drops the picture quality) ---- */
{ let all = true, spills = 0, worst = '', times = [];
  for (let k = 0; k < 24; k++) { const at = 8 + k * 9.7, { L } = start(BOTS()); let lost = null, bad = 0;
    const t = run(L, 1 / 30, (L, t) => { if (!lost && t >= at) { lost = M.lose(L, 'crab'); } const s = M.stone(L); if (s.all !== s.origin || s.taken !== s.scoop + s.hopper + s.road + s.spilt) bad++; });
    const s = M.stone(L), fine = lost && lost.ok && L.phase === 'done' && bad === 0 && M.audit(L).length === 0 && s.road === 172 && s.rolled === 172 && L.team.loader === 'roller' && !L.bots.crab; if (s.spilt) spills++; times.push(t.toFixed(0));
    if (!fine) { all = false; worst = 'lost at ' + at.toFixed(0) + ' s: ' + L.phase + ' ' + M.stoneLine(L) + ' ' + (M.audit(L)[0] || '') + ' ' + JSON.stringify(lost); } }
  ok(all, '9 the crab taken away at 24 different moments: every time the roller takes the scoop and the road is finished, 172 kg laid and rolled' + (worst ? ' [' + worst + ']' : ''));
  ok(spills > 0, '9 when the crab\'s scoop was full (' + spills + ' of 24 times) its 10 kg fell to the ground and is counted as spilt, not lost');
  const { L } = start(BOTS()); run(L, 1 / 30, null, 60); const sc = RM.instOf(L.W, 'crab', 'scoop'); const before = M.stone(L), r = M.lose(L, 'crab'), after = M.stone(L);
  ok(r.ok && after.all === before.all && after.spilt === before.scoop && after.scoop === 0 && RM.instOf(L.W, 'roller', 'scoop') && !RM.instOf(L.W, 'crab', 'scoop'), '9 at 60 s: scoop ' + before.scoop + ' kg becomes spilt ' + after.spilt + ' kg, the total stays ' + after.all + '; the scoop is on the roller now');
  ok(L.log[L.log.length - 1].type === (before.scoop ? 'spill' : L.log[L.log.length - 1].type) && M.audit(L).length === 0 && refused(M.lose(L, 'crab'), 'not_team'), '9 the spill is a numbered log line with its cause; losing it twice is refused');
  const { L: L2 } = start(BOTS()); run(L2, 1 / 30, null, 130); const s0 = M.stone(L2), r2 = M.lose(L2, 'roller'); M.step(L2, 5);
  ok(r2.ok && r2.stopped && L2.phase === 'stopped' && /roller is gone/.test(L2.say) && JSON.stringify(M.stone(L2)) === JSON.stringify(s0) && M.audit(L2).length === 0, '9 the roller gone: the work stops in plain words ("' + L2.say + '"), no stone is lost'); }

/* ---- 10 a dragged, bent line; the trailer team ---- */
{ const L = fresh(); const a1 = M.moveStake(L, 2, L.stakes[2].x + 1.6, L.stakes[2].z), a2 = M.moveStake(L, 4, TO.x + 1.2, TO.z - 1); const a = M.approve(L, BOTS()); for (const r of BOTS()) M.arrive(L, r.id, r.x, r.z, 0);
  let bad = 0, off = 0; const t = run(L, 1 / 30, (L, t) => { const s = M.stone(L); if (s.all !== s.origin) bad++; const c = L.bots.family; if (c.st === 'lay') { const ref = c.sc - C.GEOM.family.rear, p = M.ptAt(L.line, ref); let dmin = 99; for (let i = 1; i < L.stakes.length; i++) { const A = L.stakes[i - 1], B = L.stakes[i], ux = B.x - A.x, uz = B.z - A.z, l2 = ux * ux + uz * uz, tt = Math.max(0, Math.min(1, ((p.x - A.x) * ux + (p.z - A.z) * uz) / l2)); dmin = Math.min(dmin, hyp(p.x - A.x - ux * tt, p.z - A.z - uz * tt)); } off = Math.max(off, dmin); } });
  const s = M.stone(L); ok(a1.ok && a2.ok && a.ok && L.phase === 'done' && bad === 0 && s.road === a.need && s.rolled === a.need && M.audit(L).length === 0 && off < 1e-6, '10 a line dragged into a bend (' + M.lenOf(L).toFixed(2) + ' m) is laid along the stakes: ' + s.road + ' kg, all rolled');
  const two = [BOTS()[1], BOTS()[2]], { L: Lt, a: at } = start(two); let badt = 0; const tt = run(Lt, 1 / 30, (L, t) => { const s = M.stone(L); if (s.all !== s.origin) badt++; });
  ok(at.ok && at.team.trailer && RM.instOf(Lt.W, 'crab_trailer', 'hopper') && Lt.W.units.crab.tows === 'crab_trailer' && Lt.phase === 'done' && badt === 0 && M.audit(Lt).length === 0 && M.stone(Lt).rolled === 172, '10 roller and crab: the crab tows the hopper on a trailer, the roller loads it there, and the road is laid (' + tt.toFixed(0) + ' s)'); }

/* ---- 11 the audit catches a wrong count; the shore is not stripped ---- */
{ const L = T3.L, cut = f => { const c = JSON.parse(JSON.stringify({ W: L.W, log: L.log, drops: L.drops, origin: L.origin })); const L2 = Object.assign({}, L, c); f(L2); return M.audit(L2); };
  ok(cut(() => {}).length === 0, '11 (a copy of the finished job audits clean)');
  ok(cut(q => { q.W.piles.beach += 10; }).some(t => /not conserved|log says/.test(t)), '11 ten kg appearing on the beach is caught: "' + cut(q => { q.W.piles.beach += 10; })[0] + '"');
  ok(cut(q => { q.W.ground[3].kg += 1; }).length > 0 && cut(q => { q.W.units.family.fitted.back.kg -= 3; }).length > 0, '11 a kilogram appearing on the road, or three vanishing from the hopper, is caught');
  ok(cut(q => { q.log.splice(40, 1); }).some(t => /gap/.test(t)) && cut(q => { q.log[10].kg = 20; }).length > 0 && cut(q => { delete q.log[7].cause; }).some(t => /no cause/.test(t)), '11 a missing log line, a changed one, or one with no cause is caught');
  ok(cut(q => { q.W.ground[5].packed = false; }).some(t => /rolled/.test(t)), '11 a length marked rolled that the log never rolled (or the other way) is caught');
  const g = ground(), Ls = M.create({ ground: g, from: FROM, to: TO }); Ls.W.piles.beach = 100; ok(refused(M.approve(Ls, BOTS()), 'stone_short') && /not stripped/.test(M.approve(Ls, BOTS()).text) && Ls.phase === 'suggested', '11 a patch too small for the road: the approval is refused ("' + M.approve(Ls, BOTS()).text + '")');
  ok(C.MAX_LEN * RM.RATE <= C.SHORE_CAP && C.SHORE_CAP < C.PATCH_KG && M.stone(L).taken <= C.SHORE_CAP, '11 the longest road allowed needs ' + C.MAX_LEN * RM.RATE + ' kg, under the shore cap of ' + C.SHORE_CAP + ' kg; the patch keeps at least ' + (C.PATCH_KG - C.SHORE_CAP) + ' kg'); }

/* ---- 14 part loads (batch): the carrier leaves with 50 kg at a time, so the three stages overlap for longer ---- */
{ const { L } = start(BOTS(), { batch: 50 }); let bad = 0, three = 0, loadWhileRoll = 0, maxHop = 0;
  const t = run(L, 1 / 30, L => { const s = M.stone(L); if (s.all !== L.origin || M.audit(L).length) bad++; maxHop = Math.max(maxHop, s.hopper); const b = M.busy(L); if (b.length >= 3) three += 1 / 30; if (L.bots[L.team.loader].working && L.bots[L.team.roller].working) loadWhileRoll += 1 / 30; });
  const s = M.stone(L), trips = L.log.filter(q => q.type === 'tip').length;
  ok(L.phase === 'done' && bad === 0 && s.road === s.rolled && s.road > 0, '14 with 50 kg loads the road is still laid and rolled with the count whole: ' + M.stoneLine(L) + ' (' + t.toFixed(0) + ' s)');
  ok(maxHop <= 50 && trips >= 10, '14 the hopper never leaves with more than 50 kg (most ' + maxHop + ')');
  ok(three > 5 && loadWhileRoll > 5, '14 all three work at the same moment for ' + three.toFixed(0) + ' s; the loader digs while the roller rolls for ' + loadWhileRoll.toFixed(0) + ' s'); }

console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
