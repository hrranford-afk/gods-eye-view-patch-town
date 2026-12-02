"""Tests for the opt-in MAX level of the dinghy and the wreck (blender/boat_max.py, blender/boat_tex_max.py, boat_model.py --lod max, BOAT_MAX.md). Pure python + numpy, no Blender (about 3 minutes).
Run: python3 games/living-islands/tests/test_boat_max.py        (also works under pytest)
(a) the default outputs are byte-identical: all twelve hero, live and far boat GLBs built now, and the committed files, have the pinned SHA-256 (taken before the max level existed); building the max level first does not disturb them;
(b) the max GLBs load, keep every node the page looks up by name (islands_look.html: hullmask, waterline, oar_l, oar_r, the pose clips), every node of hero in the same place, the same clips, one body, no lettering-like names;
(c) triangle and size budgets (stated here, MAX_* below), the 2048 px atlases, the hull size (same as hero within 6 cm, so floating, berth depth and load capacity do not change);
(d) the pure-python GLB reader of tests/test_boat_model.py (struct and json only) opens them and the accessors, normals, texture coordinates and materials are sound;
(e) the source has no network or delete calls, the note exists and states the budgets, the tier mapping, lazy loading and what is not proven."""
import hashlib, os, re, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BL = os.path.join(ROOT, 'blender')
sys.path.insert(0, BL); sys.path.insert(0, HERE)
import numpy as np
import boat_model as BM
import boat_tex as BT
import test_boat_model as TB          # the repo's pure-python GLB reader (read_glb, tri_count, bbox, jpeg_size, image_bytes)

ASSET_DIR = os.path.join(ROOT, 'assets', 'boats')
DOC = os.path.join(ROOT, 'BOAT_MAX.md')
PAGE = os.path.join(ROOT, 'islands_look.html')
# SHA-256 of the committed default levels, taken from origin/citylab/cloud-islands before the max level existed
PINNED = {
    'boat_dinghy_far.glb': '584aa5d96f77479dab3ca09bbd28cdb46cf20ce760b19ec6ff1fdf70158d62d8', 'boat_dinghy_hero.glb': 'ac7b34281850208caa2220e10567beaf7151f3929fea07beec8ed577ff841038', 'boat_dinghy_live.glb': 'a04fede543d2edb6a965ae4a783537055e92a4ae7f7b1c232ba0f55b8cd776f2',
    'boat_sailer_far.glb': '83b669aa8240719381fdabb922754691086be83500182f083705ba315fde80fe', 'boat_sailer_hero.glb': 'ddcba5d06fdb1ab58077fbb648315f7c695bdeee9018db5452b44c0fe27e723e', 'boat_sailer_live.glb': 'be1d57d0e43d427f3a0f2a0ea3289f7f236901d7d9caf52d8f4e120af4855069',
    'boat_work_far.glb': '4861ba500d4f6be6983060004bbff480dad5b43cc6659a78b98a39b163797494', 'boat_work_hero.glb': 'bda97db2703158d93a4e977bc818f2bcbb1f4e719f56bedd406b727890ef5fd0', 'boat_work_live.glb': '43ff0f6cec10e925865d89aaccd10445b07b067af01957c2c47773e020b52601',
    'boat_wreck_far.glb': 'a66a67b37eee69835ccc387dfd6734c8d64363b5744ff490914ec2c26a6b6df6', 'boat_wreck_hero.glb': '5d8d5e76c62c3425331e5a73144583296e1d6ac3179d0716c5133a3397b4e4bb', 'boat_wreck_live.glb': 'd5181bc13a912291c45580fd4432abe1f4fc9e011b79eaa6ea161e9d303f65cd',
}
MAXED = ('dinghy', 'wreck')
# the budget of the max level (stated here, on purpose): clearly more than hero (about 16,000 triangles), and a hard cap
MAX_TRI_MIN = 40000          # at least twice the hero
MAX_TRI_MAX = 110000
MAX_BYTES = 4000000          # under 4 MB per boat
MAX_TEXTURE_PX = 2048
MAX_IMAGES = 3               # colour, normal, packed occlusion/roughness/metal
# node names the page looks up on a boat (islands_look.html, boat kit section: nodes[...] and getObjectByName by name) and the clips it reads
PAGE_NODES = ['hullmask', 'waterline', 'oar_l', 'oar_r']
PAGE_CLIPS = ['pose_rest', 'pose_sailing', 'pose_rowing', 'pose_beached', 'pose_working']
BAD_NAME = re.compile(r'text|letter|label|font|glyph|caption|sign(?!al)|logo|alphabet|word|title|name|number|digit|mouth|face|speech|jaw|tongue|teeth|smile|\blips?\b|nose|cheek|talk', re.I)
check = TB.check
_fails = TB._fails
_CACHE = {}


