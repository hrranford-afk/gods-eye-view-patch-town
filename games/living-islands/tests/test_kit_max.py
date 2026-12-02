"""Tests for the opt-in MAX level of the eight kit pieces (blender/kit_max.py, kit_model.py --lod max). Pure python + numpy.
Run: python3 games/living-islands/tests/test_kit_max.py      (also works under pytest)
What is checked: (1) the default levels are untouched: the committed hero, live and far GLBs are rebuilt and must match byte for byte (set KIT_MAX_QUICK=1 to rebuild only two pieces);
(2) the committed max GLBs load, keep every required node and every movable extra of the hero level, have the footprint at y = 0.003, no lettering-like names, and stay inside the hard budget
(triangles 40,000 to 160,000, under 4 MB per piece, 2048 px atlases); (3) one max piece is rebuilt and must equal the committed file (deterministic); (4) the source has no network or delete calls.
KIT_MAX_FULL=1 rebuilds all eight max pieces and compares them (slow: minutes per piece)."""
import os, re, sys, json, struct, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
import test_kit_model as T
KM = T.KM
ROOT = T.ROOT; ASSET_DIR = T.ASSET_DIR
MAX_TRI = (40000, 160000); MAX_KB = 4096; ATLAS = 2048
LETTERING = re.compile(r'(text|letter|label|font|glyph|caption|sign(?!al)|logo|alphabet|word|title)', re.I)
_fails = T._fails; check = T.check
SRC = [os.path.join(T.BL, 'kit_max.py'), os.path.join(T.BL, 'kit_np_shots.py')]


def max_path(p): return os.path.join(ASSET_DIR, KM.out_name(p, 'max'))


def glb_info(path):
    g = T.read_glb(path); js = g['json']; tri = 0
    for n in js['nodes']:
        if 'mesh' not in n: continue
        for pr in js['meshes'][n['mesh']]['primitives']: tri += js['accessors'][pr['indices']]['count'] // 3
    return g, js, tri


def test_defaults_unchanged():
    check(KM.LODS == ('hero', 'live', 'far') and KM.MAX_LOD == 'max', 'the default level set is still hero, live, far; max is separate')
    a = KM.parse_args(['--out', 'x']); check(a.lods == ['hero', 'live', 'far'], 'the default command builds no max level')
    a = KM.parse_args(['--out', 'x', '--lod', 'max', '--piece', 'cairn']); check(a.lods == ['max'] and a.pieces == ['cairn'], '--lod max builds only max')
    quick = os.environ.get('KIT_MAX_QUICK') == '1'; pieces = ('cairn', 'lean_to') if quick else KM.PIECES; d = tempfile.mkdtemp(prefix='kit_same_')
    for p in pieces:
        for lod in KM.LODS:
            f = os.path.join(d, KM.out_name(p, lod)); KM.write_glb(f, KM.build(p, lod)); ref = os.path.join(ASSET_DIR, KM.out_name(p, lod))
            check(os.path.exists(ref) and open(f, 'rb').read() == open(ref, 'rb').read(), '%s %s: rebuilt default level is byte-identical to the committed file' % (p, lod))


