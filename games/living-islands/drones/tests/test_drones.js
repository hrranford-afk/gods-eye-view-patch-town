// Locked test for the drone survey model (drones.js). Do not edit to make a broken version pass.
// Prints PASS: lines and stops at the first FAIL: line (exit 1).
const fs = require('fs');
const path = require('path');
const D = require('../drones.js');
process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.stack || e)); process.exit(1); });
function check(ok, why) { if (!ok) { console.error('FAIL: ' + why); process.exit(1); } }
let passes = 0;
function pass(msg) { passes++; console.log('PASS: ' + msg); }
const J = (o) => JSON.stringify(o);
const throws = (f) => { try { f(); } catch (e) { return e.message; } return null; };
const near = (a, b, tol) => Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol);
const C = D.CFG, N = 16, AT = { x0: 14, z0: -7, cell: 3, n: N }, PAD = { x: 38, z: 17 };

// a fixed, varied piece of ground: dry sand and grass, a steep ridge, a wet southern strip, one protected patch
function truthOf() {
  const t = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const wet = j >= 13 ? 3 : j === 12 ? 2 : i === 0 ? 1 : 0, steep = i === 9 && j < 10 ? 30 : (i + j) % 7 === 0 ? 8 : 2, h = wet >= 3 ? 0.1 : wet === 2 ? 0.4 : 1.4 + (i % 5) * 0.2;
    t.push({ slope: steep, wetness: wet, protectedHabitat: i === 4 && j === 4, surface: h < 1.3 ? 'sand' : 'grass', h, soil: { kind: h < 1.3 ? 'sand' : wet ? 'clay' : 'topsoil', depthCm: 5 + ((i * 3 + j) % 20) } });
  }
  return t;
}
const TRUTH = truthOf();
const fresh = (n) => D.createFleet({ at: AT, pad: PAD, truth: TRUTH, drones: n === undefined ? 2 : n, cause: 'test fleet' });
const FAIR = { rain: false, wind: 0, dark: false };
const cellAt = (i, j) => j * N + i, PLAIN = cellAt(7, 7), NEAR = cellAt(8, 6), CORNER = cellAt(0, 0), FARRIGHT = cellAt(15, 8);
const centre = (k) => D.centre(AT, k);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (F, sec, dt, env, each) => { for (let t = 0; t < sec - 1e-9; t += dt) { F.advance(Math.min(dt, sec - t), env || FAIR); if (each) each(F); } };
const untilIdle = (F, max, env) => { let t = 0; while (t < max) { const d = F.drones(); if (d.every((x) => x.phase === 'pad' && !x.charging) && !F.campaigns().some((c) => c.status === 'active')) break; F.advance(0.5, env || FAIR); t += 0.5; } return t; };

// ---------- the model exists and is made well ----------
check(D && typeof D.createFleet === 'function' && typeof D.restoreFleet === 'function' && typeof D.nextGoal === 'function', 'createFleet, restoreFleet and nextGoal exist');
check(C.speed === 4 && C.link === 28 && C.reserve === 0.15, 'the stated numbers are speed 4 m/s, link 28 m, reserve 15 percent');
{
  const F = fresh();
  check(F.drones().length === 2 && F.drones().every((d) => d.phase === 'pad' && d.battery === 1 && d.agl === 0 && d.x === d.hx && d.z === d.hz && dist(d, PAD) > 0.5 && dist(d, PAD) < 1.5) && dist(F.drones()[0], F.drones()[1]) > 1, 'a new fleet is two drones parked apart on the pad with full batteries');
  check(F.knownAll().every((k) => k === null) && F.coverage().any === 0, 'a new map is all fog: nothing is known');
  check(F.log().length === 1 && F.log()[0].n === 1 && F.log()[0].type === 'create', 'the log starts with one create entry numbered 1');
  check(throws(() => D.createFleet({ at: AT, pad: PAD, truth: TRUTH })) !== null, 'a fleet needs a named cause');
  check(throws(() => D.createFleet({ at: AT, pad: PAD, truth: TRUTH, drones: 0, cause: 'x' })) !== null && throws(() => D.createFleet({ at: AT, pad: PAD, truth: TRUTH, drones: 9, cause: 'x' })) !== null, 'a fleet has 1 to 6 drones');
  check(throws(() => D.createFleet({ at: AT, pad: PAD, truth: TRUTH.slice(1), cause: 'x' })) !== null, 'the ground must have exactly one entry per cell');
  const bad = JSON.parse(J(TRUTH)); bad[5].slope = 'steep';
  check(throws(() => D.createFleet({ at: AT, pad: PAD, truth: bad, cause: 'x' })) !== null, 'a ground cell with a bad value is refused');
  pass('a new fleet: two drones on the pad, full batteries, all fog, a gapless log, bad arguments refused');
}

// ---------- the pure rules ----------
check(near(D.legCost(4), 0.02) && near(D.climbCost(), 0.06) && near(D.landCost(6), 0.024) && near(D.hoverCost('routes'), 0.024) && near(D.hoverCost('everything'), 0.072), 'flight, climb, landing and hover cost what the table says');
check(D.weatherWhy({ rain: true }).code === 'weather' && D.weatherWhy({ wind: 9 }).code === 'weather' && D.weatherWhy({ wind: 8 }) === null && D.weatherWhy({ dark: true }).code === 'dark' && D.weatherWhy({}) === null, 'rain and wind over 8 m/s stop a drone; so does the dark; 8 m/s does not');
check(/rain/i.test(D.weatherWhy({ rain: true, dark: true, wind: 20 }).why), 'when several apply, the rain is named first');
check(J(D.lattice(16).slice(0, 7)) === J([17, 20, 23, 26, 29, 31, 79]) && D.lattice(16).length === 36 && new Set(D.lattice(16)).size === 36, 'the sweep lattice is 36 spots 3 cells apart, walked back and forth');
{
  const cov = new Set(); D.lattice(16).forEach((k) => D.footprint(AT, centre(k).x, centre(k).z).forEach((c) => cov.add(c)));
  check(cov.size === 256, 'the 36 spots together cover all 256 cells (a spot covers 3 x 3 cells)');
  check(D.footprint(AT, centre(PLAIN).x, centre(PLAIN).z).length === 9, 'one spot covers nine cells');
}
pass('pure rules: costs, weather, lattice and footprint');

