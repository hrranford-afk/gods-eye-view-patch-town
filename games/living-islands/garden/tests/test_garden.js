// Tests for the first garden plot, the pure model (garden/garden_model.js): the parts rule, the five steps, the counted seed and water, growth by time and water, save and load.
// Run: node garden/tests/test_garden.js     Prints PASS: / FAIL: lines; ends "ALL PASS (n checks)" (exit 0) or exits 1.
const M = require('../garden_model.js'), RM = require('../../head/road_model.js');
process.on('uncaughtException', e => { console.log('FAIL: the test crashed: ' + (e && e.stack)); process.exit(1); });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS: ' : 'FAIL: ') + m); if (!c) fails++; };
const refused = (r, why) => r && r.ok === false && r.why === why && typeof r.text === 'string' && r.text.length > 8;
const C = M.C, hyp = Math.hypot;
const BOTS = () => [{ id: 'family', kind: 'family', x: -6, z: -3, yaw: 1 }, { id: 'roller', kind: 'roller', x: -9, z: 1, yaw: 0 }];
const fresh = o => M.create(Object.assign({ x: 2, z: 3, yaw: .4 }, o || {}));
function start(o, bots) { const G = fresh(o), a = M.approve(G, bots || BOTS()); if (a.ok) M.arrive(G, G.bot.x, G.bot.z, G.bot.yaw); return { G, a }; }
/* run until f(G) or tmax seconds, calling each(G) after every step */
function run(G, f, dt, each, tmax) { let t = 0; dt = dt || 1 / 30; while (!f(G) && t < (tmax || 900)) { M.step(G, dt); t += dt; if (each) each(G, t); } return t; }
const tended = G => G.phase === 'tending' && !G.tasks.length;
const sumOk = G => { const w = M.water(G), s = M.seeds(G); return w.all === w.filled && s.corn.all === s.corn.origin && s.flower.all === s.flower.origin && M.audit(G).length === 0; };

/* ---- 1 the parts: two mount sizes, the same fit rule and plain words as the road parts ---- */
{ const P = RM.PARTS;
  ok(P.water_tank && P.water_tank.size === 'large' && P.stake_reel.size === 'small' && P.soil_tiller.size === 'small' && P.seed_drill.size === 'small' && P.spray_head.size === 'small', '1 the garden parts are in the parts table: tank large; reel, tiller, drill and spray head small');
  ok(P.hopper && P.spreader && P.tow_hitch && Object.keys(M.PARTS).length === 5, '1 the road parts are still there beside them');
  ok(M.PARTS.water_tank.price === 180 && M.PARTS.soil_tiller.price === 65 && M.PARTS.stake_reel.price === 28, '1 prices from the catalogue drawing: tank 180, tiller 65, reel 28');
  const W = RM.create(); RM.addRobot(W, 'c', 'family'); RM.addRobot(W, 'k', 'crab'); RM.addRobot(W, 'r', 'roller');
  ok(RM.canFit(W, 'c', 'back', 'water_tank').ok && RM.canFit(W, 'r', 'back', 'water_tank').ok, '1 the collector and the roller take the tank on a large mount');
  const a = RM.canFit(W, 'c', 'wrist', 'water_tank'); ok(refused(a, 'wrong_size') && /large mount/.test(a.text), '1 the tank on a small wrist socket is refused: "' + a.text + '"');
  const b = RM.canFit(W, 'c', 'back', 'soil_tiller'); ok(refused(b, 'wrong_size') && /small mount/.test(b.text), '1 the tiller on a large mount is refused: "' + b.text + '"');
  const k = RM.place(W, 'k', 'water_tank'); ok(refused(k, 'too_heavy') && /tow it on a trailer/.test(k.text), '1 the crab cannot take the tank: "' + k.text + '"');
  ok(RM.fit(W, 'c', 'wrist', 'soil_tiller').ok && refused(RM.canFit(W, 'c', 'wrist', 'seed_drill'), 'mount_taken'), '1 the wrist takes one tool at a time: "' + RM.canFit(W, 'c', 'wrist', 'seed_drill').text + '"');
  const pc = M.tankPlan('family'), pk = M.tankPlan('crab'), pr = M.tankPlan('roller');
  ok(pc.ok && !pc.trailer && pc.tankOn === 'r' && pc.mount === 'back', '1 plan for the collector: the tank rides on its chassis socket');
  ok(pk.ok && pk.trailer && pk.mount === 'bed' && /too heavy for the crab/.test(pk.refusedOnRobot), '1 plan for the crab: a tow hitch and the water trailer (refused on the robot: "' + pk.refusedOnRobot + '")');
  ok(pr.ok && !pr.trailer, '1 plan for the roller: on its back deck');
  const row = RM.compat().find(r => r.id === 'water_tank' || r.part === 'water_tank' || r.name === 'Water tank'); ok(!!row, '1 the compatibility table lists the water tank'); }

