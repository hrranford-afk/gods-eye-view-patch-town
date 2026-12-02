"""PICTURES OF THE KIT PIECES WITHOUT BLENDER: a small numpy z-buffer renderer that reads the shipped GLB files (hero or max) and draws them with their own colour, normal and occlusion maps.
Used when the cloud bpy module is not installed (kit_shots.py needs it). It is a check picture, not a final render: one sun, one sky term, no shadows, no reflections, so metal looks matte.
Run:  python3 kit_np_shots.py --hero DIR --max DIR --out DIR [--only sheet,closeups] [--w 640 --h 440]
Writes kit-max-sheet.png (labelled grid: hero above max for each of the eight pieces) and two close-ups (hull plating, rain barrel). Needs numpy and PIL only.
Same camera table as kit_shots.py (glTF coordinates, +Y up, front toward +Z)."""
import os, sys, io, json, struct, math, argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from kit_shots import VIEWS, GROUND, NAMES, PIECES


def read_glb(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; js = json.loads(d[20:20 + jl].decode()); off = 20 + jl; bl = struct.unpack('<I', d[off:off + 4])[0]
    return js, d[off + 8:off + 8 + bl]


def acc(js, buf, i):
    a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]; ct = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5120: np.int8, 5121: np.uint8}[a['componentType']]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; n = a['count']; base = v['byteOffset'] + a.get('byteOffset', 0); stride = v.get('byteStride', np.dtype(ct).itemsize * nc)
    if stride == np.dtype(ct).itemsize * nc: return np.frombuffer(buf, ct, n * nc, base).reshape(n, nc)
    raw = np.frombuffer(buf, np.uint8, n * stride, base).reshape(n, stride); return np.frombuffer(np.ascontiguousarray(raw[:, :np.dtype(ct).itemsize * nc]).tobytes(), ct).reshape(n, nc)


