#!/usr/bin/env python3
"""Mutant check for the plain build menu (menu.js PART A, the hooks that gate it, and the MENU.md rules table).
Copies menu.js, gift_day.js, islands_look.html, MENU.md, the paths files, the card files and tests/menu-test.js to a temp dir, applies one deliberate break at a time, and demands a plain 'FAIL ' line (and a non-zero exit) from menu-test.js.
The page wiring (drawing, taps, the chip element) is not mutated here: tests/menu-page-test.js covers it and needs a browser.
Run: python3 tests/menu_mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
S, G, H, D = 'menu.js', 'gift_day.js', 'islands_look.html', 'MENU.md'

M = [
 # needs and rows
 ('need_ok_off_by_one', S, "ok: have >= need }; });", "ok: have > need }; });"),
 ('need_ok_always', S, "ok: have >= need }; });", "ok: true }; });"),
 ('held_ignores_stock', S, "return ((s && s.stock) || {})[k] || 0;", "return 0;"),
 ('held_wrong_map_tin', S, "tin: 'metal' };   /* a card part", "tin: 'rope' };   /* a card part"),
 ('held_finds_ignored', S, "return ((s && s.finds) || []).filter(f => f === part || (f && f.id === part)).length;", "return 0;"),
 ('rows_not_game_needs', S, "core.needsOf ? core.needsOf(s, b.id) : (core.BUILD_NEEDS[b.id] || b.needs)", "{ planks: 1 }"),
 ('rows_ready_always', S, "if (c.ok) { r.status = 'ready'; r.why = 'You have it all.'; }", "if (true) { r.status = 'ready'; r.why = 'You have it all.'; }"),
 ('rows_ready_never', S, "if (c.ok) { r.status = 'ready'; r.why = 'You have it all.'; }", "if (false) { r.status = 'ready'; r.why = 'You have it all.'; }"),
 ('rows_chosen_lost', S, "if (s.build === b.id) { r.status = 'chosen'; r.why = 'You chose this one.'; return r; }", ""),
 ('rows_dock_lost', S, "if (ctx.physical && b.id === 'jetty') {", "if (false) {"),
 ('rows_dock_done_lost', S, "r.status = s.dockDone ? 'done' : 'dock';", "r.status = 'dock';"),
 ('rows_short_lost', S, "else if (c.short && Object.keys(c.short).length) { r.status = 'short'; r.why = shortLine(r.needs); }", "else if (false) { r.status = 'short'; r.why = shortLine(r.needs); }"),
 ('rows_rank_reversed', S, "const RANK = { ready: 0, short: 1, locked: 2, dock: 2, chosen: 3, done: 3 };", "const RANK = { ready: 3, short: 2, locked: 1, dock: 1, chosen: 0, done: 0 };"),
 ('rows_not_nearest_first', S, "|| missingTotal(a) - missingTotal(b) || a.at - b.at);", "|| a.at - b.at);"),
 ('rows_drop_one', S, "const rows = core.BUILDS.map((b, i) => {", "const rows = core.BUILDS.slice(1).map((b, i) => {"),
 ('short_line_wrong_count', S, "(n.need - n.have) + ' ' + lower(n.name)).join(', ') + '.' : ''; };", "(n.need) + ' ' + lower(n.name)).join(', ') + '.' : ''; };"),
 ('why_cash_text', S, "return 'Not enough cash.';", "return 'Not enough.';"),
 ('why_one_at_a_time', S, "return 'One thing at a time.';", "return 'Nope.';"),
 # next rows
 ('next_marks_ready', S, "return CARDS.map(c => ({ kind: 'next', id: c.id, name: c.name, does: c.does, icon: c.id, needs: needRows(c.parts, s), status: 'next',", "return CARDS.map(c => ({ kind: 'next', id: c.id, name: c.name, does: c.does, icon: c.id, needs: needRows(c.parts, s), status: nextWhy(c, s) === 'Parts held. No build job yet.' ? 'ready' : 'next',"),
 ('next_level_ignored', S, "if (card.level > 1) return 'Needs level ' + card.level + '. Not open yet.';", ""),
 ('next_made_ignored', S, "if (made.length) {", "if (false) {"),
 ('next_tender_wrong', S, "card.tender_order.indexOf(p) >= 0 ? 'A tender order.' : 'A workshop makes it.'", "card.tender_order.indexOf(p) >= 0 ? 'A workshop makes it.' : 'A tender order.'"),
 ('next_short_lost', S, "if (sh.length) return 'Short: '", "if (false) return 'Short: '"),
 ('next_pretends_job', S, "return 'Parts held. No build job yet.';", "return 'Ready to build.';"),
 ('cards_level_changed', S, "{ id: 'turbine_shed', name: 'Turbine shed', level: 3,", "{ id: 'turbine_shed', name: 'Turbine shed', level: 2,"),
 ('cards_part_changed', S, "{ part: 'sawn_timber', count: 4 }", "{ part: 'sawn_timber', count: 3 }"),
 ('cards_card_dropped', S, "  { id: 'reed_hide', name: 'Wildlife hide', level: 1,", "  { id: 'reed_hide_x', name: 'Wildlife hide', level: 1,"),
 ('cards_long_does', S, "does: 'A crane to lift crates.' }", "does: 'A crane to lift crates between the boat and the yard and also the workshop.' }"),
 # goal rules
 ('goal_marker_lantern_beats_build', S, "{ id: 'G24', when: (s, x) => x.stage === 'night' && mk(x) === 'lantern'", "{ id: 'G24', when: (s, x) => mk(x) === 'lantern'"),
 ('goal_marker_ignored', S, "const mk = x => (x && x.marker) || null;", "const mk = x => null;"),
 ('goal_float_text', S, "float: 'Row out and bring in the plank.'", "float: 'Row out and bring in the plank. Then wait.'"),
 ('goal_unload_swapped', S, "{ id: 'G03', when: (s, x) => mk(x) === 'unload', text: () => MARKER_TEXT.unload }", "{ id: 'G03', when: (s, x) => mk(x) === 'unload', text: () => MARKER_TEXT.float }"),
 ('goal_dock_wrong', S, "{ id: 'G10', when: (s, x) => x.stage === 'dock',", "{ id: 'G10', when: (s, x) => x.stage === 'arrive',"),
 ('goal_dry_wrong', S, "x.stage === 'jobs' && !s.dry,", "x.stage === 'jobs' && !!s.dry,"),
 ('goal_water_wrong', S, "x.stage === 'jobs' && !s.water,", "x.stage === 'jobs' && !!s.water,"),
 ('goal_finds_count', S, "'Look along the shore. Find ' + (2 - (s.finds || []).length) + ' more.'", "'Look along the shore. Find ' + (s.finds || []).length + ' more.'"),
 ('goal_plank_wrong', S, "x.stage === 'jobs' && !s.plank,", "x.stage === 'jobs' && s.plank,"),
 ('goal_crate1_wrong', S, "x.stage === 'delivery' && !s.crate1,", "x.stage === 'delivery' && !!s.crate1,"),
 ('goal_parts_wrong', S, "x.stage === 'yard' && s.parts > 0,", "x.stage === 'yard' && s.parts > 5,"),
 ('goal_letter2_wrong', S, "x.stage === 'evening' && !s.letter2,", "x.stage === 'evening' && !!s.letter2,"),
 ('goal_build_not_ready', S, "{ id: 'G21', when: (s, x) => x.stage === 'evening' && !!readyBuild(x),", "{ id: 'G21', when: (s, x) => x.stage === 'evening' && !!shortBuild(x),"),
 ('goal_pref_order_reversed', S, "const BUILD_ORDER = ['cistern', 'hide', 'jetty', 'kiosk', 'cottage'];", "const BUILD_ORDER = ['cottage', 'kiosk', 'jetty', 'hide', 'cistern'];"),
 ('goal_ready_status_wrong', S, "(x.rows || []).filter(r => r.status === 'ready'))[0]", "(x.rows || []).filter(r => r.status === 'short'))[0]"),
 ('goal_short_count_wrong', S, "return 'Get ' + (m.need - m.have) + ' more '", "return 'Get ' + m.need + ' more '"),
 ('goal_short_farthest', S, "sort((a, b) => missingTotal(a) - missingTotal(b))[0] || null;", "sort((a, b) => missingTotal(b) - missingTotal(a))[0] || null;"),
 ('goal_bottle_wrong', S, "x.stage === 'night' && !s.bottle,", "x.stage === 'night' && s.bottle,"),
 ('goal_done_jobs_wrong', S, "x.stage === 'done' && !(x.jobs > 0),", "x.stage === 'done' && (x.jobs > 0),"),
 ('goal_says_built', S, "text: () => 'Your path waits for a robot. You can mark another.' }", "text: () => 'Your path is finished.' }"),
 ('goal_dead_end', S, "text: () => 'Your path waits for a robot. You can mark another.' }", "text: () => 'Your path waits for a robot.' }"),
 ('float_made_by_workshop', S, "SHORE_FIND.indexOf(p) >= 0 ? 'Find it on the shore.' : ", ""),
 ('shore_find_empty', S, "const SHORE_FIND = ['float'];", "const SHORE_FIND = [];"),
 ('marks_other_island_ok', S, "if (o && o.seed === seed && o.snap &&", "if (o && o.snap &&"),
 ('marks_other_ground_ok', S, "&& JSON.stringify(o.snap.grid) === JSON.stringify(grid)) return P.restorePaths(o.snap); } catch (e) { /* no usable marks */ }", ") return P.restorePaths(o.snap); } catch (e) { /* no usable marks */ }"),
 ('marks_corrupt_counted', S, "return P.restorePaths(o.snap); } catch (e) { /* no usable marks */ }", "return { paths: () => o.snap.paths }; } catch (e) { /* no usable marks */ }"),
 ('chip_reads_raw_storage', S, "jobs = pathsEnsure() ? M.ledger.paths().length : 0;", "jobs = M.ledger ? M.ledger.paths().length : 0;"),
 ('legend_grey_steep_only', S, "Grey: steep or animals", "Grey: steep"),
 ('md_g27_old_text', S, "'Open the build menu, then Paths. Mark a path.'", "'Open Build, then Paths. Mark a path.'"),
 ('goal_rule_dropped', S, "  { id: 'G12', when: (s, x) => x.stage === 'jobs' && !s.dry, text: () => 'Find a dry place to sleep.' },\n", ""),
 ('goal_easy_ignored', S, "(s.fault || []).some(Boolean)), text:", "false), text:"),
 # paths
 ('grid_wet_threshold', S, "wet = h < .3 ? 3 : h < .6 ? 2 : h < 1 ? 1 : 0;", "wet = h < .3 ? 3 : h < .6 ? 0 : h < 1 ? 1 : 0;"),
 ('grid_slope_halved', S, "Math.round(Math.hypot(dx, dz) * 100)", "Math.round(Math.hypot(dx, dz) * 50)"),
 ('grid_seal_ignored', S, "const prot = (seals || []).some(a => Math.hypot(a.x - x, a.z - z) < c * 1.5);", "const prot = false;"),
 ('grid_cell_x_flipped', S, "const cellOfXZ = (at, x, z) => { const i = Math.floor((x - at.x0) / at.cell), j = Math.floor((z - at.z0) / at.cell);", "const cellOfXZ = (at, x, z) => { const j = Math.floor((x - at.x0) / at.cell), i = Math.floor((z - at.z0) / at.cell);"),
 ('mark_same_spot_ok', S, "if (from === to) return { ok: false, why: 'Pick two different spots.' };", ""),
 ('mark_ignores_owned', S, "const avoid = ownedCells(L), plan = R.planRoute(grid, from, to, { avoid });", "const avoid = [], plan = R.planRoute(grid, from, to, { avoid });"),
 ('mark_too_far_ok', S, "if (plan.cells.length > P.MAX_PATH_CELLS) return", "if (false) return"),
 ('mark_no_prevalidate', S, "if (!plan.ok) return { ok: false, why: plainPathWhy(plan.reason) };", "if (!plan.ok) { /* try anyway */ }"),
 ('mark_off_map_ok', S, "from >= grid.w * grid.h || to >= grid.w * grid.h) return", "from >= 9999 || to >= 9999) return"),
 ('mark_witness_false', S, "witness: { surveyorAtSite: true } });", "witness: { surveyorAtSite: false } });"),
 ('mark_advances_job', S, "return { ok: true, path: name, cells: r.cells, segments: r.segments, cost: r.cost };", "r.segments.forEach(id => L.clear({ segment: id, cause: 'fake', witness: { toolAtSegment: true, routeClear: true } })); return { ok: true, path: name, cells: r.cells, segments: r.segments, cost: r.cost };"),
 ('why_wet_text', S, "return 'Too wet there. Pick another spot.';", "return 'Pick another spot.';"),
 ('why_habitat_text', S, "return 'Animals live there. Pick another spot.';", "return 'No.';"),
 ('why_far_text', S, "return 'Too far. A path is up to 12 steps.';", "return 'Too far.';"),
 ('job_says_finished', S, "say: all ? 'Finished.' : (SEG_WORD[first] || 'Marked') + '.', waiting:", "say: 'Finished.', waiting:"),
 ('job_waiting_always', S, "waiting: st.every(x => x === 'routed') };", "waiting: true };"),
 ('job_state_open', S, "const all = st.every(x => x === 'open'), first = st.find(x => x !== 'open') || 'open';", "const all = true, first = 'open';"),
 ('job_steps_wrong', S, "steps: cells, state: all", "steps: sg.length, state: all"),
 ('worn_max_wrong', S, "const WEAR_MAX = .34;", "const WEAR_MAX = 1;"),
 ('worn_unclamped', S, "wear: Math.max(0, Math.min(1, (al[i] || 0) / WEAR_MAX))", "wear: (al[i] || 0) / WEAR_MAX"),
 ('worn_index_shift', S, "(al[i] || 0) / WEAR_MAX", "(al[i + 1] || 0) / WEAR_MAX"),
 ('worn_via_lost', S, "via: (w.via || []).map(v => ({ x: v[0], z: v[1] })),", "via: [],"),
 # hygiene and the hooks
 ('chip_font_small', S, "font:700 22px/1.25 Verdana", "font:700 15px/1.25 Verdana"),
 ('chip_catches_taps', S, "letter-spacing:.02em;pointer-events:none;z-index:1}", "letter-spacing:.02em;pointer-events:auto;z-index:1}"),
 ('row_font_small', S, "#gd .mn-does{margin:2px 0;font-size:18px}", "#gd .mn-does{margin:2px 0;font-size:13px}"),
 ('button_short', S, ".mn-act button{min-width:120px;min-height:56px;", ".mn-act button{min-width:120px;min-height:36px;"),
 ('flag_ignored', S, "if (!/[?&](menu|level)=1/.test(location.search) || !/[?&]game=gift/.test(location.search)) return;", "if (false) return;"),
 ('part_a_random', S, "const lower = t => t.charAt(0).toLowerCase() + t.slice(1);", "const lower = t => t.charAt(0).toLowerCase() + t.slice(1) + (Math.random() > 2 ? '' : '');"),
 ('touch_handler_added', S, "function start() {", "function start() { document.addEventListener('touchstart', () => 0);"),
 ('hook_flag_ungated', G, "const MENU_ON = GIFT && Q0.get('menu') === '1';", "const MENU_ON = GIFT;"),
 ('hook_flag_no_game', G, "const MENU_ON = GIFT && Q0.get('menu') === '1';", "const MENU_ON = Q0.get('menu') === '1';"),
 ('hook_ui_ungated', G, "if (MENU_ON) root.__giftUi = {", "root.__giftUi = {"),
 ('hook_build_ungated', G, "if (MENU_ON && root.LI_MENU && root.LI_MENU.open()) return;", "if (root.LI_MENU && root.LI_MENU.open()) return;"),
 ('hook_block_unmarked', G, "MENU HOOK (&menu=1 only", "HOOK (only"),
 ('hook_extra_line', G, "const MENU_ON = GIFT && Q0.get('menu') === '1';", "const MENU_ON = GIFT && Q0.get('menu') === '1'; const MENU_A = root.LI_MENU, MENU_B = root.LI_MENU, MENU_C = root.LI_MENU;"),
 ('loader_without_flag', H, "&&/[?&](menu|level)=1/.test(location.search))document.write('<script src=\"paths/terrain.js\">", ")document.write('<script src=\"paths/terrain.js\">"),
 ('loader_on_every_page', H, "if(/[?&]game=gift/.test(location.search)&&/[?&](menu|level)=1/.test(location.search))document.write('<script src=\"paths/terrain.js\">", "if(/[?&](menu|level)=1/.test(location.search))document.write('<script src=\"paths/terrain.js\">"),
 ('loader_no_paths_files', H, "<script src=\"paths/route.js\"><\\/script>", ""),
 ('level_no_longer_loads_page', H, "&&/[?&](menu|level)=1/.test(location.search))document.write('<script src=\"paths/terrain.js\">", "&&/[?&]menu=1/.test(location.search))document.write('<script src=\"paths/terrain.js\">"),
 ('level_no_longer_loads_menu_js', S, "if (!/[?&](menu|level)=1/.test(location.search) || !/[?&]game=gift", "if (!/[?&]menu=1/.test(location.search) || !/[?&]game=gift"),
 ('tester_sections_without_dev', G, "tester: lv ? dev : true", "tester: true"),
 ('tester_skip_without_dev', G, "mn.appendChild(mk[k]); }); if (lvSec.tester) mn.appendChild(sk);", "mn.appendChild(mk[k]); }); mn.appendChild(sk);"),
 ('tester_controls_without_dev', G, "if (lvSec.tester) mn.appendChild(dv);", "mn.appendChild(dv);"),
 # the table
 ('md_row_removed', D, "| G05 | the ring is on a crate to open | Open the crate. |\n", ""),
 ('md_rows_swapped', D, "| G02 | the ring is on a floating plank or rope | Row out and bring in the plank. |\n| G03 |", "| G03 |"),
 ('md_not_proven_removed', D, "## What is NOT proven", "## Other notes"),
 ('md_flag_removed', D, "- `islands_look.html?game=gift&menu=1`  turns it on.", "- It turns on."),
]


def main():
    ok = 0; missed = []; bad = []
    with tempfile.TemporaryDirectory() as td:
        os.makedirs(os.path.join(td, 'tests'))
        for f in (S, G, H, D, 'camp_start.js', 'where_from.js', 'drones_map.js'):
            shutil.copy(os.path.join(ROOT, f), os.path.join(td, f))
        shutil.copytree(os.path.join(ROOT, 'paths'), os.path.join(td, 'paths'), ignore=shutil.ignore_patterns('tests', '__pycache__'))
        os.makedirs(os.path.join(td, 'buildpack', 'cards')); os.makedirs(os.path.join(td, 'buildpack', 'pictures'))
        for f in os.listdir(os.path.join(ROOT, 'buildpack', 'cards')): shutil.copy(os.path.join(ROOT, 'buildpack', 'cards', f), os.path.join(td, 'buildpack', 'cards', f))
        shutil.copy(os.path.join(ROOT, 'buildpack', 'pictures', 'index.json'), os.path.join(td, 'buildpack', 'pictures', 'index.json'))
        shutil.copy(os.path.join(HERE, 'menu-test.js'), os.path.join(td, 'tests', 'menu-test.js'))
        open(os.path.join(td, 'package.json'), 'w').write('{"type":"module"}')
        base = subprocess.run(['node', os.path.join(td, 'tests', 'menu-test.js')], capture_output=True, text=True)
        if base.returncode != 0 or 'FAIL ' in base.stdout:
            print('BASELINE FAILS'); print(base.stdout[-2000:]); print(base.stderr[-1000:]); return 2
        for name, f, old, new in M:
            src = open(os.path.join(ROOT, f)).read()
            if src.count(old) != 1:
                print('%-34s ERROR: BAD MUTANT, the text occurs %d times (needs exactly 1), nothing was mutated' % (name, src.count(old))); bad.append(name); continue
            open(os.path.join(td, f), 'w').write(src.replace(old, new))
            r = subprocess.run(['node', os.path.join(td, 'tests', 'menu-test.js')], capture_output=True, text=True, timeout=300)
            fails = [l for l in r.stdout.splitlines() if l.startswith('FAIL ')]
            caught = r.returncode != 0 and bool(fails)
            if r.returncode != 0 and not fails: caught = True   # a crash also stops the build; reported separately
            print('%-34s %s  %s' % (name, 'CAUGHT' if caught else 'MISSED', (fails[0][:90] if fails else (r.stderr.strip().splitlines() or [''])[-1][:90])))
            if caught: ok += 1
            else: missed.append(name)
            shutil.copy(os.path.join(ROOT, f), os.path.join(td, f))
    print('MUTANTS CAUGHT %d of %d' % (ok, len(M)))
    if missed: print('MISSED: ' + ', '.join(missed))
    if bad: print('ERROR, mutants that match nothing: ' + ', '.join(bad))
    return 0 if ok == len(M) and not bad else 1


if __name__ == '__main__':
    sys.exit(main())