// ---------- one spot order: it really flies ----------
{
  const F = fresh(), t0 = F.knownAll(), c = centre(PLAIN);
  const r = F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR });
  check(r.ok === true && r.drone === 'D1', 'a spot order is accepted and the drone with most battery (D1) is sent');
  check(F.drones()[0].phase === 'climb' && F.drones()[1].phase === 'pad', 'it takes off from the pad; the other stays');
  const h0 = F.drones()[0], dist0 = dist({ x: h0.hx, z: h0.hz }, c), phases = [], seen = (p) => { if (phases[phases.length - 1] !== p) phases.push(p); };
  let prev = F.drones()[0], maxStep = 0, climbT = 0, flyT = 0, surveyT = 0, homeT = 0, mapChangedEarly = false, tNow = 0;
  const dt = 0.05;
  for (let i = 0; i < 5000; i++) {
    F.advance(dt, FAIR); tNow += dt;
    const d = F.drones()[0]; seen(d.phase);
    const mv = Math.hypot(d.x - prev.x, d.z - prev.z); if (mv > maxStep) maxStep = mv;
    if (d.phase === 'climb') climbT += dt; if (d.phase === 'fly') flyT += dt; if (d.phase === 'survey') surveyT += dt; if (d.phase === 'home') homeT += dt;
    if (d.phase !== 'pad' && d.phase !== 'upload' || (d.phase === 'upload' && F.knownAll().some((k) => k))) { /* the map must still be fog until the upload ends */ }
    if (J(F.knownAll()) !== J(t0) && F.drones()[0].phase !== 'pad') mapChangedEarly = true;
    prev = d;
    if (d.phase === 'pad' && i > 5) break;
  }
  check(J(phases) === J(['climb', 'fly', 'survey', 'home', 'descend', 'upload', 'pad']), 'the drone goes climb, fly, survey, home, descend, upload, pad in that order: ' + J(phases));
  check(!mapChangedEarly, 'NOTHING reaches the map until the drone has landed and uploaded (no magic)');
  check(maxStep <= C.speed * dt + 1e-9, 'it never moves faster than 4 m/s (largest step ' + maxStep.toFixed(4) + ' m in ' + dt + ' s)');
  check(near(flyT, dist0 / C.speed, dt * 2) && near(homeT, flyT, dt * 2), 'the flight out takes distance / speed (' + dist0.toFixed(1) + ' m in about ' + flyT.toFixed(2) + ' s), and so does the flight home');
  check(near(surveyT, C.survey.routes, dt * 2), 'it hovers the real survey time over the spot (3 s for routes)');
  const kn = F.knownAll(), cells = D.footprint(AT, c.x, c.z);
  check(cells.length === 9 && kn.every((k, i) => (k !== null) === (cells.indexOf(i) >= 0)), 'afterwards exactly the nine cells under the drone are known and no others');
  check(cells.every((k) => kn[k].routes && !kn[k].soil && !kn[k].water && kn[k].routes.slope === TRUTH[k].slope && kn[k].routes.wetness === TRUTH[k].wetness && kn[k].routes.by === 'D1'), 'each cell carries the measured routes data and the drone that measured it');
  const d = F.drones()[0]; const used = D.climbCost() + 2 * D.legCost(dist0) + D.hoverCost('routes') + D.landCost(C.agl);
  check(d.charging === true && near(d.battery, 1 - used + C.chargeRate * C.uploadT, C.chargeRate * dt * 1.01), 'the battery spent equals climb + flight out and back + hover + landing (' + (used * 100).toFixed(1) + ' percent)');
  const logTypes = F.log().map((e) => e.type); check(J(logTypes) === J(['create', 'order', 'launch', 'arrive', 'survey', 'land', 'upload']), 'the log tells the trip in order: ' + J(logTypes));
  F.log().forEach((e, i) => check(e.n === i + 1, 'log numbers have no gaps'));
  pass('one spot order: the drone climbs, flies at 4 m/s, hovers 3 s, flies home, lands, uploads; only then are nine cells known; the battery spent is exact');
}

// ---------- charging ----------
{
  const F = fresh(1); F.order({ kind: 'spot', purpose: 'soil', cell: NEAR, env: FAIR });
  let n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 10000) F.advance(0.1, FAIR);
  const b0 = F.drones()[0].battery, T = F.time();
  check(F.drones()[0].charging && b0 < 1 && b0 >= C.reserve, 'back on the pad the drone charges (' + Math.round(b0 * 100) + ' percent)');
  F.advance(5, FAIR); check(near(F.drones()[0].battery, b0 + 5 * C.chargeRate, 1e-9), 'it charges at 2 percent a second');
  F.advance(200, FAIR); const d = F.drones()[0];
  check(d.battery === 1 && !d.charging && F.log().filter((e) => e.type === 'charged').length === 1, 'it ends at 100 percent and the log says once that it is charged');
  check(near(F.log().filter((e) => e.type === 'charged')[0].t - T, (1 - b0) / C.chargeRate - 0, 0.01), 'the time to full is (1 - battery) / charge rate');
  pass('a drone recharges on the pad at a fixed rate and the log says when it is full');
}