/* ---- 2 the plot: where it may lie ---- */
{ const flat = { ok: () => ({ ok: true }) }, wet = { ok: (x, z) => z > 4 ? { ok: false, text: 'too wet' } : { ok: true } };
  ok(M.checkPlot(flat, { x: 0, z: 0, yaw: 0 }).ok, '2 a plot on open ground is allowed');
  const r = M.checkPlot(wet, { x: 0, z: 2, yaw: 0 }); ok(!r.ok && /too wet/.test(r.text), '2 a plot whose lane runs into wet ground is refused: "' + r.text + '"');
  const G = M.create({ x: 0, z: 2, yaw: 0, ground: wet }); ok(G.phase === 'refused' && refused(M.approve(G, BOTS()), 'not_now') && /No plot here/.test(M.say(G)), '2 a refused plot cannot be approved: "' + M.say(G) + '"');
  const c = M.corners({ x: 0, z: 0, yaw: 0 }); ok(c.length === 4 && Math.abs(hyp(c[1].x - c[0].x, c[1].z - c[0].z) - 3.5) < 1e-9 && Math.abs(hyp(c[2].x - c[1].x, c[2].z - c[1].z) - 1.55) < 1e-9, '2 four corner stakes: 3.5 m by 1.55 m');
  const p = M.at({ x: 1, z: 1, yaw: Math.PI / 2 }, 2, 1); ok(Math.abs(p.x - 3) < 1e-9 && Math.abs(p.z - 0) < 1e-9, '2 along the rows is forward, the rows lie to the right of the lane'); }

/* ---- 3 the start: counts, the suggestion, the approval ---- */
{ const G = fresh(); const s = M.seeds(G), w = M.water(G);
  ok(G.phase === 'suggested' && /suggested/.test(M.say(G)) && /corn/.test(M.say(G)) && /flowers/.test(M.say(G)), '3 a new plot is a suggestion: "' + M.say(G) + '"');
  ok(s.corn.box === 8 && s.flower.box === 8 && s.corn.ground === 0 && w.tank === 120000 && w.filled === 120000 && w.soil === 0 && M.audit(G).length === 0, '3 the box holds 8 corn and 8 flower seeds, the tank 120 litres');
  ok(M.step(G, 5) === 'suggested' && G.t === 0 && G.clock === C.START_H, '3 nothing moves and no time passes before the approval');
  ok(refused(M.skipToMorning(G), 'not_now'), '3 "next morning" is refused before anything is sown: "' + M.skipToMorning(G).text + '"');
  ok(refused(M.approve(G, []), 'no_robot') && refused(M.approve(G, [{ id: 'family', kind: 'family', able: false }]), 'no_robot') && G.phase === 'suggested', '3 no robot, or only a broken one: refused, nothing changed');
  const a = M.approve(G, BOTS()); ok(a.ok && a.robot === 'family' && !a.trailer && G.team.tankOn === 'family' && G.phase === 'working', '3 approved: the collector takes the job, the tank on its back');
  ok(RM.fittedOf(G.W, 'family').some(f => f.part === 'water_tank' && f.mount === 'back'), '3 the parts world has the tank fitted on the chassis socket');
  ok(refused(M.approve(G, BOTS()), 'not_now'), '3 a second approval is refused');
  const G2 = fresh(), a2 = M.approve(G2, [{ id: 'crab', kind: 'crab' }]); ok(a2.ok && a2.trailer === 'crab_trailer' && G2.W.units.crab.tows === 'crab_trailer' && RM.fittedOf(G2.W, 'crab_trailer')[0].part === 'water_tank', '3 a crab alone tows the tank on a trailer (hitch, trailer, tank on its bed)');
  const G3 = fresh(), a3 = M.approve(G3, [{ id: 'crab', kind: 'crab' }, { id: 'roller', kind: 'roller' }]); ok(a3.ok && a3.robot === 'roller' && !a3.trailer, '3 a robot that carries the tank itself is asked before one that must tow'); }

