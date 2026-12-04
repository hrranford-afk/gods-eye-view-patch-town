#!/usr/bin/env python3
"""Mutant check for the speed cap in traffic.js: each break must make tests/traffic-test.js print a FAIL line. Run: python3 tests/traffic-mutants.py"""
import os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..')
CAP = "if (nl > b && nl > 0) { nudge[i].dx *= b / nl; nudge[i].dz *= b / nl; }"
STEP = "if (mover[i] && f[i] * b > left) f[i] = b > 0 ? left / b : 0;"
M = [('shift_not_capped', CAP, ''), ('step_not_reduced_by_shift', STEP, ''), ('cap_is_double', "const b = vOf(i) * dt, nl", "const b = 2 * vOf(i) * dt, nl"), ('step_left_ignores_shift', "const left = Math.max(0, b - Math.min(nl, b));", "const left = b;")]
bad = 0
for name, old, new in M:
    d = tempfile.mkdtemp(); os.makedirs(d + '/tests'); shutil.copy(ROOT + '/traffic.js', d); shutil.copy(HERE + '/traffic-test.js', d + '/tests/')
    s = open(d + '/traffic.js').read(); assert s.count(old) == 1, name + ' stale'; open(d + '/traffic.js', 'w').write(s.replace(old, new))
    r = subprocess.run(['node', 'tests/traffic-test.js'], cwd=d, capture_output=True, text=True); caught = 'FAIL' in r.stdout
    print('%-30s %s' % (name, 'CAUGHT' if caught else 'SURVIVED')); bad += 0 if caught else 1
print('TRAFFIC MUTANTS CAUGHT %d of %d' % (len(M) - bad, len(M))); sys.exit(1 if bad else 0)