def sha(path): return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def built_max():
    if 'max' not in _CACHE:
        out = tempfile.mkdtemp(prefix='boat_max_test_'); d = {}
        for b in MAXED:
            p = os.path.join(out, BM.out_name(b, 'max')); st = BM.write_glb(p, b, 'max'); d[b] = (p, st)
        _CACHE['max'] = d
    return _CACHE['max']


def built_default():
    if 'default' not in _CACHE:
        out = tempfile.mkdtemp(prefix='boat_max_def_'); d = {}
        for b in BM.BOATS:
            for lod in BM.LODS:
                p = os.path.join(out, BM.out_name(b, lod)); BM.write_glb(p, b, lod); d[(b, lod)] = p
        _CACHE['default'] = d
    return _CACHE['default']


def node_table(g): return {n['name']: n for n in g['json']['nodes']}


# ------------------------------------------------------------------------------------------------- (a) default outputs unchanged
def test_defaults_unchanged():
    built_max()                                                           # build max FIRST: the max layout must not leak into the default builds that follow
    check(BM.LODS == ('hero', 'live', 'far') and BM.MAX_LOD == 'max' and 'max' not in BM.LODS, 'the default levels are still hero, live and far (max is not in LODS)')
    check(BT.H0 == 1152 and BT.W0 == 1024 and 'endgrain' not in BT.SW and 'barnacle' not in BT.SW, 'after a max build the default atlas layout is restored (H0 %d, %d swatches)' % (BT.H0, len(BT.SW)))
    a = BM.parse_args(['--out', 'x']); b = BM.parse_args(['--out', 'x', '--lod', 'all']); c = BM.parse_args(['--out', 'x', '--lod', 'max'])
    check(a.lods == ['hero', 'live', 'far'] and b.lods == ['hero', 'live', 'far'] and c.lods == ['max'] and c.boats == ['dinghy', 'wreck'], 'the default command and --lod all build the three levels only; --lod max builds the max level of the dinghy and the wreck')
    for (bt, lod), p in sorted(built_default().items()):
        name = os.path.basename(p); check(sha(p) == PINNED[name], '%s built now is byte-identical to the pinned hash (%s)' % (name, PINNED[name][:12]))
    for name, h in sorted(PINNED.items()):
        p = os.path.join(ASSET_DIR, name); check(os.path.exists(p) and sha(p) == h, 'committed %s still has the pinned hash' % name)
    rp = os.path.join(ASSET_DIR, 'boat_report.json'); check(os.path.exists(rp) and 'max' not in open(rp).read(), 'boat_report.json (the default levels) does not mention the max level; its numbers live in boat_max_report.json')
    check(not any('mx' in BM.QL[l] for l in BM.LODS) and BM.QL['max'].get('mx'), 'only the max level sets the gating flag that the hooks in boat_model.py test')


