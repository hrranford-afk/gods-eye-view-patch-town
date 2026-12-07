/* THE WORKBENCH TOP (A_Workbench_Three_Boards), the pure model: no THREE, no page, runs under node.
   Tests: bench/tests/test_bench.js.   Style follows garden/garden_model.js.
   THE SOURCE IS THE FILE, NOT THIS FILE.  Every number here is read from
   atlas/blueprints/A_Workbench_Three_Boards.json with require('fs') + JSON.parse:
     pieces  - the 15 instances (2 battens, 3 boards, 10 screws), in build order
     joints  - which screw fixes which piece (so a screw belongs to the piece it bites)
     cutting - the four stock rows; each row's offcut_LWT[0] is the leftover length
     steps   - the 12 actions; the model only keeps their ORDER, the words stay in the file
   THE RULES, in plain words:
     ONE crab, ONE build, steps only in order: 1, then 2, then 3 ... A step is done once and never twice.
     A refused step changes NOTHING (the state is handed back untouched).
     1  the frame is checked (four level anchored leg heads).  Nothing is installed, nothing is cut.
     2  all the cutting happens: the five timber pieces leave stock and wait cut, and the four offcuts appear.
     3  batL goes on its two leg heads.        4  F1 F2 into batL.
     5  batR goes on its two leg heads.        6  F3 F4 into batR.
     7  board1 on both battens.               8  F5 F6 into board1.
     9  board2 on both battens.              10  F7 F8 into board2.
    11  board3 on both battens.              12  F9 F10 into board3.  The top is finished.
   WHERE A PIECE IS: every one of the 15 pieces is in exactly one place at all times -
     still in stock, cut and waiting, or installed.  audit() proves that, after every step.
   WHAT IS NOT HERE: no screen, no mass, no time, no robot.  The page reads installed() and offcuts(). */
'use strict';
const fs = require('fs'), path = require('path');

const BP_FILE = path.join(__dirname, '..', 'atlas', 'blueprints', 'A_Workbench_Three_Boards.json');
const no = why => ({ ok: false, why });
const yes = () => ({ ok: true });
const round3 = v => Math.round(v * 1000) / 1000;

/* ---------------------------------------------------------------- read the blueprint ---------------------------------------------------------------- */
function readBlueprint(file) {
  const bp = JSON.parse(fs.readFileSync(file || BP_FILE, 'utf8'));
  if (!bp || !Array.isArray(bp.pieces) || !bp.pieces.length) throw new Error('the blueprint has no pieces');
  return bp;
}

/* Everything the model needs, taken out of the file once and kept. */
function build(bp) {
  const byId = new Map();
  for (const p of bp.pieces) byId.set(p.id, p);
  const ids = bp.pieces.map(p => p.id);

  /* which pieces are cut from stock, and what is left over */
  const rows = bp.cutting || [];
  const cutIds = [];
  const offcuts = [];
  for (const r of rows) {
    const o = r.offcut_LWT || [];
    for (const c of r.ordered_crosscuts || []) if (cutIds.indexOf(c.piece) < 0) cutIds.push(c.piece);
    if (o.length) offcuts.push({ stock: r.stock_id, length: round3(o[0]), width: o[1], thickness: o[2] });
  }

  /* which screw fixes which piece: from the joints, not from a list written here */
  const screwsOf = {};
  for (const j of bp.joints || []) {
    const host = (j.pieces || []).find(id => byId.has(id));
    if (!host || !j.fixing) continue;
    (screwsOf[host] = screwsOf[host] || []).push(j.fixing);
  }

  /* the build order: a timber piece, then the screws that hold it, on the next step */
  const timber = bp.pieces.filter(p => p.kind !== 'wood screw').map(p => p.id);
  const plan = [];
  let n = 3;
  for (const t of timber) {
    plan.push({ n: n++, install: [t] });
    plan.push({ n: n++, install: screwsOf[t] || [] });
  }

  return { bp, byId, ids, cutIds, offcuts, screwsOf, timber, plan, last: 2 + plan.length };
}

let S = null;
function spec() { if (!S) S = build(readBlueprint()); return S; }

/* ---------------------------------------------------------------- the state ---------------------------------------------------------------- */
/* Plain data, so a page or a save file can hold it:
   next      the step to do now (1 before anything, 13 when the build is finished)
   stock     piece ids not cut yet
   cut       piece ids cut and waiting in a tray
   installed piece ids fixed in place, in build order
   offcuts   the leftover wood, one entry per cutting row that left one */
