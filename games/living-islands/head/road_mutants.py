#!/usr/bin/env python3
"""Mutant check for head/road_model.js (road work parts, tow hitch, trailer, counted stone). Copies head/ to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the test (tests/test_road.js). Every mutant must be caught, or be named in SURVIVORS below with the reason.
A mutant whose old text is not in the model exactly once is STALE: the run ends with exit 2 (a stale pattern proves nothing).
Run: python3 head/road_mutants.py [-v] [name ...]        python3 head/road_mutants.py --stale-selftest   (must exit 2)"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))

# (name, old text (must occur exactly once), new text)
M = [
 # ---- the tables ----
 ('roller_payload_changed', "roller:  { name: 'roller', mass: 620, carry: 250,", "roller:  { name: 'roller', mass: 620, carry: 350,"),
 ('crab_payload_changed', "crab:    { name: 'crab', mass: 40, carry: 25,", "crab:    { name: 'crab', mass: 40, carry: 35,"),
 ('collector_too_weak', "mass: 180, carry: 230,", "mass: 180, carry: 190,"),
 ('collector_no_chassis_socket', "{ id: 'back', size: 'large', name: 'Chassis socket',", "{ id: 'back', size: 'small', name: 'Chassis socket',"),
 ('wrist_is_large', "seat: [0, .556, -.6] },\n    { id: 'wrist', size: 'small'", "seat: [0, .556, -.6] },\n    { id: 'wrist', size: 'large'"),
 ('collector_never_tips', "carry: 230, tip: 150,", "carry: 230, tip: 1500,"),
 ('collector_loses_alias', "const ALIAS = { collector: 'family',", "const ALIAS = { gatherer: 'family',"),
 ('roller_back_small', "{ id: 'back', size: 'large', name: 'Back deck'", "{ id: 'back', size: 'small', name: 'Back deck'"),
 ('roller_no_tow_point', "    { id: 'tow', size: 'small', name: 'Tow point', at: 'rear', h: .25, seat: [0, .13, -.85] }],", "    ],"),
 ('barge_no_deck', "    { id: 'deck', size: 'large', name: 'Deck between the hulls', at: 'top', h: .45 },\n", ""),
 ('trailer_two_mounts', "    { id: 'bed', size: 'large', name: 'Trailer bed', at: 'top', h: .45, seat: [0, .42, 0] }]", "    { id: 'bed', size: 'large', name: 'Trailer bed', at: 'top', h: .45, seat: [0, .42, 0] }, { id: 'bed2', size: 'large', name: 'Second bed', at: 'top', h: .45 }]"),
 ('trailer_bed_small', "    { id: 'bed', size: 'large', name: 'Trailer bed'", "    { id: 'bed', size: 'small', name: 'Trailer bed'"),
 ('deck_boom_forgotten', "standard: m.id === 'deck' ? 'tool boom' : undefined,", "standard: undefined,"),
 ('own_mount_table', "if (MD) for (const m of MD.mountsOf(kind)) out.push({ id: m.id, size: m.size, name: m.name, at: 'top', h: hs[m.id] || .5, source: m.source,", "if (MD) for (const m of MD.mountsOf(kind)) out.push({ id: m.id, size: m.size, name: m.name, at: 'top', h: hs[m.id] || .5, source: Object.assign({}, m.source),"),
 ('hopper_small', "hopper: { id: 'hopper', name: 'Hopper', size: 'large',", "hopper: { id: 'hopper', name: 'Hopper', size: 'small',"),
 ('hitch_large', "name: 'Tow hitch', size: 'small',", "name: 'Tow hitch', size: 'large',"),
 ('hopper_capacity', "const HOPPER_KG = 120, RATE = 10;", "const HOPPER_KG = 150, RATE = 10;"),
 ('spreader_rate', "const HOPPER_KG = 120, RATE = 10;", "const HOPPER_KG = 120, RATE = 12;"),
 ('hopper_price', "towable: true, price: 140,", "towable: true, price: 14,"),
 ('catalogue_text_long', "text: 'An open bin for counted stone. Feeds the spreader.'", "text: 'An open bin for counted stone. It feeds the spreader on the tail below.'"),
 ('blade_tilt_wider', "tilt: [-.26, .26, .4, 0] }", "tilt: [-.26, .46, .4, 0] }"),
 ('rake_no_joint', "joints: { lift: [0, 1.1, .8, .9] } },", "joints: {} },"),
 ('rake_front_only', "where: ['front', 'rear'], mass: 9,", "where: ['front'], mass: 9,"),
 ('hopper_not_towable', "capacity: HOPPER_KG, towable: true,", "capacity: HOPPER_KG, towable: false,"),
 ('hopper_counted_empty', "const fullOf = p => p.mass + (p.capacity || 0);", "const fullOf = p => p.mass;"),
 ('trailer_not_listed', ".concat([{ id: 'trailer', name: 'Small trailer',", ".concat([{ id: 'cart', name: 'Small trailer',"),
 ('spreader_prefers_nothing', "joints: {}, prefer: ['tail'] },", "joints: {}, prefer: ['tow'] },"),
 # ---- the fit rule ----
 ('fit_ignores_payload', "  if (loadOf(u) + fullOf(p) > F.carry) return no('too_heavy', 'too heavy for the ' + F.name + trail);\n", ""),
 ('payload_ignores_fitted', "  if (loadOf(u) + fullOf(p) > F.carry) return no('too_heavy',", "  if (fullOf(p) > F.carry) return no('too_heavy',"),
 ('payload_off_by_one', "  if (loadOf(u) + fullOf(p) > F.carry) return no('too_heavy',", "  if (loadOf(u) + fullOf(p) >= F.carry - 3) return no('too_heavy',"),
 ('heavy_reason_no_trailer', "const lower = p.name.toLowerCase(), trail = p.towable && !F.towed ? ': tow it on a trailer' : '';", "const lower = p.name.toLowerCase(), trail = '';"),
 ('heavy_reason_always_trailer', "const lower = p.name.toLowerCase(), trail = p.towable && !F.towed ? ': tow it on a trailer' : '';", "const lower = p.name.toLowerCase(), trail = ': tow it on a trailer';"),
 ('fit_ignores_size', "  if (SIZES.indexOf(m.size) < 0 || p.size !== m.size) return no('wrong_size',", "  if (false) return no('wrong_size',"),
 ('fit_ignores_place', "  if (m.head || p.where.indexOf(m.at) < 0) return no('wrong_place',", "  if (m.head) return no('wrong_place',"),
 ('road_part_on_head_socket', "  if (m.head || p.where.indexOf(m.at) < 0) return no('wrong_place',", "  if (p.where.indexOf(m.at) < 0 && !m.head) return no('wrong_place',"),
 ('fit_ignores_standard', "  if (m.standard) return no('mount_taken', m.name + ' is taken by the ' + m.standard);\n", ""),
 ('fit_ignores_taken', "  if (u.fitted[mountId]) return no('mount_taken',", "  if (false) return no('mount_taken',"),
 ('fit_ignores_tip', "  if (tipOf(u) + fullOf(p) * m.h > F.tip) return no('would_tip',", "  if (false) return no('would_tip',"),
 ('tip_ignores_fitted', "  if (tipOf(u) + fullOf(p) * m.h > F.tip) return no('would_tip',", "  if (fullOf(p) * m.h > F.tip) return no('would_tip',"),
 ('tip_ignores_height', "  if (tipOf(u) + fullOf(p) * m.h > F.tip) return no('would_tip',", "  if (tipOf(u) + fullOf(p) * .1 > F.tip) return no('would_tip',"),
 ('trailer_load_not_towed_weight', "if (R && F.mass + loadOf(u) + fullOf(p) > FRAMES[R.kind].tow) return no('too_heavy_to_tow',", "if (false) return no('too_heavy_to_tow',"),
 ('unknown_robot_ok', "  const u = W.units[id]; if (!u) return no('unknown_robot', 'there is no robot called ' + id);\n  const F = FRAMES[u.kind], p = PARTS[partId]; if (!p)", "  const u = W.units[id]; if (!u) return { ok: true };\n  const F = FRAMES[u.kind], p = PARTS[partId]; if (!p)"),
 ('refused_fit_still_fits', "const c = canFit(W, id, mountId, partId); if (c.ok) W.units[id].fitted[mountId] = newInst(PARTS[partId]); return c; }", "const c = canFit(W, id, mountId, partId); if (W.units[id] && PARTS[partId] && mountOf(W.units[id].kind, mountId) && !W.units[id].fitted[mountId]) W.units[id].fitted[mountId] = newInst(PARTS[partId]); return c; }"),
 ('unfit_keeps_part', "  delete u.fitted[mountId]; return { ok: true, part: inst.part };", "  return { ok: true, part: inst.part };"),
 ('unfit_full_hopper', "if (inst.kg > 0) return inst.part === 'scoop' ?", "if (inst.kg > 1e9) return inst.part === 'scoop' ?"),
 ('scoop_holds_more', "const SCOOP_KG = 10;", "const SCOOP_KG = 12;"),
 ('dig_ignores_room', "const kg = Math.min(room, W.piles[pileId]); W.piles[pileId] -= kg; sc.kg += kg;", "const kg = W.piles[pileId]; W.piles[pileId] -= kg; sc.kg += kg;"),
 ('dig_makes_stone', "const kg = Math.min(room, W.piles[pileId]); W.piles[pileId] -= kg; sc.kg += kg;", "const kg = Math.min(room, W.piles[pileId]); sc.kg += kg;"),
 ('dig_from_empty_pile', "if (W.piles[pileId] <= 0) return no('pile_empty', 'the pile is empty');", "void 0;"),
 ('dig_into_full_scoop', "if (room <= 0) return no('scoop_full', 'the scoop is full');", "void 0;"),
 ('tip_loses_stone', "const kg = sc.kg; sc.kg = 0; h.kg += kg; return { ok: true, kg, hopper: h.kg };", "const kg = sc.kg; sc.kg = 0; return { ok: true, kg, hopper: h.kg };"),
 ('tip_keeps_stone', "const kg = sc.kg; sc.kg = 0; h.kg += kg; return { ok: true, kg, hopper: h.kg };", "const kg = sc.kg; h.kg += kg; return { ok: true, kg, hopper: h.kg };"),
 ('tip_overfills_hopper', "if (h.kg + sc.kg > PARTS.hopper.capacity) return no('hopper_full', 'the hopper has room for only ' + (PARTS.hopper.capacity - h.kg) + ' kg');\n  const kg = sc.kg;", "const kg = sc.kg;"),
 ('spill_loses_stone', "const kg = sc.kg; sc.kg = 0; W.ground.push({ kg, packed: false, by: id, spilt: true });", "const kg = sc.kg; sc.kg = 0;"),
 ('scoop_not_counted', "all: piles + hoppers + scoops + ground,", "all: piles + hoppers + ground,"),
 ('scoop_counted_as_hopper', "if (q.part === 'scoop') scoops += q.kg || 0; else hoppers += q.kg || 0;", "hoppers += q.kg || 0;"),
 ('scoop_on_any_small_mount', "scoop: { id: 'scoop', name: 'Scoop', size: 'small', where: ['top'],", "scoop: { id: 'scoop', name: 'Scoop', size: 'small', where: ['top', 'rear'],"),
 ('unfit_hitch_while_towing', "  if (inst.part === 'tow_hitch' && u.tows) return no('still_towing', 'unhitch the trailer first');\n", ""),
 ('place_ignores_prefer', "pre = (p && p.prefer || []).filter(m => all.indexOf(m) >= 0);", "pre = [];"),
 ('place_reason_last_not_best', "if (!best || (RANK[c.why] || 0) > (RANK[best.why] || 0)) best = c; }", "best = c; }"),
 # ---- towing ----
 ('hitch_not_needed', "if (!instOf(W, robotId, 'tow_hitch')) return no('no_hitch',", "if (false) return no('no_hitch',"),
 ('two_trailers', "  if (R.tows) return no('already_towing', 'the ' + F.name + ' already tows a trailer'); if (Tr.towedBy)", "  if (Tr.towedBy)"),
 ('trailer_shared', "if (Tr.towedBy) return no('trailer_taken', 'that trailer is already hitched');", ""),
 ('robot_as_trailer', "if (!Tr || Tr.kind !== 'trailer') return no('unknown_trailer',", "if (!Tr) return no('unknown_trailer',"),
 ('hitch_ignores_weight', "if (kg > Math.min(F.tow, PARTS.tow_hitch.rated)) return no('too_heavy_to_tow',", "if (false) return no('too_heavy_to_tow',"),
 ('hitch_one_sided', "if (c.ok) { W.units[robotId].tows = trailerId; W.units[trailerId].towedBy = robotId; } return c; }", "if (c.ok) { W.units[robotId].tows = trailerId; } return c; }"),
 ('unhitch_keeps_trailer', "const t = R.tows; W.units[t].towedBy = null; R.tows = null; return { ok: true, trailer: t }; }", "const t = R.tows; R.tows = null; return { ok: true, trailer: t }; }"),
 # ---- the stone ----
 ('pile_twice', "if (!isInt(kg) || kg < 0 || W.piles[id] !== undefined) return no('bad_pile',", "if (!isInt(kg) || kg < 0) return no('bad_pile',"),
 ('pile_fraction', "if (!isInt(kg) || kg < 0 || W.piles[id] !== undefined) return no('bad_pile',", "if (kg < 0 || W.piles[id] !== undefined) return no('bad_pile',"),
 ('pile_not_counted', "W.piles[id] = kg; W.origin += kg; return { ok: true }; }", "W.piles[id] = kg; return { ok: true }; }"),
 ('load_fraction', "const badKg = kg => !isInt(kg) || kg <= 0;", "const badKg = kg => !(kg > 0);"),
 ('load_negative', "const badKg = kg => !isInt(kg) || kg <= 0;", "const badKg = kg => !isInt(kg);"),
 ('load_makes_stone', "  W.piles[pileId] -= kg; h.kg += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };", "  h.kg += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };"),
 ('load_loses_stone', "  W.piles[pileId] -= kg; h.kg += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };", "  W.piles[pileId] -= kg; h.kg += kg - (kg > 30 ? 1 : 0); return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };"),
 ('load_past_pile', "if (W.piles[pileId] < kg) return no('pile_short',", "if (false) return no('pile_short',"),
 ('load_past_capacity', "if (h.kg + kg > PARTS.hopper.capacity) return no('hopper_full',", "if (false) return no('hopper_full',"),
 ('load_capacity_off_by_one', "if (h.kg + kg > PARTS.hopper.capacity) return no('hopper_full',", "if (h.kg + kg >= PARTS.hopper.capacity) return no('hopper_full',"),
 ('unload_past_hopper', "  if (h.kg < kg) return no('hopper_short', 'the hopper has only ' + h.kg + ' kg');\n", ""),
 ('unload_loses_stone', "  h.kg -= kg; W.piles[pileId] += kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };", "  h.kg -= kg; return { ok: true, kg, hopper: h.kg, pile: W.piles[pileId] };"),
 ('spreader_not_needed', "if (!sp) return no('no_spreader',", "if (false) return no('no_spreader',"),
 ('spread_without_hopper', "const hp = hopperFor(W, id); if (!hp) return no('no_hopper', 'no hopper on the '", "const hp = hopperFor(W, id) || { on: id, inst: { kg: 5 } }; if (!hp) return no('no_hopper', 'no hopper on the '"),
 ('spread_from_empty', "  if (hp.inst.kg <= 0) return no('hopper_empty', 'the hopper is empty');\n", ""),
 ('spread_from_unhitched_trailer', "if (u.tows) { const t = instOf(W, u.tows, 'hopper'); if (t) return { on: u.tows, inst: t }; } return null; }", "for (const k in W.units) if (W.units[k].kind === 'trailer') { const t = instOf(W, k, 'hopper'); if (t) return { on: k, inst: t }; } return null; }"),
 ('spread_never_from_trailer', "if (u.tows) { const t = instOf(W, u.tows, 'hopper'); if (t) return { on: u.tows, inst: t }; } return null; }", "return null; }"),
 ('spread_trailer_before_own', "const own = instOf(W, id, 'hopper'); if (own) return { on: id, inst: own }; if (u.tows)", "const own = u.tows ? null : instOf(W, id, 'hopper'); if (own) return { on: id, inst: own }; if (u.tows)"),
 ('spread_bad_distance', "  if (!(metres >= 0) || !Number.isFinite(metres)) return no('bad_distance',", "  if (false) return no('bad_distance',"),
 ('spread_backwards', "  if (!(metres >= 0) || !Number.isFinite(metres)) return no('bad_distance',", "  if (!Number.isFinite(metres)) return no('bad_distance',"),
 ('spread_more_than_hopper', "kg = Math.min(due, hp.inst.kg);", "kg = due;"),
 ('spread_makes_stone', "  hp.inst.kg -= kg; sp.out += kg; if (kg < due)", "  sp.out += kg; if (kg < due)"),
 ('spread_loses_stone', "  W.ground.push({ kg, packed: false, by: id }); return { ok: true, kg, hopper: hp.inst.kg, drop: W.ground.length - 1 };", "  W.ground.push({ kg: Math.max(1, kg - 1), packed: false, by: id }); return { ok: true, kg, hopper: hp.inst.kg, drop: W.ground.length - 1 };"),
 ('spread_meter_forgets', "  hp.inst.kg -= kg; sp.out += kg; if (kg < due)", "  hp.inst.kg -= kg; if (kg < due)"),
 ('spread_meter_runs_empty', "if (kg < due) sp.odo = sp.out / PARTS.spreader.rate;", ""),
 ('spread_rounds_up', "due = Math.floor(odo * PARTS.spreader.rate + 1e-9) - sp.out,", "due = Math.ceil(odo * PARTS.spreader.rate) - sp.out,"),
 ('spread_drop_born_packed', "W.ground.push({ kg, packed: false, by: id });", "W.ground.push({ kg, packed: true, by: id });"),
 ('compact_changes_count', "g.packed = true; return { ok: true, kg: g.kg }; }", "g.packed = true; g.kg -= 1; return { ok: true, kg: g.kg + 1 }; }"),
 ('compact_twice', "if (g.packed) return no('already_packed', 'that length is already packed'); ", ""),
 ('compact_does_nothing', "g.packed = true; return { ok: true, kg: g.kg }; }", "return { ok: true, kg: g.kg }; }"),
 ('totals_forget_ground', "all: piles + hoppers + scoops + ground,", "all: piles + hoppers + scoops,"),
 ('audit_blind_to_stone', "if (t.all !== t.origin) bad.push('stone is not conserved:", "if (false) bad.push('stone is not conserved:"),
 ('audit_blind_to_stops', "bad.push(id + ' ' + q.part + ' joint ' + j + ' is past its stop');", "void 0;"),
 # ---- joints ----
 ('joint_goal_not_clamped', "q.j[joint].g = clamp(goal, d[0], d[1]); return { ok: true, goal: q.j[joint].g }; }", "q.j[joint].g = goal; return { ok: true, goal: q.j[joint].g }; }"),
 ('joint_jumps', "mv = d[2] * dt; s.x = clamp(", "mv = 1e9; s.x = clamp("),
 ('joint_nan_goal', "|| !Number.isFinite(goal)) return no('no_joint',", ") return no('no_joint',"),
 ('blade_fitted_lowered', "joints: { lift: [0, .6, .5, .35],", "joints: { lift: [0, .6, .5, 0],"),
 # ---- the table and the flag ----
 ('compat_no_trailer_column', "cell.trailer = place(W2, 'r', 'tow_hitch').ok && hitchTrailer(W2, 'r', 't').ok && place(W2, 't', pid).ok;", "cell.trailer = false;"),
 ('compat_dirty_robot', "for (const k of ROBOT_KINDS) { const W = create(); addRobot(W, 'r', k); const r = place(W, 'r', pid); let cell", "const W = create(); for (const k of ROBOT_KINDS) { addRobot(W, 'r', k); const r = place(W, 'r', pid); let cell"),
 ('compat_no_trailer_row', "row.cells[k] = b.ok ? { ok: true, mount: 'towed' } : { ok: false, why: b.why, text: b.text, trailer: false }; } rows.push(row); }", "row.cells[k] = b.ok ? { ok: true, mount: 'towed' } : { ok: false, why: b.why, text: b.text, trailer: false }; } }"),
 ('flag_default_fits', "const out = []; for (const w0 of String(s || '').split(',')) {", "const out = []; for (const w0 of String(s || 'hopper').split(',')) {"),
 ('flag_default_robot', "kind = i < 0 ? 'roller' : kindOf(w.slice(0, i)),", "kind = i < 0 ? 'family' : kindOf(w.slice(0, i)),"),
 ('flag_unknown_robot_is_roller', "kind = i < 0 ? 'roller' : kindOf(w.slice(0, i)),", "kind = i < 0 ? 'roller' : kindOf(w.slice(0, i)) || 'roller',"),
 ('flag_trailer_as_robot', "if (!kind || FRAMES[kind].towed || !part) continue;", "if (!kind || !part) continue;"),
 ('flag_repeats', "if (!out.some(o => o.kind === kind && o.part === part)) out.push({ kind, part }); }", "out.push({ kind, part }); }"),
 ('flag_order_as_given', "const order = list.filter(f => f.part === 'tow_hitch').concat(list.filter(f => f.part === 'trailer'), list.filter(f => f.part !== 'tow_hitch' && f.part !== 'trailer')), res = [];", "const order = list, res = [];"),
 ('flag_hopper_not_onto_trailer', "if (!r.ok && PARTS[f.part].towable && u.tows) {", "if (false) {"),
 ('flag_refused_trailer_left', "else if (!W.units[tid].towedBy) delete W.units[tid]; }", "}"),
]
# Mutants the test is known not to catch, each with the reason. A survivor not named here fails the run.
SURVIVORS = {
}

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='roadmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'head'), ignore=shutil.ignore_patterns('__pycache__'))
        f = os.path.join(d, 'head', 'road_model.js'); s = open(f).read()
        if s.count(old) != 1:
            return (name, 'STALE', 'old text occurs %d times' % s.count(old))
        open(f, 'w').write(s.replace(old, new))
        try:
            p = subprocess.run(['node', os.path.join('tests', 'test_road.js')], cwd=os.path.join(d, 'head'), capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired:
            return (name, 'CAUGHT', 'FAIL: (timeout: the run never finished)')
        fails = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails:
            return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally:
        shutil.rmtree(d, ignore_errors=True)

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    todo = [m for m in M if not args or m[0] in args]
    if '--stale-selftest' in sys.argv:   # proves the runner refuses a pattern that is not in the model
        todo = [('selftest_stale', 'this text is not in the model', '')]
    names = [m[0] for m in M]
    if len(set(names)) != len(names):
        print('duplicate mutant names'); sys.exit(2)
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_road.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0:
        print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = stale = known = 0; bad = []
    with ThreadPoolExecutor(max_workers=3) as ex:
        for name, res, why in ex.map(run_one, todo):
            if res == 'SURVIVED' and name in SURVIVORS: res = 'KNOWN'; why = SURVIVORS[name]; known += 1
            if res != 'CAUGHT' or '-v' in sys.argv: print('%-34s %-9s %s' % (name, res, why))
            if res == 'CAUGHT': caught += 1
            if res == 'STALE': stale += 1
            if res == 'SURVIVED': bad.append(name)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)) + (', %d KNOWN SURVIVORS' % known if known else '') + (', %d STALE' % stale if stale else '') + (', UNEXPLAINED SURVIVORS: ' + ' '.join(bad) if bad else ''))
    sys.exit(2 if stale else 1 if bad else 0)

if __name__ == '__main__':
    main()
