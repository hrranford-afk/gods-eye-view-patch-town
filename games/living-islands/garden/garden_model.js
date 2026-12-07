/* THE FIRST GARDEN PLOT, the pure model (no THREE, no page: runs under node, tests in garden/tests/test_garden.js).
   Owner, 6 December 10:15 (GIFT_MASTER_PLAN.md: "gardening comes right after the road. Robots plant flowers, grow food, and tend small plots").
   Drawings: atlas/pack_5dec/Drawings/13-Tiller, 14-Five-steps, 14-Watering, 02-Water-trailer; GUIDE.txt sections 13 and 14.
   ONE plot, ONE robot. Two short rows side by side: corn and flowers. The robot drives a lane beside the rows and its wrist tool reaches over them.
   THE FIVE STEPS (drawing 14-Five-steps), each done on both rows before the next begins:
     1 mark    a stake at each end of the row and a string between (the stake reel on the wrist)
     2 till    the tiller's tines are lowered, dragged down the row and LIFTED before the robot travels (GUIDE 13)
     3 sow     the seed drill drops one seed in every place of the row
     4 hose    the spray head goes on the wrist and the tank hose is connected at both ends
     5 water   the spray head stands over each place until its soil has had enough; the soil darkens (the page reads the water in the soil)
   PARTS       the garden parts are added to the road parts table (head/road_model.js PARTS), so the same fit rule decides, with the same plain words: two mount sizes, payload, tip, tow.
               water tank LARGE (30 kg and 120 litres); stake reel, soil tiller, seed drill, spray head SMALL, on the wrist socket, one at a time.
               A robot that cannot take the tank (the crab) takes a tow hitch and tows it on a trailer. A robot that can (the collector, the roller) carries it.
   COUNTED     seed by the seed:  box + drill + in the ground = what the box held, for each crop. A place takes one seed, once.
               water by the millilitre (whole numbers):  tank + in the soil + spilt + drunk by the plants + dried to the air = what was filled. An empty tank stops the flow.
               stakes: reel + in the ground = 4.
   TIME        the plot has its own clock in game hours. Work seconds move it (HOUR_S seconds to the hour); "next morning" runs it fast to 06:00; either way the same hours pass.
               A plant grows by the hours in which it had water to drink (never by frames): seed, sprout, seedling, young, grown. With dry soil it waits. Soil dries a little every hour.
               Every morning the robot waters the places that have dried below TEND_BELOW (tending).
   SAVE        the whole state is plain data: save() gives a string, load() gives the state back. A place that has its seed refuses another, so a reload after sowing cannot sow twice.
   NOT HERE    no harvest, no price, no bees, no jobs board, no weather, no night. All numbers are game numbers (PROPOSALS), not farming.
   HONEST      the model says the tank may ride on a trailer (the crab), and counts it by the tow rule; the page of this step draws only a tank carried on the robot.
               The robot drives straight to the plot from where it stands (no route planning: the plot is suggested on open ground beside the camp). */
