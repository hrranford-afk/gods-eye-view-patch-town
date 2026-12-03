#!/usr/bin/env python3
"""Mutant check for the Workshop PAGE driver (workshop.js). (mutants.py in this folder is the tool-swap ledger's own; this one is separate.)
Copies workshop/ and the real modules it drives into a temp tree, applies one deliberate break at a time to workshop.js, and demands a plain
'FAIL:' line (exit 1) from tests/test_workshop_driver.js. A mutant the test does not catch is SURVIVED and fails the run.
Run: python3 mutants_page.py"""
import os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SIBLINGS = ['crew', 'team', 'custody', 'drones', 'market', 'paths']
FILES = ['custody_bridge.js']

# (name, old text, new text), each old text must occur exactly once in workshop.js
MUTANTS = [
    ('market: a storm at the dock does not suggest sending the boat away', "if (s && s.state === 'docked' && st.weather === 'storm') return 'away';", ""),
    ('crew: pickup waits for a set, not a pick', "fresh.some(e => e.type === 'pick' && e.robot === hauler.id), 300)", "fresh.some(e => e.type === 'set' && e.robot === hauler.id), 300)"),
    ('crew: carry runs even when nothing is carried', "if (hauler.state !== 'to_drop') return refuse(id, label, hauler.state", "if (false) return refuse(id, label, hauler.state"),
    ('crew: the wait is too short to ever finish', "'pick' && e.robot === hauler.id), 300)", "'pick' && e.robot === hauler.id), 1)"),
    ('crew: no frames from the real model', "frames: thin(frames, 140) }", "frames: [] }"),
    ('crew: beam waits for the wrong phase', "T.done || T.phase !== ph0)", "T.done)"),
    ('crew: the beam starts with one hauler', "{ id: 'robot2', role: 'hauler', x: -12, z: 27,", "{ id: 'robot2', role: 'sorter', x: -12, z: 27,"),
    ('plank: spoil switch ignored', "const bad = st.spoil && !!s.key;", "const bad = false;"),
    ('plank: spoiled and good measurements swapped', "m = bad ? G[s.key].bad : G[s.key].good;", "m = bad ? G[s.key].good : G[s.key].bad;"),
    ('plank: the lift step is said to land in the yard bay', "phase: 'transfer', after: 'gripper:' + ROBOT,", "phase: 'transfer', after: 'yard_bay',"),
    ('plank: stock count reads the log instead of the ledger', "yard_bay_stock: LED.stockCounts(st.L).planks", "yard_bay_stock: st.L.items().length"),
    ('drones: rain is ignored', "const env = () => (st.rain ? { rain: true, wind: 0, dark: false } : FAIR);", "const env = () => FAIR;"),
    ('drones: soil facts are not counted', "facts: c.routes + c.soil + c.water", "facts: c.routes + c.water"),
    ('drones: the far spot is near', "SPOT_FAR = 0;", "SPOT_FAR = 9 * N + 12;"),
    ('drones: fly stops after one step of time', "while (t < 600) { F.advance(0.25, env());", "while (t < 600) { F.advance(0.25, env()); if (t > 0.1) break;"),
    ('market: the boat is offered more than 24', "slice(0, MK.SCHEDULE.capacity)", "slice(0, 40)"),
    ('market: the boat comes on any day', "day: st.day, weather: st.weather, witness: storm", "day: MK.nextBoatDay(st.day), weather: st.weather, witness: storm"),
    ('market: sort picks the wrong unit first', "const u = inOrder(st.M.units('stock').filter(x => x.level === 0))[0];", "const u = inOrder(st.M.units('stock').filter(x => x.level === 0)).slice(-1)[0];"),
    ('market: the storm switch is ignored', "set: v => { st.weather = v ? 'storm' : 'fair'; }", "set: v => { st.weather = 'fair'; }"),
    ('market: the day button also pays out', "st.day++; const a = flat();", "st.day += 2; const a = flat();"),
]


def run_one(m):
    name, old, new = m
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(HERE, os.path.join(tmp, 'workshop'), ignore=shutil.ignore_patterns('node_modules'))
        for d in SIBLINGS:
            if os.path.isdir(os.path.join(ROOT, d)):
                shutil.copytree(os.path.join(ROOT, d), os.path.join(tmp, d), ignore=shutil.ignore_patterns('tests'))
        for f in FILES:
            shutil.copy(os.path.join(ROOT, f), tmp)
        p = os.path.join(tmp, 'workshop', 'workshop.js')
        src = open(p).read()
        if src.count(old) != 1:
            return name, 'BADMUTANT', 'old text found %d times' % src.count(old)
        open(p, 'w').write(src.replace(old, new))
        os.makedirs(os.path.join(tmp, 'workshop', 'tests'), exist_ok=True)
        shutil.copy(os.path.join(HERE, 'tests', 'test_workshop_cmd.js'), os.path.join(tmp, 'workshop', 'tests'))
        for t in ['test_workshop_driver.js', 'test_workshop_cmd.js']:
            r = subprocess.run(['node', 'tests/' + t], cwd=os.path.join(tmp, 'workshop'), capture_output=True, text=True, timeout=300)
            out = (r.stdout + r.stderr)
            fl = [l for l in out.splitlines() if l.startswith('FAIL:')]
            if r.returncode != 0 and fl: return name, 'KILLED', fl[0][:110]
        return name, 'SURVIVED', ''


def main():
    # the unmutated copy must pass first
    base = subprocess.run(['node', 'tests/test_workshop_driver.js'], cwd=HERE, capture_output=True, text=True)
    base2 = subprocess.run(['node', 'tests/test_workshop_cmd.js'], cwd=HERE, capture_output=True, text=True)
    if base.returncode != 0 or base2.returncode != 0:
        print('the unmutated test fails:\n' + base.stdout + base.stderr); sys.exit(2)
    with ThreadPoolExecutor(max_workers=4) as ex:
        res = list(ex.map(run_one, MUTANTS))
    bad = 0
    for name, st, why in res:
        print('%-9s %s  %s' % (st, name, why))
        if st != 'KILLED': bad += 1
    print('%d mutants, %d killed, %d not killed' % (len(res), len(res) - bad, bad))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
