/* THE WORKBENCH FRAME (A0_Workbench_Frame), the pure model. Run node test_frame.js.
   The blueprint owns the steps, pieces, cuts, joints, leg positions and level limits.
   Stock, cut (prepared and waiting), and installed are disjoint lists of piece ids.
   A post and its hardware wait together at camp until they go into a prepared bed. */
'use strict';
const fs = require('fs'), path = require('path');
const BP = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'atlas', 'blueprints', 'A0_Workbench_Frame.json'), 'utf8'));
const no = why => ({ ok: false, why });
const yes = () => ({ ok: true });
const byId = new Map(BP.pieces.map(p => [p.id, p]));
const legs = BP.handoff.existing_anchor_ids;
const first = BP.steps[0].n;
const finished = BP.steps[BP.steps.length - 1].n + 1;

/* ---- cutting rows and ordered moves ---- */
const cutIds = BP.cutting.flatMap(row => (row.ordered_crosscuts || []).map(c => c.piece));
const remnants = BP.cutting.filter(row => row.offcut_LWT).map(row => {
  const [length, width, thickness] = row.offcut_LWT;
  return { stock: row.stock_id, length, width, thickness };
});
const plan = new Map(BP.steps.map(row => {
  const hosts = row.stage_fixings_for || [];
  const screws = BP.joints.filter(j => j.fixing && hosts.includes(j.pieces[0])).map(j => j.fixing);
  const stage = row.stage_cut_stock ? cutIds.concat(screws) : screws;
  return [row.n, { row, stage, install: row.piece_ids || [] }];
}));
const stagedAt = new Map(), installedAt = new Map();
for (const [n, move] of plan) {
  for (const id of move.stage) stagedAt.set(id, n);
  for (const id of move.install) installedAt.set(id, n);
}
const cutStep = BP.steps.find(row => row.stage_cut_stock).n;

/* ---- state and read-only views ---- */
function create() {
  return { name: BP.name, next: first, stock: [...byId.keys()], cut: [], installed: [],
    offcuts: [], head_z_m: {}, frame_ready: false };
}
function installed(s) { return s && Array.isArray(s.installed) ? s.installed.slice() : []; }
function staged(s) { return s && Array.isArray(s.cut) ? s.cut.slice() : []; }
function offcuts(s) { return s && Array.isArray(s.offcuts) ? s.offcuts.map(o => ({ ...o })) : []; }
function done(s) { return !!(s && s.frame_ready === true && s.next === finished); }

/* ---- each piece in exactly one place; each offcut credited once ---- */
function audit(s) {
  if (!s || s.name !== BP.name || !Number.isInteger(s.next) || s.next < first || s.next > finished)
    return no('this is not a frame state; use create()');
  const seen = new Set();
  for (const place of ['stock', 'cut', 'installed']) {
    if (!Array.isArray(s[place])) return no('the ' + place + ' list is missing');
    for (const id of s[place]) {
      if (!byId.has(id)) return no('unknown piece in ' + place + ': ' + id);
      if (seen.has(id)) return no('piece ' + id + ' appears twice');
      seen.add(id);
      const expected = installedAt.get(id) < s.next ? 'installed' : stagedAt.get(id) < s.next ? 'cut' : 'stock';
      if (place !== expected) return no('piece ' + id + ' should be in ' + expected);
    }
  }
  if (seen.size !== byId.size) return no('a frame piece is missing');
  const expected = s.next > cutStep ? remnants : [];
  if (!Array.isArray(s.offcuts) || s.offcuts.length !== expected.length) return no('the offcut count is wrong');
  const seenOffcuts = new Set();
  for (const o of s.offcuts) {
    const row = o && expected.find(r => r.stock === o.stock);
    if (!row || seenOffcuts.has(o.stock) || o.length !== row.length ||
        o.width !== row.width || o.thickness !== row.thickness) return no('an offcut differs from its cutting row');
    seenOffcuts.add(o.stock);
  }
  if (!s.head_z_m || typeof s.head_z_m !== 'object' || Array.isArray(s.head_z_m))
    return no('the head reading record is missing');
  if (s.frame_ready !== (s.next === finished)) return no('the readiness flag disagrees with the build step');
  return done(s) ? checkLevel(s) : yes();
}

function checkLevel(s) {
  const heights = legs.map(id => s.head_z_m[id]);
  if (!heights.every(Number.isFinite)) return no('probe every leg head before releasing the frame');
  const h = BP.handoff, epsilon = Number.EPSILON;
  if (Math.max(...heights) - Math.min(...heights) > h.tolerance_spread_m + epsilon)
    return no('the leg heads are too far apart in height; re-bed and probe again');
  if (heights.some(z => Math.abs(z - h.head_z_m) > h.absolute_tolerance_m + epsilon))
    return no('a leg head is outside the height limit; re-bed and probe again');
  return yes();
}

/* ---- only commit moves after all refusal checks have passed ---- */
function step(s, n) {
  const valid = audit(s);
  if (!valid.ok) return valid;
  const move = plan.get(n);
  if (!move) return no('that is not a step of this frame build');
  if (n !== s.next) return no(n < s.next ? 'that step is already done' : 'step ' + s.next + ' comes first');
  if (move.row.check_leg_heads) {
    const level = checkLevel(s);
    if (!level.ok) return level;
  }

  for (const id of move.stage) {
    s.stock.splice(s.stock.indexOf(id), 1);
    s.cut.push(id);
  }
  if (move.row.stage_cut_stock) s.offcuts = remnants.map(o => ({ ...o }));
  for (const id of move.install) {
    const from = stagedAt.has(id) ? s.cut : s.stock;
    from.splice(from.indexOf(id), 1);
    s.installed.push(id);
    if (legs.includes(id)) {
      // A0 posts stand lengthwise upright. The scene may overwrite this nominal reading after probing.
      const p = byId.get(id);
      s.head_z_m[id] = p.centre_m[2] + p.LWT_m[0] / 2;
    }
  }
  if (move.row.check_leg_heads) s.frame_ready = true;
  s.next++;
  return yes();
}
module.exports = { create, step, installed, staged, offcuts, audit, done };