# ------------------------------------------------------------------------------------------------- (b) the max models: names, clips, one body, no lettering
def test_max_nodes_and_clips():
    page = open(PAGE).read()
    check(all(("'%s'" % n in page or '.%s' % n in page or '"%s"' % n in page or n in page) for n in PAGE_NODES), 'islands_look.html does mention the node names the test requires %s' % PAGE_NODES)
    check(all(c in page for c in PAGE_CLIPS), 'islands_look.html does read the pose clips %s' % PAGE_CLIPS)
    for b in MAXED:
        p, st = built_max()[b]; g = TB.read_glb(p); js = g['json']; names = [n['name'] for n in js['nodes']]; nt = node_table(g); tag = '%s max' % b
        miss = [n for n in TB.NEEDED[b] + PAGE_NODES if n not in names]; check(not miss, '%s: every node the page looks up is present %s' % (tag, miss))
        check(len(set(names)) == len(names), '%s: node names are unique' % tag)
        hp = built_default()[(b, 'hero')]; hg = TB.read_glb(hp); hn = node_table(hg)
        check(all(k in nt for k in hn), '%s: every hero node is in the max file (%d hero, %d max nodes)' % (tag, len(hn), len(nt)))
        extra = sorted(set(nt) - set(hn)); check(extra == (['motor'] if b == 'dinghy' else []), '%s: the only added node is the motor (dinghy only) %s' % (tag, extra))
        same = True
        for k, hnode in hn.items():
            same &= np.allclose(nt[k].get('translation', [0, 0, 0]), hnode.get('translation', [0, 0, 0]), atol=1e-6) and np.allclose(nt[k].get('rotation', [0, 0, 0, 1]), hnode.get('rotation', [0, 0, 0, 1]), atol=1e-6) and nt[k].get('scale') == hnode.get('scale')
        check(same, '%s: every hero node has the same translation, rest rotation and scale (pivots unchanged)' % tag)
        par = {c: js['nodes'][i]['name'] for i, n in enumerate(js['nodes']) for c in n.get('children', [])}; hpar = {c: hg['json']['nodes'][i]['name'] for i, n in enumerate(hg['json']['nodes']) for c in n.get('children', [])}
        check({nt[js['nodes'][c]['name']]['name']: v for c, v in par.items() if js['nodes'][c]['name'] in hn} == {hg['json']['nodes'][c]['name']: v for c, v in hpar.items()}, '%s: the node tree (parents) of the hero nodes is unchanged' % tag)
        roots = [n['name'] for i, n in enumerate(js['nodes']) if i not in par]; check(roots == ['boat'], '%s: one body, one root node %s' % (tag, roots))
        check(sum(1 for n in names if n == 'hull') == 1 and [n for n in names if n.startswith('seat_')] == [n for n in hn if n.startswith('seat_')], '%s: one hull node, the same seat markers as hero' % tag)
        seats = [n for n in js['nodes'] if n['name'].startswith('seat_')]; check(seats and all('mesh' not in n for n in seats), '%s: seats are still empty markers' % tag)
        bad = [n for n in names if BAD_NAME.search(n)] + [m['name'] for m in js['materials'] if BAD_NAME.search(m['name'])] + [i.get('name', '') for i in js['images'] if BAD_NAME.search(i.get('name', ''))]
        check(not bad, '%s: no node, material or image named like lettering or a face %s' % (tag, bad))
        # clips: same names, same node targets, same key times and values as hero
        anim = {a['name']: a for a in js.get('animations', [])}; hanim = {a['name']: a for a in hg['json'].get('animations', [])}
        check(sorted(anim) == sorted(hanim) and all(c in anim for c in ('pose_rest', 'pose_rowing', 'pose_beached', 'row')), '%s: same clip set as hero %s' % (tag, sorted(anim)))
        def clip_data(gg, a):
            out = []
            for ch in a['channels']:
                sm = a['samplers'][ch['sampler']]; out.append((gg['json']['nodes'][ch['target']['node']]['name'], ch['target']['path'], sm['interpolation'], TB_acc(gg, sm['input']).copy(), TB_acc(gg, sm['output']).copy()))
            return out
        ok = True
        for c in hanim:
            A = clip_data(g, anim[c]); B = clip_data(hg, hanim[c]); ok &= len(A) == len(B) and all(x[:3] == y[:3] and np.array_equal(x[3], y[3]) and np.array_equal(x[4], y[4]) for x, y in zip(A, B))
        check(ok, '%s: every clip has the same channels, key times and values as hero' % tag)
        ex = js['scenes'][0]['extras']; hx = hg['json']['scenes'][0]['extras']
        check(ex['lod'] == 'max' and ex['poses'] == hx['poses'] and ex['draft_m'] == hx['draft_m'] and ex['freeboard_m'] == hx['freeboard_m'] and ex['beam_m'] == hx['beam_m'] and ex['length_m'] == hx['length_m'], '%s: scene extras (poses, draft, freeboard, beam, length) are the hero values' % tag)
        mi = {m['name']: i for i, m in enumerate(js['materials'])}; check('HullMask' in mi and js['materials'][mi['HullMask']]['extras'].get('depthOnly'), '%s: HullMask material still flagged depthOnly' % tag)
        hm = nt['hullmask']; check('mesh' in hm and all(pr['material'] == mi['HullMask'] for pr in js['meshes'][hm['mesh']]['primitives']), '%s: hullmask node uses only HullMask' % tag)
    p, st = built_max()['dinghy']; g = TB.read_glb(p); nt = node_table(g)
    check(nt['motor'].get('scale') == [0.001] * 3 and 'mesh' in nt['motor'], 'dinghy max: the motor node has a mesh and is hidden by scale 0.001 (a page shows it by setting the scale to 1)')
    check('motor' not in node_table(TB.read_glb(built_max()['wreck'][0])), 'wreck max: no motor')


