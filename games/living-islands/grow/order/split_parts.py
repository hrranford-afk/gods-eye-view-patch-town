#!/usr/bin/env python3
"""Cut grow.js into the three order layers: seed_lots.js, plant_ledger.js, harvest.js (reference only, never given to the town)."""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', 'grow.js')).read()
def sec(a, b):
    i = src.index('// ==== ' + a + ' ===='); i = src.index('\n', i) + 1
    j = src.index('// ==== ' + b + ' ====')
    return src[i:j]
util = sec('UTIL', 'END UTIL'); p1 = sec('PART 1', 'END PART 1'); p2 = sec('PART 2', 'END PART 2'); p3 = sec('PART 3', 'END PART 3')
def wrap(name, key, reqs, body, export):
    h = '// ' + name + ' (reference layer cut from grow.js; not part of any order)\n(function () {\n  \'use strict\';\n'
    for var, f, k in reqs:
        h += "  const %s = (typeof module !== 'undefined') ? require('./%s') : window.Grow.%s;\n" % (var, f, k)
    t = '  const api = %s;\n  if (typeof module !== \'undefined\') module.exports = api; else { window.Grow = window.Grow || {}; window.Grow.%s = api; }\n})();\n' % (export, key)
    return h + util + body + t
out = {
  'seed_lots.js': wrap('seed_lots.js', 'seedlots', [], p1, 'P1'),
  'plant_ledger.js': wrap('plant_ledger.js', 'ledger', [('P1', 'seed_lots.js', 'seedlots')], p2, 'P2'),
  'harvest.js': wrap('harvest.js', 'harvest', [('P1', 'seed_lots.js', 'seedlots'), ('P2', 'plant_ledger.js', 'ledger')], p3, 'P3'),
}
for f, t in out.items():
    open(os.path.join(HERE, f), 'w').write(t)
print('wrote', ', '.join(out))
