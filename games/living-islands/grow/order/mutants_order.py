#!/usr/bin/env python3
"""Mutant check for the three order parts. Reuses the tagged list in ../mutants.py: part 1 breaks go into
seed_lots.js (tested by test_seed_lots.js), part 2 into plant_ledger.js (test_plant_ledger.js), part 3 into
harvest.js (test_harvest.js). Run: python3 mutants_order.py [1|2|3 ...]"""
import importlib.util, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('growmut', os.path.join(HERE, '..', 'mutants.py'))
gm = importlib.util.module_from_spec(spec); spec.loader.exec_module(gm)
PARTS = {1: ('seed_lots.js', 'test_seed_lots.js'), 2: ('plant_ledger.js', 'test_plant_ledger.js'), 3: ('harvest.js', 'test_harvest.js'),
         '2:3': ('plant_ledger.js', 'test_harvest.js')}   # breaks of part 2 that only the part 3 test can see (harvest books)
want = [a if ':' in a else int(a) for a in sys.argv[1:]] or [1, 2, 3, '2:3']
rc = 0
for p in want:
    f, t = PARTS[p]
    muts = [m for m in gm.M if m[1] == p and (not os.environ.get('ONLY') or m[0] in os.environ['ONLY'].split(','))]
    files = ['seed_lots.js', 'plant_ledger.js', 'harvest.js', 'package.json']
    r = gm.main(mutants=muts, target=f, tests=[t], workdir_files=files, srcdir=HERE, label=' (part %s, %s, tested by %s)' % (p, f, t))
    rc = rc or r
sys.exit(rc)