def TB_acc(g, i):
    js = g['json']; a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; dt = {5120: np.int8, 5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]
    stride = v.get('byteStride')
    if stride and stride != n * np.dtype(dt).itemsize:
        raw = np.frombuffer(g['bin'], np.uint8, count=a['count'] * stride, offset=v['byteOffset'] + a.get('byteOffset', 0)).reshape(a['count'], stride)[:, :n * np.dtype(dt).itemsize]
        arr = np.ascontiguousarray(raw).view(dt).reshape(a['count'], n)
    else: arr = np.frombuffer(g['bin'], dt, count=a['count'] * n, offset=v['byteOffset'] + a.get('byteOffset', 0)).reshape(a['count'], n)
    if a.get('normalized'): arr = arr.astype(np.float32) / (np.iinfo(dt).max if np.issubdtype(dt, np.integer) else 1.0)
    return arr


# ------------------------------------------------------------------------------------------------- (c) budgets and size
def test_max_budgets():
    for b in MAXED:
        p, st = built_max()[b]; g = TB.read_glb(p); js = g['json']; LID = ('hullmask', 'waterline'); tris = TB.tri_count(g, skip=LID); htr = TB.tri_count(TB.read_glb(built_default()[(b, 'hero')]), skip=LID); tag = '%s max' % b   # the depth lid and the waterline band are not counted (as in the reports); tag = '%s max' % b
        print('MAX_TRIANGLES', b, tris, 'HERO_TRIANGLES', htr, 'MAX_BYTES', g['size'])
        check(MAX_TRI_MIN <= tris <= MAX_TRI_MAX, '%s: %d triangles inside the budget %d to %d' % (tag, tris, MAX_TRI_MIN, MAX_TRI_MAX))
        check(tris >= 2 * htr, '%s: at least twice the hero triangles (%d against %d, %.2fx)' % (tag, tris, htr, tris / float(htr)))
        check(g['size'] < MAX_BYTES, '%s: GLB is %.2f MB, under the hard cap of %.1f MB (MAX_BYTES)' % (tag, g['size'] / 1e6, MAX_BYTES / 1e6))
        check(st['triangles'] == tris, '%s: the writer reports the same triangle count as the file holds' % tag)
        cp = os.path.join(ASSET_DIR, BM.out_name(b, 'max')); check(os.path.exists(cp) and sha(cp) == sha(p), '%s: the committed assets/boats/%s is exactly what the builder writes now (deterministic, %d bytes)' % (tag, BM.out_name(b, 'max'), os.path.getsize(cp) if os.path.exists(cp) else 0))
        imgs = js.get('images', []); check(len(imgs) == MAX_IMAGES, '%s: %d embedded images (colour, normal, orm)' % (tag, len(imgs)))
        sizes = [TB.jpeg_size(TB.image_bytes(g, i)) for i in range(len(imgs))]
        check(all(s is not None and s[2] == 3 for s in sizes), '%s: every image is a three-channel JPEG %s' % (tag, [s[:2] for s in sizes if s]))
        check(all(s[:2] == (MAX_TEXTURE_PX, MAX_TEXTURE_PX) for s in sizes), '%s: colour, normal and packed maps are all %d px (hero: 1024 x 1152 colour, half size for the others)' % (tag, MAX_TEXTURE_PX))
        check(max(st['per_node'].values()) < 80000, '%s: the biggest node holds %d triangles (%s)' % (tag, max(st['per_node'].values()), max(st['per_node'], key=st['per_node'].get)))
        # size: the same hull as hero so floating physics, berth depth and load capacity do not change
        lo, hi = TB.bbox(g); hlo, hhi = TB.bbox(TB.read_glb(built_default()[(b, 'hero')]))
        check(np.all(np.abs((hi - lo) - (hhi - hlo)) < 0.06) and np.all(np.abs(lo - hlo) < 0.06), '%s: the hull box is the hero box within 6 cm (%s against %s)' % (tag, np.round(hi - lo, 3), np.round(hhi - hlo, 3)))
        boat_len, beam = TB.DIMS[b]; check(abs((hi[2] - lo[2]) - boat_len) < 0.35 and abs((hi[0] - lo[0]) - beam) < 0.2 and -0.6 < lo[1] < -0.1, '%s: still a %.1f m by %.2f m hull with the keel below the waterline' % (tag, boat_len, beam))
    dg = TB.read_glb(built_max()['dinghy'][0]); wg = TB.read_glb(built_max()['wreck'][0])
    check(dg['json']['scenes'][0]['extras']['draft_m'] == BM.SPECS['dinghy']['draft'] and wg['json']['scenes'][0]['extras']['freeboard_m'] == BM.SPECS['wreck']['fb'], 'the draft and freeboard (floating physics) are the SPECS values')


