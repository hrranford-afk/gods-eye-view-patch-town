/* THE WORKSHOP PAGE DRIVER (Living Islands). Not the tool-swap ledger of mounts.js / rack.js / swap.js: this is the "watch each piece alone" page (workshop/index.html, see WORKSHOP_PAGE.md).
   Four stages, each drives ONE REAL game module with big step buttons and says, in plain words, what happened and why:
     crew    crew/crew_model.js (+ team/team.js for the long beam)     plank   custody/custody.js with the witnesses of custody_bridge.js (its pure part A)
     drones  drones/drones.js                                          market  market/market.js
   RULES KEPT HERE: this file never moves anything itself. A press either calls the real module (step / order / advance / transfer / sort ...) or is refused with the module's own words, or with a plain
   precondition sentence BEFORE anything is stepped. Every press returns { before, after, said:[{text,because}], claim:{ok,text}, refused, frames }.
   `claim` is the stage's own check that the counts changed the way the sentence says (no change, or a different change, is claim.ok=false and shows in red on the page).
   `frames` are snapshots of the model's own state taken while the real model ran, so the page can replay the move at a speed a person can follow. Nothing is drawn that is not in a frame.
   No DOM, no THREE, no Math.random, no wall clock. Dual export: module.exports in node, window.WorkshopPage in a browser. */