/* ---- 4 the acts refuse in plain words and change nothing ---- */
{ const { G } = start(); const snap = () => JSON.stringify([G.rows, G.seed, G.water, G.stakes]);
  let s0 = snap();
  ok(refused(M.till(G, 0, 0), 'no_tiller') && refused(M.sow(G, 0, 0), 'no_drill') && refused(M.connectHose(G), 'no_spray') && refused(M.stake(G, 0), 'no_reel') && snap() === s0, '4 with no tool on the wrist nothing can be done');
  M.setTool(G, 'soil_tiller'); const r1 = M.till(G, 0, 0); ok(refused(r1, 'not_marked') && snap() === s0, '4 tilling an unmarked row is refused: "' + r1.text + '"');
  M.setTool(G, 'stake_reel'); ok(refused(M.mark(G, 0, 0), 'no_stake'), '4 string before the first stake is refused');
  ok(M.stake(G, 0).ok && M.mark(G, 0, 0).ok && M.stake(G, 0).ok && refused(M.stake(G, 0), 'staked') && G.stakes.reel === 2 && G.stakes.ground === 2, '4 a row takes two stakes, no more; reel 2, ground 2');
  M.setTool(G, 'seed_drill'); s0 = snap(); const r2 = M.sow(G, 0, 0); ok(refused(r2, 'not_tilled') && snap() === s0, '4 sowing untilled soil is refused: "' + r2.text + '"');
  M.setTool(G, 'soil_tiller'); ok(M.till(G, 0, 0).ok && G.rows[0].cells[0].tilled, '4 a marked place is tilled');
  M.setTool(G, 'seed_drill'); const r3 = M.sow(G, 0, 0); ok(refused(r3, 'no_seed'), '4 an empty drill sows nothing: "' + r3.text + '"');
  ok(M.loadDrill(G, 0).n === 6 && G.seed.corn.box === 2 && G.seed.corn.drill === 6, '4 six corn seeds go from the box into the drill');
  ok(refused(M.loadDrill(G, 1), 'drill_mixed'), '4 flower seed is not loaded on top of corn seed');
  ok(M.sow(G, 0, 0).ok && G.seed.corn.ground === 1 && G.rows[0].cells[0].seed === 1, '4 one seed is sown');
  s0 = snap(); const r4 = M.sow(G, 0, 0); ok(refused(r4, 'already_sown') && snap() === s0, '4 a second seed in the same place is refused: "' + r4.text + '"');
  M.setTool(G, 'soil_tiller'); ok(refused(M.till(G, 0, 0), 'sown'), '4 a sown place is not tilled again');
  ok(refused(M.openValve(G, true), 'no_hose') && refused(M.spray(G, 0, 0, 1), 'no_hose'), '4 no water without the hose: "' + M.openValve(G, true).text + '"');
  M.setTool(G, 'spray_head'); ok(M.connectHose(G).ok && refused(M.spray(G, 0, 0, 1), 'valve_shut'), '4 with the hose on and the tap shut nothing flows');
  ok(M.openValve(G, true).ok && M.spray(G, 0, 0, 1).mL === 1250 && G.rows[0].cells[0].water === 1250 && G.water.tank === 120000 - 1250, '4 one second of spray: 1.25 litres leave the tank and are in the soil');
  ok(refused(M.setTool(G, 'soil_tiller'), 'valve_open'), '4 the spray head does not come off with the tap open');
  const p = M.pour(G, 0, 0, 3000); ok(p.spilt === 3000 - (C.CAP - 1250) && G.rows[0].cells[0].water === C.CAP && G.water.spilt === p.spilt, '4 soil that is full holds no more: ' + p.spilt + ' mL run off and are counted as spilt');
  M.openValve(G, false); M.setTool(G, 'seed_drill'); ok(G.hose === false, '4 taking the spray head off disconnects the hose');
  ok(sumOk(G), '4 after all of it the counts add up'); }