// ---------- refusals say why and change nothing ----------
{
  const F = fresh(); const snap0 = J(F.snapshot()), sz = F.size();
  const refuse = (a, code, re, label) => { const r = F.order(a); check(r.ok === false && r.code === code && re.test(r.why), label + ': ' + J(r)); check(J(F.snapshot()) === snap0 && F.size() === sz, label + ' changes nothing and logs nothing'); return r; };
  refuse({ kind: 'spot', purpose: 'routes', cell: CORNER, env: FAIR }, 'too_far', /Too far: 3\d m from the pad\. The link reaches 28 m\./, 'a corner cell is too far');
  refuse({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: { rain: true } }, 'weather', /Too wet to fly/, 'rain');
  refuse({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: { wind: 12 } }, 'weather', /Too windy to fly\. 12 m\/s/, 'wind');
  refuse({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: { dark: true } }, 'dark', /Too dark/, 'dark');
  refuse({ kind: 'spot', purpose: 'routes', cell: 9999, env: FAIR }, 'cell', /off the map/, 'a cell off the map');
  refuse({ kind: 'spot', purpose: 'routes', cell: -1, env: FAIR }, 'cell', /off the map/, 'a negative cell');
  refuse({ kind: 'spot', purpose: 'routes', cell: 1.5, env: FAIR }, 'cell', /off the map/, 'a half cell');
  refuse({ kind: 'spot', purpose: 'magic', cell: PLAIN, env: FAIR }, 'purpose', /routes, soil, water or everything/, 'an unknown purpose');
  check(throws(() => F.order({ kind: 'teleport', purpose: 'routes' })) !== null && throws(() => F.order(null)) !== null, 'a malformed order throws');
  check(F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR }).ok && F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(10, 8), env: FAIR }).ok, 'two drones take two orders');
  const s1 = J(F.snapshot()), z1 = F.size();
  const r = F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(5, 9), env: FAIR });
  check(r.ok === false && r.code === 'no_drone' && /Every drone is busy/.test(r.why) && J(F.snapshot()) === s1 && F.size() === z1, 'a third order is refused: every drone is busy');
  const isl = F.order({ kind: 'island', purpose: 'routes', env: FAIR }); check(isl.ok === false && isl.code === 'no_drone', 'a sweep is refused when both drones are out');
  untilIdle(F, 400);
  const again = F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR });
  check(again.ok === false && again.code === 'nothing_new' && /Nothing new/.test(again.why), 'sending a drone where one has been (for the same purpose) is refused: nothing new');
  const other = F.order({ kind: 'spot', purpose: 'soil', cell: PLAIN, env: FAIR }); check(other.ok === true, 'a different purpose over the same spot is allowed (the soil is not known yet)');
  pass('every refusal names its reason in plain words: too far, rain, wind, dark, off the map, bad purpose, no drone free, nothing new; each changes nothing');
}
{
  const F = fresh(1);   // battery low: a sweep sortie runs a drone down to its reserve; called home, it lands nearly flat and is charging
  F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  let n = 0; while (F.drones()[0].battery > 0.3 && n++ < 20000) F.advance(0.1, FAIR);
  check(F.drones()[0].phase !== 'pad' && F.drones()[0].battery <= 0.3, 'a long sortie runs the battery down in the air');
  F.recall(FAIR); n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 20000) F.advance(0.1, FAIR);
  const d = F.drones()[0]; check(d.phase === 'pad' && d.battery >= C.reserve - 1e-9 && d.battery < 0.3, 'called home it lands with at least the 15 percent reserve (' + Math.round(d.battery * 100) + ' percent)');
  const hm = { x: d.hx, z: d.hz }, need = D.climbCost() + D.legCost(dist(hm, centre(PLAIN))) * 2 + D.hoverCost('routes') + D.landCost(C.agl) + C.reserve;
  check(d.battery + 1e-9 < need, 'the test set-up left a battery under what the trip needs');
  const before = J(F.snapshot()), r = F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR });
  check(r.ok === false && r.code === 'battery_low' && /Drone 1 is at \d+%\. This trip needs \d+%\. It is charging\./.test(r.why) && J(F.snapshot()) === before, 'battery low is refused with the percent it has and the percent it needs, and changes nothing: ' + J(r));
  check(r.why.indexOf('needs ' + Math.ceil(need * 100) + '%') > 0, 'the percent needed is the exact trip cost rounded up (' + Math.ceil(need * 100) + ')');
  F.advance(10, FAIR); check(F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR }).ok, 'ten seconds of charging later the same order is accepted');
  pass('battery low: refused with what the drone has and what the trip needs; accepted once it has charged');
}

// ---------- bad weather in the air turns a drone for home ----------
{
  const F = fresh(1); F.order({ kind: 'spot', purpose: 'routes', cell: FARRIGHT, env: FAIR });
  run(F, 4, 0.1, FAIR); const out = F.drones()[0]; check(out.phase === 'fly', 'in flight at 4 s');
  F.advance(0.1, { rain: true }); check(F.drones()[0].phase === 'home' && F.log().some((e) => e.type === 'abort' && /Rain/.test(e.text)), 'rain starts: the drone turns for home and the log says why');
  let n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 5000) F.advance(0.1, { rain: true });
  check(F.drones()[0].phase === 'pad' && F.knownAll().every((k) => k === null), 'it lands and, having surveyed nothing, puts nothing on the map');
  const w = F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: { rain: true } }); check(w.ok === false && w.code === 'weather', 'while it rains no order is taken');
  // dusk in the air
  const G = fresh(1); G.order({ kind: 'spot', purpose: 'routes', cell: FARRIGHT, env: FAIR }); run(G, 5, 0.1, FAIR); G.advance(0.1, { dark: true });
  check(G.drones()[0].phase === 'home' && G.log().some((e) => e.type === 'abort' && /dark/i.test(e.text)), 'darkness in the air also sends it home');
  const H = fresh(1); H.order({ kind: 'spot', purpose: 'routes', cell: FARRIGHT, env: FAIR }); run(H, 5, 0.1, FAIR); H.advance(0.1, { wind: 15 });
  check(H.drones()[0].phase === 'home' && H.log().some((e) => e.type === 'abort' && /windy/i.test(e.text)), 'strong wind in the air also sends it home');
  pass('rain, wind and dusk turn a drone in the air for home; on the ground it waits');
}
{
  const F = fresh(1); F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR });
  let n = 0; while (F.drones()[0].phase !== 'survey' && n++ < 5000) F.advance(0.1, FAIR);
  F.advance(1, FAIR); F.advance(0.1, { rain: true }); n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 5000) F.advance(0.1, { rain: true });
  check(F.knownAll().every((k) => k === null) && F.log().some((e) => e.type === 'abort'), 'a survey cut short by rain gives no reading: nothing on the map');
  const G = fresh(1); G.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR });
  n = 0; while (G.drones()[0].phase !== 'home' && n++ < 5000) G.advance(0.1, FAIR);
  G.advance(0.1, { rain: true }); n = 0; while (G.drones()[0].phase !== 'pad' && n++ < 5000) G.advance(0.1, { rain: true });
  check(G.knownAll().filter((k) => k).length === 9, 'a survey finished before the rain still reaches the map when the drone lands');
  pass('a survey cut short gives nothing; a survey finished before the weather turned still uploads');
}