(function (root) {
'use strict';
const cp = o => JSON.parse(JSON.stringify(o));
const r1 = v => Math.round(v * 10) / 10;
const pct = v => Math.round(v * 100);
function need(dep, name, globalName) {
  if (dep) return dep;
  if (typeof module !== 'undefined' && module.exports) return null;
  const g = globalName.split('.').reduce((a, k) => (a ? a[k] : undefined), root);
  return g || null;
}
function diff(a, b) { const d = {}; Object.keys(b).forEach(k => { const x = (a[k] || 0), y = b[k]; if (typeof y === 'number' && x !== y) d[k] = y - x; }); return d; }
function result(id, label, before, after, said, claim, refused, frames, extra) {
  return Object.assign({ ok: !refused, id, label, before, after, delta: diff(before, after), said, claim: claim || { ok: true, text: '' }, refused: refused || null, frames: frames || [] }, extra || {});
}
const S = (text, because) => ({ text, because: because || '' });

/* ================================================================== STAGE 1: THE CREW ================================================================== */
function crewStage(M, TEAM) {
  const HX = { planks: -7, rope: -2.5, glass: 2.5, metal: 7 };
  function scene(kind) {
    const heaps = {}; M.KINDS.forEach(k => { heaps[k] = { x: HX[k], z: 10, yaw: 0, stand: { x: HX[k], z: 8.85 }, via: [] }; });
    const intake = []; for (let i = 0; i < 6; i++) intake.push({ x: -6 + i * 2.4, z: 5, stand: { x: -6 + i * 2.4, z: 3.85 }, via: [] });
    if (kind === 'A') return {
      apron: { x: 0, z: 0 }, heaps, intake, team: TEAM, external: false,
      junk: [{ id: 'plank1', kind: 'planks', x: -9, z: 17, yaw: 0, long: false, via: [] }, { id: 'rope1', kind: 'rope', x: -3, z: 16, yaw: 0, long: false, via: [] }, { id: 'glass1', kind: 'glass', x: 3, z: 17, yaw: 0, long: false, via: [] }],
      robots: [{ id: 'robot1', role: 'hauler', x: -4, z: -4, yaw: 0, v: .8, charge: 1, bay: { x: -4, z: -4, fx: -4, fz: -2.8, yaw: 0 } }, { id: 'robot2', role: 'sorter', x: 4, z: -4, yaw: 0, v: .85, charge: 1, bay: { x: 4, z: -4, fx: 4, fz: -2.8, yaw: 0 } }]
    };
    return {
      apron: { x: 0, z: 0 }, heaps, intake, team: TEAM, external: false,
      junk: [{ id: 'beam1', kind: 'planks', x: -7, z: 19, yaw: 0, long: true, via: [] }],
      robots: [{ id: 'robot1', role: 'hauler', x: -12, z: 11, yaw: 0, v: .8, charge: 1 }, { id: 'robot2', role: 'hauler', x: -12, z: 27, yaw: 0, v: .85, charge: 1 }]
    };
  }
  const st = { J: null, part: null, lastN: 0 };
  const flat = () => {
    if (!st.J) return { total: 0, shore: 0, hand: 0, team: 0, intake: 0, heap: 0, stock: 0, log: 0 };
    const c = M.counts(st.J); return { total: c.total, shore: c.shore, hand: c.hand, team: c.team, intake: c.intake, heap: c.heap, stock: M.KINDS.reduce((a, k) => a + st.J.stock[k], 0), log: st.J.log.length };
  };
  function view() {
    const J = st.J; if (!J) return { empty: true, heaps: HX, part: null };
    const heaps = {}; M.KINDS.forEach(k => { const h = J.heaps[k]; heaps[k] = { x: h.x, z: h.z, n: h.n, stock: J.stock[k] }; });
    return {
      empty: false, part: st.part, t: r1(J.t), done: J.done, heaps, intake: J.intake.map(s => ({ i: s.i, x: s.x, z: s.z, piece: s.piece })),
      robots: J.robots.map(r => ({ id: r.id, role: r.role, x: r.x, z: r.z, yaw: r.yaw, state: r.state, arm: r.arm, piece: r.piece, why: r.why, team: r.team, charge: r.charge })),
      pieces: J.pieces.map(p => ({ id: p.id, kind: p.kind, long: p.long, place: p.place, x: p.x, z: p.z, lift: p.lift })),
      teams: J.teams.map(T => ({ id: T.id, phase: T.phase, ledgerPhase: T.ledgerPhase, done: T.done, sent: T.sent, len: T.len }))
    };
  }
  /* run the REAL model until pred(new log entries) is true. The audit runs after every step. Returns what happened. */
  function run(pred, maxSec) {
    const J = st.J, n0 = J.log.length > 0 ? J.log[J.log.length - 1].n : 0, frames = [view()], dtF = 0.5; let t = 0, nextF = dtF, hit = false, err = null;
    while (t < maxSec - 1e-9) {
      M.step(J, 0.1); t += 0.1;
      try { M.audit(J); } catch (e) { err = e.message; break; }
      if (t >= nextF - 1e-9) { frames.push(view()); nextF += dtF; }
      const fresh = J.log.filter(e => e.n > n0);
      if (pred(J, fresh)) { hit = true; break; }
    }
    frames.push(view());
    return { hit, t: r1(t), err, fresh: J.log.filter(e => e.n > n0), frames: thin(frames, 140) };
  }
  function thin(fr, max) { if (fr.length <= max) return fr; const out = [], k = (fr.length - 1) / (max - 1); for (let i = 0; i < max; i++) out.push(fr[Math.round(i * k)]); return out; }
  const BECAUSE = {
    claim: 'it was idle and this piece was free: a piece and a place are reserved BEFORE a robot walks',
    arrive: 'the model measured it standing within reach of the piece',
    pick: 'its arm finished the lift and the piece is now in this robot\'s hands, not on the ground',
    set: 'it stood at the spot and its lowering time ran out, so the piece is placed',
    team: 'two haulers were idle and a long piece lay on the shore, and one hauler cannot carry 3 m alone',
    grip: 'both robots are at the grip spots, measured, so they reach for the ends',
    lift: 'the team ledger accepted the "lift" step, so the two robots lift together',
    team_done: 'the team ledger accepted "return": the beam is set and both robots are free',
    clear: 'every piece is now on a heap'
  };
  const bec = e => BECAUSE[e.type] || '';
  const said = (fresh, focus) => fresh.map(e => S((focus && e.robot && e.robot !== focus ? 'Meanwhile: ' : '') + e.text + '.', bec(e)));
  const doing = r => ({ idle: 'waiting, with nothing to do', to_pick: 'walking to a piece', pick: 'lifting a piece', to_drop: 'carrying ' + r.piece, drop: 'setting ' + r.piece + ' down', recharge: 'charging', park: 'going home', team: 'working in a team' }[r.state] || r.state);
  const find = (id) => st.J.pieces.find(p => p.id === id);
  const refuse = (id, label, why) => result(id, label, flat(), flat(), [S(why, '')], null, why, []);
  const noJob = (id, label) => refuse(id, label, 'There is no job yet. Press "1 Place junk" first.');
  function after(id, label, before, run0, lines, claim, focus) {
    const a = flat(); const sentences = lines.concat(said(run0.fresh, focus));
    if (run0.err) return result(id, label, before, a, sentences, { ok: false, text: 'The model\'s own audit said: ' + run0.err }, null, run0.frames, { simSeconds: run0.t });
    if (!run0.hit) return result(id, label, before, a, sentences.concat([S('The wait ran out after ' + run0.t + ' s of model time without the event happening.', '')]), { ok: false, text: 'the event did not happen' }, 'It did not happen within ' + run0.t + ' seconds.', run0.frames, { simSeconds: run0.t });
    return result(id, label, before, a, sentences, claim(before, a), null, run0.frames, { simSeconds: run0.t });
  }
  const stage = {
    id: 'crew', title: 'The crew', module: 'crew/crew_model.js + team/team.js (the real model)', view2d: 'A 2D top-down drawing of the model state only. The game\'s 3D crew meshes need the whole island page, so they are not used here.',
    intro: 'Camp robots clear junk from a shore. Press the buttons in order. Each press runs the real crew model until one thing happens, then tells you what and why.',
    buttons() {
      return [
        { id: 'place', label: '1  Place junk', hint: '3 pieces on the shore, 2 robots' },
        { id: 'pickup', label: '2  Hauler picks up', hint: 'the hauler walks to a piece and lifts it' },
        { id: 'carry', label: '3  Carry', hint: 'it walks with the piece to the sorting yard' },
        { id: 'drop', label: '4  Drop at sorting yard', hint: 'it sets the piece on the intake pad' },
        { id: 'sort', label: '5  Sorter sorts', hint: 'the sorter looks it over and puts it on its heap' },
        { id: 'beam_place', label: '6  Place the long beam', hint: 'a new small job: 1 beam, 2 haulers' },
        { id: 'beam_next', label: '7  Beam: next step', hint: 'two haulers carry it together' }
      ];
    },
    counts: flat, view, part() { return st.part; },
    log() { return st.J ? st.J.log.slice(-40).map(e => '#' + e.n + '  t=' + e.t.toFixed(1) + 's  ' + e.type + (e.robot ? '  ' + e.robot : '') + (e.piece ? '  ' + e.piece : '') + '  ' + e.text) : []; },
    ledger() { return st.J && st.J.ledger ? st.J.ledger.log().slice(-60).map(e => '#' + e.n + '  ' + e.type + (e.phase ? '  ' + e.phase : '') + (e.cause ? '  ' + e.cause : '')) : []; },
    reset() { st.J = null; st.part = null; return flat(); },
    suggest() {
      const J = st.J; if (!J) return 'place';
      if (st.part === 'A') {
        if (J.done) return 'beam_place';
        const h = J.robots.find(r => r.role === 'hauler'), so = J.robots.find(r => r.role === 'sorter');
        if (h.state === 'to_drop') return 'carry';
        if (h.state === 'drop') return 'drop';
        if (h.state === 'to_pick' || h.state === 'pick') return 'pickup';
        if (J.pieces.some(p => p.place === 'shore' && !p.res)) return 'pickup';
        if (J.intake.some(s => s.piece) || so.piece) return 'sort';
        return null;
      }
      if (st.part === 'B') return J.done ? null : 'beam_next';
      return null;
    },
    press(id) {
      const J = st.J, B = stage.buttons().find(b => b.id === id), label = B ? B.label : id, before = flat();
      if (id === 'place') {
        st.J = M.create(scene('A')); st.part = 'A'; M.audit(st.J);
        return result(id, label, before, flat(), [S('You put 3 pieces on the shore: plank1, rope1 and glass1.', 'you pressed the button: the model was created with those pieces and 2 robots'), S('Robot 1 is a hauler. Robot 2 is a sorter.', ''), S('Nothing moves until you press the next button.', '')],
          { ok: flat().shore === 3 && flat().heap === 0 && flat().stock === 0, text: '3 on the shore, 0 on heaps, stock 0' }, null, [view()], { simSeconds: 0 });
      }
      if (id === 'beam_place') {
        st.J = M.create(scene('B')); st.part = 'B'; M.audit(st.J);
        return result(id, label, before, flat(), [S('You laid one long beam (3 m) on the shore.', 'you pressed the button: a NEW small job was created, so the first job is gone'), S('Two haulers stand ready. One alone cannot carry it.', ''), S('The team ledger records every phase of the carry.', '')],
          { ok: flat().shore === 1 && J !== st.J, text: '1 beam on the shore' }, null, [view()], { simSeconds: 0 });
      }
      if (!J) return noJob(id, label);
      if (id === 'pickup' || id === 'carry' || id === 'drop' || id === 'sort') {
        if (st.part !== 'A') return refuse(id, label, 'This button belongs to job 1. Press "1 Place junk" to start it again.');
        const hauler = J.robots.find(r => r.role === 'hauler'), sorter = J.robots.find(r => r.role === 'sorter');
        if (id === 'pickup') {
          if (hauler.state !== 'idle' && hauler.state !== 'to_pick' && hauler.state !== 'pick') return refuse(id, label, 'Robot 1 is busy: ' + doing(hauler) + '. Press the button that matches.');
          if (!J.pieces.some(p => p.place === 'shore' && !p.res) && hauler.state === 'idle') return refuse(id, label, 'No piece is left on the shore.');
          const r0 = run((j, fresh) => fresh.some(e => e.type === 'pick' && e.robot === hauler.id), 300);
          return after(id, label, before, r0, [S('Robot 1 walks to a piece and lifts it.', 'the model is stepped 0.1 s at a time until its "pick" line is written')],
            (b, a) => ({ ok: a.shore === b.shore - 1 && a.total === b.total && J.pieces.some(p => p.place === 'hand:' + hauler.id) && a.stock >= b.stock, text: 'shore -1, and the piece is in robot 1\'s hands. A piece in a hand is not stock.' }), hauler.id);
        }
        if (id === 'carry') {
          if (hauler.state !== 'to_drop') return refuse(id, label, hauler.state === 'drop' ? 'Robot 1 is already at the pad. Press "4 Drop".' : 'Robot 1 holds nothing. Press "2 Hauler picks up" first.');
          const p0 = { x: hauler.x, z: hauler.z }, r0 = run(() => hauler.state === 'drop', 300), dist = Math.hypot(hauler.x - p0.x, hauler.z - p0.z);
          return after(id, label, before, r0, [S('Robot 1 walks ' + r1(dist) + ' m with ' + hauler.piece + ' in its arms.', 'its path leads to the intake pad and the model moves it only at its own speed (0.8 m/s)'), S('It stopped at the pad and is ' + doing(hauler) + '.', '')],
            (b, a) => ({ ok: a.shore === b.shore && a.total === b.total && hauler.state === 'drop' && J.pieces.some(p => p.place === 'hand:' + hauler.id) && a.stock >= b.stock, text: 'the shore count is the same and the piece is still in the hands: carrying changes where it is, not what it is' }), hauler.id);
        }
        if (id === 'drop') {
          if (hauler.state === 'to_drop') return refuse(id, label, 'Robot 1 has not reached the pad yet. Press "3 Carry".');
          if (hauler.state !== 'drop') return refuse(id, label, 'Robot 1 holds nothing to drop.');
          const pid = hauler.piece, r0 = run((j, fresh) => fresh.some(e => e.type === 'set' && e.robot === hauler.id), 60);
          return after(id, label, before, r0, [S('Robot 1 sets the piece down on the intake pad.', 'its 1.4 s lowering time runs, then the model puts the piece in the reserved intake slot')],
            (b, a) => ({ ok: a.total === b.total && hauler.piece === null && find(pid).place.indexOf('intake:') === 0 && a.stock >= b.stock, text: 'robot 1\'s hands are empty and ' + pid + ' is on the intake pad. It is not stock until it is on a heap.' }), hauler.id);
        }
        if (id === 'sort') {
          if (!J.intake.some(s => s.piece) && !sorter.piece) return refuse(id, label, 'The intake pad is empty. The sorter waits. Press "4 Drop" first.');
          const r0 = run((j, fresh) => fresh.some(e => e.type === 'set' && e.robot === sorter.id), 300);
          return after(id, label, before, r0, [S('Robot 2 looks the piece over, lifts it and sets it on its heap.', 'sorting takes 1.0 s, then it walks to the heap of that kind')],
            (b, a) => ({ ok: a.heap === b.heap + 1 && a.stock === b.stock + 1 && a.total === b.total, text: 'on a heap +1 and STOCK +1 in the same step (the stock goes up only now); the total is the same' }), sorter.id);
        }
      }
      if (id === 'beam_next') {
        if (st.part !== 'B') return refuse(id, label, 'Press "6 Place the long beam" first.');
        if (J.done) return refuse(id, label, 'The beam is already on the heap. Press "6" to lay another.');
        const PH = { walk: 'Two haulers walk to the grip spots on each end.', engage: 'Both reach and grip the ends.', lift: 'Both lift the beam together.', carry0: 'They start to carry.', carry: 'They carry it toward the planks heap, 0.5 m at a time. Each 0.5 m is a ledger step.', align_dest: 'They line the beam up at the heap.', lower: 'They lower it onto the heap.', release: 'They open their grips and step back.' };
        const T0 = J.teams[J.teams.length - 1], ph0 = T0 ? T0.phase : 'start', led0 = T0 ? T0.ledgerPhase : 'request';
        const r0 = run(() => { const T = J.teams[J.teams.length - 1]; return !!T && (T.done || T.phase !== ph0); }, 400);
        const T1 = J.teams[J.teams.length - 1];
        const lines = [S((T0 ? PH[ph0] : 'The haulers form a team.') + ' (phase: ' + (T0 ? ph0 : 'start') + ' to ' + (T1 ? (T1.done ? 'done' : T1.phase) : '?') + ')', 'the team ledger only moves a phase when its witnesses are true; the model measured them'), S('Ledger phase now: ' + (T1 ? T1.ledgerPhase : 'request') + '.', '')];
        return after(id, label, before, r0, lines, (b, a) => {
          const pl = J.pieces[0].place.split(':')[0];
          return { ok: a.total === b.total && a.stock === a.heap && a.shore + a.team + a.heap === 1 && a.hand === 0 && (a.stock === 1) === (pl === 'heap'), text: 'one beam, counted once: it is now "' + J.pieces[0].place + '". The stock is ' + a.stock + ' and goes up only when the beam is on the heap' };
        });
      }
      return refuse(id, label, 'Unknown button.');
    }
  };
  return stage;
}

/* ================================================================== STAGE 2: ONE PLANK, ONE CUSTODY ================================================================== */
function plankStage(LED, CORE) {
  const ID = 'plank_001', BUILD = 'cistern', SOCK = 'lining1', ROBOT = 'robot1';
  const G = { /* the measurements the page types in (a person, not a sensor). good = inside the bridge's tolerance, bad = outside */
    tender: { good: { dist: 2, room: 2, speed: .5 }, bad: { dist: 6, room: 2, speed: .5 }, badText: 'the plank is 6 m from the deck, over the 2.9 m reach' },
    dock: { good: { berthDist: 5, landR: 8, speed: .5, supportY: 1.2, tide: .5 }, bad: { berthDist: 5, landR: 8, speed: .5, supportY: 1.2, tide: 1.18 }, badText: 'the high tide is within 4 cm of the dock top: no dry support' },
    bay: { good: { clearance: 2, roomUnits: true, supportErr: .005 }, bad: { clearance: .3, roomUnits: true, supportErr: .005 }, badText: 'only 0.3 m clear around the bay spot, 1.2 m is needed' },
    approach: { good: { blocked: 0, slope: .1, charge: .9 }, bad: { blocked: 1, slope: .1, charge: .9 }, badText: 'one obstacle is on the route' },
    align: { good: { anchorDistance: .02, tabDeg: 3, settled: true, reach: .9, clearance: .3 }, bad: { anchorDistance: .2, tabDeg: 3, settled: true, reach: .9, clearance: .3 }, badText: 'the grip point is 20 cm from the plank anchor, 5 cm is allowed' },
    engage: { good: { gap: .04, tabT: .04, anchorDistance: .02, closeSettled: true, grip: .3, drift: 0 }, bad: { gap: .055, tabT: .04, anchorDistance: .02, closeSettled: true, grip: .3, drift: 0 }, badText: 'the fingers are 15 mm wider than the plank strap: no grip contact' },
    transfer: { good: { jump: 0, mass: 2, capacity: 5, tilt: .05, charge: .8 }, bad: { jump: 0, mass: 2, capacity: 1, tilt: .05, charge: .8 }, badText: 'the robot can lift 1 and the plank weighs 2' },
    travel: { good: { attached: true, blocked: 0, slope: .1, charge: .7 }, bad: { attached: false, blocked: 0, slope: .1, charge: .7 }, badText: 'the cargo is not attached' },
    align_dest: { good: { socketFree: true, clearance: .4, yawErr: .02, minClear: .05, supportErr: .005 }, bad: { socketFree: true, clearance: .4, yawErr: .5, minClear: .05, supportErr: .005 }, badText: 'the plank is turned 0.5 rad off the socket' },
    lower: { good: { bottomErr: .002, tilt: .05 }, bad: { bottomErr: .1, tilt: .05 }, badText: 'the plank bottom is 10 cm above its support' },
    release: { good: { bottomErr: .002, tilt: .05, gap: .05, tabT: .04 }, bad: { bottomErr: .002, tilt: .05, gap: .04, tabT: .04 }, badText: 'the jaws have not opened (gap equals the strap)' },
    ret: { good: { fold: .05, cargo: 0 }, bad: { fold: .05, cargo: 1 }, badText: 'the robot still holds a piece' },
    install: { good: { holdDone: true, poseErr: .01, yawErr: .02, bottomErr: .005 }, bad: { holdDone: false, poseErr: .01, yawErr: .02, bottomErr: .005 }, badText: 'the fastening was not held long enough' }
  };
  const STEPS = [
    { id: 'water', label: '1  Put the plank in the water', ledger: 'addItem', after: 'water', say: 'A plank is found floating.' },
    { id: 'tender', label: '2  Lift it onto the boat', key: 'tender', w: 'load', after: 'tender', say: 'Robot 1 lifts the plank onto the boat deck', why: 'the plank is within reach of the deck and the boat is steady' },
    { id: 'dock', label: '3  Boat to the dock', key: 'dock', w: 'dock', after: 'dock', say: 'The boat carries the plank to the dock', why: 'the boat is at the dock and the dock top is dry' },
    { id: 'bay', label: '4  Carry up to the yard bay', key: 'bay', w: 'bay', after: 'yard_bay', say: 'Robot 1 carries the plank up to the yard bay', why: 'the bay spot is clear and the plank rests flat in it' },
    { id: 'reserve', label: '5  Reserve it for the robot', after: 'yard_bay', why: 'the robot has the right tool (jaw) and the plank is not too heavy' },
    { id: 'approach', label: '6  Robot walks up', key: 'approach', w: 'approach', phase: 'approach', after: 'yard_bay', say: 'Robot 1 walks up to the plank', why: 'the route is clear and the battery is enough' },
    { id: 'align', label: '7  Line up the grip', key: 'align', w: 'align', phase: 'align', after: 'yard_bay', say: 'Robot 1 lines its grip up with the plank', why: 'the grip is within 5 cm of the plank anchor' },
    { id: 'engage', label: '8  GRIP the plank', key: 'engage', w: 'engage', phase: 'engage', after: 'yard_bay', say: 'Robot 1 closes its fingers on the plank strap', why: 'the fingers touch the strap and the tool is locked' },
    { id: 'transfer', label: '9  Lift it (it is now in the gripper)', key: 'transfer', w: 'transfer', phase: 'transfer', after: 'gripper:' + ROBOT, say: 'Robot 1 lifts the plank off the bay: it is now in the gripper', why: 'the lift was smooth and the load is within capacity' },
    { id: 'travel', label: '10  CARRY it to the site', key: 'travel', w: 'travel', phase: 'travel', after: 'gripper:' + ROBOT, say: 'Robot 1 carries the plank toward the cistern frame', why: 'the cargo is attached and the way is clear' },
    { id: 'align_dest', label: '11  Line it up at the socket', key: 'align_dest', w: 'align_dest', phase: 'align_dest', after: 'gripper:' + ROBOT, say: 'Robot 1 turns the plank to match the socket', why: 'the socket is free and the plank is turned right' },
    { id: 'lower', label: '12  Lower it', key: 'lower', w: 'lower', phase: 'lower', after: 'gripper:' + ROBOT, say: 'Robot 1 lowers the plank into the socket', why: 'its bottom is on the support and level' },
    { id: 'release', label: '13  Let go (it is in the socket)', key: 'release', w: 'release', phase: 'release', after: 'site:' + BUILD + ':' + SOCK, say: 'Robot 1 opens its fingers and lets go', why: 'the jaws opened and the plank stays supported' },
    { id: 'ret', label: '14  Arm folds back', key: 'ret', w: 'ret', phase: 'return', after: 'site:' + BUILD + ':' + SOCK, say: 'Robot 1 folds its arm back', why: 'the arm is folded and holds nothing' },
    { id: 'install', label: '15  FIT it (fasten)', key: 'install', w: 'install', ledger: 'install', after: 'installed:' + BUILD + ':' + SOCK, say: 'The plank is fastened into the frame', why: 'it was fastened, lies true and is supported' }
  ];
  const st = { L: null, spoil: false, n: 0 };
  const flat = () => {
    if (!st.L) return { items: 0, yard_bay_stock: 0, log: 0 };
    return { items: st.L.items().length, yard_bay_stock: LED.stockCounts(st.L).planks, log: st.L.log().length };
  };
  const where = () => (st.L && st.L.where(ID)) || '(not there yet)';
  const PLACES = ['water', 'tender', 'dock', 'yard_bay', 'gripper:' + ROBOT, 'site:' + BUILD + ':' + SOCK, 'installed:' + BUILD + ':' + SOCK];
  const stage = {
    id: 'plank', title: 'One plank, one custody', module: 'custody/custody.js (the real ledger) + the witness builders of custody_bridge.js (its pure part A)', view2d: 'A 2D strip of the ledger\'s places. The plank is drawn at the place the ledger says it is. The game\'s 3D arm and plank meshes need the whole island page, so they are not used here.',
    intro: 'One plank has one id and exactly one place. It can only move when a measurement says the step is safe. The numbers here are typed in by this page, not read from a sensor. Turn on "Spoil the next measurement" to watch the ledger refuse.',
    toggles: [{ id: 'spoil', label: 'Spoil the next measurement', get: () => st.spoil, set: v => { st.spoil = !!v; } }],
    buttons() { return STEPS.map(s => ({ id: s.id, label: s.label })); },
    counts: flat,
    view() { return { place: st.L ? where() : null, places: PLACES, job: st.L ? st.L.job('job1') : null, items: st.L ? st.L.items() : [], spoil: st.spoil }; },
    log() { return st.L ? st.L.log().slice(-40).map(e => '#' + e.n + '  ' + e.type + '  ' + (e.from ? e.from + ' > ' : '') + (e.to || e.phase || e.item || '') + (e.cause ? '   ' + e.cause : '')) : []; },
    ledger() { return stage.log(); },
    reset() { st.L = null; st.n = 0; return flat(); },
    suggest() {
      if (!st.L) return 'water';
      const p = where(), idx = PLACES.indexOf(p);
      const job = st.L.job('job1');
      if (p === 'water') return 'tender'; if (p === 'tender') return 'dock'; if (p === 'dock') return 'bay';
      if (p === 'yard_bay' && !job) return 'reserve';
      if (job && job.status === 'active') { const order = ['approach', 'align', 'engage', 'transfer', 'travel', 'align_dest', 'lower', 'release', 'ret']; const ph = job.phase; const map = { request: 'approach', approach: 'align', align: 'engage', engage: 'transfer', transfer: 'travel', travel: 'align_dest', align_dest: 'lower', lower: 'release', release: 'ret' }; return map[ph] || null; }
      if (p === 'site:' + BUILD + ':' + SOCK) return 'install';
      return idx < 0 ? null : null;
    },
    press(id) {
      const s = STEPS.find(x => x.id === id), before = flat(), label = s ? s.label : id;
      if (!s) return result(id, label, before, before, [S('Unknown button.', '')], null, 'Unknown button.');
      if (id !== 'water' && !st.L) return result(id, label, before, before, [S('There is no plank yet. Press "1 Put the plank in the water".', '')], null, 'There is no plank yet.');
      const bad = st.spoil && !!s.key; let m = null, w = null, said = [];
      try {
        if (id === 'water') {
          if (st.L) throw new Error('the plank is already in the ledger (press Reset to begin again)');
          const L = LED.createLedger();
          L.registerRobot({ robotId: ROBOT, tool: 'jaw', capacity: 5, cause: 'robot 1 is on duty with a jaw tool' });
          L.defineBuild({ buildId: BUILD, stages: [{ name: 'Lining', sockets: { [SOCK]: 'plank' } }], cause: 'the easy cistern needs one lining plank' });
          L.addItem({ id: ID, kind: 'plank', mass: CORE.PLANK_MASS, place: 'water', cause: 'a plank was found floating' });
          st.L = L;
          said = [S('The plank ' + ID + ' is now in the ledger, in the water.', 'you pressed the button: the ledger got a robot, a build site, and this plank'), S('One id. One place: water.', '')];
        } else if (id === 'reserve') {
          st.L.createJob({ jobId: 'job1', itemId: ID, robotId: ROBOT, dest: 'site:' + BUILD + ':' + SOCK, cause: 'the cistern wants its lining plank' });
          said = [S('Robot 1 reserves the plank for the cistern socket.', s.why), S('A reservation is not possession: the plank is still in the yard bay.', '')];
        } else {
          m = bad ? G[s.key].bad : G[s.key].good; w = CORE.W[s.w](m);
          if (s.w === 'load' || s.w === 'dock' || s.w === 'bay') {
            st.L.transfer({ id: ID, to: s.after, witness: w, cause: 'step "' + s.label.replace(/^\d+\s+/, '') + '"' });
          } else if (s.ledger === 'install') {
            st.L.install({ itemId: ID, completionId: 'ins1', witness: w, cause: 'the plank is fitted in the lining frame' });
          } else {
            st.L.advance(Object.assign({ jobId: 'job1', phase: s.phase, witness: w, cause: 'job phase ' + s.phase }, s.phase === 'release' ? { completionId: 'rel1' } : {}));
          }
          said = [S(s.say + ', because ' + s.why + '.', ''), S('The ledger says the plank is now at: ' + where() + '.', 'every move needs a measurement that is true')];
          if (bad) said.unshift(S('(The spoiled measurement still passed. That would be a bug.)', ''));
        }
        LED.audit(st.L);
      } catch (e) {
        const wl = w ? Object.keys(w).filter(k => w[k] === false).map(k => k + ' = false').join(', ') : '';
        const lines = [];
        if (bad) lines.push(S('Measured: ' + G[s.key].badText + '.', 'you switched on "Spoil the next measurement"'), S('The witness says: ' + (wl || 'a number is out of range') + '.', ''));
        lines.push(S('The ledger refuses: ' + e.message + '.', 'a step is allowed only when every witness is true and the step is next in order'), S('Nothing changed. The plank is still at: ' + where() + '.', ''));
        return result(id, label, before, flat(), lines, { ok: flat().log === before.log, text: 'refused: the log did not grow and the plank did not move' }, e.message, []);
      }
      const a = flat(), lines = said.slice();
      if (m) lines.push(S('Measured: ' + Object.keys(m).map(k => k + ' ' + m[k]).join(', ') + '.', 'these numbers went through the bridge\'s witness rules'));
      const ok = where() === s.after && a.log === before.log + (id === 'water' ? 3 : 1) && a.items === 1;
      return result(id, label, before, a, lines, { ok, text: 'the plank is at "' + s.after + '", exactly one item exists, the log grew by ' + (id === 'water' ? 3 : 1) + (s.after === 'yard_bay' ? ', and the yard-bay stock is ' + a.yard_bay_stock : '') }, null, []);
    }
  };
  return stage;
}

/* ================================================================== STAGE 3: DRONE SURVEY ================================================================== */
function droneStage(D) {
  const N = 16, AT = { x0: 14, z0: -7, cell: 3, n: N }, PAD = { x: 38, z: 17 };
  const SPOT_A = 9 * N + 13, SPOT_FAR = 0;           /* A is 17 m from the pad. The corner is 32 m away: past the 28 m radio link */
  const FAIR = { rain: false, wind: 0, dark: false };
  function truth() {
    const t = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const wet = j >= 13 ? 3 : j === 12 ? 2 : i === 0 ? 1 : 0, steep = i === 9 && j < 10 ? 30 : (i + j) % 7 === 0 ? 8 : 2, h = wet >= 3 ? 0.1 : wet === 2 ? 0.4 : 1.4 + (i % 5) * 0.2;
      t.push({ slope: steep, wetness: wet, protectedHabitat: i === 4 && j === 4, surface: h < 1.3 ? 'sand' : 'grass', h, soil: { kind: h < 1.3 ? 'sand' : wet ? 'clay' : 'topsoil', depthCm: 5 + ((i * 3 + j) % 20) } });
    }
    return t;
  }
  const st = { F: null, rain: false, flying: null };
  const env = () => (st.rain ? { rain: true, wind: 0, dark: false } : FAIR);
  const flat = () => {
    if (!st.F) return { known: 0, facts: 0, soil: 0, routes: 0, flying: 0, battery: 100, log: 0 };
    const c = st.F.coverage(), d = st.F.drones()[0];
    return { known: c.any, facts: c.routes + c.soil + c.water, soil: c.soil, routes: c.routes, flying: d.phase === 'pad' ? 0 : 1, battery: pct(d.battery), log: st.F.log().length };
  };
  function view() {
    if (!st.F) return { empty: true, n: N, at: AT, pad: PAD };
    const d = st.F.drones()[0];
    return { empty: false, n: N, at: AT, pad: PAD, t: r1(st.F.time()), known: st.F.knownAll(), drone: { x: d.x, z: d.z, agl: d.agl, phase: d.phase, battery: d.battery, tx: d.tx, tz: d.tz }, say: st.F.say('D1', env()), spotA: SPOT_A };
  }
  const BECAUSE = { create: '', order: 'the order was checked: weather, reach of the radio link, battery, something new to find', launch: 'the order was accepted and the battery is enough for the trip', arrive: 'it flew the straight leg at 4 m/s', survey: 'it hovered over the spot for the survey time', abort: 'the weather or the battery said turn back', land: 'it flew home and came down', upload: 'it is on the pad: only now do its measurements reach the map', charged: 'its battery is full' };
  const stage = {
    id: 'drones', title: 'Drone survey', module: 'drones/drones.js (the real fleet model)', view2d: 'A 2D top-down map of the model state: fog is every cell no drone has reported. The game\'s 3D drone meshes (drones_world.js) need the whole island page, so they are not used here.',
    intro: 'The map starts as fog. A drone must really fly out, hover, fly home and land before the fog lifts. Watch the battery and the clock.',
    toggles: [{ id: 'rain', label: 'Make it rain', get: () => st.rain, set: v => { st.rain = !!v; } }],
    buttons() {
      return [
        { id: 'start', label: '1  Put 1 drone on the pad', hint: '16 by 16 cells of fog' },
        { id: 'send_routes', label: '2  Send it: look at the ground', hint: 'to the marked spot A' },
        { id: 'fly', label: '3  Fly on to the next stage', hint: 'climb, fly, survey, home, land, upload' },
        { id: 'send_soil', label: '4  Send it: soil sample', hint: 'the same spot A, a different thing to find' },
        { id: 'send_same', label: '5  Send it: ground again', hint: 'nothing new there: it should refuse' },
        { id: 'send_far', label: '6  Send it far away', hint: '32 m: past the radio link' }
      ];
    },
    counts: flat, view,
    log() { return st.F ? st.F.log().slice(-40).map(e => '#' + e.n + '  t=' + r1(e.t) + 's  ' + e.type + '  ' + e.text) : []; },
    ledger() { return stage.log(); },
    reset() { st.F = null; st.flying = null; return flat(); },
    suggest() {
      if (!st.F) return 'start';
      const d = st.F.drones()[0], c = st.F.coverage();
      if (d.phase !== 'pad') return 'fly';
      if (d.battery < 1 - 1e-9 && false) return null;
      if (c.routes === 0 && c.any === 0) return 'send_routes';
      if (c.soil === 0) return 'send_soil';
      return null;
    },
    press(id) {
      const before = flat(), B = stage.buttons().find(b => b.id === id), label = B ? B.label : id, F = st.F;
      if (id === 'start') {
        st.F = D.createFleet({ at: AT, pad: PAD, truth: truth(), drones: 1, cause: 'workshop fleet' });
        const f = st.F.drones()[0];
        return result(id, label, before, flat(), [S('Drone 1 sits on its pad with a full battery (' + pct(f.battery) + '%).', 'you pressed the button: the model was created'), S('Every cell is fog. 0 of 256 cells are known.', ''), S('The yellow ring is spot A, 17 m from the pad.', '')], { ok: flat().known === 0 && flat().battery === 100, text: '0 cells known, battery 100' }, null, [view()], { simSeconds: 0 });
      }
      if (!F) return result(id, label, before, before, [S('There is no fleet yet. Press "1 Put 1 drone on the pad".', '')], null, 'There is no fleet yet.');
      if (id === 'fly') {
        const d0 = F.drones()[0];
        if (d0.phase === 'pad') return result(id, label, before, before, [S('The drone is on the pad. Send it somewhere first.', '')], null, 'The drone is on the pad.');
        const ph0 = d0.phase, frames = [view()], t0 = F.time(), up0 = flat();
        let t = 0, nextF = 0.5, changed = false;
        while (t < 600) { F.advance(0.25, env()); t += 0.25; if (t >= nextF) { frames.push(view()); nextF += 0.5; } const d = F.drones()[0]; if (d.phase !== ph0) { changed = true; break; } }
        frames.push(view());
        const d1 = F.drones()[0], a = flat();
        const PL = { climb: 'It climbs straight up to 6 m.', fly: 'It flies a straight leg at 4 m/s.', survey: 'It hovers over the spot and measures.', home: 'It flies back to the pad.', descend: 'It comes down.', upload: 'It sends its data from the pad.' };
        const lines = [S((PL[ph0] || 'Working.') + ' Stage "' + ph0 + '" took ' + r1(F.time() - t0) + ' s.', 'time only moves when the page calls advance(): 0.25 s at a time'), S('Now: ' + F.say('D1', env()) + ' Battery ' + pct(d1.battery) + '%.', '')];
        const fogLifted = a.facts > up0.facts;
        if (ph0 === 'upload') lines.push(S('The data reached the map: ' + a.known + ' cells are known (was ' + up0.known + '), ' + a.facts + ' facts (was ' + up0.facts + '). The fog lifts only now.', 'the model merges a survey into the map when the drone is on the pad and the upload time has run'));
        else lines.push(S('The map is unchanged: ' + a.known + ' cells known. The data is still on the drone.', ''));
        const claim = ph0 === 'upload' ? { ok: fogLifted && changed && d1.phase === 'pad', text: 'the map gained facts, and only at the end of the upload' } : { ok: a.facts === up0.facts && a.known === up0.known && changed, text: 'the map did not change before the upload' };
        return result(id, label, before, a, lines, claim, null, frames, { simSeconds: r1(t) });
      }
      const kind = { send_routes: ['routes', SPOT_A], send_soil: ['soil', SPOT_A], send_same: ['routes', SPOT_A], send_far: ['routes', SPOT_FAR] }[id];
      if (kind) {
        if (F.drones()[0].phase !== 'pad') return result(id, label, before, before, [S('The drone is still out. Press "3 Fly on".', '')], null, 'The drone is still out.');
        const r = F.order({ kind: 'spot', purpose: kind[0], cell: kind[1], env: env() }), a = flat();
        if (!r.ok) return result(id, label, before, a, [S('The model refuses: ' + r.why, 'the order is checked before any drone moves (code: ' + r.code + ')'), S('Nothing changed. The drone stays on the pad.', '')], { ok: a.log === before.log && a.flying === 0, text: 'refused: log and map unchanged' }, r.why, []);
        return result(id, label, before, a, [S('Drone 1 takes off for spot A to find out: ' + kind[0] + '.', 'the order passed: dry and calm, spot in reach, something new there, battery enough'), S('Now: ' + F.say('D1', env()), '')], { ok: a.flying === 1 && a.facts === before.facts, text: 'the drone is flying and the map is unchanged' }, null, [view()], { simSeconds: 0 });
      }
      return result(id, label, before, before, [S('Unknown button.', '')], null, 'Unknown button.');
    }
  };
  return stage;
}

/* ================================================================== STAGE 4: PARCEL BOAT SALE ================================================================== */
function marketStage(MK) {
  const WS = { receive: { shoreCleared: true, unitsOnDock: true }, sort: { robotHoldsUnit: true, sortingSpaceClear: true }, clean: { robotHoldsUnit: true, washWaterRunning: true, gradeRead: true }, refine: { robotAtRack: true, rackStationary: true, rackLoadEmpty: true }, arrive: { boatAtDock: true }, load: { loadedOntoBoat: true }, depart: { boatDeparted: true } };
  const RAW = [['pl1', 'planks', 5], ['pl2', 'planks', 4], ['pl3', 'planks', 6], ['ro1', 'rope', 2], ['gl1', 'glass', 3], ['gl2', 'glass', 2], ['me1', 'metal', 3], ['me2', 'metal', 4]];
  const GRADE = { pl1: 'good', pl2: 'good', pl3: 'poor', ro1: 'scrap', gl1: 'good', gl2: 'poor', me1: 'good', me2: 'good' };
  const st = { M: null, day: 1, weather: 'fair', k: 0, sales: 0, haul: 0, offered: [] };
  const op = p => p + '-' + (++st.k);
  const flat = () => {
    if (!st.M) return { L0_raw: 0, L1_sorted: 0, L2_graded: 0, L3_part: 0, waste: 0, offered: 0, aboard: 0, sold: 0, cash: 0, day: st.day, log: 0 };
    const U = st.M.units(), c = { L0_raw: 0, L1_sorted: 0, L2_graded: 0, L3_part: 0, waste: 0, offered: 0, aboard: 0, sold: 0, cash: st.M.totals().cashPaid, day: st.day, log: st.M.log().length };
    U.forEach(u => { if (u.status === 'stock') { if (u.level === 0) c.L0_raw++; else if (u.level === 1) c.L1_sorted++; else if (u.level === 2) c.L2_graded++; else c.L3_part++; } else if (u.status === 'waste') c.waste++; else if (u.status === 'offered') c.offered++; else if (u.status === 'boat') c.aboard++; else if (u.status === 'sold') c.sold++; });
    return c;
  };
  const rank = id => { const i = RAW.findIndex(r => r[0] === id); return i < 0 ? 100 : i; };
  const inOrder = list => list.slice().sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : 1));
  let curSale = null;
  function sale() { return curSale ? st.M.sale(curSale) : null; }
  const quoteOf = u => { try { return st.M.quote([u.id]); } catch (e) { return 0; } };
  const stage = {
    id: 'market', title: 'Parcel boat sale', module: 'market/market.js (the real ledger)', view2d: 'A 2D table of the ledger\'s units: where each one is and what the boat would pay. No 3D is used here.',
    intro: 'Junk climbs a ladder: L0 raw (paid by weight), L1 sorted, L2 cleaned and graded, L3 refined part. Every rung costs robot minutes and energy. A boat comes on day 2, then every 3 days, and holds 24 units. Money is in-game pounds only.',
    toggles: [{ id: 'storm', label: 'Storm on the boat day', get: () => st.weather === 'storm', set: v => { st.weather = v ? 'storm' : 'fair'; } }],
    buttons() {
      return [
        { id: 'receive', label: '1  Receive 8 raw units', hint: 'the shore is cleared' },
        { id: 'sort', label: '2  Sort one unit', hint: 'L0 to L1' },
        { id: 'clean', label: '3  Clean one unit', hint: 'L1 to L2, graded' },
        { id: 'refine', label: '4  Refine 2 into a part', hint: 'L2 to L3' },
        { id: 'day', label: '5  Next day', hint: 'only the calendar moves' },
        { id: 'arrive', label: '6  The boat arrives', hint: 'only on day 2, 5, 8, ...' },
        { id: 'offer', label: '7  Offer units to the boat', hint: 'at most 24' },
        { id: 'load', label: '8  Load them aboard', hint: 'carried on' },
        { id: 'depart', label: '9  The boat sails (cash)', hint: 'you are paid' },
        { id: 'away', label: '10  Send the boat away', hint: 'a storm, or you changed your mind: all comes back' },
        { id: 'haul', label: '+  Receive a big haul (26 raw)', hint: 'to test the 24 cap' }
      ];
    },
    counts: flat,
    view() {
      const U = st.M ? st.M.units() : [], bd = { day: st.day, boatDays: [], next: MK.nextBoatDay(st.day), capacity: MK.SCHEDULE.capacity };
      for (let d = 1; d <= 14; d++) bd.boatDays.push(MK.isBoatDay(d));
      return { units: U.map(u => Object.assign(u, { pays: quoteOf(u) })), day: st.day, boat: bd, sale: sale(), cash: st.M ? st.M.totals().cashPaid : 0, weather: st.weather, ladder: { L0: 'raw: ' + MK.PRICE.perKgRaw + ' per kg', L1: 'sorted: ' + JSON.stringify(MK.PRICE.sorted), L2: 'cleaned: good ' + MK.PRICE.goodPct + '%, poor ' + MK.PRICE.poorPct + '% of L1', L3: 'part: ' + JSON.stringify(MK.PRICE.part) } };
    },
    log() { return st.M ? st.M.log().slice(-40).map(e => '#' + e.n + '  ' + e.type + '  ' + (e.cause || '')) : []; },
    ledger() { return stage.log(); },
    reset() { st.M = null; st.day = 1; st.weather = st.weather; st.k = 0; curSale = null; st.haul = 0; return flat(); },
    suggest() {
      if (!st.M) return 'receive';
      const c = flat(), s = sale();
      if (s && s.state === 'sailed') return null;
      if (s && s.state === 'docked' && st.weather === 'storm') return 'away';
      if (s && s.state === 'docked') { if (c.aboard === 0 && c.offered === 0) return 'offer'; if (c.offered > 0) return 'load'; return 'depart'; }
      if (c.L0_raw > 0 && c.L1_sorted + c.L2_graded + c.L3_part < 4) return 'sort';
      if (c.L1_sorted > 0 && c.L2_graded + c.L3_part < 3) return 'clean';
      if (c.L2_graded >= 2 && c.L3_part === 0 && st.M.units('stock').filter(u => u.level === 2 && u.grade === 'good' && u.kind === 'planks').length >= 2) return 'refine';
      if (!MK.isBoatDay(st.day) || (s && s.day === st.day)) return 'day';
      if (!s || s.state !== 'docked') return 'arrive';
      return null;
    },
    press(id) {
      const before = flat(), B = stage.buttons().find(b => b.id === id), label = B ? B.label : id, none = () => result(id, label, before, before, [S('There is no market yet. Press "1 Receive 8 raw units".', '')], null, 'There is no market yet.');
      const refuseM = (e, lines) => { const a = flat(); return result(id, label, before, a, (lines || []).concat([S('The ledger refuses: ' + e.message + '.', 'a call is checked in full before anything changes'), S('Nothing changed.', '')]), { ok: a.log === before.log && JSON.stringify(a) === JSON.stringify(before), text: 'refused: the log did not grow and no unit moved' }, e.message, []); };
      try {
        if (id === 'receive') {
          if (st.M) return result(id, label, before, before, [S('The 8 units are already received. Use "+" for a big haul, or Reset.', '')], null, 'Already received.');
          st.M = MK.createMarket({ cause: 'workshop market' });
          st.M.receive({ op: op('rcv'), cause: 'the shore is cleared', witness: WS.receive, units: RAW.map(r => ({ id: r[0], kind: r[1], kg: r[2] })) });
          const a = flat();
          return result(id, label, before, a, [S('8 raw units arrive: 3 planks, 1 rope, 2 glass, 2 metal.', 'the clearing crew finished the shore and put them on the dock (a witness says so)'), S('Raw units are paid only by weight: 1 pound per kg.', '')], { ok: a.L0_raw === 8 && a.cash === 0, text: '8 raw units, cash 0' }, null, []);
        }
        if (id === 'haul') {
          if (!st.M) return none();
          const units = []; for (let i = 0; i < 26; i++) units.push({ id: 'h' + (st.haul + 1) + '_' + i, kind: ['planks', 'rope', 'glass', 'metal'][i % 4], kg: 2 }); st.haul++;
          st.M.receive({ op: op('haul'), cause: 'a big haul washes in', witness: WS.receive, units });
          const a = flat();
          return result(id, label, before, a, [S('26 more raw units arrive.', 'you pressed the button (a pretend big haul, to test the boat cap)')], { ok: a.L0_raw === before.L0_raw + 26, text: '26 more raw units' }, null, []);
        }
        if (!st.M) return none();
        if (id === 'sort') {
          const u = inOrder(st.M.units('stock').filter(x => x.level === 0))[0]; if (!u) throw new Error('there is no raw unit left to sort');
          const q0 = quoteOf(u); st.M.sort({ op: op('sort'), cause: 'sort by kind', unit: u.id, witness: WS.sort }); const q1 = quoteOf(st.M.unit(u.id)), a = flat();
          return result(id, label, before, a, [S(u.id + ' (' + u.kind + ') is sorted.', 'a robot picked it up and sorted it: that costs ' + MK.WORK.sort.minutes + ' robot minute and ' + MK.WORK.sort.energy + ' energy'), S('The boat would have paid ' + q0 + ' pounds (by weight). Now it pays ' + q1 + '.', '')], { ok: a.L0_raw === before.L0_raw - 1 && a.L1_sorted === before.L1_sorted + 1, text: 'raw -1, sorted +1' }, null, []);
        }
        if (id === 'clean') {
          const u = inOrder(st.M.units('stock').filter(x => x.level === 1))[0]; if (!u) throw new Error('there is no sorted unit to clean');
          const g = GRADE[u.id] || 'good', q0 = quoteOf(u); st.M.clean({ op: op('clean'), cause: 'wash and grade', unit: u.id, grade: g, witness: WS.clean });
          const a = flat(), after = st.M.unit(u.id), q1 = quoteOf(after);
          return result(id, label, before, a, [S(u.id + ' is washed and graded: ' + g + '.', 'washing costs ' + MK.WORK.clean.minutes + ' robot minute and ' + MK.WORK.clean.energy + ' energy' + (g === 'scrap' ? '; this one was too far gone and is waste' : '')), S('Price ' + q0 + ' pounds, now ' + q1 + '.', '')],
            { ok: g === 'scrap' ? a.waste === before.waste + 1 : a.L2_graded === before.L2_graded + 1 && a.L1_sorted === before.L1_sorted - 1, text: g === 'scrap' ? 'sorted -1, waste +1 (worth 0)' : 'sorted -1, graded +1' }, null, []);
        }
        if (id === 'refine') {
          let kind = null, ins = null;
          for (const k of ['planks', 'metal', 'glass', 'rope']) { const c = inOrder(st.M.units('stock').filter(x => x.level === 2 && x.grade === 'good' && x.kind === k)); if (c.length >= 2) { kind = k; ins = c.slice(0, 2).map(x => x.id); break; } }
          if (!ins) throw new Error('refining needs 2 good graded units of one kind (L2). Sort and clean more first');
          const part = { planks: 'sawn_timber', metal: 'tin_sheet', glass: 'glass_pane', rope: 'coiled_rope' }[kind], R = MK.RECIPES[part], pre = ins.map(i => quoteOf(st.M.unit(i))).reduce((x, y) => x + y, 0);
          const nm = part + '_' + (++st.k);
          st.M.refine({ op: op('refine'), cause: 'make a ' + part, part, inputs: ins, out: [nm], waste: [nm + '_off'], witness: WS.refine });
          const a = flat();
          return result(id, label, before, a, [S('2 ' + kind + ' (' + ins.join(', ') + ') become 1 ' + part + '.', 'the rack worked for ' + R.minutes + ' robot minutes and ' + R.energy + ' energy, and made ' + R.waste + ' offcut'), S('The two were worth ' + pre + ' pounds. The part is worth ' + quoteOf(st.M.unit(nm)) + '.', '')], { ok: a.L2_graded === before.L2_graded - 2 && a.L3_part === before.L3_part + 1 && a.waste === before.waste + 1, text: 'graded -2, part +1, waste +1 (the offcut)' }, null, []);
        }
        if (id === 'day') {
          st.day++; const a = flat();
          return result(id, label, before, a, [S('It is now day ' + st.day + '.', 'you pressed the button: only the calendar moved. No unit changed.'), S(MK.isBoatDay(st.day) ? 'A boat comes today.' : 'No boat today. The next boat is day ' + MK.nextBoatDay(st.day) + '.', '')], { ok: a.day === before.day + 1 && a.log === before.log, text: 'day +1, the ledger log did not grow' }, null, []);
        }
        if (id === 'arrive') {
          const sid = 'sale-' + st.day; const storm = st.weather === 'storm';
          let r;
          try { r = st.M.arrive({ op: op('arr'), cause: 'the boat for day ' + st.day, sale: sid, day: st.day, weather: st.weather, witness: storm ? undefined : WS.arrive }); }
          catch (e) { return refuseM(e, [S('Today is day ' + st.day + ', weather ' + st.weather + '.', '')]); }
          curSale = sid; const s = st.M.sale(sid), a = flat();
          if (s.state === 'cancelled') return result(id, label, before, a, [S('A storm: the boat for day ' + st.day + ' is cancelled.', 'only a storm cancels the boat'), S('Nothing was sold. Try the next boat day.', '')], { ok: a.log === before.log + 1 && a.cash === before.cash, text: 'the cancel is logged, cash unchanged' }, null, []);
          return result(id, label, before, a, [S('The boat docks (day ' + st.day + ', ' + st.weather + ').', 'day ' + st.day + ' is a boat day and the boat is at the dock (a witness says so)'), S('It holds ' + MK.SCHEDULE.capacity + ' units.', '')], { ok: s.state === 'docked' && a.log === before.log + 1, text: 'the boat is docked' }, null, []);
        }
        if (id === 'away') {
          const s = sale(); if (!s || s.state !== 'docked') throw new Error('no boat is at the dock');
          const r = st.M.abort({ op: op('away'), cause: 'the boat is sent away', sale: s.id, witness: { unloadedFromBoat: true } }), a = flat();
          return result(id, label, before, a, [S('The boat goes away. ' + r.returned + ' units come back to stock.', 'everything was unloaded first (a witness says so)'), S('Nothing was sold. The next boat can dock.', '')], { ok: a.aboard === 0 && a.offered === 0 && a.cash === before.cash, text: 'aboard 0, offered 0, cash unchanged' }, null, []);
        }
        if (id === 'offer' || id === 'load' || id === 'depart') {
          const s = sale(); if (!s || s.state !== 'docked') throw new Error('no boat is at the dock. Press "6 The boat arrives" on a boat day');
          if (id === 'offer') {
            const all = st.M.units('stock'), ids = all.slice().sort((x, y) => quoteOf(y) - quoteOf(x) || (x.id < y.id ? -1 : 1)).slice(0, MK.SCHEDULE.capacity).map(u => u.id);
            if (!ids.length) throw new Error('there is nothing in stock to offer');
            st.M.offer({ op: op('off'), cause: 'what to sell', sale: s.id, units: ids });
            const a = flat(), q = st.M.quote(ids);
            return result(id, label, before, a, [S(ids.length + ' units are offered to the boat.', 'you offered the best-paying units in stock, at most 24; units named for a boat leave stock but are not aboard yet'), S('The boat would pay ' + q + ' pounds for them.', '')], { ok: a.offered === before.offered + ids.length, text: 'offered +' + ids.length + ', the stock went down by the same' }, null, []);
          }
          if (id === 'load') {
            const ids = st.M.units('offered').map(u => u.id); if (!ids.length) throw new Error('nothing is offered. Press "7 Offer units to the boat"');
            st.M.load({ op: op('load'), cause: 'carry aboard', sale: s.id, units: ids, witness: WS.load }); const a = flat();
            return result(id, label, before, a, [S(ids.length + ' units are carried aboard.', 'a witness says they were really loaded onto the boat'), S('They are not sold until the boat sails.', '')], { ok: a.aboard === before.aboard + ids.length && a.offered === 0 && a.cash === before.cash, text: 'aboard +' + ids.length + ', cash unchanged' }, null, []);
          }
          st.M.depart({ op: op('dep'), cause: 'the boat leaves', sale: s.id, weather: st.weather, witness: WS.depart });
          const a = flat(), ss = st.M.sale(s.id);
          return result(id, label, before, a, [S('The boat sails with ' + ss.loaded.length + ' units.', 'a witness says it departed; the ledger adds up what each unit is worth'), S('You are paid ' + ss.cash + ' pounds (in-game).', '')], { ok: a.cash === before.cash + ss.cash && a.sold === before.sold + ss.loaded.length && a.aboard === 0, text: 'cash +' + ss.cash + ', sold +' + ss.loaded.length }, null, []);
        }
      } catch (e) { return refuseM(e, []); }
      return result(id, label, before, before, [S('Unknown button.', '')], null, 'Unknown button.');
    },
    offerTooMany() {   /* the 24-unit cap test: offers 25 units. Only the ledger decides. */
      const s = sale(); if (!st.M || !s || s.state !== 'docked') return { refused: 'no boat is docked' };
      const ids = st.M.units('stock').slice(0, 25).map(u => u.id); try { st.M.offer({ op: op('cap'), cause: 'too many', sale: s.id, units: ids }); return { refused: null, n: ids.length }; } catch (e) { return { refused: e.message, n: ids.length }; }
    }
  };
  return stage;
}