/* ---- 5 the five steps, start to finish, in steps of 1/30 s ---- */
let REF = null;
{ const { G } = start(); const order = [], seen = {}, lift = []; let worst = 0, sprayDry = 0, maxSeed = 0, downTravel = 0, twoTools = 0;
  const t = run(G, tended, 1 / 30, g => { const b = g.bot, k = b.st; if (!seen[k]) { seen[k] = 1; order.push(k); } if (!sumOk(g)) worst++;
    if (b.toolDown && !(k === 'till' || k === 'mark')) downTravel++; if (b.toolDown && M.toolOf(g) !== 'soil_tiller' && M.toolOf(g) !== 'stake_reel') downTravel++;
    for (const r of g.rows) for (const c of r.cells) maxSeed = Math.max(maxSeed, c.seed); if (b.spraying && !g.hose) sprayDry++; if (Object.keys(g.W.units.family.fitted).filter(m => m === 'wrist').length > 1) twoTools++; });
  const P = M.progress(G), s = M.seeds(G), w = M.water(G);
  ok(G.phase === 'tending' && t < 400, '5 the first work is done in ' + t.toFixed(0) + ' s of work');
  ok(order.join() === 'coming,tool,lane,mark,till,load,sow,unload,hose,water,rest', '5 the order is the drawing\'s: ' + order.join(' '));
  ok(P.marked === 12 && P.tilled === 12 && P.sown === 12 && P.wet === 12, '5 all twelve places are marked, tilled, sown and wet');
  ok(G.stakes.ground === 4 && G.stakes.reel === 0 && G.rows.every(r => r.stakes === 2 && r.string === C.LEN), '5 four stakes stand, each row has 3 m of string');
  ok(s.corn.ground === 6 && s.corn.box === 2 && s.corn.drill === 0 && s.flower.ground === 6 && s.flower.box === 2 && maxSeed === 1, '5 six corn and six flower seeds sown, two of each back in the box, never two in a place');
  ok(G.rows.every(r => r.cells.every(c => c.water >= C.WET_TO - 60 && c.water <= C.CAP)) && w.spilt === 0, '5 every place holds about 2 litres (' + G.rows[0].cells.map(c => c.water).join(' ') + '), none spilt');
  ok(w.tank < 120000 - 23000 && w.tank > 120000 - 26000, '5 the tank gave about 24 litres (' + (120000 - w.tank) + ' mL)');
  ok(worst === 0, '5 seed and water added up at every one of the ' + Math.round(t * 30) + ' steps');
  ok(downTravel === 0, '5 the tiller is never down while the robot travels or holds another tool (GUIDE 13: lift before travel)');
  ok(sprayDry === 0 && twoTools === 0 && !G.valve, '5 spray only with the hose on and the tap open; the tap is shut at the end');
  ok(M.toolOf(G) === null && !G.hose && M.inBox(G).length === 4 && M.doors(G).shut, '5 at the end the spray head is back in the toolbox with the other three, the hose off, the wing cases shut');
  ok(/rests by the plot/.test(M.say(G)) && /corn: seed/.test(M.say(G)), '5 then: "' + M.say(G) + '"');
  ok(/corn 2 in the box, 6 sown; flowers 2 in the box, 6 sown/.test(M.seedLine(G)) && /Filled 120 L/.test(M.waterLine(G)), '5 the lines: "' + M.seedLine(G) + '" "' + M.waterLine(G) + '"');
  const p0 = M.at(G.plot, 0, 0), sb = (G.bot.x - p0.x) * Math.sin(G.plot.yaw) + (G.bot.z - p0.z) * Math.cos(G.plot.yaw), ub = (G.bot.x - p0.x) * Math.cos(G.plot.yaw) - (G.bot.z - p0.z) * Math.sin(G.plot.yaw);
  ok(Math.abs(ub) < 1e-6 && sb > -.1 && sb < C.LEN + .1, '5 the robot stayed on its lane, off the rows');
  REF = { t, save: M.save(G), tank: w.tank, clock: G.clock }; }

/* ---- 6 the same work in big steps: the same end ---- */
{ const { G } = start(); const t = run(G, tended, .4); const w = M.water(G);
  ok(Math.abs(t - REF.t) < .5 && w.tank === REF.tank && Math.abs(G.clock - REF.clock) < .01 && sumOk(G), '6 in steps of 0.4 s the work takes the same time (' + t.toFixed(1) + ' s against ' + REF.t.toFixed(1) + ') and uses the same water'); }