(function (root) {
'use strict';
const NODE = typeof module !== 'undefined' && module.exports;
const RM = NODE ? require('../head/road_model.js') : root.LI_ROAD_MODEL;
const PI = Math.PI, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const no = (why, text) => ({ ok: false, why, text });

const C = {
  LEN: 3, CELL: .5, N: 6,            /* m: a row; a place for one plant; places in a row */
  ROW_U: [1.85, 2.5],               /* m: the rows lie this far to the right of the lane the robot drives */
  CROPS: ['corn', 'flower'],
  LANE: [-1.2, 4.2],                 /* m along the rows: the lane must be drivable from here to here */
  TANK_L: 120,                       /* litres in a full tank (PROPOSAL) */
  SEED_BOX: 8,                       /* seeds of each crop in the box: six are sown, two stay */
  STAKES: 4,
  V: .9, V_MARK: .5, V_TILL: .36, V_SOW: .45, V_WATER: .45, TURN: 1.1,   /* m/s on the way and at each job; rad/s turning on the spot */
  T: { tool: 2.6, load: 1.4, hose: 2.2, stake: .7, seed: .4, valve: .3,     /* s (tool: the old change at the rack; kept, no longer used) */
    park: 2, door: 2, reach: 2, clear: 1.5 },                             /* s, a tool change (owner, 6 December): the arm comes over the back; the wing cases lift; a reach into the toolbox; the arm lifts clear; they close */
  FLOW: 1250,                        /* mL a second through the spray head */
  WET_TO: 2000, CAP: 2600,           /* mL: the spray stays over a place until its soil holds WET_TO; more than CAP runs off (spilt) */
  TEND_BELOW: 1500,                  /* mL: in the morning a sown place drier than this is watered again */
  USE: 40, DRY: 10,                  /* mL an hour: what a growing plant drinks; what dries out of wet soil */
  HOUR_S: 60,                        /* real seconds of work to one game hour */
  FF: 4,                             /* game hours a second while "next morning" runs */
  START_H: 8, MORNING: 6,            /* the clock starts at 08:00 on day 0; morning is 06:00 */
  STAGES: [{ id: 'seed', h: 0, name: 'seed' }, { id: 'sprout', h: 10, name: 'sprout' }, { id: 'seedling', h: 34, name: 'seedling' }, { id: 'young', h: 60, name: 'young plant' }, { id: 'grown', h: 90, name: 'grown' }],
  SUB: 1 / 30
};

/* ---------------------------------------------------------------- the garden parts (PROPOSAL masses; prices from GUIDE.txt section 17 where it gives one) ---------------------------------------------------------------- */
const PARTS = {
  water_tank: { id: 'water_tank', name: 'Water tank', size: 'large', where: ['top'], mass: 30, capacity: C.TANK_L, towable: true, price: 180, proposal: true, text: 'A tank of counted water with a tap and a hose.', joints: {} },
  stake_reel: { id: 'stake_reel', name: 'Stake reel', size: 'small', where: ['top'], mass: 3, price: 28, proposal: true, text: 'Stakes and a reel of string. Marks a row.', joints: {}, prefer: ['wrist'] },
  soil_tiller: { id: 'soil_tiller', name: 'Soil tiller', size: 'small', where: ['top'], mass: 8, price: 65, proposal: true, text: 'Curved tines break the soil. Lift before travel.', joints: {}, prefer: ['wrist'] },
  seed_drill: { id: 'seed_drill', name: 'Seed drill', size: 'small', where: ['top'], mass: 4, price: 50, proposal: true, text: 'Drops one counted seed at a time.', joints: {}, prefer: ['wrist'] },
  spray_head: { id: 'spray_head', name: 'Spray head', size: 'small', where: ['top'], mass: 2, price: 30, proposal: true, text: 'A rose on the tank hose. Waters a row.', joints: {}, prefer: ['wrist'] }
};
if (RM) for (const k in PARTS) if (!RM.PARTS[k]) RM.PARTS[k] = PARTS[k];
const TOOLS = ['stake_reel', 'soil_tiller', 'seed_drill', 'spray_head'];
/* THE TOOLBOX (owner, 6 December): the tools live inside the robot, under the two wing cases over its back, two under each. A tool is in the toolbox or on the wrist, nowhere else. */
const BOX = { stake_reel: { wing: 'left', place: 'front' }, spray_head: { wing: 'left', place: 'rear' }, soil_tiller: { wing: 'right', place: 'front' }, seed_drill: { wing: 'right', place: 'rear' } };
const ORDER = ['family', 'roller', 'barge', 'crab'];   /* who is asked first: a robot that carries the tank itself before one that must tow it */

/* where the tank goes for a robot kind, by the parts rule: on the robot, or on a trailer it tows. Nothing is kept: a trial on a spare world. */
function tankPlan(kind) {
  kind = RM.kindOf(kind); if (!kind || RM.FRAMES[kind].towed) return no('unknown_robot', 'there is no such robot');
  const W = RM.create(); RM.addRobot(W, 'r', kind); return fitTank(W, 'r');
}
function fitTank(W, id) {
  const wr = RM.canFit(W, id, 'wrist', 'soil_tiller'); if (!wr.ok) return wr;                       /* (the wrist must take the heaviest tool) */
  const on = RM.place(W, id, 'water_tank'); if (on.ok) return { ok: true, tankOn: id, mount: on.mount, trailer: null };
  const h = RM.place(W, id, 'tow_hitch'); if (!h.ok) return Object.assign({}, on, { text: on.text + ', and it cannot take a hitch: ' + h.text });
  const tid = id + '_trailer'; RM.addTrailer(W, tid); const t = RM.hitchTrailer(W, id, tid); if (!t.ok) { delete W.units[tid]; return t; }
  const b = RM.place(W, tid, 'water_tank'); if (!b.ok) return Object.assign({}, b, { text: on.text + '; on the trailer: ' + b.text });
  return { ok: true, tankOn: tid, mount: b.mount, trailer: tid, refusedOnRobot: on.text };
}

/* ---------------------------------------------------------------- the plot ---------------------------------------------------------------- */
/* a point of the plot: s metres along the rows, u metres to the right of the lane */
const at = (P, s, u) => ({ x: P.x + Math.sin(P.yaw) * s + Math.cos(P.yaw) * u, z: P.z + Math.cos(P.yaw) * s - Math.sin(P.yaw) * u });
const cellS = i => C.CELL * (i + .5);
/* can a plot lie here? ground.ok(x, z) -> { ok } or { ok: false, text } says whether a robot can drive a point (the page gives the road's own terrain rule) */
function checkPlot(ground, P) {
  for (let s = C.LANE[0]; s <= C.LANE[1] + 1e-6; s += .6) for (const u of [-.7, 0, .7]) { const q = at(P, s, u), r = ground.ok(q.x, q.z); if (!r.ok) return no('lane', 'the robot cannot drive beside the rows there: ' + (r.text || 'bad ground')); }
  for (let s = -.3; s <= C.LEN + .3 + 1e-6; s += .55) for (const u of [C.ROW_U[0] - .4, C.ROW_U[1] + .4]) { const q = at(P, s, u), r = ground.ok(q.x, q.z); if (!r.ok) return no('rows', 'the rows cannot lie there: ' + (r.text || 'bad ground')); }
  return { ok: true };
}
/* the four corner stakes of the suggested plot */
const corners = P => [at(P, -.25, C.ROW_U[0] - .45), at(P, C.LEN + .25, C.ROW_U[0] - .45), at(P, C.LEN + .25, C.ROW_U[1] + .45), at(P, -.25, C.ROW_U[1] + .45)];

function create(o) {
  o = o || {}; const tankL = o.tankL === undefined ? C.TANK_L : clamp(Math.round(o.tankL), 0, C.TANK_L), box = o.seedBox === undefined ? C.SEED_BOX : Math.max(0, Math.round(o.seedBox));
  const G = { v: 1, phase: 'suggested', why: null, t: 0, acc: 0, clock: C.START_H, ff: null, plot: { x: o.x || 0, z: o.z || 0, yaw: o.yaw || 0 },
    rows: C.CROPS.map((crop, r) => ({ crop, u: C.ROW_U[r], stakes: 0, string: 0, cells: Array.from({ length: C.N }, () => ({ marked: false, tilled: false, seed: 0, water: 0, g: 0, da: 0, ya: 0 })) })),
    seed: {}, crate: {}, stakes: { reel: C.STAKES, ground: 0, origin: C.STAKES }, water: { filled: tankL * 1000, tank: tankL * 1000, spilt: 0, drunk: 0, dried: 0, fa: 0 },
    hose: false, valve: false, doors: { open: 0, want: 0 }, W: RM.create(), team: null, bot: null, tasks: [], job: null, log: [], waterings: 0, mornings: 0 };
  for (const c of C.CROPS) G.seed[c] = { origin: box, box, drill: 0, ground: 0 };
  for (const c of C.CROPS) G.crate[c] = 0;   /* the crate starts empty: nothing has been picked yet */
  if (o.ground) { const r = checkPlot(o.ground, G.plot); if (!r.ok) { G.phase = 'refused'; G.why = r.text; } }
  return G;
}
const note = (G, type, o) => { G.log.push(Object.assign({ n: G.log.length + 1, t: +G.t.toFixed(2), h: +G.clock.toFixed(2), type }, o || {})); if (G.log.length > 400) G.log.splice(0, G.log.length - 400); };

/* ---------------------------------------------------------------- counting ---------------------------------------------------------------- */
const soilSum = G => { let s = 0; for (const r of G.rows) for (const c of r.cells) s += c.water; return s; };
function seeds(G) { const o = {}; for (const r of G.rows) { const s = G.seed[r.crop]; o[r.crop] = { box: s.box, drill: s.drill, ground: s.ground, origin: s.origin, all: s.box + s.drill + s.ground }; } return o; }
function water(G) { const w = G.water, soil = soilSum(G); return { tank: w.tank, soil, spilt: w.spilt, drunk: w.drunk, dried: w.dried, filled: w.filled, all: w.tank + soil + w.spilt + w.drunk + w.dried }; }
/* everything that must always be true; an empty list is good */
function audit(G) {
  const bad = [], int = n => Number.isInteger(n) && n >= 0;
  for (const r of G.rows) { const s = G.seed[r.crop]; let inG = 0; for (const c of r.cells) { if (c.seed !== 0 && c.seed !== 1) bad.push(r.crop + ': a place holds ' + c.seed + ' seeds'); inG += c.seed; if (!int(c.water)) bad.push(r.crop + ': soil water ' + c.water); if (c.water > C.CAP) bad.push(r.crop + ': soil over its fill'); if (c.g > 0 && !c.seed) bad.push(r.crop + ': growth with no seed'); }
    const inC = G.crate ? (G.crate[r.crop] || 0) : 0; if (!int(inC)) bad.push(r.crop + ': the crate holds ' + inC);
    if (!int(s.box) || !int(s.drill) || !int(s.ground)) bad.push(r.crop + ': a seed count is not a whole number'); if (inG !== s.ground) bad.push(r.crop + ': ' + inG + ' seeds lie in the row, the count says ' + s.ground);
    if (s.box + s.drill + s.ground + inC !== s.origin) bad.push(r.crop + ' seed: ' + (s.box + s.drill + s.ground + inC) + ' is not the ' + s.origin + ' the box held'); }
  const w = water(G); for (const k of ['tank', 'soil', 'spilt', 'drunk', 'dried']) if (!int(w[k])) bad.push('water ' + k + ' is ' + w[k]); if (w.all !== w.filled) bad.push('water: ' + w.all + ' mL is not the ' + w.filled + ' mL filled');
  if (G.stakes.reel + G.stakes.ground !== G.stakes.origin) bad.push('stakes: ' + (G.stakes.reel + G.stakes.ground) + ' is not ' + G.stakes.origin);
  return bad;
}

/* ---------------------------------------------------------------- the acts (each one checked; a refusal changes nothing) ---------------------------------------------------------------- */
const toolOf = G => { if (!G.team) return null; const u = G.W.units[G.team.id], f = u && u.fitted.wrist; return f ? f.part : null; };
/* the wrist takes one tool at a time: what is on it comes off, the new one goes on by the parts rule */
function setTool(G, part) {
  if (!G.team) return no('no_robot', 'no robot has the job'); const id = G.team.id, u = G.W.units[id], had = u.fitted.wrist ? u.fitted.wrist.part : null; if (had === part) return { ok: true, same: true };
  if (G.valve) return no('valve_open', 'close the tap first'); if (had === 'spray_head') G.hose = false;
  if (had) { const r = RM.unfit(G.W, id, 'wrist'); if (!r.ok) return r; } if (!part) return { ok: true };
  const r = RM.fit(G.W, id, 'wrist', part); if (!r.ok && had) RM.fit(G.W, id, 'wrist', had); return r;
}
/* the wing cases: open is 0 (shut) to 1 (fully lifted); they move at one pace, C.T.door seconds from end to end */
const doorsOf = G => G.doors || (G.doors = { open: 0, want: 0 });
const doors = G => { const d = doorsOf(G); return { open: d.open, want: d.want, shut: d.open <= 0, lifted: d.open >= 1, moving: d.open > 0 && d.open < 1 }; };
/* where a tool is: on the wrist or in the toolbox */
const whereIs = (G, tool) => TOOLS.indexOf(tool) < 0 ? null : toolOf(G) === tool ? 'wrist' : 'toolbox';
const inBox = G => TOOLS.filter(t => toolOf(G) !== t);
/* the robot's own way to change a tool: only with the wing cases fully lifted (a tool cannot pass through a shut case) */
function takeTool(G, part) { if (TOOLS.indexOf(part) < 0) return no('no_tool', 'there is no such tool in the toolbox'); if (doorsOf(G).open < 1) return no('toolbox_shut', 'the wing cases are not open'); if (toolOf(G)) return no('wrist_full', 'the wrist already holds a tool'); return setTool(G, part); }
function stowTool(G) { if (!toolOf(G)) return no('no_tool', 'no tool is on the wrist'); if (doorsOf(G).open < 1) return no('toolbox_shut', 'the wing cases are not open'); return setTool(G, null); }
const rowOf = (G, r) => G.rows[r], cellOf = (G, r, i) => G.rows[r] && G.rows[r].cells[i];
function stake(G, r) { const row = rowOf(G, r); if (!row) return no('no_row', 'there is no such row'); if (toolOf(G) !== 'stake_reel') return no('no_reel', 'the stake reel is not on the wrist'); if (row.stakes >= 2) return no('staked', 'the row has both its stakes');
  if (G.stakes.reel < 1) return no('no_stakes', 'the reel has no stake left'); G.stakes.reel--; G.stakes.ground++; row.stakes++; note(G, 'stake', { row: r }); return { ok: true }; }
function mark(G, r, i) { const c = cellOf(G, r, i); if (!c) return no('no_place', 'there is no such place'); if (toolOf(G) !== 'stake_reel') return no('no_reel', 'the stake reel is not on the wrist'); if (rowOf(G, r).stakes < 1) return no('no_stake', 'set the first stake before the string'); c.marked = true; return { ok: true }; }
function till(G, r, i) { const c = cellOf(G, r, i); if (!c) return no('no_place', 'there is no such place'); if (toolOf(G) !== 'soil_tiller') return no('no_tiller', 'the tiller is not on the wrist'); if (!c.marked) return no('not_marked', 'mark the row first');
  if (c.seed) return no('sown', 'seed lies there: it is not tilled again'); c.tilled = true; return { ok: true }; }
/* seeds go from the box into the drill (as many as the row still needs, or as the box has) */
function loadDrill(G, r) { const row = rowOf(G, r); if (!row) return no('no_row', 'there is no such row'); if (toolOf(G) !== 'seed_drill') return no('no_drill', 'the seed drill is not on the wrist'); const s = G.seed[row.crop];
  for (const k in G.seed) if (k !== row.crop && G.seed[k].drill > 0) return no('drill_mixed', 'the drill still holds other seed');
  const need = row.cells.filter(c => !c.seed).length - s.drill, n = Math.max(0, Math.min(need, s.box)); s.box -= n; s.drill += n; if (n) note(G, 'load', { crop: row.crop, n }); return { ok: true, n }; }
/* the drill is emptied back into the box (before it takes another crop, or comes off) */
function unloadDrill(G) { let n = 0; for (const k in G.seed) { n += G.seed[k].drill; G.seed[k].box += G.seed[k].drill; G.seed[k].drill = 0; } return { ok: true, n }; }
function sow(G, r, i) { const row = rowOf(G, r), c = cellOf(G, r, i); if (!c) return no('no_place', 'there is no such place'); if (toolOf(G) !== 'seed_drill') return no('no_drill', 'the seed drill is not on the wrist');
  if (!c.tilled) return no('not_tilled', 'till the soil first'); if (c.seed) return no('already_sown', 'a seed already lies there'); const s = G.seed[row.crop]; if (s.drill < 1) return no('no_seed', 'the drill has no ' + row.crop + ' seed');
  s.drill--; s.ground++; c.seed = 1; c.g = 0; note(G, 'sow', { crop: row.crop, row: r, i }); return { ok: true }; }
/* THE HARVEST. A grown plant is picked by the robot that is at the plot; what is picked goes into the crate, counted by the crop.
   The plant that is picked still holds the seed it grew from, so that seed is counted in the crate beside the seeds still in the ground:
   box + drill + in the ground + in the crate = what the box held, for each crop. Nothing appears, nothing vanishes.
   The water stays where it was: the plant drank its share while it grew (counted as drunk) and what is left in the soil is soil water. */
function harvest(G, r, i) { const row = rowOf(G, r), c = cellOf(G, r, i); if (!c) return no('no_place', 'there is no such place');
  if (!G.bot || !G.bot.here) return no('no_robot', 'no robot is at the plot to pick it'); if (G.phase === 'refused') return no('not_now', 'the plot cannot lie there: ' + G.why);
  if (!c.seed) return no('not_sown', 'nothing is growing there: the place is empty');
  if (c.g < GROWN) return no('not_grown', 'the ' + row.crop + ' is only a ' + C.STAGES[stageOf(c.g)].name + ' yet: it is not grown');
  G.crate[row.crop] = (G.crate[row.crop] || 0) + 1; c.seed = 0; c.g = 0; c.da = 0; c.ya = 0; note(G, 'harvest', { crop: row.crop, row: r, i });
  return { ok: true, crop: row.crop, row: r, i, crate: G.crate[row.crop] }; }
/* what the crate holds, by the crop (a new plot starts with an empty crate) */
const crate = G => { const o = {}; for (const r of G.rows) o[r.crop] = G.crate[r.crop] || 0; return o; };
const crateLine = G => { const c = crate(G); return 'Crate: ' + C.CROPS.map(k => c[k] + ' ' + (k === 'corn' ? 'corn' : 'flowers')).join(', ') + '.'; };
function connectHose(G) { if (toolOf(G) !== 'spray_head') return no('no_spray', 'the spray head is not on the wrist'); G.hose = true; note(G, 'hose'); return { ok: true }; }
function openValve(G, on) { if (on && !G.hose) return no('no_hose', 'connect the tank hose first'); if (on && G.water.tank <= 0) return no('tank_empty', 'the tank is empty: no water flows'); G.valve = !!on; return { ok: true }; }
/* water falls on a place: what the soil cannot hold runs off and is counted as spilt */
function pour(G, r, i, mL) { const c = cellOf(G, r, i); mL = Math.max(0, Math.floor(mL)); const take = Math.min(mL, G.water.tank); if (take <= 0) return { ok: true, mL: 0, spilt: 0 };
  const room = c ? Math.max(0, C.CAP - c.water) : 0, into = Math.min(take, room), off = take - into; G.water.tank -= take; if (c) c.water += into; G.water.spilt += off; return { ok: true, mL: take, spilt: off }; }
/* the spray for dt seconds over a place: the tap must be open, the hose on, the tank not empty */
function spray(G, r, i, dt) {
  if (!G.hose || toolOf(G) !== 'spray_head') return no('no_hose', 'connect the tank hose first'); if (!G.valve) return no('valve_shut', 'the tap is shut');
  if (G.water.tank <= 0) { G.valve = false; note(G, 'tank_empty'); return no('tank_empty', 'the tank is empty: no water flows'); }
  G.water.fa += C.FLOW * dt; const n = Math.floor(G.water.fa); G.water.fa -= n; const p = pour(G, r, i, n); if (G.water.tank <= 0) { G.valve = false; G.water.fa = 0; note(G, 'tank_empty'); } return p;
}

/* ---------------------------------------------------------------- time and growth ---------------------------------------------------------------- */
const stageOf = g => { let k = 0; for (let i = 0; i < C.STAGES.length; i++) if (g >= C.STAGES[i].h) k = i; return k; };
/* how far a plant is through its stage, 0 to 1 (the page sizes it by this, so it never jumps) */
const stageFrac = g => { const k = stageOf(g), a = C.STAGES[k].h, b = k + 1 < C.STAGES.length ? C.STAGES[k + 1].h : a + 30; return clamp((g - a) / (b - a), 0, 1); };
const GROWN = C.STAGES[C.STAGES.length - 1].h;
/* h game hours pass over the soil and the plants (cut into quarter hours) */
function grow(G, h) {
  while (h > 1e-9) { const d = Math.min(.25, h); h -= d; G.clock += d;
    for (const r of G.rows) for (const c of r.cells) {
      if (c.seed && c.g < GROWN && c.water > 0) { c.da += C.USE * d; const n = Math.min(c.water, Math.floor(c.da + 1e-9)); if (n > 0) { c.da -= n; c.water -= n; G.water.drunk += n; c.g += n / C.USE; } if (c.water <= 0) c.da = 0; } else if (c.seed) c.da = 0;
      if (c.water > 0) { c.ya += C.DRY * d; const n = Math.min(c.water, Math.floor(c.ya + 1e-9)); if (n > 0) { c.ya -= n; c.water -= n; G.water.dried += n; } } else c.ya = 0; } }
}
const dayOf = G => Math.floor(G.clock / 24), hourOf = G => G.clock - 24 * Math.floor(G.clock / 24);
const nextMorning = G => { const d = dayOf(G), m = d * 24 + C.MORNING; return G.clock < m - 1e-9 ? m : m + 24; };
const sownCells = G => { const o = []; G.rows.forEach((r, ri) => r.cells.forEach((c, i) => { if (c.seed) o.push({ r: ri, i, c }); })); return o; };
const allGrown = G => { const s = sownCells(G); return s.length > 0 && s.every(q => q.c.g >= GROWN); };
const thirsty = G => sownCells(G).filter(q => q.c.water <= 0 && q.c.g < GROWN).length;
const needWater = G => sownCells(G).some(q => q.c.water < C.TEND_BELOW);
/* the player asks for the next morning: the clock runs fast to 06:00. Only when the robot is not at work. */
function skipToMorning(G) {
  if (G.phase !== 'tending') return no('not_now', G.phase === 'working' ? 'the robot is still at work on the plot' : 'nothing is sown yet'); if (G.ff) return no('running', 'the night is already passing');
  if (G.tasks.length || G.job) return no('busy', 'the robot is still watering'); G.ff = { to: nextMorning(G) }; note(G, 'skip'); return { ok: true, to: G.ff.to };
}

/* ---------------------------------------------------------------- the robot ---------------------------------------------------------------- */
function approve(G, robots) {
  if (G.phase !== 'suggested') return no('not_now', G.phase === 'refused' ? 'the plot cannot lie there: ' + G.why : 'the plot is already being worked');
  const able = (robots || []).filter(r => RM.kindOf(r.kind) && r.able !== false).sort((a, b) => ORDER.indexOf(RM.kindOf(a.kind)) - ORDER.indexOf(RM.kindOf(b.kind)));
  if (!able.length) return no('no_robot', (robots || []).length ? 'no robot is fit to work' : 'there is no robot');
  let best = null, last = null; for (const r of able) { const p = tankPlan(r.kind); if (!p.ok) { last = p; continue; } if (!best || (!p.trailer && best.plan.trailer)) best = { r, plan: p }; if (!p.trailer) break; }
  if (!best) return no('no_fit', 'no robot can take the water tank: ' + (last ? last.text : 'none fits'));
  const id = best.r.id, kind = RM.kindOf(best.r.kind); RM.addRobot(G.W, id, kind); const p = fitTank(G.W, id); if (!p.ok) return p;
  G.team = { id, kind, tankOn: p.tankOn, tankMount: p.mount, trailer: p.trailer, refusedOnRobot: p.refusedOnRobot || null };
  G.bot = { id, kind, x: best.r.x || 0, z: best.r.z || 0, yaw: best.r.yaw || 0, here: false, st: 'away', legs: [], moving: false, working: false, toolDown: false, s: null, hand: null };
  G.phase = 'working'; G.tasks = firstWork(); G.job = null; note(G, 'approve', { robot: id, tankOn: p.tankOn }); return { ok: true, robot: id, kind, tankOn: p.tankOn, trailer: p.trailer, refusedOnRobot: p.refusedOnRobot || null };
}
function firstWork() {
  const T = [{ k: 'tool', tool: 'stake_reel' }, { k: 'lane', s: cellS(0) }];
  T.push({ k: 'pass', op: 'mark', row: 0, dir: 1 }, { k: 'pass', op: 'mark', row: 1, dir: -1 });
  T.push({ k: 'tool', tool: 'soil_tiller' }, { k: 'pass', op: 'till', row: 0, dir: 1 }, { k: 'pass', op: 'till', row: 1, dir: -1 });
  T.push({ k: 'tool', tool: 'seed_drill' }, { k: 'load', row: 0 }, { k: 'pass', op: 'sow', row: 0, dir: 1 }, { k: 'load', row: 1 }, { k: 'pass', op: 'sow', row: 1, dir: -1 }, { k: 'unload' });
  T.push({ k: 'tool', tool: 'spray_head' }, { k: 'hose' }, { k: 'pass', op: 'water', row: 0, dir: 1 }, { k: 'pass', op: 'water', row: 1, dir: -1 }, { k: 'tool', tool: null }, { k: 'rest' });   /* (the last tool goes back in the toolbox before the robot rests) */
  return T;
}
function tendWork(G) { const T = []; if (toolOf(G) !== 'spray_head') T.push({ k: 'tool', tool: 'spray_head' }); if (!G.hose) T.push({ k: 'hose' }); let dir = G.bot && G.bot.s !== null && G.bot.s > C.LEN / 2 ? -1 : 1;
  G.rows.forEach((row, r) => { if (row.cells.some(c => c.seed && c.water < C.TEND_BELOW)) { T.push({ k: 'pass', op: 'water', row: r, dir, tend: true }); dir = -dir; } }); T.push({ k: 'tool', tool: null }, { k: 'rest' }); return T; }
/* the robot has been given over by the camp and stands at (x, z) */
function arrive(G, x, z, yaw) { const b = G.bot; if (!b) return no('no_robot', 'no robot has the job'); if (b.here) return { ok: true, already: true }; b.x = x; b.z = z; b.yaw = yaw || 0; b.here = true; b.legs = []; b.onLane = false; return { ok: true }; }
/* the robot is not on the page any more: the work stops, in plain words; nothing is lost from the counts */
function lose(G) { if (!G.bot) return no('no_robot', 'no robot has the job'); G.bot.here = false; G.valve = false; G.phase = 'stopped'; G.why = 'the ' + RM.FRAMES[G.bot.kind].name + ' is not here now'; note(G, 'lost'); return { ok: true, stopped: true }; }

function legStep(b, dt) {
  b.moving = false; const g = b.legs[0]; if (!g) return true;
  if (g.yaw !== undefined && g.x === undefined) { const d = wrap(g.yaw - b.yaw), m = C.TURN * dt; if (Math.abs(d) <= m) { b.yaw = g.yaw; b.legs.shift(); } else { b.yaw = wrap(b.yaw + Math.sign(d) * m); b.moving = true; } return !b.legs.length; }
  const dx = g.x - b.x, dz = g.z - b.z, D = hyp(dx, dz); if (D < 1e-6) { b.legs.shift(); return !b.legs.length; }
  const want = g.keep !== undefined ? g.keep : wrap(Math.atan2(dx, dz) + (g.rev ? PI : 0)), dy = wrap(want - b.yaw); b.moving = true;
  if (Math.abs(dy) > .02 && D > .08) { const m = C.TURN * dt; b.yaw = Math.abs(dy) <= m ? want : wrap(b.yaw + Math.sign(dy) * m); return false; }
  b.yaw = want; const mv = (g.v || C.V) * dt; if (mv >= D) { b.x = g.x; b.z = g.z; b.legs.shift(); } else { b.x += dx / D * mv; b.z += dz / D * mv; }
  return !b.legs.length;
}
/* drive on the lane to s metres along the rows, always facing up the rows (forward or backward: the tool arm stays on the rows' side) */
function laneTo(G, b, s, v) { const p = at(G.plot, s, 0); b.legs = [{ x: p.x, z: p.z, v, keep: G.plot.yaw }]; b.sTo = s; }
const VOP = { mark: C.V_MARK, till: C.V_TILL, sow: C.V_SOW, water: C.V_WATER };
const done = (G, b) => { G.job = null; G.tasks.shift(); b.working = false; b.toolDown = false; b.hand = null; };
function botStep(G, b, dt) {
  b.moving = false; b.spraying = false;
  /* first of all the robot comes to the lane (straight over open ground), and turns to face up the rows */
  if (!b.onLane) { if (!b.legs.length) { const s0 = b.s !== null && b.s !== undefined ? b.s : C.LANE[0] + .6, p = at(G.plot, s0, 0); b.legs = [{ x: p.x, z: p.z }, { yaw: G.plot.yaw }]; b.s = s0; b.st = 'coming'; } if (legStep(b, dt)) { b.onLane = true; } return; }
  const t = G.tasks[0]; if (!t) { b.st = 'rest'; b.working = false; b.toolDown = false; return; }
  const j = G.job || (G.job = { t: 0, i: -1, ph: 'new' }); j.t += dt; b.st = t.k === 'pass' ? t.op : t.k;
  if (t.k === 'lane') { if (j.ph === 'new') { laneTo(G, b, t.s, C.V); j.ph = 'go'; } if (legStep(b, dt)) { b.s = t.s; done(G, b); } return; }
  /* A TOOL CHANGE (owner, 6 December): the arm comes over the back (park); the wing cases lift (open); the arm reaches into the toolbox and leaves the tool it holds in its place (stow);
     it reaches for the new tool and takes it (take); it lifts clear (clear); the wing cases shut (close). The tool changes hands only at the end of a reach, with the cases fully lifted. */
  if (t.k === 'tool') { const D = doorsOf(G), stop = r => { G.phase = 'stopped'; G.why = r.text; };
    if (j.ph === 'new') { if (toolOf(G) === t.tool) { done(G, b); return; } j.ph = 'park'; j.pt = 0; j.had = toolOf(G); } j.pt += dt; b.working = true;
    if (j.ph === 'park') { b.hand = { park: true }; if (j.pt >= C.T.park) { j.ph = 'open'; j.pt = 0; D.want = 1; note(G, 'doors_open'); } return; }
    if (j.ph === 'open') { b.hand = { park: true }; D.want = 1; if (D.open >= 1) { j.ph = toolOf(G) ? 'stow' : 'take'; j.pt = 0; } return; }
    /* (a page that draws the arm says where its wrist is, b.arm.at: the reach then ends only with the wrist at that cradle; if it has not come after 5 s more the change is made and noted as late) */
    const there = id => !b.arm || b.arm.at === id || (j.pt >= C.T.reach + 5 && (j.late || (j.late = true, note(G, 'reach_late', { tool: id }), true)));
    if (j.ph === 'stow') { b.hand = { box: j.had }; if (j.pt >= C.T.reach && there(j.had)) { const r = stowTool(G); if (!r.ok) return stop(r); note(G, 'stow', { tool: j.had }); j.ph = t.tool ? 'take' : 'clear'; j.pt = 0; } return; }
    if (j.ph === 'take') { b.hand = { box: t.tool }; if (j.pt >= C.T.reach && there(t.tool)) { const r = takeTool(G, t.tool); if (!r.ok) return stop(r); note(G, 'tool', { tool: t.tool }); j.ph = 'clear'; j.pt = 0; } return; }
    if (j.ph === 'clear') { b.hand = { park: true }; if (j.pt >= C.T.clear) { j.ph = 'close'; j.pt = 0; D.want = 0; } return; }
    b.hand = { park: true }; D.want = 0; if (D.open <= 0) { note(G, 'doors_shut'); done(G, b); } return; }
  if (t.k === 'load') { b.working = true; b.hand = { rack: true }; if (j.t >= C.T.load * .6 && !j.did) { j.did = true; loadDrill(G, t.row); } if (j.t >= C.T.load) done(G, b); return; }
  if (t.k === 'unload') { unloadDrill(G); done(G, b); return; }
  if (t.k === 'hose') { b.working = true; b.hand = { rack: true }; if (j.t >= C.T.hose * .7 && !j.did) { j.did = true; connectHose(G); } if (j.t >= C.T.hose) done(G, b); return; }
  if (t.k === 'rest') { if (G.valve) openValve(G, false); if (G.phase === 'working') { G.phase = 'tending'; G.sownAt = G.clock; note(G, 'sown_and_watered'); } if (t.tend || G.waterings >= 0) G.waterings++; done(G, b); b.st = 'rest'; return; }
  if (t.k === 'pass') {
    const row = G.rows[t.row], order = t.dir > 0 ? [0, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 0], N = order.length; b.working = true;
    const want = i => t.op !== 'water' ? true : row.cells[i].seed && row.cells[i].water < (t.tend ? C.WET_TO : C.WET_TO);
    if (j.ph === 'new') { j.k = 0; j.ph = 'seek'; }
    while (j.ph === 'seek') { while (j.k < N && !want(order[j.k])) j.k++; if (j.k >= N) { j.ph = 'end'; break; } laneTo(G, b, cellS(order[j.k]), j.k === 0 || t.op === 'water' || t.op === 'sow' ? Math.max(VOP[t.op], C.V * .7) : VOP[t.op]); if (j.k > 0 && (t.op === 'mark' || t.op === 'till')) b.legs[0].v = VOP[t.op]; j.ph = 'go'; }
    const i = order[Math.min(j.k, N - 1)]; b.hand = { row: t.row, s: b.s, down: false };
    if (j.ph === 'go') { b.toolDown = (t.op === 'till' || t.op === 'mark') && j.k > 0; b.hand.down = b.toolDown; const p0 = at(G.plot, 0, 0), arrived = legStep(b, dt); b.s = (b.x - p0.x) * Math.sin(G.plot.yaw) + (b.z - p0.z) * Math.cos(G.plot.yaw); b.hand.s = b.s;
      if (t.op === 'mark' && j.k > 0) row.string = clamp(Math.abs(b.s - cellS(order[0])), row.string, C.LEN);
      if (arrived) { b.s = cellS(i); j.ph = 'at'; j.at = 0; } return; }
    if (j.ph === 'at') { j.at += dt; b.hand.s = b.s;
      if (t.op === 'mark') { b.toolDown = true; b.hand.down = true; const end = j.k === 0 || j.k === N - 1; if (end && !j.staked) { if (j.at < C.T.stake) return; const r = stake(G, t.row); j.staked = true; if (!r.ok && r.why !== 'staked') { G.phase = 'stopped'; G.why = r.text; return; } } mark(G, t.row, i); j.staked = false; j.k++; j.ph = 'seek'; if (j.k >= N) j.ph = 'end'; }
      else if (t.op === 'till') { b.toolDown = true; b.hand.down = true; if (j.k === 0 && j.at < .5) return; const r = till(G, t.row, i); if (!r.ok && r.why !== 'sown') { G.phase = 'stopped'; G.why = r.text; return; } j.k++; j.ph = 'seek'; if (j.k >= N) j.ph = 'end'; }
      else if (t.op === 'sow') { b.hand.down = true; if (j.at < C.T.seed) return; const r = sow(G, t.row, i); if (!r.ok && r.why !== 'already_sown' && r.why !== 'no_seed') { G.phase = 'stopped'; G.why = r.text; return; } j.k++; j.ph = 'seek'; if (j.k >= N) j.ph = 'end'; }
      else if (t.op === 'water') { b.hand.down = false; if (!G.valve) { const r = openValve(G, true); if (!r.ok) { j.ph = 'dry'; note(G, 'no_flow', { why: r.why }); G.dryWhy = r.text; } else if (j.at < C.T.valve) return; }
        if (j.ph === 'at') { const r = spray(G, t.row, i, dt); b.spraying = r.ok && r.mL > 0; if (!r.ok) { j.ph = 'dry'; G.dryWhy = r.text; } else if (row.cells[i].water >= C.WET_TO) { j.k++; j.ph = 'seek'; if (j.k >= N) j.ph = 'end'; } } }
      if (j.ph === 'seek') { let k = j.k; while (k < N && !want(order[k])) k++; if (k >= N) j.ph = 'end'; }
    }
    if (j.ph === 'dry') { /* the tank is empty: nothing flows, the rest of the watering is left */ G.valve = false; b.spraying = false; for (let q = G.tasks.length - 1; q >= 1; q--) if (G.tasks[q].k === 'pass') G.tasks.splice(q, 1); G.tankDry = true; done(G, b); return; }
    if (j.ph === 'end') { b.spraying = false; if (t.op === 'water' && G.valve) openValve(G, false); if (t.op === 'mark') row.string = C.LEN; done(G, b); }
  }
}
function step1(G, dt) {
  G.t += dt; const b = G.bot, busy = b && b.here && (G.tasks.length > 0 || !b.onLane);
  if (G.ff) { const h = Math.min(G.ff.to - G.clock, C.FF * dt); grow(G, h); if (G.clock >= G.ff.to - 1e-9) { G.clock = G.ff.to; G.ff = null; morning(G); } }
  else { const m = nextMorning(G); grow(G, dt / C.HOUR_S); if (G.clock >= m - 1e-9 && G.phase === 'tending') morning(G); }
  if (b && b.here && (G.phase === 'working' || G.phase === 'tending') && !G.ff) { const D = doorsOf(G), m = dt / C.T.door; D.open = D.want >= 1 ? Math.min(1, D.open + m) : Math.max(0, D.open - m); if (D.open > 1 - 1e-9) D.open = 1; if (D.open < 1e-9) D.open = 0; }
  if (b && b.here && (G.phase === 'working' || G.phase === 'tending') && !G.ff) { if (busy || G.tasks.length) botStep(G, b, dt); else { b.moving = false; b.working = false; b.spraying = false; b.st = 'rest'; } }
  else if (b) { b.moving = false; b.spraying = false; }
}
function morning(G) { G.mornings++; note(G, 'morning', { day: dayOf(G) }); if (G.phase === 'tending' && !G.tasks.length && needWater(G)) { if (G.water.tank > 0) { G.tankDry = false; G.tasks = tendWork(G); G.job = null; } else { G.tankDry = true; G.dryWhy = 'the tank is empty: no water flows'; } } }
/* advance by dt real seconds, in steps of at most 1/30 s (the same plot at any frame rate) */
function step(G, dt) {
  if (!(dt > 0) || G.phase === 'suggested' || G.phase === 'refused') return G.phase;
  G.acc += dt; let guard = 0; while (G.acc >= C.SUB - 1e-9 && guard++ < 6000) { step1(G, C.SUB); G.acc -= C.SUB; }
  return G.phase;
}
const busy = G => !!(G.bot && G.bot.here && (G.tasks.length > 0));

/* ---------------------------------------------------------------- the words ---------------------------------------------------------------- */
const NAME = G => G.bot ? RM.FRAMES[G.bot.kind].name : 'robot';
const L1 = mL => (mL / 1000).toFixed(mL % 1000 === 0 ? 0 : 1);
const clockText = G => { const h = hourOf(G), hh = Math.floor(h + 1e-6), mm = Math.floor((h - hh) * 60 + 1e-6); return 'Garden day ' + (dayOf(G) + 1) + ', ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm; };
function stageLine(G) { const out = []; for (const r of G.rows) { const s = r.cells.filter(c => c.seed); if (!s.length) continue; const k = Math.min(...s.map(c => stageOf(c.g))); out.push((r.crop === 'corn' ? 'corn' : 'flowers') + ': ' + C.STAGES[k].name); } return out.join(', '); }
function say(G) {
  if (G.phase === 'refused') return 'No plot here: ' + G.why + '.';
  if (G.phase === 'suggested') return 'A plot is suggested by the camp: one row of corn, one of flowers. The stakes and string show where.';
  if (G.phase === 'stopped') return 'The work has stopped: ' + G.why + '.';
  const b = G.bot, t = G.tasks[0], n = NAME(G), cap = n.charAt(0).toUpperCase() + n.slice(1);
  if (G.ff) return 'The night passes. ' + clockText(G) + '.';
  if (!b.here) return 'The ' + n + ' is called from the camp.';
  if (!b.onLane) return 'The ' + n + ' drives to the plot' + (G.team.trailer ? ', the water tank on its trailer.' : ', the water tank on its back.');
  if (t) {
    const row = t.row === undefined ? '' : t.row === 0 ? 'the corn row' : 'the flower row';
    if (t.k === 'tool') { const ph = G.job && G.job.ph, had = G.job && G.job.had, nm = id => PARTS[id].name.toLowerCase(), tend = G.phase === 'tending';
      const head = tend ? 'Tending: ' : 'Step ' + (({ stake_reel: 1, soil_tiller: 2, seed_drill: 3, spray_head: 4 })[t.tool] || 5) + ' of 5: ';
      if (ph === 'stow') return head + 'it puts the ' + nm(had) + ' back in its toolbox.'; if (ph === 'take') return head + 'it takes the ' + nm(t.tool) + ' from its toolbox.';
      if (ph === 'clear' || ph === 'close') return head + 'its wing cases close over the toolbox' + (t.tool ? ', the ' + nm(t.tool) + ' on its wrist.' : '.'); return head + 'its wing cases lift from the front. The toolbox is under them.'; }
    if (t.k === 'lane') return 'The ' + n + ' drives to the start of the rows.';
    if (t.k === 'load') return 'Step 3 of 5: seed for ' + row + ' goes from the box into the drill.';
    if (t.k === 'hose') return (G.phase === 'tending' ? 'Tending' : 'Step 4 of 5') + ': the tank hose is connected to the spray head.';
    if (t.k === 'pass') { if (t.op === 'mark') return 'Step 1 of 5: a stake at each end of ' + row + ', and the string between.'; if (t.op === 'till') return 'Step 2 of 5: the tiller breaks the soil of ' + row + '.'; if (t.op === 'sow') return 'Step 3 of 5: one seed in every place of ' + row + '.';
      return (t.tend ? 'Morning: ' + row + ' has dried, the ' + n + ' waters it again.' : 'Step 5 of 5: water on ' + row + '. The soil darkens.'); }
  }
  if (G.phase === 'tending') { const th = thirsty(G);
    if (allGrown(G)) return 'The corn and the flowers are grown. ' + clockText(G) + '.';
    if (G.tankDry) return 'The tank is empty: no water flows. ' + (th ? th + ' plants wait for water. ' : '') + clockText(G) + '.';
    return cap + ' rests by the plot. ' + (stageLine(G) ? 'Now ' + stageLine(G) + '. ' : '') + clockText(G) + '.'; }
  return cap + ' is at the plot.';
}
function seedLine(G) { const s = seeds(G); return 'Seed: corn ' + s.corn.box + ' in the box' + (s.corn.drill ? ', ' + s.corn.drill + ' in the drill' : '') + ', ' + s.corn.ground + ' sown; flowers ' + s.flower.box + ' in the box' + (s.flower.drill ? ', ' + s.flower.drill + ' in the drill' : '') + ', ' + s.flower.ground + ' sown.'; }
function waterLine(G) { const w = water(G); return 'Water: tank ' + L1(w.tank) + ' L, soil ' + L1(w.soil) + ' L' + (w.drunk ? ', plants drank ' + L1(w.drunk) + ' L' : '') + (w.dried ? ', dried ' + L1(w.dried) + ' L' : '') + ', spilt ' + L1(w.spilt) + ' L. Filled ' + L1(w.filled) + ' L.'; }
function progress(G) { const cells = [].concat(...G.rows.map(r => r.cells)); return { phase: G.phase, marked: cells.filter(c => c.marked).length, tilled: cells.filter(c => c.tilled).length, sown: cells.filter(c => c.seed).length, wet: cells.filter(c => c.water > 0).length, stages: cells.map(c => c.seed ? stageOf(c.g) : -1), grown: allGrown(G), thirsty: thirsty(G), day: dayOf(G), hour: hourOf(G), tool: toolOf(G), hose: G.hose, valve: G.valve, tasks: G.tasks.length, mornings: G.mornings, waterings: G.waterings }; }

/* ---------------------------------------------------------------- save and load ---------------------------------------------------------------- */
function save(G) { return JSON.stringify({ garden: 1, G }); }
function load(str) {
  let o = null; try { o = JSON.parse(str); } catch (e) { return no('bad_save', 'the save cannot be read'); } const G = o && o.garden === 1 && o.G; if (!G || G.v !== 1 || !Array.isArray(G.rows) || G.rows.length !== C.CROPS.length || !G.seed || !G.water || !G.W) return no('bad_save', 'the save is not a garden plot');
  G.crate = G.crate || {}; for (const c of C.CROPS) if (!Number.isInteger(G.crate[c]) || G.crate[c] < 0) G.crate[c] = 0;   /* (a save from before the crate had no crate: it starts empty, and the seed total still adds up) */
  if (audit(G).length) return no('bad_count', 'the save does not add up: ' + audit(G)[0]);
  if (G.bot) { G.bot.here = false; G.bot.onLane = false; G.bot.legs = []; G.bot.moving = false; G.bot.working = false; G.bot.spraying = false; G.bot.toolDown = false; delete G.bot.arm; }
  G.doors = { open: 0, want: 0 };   /* (the wing cases are shut when the robot comes back; a tool change that was cut short begins again) */
  if (G.valve) G.valve = false; if (G.job && G.tasks[0] && G.tasks[0].k === 'pass') { const j = G.job; if (j.ph === 'go' || j.ph === 'at') { j.ph = 'seek'; j.staked = false; } } else G.job = null;   /* the robot comes back to where it was and takes the task up again; what was done stays done */
  G.acc = 0; return { ok: true, G };
}

const API = { C, PARTS, TOOLS, BOX, doors, whereIs, inBox, takeTool, stowTool, tankPlan, at, cellS, checkPlot, corners, create, approve, arrive, lose, step, grow, skipToMorning, nextMorning, setTool, toolOf, stake, mark, till, loadDrill, unloadDrill, sow, connectHose, openValve, pour, spray,
  seeds, water, crate, audit, harvest, stageOf, stageFrac, allGrown, thirsty, needWater, busy, say, seedLine, waterLine, crateLine, clockText, progress, save, load, dayOf, hourOf };
root.LI_GARDEN_MODEL = API; if (NODE) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