// ---------- the island sweep ----------
{
  const F = fresh(2), r = F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  check(r.ok && r.spots > 20 && r.spots <= 36 && r.drones.length === 2, 'an island order starts a sweep for both drones: ' + J(r));
  check(F.order({ kind: 'island', purpose: 'routes', env: FAIR }).code === 'busy' && F.order({ kind: 'island', purpose: 'soil', env: FAIR }).code === 'no_drone', 'a second sweep for the same purpose is refused as under way; another purpose as no drone free');
  let t = 0, last = F.knownAll().filter((k) => k).length, uploads = F.log().filter((e) => e.type === 'upload').length, ok = true, peakOut = 0;
  const dtq = 0.25;
  while (t < 3000) {
    F.advance(dtq, FAIR); t += dtq;
    const ks = F.knownAll().filter((k) => k).length, up = F.log().filter((e) => e.type === 'upload').length;
    if (ks !== last && up === uploads) ok = false;   // the map changed with no upload in the log
    last = ks; uploads = up; peakOut = Math.max(peakOut, F.drones().filter((d) => d.phase !== 'pad').length);
    if (!F.campaigns().some((c) => c.status === 'active') && F.drones().every((d) => d.phase === 'pad')) break;
  }
  check(ok, 'during the whole sweep the map changed only at an upload');
  const cov = F.coverage(), camp = F.campaigns()[0];
  check(camp.status === 'done' && F.log().some((e) => e.type === 'campaign'), 'the sweep ends and the log says so');
  check(cov.any + cov.far === 256 && cov.routes === cov.any && cov.soil === 0 && cov.far > 0 && cov.far < 40, 'the sweep covers every cell a spot in link range can see (' + cov.any + ' known, ' + cov.far + ' stay fog because they are too far)');
  check(peakOut === 2, 'both drones flew at once');
  check(t > 60 && t < 1200, 'the whole island sweep for routes took ' + Math.round(t) + ' s of flying, landing and charging');
  check(F.log().filter((e) => e.type === 'launch').length >= 3, 'the sweep needs more than two trips: the batteries are small (' + F.log().filter((e) => e.type === 'launch').length + ' trips)');
  F.knownAll().forEach((k, i) => { if (k) check(k.routes.slope === TRUTH[i].slope && k.routes.wetness === TRUTH[i].wetness && k.routes.surface === TRUTH[i].surface && k.routes.protectedHabitat === TRUTH[i].protectedHabitat, 'cell ' + i + ' holds exactly what the ground holds'); });
  check(F.order({ kind: 'island', purpose: 'routes', env: FAIR }).code === 'nothing_new' && /too far/.test(F.order({ kind: 'island', purpose: 'routes', env: FAIR }).why), 'a second sweep for routes is refused: nothing new, the rest too far');
  F.drones().forEach((d) => check(d.battery >= C.reserve - 1e-9, 'no drone was ever below the reserve on landing'));
  pass('the island sweep: both drones, several trips, all reachable cells known, the far corners stay fog, the map only changes at an upload');
}
{
  const F = fresh(2); F.order({ kind: 'island', purpose: 'soil', env: FAIR }); untilIdle(F, 3000);
  const c1 = F.coverage(); check(c1.soil === c1.any && c1.routes === 0 && c1.water === 0, 'a soil sweep gives soil readings only');
  const k = F.knownAll().findIndex((x) => x); check(F.known(k).soil.kind === TRUTH[k].soil.kind && F.known(k).soil.depthCm === TRUTH[k].soil.depthCm, 'a soil reading is the measured kind and depth');
  F.order({ kind: 'island', purpose: 'water', env: FAIR }); untilIdle(F, 3000);
  F.order({ kind: 'island', purpose: 'routes', env: FAIR }); untilIdle(F, 3000);
  const c2 = F.coverage(); check(c2.everything === c2.any && c2.any === 256 - c2.far, 'after soil, water and routes every reachable cell holds all three');
  check(F.order({ kind: 'island', purpose: 'everything', env: FAIR }).code === 'nothing_new', 'a sweep for everything is then refused: nothing new');
  const G = fresh(2); G.order({ kind: 'island', purpose: 'everything', env: FAIR }); untilIdle(G, 6000);
  check(J(G.knownAll()) !== null && G.coverage().everything === c2.everything, 'one sweep for everything gives the same three readings on the same cells');
  check(G.log().filter((e) => e.type === 'launch').length > F.log().filter((e) => e.type === 'launch').length / 3, 'everything takes more flying than routes alone');
  pass('purposes: routes, soil and water give their own readings; everything gives all three; a repeat is refused');
}

// ---------- the sweep waits for weather and for a full battery ----------
{
  const F = fresh(1); F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  let n = 0; while (!F.campaigns()[0].queue.length || F.drones()[0].phase !== 'pad') { F.advance(0.25, FAIR); if (n++ > 4000) break; }
  check(F.drones()[0].phase === 'pad' && F.drones()[0].campaign !== null, 'after its first trip the sweep drone waits on the pad');
  const rainLog = F.size(); run(F, 120, 0.5, { rain: true });
  check(F.drones()[0].phase === 'pad' && F.drones()[0].battery === 1 && F.log().slice(rainLog).every((e) => e.type === 'charged'), 'in rain it charges but does not leave');
  check(/Waiting\. Too wet to fly\./.test(F.say('D1', { rain: true })), 'its line says why it waits: ' + F.say('D1', { rain: true }));
  F.advance(0.5, FAIR); check(F.drones()[0].phase === 'climb', 'when the rain stops it goes at once (it is full)');
  pass('a sweep drone waits for a full battery and for dry weather');
}
{
  const F = fresh(1); F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  let n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 4000) F.advance(0.25, FAIR);
  F.advance(0.25, FAIR); const b = F.drones()[0].battery;
  check(F.drones()[0].phase === 'pad' && b < 1 && F.drones()[0].campaign !== null, 'after the first trip it is not full');
  F.advance(1, FAIR); check(F.drones()[0].phase === 'pad', 'a half-charged drone does not leave: it leaves only when full');
  check(/^Charging for the next trip\. \d+%\.$/.test(F.say('D1', FAIR)), 'the line says it is charging for the next trip: ' + F.say('D1', FAIR));
  const rc = F.recall(FAIR); check(rc.ok === false && F.campaigns()[0].status === 'done' && F.campaigns()[0].stopped === true && F.drones()[0].campaign === null, 'recall with nothing in the air stops the sweep');
  pass('recall on the pad stops a waiting sweep');
}
{
  const F = fresh(2); F.order({ kind: 'island', purpose: 'routes', env: FAIR }); run(F, 12, 0.1, FAIR);
  const q0 = F.campaigns()[0].queue.length, rc = F.recall(FAIR);
  check(rc.ok === true && rc.n === 2 && F.drones().every((d) => d.phase === 'home' || d.phase === 'descend' || d.phase === 'climb'), 'recall sends every drone in the air home');
  untilIdle(F, 600); check(F.campaigns()[0].status === 'done' && F.campaigns()[0].stopped && F.log().some((e) => e.type === 'campaign' && /stopped/.test(e.text)), 'the sweep is stopped, and the log says so');
  check(F.drones().every((d) => d.phase === 'pad'), 'all drones are back on the pad');
  pass('recall: drones in the air come home, the sweep is stopped');
}

// ---------- the same time gives the same result, however it is cut up ----------
{
  const mk = () => { const F = fresh(2); F.order({ kind: 'island', purpose: 'routes', env: FAIR }); F.advance(30, FAIR); F.order({ kind: 'spot', purpose: 'soil', cell: NEAR, env: FAIR }); return F; };
  const A = mk(), B = mk(), Cc = mk(); run(A, 400, 0.1, FAIR); run(B, 400, 7.3, FAIR); Cc.advance(400, FAIR);
  const norm = (F) => { const s = F.snapshot(); s.log.forEach((e) => { e.t = Math.round(e.t * 1000) / 1000; }); s.t = Math.round(s.t * 1000) / 1000; s.drones.forEach((d) => { ['x', 'z', 'agl', 'battery', 'left', 'tx', 'tz'].forEach((k) => { if (d[k] !== null) d[k] = Math.round(d[k] * 1e5) / 1e5; }); }); s.known.forEach((k) => { if (k) Object.keys(k).forEach((p) => { k[p].t = Math.round(k[p].t * 1000) / 1000; }); }); return J(s); };
  check(norm(A) === norm(Cc) && norm(B) === norm(Cc), 'advancing 400 s in 0.1 s steps, in 7.3 s steps, or in one step gives the same fleet, map and log');
  check(throws(() => A.advance(-1, FAIR)) !== null && throws(() => A.advance(NaN, FAIR)) !== null, 'time cannot run backwards or be a non-number');
  pass('time is chunk-invariant: 0.1 s, 7.3 s and 400 s steps agree');
}