def test_max_files():
    for p in KM.PIECES:
        f = max_path(p)
        if not os.path.exists(f): check(False, '%s: committed max file missing' % p); continue
        g, js, tri = glb_info(f); size = os.path.getsize(f); tag = '%s max' % p; names = {n['name'] for n in js['nodes']}
        check(g['magic'] == b'glTF' and g['version'] == 2 and g['total'] == g['size'], '%s: valid GLB header' % tag)
        check(set(T.NEEDED[p]) <= names, '%s: required nodes present %s' % (tag, T.NEEDED[p]))
        hero = T.read_glb(os.path.join(ASSET_DIR, KM.out_name(p, 'hero')))['json']; hn = {n['name'] for n in hero['nodes']}
        check(hn <= names, '%s: every hero node is still there (%d hero, %d max nodes)' % (tag, len(hn), len(names)))
        hm = hero['scenes'][0]['extras']['movable']; mm = js['scenes'][0]['extras']['movable']
        check(set(hm) <= set(mm) and all(mm[k]['how'] == hm[k]['how'] for k in hm), '%s: all %d hero movable nodes keep their extras (%d movable in max)' % (tag, len(hm), len(mm)))
        check(all(mm[k]['how'] in ('take', 'swing') and len(mm[k]['pivot_m']) == 3 and k in names for k in mm), '%s: movable extras are take or swing with a pivot, nodes exist' % tag)
        check(all(mm[k]['swing'] == hm[k]['swing'] for k in hm), '%s: swing extras of the hero nodes are unchanged' % tag)
        check(len(mm) > len(hm), '%s: more small movable nodes than hero (%d vs %d)' % (tag, len(mm), len(hm)))
        check(js['scenes'][0]['extras']['lod'] == 'max' and js['scenes'][0]['extras']['triangles'] == tri, '%s: scene extras say max and carry the true triangle count %d' % (tag, tri))
        check(MAX_TRI[0] <= tri <= MAX_TRI[1], '%s: %d triangles inside the hard budget %d to %d' % (tag, tri, MAX_TRI[0], MAX_TRI[1]))
        check(size <= MAX_KB * 1024, '%s: %.2f MB, under %d MB' % (tag, size / 1048576.0, MAX_KB // 1024))
        fp = [n for n in js['nodes'] if n['name'] == 'footprint'][0]; Pf = T.acc(g, js['meshes'][fp['mesh']]['primitives'][0]['attributes']['POSITION'])
        check(np.ptp(Pf[:, 1]) < 1e-6 and abs(Pf[0, 1] - 0.003) < 1e-6 and len(fp['extras']['polygon']) >= 4, '%s: footprint is flat at y = 0.003' % tag)
        im = js['images']; sizes = []
        for x in im:
            v = js['bufferViews'][x['bufferView']]; d = g['bin'][v['byteOffset']:v['byteOffset'] + v['byteLength']]; sizes.append(T.jpeg_size(d))
        check(len(im) == 3 and all(s and s[2] == 3 for s in sizes) and sizes[0][:2] == (ATLAS, ATLAS) and all(max(s[:2]) <= ATLAS for s in sizes), '%s: colour, normal and occlusion-roughness-metal images, colour atlas %d px %s' % (tag, ATLAS, [s[:2] for s in sizes]))
        bad = [n['name'] for n in js['nodes'] if LETTERING.search(n['name'])] + [m['name'] for m in js['materials'] if LETTERING.search(m['name'])] + [x['name'] for x in im if LETTERING.search(x.get('name', ''))]
        check(not bad, '%s: no node, material or image named like lettering %s' % (tag, bad))
        lo, hi = T.world_bbox(g); hl, hh = T.world_bbox(T.read_glb(os.path.join(ASSET_DIR, KM.out_name(p, 'hero'))))
        check(np.all(np.abs((hi - lo) - (hh - hl)) < 1.5) and lo[1] > -1.8, '%s: same size as hero within the skirt and extra parts (%s vs %s)' % (tag, np.round(hi - lo, 1), np.round(hh - hl, 1)))
        check(np.isfinite(T.acc(g, js['meshes'][0]['primitives'][0]['attributes']['POSITION'])).all(), '%s: finite vertex data' % tag)
        rep = json.load(open(os.path.join(ASSET_DIR, 'kit_max_report.json'))).get(KM.out_name(p, 'max')); hd = json.load(open(os.path.join(ASSET_DIR, 'kit_report.json')))[KM.out_name(p, 'hero')]
        check(rep and rep['triangles'] == tri and rep['texel_density_per_m'] > hd['texel_density_per_m'], '%s: report matches, texel density %.0f per m vs hero %.0f' % (tag, rep['texel_density_per_m'] if rep else 0, hd['texel_density_per_m']))


def test_max_rebuild_matches():
    pieces = KM.PIECES if os.environ.get('KIT_MAX_FULL') == '1' else ('cairn',); d = tempfile.mkdtemp(prefix='kit_maxdet_')
    for p in pieces:
        f = os.path.join(d, KM.out_name(p, 'max')); KM.write_glb(f, KM.build(p, 'max'))
        check(open(f, 'rb').read() == open(max_path(p), 'rb').read(), '%s max: a rebuild equals the committed file' % p)


def test_source_clean():
    banned = ['import requests', 'import urllib', 'urllib.', 'import socket', 'import http', 'import subprocess', 'subprocess.', 'os.system', 'os.popen', 'os.remove', 'os.unlink', 'os.rmdir', 'shutil.', 'rmtree', 'eval(', 'exec(', 'webbrowser']
    for path in SRC:
        src = open(path).read(); nm = os.path.basename(path); hits = [w for w in banned if w in src]
        check(not hits, '%s: no network, subprocess or delete calls %s' % (nm, hits)); check(not re.search(r'https?://|www\.', src), '%s: no web addresses' % nm); check(not re.search(r'/(tmp|home|root|Users)/\w', src), '%s: no private paths' % nm)
    doc = os.path.join(ROOT, 'KIT_MAX.md'); check(os.path.exists(doc) and not re.search(r'/(tmp|home|root|Users)/\w', open(doc).read()), 'KIT_MAX.md exists and has no private paths')


TESTS = [test_defaults_unchanged, test_max_files, test_max_rebuild_matches, test_source_clean]
if __name__ == '__main__':
    for t in TESTS: t()
    print('\n%d failures' % len(_fails)); sys.exit(1 if _fails else 0)
