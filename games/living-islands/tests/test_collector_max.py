"""Tests for the opt-in MAX level of the collector (blender/collector_max.py, ROBOT_MAX.md). Pure python + numpy, no Blender (about 6 minutes: it builds the three default levels and the max level twice over).
Run: python3 games/living-islands/tests/test_collector_max.py        (also works under pytest)
(a) the default outputs are byte-identical: hero, live and far built now have the pinned SHA-256 of the committed GLBs, and the committed files too;
(b) the max GLB loads, has every node the page rotates by name, the same clips, exactly one lens node and nothing named like a mouth or a face;
(c) triangle and size budgets (stated here, MAX_* below);
(d) the max GLB opens with the pure-python GLB reader of tests/test_collector_model.py (struct and json only) and its accessors, texture coordinates, materials and images are sound."""
import hashlib, os, re, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BL = os.path.join(ROOT, 'blender')
sys.path.insert(0, BL); sys.path.insert(0, HERE)
import numpy as np
import collector_model as CM
import test_collector_model as TC          # the repo's pure-python GLB reader (read_glb, read_accessor, jpeg_size, image_bytes, tri_count)

ASSET_DIR = os.path.join(ROOT, 'assets', 'collector')
DOC = os.path.join(ROOT, 'ROBOT_MAX.md')
# the SHA-256 of the committed default levels, taken before the max level existed (commit 05e39b7 ancestors: citylab/cloud-islands)
PINNED = {'collector_hero.glb': '56bc151c0f21f693c3a525e01fdbe6d821a16b65ae59c9e4a8a75a3526fada3e',
          'collector_live.glb': 'ace253b72c77cd7396a5cf7070298cdf17aea00ea202a43dfcd62443bc6e8219',
          'collector_far.glb': '23deeb6ec666a9bbd0a0c35795f20d4975577126c758a07137cc2fa872c4fe28'}
# the budget of the max level (stated here, on purpose): clearly more than hero (18,268 triangles), and a hard cap
MAX_TRI_MIN = 36000          # at least twice the hero
MAX_TRI_MAX = 60000
MAX_BYTES = 4000000          # under 4 MB
MAX_TEXTURE_PX = 2048
MAX_IMAGES = 9               # three groups of colour, normal and packed occlusion/roughness/metal
NEEDED = TC.NEEDED + ['lens']
CLIPS = TC.CLIPS
NODE_NAMES_REQUIRED = ['arm_base', 'arm_mid', 'arm_tip', 'finger_l', 'finger_r', 'hopper', 'hopper_lid']
CLIPS_REQUIRED = ['arm_unfold', 'arm_stow', 'lid_open']
BAD_NAME = re.compile(r'mouth|face|speech|jaw|tongue|teeth|smile|\blips?\b|nose|cheek|brow_face|talk', re.I)
check = TC.check
_fails = TC._fails
_CACHE = {}

def sha(path): return hashlib.sha256(open(path, 'rb').read()).hexdigest()

def built_default():
    if 'default' not in _CACHE:
        out = tempfile.mkdtemp(prefix='collector_max_test_'); d = {}
        for lod in CM.LODS:
            p = os.path.join(out, CM.out_name(lod, 'rest')); CM.write_glb(p, CM.build(lod, 'rest'), lod, 'rest'); d[lod] = p
        _CACHE['default'] = d
    return _CACHE['default']

def built_max():
    if 'max' not in _CACHE:
        out = tempfile.mkdtemp(prefix='collector_max_test_'); p = os.path.join(out, CM.out_name('max', 'rest')); st = CM.write_glb(p, CM.build('max', 'rest'), 'max', 'rest'); _CACHE['max'] = (p, st)
    return _CACHE['max']

def node_table(g):
    js = g['json']; return {n['name']: n for n in js['nodes']}

