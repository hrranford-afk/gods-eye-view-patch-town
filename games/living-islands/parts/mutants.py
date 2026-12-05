#!/usr/bin/env python3
"""Mutant check for parts_model.js. Copies parts/ to a temp dir, applies one deliberate break at a time to parts_model.js,
and demands a plain 'FAIL:' line from the locked test (tests/test_parts.js). Every mutant must be caught (or named as a survivor below).
Run: python3 mutants.py"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))

# (name, old text (must occur exactly once), new text)
M = [
 # ---- every ledger piece once, nothing else ----
 ('piece_dropped', "const ps = ((crew && crew.pieces) || []).filter(p => p.kind === k); if (!ps.length) continue;", "const ps = ((crew && crew.pieces) || []).filter(p => p.kind === k).slice(0, 5); if (!ps.length) continue;"),
 ('piece_duplicated', "const rows = ps.map(p => {", "const rows = ps.concat(ps.slice(0, 1)).map(p => {"),
 ('ghost_piece_invented', "const kinds = KINDS.slice();", "const kinds = KINDS.slice(); if (crew && crew.pieces.length) crew.pieces = crew.pieces.concat([{ id: 'ghost', kind: 'planks', x: 0, z: 0, place: 'shore' }]);"),
 ('unknown_kind_hidden', "for (const p of (crew && crew.pieces) || []) if (kinds.indexOf(p.kind) < 0) kinds.push(p.kind);", ""),
 ('total_not_summed', "total += rows.length; found += n;", "found += n;"),
 ('found_total_wrong', "total += rows.length; found += n;", "total += rows.length; found += rows.length;"),
 ('group_text_wrong_count', "text: kindName(snap, k) + ' ' + n + ' of ' + rows.length + ' found'", "text: kindName(snap, k) + ' ' + rows.length + ' of ' + rows.length + ' found'"),
 ('check_blind_to_duplicates', "if (seen[id] !== 1) bad.push(id + ' appears ' + (seen[id] || 0) + ' times');", ""),
 ('check_blind_to_ghosts', "if (ids.indexOf(r.id) < 0) bad.push(r.id + ' is not in the ledger');", ""),
 ('check_blind_to_total', "if (o.washed.total !== ids.length) bad.push('total ' + o.washed.total + ' is not ' + ids.length);", ""),
 # ---- found ----
 ('robot_touch_not_found', "function reachedByRobot(p) { return p.place !== 'shore'; }", "function reachedByRobot(p) { return false; }"),
 ('heap_not_found', "function reachedByRobot(p) { return p.place !== 'shore'; }", "function reachedByRobot(p) { return p.place !== 'shore' && p.place.indexOf('heap:') !== 0; }"),
 ('saved_found_ignored', "const s = new Set(snap.found || []);", "const s = new Set();"),
 ('auto_found_repeats', "return ((snap.crew && snap.crew.pieces) || []).filter(p => reachedByRobot(p) && !have.has(p.id)).map(p => p.id); }", "return ((snap.crew && snap.crew.pieces) || []).filter(p => reachedByRobot(p)).map(p => p.id); }"),
 ('see_needs_no_time', "found: now - t0 >= (needS === undefined ? SEE_S : needS) }", "found: true }"),
 ('see_needs_two_seconds', "const SEE_S = 1.0;", "const SEE_S = 2.5;"),
 ('see_clock_not_reset', "if (!visible) return { rec: { t0: null }, found: false };", "if (!visible) return { rec: rec || { t0: null }, found: false };"),
 ('see_clock_restarts_every_look', "const t0 = rec && num(rec.t0) ? rec.t0 : now;", "const t0 = now;"),
 ('batch_stuck', "out.push(unfoundIds[c]); c = (c + 1) % L; } return { ids: out, cursor: c };", "out.push(unfoundIds[c]); } return { ids: out, cursor: c };"),
 ('batch_all_at_once', "for (let i = 0; i < Math.min(n, L); i++) {", "for (let i = 0; i < L; i++) {"),
 # ---- piece words ----
 ('carried_without_robot', "return { word: 'carried', detail: 'by ' + (names[pl.slice(5)] || 'a robot') };", "return { word: 'carried', detail: '' };"),
 ('team_carried_one_name', "const w = T ? [T.front, T.rear].filter(Boolean).map(id => names[id] || 'a robot') : [];", "const w = T ? [T.front].filter(Boolean).map(id => names[id] || 'a robot') : [];"),
 ('heap_called_found', "if (pl.indexOf('heap:') === 0) return { word: 'on a heap', detail: '' };", "if (pl.indexOf('heap:') === 0) return { word: 'found', detail: '' };"),
 ('used_called_heap', "if (pl === 'used') return { word: 'in a build', detail: '' };", "if (pl === 'used') return { word: 'on a heap', detail: '' };"),
 ('out_of_reach_no_reason', "return { word: 'out of reach', detail: p.unreach ? String(p.unreach) : 'the crew gave up on it for now' };", "return { word: 'out of reach', detail: '' };"),
 ('out_of_reach_ignored', "if (p.out || p.unreach) return", "if (false) return"),
 ('unfound_shows_reason', "if (!found) return { word: 'not found', detail: '' };", "if (!found && !p.unreach) return { word: 'not found', detail: '' };"),
 ('robot_numbers_missing', "(by[role].length > 1 ? ' ' + (i + 1) : '')", "''"),
 ('pad_called_carried', "return { word: 'on the pad', detail: 'waiting to be sorted' };", "return { word: 'carried', detail: 'waiting to be sorted' };"),
 # ---- key parts ----
 ('crate_row_when_open', "if (g.easy && !(g.spares && g.spares.open)) rows.push", "if (g.easy) rows.push"),
 ('crate_row_missing', "if (g.easy && !(g.spares && g.spares.open)) rows.push", "if (false) rows.push"),
 ('battery_row_when_fitted', "if (!f || (g.robots || [])[i]) return;", "if (!f) return;"),
 ('battery_row_missing', "if (!f || (g.robots || [])[i]) return;", "return;"),
 ('battery_detail_ignores_pockets', "have > 0 ? 'You have one. Fit it.'", "false ? 'You have one. Fit it.'"),
 ('kit_row_missing', "if (n > 0) rows.push({ id: 'kit_' + k,", "if (n > 99) rows.push({ id: 'kit_' + k,"),
 ('kit_row_when_none', "if (n > 0) rows.push({ id: 'kit_' + k,", "if (n >= 0) rows.push({ id: 'kit_' + k,"),
 ('order_never_on_boat', "return (snap.boatIn || o.delays > 0 || (num(o.due) && num(g.gh) && o.due - g.gh <= HEAD_START)) ? 'on the boat' : 'ordered';", "return 'ordered';"),
 ('order_boat_ignores_flag', "return (snap.boatIn || o.delays > 0 ||", "return (o.delays > 0 ||"),
 ('order_boat_ignores_delay', "return (snap.boatIn || o.delays > 0 ||", "return (snap.boatIn ||"),
 ('order_boat_ignores_clock', "|| (num(o.due) && num(g.gh) && o.due - g.gh <= HEAD_START)) ? 'on the boat'", ") ? 'on the boat'"),
 ('order_always_boat', "? 'on the boat' : 'ordered';", "? 'on the boat' : 'on the boat';"),
 ('landed_is_opened', "return opened ? 'opened' : 'landed'; }", "return 'opened'; }"),
 ('opened_is_landed', "return opened ? 'opened' : 'landed'; }", "return 'landed'; }"),
 ('taken_kit_not_opened', "const opened = !!o.taken || !!(crateOf && crateOf.opened);", "const opened = !!(crateOf && crateOf.opened);"),
 ('crate_open_ignored', "const opened = !!o.taken || !!(crateOf && crateOf.opened);", "const opened = !!o.taken;"),
 ('opened_never_trimmed', "if (e.state === 'opened' && ++opened > OPENED_SHOWN) continue;", ""),
 ('landed_not_waiting', "need: e.state === 'landed',", "need: false,"),
 ('landed_row_points_at_landing', "at: ca || at('landing') });", "at: at('landing') });"),
 ('crate_matched_to_wrong_order', "const crate = o.delivered ? c[j - 1] : null;", "const crate = o.delivered ? c[0] : null;"),
 ('build_shortage_wrong_amount', "(nd[k] - (st[k] || 0)) + ' more '", "nd[k] + ' more '"),
 ('build_shortage_all_kinds', "const short = Object.keys(nd).filter(k => (st[k] || 0) < nd[k])", "const short = Object.keys(nd)"),
 ('build_row_after_build_chosen', "if (!g.build && snap.nextBuild && snap.needs && snap.needs[snap.nextBuild]) {", "if (snap.nextBuild && snap.needs && snap.needs[snap.nextBuild]) {"),
 ('build_ready_called_short', "state: 'ready', detail: 'Open the build menu.'", "state: 'short', detail: 'Open the build menu.'"),
 ('handle_count_all_rows', "keyWaiting: key.filter(r => r.need).length", "keyWaiting: key.length"),
 # ---- clues ----
 ('clue_has_coordinates', "return (side === 'middle' ? 'In the middle of the island' : 'On the ' + side + ' side of the island') + (pl ? ', near ' + pl.name : '') + '.';", "return (side === 'middle' ? 'In the middle of the island' : 'On the ' + side + ' side of the island') + (pl ? ', near ' + pl.name : '') + ' (' + Math.round(piece.x) + ', ' + Math.round(piece.z) + ').';"),
 ('clue_no_place', "(pl ? ', near ' + pl.name : '')", "''"),
 ('clue_place_any_distance', "return best && bd <= (range || 45) ? best : null;", "return best;"),
 ('clue_north_is_plus_z', "const dx = x - centre.x, north = -(z - centre.z);", "const dx = x - centre.x, north = (z - centre.z);"),
 ('clue_east_west_swapped', "const ang = (Math.atan2(dx, north) * 180 / Math.PI + 360) % 360;", "const ang = (Math.atan2(-dx, north) * 180 / Math.PI + 360) % 360;"),
 ('clue_nearest_is_farthest', "if (d < bd) { bd = d; best = p; } }", "if (d > bd || !best) { bd = d; best = p; } }"),
 ('aim_on_the_piece', "return { x: piece.x - ux * o, z: piece.z - uz * o, theta: Math.atan2(-ux, -uz) };", "return { x: piece.x, z: piece.z, theta: Math.atan2(-ux, -uz) };"),
 ('aim_beyond_the_piece', "return { x: piece.x - ux * o, z: piece.z - uz * o, theta: Math.atan2(-ux, -uz) };", "return { x: piece.x + ux * o, z: piece.z + uz * o, theta: Math.atan2(-ux, -uz) };"),
 ('aim_heading_away', "return { x: piece.x - ux * o, z: piece.z - uz * o, theta: Math.atan2(-ux, -uz) };", "return { x: piece.x - ux * o, z: piece.z - uz * o, theta: Math.atan2(ux, uz) };"),
 ('aim_close_camera_on_piece', "if (d < o + 4) {", "if (false) {"),
]

def run_one(args):
    name, old, new = args
    src = open(os.path.join(HERE, 'parts_model.js')).read()
    if src.count(old) != 1:
        return name, 'BAD-MUTANT (old text occurs %d times)' % src.count(old)
    d = tempfile.mkdtemp(prefix='mut_parts_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'parts'), ignore=shutil.ignore_patterns('mutants.py'))
        open(os.path.join(d, 'parts', 'parts_model.js'), 'w').write(src.replace(old, new))
        r = subprocess.run(['node', os.path.join(d, 'parts', 'tests', 'test_parts.js')], capture_output=True, text=True, timeout=120)
        out = r.stdout + r.stderr
        return name, 'caught' if ('FAIL:' in out or 'Error' in out or r.returncode != 0) else 'SURVIVED'
    except subprocess.TimeoutExpired:
        return name, 'caught (timeout)'
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as ex:
        res = list(ex.map(run_one, M))
    bad = [r for r in res if not r[1].startswith('caught')]
    for n, s in res: print('%-34s %s' % (n, s))
    print('%d mutants, %d caught, %d not caught' % (len(res), len(res) - len(bad), len(bad)))
    sys.exit(1 if bad else 0)
