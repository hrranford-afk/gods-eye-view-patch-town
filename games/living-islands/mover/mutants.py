#!/usr/bin/env python3
"""Mutant check for mover/mover.js. Copies mover/ to a temp dir, applies one deliberate break at a time,
and demands a plain 'FAIL:' line from the locked test (tests/test_mover.js). Every mutant must be caught.
Run: python3 mover/mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))

# (name, old text (must occur exactly once), new text)
M = [
 ('one_radius_for_all', "r: Math.min(q.across, q.along) * s,", "r: .42,"),
 ('scale_ignored', "s = kinds[name] ? scaleOf(name) : 1;", "s = 1;"),
 ('kind_check_dropped', "if (!q || !fin(q.across) || !fin(q.along) || q.across < 0 || q.along < 0) throw", "if (false) throw"),
 ('sea_no_wall', "if (!(H(x, z) >= floor)) return { code: 'sea', name: seaName };", ""),
 ('sea_rim_not_tested', "if (r > 0) for (let i = 0; i < RIM; i++)", "if (false) for (let i = 0; i < RIM; i++)"),
 ('wade_ignored', "const floor = sea() + dry - wade;", "const floor = sea() + dry;"),
 ('freeboard_dropped', "const floor = sea() + dry - wade;", "const floor = sea() - wade;"),
 ('solid_radius_ignored', "if (hyp(c.x - x, c.z - z) >= c.r + r - SLACK) continue;", "if (hyp(c.x - x, c.z - z) >= c.r - SLACK) continue;"),
 ('solids_no_wall', "return { code: 'solid', name: c.name || c.kind || 'a building' }; }", "}"),
 ('solid_not_named', "return { code: 'solid', name: c.name || c.kind || 'a building' }; }", "return { code: 'solid', name: 'a thing' }; }"),
 ('bay_lane_everywhere', "if (lane) continue; }", "continue; }"),
 ('bay_lane_nowhere', "if (lane) continue; }", "}"),
 ('nan_place_ok', "if (!fin(x) || !fin(z)) return { code: 'solid', name: 'nowhere' }; const q = kind(k);", "const q = kind(k);"),
 ('pose_is_disc_only', "for (let i = 1; i <= n; i++) { const d = span * i / n;", "for (let i = 1; i <= 0; i++) { const d = span * i / n;"),
 ('pose_axis_swapped', "const ax = q.along >= q.across ? Math.sin(yaw) : Math.cos(yaw)", "const ax = q.along < q.across ? Math.sin(yaw) : Math.cos(yaw)"),
 ('step_onto_bad_ground', "if (w && !here) { last = w; continue; }", "if (w && !here) { last = w; }"),
 ('step_deeper_into_sea', "if (w.code === 'sea' && !(H(x, z) > H(body.x, body.z) - 1e-9)) { last = w; continue; }", ""),
 ('step_deeper_into_solid', "if (w.code === 'solid' && !outward(body, x, z, q.r)) { last = w; continue; }", ""),
 ('caught_robot_frozen', "if (w && here) { const q = kind(body.kind);", "if (w && here) { last = w; continue; const q = kind(body.kind);"),
 ('step_through_robot', "last = { code: 'robot', name: t.id !== undefined ? String(t.id) : 'a robot' }; continue; }", "}"),
 ('robots_cannot_part', "if (t && hyp(t.x - x, t.z - z) < hyp(t.x - body.x, t.z - body.z) - 1e-9) {", "if (t) {"),
 ('robot_body_one_only', "const need = rb + kind(b.kind).body, d = hyp(b.x - x, b.z - z);", "const need = rb, d = hyp(b.x - x, b.z - z);"),
 ('step_longer_than_asked', "full = Math.min(d, maxLen);", "full = d;"),
 ('step_bad_number', "if (!body || !fin(body.x) || !fin(body.z) || !fin(tx) || !fin(tz) || !(maxLen >= 0)) return", "if (!body) return"),
 ('spot_not_tested', "const w = dist > 0 ? poseWhy(k, x, z, yaw) : why(k, x, z); if (w) { first = first || w; continue; } seen++;", "const w = null; seen++;"),
 ('spot_disc_only', "const w = dist > 0 ? poseWhy(k, x, z, yaw) : why(k, x, z);", "const w = why(k, x, z);"),
 ('spot_wrong_distance', "x = target.x + Math.sin(a) * dist, z = target.z + Math.cos(a) * dist, yaw", "x = target.x + Math.sin(a) * 1.15, z = target.z + Math.cos(a) * 1.15, yaw"),
 ('spot_turn_ignored', "yaw = Math.atan2(target.x - x, target.z - z) - turn;", "yaw = Math.atan2(target.x - x, target.z - z);"),
 ('spot_hint_ignored', "a0 = hint && hyp(hint.x - target.x, hint.z - target.z) > 1e-6 ? Math.atan2(hint.x - target.x, hint.z - target.z) : 0;", "a0 = 1;"),
 ('spot_caller_test_ignored', "if (opt.ok && !opt.ok(x, z, yaw)) continue;", ""),
 ('spot_refusal_not_named', "'there is no place to stand at it: ' + (first ? first.name : 'the ground') + ' is in the way'", "'no'"),
 ('spot_no_way_not_told', "seen ? 'there is no open way to a place to stand at it' :", ""),
 ('spot_bad_input', "if (!target || !fin(target.x) || !fin(target.z) || !(dist >= 0)) return { refuse: 'there is no such place' };", "if (!target) return { refuse: 'there is no such place' };"),
 ('sea_name_ignored', "typeof o.seaName === 'string' && o.seaName ? o.seaName : 'the sea';", "'the sea';"),
 ('sig_blind_to_tide', "Math.round(sea() * 50) + ':' + solidsOf().length;", "'' + solidsOf().length;"),
 ('sig_blind_to_solids', "Math.round(sea() * 50) + ':' + solidsOf().length;", "'' + Math.round(sea() * 50);"),
 ('power_no_floor', "if (!(charge >= POWER.FLOOR)) return 'stop';", ""),
 ('power_no_low', "if (charge < POWER.LOW) return 'low';", ""),
 ('power_sun_for_ever', "return charge >= POWER.RESUME ? 'work' : 'sun';", "return 'sun';"),
 ('power_sun_leaves_at_once', "return charge >= POWER.RESUME ? 'work' : 'sun';", "return charge >= POWER.LOW ? 'work' : 'sun';"),
 ('power_floor_zero', "FLOOR: .08,", "FLOOR: 0,"),
 ('sun_at_night', "daylight ? POWER.SUN * (fin(panel) ? Math.max(0, panel) : 1) : 0;", "POWER.SUN * (fin(panel) ? Math.max(0, panel) : 1);"),
 ('broken_panel_charges', "(fin(panel) ? Math.max(0, panel) : 1)", "1"),
 ('home_on_empty', "charge - metres / v * drain > POWER.FLOOR + .02;", "charge > 0;"),
]

def run_one(m):
    name, old, new = m
    d = tempfile.mkdtemp(prefix='mvmut_')
    try:
        shutil.copytree(HERE, os.path.join(d, 'mover'), ignore=shutil.ignore_patterns('__pycache__'))
        f = os.path.join(d, 'mover', 'mover.js'); src = open(f).read()
        if src.count(old) != 1: return (name, 'BROKEN', 'the old text occurs %d times' % src.count(old))
        open(f, 'w').write(src.replace(old, new))
        try: p = subprocess.run(['node', os.path.join(d, 'mover', 'tests', 'test_mover.js')], capture_output=True, text=True, timeout=120)
        except subprocess.TimeoutExpired: return (name, 'CAUGHT', 'FAIL: (timeout)')
        fails = [l for l in (p.stdout + p.stderr).splitlines() if l.startswith('FAIL:')]
        if p.returncode != 0 and fails: return (name, 'CAUGHT', fails[0][:110])
        return (name, 'SURVIVED', 'exit %d' % p.returncode)
    finally: shutil.rmtree(d, ignore_errors=True)

def main():
    only = [a for a in sys.argv[1:] if a != '-v']; todo = [m for m in M if not only or m[0] in only]
    base = subprocess.run(['node', os.path.join(HERE, 'tests', 'test_mover.js')], capture_output=True, text=True, timeout=120)
    if base.returncode != 0: print('the unmutated test fails:', base.stdout[-300:], base.stderr[-300:]); sys.exit(2)
    caught = 0
    for m in todo:
        name, res, why = run_one(m)
        if res != 'CAUGHT' or '-v' in sys.argv: print('%-30s %-9s %s' % (name, res, why))
        if res == 'CAUGHT': caught += 1
    print('MUTANTS CAUGHT %d of %d' % (caught, len(todo)))
    sys.exit(0 if caught == len(todo) else 1)

if __name__ == '__main__': main()