// ---------- snapshot, restore and audit ----------
{
  const F = fresh(2); F.order({ kind: 'island', purpose: 'everything', env: FAIR });
  const snaps = []; for (let i = 0; i < 40; i++) { F.advance(9.7, FAIR); snaps.push(F.snapshot()); }
  snaps.forEach((s, i) => { const R = D.restoreFleet(s); check(J(R.snapshot()) === J(s), 'restore after step ' + i + ' gives the identical fleet'); });
  const R = D.restoreFleet(snaps[10]); const G = D.restoreFleet(snaps[10]); R.advance(300, FAIR); G.advance(100, FAIR); G.advance(200, FAIR);
  const F2 = D.restoreFleet(snaps[10]); F2.advance(300, FAIR);
  check(J(R.snapshot()) === J(F2.snapshot()), 'two restores from the same snapshot continue identically');
  check(J(JSON.parse(J(snaps[5]))) === J(snaps[5]), 'a snapshot survives JSON (infinite timers are stored as null)');
  const corrupt = [
    ['wrong version', (s) => { s.version = 2; }], ['extra field', (s) => { s.extra = 1; }], ['truth short', (s) => { s.truth.pop(); }],
    ['invented reading', (s) => { s.known[0] = { routes: { slope: 1, wetness: 0, protectedHabitat: false, surface: 'grass', by: 'D1', sortie: 1, t: 1 } }; s.truth[0].slope = 50; }],
    ['reading not what the ground holds', (s) => { const k = s.known.findIndex((x) => x); s.known[k].routes.slope = (s.known[k].routes.slope + 7) % 100; }],
    ['reading with no witness', (s) => { const k = s.known.findIndex((x) => x); s.known[k].routes.by = 5; }],
    ['reading with no trip number', (s) => { const k = s.known.findIndex((x) => x); s.known[k].routes.sortie = 0; }],
    ['empty known cell', (s) => { const k = s.known.findIndex((x) => x); s.known[k] = {}; }],
    ['unknown reading kind', (s) => { const k = s.known.findIndex((x) => x); s.known[k].magic = s.known[k].routes; }],
    ['extra reading field', (s) => { const k = s.known.findIndex((x) => x); s.known[k].routes.extra = 1; }],
    ['battery over full', (s) => { s.drones[0].battery = 1.5; }], ['battery below zero', (s) => { s.drones[0].battery = -0.2; }],
    ['duplicate drone id', (s) => { s.drones[1].id = s.drones[0].id; }], ['bad phase', (s) => { s.drones[0].phase = 'teleport'; }],
    ['in the air without a mission', (s) => { const d = s.drones.find((x) => x.phase === 'fly' || x.phase === 'survey'); if (d) d.mission = null; else s.drones[0].phase = 'fly'; }],
    ['on the pad but in the air', (s) => { const d = s.drones.find((x) => x.phase === 'pad'); if (d) d.agl = 3; else s.drones[0].phase = 'pad'; }],
    ['on the pad but not at the pad', (s) => { const d = s.drones.find((x) => x.phase === 'pad'); if (d) d.x += 5; else s.drones[0].phase = 'pad'; }],
    ['cannot get home', (s) => { const d = s.drones.find((x) => x.phase === 'fly' || x.phase === 'survey'); if (d) d.battery = 0.01; else s.drones[0].battery = 0.01; s.drones[0].phase = s.drones[0].phase === 'pad' ? 'fly' : s.drones[0].phase; }],
    ['flat battery in the air', (s) => { s.drones[0].phase = 'home'; s.drones[0].battery = 0; s.drones[0].mission = { order: 1, campaign: null, purpose: 'routes', stops: [], i: 0, sortie: 1, abort: null }; s.drones[0].x = s.pad.x + 20; s.drones[0].agl = 6; }],
    ['unknown campaign', (s) => { s.drones[0].campaign = 'C99'; }], ['charging in the air', (s) => { const d = s.drones.find((x) => x.phase === 'fly' || x.phase === 'survey'); if (d) d.charging = true; else s.drones[0].charging = true; s.drones[0].phase = s.drones[0].phase === 'pad' ? 'fly' : s.drones[0].phase; }],
    ['carry on the pad', (s) => { const d = s.drones.find((x) => x.phase === 'pad'); if (d) d.carry = [{ cell: 1, purpose: 'routes', sortie: 1, t: 1 }]; else s.drones[0].carry = []; s.drones[0].carry = s.drones[0].phase === 'pad' ? [{ cell: 1, purpose: 'routes', sortie: 1, t: 1 }] : s.drones[0].carry; }],
    ['bad carried cell', (s) => { s.drones[0].carry = [{ cell: 999, purpose: 'routes', sortie: 1, t: 1 }]; }],
    ['finished campaign with spots', (s) => { s.campaigns[0].status = 'done'; s.campaigns[0].queue = [{ cell: 1, x: 1, z: 1 }]; }],
    ['bad campaign spot', (s) => { s.campaigns[0].queue = [{ cell: 9999, x: 1, z: 1 }]; }], ['campaign purpose', (s) => { s.campaigns[0].purpose = 'magic'; }],
    ['log gap', (s) => { s.log[3].n = 99; }], ['log empty text', (s) => { s.log[2].text = ''; }], ['log bad type', (s) => { s.log[2].type = 'magic'; }],
    ['pad missing', (s) => { delete s.pad.x; }], ['parking spot far from the pad', (s) => { s.drones[0].hx += 5; }], ['map size', (s) => { s.at.n = 17; }], ['time negative', (s) => { s.t = -1; }]
  ];
  let k = 0; const base = snaps.find((s) => s.drones.some((d) => d.phase === 'fly' || d.phase === 'survey') && s.known.some((x) => x));
  check(!!base, 'the corruption cases start from a snapshot with a drone in the air and some map');
  corrupt.forEach((c) => { const s = JSON.parse(J(base)); c[1](s); check(throws(() => D.restoreFleet(s)) !== null, 'restore rejects corrupt data: ' + c[0]); k++; });
  pass('snapshot and restore: identical after every step; ' + k + ' kinds of corrupt data rejected');
}