def load(path):
    """world-space triangles with uv and vertex normals, plus the three texture images as float arrays"""
    js, buf = read_glb(path); nodes = js['nodes']; parent = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []): parent[c] = i
    def pos(i):
        p = np.array(nodes[i].get('translation', [0, 0, 0]), float)
        while i in parent: i = parent[i]; p = p + np.array(nodes[i].get('translation', [0, 0, 0]), float)
        return p
    imgs = []
    for im in js.get('images', []):
        v = js['bufferViews'][im['bufferView']]; imgs.append(np.asarray(Image.open(io.BytesIO(buf[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB'), np.float32) / 255.0)
    P = []; N = []; UV = []; F = []; off = 0
    for i, n in enumerate(nodes):
        if 'mesh' not in n or n['name'] == 'footprint': continue
        o = pos(i)
        for pr in js['meshes'][n['mesh']]['primitives']:
            a = pr['attributes']; p = acc(js, buf, a['POSITION']).astype(float) + o; nn = acc(js, buf, a['NORMAL'])[:, :3].astype(float)
            if 'TEXCOORD_0' not in a: continue
            nn = nn / 127.0 if nn.dtype == np.int8 else nn; uv = acc(js, buf, a['TEXCOORD_0']).astype(float) / 65535.0; f = acc(js, buf, pr['indices']).reshape(-1, 3).astype(np.int64) + off
            P.append(p); N.append(nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)); UV.append(uv); F.append(f); off += len(p)
    return np.concatenate(P), np.concatenate(N), np.concatenate(UV), np.concatenate(F), imgs


def lookat(eye, tgt, fov_deg, w, h):
    eye = np.asarray(eye, float); tgt = np.asarray(tgt, float); f = tgt - eye; f /= np.linalg.norm(f); r = np.cross(f, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, f)
    fl = 0.5 * w / math.tan(math.radians(fov_deg) / 2); return eye, f, r, u, fl


def render(path, view, w=640, h=440, ss=2, sun=(30.0, 135.0), ground=None, tex=True):
    P, N, UV, F, imgs = load(path); eye, tgt, lens = view; W, H = w * ss, h * ss
    cam, f, r, u, fl = lookat(eye, tgt, math.degrees(2 * math.atan(18.0 / lens)), W, H)   # lens is a focal length in mm on a 36 mm sensor, as in the Blender views
    # sky and sand (analytic): sky gradient, ground plane by ray intersection with y = 0 (and the sea at its level when given)
    ys, xs = np.mgrid[0:H, 0:W]; dirs = f[None, None] * fl + r[None, None] * (xs - W / 2 + 0.5)[..., None] - u[None, None] * (ys - H / 2 + 0.5)[..., None]; dirs /= np.linalg.norm(dirs, axis=-1, keepdims=True)
    t = np.clip(dirs[..., 1], 0, 1); img = (np.array([0.86, 0.85, 0.80])[None, None] * (1 - t[..., None]) + np.array([0.52, 0.66, 0.84])[None, None] * t[..., None]) ** 1.0
    el, az = math.radians(sun[0]), math.radians(sun[1]); L = np.array([math.cos(el) * math.sin(az), math.sin(el), math.cos(el) * math.cos(az)])
    with np.errstate(divide='ignore', invalid='ignore'):
        tg = -cam[1] / dirs[..., 1]
    hit = (dirs[..., 1] < -1e-4) & (tg > 0); X = cam[0] + dirs[..., 0] * np.where(hit, tg, 0); Z = cam[2] + dirs[..., 2] * np.where(hit, tg, 0)
    rip = 0.5 + 0.5 * np.sin(X * 3.1 + 2.0 * np.sin(Z * 1.7)) * np.sin(Z * 2.3 + X * 0.7); sand = np.array([0.58, 0.52, 0.40]) * (0.9 + 0.12 * rip[..., None])
    fog = np.exp(-np.where(hit, tg, 0) / 60.0)[..., None]; sand = sand * fog + img * (1 - fog); sand = sand * (0.45 + 0.55 * L[1])
    g = ground or {}
    if g.get('slope') or g.get('sea') is not None:
        sea_y = g.get('sea', -0.55); ts = (sea_y - cam[1]) / np.where(dirs[..., 1] < -1e-4, dirs[..., 1], -1e-4); Xs = cam[0] + dirs[..., 0] * ts; wet = hit & (Xs > 0.2 + 3.0)
        sea = np.array([0.10, 0.34, 0.40]) * (0.8 + 0.2 * np.sin(Xs * 2 + Z * 0.7))[..., None]; sand = np.where((Xs > 3.4)[..., None] & hit[..., None], sea, sand)
    img = np.where(hit[..., None], sand, img)
    # project
    rel = P - cam; xc = rel @ r; yc = rel @ u; zc = rel @ f; zc_ = np.maximum(zc, 1e-3)
    sx = W / 2 + fl * xc / zc_; sy = H / 2 - fl * yc / zc_; invw = 1.0 / zc_
    depth = np.full((H, W), 1e9); acc_col = img.copy()
    nl = np.maximum(0.0, N @ L); sky = 0.5 + 0.5 * N[:, 1]
    order = np.arange(len(F))
    albedo_img, nrm_img, orm_img = (imgs + [None, None])[:3] if len(imgs) >= 3 else (imgs[0], None, None)
    TH, TW = albedo_img.shape[:2]
    for k in order:
        a, b, c = F[k]
        if zc[a] < 0.05 or zc[b] < 0.05 or zc[c] < 0.05: continue
        x0 = int(max(0, math.floor(min(sx[a], sx[b], sx[c])))); x1 = int(min(W - 1, math.ceil(max(sx[a], sx[b], sx[c])))); y0 = int(max(0, math.floor(min(sy[a], sy[b], sy[c])))); y1 = int(min(H - 1, math.ceil(max(sy[a], sy[b], sy[c]))))
        if x1 < x0 or y1 < y0: continue
        den = (sy[b] - sy[c]) * (sx[a] - sx[c]) + (sx[c] - sx[b]) * (sy[a] - sy[c])
        if abs(den) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); px = gx.ravel() + 0.5; py = gy.ravel() + 0.5
        w0 = ((sy[b] - sy[c]) * (px - sx[c]) + (sx[c] - sx[b]) * (py - sy[c])) / den; w1 = ((sy[c] - sy[a]) * (px - sx[c]) + (sx[a] - sx[c]) * (py - sy[c])) / den; w2 = 1 - w0 - w1
        m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        if not m.any(): continue
        w0 = w0[m]; w1 = w1[m]; w2 = w2[m]; gxm = gx.ravel()[m]; gym = gy.ravel()[m]
        iw = w0 * invw[a] + w1 * invw[b] + w2 * invw[c]; z = 1.0 / iw; ok = z < depth[gym, gxm]
        if not ok.any(): continue
        w0 = w0[ok]; w1 = w1[ok]; w2 = w2[ok]; gxm = gxm[ok]; gym = gym[ok]; iw = iw[ok]; z = z[ok]
        p0 = w0 * invw[a] / iw; p1 = w1 * invw[b] / iw; p2 = w2 * invw[c] / iw
        uv = p0[:, None] * UV[a] + p1[:, None] * UV[b] + p2[:, None] * UV[c]
        tx = np.clip((uv[:, 0] * TW).astype(int), 0, TW - 1); ty = np.clip((uv[:, 1] * TH).astype(int), 0, TH - 1); col = albedo_img[ty, tx] ** 2.2
        n = p0[:, None] * N[a] + p1[:, None] * N[b] + p2[:, None] * N[c]
        if nrm_img is not None:
            nh, nw = nrm_img.shape[:2]; nm = nrm_img[np.clip((uv[:, 1] * nh).astype(int), 0, nh - 1), np.clip((uv[:, 0] * nw).astype(int), 0, nw - 1)] * 2 - 1
            dP1 = P[b] - P[a]; dP2 = P[c] - P[a]; du1 = (UV[b] - UV[a]) * np.array([nw, nh]); du2 = (UV[c] - UV[a]) * np.array([nw, nh]); dd = du1[0] * du2[1] - du1[1] * du2[0]
            if abs(dd) > 1e-12:
                tR = (dP1 * du2[1] - dP2 * du1[1]) / dd; tD = (dP2 * du1[0] - dP1 * du2[0]) / dd; tR /= max(np.linalg.norm(tR), 1e-9); tD /= max(np.linalg.norm(tD), 1e-9)
                n = n + 1.2 * (nm[:, :1] * tR + nm[:, 1:2] * (-tD))
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        ao = 1.0; met = 0.0
        if orm_img is not None:
            oh, ow = orm_img.shape[:2]; o = orm_img[np.clip((uv[:, 1] * oh).astype(int), 0, oh - 1), np.clip((uv[:, 0] * ow).astype(int), 0, ow - 1)]; ao = o[:, :1]; met = o[:, 2:3]
        dif = np.maximum(0.0, n @ L)[:, None]; skyl = (0.5 + 0.5 * n[:, 1])[:, None]
        lit = col * (1 - 0.6 * met) * (2.6 * dif + 0.9 * skyl * ao) + 0.25 * met * np.array([0.7, 0.75, 0.8])[None] * (0.3 + dif) * ao
        fogk = np.exp(-z / 80.0)[:, None]; lit = lit * fogk + img[gym, gxm] * (1 - fogk)
        depth[gym, gxm] = z; acc_col[gym, gxm] = lit
    out = np.clip(acc_col * 0.9, 0, 1) ** (1 / 2.2); out = out.reshape(h, ss, w, ss, 3).mean((1, 3))
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


def label(im, text, size=14):
    pil = Image.fromarray(im); d = ImageDraw.Draw(pil)
    try: font = ImageFont.load_default(size=size)
    except TypeError: font = ImageFont.load_default()
    tw = d.textlength(text, font=font); d.rectangle([4, 4, 10 + tw, 8 + size + 2], fill=(10, 10, 10)); d.text((7, 6), text, fill=(240, 240, 235), font=font); return np.asarray(pil)


def main(argv=None):
    ap = argparse.ArgumentParser(); ap.add_argument('--hero', required=True); ap.add_argument('--max', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--w', type=int, default=640); ap.add_argument('--h', type=int, default=440); ap.add_argument('--only', default='sheet,closeups'); ap.add_argument('--ss', type=int, default=2)
    ap.add_argument('--pieces', default=','.join(PIECES)); ap.add_argument('--assemble', action='store_true', help='reuse tiles already rendered'); ap.add_argument('--tiles-only', dest='tiles_only', action='store_true'); a = ap.parse_args(argv); os.makedirs(a.out, exist_ok=True); only = a.only.split(','); pieces = a.pieces.split(',')
    cols = []
    if 'sheet' in only:
        for p in pieces:
            v = VIEWS[p]['a']; col = []
            for tag, d in (('HERO', a.hero), ('MAX', a.max)):
                lod = tag.lower(); f = os.path.join(d, 'kit_%s_%s.glb' % (p, lod)); tf = os.path.join(a.out, 'tile_%s_%s.png' % (p, lod))
                if a.assemble and os.path.exists(tf): im = np.asarray(Image.open(tf).convert('RGB'))
                else: im = label(render(f, v, a.w, a.h, a.ss, ground=GROUND.get(p)), '%s  %s' % (NAMES[p], tag)); Image.fromarray(im).save(tf); print('rendered', p, tag, flush=True)
                col.append(im)
            cols.append(np.concatenate(col, 0))
        if a.tiles_only: return
        half = (len(cols) + 1) // 2; rows = [np.concatenate(cols[:half], 1), np.concatenate(cols[half:] + [np.zeros_like(cols[0])] * (half - len(cols[half:])), 1)]
        Image.fromarray(np.concatenate(rows, 0)).save(os.path.join(a.out, 'kit-max-sheet.png'))
    if 'closeups' in only:
        shots = {'kit-max-closeup-hull': ('relic_hull', ((1.0, 1.7, -5.4), (-0.2, 1.3, -1.2), 45.0)), 'kit-max-closeup-barrel': ('rain_barrel', ((2.4, 1.2, 3.0), (1.25, 0.75, 1.0), 40.0))}
        for nm, (p, v) in shots.items():
            row = []
            for tag, d in (('HERO', a.hero), ('MAX', a.max)):
                f = os.path.join(d, 'kit_%s_%s.glb' % (p, tag.lower())); im = render(f, v, a.w, int(a.h * 1.25), a.ss, ground=GROUND.get(p)); row.append(label(im, '%s  %s  CLOSE' % (NAMES[p], tag)))
            Image.fromarray(np.concatenate(row, 1)).save(os.path.join(a.out, nm + '.png')); print('wrote', nm, flush=True)


if __name__ == '__main__':
    main()
