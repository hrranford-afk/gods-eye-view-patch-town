#!/usr/bin/env python3
"""Builds ../tests/test_grow.js from the three locked order tests: each one is wrapped in its own function and its
require of a part file is pointed at grow.js (which exports every part). Run again whenever an order test changes."""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
GROW = os.path.dirname(HERE)
parts = [('test_seed_lots.js', 'PART 1'), ('test_plant_ledger.js', 'PART 2'), ('test_harvest.js', 'PART 3')]
out = ["// Locked test for grow.js (the three layers in one file). Runs the three part tests against grow.js.",
       "// Do not edit to make a broken version pass. Pure: no files, no network, no timers, no built-in random.",
       "const GROW = require('../grow.js');",
       "process.on('uncaughtException', (e) => { console.error('FAIL: the test crashed: ' + (e && e.message)); process.exit(1); });",
       "const API = ['STAGES', 'SEASONS', 'WEATHERS', 'SURFACES', 'WILT_MAX', 'LOT_IDS', 'getLot', 'soilSuitable', 'waterNeed', 'ticksToLeave', 'nextStage', 'judge', 'createGarden', 'restoreGarden', 'audit', 'waterTotals', 'checkWitness', 'harvest', 'transplant'];",
       "for (const k of API) if (GROW[k] === undefined) { console.error('FAIL: grow.js must export ' + k); process.exit(1); }",
       ""]
for f, label in parts:
    body = '\n'.join(open(os.path.join(HERE, 'tests', f)).read().split('\n')[1:])
    body = re.sub(r"require\('\.\./(seed_lots|plant_ledger|harvest)\.js'\)", "GROW", body)
    out += ['// ======== ' + label + ' tests (' + f + ') ========', '(function () {', body, '})();', '']
open(os.path.join(GROW, 'tests', 'test_grow.js'), 'w').write('\n'.join(out))
print('wrote tests/test_grow.js')