// ---------- a long, mixed run: the rules hold at every step ----------
{
  let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const F = fresh(2); let prevKnown = F.knownAll(), refusedLog = 0, accepted = 0, refused = 0, minLand = 1;
  for (let step = 0; step < 700; step++) {
    const r = rnd(), env = rnd() < 0.15 ? { rain: true } : rnd() < 0.05 ? { wind: 10 } : FAIR, before = J(F.snapshot()), sz = F.size();
    if (r < 0.28) { const res = F.order({ kind: 'spot', purpose: D.PURPOSES[Math.floor(rnd() * 4)], cell: Math.floor(rnd() * 262) - 3, env }); if (res.ok) accepted++; else { refused++; check(J(F.snapshot()) === before && F.size() === sz, 'a refused order (' + res.code + ') changed something'); check(typeof res.why === 'string' && res.why.length > 5, 'a refusal has words'); } }
    else if (r < 0.36) { const res = F.order({ kind: 'island', purpose: D.PURPOSES[Math.floor(rnd() * 4)], env }); if (res.ok) accepted++; else { refused++; check(J(F.snapshot()) === before && F.size() === sz, 'a refused sweep changed something'); } }
    else if (r < 0.40) F.recall(env);
    else F.advance(rnd() * 25, env);
    const s = F.snapshot(); D.restoreFleet(s);   // the whole rule set, every step: batteries, getting home, witnesses, log
    s.log.forEach((e, i) => { if (e.n !== i + 1) check(false, 'log gap'); });
    s.drones.forEach((d) => { if (d.battery < -1e-9 || d.battery > 1 + 1e-9) check(false, 'battery out of range'); if (d.phase === 'pad' && d.battery < minLand) minLand = d.battery; });
    const nk = F.knownAll(); nk.forEach((k, i) => { if (prevKnown[i] && !k) check(false, 'a known cell was forgotten'); });
    const ups = s.log.filter((e) => e.type === 'upload').length; prevKnown = nk;
  }
  check(accepted > 20 && refused > 20, 'the run mixed ' + accepted + ' accepted and ' + refused + ' refused orders');
  check(minLand >= C.reserve - 1e-6, 'no drone ever sat on the pad with less than the 15 percent reserve (lowest ' + minLand.toFixed(3) + ')');
  pass('a 700-step random-looking run with orders, rain, wind and recalls: every step restores clean, batteries stay in range, no cell is forgotten, refusals change nothing');
}

// ---------- witnesses and routes ----------
{
  const F = fresh(2); check(F.routeWitness([PLAIN]).ok === false && /No drone has surveyed cell/.test(F.routeWitness([PLAIN]).why), 'with no survey there is no witness');
  F.order({ kind: 'spot', purpose: 'soil', cell: PLAIN, env: FAIR }); untilIdle(F, 600);
  check(F.routeWitness([PLAIN]).ok === false, 'a soil survey is no witness for a route');
  check(F.soilWitness(PLAIN).ok === true && J(F.soilWitness(PLAIN).witness) === J({ groundExcavatable: true }) && F.soilWitness(PLAIN).by === 'D1', 'a soil sample gives the one soil fact a drone knows, and names the drone');
  check(F.soilWitness(CORNER).ok === false, 'no sample, no soil witness');
  const m = F.soilMass(PLAIN); check(m && m.bedrock === 1300 && Object.keys(m).join() === 'topsoil,clay,sand,gravel,rubble,bedrock' && F.soilMass(CORNER) === null, 'the soil ledger cell from a sample: dry kg by material, nothing for unsampled ground');
  const k = TRUTH[PLAIN].soil; check(m[k.kind] === Math.round({ sand: 1500, topsoil: 1100, clay: 1500, gravel: 1600 }[k.kind] * k.depthCm / 100), 'the mass is density times depth');
  const G = fresh(2); G.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR }); G.order({ kind: 'spot', purpose: 'routes', cell: cellAt(7, 8), env: FAIR }); untilIdle(G, 600);
  const cells = [cellAt(7, 6), cellAt(7, 7), cellAt(7, 8)];
  check(G.routeWitness(cells).ok && J(G.routeWitness(cells).witness) === J({ surveyorAtSite: true }) && G.routeWitness([cellAt(7, 6), cellAt(7, 9)]).by.join() === 'D1,D2', 'the route witness is given for cells two drones surveyed, and names both');
  check(G.routeWitness(cells.concat([cellAt(7, 12)])).ok === false, 'one unsurveyed cell on the route and there is no witness');
  check(G.routeWitness([]).ok === false && G.routeWitness(null).ok === false, 'no cells, no witness');
  pass('witnesses: a route witness only for cells a drone surveyed for routes; a soil witness only for sampled cells');
}
{
  const F = fresh(2); F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  const places = [{ id: 'a', name: 'A', cell: cellAt(10, 5) }, { id: 'b', name: 'B', cell: cellAt(5, 9) }, { id: 'c', name: 'C', cell: cellAt(15, 15) }];
  check(F.routes(cellAt(7, 7), places).length === 0, 'before any survey no route is found');
  untilIdle(F, 3000);
  const rs = F.routes(cellAt(7, 7), places); check(rs.length === 2 && rs.every((r) => r.cells[0] === cellAt(7, 7) && r.steps === r.cells.length && r.cost > 0), 'routes are found only to the places a drone has surveyed (the far corner is not): ' + rs.length + ' ' + J(rs.map((r) => r.id)));
  rs.forEach((r) => r.cells.forEach((k) => check(F.isKnown(k, 'routes') && TRUTH[k].wetness < 2 && TRUTH[k].slope <= 15 && !TRUTH[k].protectedHabitat, 'a found route crosses only surveyed, legal ground (cell ' + k + ')')));
  const avoid = rs[0].cells.slice(1, -1); const rs2 = F.routes(cellAt(7, 7), places, avoid); check(!rs2.length || !rs2.some((r) => r.id === rs[0].id && J(r.cells) === J(rs[0].cells)), 'a route keeps off cells it is told to avoid');
  const fogCell = F.knownAll().findIndex((k) => !k); check(fogCell >= 0 && F.routes(fogCell, places).length === 0, 'from an unsurveyed start there is no route');
  pass('found routes: the planner runs on drone data only and never crosses fog or illegal ground');
}

// ---------- the one-line status of a drone ----------
{
  const F = fresh(1), words = (s) => s.split(/\s+/).length; const seen = {};
  F.order({ kind: 'spot', purpose: 'soil', cell: NEAR, env: FAIR });
  for (let i = 0; i < 4000; i++) { const d = F.drones()[0], s = F.say('D1', FAIR); seen[d.phase] = s; check(words(s) <= 8 && s.length <= 40, 'a status line stays short: ' + s); F.advance(0.1, FAIR); if (d.phase === 'pad' && i > 10) break; }
  check(/^Taking off\.$/.test(seen.climb) && /^Flying out\. \d+ m to go\.$/.test(seen.fly) && /^Soil sample\. \d+ s left\.$/.test(seen.survey) && /^Coming home\. \d+ m to go\.$/.test(seen.home) && seen.descend === 'Landing.' && seen.upload === 'Sending the data.' && /^Charging\. \d+%\.$/.test(seen.pad), 'each phase has its plain line: ' + J(seen));
  check(fresh(1).say('D1', FAIR) === 'Ready on the pad.', 'a full drone on the pad is ready');
  check(throws(() => F.say('D9', FAIR)) !== null, 'no such drone');
  pass('status lines: one short sentence per phase, eight words or fewer');
}

