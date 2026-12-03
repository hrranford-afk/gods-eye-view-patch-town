#!/usr/bin/env python3
"""Mutant check for the storm53 part of storm.js (the pure core: table, specs, ledger, reserve, carry-over, save, flag).
Copies storm.js, tests/storm53-test.js and wrack/story_haul.js to a temp dir, applies one deliberate break at a time, and demands a plain 'FAIL ' line from storm53-test.js.
The page wiring (envFrom, start) is not mutated here: it is covered by tests/storm53-page-test.js, which needs a browser.
Run: python3 tests/storm53_mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
S = 'storm.js'

M = [
 ('total_54', "T53_TOTAL = 53,", "T53_TOTAL = 54,"),
 ('heap_max_6', "T53_HEAP_MAX = 5,", "T53_HEAP_MAX = 6,"),
 ('heap_max_4', "T53_HEAP_MAX = 5,", "T53_HEAP_MAX = 4,"),
 ('boathouse_planks_15', "beach: { planks: 14, metal: 9 }", "beach: { planks: 15, metal: 9 }"),
 ('boathouse_metal_8', "beach: { planks: 14, metal: 9 }", "beach: { planks: 14, metal: 8 }"),
 ('boathouse_nothing_sunk', "adrift: {}, sunk: { metal: 1 } }", "adrift: {}, sunk: {} }"),
 ('pier_planks_3', "beach: { planks: 2, rope: 7, glass: 4 }", "beach: { planks: 3, rope: 7, glass: 4 }"),
 ('pier_rope_6', "beach: { planks: 2, rope: 7, glass: 4 }", "beach: { planks: 2, rope: 6, glass: 4 }"),
 ('pier_two_rope_adrift', "adrift: { rope: 1 }", "adrift: { rope: 2 }"),
 ('barge_glass_10', "beach: { glass: 11 }", "beach: { glass: 10 }"),
 ('barge_adrift_3', "adrift: { glass: 4 }", "adrift: { glass: 3 }"),
 ('flag_default_on', "t53: q.get('storm53') === '1'", "t53: q.get('storm53') !== '0'"),
 ('flag_any_value', "t53: q.get('storm53') === '1'", "t53: q.has('storm53')"),
 ('specs_ceil_to_floor', "Math.ceil(units.length / T53_HEAP_MAX)", "Math.floor(units.length / T53_HEAP_MAX)"),
 ('specs_drop_remainder', "const n = base + (j < extra ? 1 : 0), src = {};", "const n = base, src = {};"),
 ('specs_skip_last_unit', "for (let k = 0; k < n; k++) src[units[a + k]]", "for (let k = 0; k < n - 1; k++) src[units[a + k]]"),
 ('specs_wrong_source_order', "for (const w of T53_SOURCES) for (let i = 0; i < (T53_TABLE[w].beach[stock] || 0); i++) units.push(w);", "for (const w of T53_SOURCES) for (let i = 0; i < (T53_TABLE[w].beach[stock] || 0); i++) units.push('barge');"),
 ('unplaced_heap_dropped', "if (t53) out.unplaced.push(", "if (false) out.unplaced.push("),
 ('unplaced_flat_field_dropped', "if (env.t53) out.unplaced = ", "if (false) out.unplaced = "),
 ('unplaced_counts_one', "place: 'unplaced', n: u.src[w] }", "place: 'unplaced', n: 1 }"),
 ('reserve_forgets_sunk', "for (const pl of ['adrift', 'sunk']) for (const stock of STOCK_IDS)", "for (const pl of ['adrift']) for (const stock of STOCK_IDS)"),
 ('reserve_forgets_adrift', "for (const pl of ['adrift', 'sunk']) for (const stock of STOCK_IDS)", "for (const pl of ['sunk']) for (const stock of STOCK_IDS)"),
 ('ledger_does_not_throw', "if (out.total !== T53_TOTAL) throw", "if (false) throw"),
 ('ledger_ignores_heaps', "for (const h of heaps) { out.byPlace.heaps += h.n0; out.byStock[h.stock] += h.n0; }", "for (const h of heaps) { out.byPlace.heaps += h.n0; }"),
 ('carry_sunk_arrives', "(e.place === 'sunk' ? stay : arrive)[e.stock]", "arrive[e.stock]"),
 ('carry_adrift_stays', "(e.place === 'sunk' ? stay : arrive)[e.stock]", "stay[e.stock]"),
 ('save_drops_res', "if (Array.isArray(o.res)) s.res =", "if (false) s.res ="),
 ('save_allows_beach_row', "['adrift', 'sunk', 'unplaced'].includes(e.place)", "['adrift', 'sunk', 'unplaced', 'beach'].includes(e.place)"),
 ('save_allows_zero_rows', "e.n >= 1 && e.n <= 99", "e.n <= 99"),
 ('save_allows_unknown_stock', "STOCK_IDS.includes(e.stock) && T53_SOURCES", "e.stock && T53_SOURCES"),
 ('save_allows_unknown_wreck', "T53_SOURCES.includes(e.src) && ['adrift'", "e.src && ['adrift'"),
 ('save_keeps_flag_always', "if (o.t53 === true) { s.t53 = true;", "if (o.t53 !== undefined) { s.t53 = true;"),
 ('tag_missing', "if (t53) out[out.length - 1].src = { storm: 1", "if (false) out[out.length - 1].src = { storm: 1"),
 ('tag_wrecks_empty', "wrecks: Object.assign({}, t53[h].src) }", "wrecks: {} }"),
 ('tag_storm_two', "src = { storm: 1, wrecks", "src = { storm: 2, wrecks"),
 ('flag_leaks_into_default', "const t53 = env.t53 ? t53Specs(seed) : null", "const t53 = t53Specs(seed)"),
 ('heap_stock_from_default_picker', "const st = t53 ? t53[h].stock : pickW", "const st = pickW"),
 ('heap_count_from_default', "n0 = t53 ? t53[h].n0 : env.small ?", "n0 = env.small ?"),
]

def run(cwd):
    p = subprocess.run(['node', os.path.join('tests', 'storm53-test.js')], cwd=cwd, capture_output=True, text=True)
    out = p.stdout + p.stderr
    fails = [l for l in out.splitlines() if l.startswith('FAIL ')]
    return p.returncode, (fails[0] if fails else None), (out.strip().splitlines()[-1] if out.strip() else '')

def main():
    src = open(os.path.join(ROOT, S)).read()
    code, fl, last = run(ROOT)
    if code != 0:
        print('GOOD VERSION FAILS', fl or last); sys.exit(2)
    print('good version: storm53-test passes')
    caught = 0; bad = []
    for name, old, new in M:
        if src.count(old) != 1:
            print('%-34s BAD MUTATION TEXT (found %d times)' % (name, src.count(old))); bad.append(name); continue
        d = tempfile.mkdtemp(prefix='mut53_')
        try:
            os.makedirs(os.path.join(d, 'tests')); os.makedirs(os.path.join(d, 'wrack'))
            shutil.copy(os.path.join(HERE, 'storm53-test.js'), os.path.join(d, 'tests'))
            shutil.copy(os.path.join(ROOT, 'wrack', 'story_haul.js'), os.path.join(d, 'wrack'))
            open(os.path.join(d, S), 'w').write(src.replace(old, new, 1))
            code, fl, last = run(d)
            if code != 0 and fl:
                caught += 1; print('%-34s CAUGHT  %s' % (name, fl[:90]))
            else:
                bad.append(name); print('%-34s SURVIVED (exit=%s) %s' % (name, code, last[:70]))
        finally:
            shutil.rmtree(d, ignore_errors=True)
    print('MUTANTS CAUGHT %d of %d' % (caught, len(M)))
    sys.exit(0 if caught == len(M) and not bad else 1)

main()