# ------------------------------------------------------------------------------------------------- (a) default outputs unchanged
def test_defaults_unchanged():
    check(CM.LODS == ('hero', 'live', 'far'), 'the default levels are still hero, live and far (max is not in LODS)')
    check('max' not in CM.BUDGET and 'max' not in CM.SIZE_KB, 'the committed budgets still list only the three default levels')
    a = CM.parse_args(['--out', 'x']); b = CM.parse_args(['--out', 'x', '--lod', 'all']); c = CM.parse_args(['--out', 'x', '--lod', 'max'])
    check(a.lods == ['hero', 'live', 'far'] and b.lods == ['hero', 'live', 'far'] and c.lods == ['max'], 'the default and --lod all build the three levels only; --lod max builds the max level by name')
    for lod, p in built_default().items():
        name = os.path.basename(p)
        check(sha(p) == PINNED[name], '%s built now is byte-identical to the pinned hash of the committed file (%s)' % (lod, PINNED[name][:12]))
    for name, h in PINNED.items():
        p = os.path.join(ASSET_DIR, name)
        check(os.path.exists(p) and sha(p) == h, 'committed %s still has the pinned hash' % name)
    # a seed through the recipe builder at the default levels is still the committed bytes (the legacy path), and the generic robot builder takes max without touching hero
    import robot_build as RB, robot_recipe as RR
    d = tempfile.mkdtemp(prefix='collector_max_test_'); rec = RR.robot_recipe_for(1); p = os.path.join(d, 's1_live.glb'); RB.write_robot(rec, p, 'live')
    check(sha(p) == PINNED['collector_live.glb'], 'robot_build.write_robot(seed 1, live) is still the committed live GLB')