function create(deps) {
  deps = deps || {};
  const nodeReq = (p) => { try { return typeof require === 'function' ? require(p) : null; } catch (e) { return null; } };
  const M = deps.crew || need(null, 'crew', 'LI_CREW_MODEL') || nodeReq('../crew/crew_model.js');
  const TEAM = deps.team || need(null, 'team', 'LivingIslands.team') || nodeReq('../team/team.js');
  const LED = deps.custody || need(null, 'custody', 'LivingIslands.custody') || nodeReq('../custody/custody.js');
  const CORE = deps.bridge || (function () {   /* custody_bridge.js is not a CommonJS file (the repo root is ES modules): it leaves its pure part on LI_CUSTODY.core, and needs the ledger on LivingIslands.custody first */
    if (root.LI_CUSTODY && root.LI_CUSTODY.core) return root.LI_CUSTODY.core;
    if (LED && typeof require === 'function') { root.LivingIslands = root.LivingIslands || {}; root.LivingIslands.custody = root.LivingIslands.custody || LED; try { require('../custody_bridge.js'); } catch (e) { /* reported by the missing stage */ } }
    return (root.LI_CUSTODY && root.LI_CUSTODY.core) || null;
  })();
  const D = deps.drones || need(null, 'drones', 'LivingIslands.drones') || need(null, 'drones', 'LI_DRONES') || nodeReq('../drones/drones.js');
  const MK = deps.market || need(null, 'market', 'LivingIslands.market') || nodeReq('../market/market.js');
  const out = {};
  if (M && TEAM) out.crew = crewStage(M, TEAM);
  if (LED && CORE) out.plank = plankStage(LED, CORE);
  if (D) out.drones = droneStage(D);
  if (MK) out.market = marketStage(MK);
  return out;
}
const API = { create, crewStage, plankStage, droneStage, marketStage };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
root.WorkshopPage = API;
})(typeof window !== 'undefined' ? window : globalThis);
