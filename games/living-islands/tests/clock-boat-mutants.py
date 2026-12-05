#!/usr/bin/env python3
"""Mutant check for the day clock and the supply boat (gift_day.js). Applies one deliberate break at a time to a temp copy
and demands a plain 'FAIL:' line from tests/clock-boat-test.js.
Run: python3 games/living-islands/tests/clock-boat-mutants.py"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
M = [
 ('freeze_after_window', "  return { mode: 'run', speed: QUIET_PACE };\n}", "  return { mode: 'hold', speed: 0 };\n}"),
 ('freeze_on_day_two', "return { mode: 'run', speed: QUIET_PACE };   /* windows are for day 1", "return { mode: 'hold', speed: 0 };   /* windows are for day 1"),
 ('boat_leave_typed_twice', "const BOAT = { land: WIN.delivery[0], leave: WIN.delivery[1] };", "const BOAT = { land: WIN.delivery[0], leave: 13.5 };"),
 ('boat_once_only', "const h = ((gh % 24) + 24) % 24;", "const h = gh;"),
 ('hint_waits_forever', "case 'delivery': return boatLine(s, s.gh);\n    case 'yard': if", "case 'delivery': return 'A boat is coming in. Wait on the beach.';\n    case 'yard': if"),
 ('hint_false_until', "return s.crate1 ? 'Boat is in. Tap Catalogue", "return s.crate1 ? 'Boat is in until 14:00. Tap Catalogue"),
 ('hint_no_next_time', "'Next boat lands at ' + hhmm(BOAT.land) + ' tomorrow.'", "'Next boat soon.'"),
 ('wait_speed_ignored', "if (waitSpeed > 1.01) return { mode: 'wait', speed: waitSpeed };", "if (false) return { mode: 'wait', speed: waitSpeed };"),
]
src = open(os.path.join(ROOT, 'gift_day.js')).read()
bad = 0
for name, a, b in M:
    if src.count(a) != 1:
        print('SKIP %s: anchor found %d times' % (name, src.count(a))); bad += 1; continue
    d = tempfile.mkdtemp()
    os.makedirs(os.path.join(d, 'tests'))
    open(os.path.join(d, 'gift_day.js'), 'w').write(src.replace(a, b))
    shutil.copy(os.path.join(HERE, 'clock-boat-test.js'), os.path.join(d, 'tests', 'clock-boat-test.js'))
    for extra in ('stock_line.js',):
        pass
    r = subprocess.run(['node', os.path.join(d, 'tests', 'clock-boat-test.js')], capture_output=True, text=True)
    killed = r.returncode != 0 and 'FAIL:' in r.stdout
    print(('KILLED  ' if killed else 'SURVIVED ') + name)
    if not killed: bad += 1
    shutil.rmtree(d)
print('%d of %d mutants killed' % (len(M) - bad, len(M)))
sys.exit(1 if bad else 0)