# ------------------------------------------------------------------------------------------------- (b) the max model: names, clips, one lens, no face
def test_max_nodes_and_clips():
    p, st = built_max(); g = TC.read_glb(p); js = g['json']; names = [n['name'] for n in js['nodes']]
    miss = [n for n in NEEDED if n not in names]
    check(not miss, 'max: every node the page rotates by name is present, and the lens %s' % miss)
    check(all(n in names for n in NODE_NAMES_REQUIRED), 'max: arm_base, arm_mid, arm_tip, finger_l, finger_r, hopper, hopper_lid are present')
    check(len(set(names)) == len(names), 'max: node names are unique')
    lens = [n for n in names if 'lens' in n.lower()]
    check(lens == ['lens'], 'max: exactly one lens node %s' % lens)
    nt = node_table(g); par = {c: n['name'] for n in js['nodes'] for c in n.get('children', [])}
    ln = nt['lens']; ci = js['nodes'].index(ln)
    check(par.get(ci) == 'head' and 'mesh' in ln, 'max: the lens is a child of the head and has a mesh (it tips with the head)')
    lens_tris = sum(js['accessors'][pr['indices']]['count'] // 3 for pr in js['meshes'][ln['mesh']]['primitives'])
    check(lens_tris >= 800, 'max: the lens assembly is real geometry (%d triangles: housing, o-ring, bezel ring, bolts, shade, glass, cable)' % lens_tris)
    check(not [n for n in names if BAD_NAME.search(n)], 'max: no node is named like a mouth or a face %s' % [n for n in names if BAD_NAME.search(n)])
    check(not [m['name'] for m in js['materials'] if BAD_NAME.search(m['name'])], 'max: no material is named like a mouth or a face')
    # hero has no lens node: the lens belongs to max only
    hp = built_default()['hero']; hg = TC.read_glb(hp); hn = node_table(hg)
    check('lens' not in hn, 'hero: has no lens node (the lens is max-only)')
    # the shared nodes sit where hero puts them (same pivots, same rest rotation), so the page's rotations by name act the same
    same = True
    for k, hnode in hn.items():
        if k not in nt: same = False; continue
        same &= np.allclose(nt[k].get('translation', [0, 0, 0]), hnode.get('translation', [0, 0, 0]), atol=1e-6) and np.allclose(nt[k].get('rotation', [0, 0, 0, 1]), hnode.get('rotation', [0, 0, 0, 1]), atol=1e-6)
    check(same, 'max: every hero node is in the max file with the same translation and rest rotation')
    check(all(k in hn for k in names if k != 'lens'), 'max: no node that hero does not have, except the lens')
    # clips: same names, same node targets, same key times and values as hero
    anim = {a['name']: a for a in js.get('animations', [])}; hanim = {a['name']: a for a in hg['json'].get('animations', [])}
    check(all(c in anim for c in CLIPS_REQUIRED) and sorted(anim) == sorted(hanim) and all(c in anim for c in CLIPS), 'max: the clips arm_unfold, arm_stow and lid_open are there, and the clip set is the hero set %s' % sorted(anim))
    def clip_data(gg, a):
        out = []
        for ch in a['channels']:
            sm = a['samplers'][ch['sampler']]; out.append((gg['json']['nodes'][ch['target']['node']]['name'], ch['target']['path'], sm['interpolation'], TC.read_accessor(gg, sm['input']).copy(), TC.read_accessor(gg, sm['output']).copy()))
        return out
    ok = True
    for c in hanim:
        A = clip_data(g, anim[c]); B = clip_data(hg, hanim[c]); ok &= len(A) == len(B) and all(x[:3] == y[:3] and np.array_equal(x[3], y[3]) and np.array_equal(x[4], y[4]) for x, y in zip(A, B))
    check(ok, 'max: every clip has the same channels, key times and values as hero (clip data is unchanged)')
    ax = [nt[n]['extras']['axes'] for n in ('arm_base', 'arm_mid', 'arm_tip', 'finger_l', 'finger_r', 'hopper_lid')]
    check(all(a.get('axis') for a in ax), 'max: the joints carry their axis and range notes')

# ------------------------------------------------------------------------------------------------- (c) budgets
def test_max_budgets():
    p, st = built_max(); g = TC.read_glb(p); tris = TC.tri_count(g); hero_tris = TC.tri_count(TC.read_glb(built_default()['hero']))
    print('MAX_TRIANGLES', tris, 'HERO_TRIANGLES', hero_tris, 'MAX_BYTES', g['size'], 'IMAGE_BYTES', st['image_bytes'])
    check(MAX_TRI_MIN <= tris <= MAX_TRI_MAX, 'max: %d triangles inside the budget %d to %d' % (tris, MAX_TRI_MIN, MAX_TRI_MAX))
    check(tris >= 2 * hero_tris, 'max: at least twice the hero triangles (%d against %d, %.2fx)' % (tris, hero_tris, tris / float(hero_tris)))
    check(g['size'] < MAX_BYTES, 'max: GLB is %.2f MB, under the hard cap of %.1f MB' % (g['size'] / 1e6, MAX_BYTES / 1e6))
    check(st['triangles'] == tris, 'max: the writer reports the same triangle count as the file holds')
    cp = os.path.join(ASSET_DIR, 'collector_max.glb')
    check(os.path.exists(cp) and sha(cp) == sha(p), 'max: the committed assets/collector/collector_max.glb is exactly what the builder writes now (deterministic, %d bytes)' % (os.path.getsize(cp) if os.path.exists(cp) else 0))
    js = g['json']; imgs = js.get('images', [])
    check(len(imgs) == MAX_IMAGES, 'max: %d embedded images' % len(imgs))
    sizes = {im['name']: TC.jpeg_size(TC.image_bytes(g, i)) for i, im in enumerate(imgs)}
    check(all(v is not None and v[2] == 3 for v in sizes.values()), 'max: every image is a three-channel JPEG %s' % {k: v[:2] for k, v in sizes.items() if v})
    check(sizes['collector_body_color'][:2] == (2048, 2048) and sizes['collector_metal_color'][:2] == (2048, 2048), 'max: the body and metal colour atlases are 2048 px')
    check(all(max(v[:2]) <= MAX_TEXTURE_PX for v in sizes.values()), 'max: no texture larger than %d px' % MAX_TEXTURE_PX)
    check(all(sizes['collector_%s_normal' % k] and sizes['collector_%s_orm' % k] for k in ('body', 'metal', 'glass')), 'max: every group has a normal map and a packed occlusion/roughness/metal map')
    check(max(v[0] for v in sizes.values()) == 2 * 1024, 'max: the atlas is twice the hero atlas (2048 against 1024)')
    # per-node: no node explodes
    per = st['per_node']; check(max(per.values()) < 12000, 'max: the biggest node holds %d triangles (%s)' % (max(per.values()), max(per, key=per.get)))

# ------------------------------------------------------------------------------------------------- (d) the pure-python reader opens it
def test_max_reader():
    p, st = built_max(); g = TC.read_glb(p); js = g['json']
    check(g['magic'] == b'glTF' and g['version'] == 2 and g['total'] == g['size'] and g['jtype'] == b'JSON' and g['btype'] == b'BIN\x00', 'max: glTF 2.0 container read with struct and json only, lengths agree')
    check(js['buffers'][0]['byteLength'] <= len(g['bin']), 'max: the binary chunk holds the buffer')
    check(not any('uri' in b for b in js.get('buffers', [])) and not any('uri' in i for i in js.get('images', [])), 'max: no external uris')
    check(not any(x in g['raw'] for x in (b'/home', b'/tmp/', b'/root', b'/Users', b'C:\\', b'scratchpad', b'claude')), 'max: no private paths in the file')
    check(set(js.get('extensionsUsed', [])) <= {'KHR_materials_emissive_strength'} and not js.get('extensionsRequired'), 'max: only standard glTF 2.0 (and KHR_materials_emissive_strength)')
    check(all(pr.get('mode', 4) == 4 for m in js['meshes'] for pr in m['primitives']), 'max: triangle lists only')
    ok = True; nbad = 0; idx_ok = True
    for m in js['meshes']:
        for pr in m['primitives']:
            at = pr['attributes']; n = js['accessors'][at['POSITION']]['count']
            ok &= all(js['accessors'][a]['count'] == n for a in at.values()) and js['accessors'][pr['indices']]['count'] % 3 == 0
            ix = TC.read_accessor(g, pr['indices'])[:, 0]; idx_ok &= int(ix.max()) < n
            nn = TC.read_accessor(g, at['NORMAL']); nbad += int((np.abs(np.linalg.norm(nn, axis=1) - 1.0) > 0.02).sum())
    check(ok and idx_ok, 'max: every primitive has whole triangles, matching attribute counts and indices in range')
    check(nbad <= 4, 'max: the normals are unit vectors (%d degenerate ones; the hero has the same 2 at the pole of each shell half; a bad strip would show up here)' % nbad)
    uvs = np.concatenate([TC.read_accessor(g, pr['attributes']['TEXCOORD_0']).astype(float) / 65535.0 for m in js['meshes'] for pr in m['primitives'] if 'TEXCOORD_0' in pr['attributes']])
    check(uvs.min() >= 0 and uvs.max() <= 1 and uvs.std(0).min() > 0.12, 'max: texture coordinates are inside 0..1 and spread over the atlas (std %.2f %.2f)' % tuple(uvs.std(0)))
    tm = [m for m in js['materials'] if m['name'] not in ('Lamp', 'Glow')]
    check(len(tm) == 3 and all('normalTexture' in m and 'occlusionTexture' in m and 'baseColorTexture' in m['pbrMetallicRoughness'] and m['occlusionTexture']['index'] == m['pbrMetallicRoughness']['metallicRoughnessTexture']['index'] for m in tm),
          'max: three textured materials, each with colour, normal and packed occlusion/roughness/metal maps')
    em = sorted(m['name'] for m in js['materials'] if any(m.get('emissiveFactor', [0, 0, 0])))
    check(em == ['Glow', 'Lamp'], 'max: the only emissive materials are the lamp and the visor glow strip %s' % em)
    # the lens does not use an emissive material (the only light on the machine is the lamp)
    li = [i for i, m in enumerate(js['materials']) if m['name'] in ('Lamp', 'Glow')]
    lens_mats = {pr.get('material') for pr in js['meshes'][node_table(g)['lens']['mesh']]['primitives']}
    check(not (lens_mats & set(li)), 'max: the lens glass is not emissive')
    # the bounding box is the machine: still about a metre long and 0.6 m tall at rest
    lo, hi = TC.world_bbox(g)
    check(0.95 < hi[2] - lo[2] < 1.25 and 0.4 < hi[1] - lo[1] < 0.75, 'max: the machine is still dog-sized (%.2f m long, %.2f m tall)' % (hi[2] - lo[2], hi[1] - lo[1]))
    ex = js['scenes'][0]['extras']
    check(ex['lod'] == 'max' and ex['triangles'] == TC.tri_count(g) and set(CLIPS) <= set(ex['clips']), 'max: scene extras name the level, the triangle count and the clips')

def test_max_recipe_seed():
    """a recipe seed through the generic robot builder at max: loads, keeps the page names and gets one lens (the same function as the legacy seed)"""
    import robot_build as RB, robot_recipe as RR
    d = tempfile.mkdtemp(prefix='collector_max_test_'); rec = RR.robot_recipe_for(3)
    # build the node dict only (the full bake is covered by the legacy seed above); wheels or tracks, the node names and one lens must be there
    with RB.applied(rec):
        nodes = RB.build_robot(rec, 'max'); names = list(nodes)
        check(all(n in names for n in ('arm_base', 'arm_mid', 'arm_tip', 'finger_l', 'finger_r', 'hopper', 'hopper_lid', 'lens')), 'recipe seed 3 at max: the page names and the lens are in the node dict')
        check([n for n in names if 'lens' in n.lower()] == ['lens'], 'recipe seed 3 at max: exactly one lens node')
        tris = sum(sum(max(len(q) - 2, 0) for q in fs) for nd in nodes.values() for (_, (vs, fs, _)) in nd.b.buckets.items())
        hero = RB.build_robot(rec, 'hero'); ht = sum(sum(max(len(q) - 2, 0) for q in fs) for nd in hero.values() for (_, (vs, fs, _)) in nd.b.buckets.items())
        check(tris > 1.8 * ht, 'recipe seed 3 at max: %d triangles of parts against %d at hero' % (tris, ht))
        check('lens' not in hero, 'recipe seed 3 at hero: no lens node (default build unchanged)')

# ------------------------------------------------------------------------------------------------- source, doc
def test_source_and_doc():
    paths = [os.path.join(BL, f) for f in ('collector_max.py', 'robot_preview.py', 'collector_model.py', 'collector_tex.py', 'robot_build.py')]
    banned = ['import requests', 'import urllib', 'urllib.', 'import socket', 'import http', 'http.client', 'import subprocess', 'subprocess.', 'os.system', 'os.popen', 'os.remove', 'os.unlink', 'os.rmdir', 'shutil.', 'rmtree', 'eval(', 'exec(', 'ftplib', 'smtplib', 'webbrowser']
    for p in paths:
        src = open(p).read(); nm = os.path.basename(p)
        check(not [w for w in banned if w in src], '%s: no network, subprocess or delete calls' % nm)
        check(not re.search(r'https?://|www\.', src), '%s: no web addresses' % nm)
        check(not re.search(r'/(tmp|home|root|Users)/\w', src), '%s: no private or absolute paths' % nm)
    check(os.path.exists(DOC), 'ROBOT_MAX.md exists')
    if os.path.exists(DOC):
        doc = open(DOC).read()
        check(not re.search(r'/(tmp|home|root|Users)/\w', doc), 'ROBOT_MAX.md has no private paths')
        check(all(w in doc for w in ('NOT proven', 'lazy', 'Max', 'hero', 'MAX_BYTES')), 'ROBOT_MAX.md states the budgets, the tier mapping, lazy loading and what is not proven')

TESTS = [test_source_and_doc, test_defaults_unchanged, test_max_nodes_and_clips, test_max_budgets, test_max_reader, test_max_recipe_seed]
if __name__ == '__main__':
    for t in TESTS: t()
    print('\n%d failures' % len(_fails)); sys.exit(1 if _fails else 0)
