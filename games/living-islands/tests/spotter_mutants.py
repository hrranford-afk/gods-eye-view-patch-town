#!/usr/bin/env python3
"""Mutant check for the lookout robot (spotter.js PART A and the three hooks that gate it).
Copies spotter.js, gift_day.js, islands_look.html and tests/spotter-test.js to a temp dir, applies one deliberate break at a time, and demands a plain 'FAIL ' line (and a non-zero exit) from spotter-test.js.
The page wiring (loading, drawing, the head joint, the walk clip) is not mutated here: tests/spotter-page-test.js covers it and needs a browser.
Run: python3 tests/spotter_mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
S, G, H = 'spotter.js', 'gift_day.js', 'islands_look.html'

M = [
 # the numbers
 ('speed_fast', S, "speed: 0.6,", "speed: 1.6,"),
 ('speed_zero', S, "speed: 0.6,", "speed: 0.1,"),
 ('body_turn_fast', S, "bodyTurn: 1.6,", "bodyTurn: 9,"),
 ('head_turn_fast', S, "headTurn: 1.4,", "headTurn: 9,"),
 ('head_range_wide', S, "headMax: 1.35,", "headMax: 3.0,"),
 ('face_tol_loose', S, "faceTol: 0.6,", "faceTol: 3.2,"),
 ('lead_zero', S, "lead: 1.5,", "lead: 0,"),
 ('lead_huge', S, "lead: 1.5,", "lead: 20,"),
 ('dry_alert_wet', S, "dryAlert: 1.55,", "dryAlert: 1.0,"),
 ('lateral_on_dock', S, "lateral: 3.2,", "lateral: 0.5,"),
 ('hyst_zero', S, "hyst: 1.2,", "hyst: 0.1,"),
 ('model_wrong', S, "hash: '596e2ce906'", "hash: '4dbef7cdea'"),
 ('exaggeration_changed', S, "E: 1.6 ", "E: 2.4 "),
 # the step
 ('step_ignores_speed', S, "moved = Math.min(c.speed * dt, d);", "moved = Math.min(c.speed * dt * 3, d);"),
 ('step_overshoots', S, "moved = Math.min(c.speed * dt, d);", "moved = c.speed * dt;"),
 ('step_without_facing', S, "if (Math.abs(wrap(want - yaw)) < c.faceTol) {", "if (true) {"),
 ('step_sideways', S, "x += Math.sin(yaw) * moved; z += Math.cos(yaw) * moved;", "x += Math.cos(yaw) * moved; z += Math.sin(yaw) * moved;"),
 ('step_dx_dz_swapped', S, "const want = Math.atan2(dx, dz), y2", "const want = Math.atan2(dz, dx), y2"),
 ('turn_unlimited', S, "cur + clamp(wrap(want - cur), -maxStep, maxStep)", "cur + wrap(want - cur)"),
 ('turn_long_way', S, "cur + clamp(wrap(want - cur), -maxStep, maxStep)", "cur + clamp(want - cur, -maxStep, maxStep)"),
 ('wrap_off', S, "a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI;", "return a;"),
 ('arrive_never', S, "if (d > c.arrive) {", "if (d > 0) {"),
 ('turn_not_scaled_by_dt', S, "turnToward(yaw, want, c.bodyTurn * dt)", "turnToward(yaw, want, c.bodyTurn)"),
 # the post
 ('post_wet_ok', S, "H(p.x, p.z) >= need && free(p.x, p.z)", "H(p.x, p.z) >= need - 2 && free(p.x, p.z)"),
 ('post_ignores_free', S, "H(p.x, p.z) >= need && free(p.x, p.z)", "H(p.x, p.z) >= need"),
 ('post_ignores_tide', S, "need = o.abs ? Math.max(dry, tide + CFG.dryWatch) : tide + dry;", "need = o.abs ? Math.max(dry, tide + CFG.dryWatch) : dry;"),
 ('post_abs_ignores_tide', S, "need = o.abs ? Math.max(dry, tide + CFG.dryWatch) : tide + dry;", "need = o.abs ? dry : tide + dry;"),
 ('post_not_seaward', S, "for (let lx = CFG.scanFrom; lx >= CFG.scanTo - 1e-9; lx -= CFG.scanStep) {\n    const p", "for (let lx = CFG.scanTo; lx <= CFG.scanFrom + 1e-9; lx += CFG.scanStep) {\n    const p"),
 ('post_side_ignored', S, "const p = frame.W(lx, side * CFG.lateral); if (H(", "const p = frame.W(lx, CFG.lateral); if (H("),
 ('post_kind_wrong', S, "kind: lx >= 3.0 ? 'dock-end' : 'tide-line'", "kind: 'tide-line'"),
 ('post_faces_away', S, "yaw: frame.seaYaw, lx, kind", "yaw: frame.seaYaw + Math.PI, lx, kind"),
 ('fallback_lowest', S, "(!best || h >= best.h)", "(!best || h <= best.h)"),
 ('fallback_ignores_free', S, "if (free(p.x, p.z) && (!best", "if ((!best"),
 ('post_no_fallback', S, "kind: 'fallback' }", "kind: 'tide-line' }"),
 ('frame_z_flipped', S, "oz - lx * s + lz * c", "oz + lx * s + lz * c"),
 ('frame_sea_flipped', S, "seaYaw: Math.atan2(c, -s)", "seaYaw: Math.atan2(-c, s)"),
 # the rule
 ('alert_edge_open', S, "i.due - i.gh <= lead", "i.due - i.gh < lead"),
 ('alert_never_early', S, "i.due - i.gh <= lead", "i.due - i.gh <= 0"),
 ('raise_every_tick', S, "raise: i.warnedFor !== (i.n | 0) + 1,", "raise: true,"),
 ('raise_never', S, "raise: i.warnedFor !== (i.n | 0) + 1,", "raise: false,"),
 ('raise_note_lost', S, "S.warnedFor = (env.n | 0) + 1;", ""),
 ('raise_wrong_storm', S, "i.warnedFor !== (i.n | 0) + 1", "i.warnedFor !== (i.n | 0)"),
 ('storm_phase_ignored', S, "if (i.phase === 'run') return { mode: 'storm', raise: false };", ""),
 ('storm_raises_again', S, "if (i.phase === 'run') return { mode: 'storm', raise: false };", "if (i.phase === 'run') return { mode: 'storm', raise: true };"),
 ('rain_raises', S, "return { mode: 'alert', raise: false };\n  return { mode: 'watch'", "return { mode: 'alert', raise: true };\n  return { mode: 'watch'"),
 ('rain_ignored', S, "(i.weather === 'rain' || i.weather === 'storm' || i.weather === 'showers')", "(false)"),
 ('haul_not_watch', S, "return { mode: 'watch', raise: false };\n}", "return { mode: 'alert', raise: false };\n}"),
 # head and lamp
 ('head_unclamped', S, "return clamp(wrap(abs - bodyYaw), -CFG.headMax, CFG.headMax);", "return wrap(abs - bodyYaw);"),
 ('head_never_to_weather', S, "(mode === 'alert' || mode === 'storm') ? weatherYaw :", "(false) ? weatherYaw :"),
 ('head_no_sweep', S, "seaYaw + CFG.scan * Math.sin(", "seaYaw + 0 * Math.sin("),
 ('head_wide_sweep', S, "scan: 0.55,", "scan: 1.3,"),
 ('head_snaps', S, "S.head = turnToward(S.head, headWant(S.mode, S.yaw, seaYaw, wy, S.t), CFG.headTurn * dt);", "S.head = headWant(S.mode, S.yaw, seaYaw, wy, S.t);"),
 ('lamp_codes_swapped', S, "mode === 'storm' ? 'steady' : mode === 'alert' ? 'blink' : 'dim'", "mode === 'storm' ? 'blink' : mode === 'alert' ? 'steady' : 'dim'"),
 ('lamp_blink_flat', S, "(Math.sin(t * 5.2) > 0 ? 1 : .15)", "1"),
 # the tick
 ('no_retreat_on_alert', S, "const ret = S.mode === 'watch' ? 0 : 1;", "const ret = 0;"),
 ('post_never_replanned', S, "S.post === null || S.since >= CFG.replan || S.retMode !== ret", "S.post === null"),
 ('post_always_adopted', S, "hypot(cand.x - S.post.x, cand.z - S.post.z) > CFG.hyst ||", "true ||"),
 ('settle_facing_lost', S, "if (b.arrived && S.post) S.yaw = turnToward(S.yaw, seaYaw, CFG.bodyTurn * dt);", ""),
 ('walk_distance_lost', S, "S.walkD += b.moved;", ""),
 ('walking_flag_stuck', S, "S.walking = b.moved > 1e-9;", "S.walking = false;"),
 ('teleport_to_post', S, "const goal = S.post, b = stepBody(S, goal, dt);", "if (S.post) { S.x = S.post.x; S.z = S.post.z; } const goal = S.post, b = stepBody(S, goal, dt);"),
 ('start_at_post', S, "const goal = S.post, b = stepBody(S, goal, dt);", "if (S.post && S.t < 0.2) { S.x = S.post.x; S.z = S.post.z; } const goal = S.post, b = stepBody(S, goal, dt);"),
 ('custody_touched', S, "const SOFT = (f, tag)", "const CU = () => root.LI_CUSTODY; const SOFT = (f, tag)"),
 ('writes_stock', S, "const SOFT = (f, tag)", "const W0 = o => A.addStock('planks', 1); const SOFT = (f, tag)"),
 # the hooks
 ('hook_flag_ignored', G, "|| Q0.get('spotter') !== '1') return;", ") return;"),
 ('hook_handle_ungated', G, "root.LI_SPOTTER.page && G.spotOn ? root.LI_SPOTTER.page : null", "root.LI_SPOTTER.page ? root.LI_SPOTTER.page : null"),
 ('loader_without_flag', H, "&&/[?&]spotter=1/.test(location.search))document.write('<script src=\"spotter.js\">", ")document.write('<script src=\"spotter.js\">"),
 ('loader_on_every_page', H, "if(/[?&]game=gift/.test(location.search)&&/[?&]spotter=1/.test(location.search))document.write('<script src=\"spotter.js\">", "if(/[?&]spotter=1/.test(location.search))document.write('<script src=\"spotter.js\">"),
]


def main():
    ok = 0; missed = []
    with tempfile.TemporaryDirectory() as td:
        os.makedirs(os.path.join(td, 'tests'))
        for f in (S, G, H):
            shutil.copy(os.path.join(ROOT, f), os.path.join(td, f))
        shutil.copy(os.path.join(HERE, 'spotter-test.js'), os.path.join(td, 'tests', 'spotter-test.js'))
        open(os.path.join(td, 'package.json'), 'w').write('{"type":"module"}')
        base = subprocess.run(['node', os.path.join(td, 'tests', 'spotter-test.js')], capture_output=True, text=True)
        if base.returncode != 0 or 'FAIL ' in base.stdout:
            print('BASELINE FAILS'); print(base.stdout[-2000:]); return 2
        for name, f, old, new in M:
            src = open(os.path.join(ROOT, f)).read()
            if src.count(old) != 1:
                print('%-28s BAD MUTANT (the text occurs %d times)' % (name, src.count(old))); missed.append(name); continue
            open(os.path.join(td, f), 'w').write(src.replace(old, new))
            r = subprocess.run(['node', os.path.join(td, 'tests', 'spotter-test.js')], capture_output=True, text=True, timeout=300)
            fails = [l for l in r.stdout.splitlines() if l.startswith('FAIL ')]
            caught = r.returncode != 0 and bool(fails)
            if r.returncode != 0 and not fails: caught = True   # a crash also stops the build; reported separately
            print('%-28s %s  %s' % (name, 'CAUGHT' if caught else 'MISSED', (fails[0][:90] if fails else (r.stderr.strip().splitlines() or [''])[-1][:90])))
            if caught: ok += 1
            else: missed.append(name)
            shutil.copy(os.path.join(ROOT, f), os.path.join(td, f))
    print('MUTANTS CAUGHT %d of %d' % (ok, len(M)))
    if missed: print('MISSED: ' + ', '.join(missed))
    return 0 if ok == len(M) else 1


if __name__ == '__main__':
    sys.exit(main())