// ---------- the next-goal rules ----------
{
  const g = (o) => D.nextGoal(Object.assign({ stage: 'done', dark: false, out: 0, known: 0, found: 0, jobs: 0 }, o));
  check(g({}).id === 'D06' && g({}).text === 'Send a drone to survey.', 'quiet time, nothing surveyed: Send a drone to survey.');
  check(g({ known: 20 }).id === 'D05' && g({ known: 20, found: 2 }).id === 'D04' && g({ known: 20, found: 2 }).text === 'A drone found a route. Build it.', 'once surveyed it says no route yet, then a route was found');
  check(g({ jobs: 1, found: 1 }).id === 'D03' && g({ out: 1, jobs: 1 }).id === 'D02' && g({ dark: true, out: 1 }).id === 'D01', 'a job waits for a robot; a drone out; the dark comes first');
  check(D.nextGoal({ stage: 'evening', known: 0 }) === null && D.nextGoal({ stage: 'jobs' }) === null && D.nextGoal(null) === null, 'at any other stage the drone rules say nothing');
  const md = fs.readFileSync(path.join(__dirname, '..', '..', 'DRONES.md'), 'utf8');
  D.GOAL_RULES.forEach((r, i) => { const line = md.split('\n').find((l) => l.indexOf('| ' + r.id + ' |') === 0); check(!!line, 'DRONES.md has a row for ' + r.id); const say = r.text({}); check(line.indexOf(say) > 0, 'the DRONES.md row for ' + r.id + ' says: ' + say); });
  const order = D.GOAL_RULES.map((r) => md.indexOf('| ' + r.id + ' |')); check(order.every((v, i) => i === 0 || v > order[i - 1]), 'the rows in DRONES.md are in the same order as the code');
  pass('next-goal rules D01 to D06: each has a case, and the table in DRONES.md equals the code');
}

// ---------- more rules: survey times, what each purpose reads, who is sent, what a recall or a storm returns ----------
{
  const T = {}; D.PURPOSES.forEach((p) => {
    const F = fresh(1); F.order({ kind: 'spot', purpose: p, cell: NEAR, env: FAIR }); untilIdle(F, 600);
    const lg = F.log(), a = lg.find((e) => e.type === 'arrive'), sv = lg.find((e) => e.type === 'survey'); T[p] = sv.t - a.t;
    check(near(T[p], { routes: 3, soil: 6, water: 3, everything: 9 }[p], 1e-4) && sv.cell === NEAR, 'a ' + p + ' survey hovers ' + { routes: 3, soil: 6, water: 3, everything: 9 }[p] + ' s over the spot (took ' + T[p].toFixed(2) + ' s)');
  });
  check(T.routes === 3 || near(T.routes, 3, 1e-4), 'routes 3 s, soil 6 s, water 3 s, everything 9 s');
  const W = fresh(2); W.order({ kind: 'island', purpose: 'water', env: FAIR }); untilIdle(W, 4000);
  W.knownAll().forEach((k, i) => { if (k) check(k.water && !k.routes && !k.soil && k.water.wetness === TRUTH[i].wetness && near(k.water.heightM, TRUTH[i].h, 1e-6) && k.water.floods === (TRUTH[i].h < 1.3), 'a water reading holds wetness, height and the flood flag (cell ' + i + ')'); });
  check(W.knownAll().some((k) => k && k.water.floods) && W.knownAll().some((k) => k && !k.water.floods), 'some cells flood in a storm and some do not');
  const E = fresh(1); E.order({ kind: 'spot', purpose: 'routes', cell: NEAR, env: FAIR }); untilIdle(E, 600);
  const kk = D.footprint(AT, centre(NEAR).x, centre(NEAR).z)[0];
  check(E.isKnown(kk, 'routes') && !E.isKnown(kk, 'soil') && !E.isKnown(kk, 'everything') && !E.isKnown(kk, 'water') && !E.isKnown(0, 'routes'), 'a cell with routes data only is known for routes and not for everything');
  pass('survey times by purpose, the water reading, and what "known" means');
}
{
  const F = fresh(1); F.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR }); F.advance(0.1, FAIR); F.advance(0.1, { rain: true });
  let n = 0; while (F.drones()[0].phase !== 'pad' && n++ < 5000) F.advance(0.1, { rain: true });
  F.advance(10, { rain: true }); check(F.drones()[0].battery <= 1 && F.drones()[0].battery === 1, 'a drone that turned back at once is topped up to exactly full and no more');
  const G = fresh(2); G.order({ kind: 'spot', purpose: 'routes', cell: PLAIN, env: FAIR }); let q = 0; while (G.drones()[0].phase !== 'pad' && q++ < 5000) G.advance(0.1, FAIR);
  G.advance(1, FAIR); check(G.drones()[0].battery < 1 && G.drones()[1].battery === 1, 'D1 is still charging and D2 is full');
  const r = G.order({ kind: 'spot', purpose: 'soil', cell: NEAR, env: FAIR }); check(r.ok && r.drone === 'D2', 'the order goes to the drone with the most battery (D2)');
  check(F.order({ kind: 'spot', purpose: 'routes', cell: 256, env: FAIR }).code === 'cell' && F.order({ kind: 'spot', purpose: 'routes', cell: 255, env: FAIR }).code !== 'cell', 'cell 256 is off the map (255 is the last one)');
  pass('a quick turn-back never overcharges; the freshest drone is sent; the last cell of the map is 255');
}
{
  const F = fresh(2); F.order({ kind: 'island', purpose: 'routes', env: FAIR }); run(F, 20, 0.1, FAIR);
  const c0 = F.campaigns()[0], left = F.drones().reduce((a, d) => a + (d.mission ? d.mission.stops.length - d.mission.i : 0), 0), q0 = c0.queue.length;
  check(left > 5 && q0 > 5, 'in the air with spots to fly and spots still queued');
  F.advance(0.01, { rain: true });
  const c1 = F.campaigns()[0]; check(c1.queue.length === q0 + left, 'rain sends the drones home and every spot they had not yet surveyed goes back on the sweep (' + c1.queue.length + ' = ' + q0 + ' + ' + left + ')');
  check(F.drones().every((d) => d.mission === null || d.mission.stops.length === d.mission.i), 'their trips are cut to what they had done');
  run(F, 100, 0.5, { rain: true }); check(F.drones().every((d) => d.phase === 'pad') && c1.status === 'active' && F.campaigns()[0].status === 'active', 'the sweep waits on the pad, still active');
  untilIdle(F, 4000); check(F.campaigns()[0].status === 'done' && F.coverage().routes === 256 - F.coverage().far, 'when the weather clears the sweep finishes every spot');
  pass('rain returns the unflown spots to the sweep; after the rain the sweep finishes');
}
{
  const F = fresh(1); F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  let n = 0; while (F.drones()[0].phase !== 'pad' || F.drones()[0].campaign === null || n < 5) { F.advance(0.25, FAIR); n++; if (n > 8000) break; }
  check(F.drones()[0].phase === 'pad' && F.drones()[0].campaign !== null && F.campaigns()[0].queue.length > 0, 'the sweep drone is back on the pad with the sweep still to fly');
  const before = J(F.snapshot()), r = F.order({ kind: 'spot', purpose: 'soil', cell: NEAR, env: FAIR });
  check(r.ok === false && r.code === 'no_drone' && J(F.snapshot()) === before, 'a drone that belongs to a sweep is not given another order');
  pass('a sweep keeps its drones');
}
{
  const F = fresh(2); let seenOpen = false, ok = true;
  F.order({ kind: 'island', purpose: 'routes', env: FAIR });
  for (let t = 0; t < 4000; t += 0.25) {
    F.advance(0.25, FAIR); const c = F.campaigns()[0];
    if (c.queue.length === 0 && F.drones().some((d) => d.mission)) { seenOpen = true; if (c.status !== 'active') ok = false; }
    if (c.status === 'done' && F.drones().some((d) => d.mission)) ok = false;
    if (c.status === 'done') break;
  }
  check(seenOpen && ok, 'the sweep stays open until the last drone has landed (spots all handed out, drones still in the air, campaign still active)');
  pass('a sweep ends only when the last drone is down');
}
{   // a sweep that cannot reach a spot on a full battery drops it (the numbers are made harder for this one test)
  const keep = C.flyDrain; C.flyDrain = 0.06;
  try {
    const F = fresh(2), r = F.order({ kind: 'island', purpose: 'routes', env: FAIR }); check(r.ok, 'the strained sweep is accepted');
    untilIdle(F, 6000); const c = F.campaigns()[0];
    check(c.status === 'done' && c.abandoned > 0 && /spots were too far/.test(F.log().filter((e) => e.type === 'campaign')[0].text), 'spots that no full battery can reach are dropped and counted (' + c.abandoned + '), and the log says so');
    F.drones().forEach((d) => check(d.phase === 'pad' && d.battery > 0.1, 'no drone is lost'));
    pass('a spot no full battery can reach is dropped, counted and told');
  } finally { C.flyDrain = keep; }
}
{   // spots a sweep drone would fly again are skipped when a spot order already surveyed them
  const spot = cellAt(4, 15), F = fresh(3);
  check(F.order({ kind: 'spot', purpose: 'routes', cell: spot, env: FAIR }).ok, 'the spot drone goes to the last row');
  check(F.order({ kind: 'island', purpose: 'routes', env: FAIR }).ok, 'the sweep starts with the other two drones');
  untilIdle(F, 4000);
  const n = F.log().filter((e) => e.type === 'survey' && e.cell === spot).length; check(n === 1, 'that spot was surveyed once, not again by the sweep (' + n + ')');
  const spots = F.log().filter((e) => e.type === 'survey').length; check(spots < D.lattice(16).length, 'the sweep flew fewer spots than the whole lattice (' + spots + ' of 36)');
  pass('a sweep skips spots that are already surveyed');
}
{   // routes never cross fog
  const F = fresh(2); F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(4, 5), env: FAIR }); F.order({ kind: 'spot', purpose: 'routes', cell: cellAt(10, 5), env: FAIR }); untilIdle(F, 600);
  const a = cellAt(4, 5), b = cellAt(10, 5);
  check(F.isKnown(a, 'routes') && F.isKnown(b, 'routes') && F.routes(a, [{ id: 'b', name: 'B', cell: b }]).length === 0, 'both ends are surveyed but the ground between is fog: no route is found');
  const mid = fresh(1); mid.order({ kind: 'spot', purpose: 'routes', cell: cellAt(7, 5), env: FAIR }); untilIdle(mid, 600);
  check(mid.routes(cellAt(6, 5), [{ id: 'f', name: 'F', cell: cellAt(10, 5) }]).length === 0 && mid.routes(cellAt(6, 5), [{ id: 'g', name: 'G', cell: cellAt(8, 5) }]).length === 1, 'a route to a fog cell is refused; a route inside the surveyed block is found');
  pass('routes are planned only over surveyed cells');
}