/* ---- 7 growth: by time and water, never by steps ---- */
{ const G = M.load(REF.save).G; ok(M.audit(G).length === 0 && G.phase === 'tending', '7 (the finished plot, loaded from its save)');
  const A = M.load(REF.save).G, B = M.load(REF.save).G; for (let i = 0; i < 20; i++) M.grow(A, 1); for (let i = 0; i < 20 * 16; i++) M.grow(B, 1 / 16);
  ok(Math.abs(A.rows[0].cells[2].g - B.rows[0].cells[2].g) < .06 && Math.abs(A.rows[0].cells[2].water - B.rows[0].cells[2].water) <= 2 && sumOk(A) && sumOk(B), '7 twenty hours in 20 steps or in 320 steps: the same growth (' + A.rows[0].cells[2].g.toFixed(2) + ' h and ' + B.rows[0].cells[2].g.toFixed(2) + ' h)');
  ok(M.stageOf(A.rows[0].cells[2].g) === 1, '7 after twenty watered hours a seed is a sprout');
  const D = M.load(REF.save).G; for (const r of D.rows) for (const c of r.cells) { D.water.spilt += c.water; c.water = 0; } const g0 = JSON.stringify(D.rows.map(r => r.cells.map(c => c.g))); M.grow(D, 48);
  ok(JSON.stringify(D.rows.map(r => r.cells.map(c => c.g))) === g0 && M.thirsty(D) === 12 && sumOk(D), '7 in dry soil nothing grows in two days: twelve plants wait');
  const E = M.load(REF.save).G; M.grow(E, 100); const g = E.rows[0].cells[0].g;
  ok(g > 38 && g < 44 && E.rows[0].cells[0].water === 0 && sumOk(E), '7 two litres last about 40 hours: without tending growth stops at ' + g.toFixed(1) + ' h');
  ok(M.stageOf(0) === 0 && M.stageOf(10) === 1 && M.stageOf(34) === 2 && M.stageOf(60) === 3 && M.stageOf(90) === 4 && M.stageFrac(22) === .5, '7 the stages: seed, sprout at 10 h, seedling at 34, young at 60, grown at 90');
  const w = M.water(E); ok(w.drunk > 0 && w.dried > 0 && w.tank + w.soil + w.spilt + w.drunk + w.dried === 120000, '7 water the plants drank (' + w.drunk + ' mL) and water that dried (' + w.dried + ' mL) are counted'); }

/* ---- 8 next morning: the clock runs to 06:00, the robot waters what has dried, four mornings grow the plot ---- */
{ const G = M.load(REF.save).G; M.arrive(G, G.bot.x, G.bot.z, G.bot.yaw); run(G, g => g.bot.onLane, 1 / 30);
  const stages = [], bad = []; let frames = 0, maxJump = 0;
  for (let d = 1; d <= 4; d++) { const r = M.skipToMorning(G); if (!r.ok) bad.push(r.text); ok(refused(M.skipToMorning(G), 'running'), '8 morning ' + d + ': a second tap while the night passes is refused');
    let g0 = G.rows[0].cells[0].g; run(G, g => !g.ff, 1 / 30, g => { frames++; maxJump = Math.max(maxJump, g.rows[0].cells[0].g - g0); g0 = g.rows[0].cells[0].g; if (!sumOk(g)) bad.push('sum'); });
    ok(Math.abs(M.hourOf(G) - 6) < 1e-6 && M.dayOf(G) === d, '8 morning ' + d + ': it is ' + M.clockText(G));
    const busyNow = G.tasks.length > 0, t = run(G, tended, 1 / 30, g => { if (!sumOk(g)) bad.push('sum'); }, 300); stages.push(M.progress(G).stages[0] + '/' + M.progress(G).stages[6]);
    if (d < 4) ok(busyNow && t > 5 && t < 120 && G.rows.every(r => r.cells.every(c => c.water >= C.WET_TO - 60)), '8 morning ' + d + ': the robot waters the dried rows again in ' + t.toFixed(0) + ' s'); }
  ok(bad.length === 0, '8 the counts added up through four nights and four waterings ' + bad.slice(0, 2).join(' '));
  ok(stages.join() === '1/1,2/2,3/3,4/4', '8 the plants after each morning: sprout, seedling, young, grown (' + stages.join(' ') + ')');
  ok(maxJump < .2, '8 while the night runs fast a plant never grows more than ' + maxJump.toFixed(3) + ' h in one step (no jump)');
  ok(M.allGrown(G) && /are grown/.test(M.say(G)), '8 at the end: "' + M.say(G) + '"');
  const w = M.water(G); ok(w.tank > 20000 && w.tank < 60000, '8 the tank still holds ' + (w.tank / 1000).toFixed(1) + ' litres');
  /* the same four days with no "next morning": real time only (60 s to the hour) in big steps */
  const N = M.load(REF.save).G; M.arrive(N, N.bot.x, N.bot.z, N.bot.yaw); run(N, g => M.allGrown(g), .5, null, 96 * 3600);
  ok(M.allGrown(N) && M.dayOf(N) === M.dayOf(G) && sumOk(N), '8 left alone at the game\'s own pace the plot is grown on the same day (day ' + (M.dayOf(N) + 1) + '): the button only runs the clock'); }