# ------------------------------------------------------------------------------------------------- (d) the pure-python reader opens them
def test_max_reader():
    for b in MAXED:
        p, st = built_max()[b]; g = TB.read_glb(p); js = g['json']; tag = '%s max' % b
        check(g['magic'] == b'glTF' and g['version'] == 2 and g['total'] == g['size'] and g['jtype'] == b'JSON' and g['btype'] == b'BIN\x00', '%s: glTF 2.0 container read with struct and json only, lengths agree' % tag)
        check(not any('uri' in x for x in js.get('buffers', [])) and not any('uri' in i for i in js.get('images', [])), '%s: no external uris' % tag)
        check(not any(x in g['raw'] for x in (b'/home', b'/tmp/', b'/root', b'/Users', b'C:\\', b'scratchpad', b'claude')), '%s: no private paths in the file' % tag)
        check(not js.get('extensionsRequired') and not js.get('extensionsUsed'), '%s: standard glTF 2.0 only' % tag)
        check(all(pr.get('mode', 4) == 4 for m in js['meshes'] for pr in m['primitives']), '%s: triangle lists only' % tag)
        ok = True; idx_ok = True; nbad = 0
        for m in js['meshes']:
            for pr in m['primitives']:
                at = pr['attributes']; n = js['accessors'][at['POSITION']]['count']
                ok &= all(js['accessors'][a]['count'] == n for a in at.values()) and js['accessors'][pr['indices']]['count'] % 3 == 0
                ix = TB_acc(g, pr['indices'])[:, 0]; idx_ok &= int(ix.max()) < n
                nn = TB_acc(g, at['NORMAL']).astype(float); nbad += int((np.abs(np.linalg.norm(nn, axis=1) - 1.0) > 0.03).sum())
        check(ok and idx_ok, '%s: every primitive has whole triangles, matching attribute counts and indices in range' % tag)
        check(nbad <= 0.002 * st['vertices'], '%s: the normals are unit vectors (%d of %d vertices off by more than 0.03)' % (tag, nbad, st['vertices']))
        P = np.concatenate([TB_acc(g, pr['attributes']['POSITION']) for m in js['meshes'] for pr in m['primitives']]); check(np.isfinite(P).all(), '%s: finite vertex data' % tag)
        uvs = np.concatenate([TB_acc(g, pr['attributes']['TEXCOORD_0']).astype(float) for m in js['meshes'] for pr in m['primitives'] if 'TEXCOORD_0' in pr['attributes']])
        check(uvs.min() >= 0 and uvs.max() <= 1 and uvs.std(0).min() > 0.1, '%s: texture coordinates are inside 0..1 and spread over the atlas (std %.2f %.2f)' % ((tag,) + tuple(uvs.std(0))))
        tm = [m for m in js['materials'] if m['name'] in ('Boat', 'BoatTwo')]
        check(len(tm) == 2 and all('normalTexture' in m and 'occlusionTexture' in m and 'baseColorTexture' in m['pbrMetallicRoughness'] and m['occlusionTexture']['index'] == m['pbrMetallicRoughness']['metallicRoughnessTexture']['index'] for m in tm), '%s: two textured materials, each with colour, normal and packed occlusion/roughness/metal maps' % tag)
        check(not any(any(m.get('emissiveFactor', [0, 0, 0])) for m in js['materials']), '%s: nothing glows (no emissive material)' % tag)
        ex = js['scenes'][0]['extras']; check(ex['lod'] == 'max' and ex['triangles'] == TB.tri_count(g, skip=('hullmask', 'waterline')) , '%s: scene extras name the level and the triangle count (the depth lid and the waterline band are not counted, as for hero)' % tag)