// ---------- the parking slots: each drone leaves from and returns to its own slot on the pad ----------
{
  const F2 = fresh(2), F1 = fresh(1);
  const d2 = F2.drones(), ring = d2.map((d) => dist({ x: d.hx, z: d.hz }, PAD));
  check(ring.every((r) => near(r, 1.3, 1e-4)) && dist({ x: d2[0].hx, z: d2[0].hz }, { x: d2[1].hx, z: d2[1].hz }) > 2, 'two drones park on a ring of 1.3 m round the pad centre, apart from each other');
  check(near(F1.drones()[0].hx, PAD.x, 1e-9) && near(F1.drones()[0].hz, PAD.z, 1e-9), 'a lone drone parks at the pad centre');
  // the sweep plans every sortie from the drone's own slot: compare the number of spots with an independent plan over a range of battery reserves
  const keep = C.reserve; let differs = 0;
  try {
    for (let r = 0.05; r < 0.75; r += 0.0004) {
      C.reserve = r; const F = fresh(2); const o = F.order({ kind: 'island', purpose: 'routes', env: FAIR }); if (!o.ok) continue;
      const dr = F.drones(), q = F.campaigns()[0].queue, seq = [];
      dr.forEach((d) => { if (d.mission) d.mission.stops.forEach((st) => seq.push({ d: d.id, st })); }); q.forEach((st) => seq.push({ d: null, st }));
      const all = seq.map((e) => e.st); let at = 0;
      for (const d of dr) {
        const home = { x: d.hx, z: d.hz }, got = d.mission ? d.mission.stops.length : 0; let b = 1 - D.climbCost(), px = home.x, pz = home.z, n = 0;
        for (let i = at; i < all.length; i++) { const st = all[i], b2 = b - D.legCost(dist({ x: px, z: pz }, st)) - D.hoverCost('routes'); if (b2 - D.returnCost(dist(st, home)) < r - 1e-9) break; n++; b = b2; px = st.x; pz = st.z; }
        if (n !== got) differs++; at += got;
      }
    }
  } finally { C.reserve = keep; }
  check(differs === 0, 'for 1750 different reserves, every sortie holds exactly the spots an independent plan from the slot allows (' + differs + ' differ)');
  pass('parking slots: apart, on the pad, and every plan starts and ends at the drone\'s own slot');
}

console.log('ALL ' + passes + ' GROUPS PASSED');