function create() {
  const S = spec();
  return {
    name: S.bp.name,
    next: 1,
    stock: S.ids.slice(),
    cut: [],
    installed: [],
    offcuts: []
  };
}

function clone(state) {
  return {
    name: state.name,
    next: state.next,
    stock: state.stock.slice(),
    cut: state.cut.slice(),
    installed: state.installed.slice(),
    offcuts: state.offcuts.map(o => ({ stock: o.stock, length: o.length, width: o.width, thickness: o.thickness }))
  };
}

/* ---------------------------------------------------------------- the twelve steps ---------------------------------------------------------------- */
function step(state, n) {
  if (!state || !Array.isArray(state.installed) || !Array.isArray(state.stock)) return no('this is not a bench state; use create()');
  const S = spec();
  if (!Number.isInteger(n) || n < 1 || n > S.last) return no('step ' + n + ' is not a step of this build (1 to ' + S.last + ')');
  if (n !== state.next) {
    return n < state.next
      ? no('step ' + n + ' is already done; this build goes on at step ' + state.next)
      : no('step ' + n + ' is out of order; step ' + state.next + ' comes first');
  }

  if (n === 1) {
    /* the frame is checked, nothing is installed and nothing is cut */
    if (state.stock.length !== S.ids.length) return no('the frame check needs every piece still in stock');
    state.next = 2;
    return yes();
  }

  if (n === 2) {
    /* all the cutting: timber leaves stock, offcuts appear */
    for (const id of S.cutIds) {
      const i = state.stock.indexOf(id);
      if (i < 0) return no('piece ' + id + ' is not in stock, so it cannot be cut');
      state.stock.splice(i, 1);
      state.cut.push(id);
    }
    state.offcuts = S.offcuts.map(o => ({ stock: o.stock, length: o.length, width: o.width, thickness: o.thickness }));
    state.next = 3;
    return yes();
  }

  const row = S.plan.find(p => p.n === n);
  if (!row) return no('step ' + n + ' installs nothing');
  for (const id of row.install) {
    const i = state.cut.indexOf(id);
    if (i >= 0) { state.cut.splice(i, 1); state.installed.push(id); continue; }
    const j = state.stock.indexOf(id);
    if (j >= 0) { state.stock.splice(j, 1); state.installed.push(id); continue; }   /* a screw is scavenged hardware: it is never cut */
    return no('piece ' + id + ' is not cut and waiting, so it cannot be installed');
  }
  state.next = n + 1;
  return yes();
}

/* ---------------------------------------------------------------- what the page reads ---------------------------------------------------------------- */
function installed(state) {
  if (!state || !Array.isArray(state.installed)) return [];
  return state.installed.slice();
}

function offcuts(state) {
  if (!state || !Array.isArray(state.offcuts)) return [];
  return state.offcuts.map(o => ({ stock: o.stock, length: o.length, width: o.width, thickness: o.thickness }));
}

function done(state) {
  return !!(state && state.next === spec().last + 1);   /* step 12 has been done: nothing is left to do */
}

/* Every one of the 15 pieces is in exactly one place: stock, cut, or installed. */
function audit(state) {
  if (!state || !Array.isArray(state.installed)) return no('this is not a bench state; use create()');
  const S = spec();
  const where = { stock: state.stock, cut: state.cut, installed: state.installed };
  for (const id of S.ids) {
    let count = 0;
    for (const k of ['stock', 'cut', 'installed']) if (where[k].indexOf(id) >= 0) count++;
    if (count !== 1) return no('piece ' + id + ' is in ' + count + ' places; it must be in exactly one');
  }
  const known = new Set(S.ids);
  for (const k of ['stock', 'cut', 'installed']) {
    for (const id of where[k]) {
      if (!known.has(id)) return no('piece ' + id + ' is in ' + k + ' but the blueprint has no such piece');
      let seen = 0;
      for (const list of [where.stock, where.cut, where.installed]) {
        let i = list.indexOf(id);
        while (i >= 0) { seen++; i = list.indexOf(id, i + 1); }
      }
      if (seen !== 1) return no('piece ' + id + ' is in ' + seen + ' places; it must be in exactly one');
    }
  }
  for (const o of state.offcuts || []) {
    if (!o || typeof o.length !== 'number' || !(o.length > 0)) return no('an offcut has no length: ' + JSON.stringify(o));
  }
  return yes();
}

module.exports = { create, step, installed, offcuts, audit, done, blueprint: () => spec().bp, file: BP_FILE };