def test_max_parts_present():
    """the modelled parts exist as geometry: many more triangles in the hull and the oars than hero, and the specific extras (counts of heads, strands, parts)"""
    for b in MAXED:
        st = built_max()[b][1]; hst = BM.write_glb(os.path.join(tempfile.mkdtemp(prefix='boat_max_h_'), 'h.glb'), b, 'hero')
        check(st['per_node']['hull'] > 3 * hst['per_node']['hull'], '%s max: hull %d triangles against %d at hero' % (b, st['per_node']['hull'], hst['per_node']['hull']))
        check(st['per_node']['oar_l'] > 5 * hst['per_node']['oar_l'] and st['per_node']['oar_r'] > 3 * hst['per_node']['oar_r'], '%s max: oars %d / %d triangles against %d at hero (sleeves, stitches, rope button, copper tip band)' % (b, st['per_node']['oar_l'], st['per_node']['oar_r'], hst['per_node']['oar_l']))
    check(built_max()['dinghy'][1]['per_node'].get('motor', 0) > 1500, 'dinghy max: the outboard is real geometry (%d triangles: lofted cowl, leg, gearcase, prop, clamps, tiller)' % built_max()['dinghy'][1]['per_node'].get('motor', 0))
    nodes, H, ex = BM.build('dinghy', 'max'); ch = nodes['hull'].part.ch
    mats = {}
    for c in ch: mats[c[0]] = mats.get(c[0], 0) + len(c[4])
    check(mats.get('Boat', 0) > 40000, 'dinghy max: the planking, nails, strands and fittings add %d triangles on the single-sided material' % mats.get('Boat', 0))
    nodes, H, ex = BM.build('wreck', 'max'); hulltris = nodes['hull'].part.tris(); check(hulltris > 3 * 15000 / 4, 'wreck max: torn ends, moss, anchor and chain are in the hull node (%d triangles)' % hulltris)


# ------------------------------------------------------------------------------------------------- (e) source, doc
def test_source_and_doc():
    paths = [os.path.join(BL, f) for f in ('boat_max.py', 'boat_tex_max.py', 'boat_preview.py', 'boat_model.py')]
    banned = ['import requests', 'import urllib', 'urllib.', 'import socket', 'import http', 'http.client', 'import subprocess', 'subprocess.', 'os.system', 'os.popen', 'os.remove', 'os.unlink', 'os.rmdir', 'shutil.', 'rmtree', 'eval(', 'exec(', 'ftplib', 'smtplib', 'webbrowser']
    for p in paths:
        src = open(p).read(); nm = os.path.basename(p)
        check(not [w for w in banned if w in src], '%s: no network, subprocess or delete calls' % nm)
        check(not re.search(r'https?://|www\.', src), '%s: no web addresses' % nm)
        check(not re.search(r'/(tmp|home|root|Users)/\w', src), '%s: no private or absolute paths' % nm)
    check(os.path.exists(DOC), 'BOAT_MAX.md exists')
    if os.path.exists(DOC):
        doc = open(DOC).read()
        check(not re.search(r'/(tmp|home|root|Users)/\w', doc), 'BOAT_MAX.md has no private paths')
        check(all(w in doc for w in ('NOT proven', 'lazy', 'Max', 'hero', 'MAX_BYTES', 'live', 'one at a time')), 'BOAT_MAX.md states the budgets, the tier mapping, lazy loading and what is not proven')


TESTS = [test_source_and_doc, test_defaults_unchanged, test_max_nodes_and_clips, test_max_budgets, test_max_reader, test_max_parts_present]
if __name__ == '__main__':
    for t in TESTS: t()
    print('\n%d failures' % len(_fails)); sys.exit(1 if _fails else 0)