/* ---- 9 an empty tank stops the flow ---- */
{ const { G } = start({ tankL: 10 }); let after = 0, was = false; const t = run(G, tended, 1 / 30, g => { if (was && g.bot.spraying) after++; was = g.water.tank === 0; }); const w = M.water(G), P = M.progress(G);
  ok(G.phase === 'tending' && w.tank === 0 && w.soil + w.drunk + w.dried === 10000 && w.soil > 9900 && w.spilt === 0 && sumOk(G), '9 a 10 litre tank: the tank is empty, all 10 litres went into the soil (' + w.soil + ' mL still there)');
  ok(after === 0 && !G.valve && G.tankDry, '9 nothing sprays after the tank is empty; the tap is shut');
  ok(P.wet === 5 && P.sown === 12, '9 five places got water, seven did not (' + G.rows.map(r => r.cells.map(c => c.water).join(' ')).join(' | ') + ')');
  ok(/tank is empty: no water flows/.test(M.say(G)), '9 it is said: "' + M.say(G) + '"');
  { const E = M.load(M.save(G)).G; M.setTool(E, 'spray_head'); M.connectHose(E); ok(refused(M.spray(G, 1, 5, 1), 'no_hose') && refused(M.openValve(E, true), 'tank_empty') && refused(M.spray(E, 1, 5, 1), 'valve_shut'), '9 the tap will not open on an empty tank (tried with the spray head taken out again; it had been put back in the toolbox)'); }
  ok(M.skipToMorning(G).ok, '9 the night can still pass'); run(G, g => !g.ff, 1 / 30); run(G, g => false, 1 / 30, null, 20);
  ok(G.tasks.length === 0 && M.water(G).tank === 0 && sumOk(G) && /tank is empty/.test(M.say(G)), '9 next morning there is no watering: "' + M.say(G) + '"');
  const Z = start({ tankL: 0 }).G; run(Z, tended, 1 / 30); ok(M.progress(Z).wet === 0 && M.progress(Z).sown === 12 && sumOk(Z), '9 with an empty tank from the start the rows are sown and stay dry'); }

/* ---- 10 save and reload: seed is never doubled ---- */
{ /* save at many moments of the work; each load, run to the end, must end exactly like the unbroken run */
  const { G } = start(); const saves = []; let k = 0; run(G, tended, 1 / 30, g => { k++; if (k % 120 === 0) saves.push({ at: g.bot.st, s: M.save(g), seeds: JSON.stringify(M.seeds(g)), water: g.water.tank }); });
  let same = 0, dbl = 0, sums = 0; const kinds = {};
  for (const sv of saves) { const r = M.load(sv.s); if (!r.ok) continue; const L = r.G; kinds[sv.at] = 1; if (JSON.stringify(M.seeds(L)) !== sv.seeds || L.water.tank !== sv.water) dbl++;
    M.arrive(L, -6, -3, 1); run(L, tended, 1 / 30, g => { if (!sumOk(g)) sums++; for (const row of g.rows) for (const c of row.cells) if (c.seed > 1) dbl++; });
    const s = M.seeds(L); if (s.corn.ground === 6 && s.flower.ground === 6 && s.corn.box === 2 && s.flower.box === 2 && L.stakes.ground === 4 && M.progress(L).tilled === 12 && L.rows.every(r2 => r2.cells.every(c => c.water >= C.WET_TO - 60))) same++; }
  ok(saves.length >= 20 && Object.keys(kinds).length >= 6, '10 the work is saved at ' + saves.length + ' moments, in ' + Object.keys(kinds).join(', '));
  ok(same === saves.length, '10 every one of them, loaded and run on, ends with 6 and 6 sown, 2 and 2 in the box, 4 stakes, 12 wet places (' + same + ' of ' + saves.length + ')');
  ok(dbl === 0 && sums === 0, '10 no load changes a count, no place ever holds two seeds, the sums hold at every step');
  const mid = saves.find(s => s.at === 'sow'), A = M.load(mid.s).G, B = M.load(mid.s).G; M.arrive(A, 0, 0, 0); M.arrive(B, 0, 0, 0); run(A, tended); run(B, tended);
  ok(JSON.stringify(M.seeds(A)) === JSON.stringify(M.seeds(B)) && M.seeds(A).corn.all === 8, '10 the same save loaded twice gives the same plot twice (8 corn seeds in each, not 16)');
  const done = M.load(REF.save).G, s0 = JSON.stringify(M.seeds(done)); M.setTool(done, 'seed_drill'); M.loadDrill(done, 0); const r = M.sow(done, 0, 3);
  ok(refused(r, 'already_sown') && M.unloadDrill(done) && JSON.stringify(M.seeds(done)) === s0, '10 after a reload, sowing a sown row again is refused: "' + r.text + '"');
  ok(refused(M.load('{oops'), 'bad_save') && refused(M.load('{"garden":1,"G":{"v":1}}'), 'bad_save'), '10 a broken save is refused');
  const cheat = JSON.parse(REF.save); cheat.G.seed.corn.box = 50; const rc = M.load(JSON.stringify(cheat)); ok(refused(rc, 'bad_count'), '10 a save whose seed does not add up is refused: "' + rc.text + '"'); }

