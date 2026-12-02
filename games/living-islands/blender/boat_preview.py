"""NUMPY PREVIEW RENDERER for the boat GLB files (no Blender, no GPU): the z-buffer rasteriser of robot_preview.py (baked textures: colour, normal map, occlusion/roughness/metal; one sun with a shadow map; sky and ground
light) with a flat sea or sand plane under the keel instead of the robot's sand. It exists so that the max level can be looked at on a machine that has no Blender (boat_shots.py needs `bpy`). It is a preview of what is in
the file, not a path tracer: no reflections, no soft shadows, no water, no hull mask (the plane sits below the keel so it never cuts the hull). Labels reuse robot_sheet.py.
  python3 boat_preview.py --glb A.glb[,B.glb,...] --labels live,hero,max --out sheet.png [--view side|bow|stern|inside|oar|bowclose|motor] [--ground sea|sand] [--w 720 --h 480 --ss 2]"""
import argparse, json, math, os, struct, sys
import numpy as np
from PIL import Image
import io

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


# ------------------------------------------------------------------------------------------------- GLB reading
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def load_glb(path):
    d = open(path, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; js = json.loads(d[20:20 + jl]); off = 20 + jl; bl = struct.unpack('<I', d[off:off + 4])[0]; binb = d[off + 8:off + 8 + bl]
    return js, binb

def accessor(js, binb, i):
    a = js['accessors'][i]; v = js['bufferViews'][a['bufferView']]; n = NC[a['type']]; dt = CT[a['componentType']]
    arr = np.frombuffer(binb, dt, count=a['count'] * n, offset=v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
    if a.get('normalized'): arr = arr.astype(np.float32) / (np.iinfo(dt).max if np.issubdtype(dt, np.integer) else 1.0)
    return arr

def image(js, binb, tex_index):
    t = js['textures'][tex_index]; im = js['images'][t['source']]; v = js['bufferViews'][im['bufferView']]
    return np.asarray(Image.open(io.BytesIO(binb[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB'), np.float32) / 255.0

def quat_mat(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def scene_triangles(path, hide=()):
    """-> dict of arrays for every triangle (3 vertices each) in the builder frame (+X forward, +Y left, +Z up): P, N, UV, C (colour or None), mat; and the material table with decoded textures"""
    js, binb = load_glb(path); nodes = js['nodes']; parent = {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []): parent[c] = i
    def world(i):
        n = nodes[i]; M = np.eye(4); R = quat_mat(n.get('rotation', [0, 0, 0, 1])); s = np.array(n.get('scale', [1, 1, 1]), float); M[:3, :3] = R @ np.diag(s); M[:3, 3] = n.get('translation', [0, 0, 0])
        return (world(parent[i]) @ M) if i in parent else M
    mats = []
    for m in js['materials']:
        pb = m.get('pbrMetallicRoughness', {}); d = {'name': m['name'], 'emissive': np.array(m.get('emissiveFactor', [0, 0, 0]), np.float32) * m.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1.0) if 'emissiveFactor' in m else None}
        d['base'] = image(js, binb, pb['baseColorTexture']['index']) if 'baseColorTexture' in pb else None
        d['normal'] = image(js, binb, m['normalTexture']['index']) if 'normalTexture' in m else None
        d['orm'] = image(js, binb, m['occlusionTexture']['index']) if 'occlusionTexture' in m else None
        d['mr'] = (pb.get('metallicFactor', 0.0), pb.get('roughnessFactor', 0.7)); mats.append(d)
    P = []; N = []; UV = []; C = []; MI = []; NID = []; hasuv = []
    for ni, nd in enumerate(nodes):
        if 'mesh' not in nd or nd['name'] in hide: continue
        W = world(ni)
        for pr in js['meshes'][nd['mesh']]['primitives']:
            at = pr['attributes']; pos = accessor(js, binb, at['POSITION']).astype(np.float64); nrm = accessor(js, binb, at['NORMAL']).astype(np.float64); idx = accessor(js, binb, pr['indices'])[:, 0].astype(np.int64)
            pw = pos @ W[:3, :3].T + W[:3, 3]; nw = nrm @ np.linalg.inv(W[:3, :3]); nw /= np.maximum(np.linalg.norm(nw, axis=1, keepdims=True), 1e-12)
            to_b = lambda a: np.stack([a[:, 2], a[:, 0], a[:, 1]], 1)
            tri = idx.reshape(-1, 3); P.append(to_b(pw)[tri]); N.append(to_b(nw)[tri])
            if 'TEXCOORD_0' in at: UV.append(accessor(js, binb, at['TEXCOORD_0']).astype(np.float64)[tri]); hasuv.append(np.ones(len(tri), bool))
            else: UV.append(np.zeros((len(tri), 3, 2))); hasuv.append(np.zeros(len(tri), bool))
            if 'COLOR_0' in at: C.append(accessor(js, binb, at['COLOR_0'])[:, :3].astype(np.float64)[tri])
            else: C.append(np.zeros((len(tri), 3, 3)))
            MI.append(np.full(len(tri), pr['material'])); NID.append(np.full(len(tri), ni))
    return dict(P=np.concatenate(P), N=np.concatenate(N), UV=np.concatenate(UV), C=np.concatenate(C), mat=np.concatenate(MI), hasuv=np.concatenate(hasuv), node=np.concatenate(NID)), mats, js


# ------------------------------------------------------------------------------------------------- rasteriser
def look_at(eye, target, up=(0, 0, 1)):
    eye = np.array(eye, float); f = np.array(target, float) - eye; f /= np.linalg.norm(f); r = np.cross(f, up); r /= np.linalg.norm(r); u = np.cross(r, f)
    return eye, r, u, f

def project(Pw, cam, fov_deg, W, H):
    eye, r, u, f = cam; d = Pw - eye; x = d @ r; y = d @ u; z = d @ f; fl = 0.5 * W / math.tan(math.radians(fov_deg) / 2)
    zz = np.maximum(z, 1e-4); return np.stack([W / 2 + fl * x / zz, H / 2 - fl * y / zz], -1), z

def visibility(S2, Z, W, H, depth_only=False):
    """S2 (n,3,2) screen px, Z (n,3) view depths. Returns the triangle id per pixel, the screen barycentrics and the 1/z buffer. Per-triangle loop over small boxes."""
    n = len(S2); idb = np.full((H, W), -1, np.int32); zb = np.zeros((H, W), np.float32); lam = np.zeros((H, W, 3), np.float32)
    x = S2[:, :, 0]; y = S2[:, :, 1]; area = (x[:, 1] - x[:, 0]) * (y[:, 2] - y[:, 0]) - (x[:, 2] - x[:, 0]) * (y[:, 1] - y[:, 0])
    x0 = np.maximum(np.floor(x.min(1) - 0.5).astype(int), 0); x1 = np.minimum(np.ceil(x.max(1) + 0.5).astype(int), W - 1); y0 = np.maximum(np.floor(y.min(1) - 0.5).astype(int), 0); y1 = np.minimum(np.ceil(y.max(1) + 0.5).astype(int), H - 1)
    inz = 1.0 / np.maximum(Z, 1e-4); ok = (np.abs(area) > 1e-9) & (x1 >= x0) & (y1 >= y0) & np.all(Z > 1e-3, axis=1)
    order = np.flatnonzero(ok)
    for t in order:
        xs = np.arange(x0[t], x1[t] + 1) + 0.5; ys = np.arange(y0[t], y1[t] + 1) + 0.5; gx, gy = np.meshgrid(xs, ys)
        a, b_, c = x[t, 0], y[t, 0], 1.0 / area[t]
        l1 = ((gx - x[t, 0]) * (y[t, 2] - y[t, 0]) - (x[t, 2] - x[t, 0]) * (gy - y[t, 0])) * c
        l2 = ((x[t, 1] - x[t, 0]) * (gy - y[t, 0]) - (gx - x[t, 0]) * (y[t, 1] - y[t, 0])) * c
        l0 = 1.0 - l1 - l2; m = (l0 >= -1e-6) & (l1 >= -1e-6) & (l2 >= -1e-6)
        if not m.any(): continue
        iz = l0 * inz[t, 0] + l1 * inz[t, 1] + l2 * inz[t, 2]
        sub = zb[y0[t]:y1[t] + 1, x0[t]:x1[t] + 1]; win = m & (iz > sub)
        if not win.any(): continue
        sub[win] = iz[win]
        idb[y0[t]:y1[t] + 1, x0[t]:x1[t] + 1][win] = t
        if not depth_only:
            lm = lam[y0[t]:y1[t] + 1, x0[t]:x1[t] + 1]; lm[win, 0] = l0[win]; lm[win, 1] = l1[win]; lm[win, 2] = l2[win]
    return idb, lam, zb

def sample(img, uv):
    """bilinear sample of an (h, w, 3) image at uv in 0..1 (v down), clamp"""
    h, w = img.shape[:2]; x = np.clip(uv[:, 0] * w - 0.5, 0, w - 1.001); y = np.clip(uv[:, 1] * h - 0.5, 0, h - 1.001); xi = x.astype(int); yi = y.astype(int); fx = (x - xi)[:, None]; fy = (y - yi)[:, None]
    return (img[yi, xi] * (1 - fx) * (1 - fy) + img[yi, xi + 1] * fx * (1 - fy) + img[yi + 1, xi] * (1 - fx) * fy + img[yi + 1, xi + 1] * fx * fy)

def srgb2lin(c): return np.power(np.clip(c, 0, 1), 2.2)

GROUND = {'kind': 'sea'}

def sand_color(P):
    """flat sea (teal, with a little sparkle noise) or beach sand under the boat"""
    P = np.asarray(P, np.float64); n = 0.5 + 0.25 * np.sin(P[:, 0] * 7.3 + np.sin(P[:, 1] * 5.1) * 2.0) + 0.25 * np.sin(P[:, 1] * 9.7 + P[:, 0] * 2.3)
    if GROUND['kind'] == 'sand': return np.array((0.55, 0.45, 0.30)) * (0.8 + 0.3 * n)[:, None]
    return np.array((0.10, 0.32, 0.36)) * (0.75 + 0.5 * n)[:, None]


def render(path, W=720, H=480, ss=2, eye=(1.55, -1.75, 0.66), target=(0.04, 0.0, 0.30), fov=46.0, sun=(35.0, 38.0), hide=('hullmask', 'waterline'), shadow=True, extra=None, gz=-0.5):
    """-> uint8 image (H, W, 3). sun = (azimuth degrees, elevation degrees); azimuth 0 = from +X (the machine's front), turning towards +Y."""
    T, mats, js = scene_triangles(path, hide); Wb, Hb = W * ss, H * ss
    az, el = math.radians(sun[0]), math.radians(sun[1]); L = np.array([math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)])
    # ground: two big triangles with their own material id -1
    g = 9.0; ng = 40; xs_ = np.linspace(-g, g, ng + 1); GL = []
    for i in range(ng):
        for j in range(ng):
            p00 = (xs_[i], xs_[j], gz); p10 = (xs_[i + 1], xs_[j], gz); p11 = (xs_[i + 1], xs_[j + 1], gz); p01 = (xs_[i], xs_[j + 1], gz); GL += [(p00, p10, p11), (p00, p11, p01)]
    GP = np.array(GL, float); GN = np.tile([0, 0, 1.0], (len(GP), 3, 1))
    P = np.concatenate([T['P'], GP]); Nn = np.concatenate([T['N'], GN]); mat = np.concatenate([T['mat'], np.full(len(GP), -1)]); UV = np.concatenate([T['UV'], np.zeros((len(GP), 3, 2))]); C = np.concatenate([T['C'], np.zeros((len(GP), 3, 3))]); hasuv = np.concatenate([T['hasuv'], np.zeros(len(GP), bool)])
    cam = look_at(eye, target); S2, Z = project(P.reshape(-1, 3), cam, fov, Wb, Hb); S2 = S2.reshape(-1, 3, 2); Z = Z.reshape(-1, 3)
    idb, lam, zb = visibility(S2, Z, Wb, Hb)
    has = idb >= 0; yy, xx = np.nonzero(has); tid = idb[yy, xx]; lm = lam[yy, xx].astype(np.float64); iz = 1.0 / np.maximum(zb[yy, xx], 1e-9)
    # perspective-correct barycentrics
    inz = 1.0 / np.maximum(Z[tid], 1e-4); pl = lm * inz; pl /= np.maximum(pl.sum(1, keepdims=True), 1e-12)
    Pw = np.einsum('ij,ijk->ik', pl, P[tid]); Nw = np.einsum('ij,ijk->ik', pl, Nn[tid]); Nw /= np.maximum(np.linalg.norm(Nw, axis=1, keepdims=True), 1e-12)
    # facing: flip normals of back faces (seen from inside through an opening)
    gn = np.cross(P[tid, 1] - P[tid, 0], P[tid, 2] - P[tid, 0]); gn /= np.maximum(np.linalg.norm(gn, axis=1, keepdims=True), 1e-12); view = np.asarray(eye) - Pw; view /= np.linalg.norm(view, axis=1, keepdims=True)
    back = np.einsum('ij,ij->i', gn, view) < 0; Nw[back] *= -1; gn[back] *= -1
    col = np.zeros((len(tid), 3)); rough = np.full(len(tid), 0.7); metal = np.zeros(len(tid)); ao = np.ones(len(tid)); emis = np.zeros((len(tid), 3)); Nuse = Nw.copy()
    uvp = np.einsum('ij,ijk->ik', pl, UV[tid]); cvx = np.einsum('ij,ijk->ik', pl, C[tid])
    mid = mat[tid]
    gm = mid == -1
    if gm.any(): col[gm] = sand_color(Pw[gm]); rough[gm] = 0.95
    for mi, m in enumerate(mats):
        sel = mid == mi
        if not sel.any(): continue
        if m['emissive'] is not None and m['base'] is None: emis[sel] = m['emissive'] * (0.55 if m['name'] == 'Lamp' else 0.25); col[sel] = (0.05, 0.03, 0.01)
        elif m['base'] is not None:
            ids = np.flatnonzero(sel); u = uvp[ids]; col[ids] = srgb2lin(sample(m['base'], u))
            if m['orm'] is not None: o = sample(m['orm'], u); ao[ids] = o[:, 0]; rough[ids] = o[:, 1]; metal[ids] = o[:, 2]
            if m['normal'] is not None:
                nm = sample(m['normal'], u) * 2 - 1; t = tid[ids]; e1 = P[t, 1] - P[t, 0]; e2 = P[t, 2] - P[t, 0]; d1 = UV[t, 1] - UV[t, 0]; d2 = UV[t, 2] - UV[t, 0]
                det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)
                tg = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det[:, None]; bt = -((e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det[:, None])
                tg = tg - Nw[ids] * np.einsum('ij,ij->i', tg, Nw[ids])[:, None]; tg /= np.maximum(np.linalg.norm(tg, axis=1, keepdims=True), 1e-12); bt = np.cross(Nw[ids], tg)
                nn = nm[:, 0:1] * tg + nm[:, 1:2] * bt + nm[:, 2:3] * Nw[ids]; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
                ok_ = (det[:] != 1e-12) & np.isfinite(nn).all(1); Nuse[ids[ok_]] = nn[ok_]
        else:
            col[sel] = srgb2lin(cvx[sel]); rough[sel] = m['mr'][1]; metal[sel] = m['mr'][0]
    # shadow map (orthographic from the sun)
    sh = np.ones(len(tid))
    if shadow:
        up = np.array([0, 0, 1.0]); lr = np.cross(-L, up); lr /= np.linalg.norm(lr); lu = np.cross(lr, -L)
        def lproj(Q): return np.stack([Q @ lr, Q @ lu, Q @ (-L)], -1)
        Pm = lproj(P.reshape(-1, 3)); lo = lproj(T['P'].reshape(-1, 3)).min(0) - 0.02; hi = lproj(T['P'].reshape(-1, 3)).max(0) + 0.02; lo = lo - np.array([0.25, 0.25, 0]); hi = hi + np.array([0.25, 0.25, 0])
        SM = 2048; sc = (SM - 1) / max(hi[0] - lo[0], hi[1] - lo[1]); S2l = np.stack([(Pm[:, 0] - lo[0]) * sc, (Pm[:, 1] - lo[1]) * sc], 1).reshape(-1, 3, 2); Zl = (Pm[:, 2] - lo[2] + 1.0).reshape(-1, 3)
        keep = np.arange(len(S2l)) < len(T['P'])                 # the ground does not cast
        idl, laml, zbl = visibility(S2l[keep], Zl[keep], SM, SM, depth_only=True)
        Pl = lproj(Pw); pxf = (Pl[:, 0] - lo[0]) * sc; pyf = (Pl[:, 1] - lo[1]) * sc; outside = (pxf < 1) | (pxf > SM - 2) | (pyf < 1) | (pyf > SM - 2); px = np.clip(pxf.astype(int), 1, SM - 2); py = np.clip(pyf.astype(int), 1, SM - 2); dz = Pl[:, 2] - lo[2] + 1.0
        lit = np.zeros(len(tid))
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nearest = 1.0 / np.maximum(zbl[py + dy, px + dx], 1e-9); lit += (dz <= nearest + 0.006) | (zbl[py + dy, px + dx] == 0)
        sh = np.where(outside, 1.0, lit / 9.0)
    ndl = np.clip(np.einsum('ij,j->i', Nuse, L), 0, 1); ndl_g = np.clip(np.einsum('ij,j->i', Nw, L), 0, 1)
    sun_c = np.array((1.0, 0.90, 0.74)) * 3.1; sky = np.array((0.42, 0.55, 0.80)) * 1.15; gnd = np.array((0.46, 0.34, 0.22)) * 0.55
    hemi = 0.5 + 0.5 * Nuse[:, 2]; amb = sky[None] * hemi[:, None] + gnd[None] * (1 - hemi)[:, None]
    dif = col * (1 - 0.85 * metal)[:, None]
    light = (sun_c[None] * (ndl * sh * np.where(ndl_g > 0, 1.0, 0.0))[:, None] + amb * (ao ** 1.3)[:, None])
    Hh = L[None] + view; Hh /= np.linalg.norm(Hh, axis=1, keepdims=True); sp = np.clip(np.einsum('ij,ij->i', Nuse, Hh), 0, 1); shin = 2.0 / np.maximum(rough ** 4, 0.004) - 2.0; shin = np.clip(shin, 4, 400)
    f0 = 0.04 * (1 - metal)[:, None] + col * metal[:, None]; spec = f0 * ((shin + 8) / 25.0 * sp ** shin * ndl * sh)[:, None] * sun_c[None] * 0.5
    spec += f0 * (amb * 0.35 * (1 - rough)[:, None] ** 2)
    out = dif * light + spec + emis
    # sky behind: a vertical gradient
    img = np.zeros((Hb, Wb, 3)); vy = np.linspace(0, 1, Hb)[:, None]
    img[:] = (np.array((0.55, 0.74, 0.95)) * (1 - vy) + np.array((0.82, 0.88, 0.92)) * vy)[:, None, :] * 0.75
    img[yy, xx] = np.clip(out, 0, None) * 0.5
    # tone map and gamma, then down-sample
    img = img / (1.0 + img * 0.35); img = np.power(np.clip(img * 1.25, 0, 1), 1 / 2.2)
    img = img.reshape(H, ss, W, ss, 3).mean((1, 3))
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)


def views(name):
    """build frame: +X bow, +Y port, +Z up; the dinghy is 4 m long, the keel 0.15 m below the waterline"""
    if name == 'bow': return dict(eye=(5.6, -2.6, 1.5), target=(2.2, 0.0, 0.1), fov=40.0)
    if name == 'stern': return dict(eye=(-2.4, 1.8, 1.2), target=(0.8, 0.0, 0.1), fov=44.0)
    if name == 'inside': return dict(eye=(1.2, -1.15, 1.35), target=(2.1, 0.0, -0.05), fov=48.0)
    if name == 'oar': return dict(eye=(2.0, -1.35, 0.78), target=(1.75, -0.78, 0.38), fov=32.0)
    if name == 'bowclose': return dict(eye=(4.15, -0.85, 0.55), target=(3.75, 0.0, 0.18), fov=44.0)
    if name == 'wl': return dict(eye=(2.3, -1.55, 0.12), target=(2.0, -0.72, -0.07), fov=30.0)
    if name == 'port': return dict(eye=(5.0, 4.8, 2.2), target=(1.9, 0.0, 0.0), fov=42.0)
    if name == 'motor': return dict(eye=(-1.55, 1.25, 0.75), target=(-0.12, 0.0, 0.05), fov=38.0)
    if name == 'top': return dict(eye=(2.0, 0.05, 5.0), target=(2.0, 0.0, 0.0), fov=40.0)
    return dict(eye=(5.6, -5.4, 2.4), target=(1.9, 0.0, 0.0), fov=42.0)


def sheet(images, labels, out, cols=2, pad=6, sub=None):
    import robot_sheet as RS
    ims = []
    for im, lb in zip(images, labels):
        im = im.copy(); sc = max(1, im.shape[1] // 320); lines = lb if isinstance(lb, list) else [lb]
        for i, line in enumerate(lines): RS.draw_text(im, 8 * sc, 8 * sc + i * 11 * sc, line, sc, (250, 247, 235), bg=(22, 22, 24))
        ims.append(im)
    h, w = ims[0].shape[:2]; rows = (len(ims) + cols - 1) // cols; img = np.full((rows * (h + pad) + pad, cols * (w + pad) + pad, 3), 36, np.uint8)
    for i, f in enumerate(ims):
        r, c = divmod(i, cols); img[pad + r * (h + pad): pad + r * (h + pad) + h, pad + c * (w + pad): pad + c * (w + pad) + w] = f
    Image.fromarray(img).save(out); return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='Numpy preview of boat GLB files.')
    ap.add_argument('--glb', required=True, help='one or more GLB paths, comma separated'); ap.add_argument('--labels', default=''); ap.add_argument('--out', required=True)
    ap.add_argument('--w', type=int, default=720); ap.add_argument('--h', type=int, default=480); ap.add_argument('--ss', type=int, default=2); ap.add_argument('--view', default='side'); ap.add_argument('--ground', default='sea'); ap.add_argument('--gz', type=float, default=-0.5); ap.add_argument('--show', default=''); ap.add_argument('--cols', type=int, default=2)
    ap.add_argument('--noshadow', action='store_true')
    a = ap.parse_args(argv); GROUND['kind'] = a.ground; paths = a.glb.split(','); labels = a.labels.split(',') if a.labels else [os.path.basename(p) for p in paths]
    ims = [render(p, a.w, a.h, a.ss, shadow=not a.noshadow, gz=a.gz, **views(a.view)) for p in paths]
    if len(ims) == 1 and not a.labels: Image.fromarray(ims[0]).save(a.out)
    else: sheet(ims, labels, a.out, a.cols)
    print(a.out)


if __name__ == '__main__':
    main()