/* ---- 11 the robot is gone ---- */
{ const { G } = start(); run(G, g => g.bot.st === 'till', 1 / 30); const s0 = JSON.stringify([M.seeds(G), M.water(G)]); const r = M.lose(G); M.step(G, 3);
  ok(r.ok && G.phase === 'stopped' && /collector is not here/.test(M.say(G)) && JSON.stringify([M.seeds(G), M.water(G)]) === s0 && sumOk(G), '11 the robot leaves the page: the work stops in plain words, nothing is lost: "' + M.say(G) + '"'); }

/* ---- 12 the toolbox under the wing cases (owner, 6 December): a tool is in the toolbox or on the wrist; it changes hands only at the end of a reach, with the cases fully lifted ---- */
{ const { G } = start(); const B = M.BOX;
  ok(M.TOOLS.every(t => B[t] && M.whereIs(G, t) === 'toolbox') && M.TOOLS.filter(t => B[t].wing === 'left').length === 2 && M.TOOLS.filter(t => B[t].wing === 'right').length === 2 && M.whereIs(G, 'hammer') === null, '12 at the start all four tools are in the toolbox, two under each wing case');
  ok(M.doors(G).shut && refused(M.takeTool(G, 'stake_reel'), 'toolbox_shut') && M.toolOf(G) === null, '12 with the wing cases shut no tool can be taken: "' + M.takeTool(G, 'stake_reel').text + '"');
  /* the whole first work, watched step by step */
  const ch = []; let prevPh = null, last = M.toolOf(G), lastOpen = 0, badChange = 0, badWork = 0, maxRate = 0, openT = null, openLen = [], two = 0, moveOpen = 0;
  const t = run(G, tended, 1 / 30, (g, tt) => { const d = M.doors(g), tool = M.toolOf(g), b = g.bot, j = g.job;
    if (tool !== last) { ch.push((last || '-') + '>' + (tool || '-') + '@' + prevPh); if (!d.lifted || !b.hand || !b.hand.box || b.st !== 'tool' || (tool && last)) badChange++; last = tool; }
    maxRate = Math.max(maxRate, Math.abs(d.open - lastOpen) * 30); if (d.open > 0 && lastOpen === 0) openT = tt; if (d.open >= 1 && lastOpen < 1 && openT !== null) { openLen.push(tt - openT); openT = null; } lastOpen = d.open;
    if (!d.shut && b.st !== 'tool') badWork++; if (!d.shut && b.moving) moveOpen++; if (M.TOOLS.filter(x => M.whereIs(g, x) === 'wrist').length > 1) two++; if (M.inBox(g).length + (tool ? 1 : 0) !== 4) two++; prevPh = j && j.ph; });
  const log = G.log.filter(e => /doors|tool|stow/.test(e.type)).map(e => e.type + (e.tool ? ':' + e.tool : '')).join(' ');
  ok(ch.join() === '->stake_reel@take,stake_reel>-@stow,->soil_tiller@take,soil_tiller>-@stow,->seed_drill@take,seed_drill>-@stow,->spray_head@take,spray_head>-@stow', '12 every change of hands, in order: ' + ch.join(' '));
  ok(badChange === 0, '12 each of the ' + ch.length + ' changes happened inside a reach into the toolbox with the wing cases fully lifted; the wrist is emptied before it takes another tool');
  ok(log === 'doors_open tool:stake_reel doors_shut doors_open stow:stake_reel tool:soil_tiller doors_shut doors_open stow:soil_tiller tool:seed_drill doors_shut doors_open stow:seed_drill tool:spray_head doors_shut doors_open stow:spray_head doors_shut', '12 the log: the cases open before every change and shut after it (five times)');
  ok(openLen.length === 5 && openLen.every(x => Math.abs(x - C.T.door) < .07) && Math.abs(maxRate - 1 / C.T.door) < .01 && C.T.door === 2, '12 the wing cases take ' + openLen.map(x => x.toFixed(2)).join(', ') + ' s to lift, at one pace, never a jump');
  ok(badWork === 0 && moveOpen === 0 && two === 0, '12 the cases are shut whenever the robot drives or works a row; never two tools on the wrist; four tools at every step');
  const need = C.T.park + 2 * C.T.door + C.T.reach + C.T.clear; ok(need > 7 && need < 10.5 && t < 400, '12 taking a tool takes ' + need.toFixed(1) + ' s (over the back, lift, reach, lift clear, shut); putting one back and taking the next ' + (need + C.T.reach).toFixed(1) + ' s');
  /* the words */
  const { G: W } = start(), said = {}; run(W, tended, 1 / 30, g => { if (g.tasks[0] && g.tasks[0].k === 'tool' && g.job) said[g.job.ph + (g.tasks[0].tool || 'none')] = M.say(g); });
  ok(/wing cases lift from the front/.test(said.openstake_reel) && /takes the stake reel from its toolbox/.test(said.takestake_reel) && /puts the stake reel back in its toolbox/.test(said.stowsoil_tiller) && /wing cases close over the toolbox, the soil tiller on its wrist/.test(said.closesoil_tiller) && /puts the spray head back/.test(said.stownone) && !Object.values(said).some(x => /rack|undefined|null/.test(x)), '12 said in plain words: "' + said.openstake_reel + '" "' + said.stowsoil_tiller + '" "' + said.closesoil_tiller + '" "' + said.stownone + '"');
  /* a save in the middle of a change: the cases are shut on return, the change begins again, the end is the same */
  const { G: S } = start(); run(S, g => g.tasks[0] && g.tasks[0].k === 'tool' && g.tasks[0].tool === 'soil_tiller' && g.job && g.job.ph === 'take' && g.job.pt > .5, 1 / 30); const L = M.load(M.save(S)).G;
  ok(M.doors(S).lifted && M.toolOf(S) === null && M.doors(L).shut && M.toolOf(L) === null && M.inBox(L).length === 4, '12 saved between putting the reel back and taking the tiller: on return the cases are shut and all four tools are inside');
  M.arrive(L, -6, -3, 1); run(L, tended, 1 / 30); ok(L.phase === 'tending' && M.progress(L).sown === 12 && M.progress(L).wet === 12 && M.toolOf(L) === null && M.doors(L).shut && sumOk(L), '12 and the work goes on to the same end');
  const old = JSON.parse(M.save(S)); delete old.G.doors; const O = M.load(JSON.stringify(old)); ok(O.ok && M.doors(O.G).shut, '12 a save from before the toolbox (no wing cases in it) loads with the cases shut');
  /* a page that draws the arm: the tool waits for the wrist */
  { const { G: A } = start(); A.bot.arm = { at: null }; run(A, g => g.job && g.job.ph === 'take' && g.job.pt > C.T.reach + 1.5, 1 / 30, null, 60); ok(A.job.ph === 'take' && M.toolOf(A) === null && M.doors(A).lifted, '12 with an arm that has not reached the cradle the tool stays in the toolbox (' + A.job.pt.toFixed(1) + ' s into a ' + C.T.reach + ' s reach)');
    A.bot.arm = { at: 'soil_tiller' }; M.step(A, .1); const wrong = M.toolOf(A); A.bot.arm = { at: 'stake_reel' }; M.step(A, .1); ok(wrong === null && M.toolOf(A) === 'stake_reel', '12 a wrist at another tool\'s cradle takes nothing; at the right cradle the tool is taken');
    const { G: B } = start(); B.bot.arm = { at: null }; run(B, g => M.toolOf(g) === 'stake_reel', 1 / 30, null, 60); ok(M.toolOf(B) === 'stake_reel' && B.log.some(e => e.type === 'reach_late'), '12 an arm that never comes: after 5 s more the change is made and the log says it was late (the work does not hang)'); }
  /* the mornings: the spray head comes out and goes back each time */
  const T2 = M.load(REF.save).G; M.arrive(T2, T2.bot.x, T2.bot.z, T2.bot.yaw); run(T2, g => g.bot.onLane, 1 / 30); M.skipToMorning(T2); run(T2, g => !g.ff, 1 / 30); const k0 = T2.log.length; run(T2, tended, 1 / 30, null, 300);
  const lg = T2.log.slice(k0).filter(e => /doors|tool|stow|hose/.test(e.type)).map(e => e.type + (e.tool ? ':' + e.tool : '')).join(' ');
  ok(lg === 'doors_open tool:spray_head doors_shut hose doors_open stow:spray_head doors_shut' && M.toolOf(T2) === null && M.doors(T2).shut, '12 a morning\'s watering: ' + lg); }

console.log(fails ? fails + ' FAILED of ' + n : 'ALL PASS (' + n + ' checks)'); process.exit(fails ? 1 : 0);
