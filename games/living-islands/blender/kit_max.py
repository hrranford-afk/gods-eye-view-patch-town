"""KIT MAX: the top detail level ('max') of the eight kit pieces (pure python and numpy). See KIT_MAX.md.
It is strictly opt-in: kit_model.py only calls into this module when the level is 'max' (K.mx), so the committed hero, live and far files are byte-identical with or without it.
What lives here: marching-squares plating with true thickness and torn edges (no stair-stepped holes), bevelled timber with end checks and nail heads, three-strand rope with a
correct (right-hand, Z) lay, cloth with folds, tears, frayed edges, raised patches and stitched seams, faceted stones, a blended base skirt that dips under the terrain, per-instance
colour and wear variation, and the per-piece extra small nodes (hardware, chain, float, pot, stone ring, staves ...).
All geometry is authored in world coordinates like the rest of the kit; node pivots are applied by the writer. Deterministic: seeded generators and hashed noise only. No lettering."""
import math
import numpy as np

KM = None
TX = None


def bind(mod):
    """kit_model hands itself over (a late bind keeps the two modules free of an import cycle, also when kit_model runs as __main__)"""
    global KM, TX
    KM = mod; TX = mod.TX


# ------------------------------------------------------------------------------------------------- small helpers
def U(v): return KM.unit(v)


def variation(K, *key):
    """per-instance colour and wear variation: a small colour multiplier and multipliers for (moss, lichen, salt)"""
    r = K.rnd('var', *key)
    t = (0.88 + 0.24 * r.random()) * (0.97 + 0.06 * r.random(3))
    return {'tint': tuple(round(float(x), 3) for x in t), 'wearx': (round(0.3 + 1.5 * float(r.random()), 2), round(0.2 + 1.8 * float(r.random()), 2), round(0.5 + 1.0 * float(r.random()), 2))}


def bil(P, ci, cj, a, b):
    """bilinear point of a grid P (nr, nc, d) in cell (ci, cj) at local (a along j, b along i)"""
    a = np.asarray(a, float)[:, None]; b = np.asarray(b, float)[:, None]
    return (1 - a) * (1 - b) * P[ci, cj] + a * (1 - b) * P[ci, cj + 1] + (1 - a) * b * P[ci + 1, cj] + a * b * P[ci + 1, cj + 1]


def sample_grid(M, fi, fj):
    """bilinear sample of a scalar grid M at float grid coordinates"""
    nr, nc = M.shape; fi = np.clip(np.asarray(fi, float), 0, nr - 1.001); fj = np.clip(np.asarray(fj, float), 0, nc - 1.001)
    i = fi.astype(int); j = fj.astype(int); b = fi - i; a = fj - j
    return (1 - a) * (1 - b) * M[i, j] + a * (1 - b) * M[i, j + 1] + (1 - a) * b * M[i + 1, j] + a * b * M[i + 1, j + 1]


def grid_normals(P, out):
    """vertex normals of an open grid, facing the direction `out` on average"""
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); N = np.cross(du, dv); ln = np.linalg.norm(N, axis=-1, keepdims=True); N = N / np.maximum(ln, 1e-12)
    o = np.broadcast_to(np.asarray(out, float), P.shape); good = ln[..., 0] > 1e-9
    sg = 1.0 if (np.mean(np.sum(N[good] * o[good], -1)) >= 0 if good.any() else True) else -1.0
    N = N * sg
    return np.where(good[..., None], N, U(o))


def grid_sizes(P):
    return float(np.mean(np.linalg.norm(np.diff(P, axis=1), axis=-1).sum(1))), float(np.mean(np.linalg.norm(np.diff(P, axis=0), axis=-1).sum(0)))


# ------------------------------------------------------------------------------------------------- marching squares on a grid: clipped cells with an exact iso edge
def clip_cells(margin, thr=0.0):
    """margin (nr, nc): a cell part exists where margin > thr (linear across the cell, so the edge is a straight iso line, not a stair). Returns per polygon vertex arrays
    CI, CJ, A, B (cell and local coordinates), ISO (the vertex lies on the cut), the polygons as index lists and the cut segments as (vertex, vertex, cell) plus border segments."""
    nr, nc = margin.shape; CI = []; CJ = []; A = []; B = []; ISO = []; polys = []; cuts = []; borders = []
    cor = ((0, 0), (0, 1), (1, 1), (1, 0))
    for i in range(nr - 1):
        for j in range(nc - 1):
            f = (margin[i, j], margin[i, j + 1], margin[i + 1, j + 1], margin[i + 1, j]); ins = [x > thr for x in f]
            if not any(ins): continue
            pts = []
            for k in range(4):
                k2 = (k + 1) % 4
                if ins[k]: pts.append((cor[k][1], cor[k][0], False, frozenset(((k - 1) % 4, k))))
                if ins[k] != ins[k2]:
                    t = (thr - f[k]) / (f[k2] - f[k]); a = cor[k][1] + (cor[k2][1] - cor[k][1]) * t; b = cor[k][0] + (cor[k2][0] - cor[k][0]) * t
                    pts.append((a, b, True, frozenset((k,))))
            base = len(CI); idx = []
            for (a, b, iso, edges) in pts:
                CI.append(i); CJ.append(j); A.append(a); B.append(b); ISO.append(iso); idx.append(len(CI) - 1)
            polys.append(idx)
            m = len(pts)
            for q in range(m):
                p0 = pts[q]; p1 = pts[(q + 1) % m]; shared = p0[3] & p1[3]
                if p0[2] and p1[2] and not shared: cuts.append((idx[q], idx[(q + 1) % m]))
                for e in shared:
                    if (e == 0 and i == 0) or (e == 2 and i == nr - 2) or (e == 3 and j == 0) or (e == 1 and j == nc - 2): borders.append((idx[q], idx[(q + 1) % m]))
    return (np.array(CI, int), np.array(CJ, int), np.array(A, float), np.array(B, float), np.array(ISO, bool), polys, cuts, borders)


def fan(polys):
    F = []
    for p in polys:
        for k in range(1, len(p) - 1): F.append((p[0], p[k], p[k + 1]))
    return np.array(F, int).reshape(-1, 3)


def thick_mc(K, node, Pout, Pin, margin, prm_out, prm_in, mat_out='iron', mat_in='iron', mat_rim='iron', prm_rim=None, floor=0.02, w_in=0.6, curl=0.012, rim_w=0.5, double_out=False, noise_seed=1):
    """a skin pair with true thickness whose holes follow the iso line of `margin` exactly (torn, irregular, curled edges) and whose cut edges get a rim between the skins"""
    Pout = np.asarray(Pout, float); Pin = np.asarray(Pin, float); nr, nc = Pout.shape[:2]
    CI, CJ, A, B, ISO, polys, cuts, borders = clip_cells(np.asarray(margin, float))
    if len(polys) == 0: return
    po = bil(Pout, CI, CJ, A, B); pi = bil(Pin, CI, CJ, A, B)
    nrm = U(po - pi)
    if curl > 0 and ISO.any():
        d = (TX.noise3(po.astype(np.float32), 26.0, noise_seed).astype(float) - 0.5) * 2.0 * curl + (TX.noise3(po.astype(np.float32), 90.0, noise_seed + 3).astype(float) - 0.5) * 0.5 * curl
        po = po + np.where(ISO[:, None], nrm * d[:, None], 0.0); pi = pi + np.where(ISO[:, None], nrm * d[:, None], 0.0)
    N0 = grid_normals(Pout, Pout - Pin); No = U(bil(N0, CI, CJ, A, B))
    uv = np.stack([(CJ + A) / (nc - 1), (CI + B) / (nr - 1)], 1); su, sv = grid_sizes(Pout); F = fan(polys)
    prm_out = dict(prm_out); prm_out.setdefault('seed', K.sd(node, mat_out, len(K.nodes[node].chunks)))
    K._add(node, KM.Chunk(mat_out, prm_out, po, No, uv, F, su, sv, 1.0, double_out))
    prm_in = dict(prm_in); prm_in.setdefault('seed', K.sd(node, mat_in, len(K.nodes[node].chunks) + 1))
    K._add(node, KM.Chunk(mat_in, prm_in, pi.copy(), -No, uv.copy(), F.copy(), su, sv, w_in, False))
    segs = [(a, b) for (a, b) in cuts + borders if not (po[a, 1] < floor and po[b, 1] < floor)]
    if not segs: return
    q = np.array([(po[a], po[b], pi[b], pi[a]) for a, b in segs]); nq = len(q); P = q.reshape(-1, 3)
    pid = np.zeros(len(po), int)
    for k, p in enumerate(polys): pid[p] = k
    Nn = U(np.cross(q[:, 1] - q[:, 0], q[:, 3] - q[:, 0]))
    # face away from the material: toward the removed side, so the normal points opposite to the cell polygon's interior
    inner = np.array([po[polys[pid[a]]].mean(0) for a, b in segs]) - 0.5 * (q[:, 0] + q[:, 1])
    Nn = np.where((np.sum(Nn * inner, 1) > 0)[:, None], -Nn, Nn)
    Fq = (np.arange(nq)[:, None] * 4 + np.array([[0, 1, 2, 0, 2, 3]])).reshape(-1, 3); Nq = np.repeat(Nn, 4, 0)
    UV = np.stack([np.repeat(np.arange(nq), 4) / nq + np.tile([0, 1 / nq, 1 / nq, 0], nq), np.tile([0, 0, 1, 1], nq)], 1)
    pr = dict(prm_rim or prm_out); pr['seed'] = pr.get('seed', 1) + 5
    ln = float(np.mean(np.linalg.norm(q[:, 1] - q[:, 0], axis=1))) * nq; th = float(np.mean(np.linalg.norm(q[:, 3] - q[:, 0], axis=1)))
    K._add(node, KM.Chunk(mat_rim, pr, P, Nq, UV, Fq, ln, th, rim_w, True))


# ------------------------------------------------------------------------------------------------- merged small parts: nail heads, end checks, barnacles, rivets
def soup(K, node, mat, prm, items, w=0.7):
    """items: list of (P (m,3), N (m,3), F (k,3)); every item has its own cell in one chart, so hundreds of tiny parts cost one chart"""
    n = len(items)
    if n == 0: return
    g = int(math.ceil(math.sqrt(n))); Ps = []; Ns = []; UVs = []; Fs = []; off = 0; exts = []
    for k, (P, N, F) in enumerate(items):
        P = np.asarray(P, float); N = np.asarray(N, float); c = P.mean(0); nn = U(N.mean(0))
        fr = KM.frame_from(nn, (0, 1, 0) if abs(nn[1]) < 0.95 else (1, 0, 0)); loc = np.stack([(P - c) @ fr[1], (P - c) @ fr[2]], 1)
        ext = max(float(np.abs(loc).max()) * 2.0, 1e-4); exts.append(ext); cell = np.array([k % g, k // g], float)
        UVs.append((cell + 0.05 + 0.9 * (loc / ext + 0.5)) / g); Ps.append(P); Ns.append(N); Fs.append(np.asarray(F, int) + off); off += len(P)
    sz = float(np.median(exts)) * g
    prm = dict(prm); prm.setdefault('seed', K.sd(node, mat, 'soup', len(K.nodes[node].chunks)))
    K._add(node, KM.Chunk(mat, prm, np.concatenate(Ps), np.concatenate(Ns), np.concatenate(UVs), np.concatenate(Fs), sz, sz, w, False))


def add_soup(K, node, kind, items):
    if not hasattr(K, 'soups'): K.soups = {}
    K.soups.setdefault((node, kind), []).extend(items)


SOUP_MAT = {'nail': ('iron', {'rust': 0.9, 'seed': 37}), 'check': ('wood', {'tone': 'tarred', 'seed': 38}), 'barn': ('stone', {'tone': 'pale', 'seed': 39}), 'rivet': ('iron', {'rust': 0.95, 'seed': 36})}


def flush(K):
    """called once at the end of a max build: every collected nail, check and barnacle becomes one chunk per node and kind"""
    for (node, kind), items in getattr(K, 'soups', {}).items():
        mat, prm = SOUP_MAT[kind]; soup(K, node, mat, prm, items, 0.8)
    K.soups = {}


def dome(c, n, r, h, k=6, rot=0.0):
    """a low domed head (nail, rivet, barnacle) at c facing n: k sided pyramid with smooth normals"""
    n = U(n); fr = KM.frame_from(n, (0, 1, 0) if abs(n[1]) < 0.95 else (1, 0, 0)); a = np.linspace(0, 2 * np.pi, k, endpoint=False) + rot
    ring = [np.asarray(c, float) + n * 0.0006 + r * (math.cos(t) * fr[1] + math.sin(t) * fr[2]) for t in a]; apex = np.asarray(c, float) + n * h
    P = np.array(ring + [apex]); N = np.array([U(0.7 * (math.cos(t) * fr[1] + math.sin(t) * fr[2]) + 0.7 * n) for t in a] + [n]); F = [(i, (i + 1) % k, k) for i in range(k)]
    return P, N, F


def nails(K, node, pts, n, r=0.0058, h=0.0042, tag='nail'):
    add_soup(K, node, tag, [dome(p, n, r, h, 6, 0.3 * i) for i, p in enumerate(pts)])


# ------------------------------------------------------------------------------------------------- timber
def board(K, node, c, d, nrm, L, Wd, T, tone='drift', seed=1, extra=None, warp=0.0, w=1.0, rough_end=False):
    """bevelled plank: rounded arrises, slight twist and cup, hand-worn width, end checks and nail heads at both ends, own colour and wear"""
    d = U(d); nrm = U(nrm - np.dot(nrm, d) * d); lat = np.cross(nrm, d); c = np.asarray(c, float); r = K.rnd('board', node, seed)
    prm = {'tone': tone, 'seed': seed}; prm.update(variation(K, node, seed)); prm.update(extra or {})
    n = 9; t = np.linspace(-0.5, 0.5, n); Lr = L * (0.985 + 0.03 * r.random()); sway = 0.006 * (r.random() - 0.5)
    path = c + d * Lr * t[:, None] + nrm * warp * (1 - (2 * t) ** 2)[:, None] + lat * sway * np.sin(np.pi * (t + 0.5))[:, None]
    wd = Wd / 2 * (1 + 0.03 * (r.random(n) - 0.5)); th = T / 2 * (1 + 0.04 * (r.random(n) - 0.5))
    K.tube(node, 'wood', path, np.stack([wd, th], 1), m=16, prm=prm, rect=6.5, wob=0.025, wseed=seed, caps=(True, True), ref=nrm, w=w, twist=float(r.uniform(-3, 3)))
    # end checks: thin dark wedges in the end grain, pointing in from the edge
    items = []
    for e in (-1, 1):
        E = c + d * e * Lr / 2 + d * e * 0.0007
        for k in range(int(r.integers(1, 4))):
            phi = r.uniform(0, 2 * np.pi); q = E + lat * math.cos(phi) * wd[0] * 0.96 + nrm * math.sin(phi) * th[0] * 0.96; tip = E + 0.30 * (q - E) * r.uniform(0.6, 1.0)
            side = U(np.cross(d, q - tip)) * 0.0017; items.append((np.array([q + side, q - side, tip]), np.repeat((d * e)[None], 3, 0), [(0, 1, 2)]))
    add_soup(K, node, 'check', items)
    # nail heads: two per end on the upper face (one on thin slats)
    pts = []
    for e in (-1, 1):
        for sgn in ((0.0,) if Wd < 0.075 else (-0.24, 0.24)): pts.append(c + d * e * (Lr / 2 - 0.035) + lat * sgn * Wd + nrm * th[0])
    nails(K, node, pts, nrm, 0.0052 if Wd < 0.075 else 0.0062)


def rope(K, node, path, r=0.012, seed=3, base=(0.55, 0.47, 0.34), caps=(True, True), pitch=None):
    """three strands, each its own tube, laid right-handed (Z lay): lay length about nine rope radii, ends unlaid and frayed"""
    path = np.asarray(path, float); seg = np.linalg.norm(np.diff(path, axis=0), axis=1); Ltot = float(seg.sum())
    if Ltot < 1e-3: return
    lay = r * 9.0; ns = int(max(8, math.ceil(Ltot / lay * 5))); s = np.concatenate([[0], np.cumsum(seg)]); tt = np.linspace(0, Ltot, ns)
    Q = np.stack([np.interp(tt, s, path[:, k]) for k in range(3)], 1)
    if ns > 5: Q[1:-1] = 0.25 * Q[:-2] + 0.5 * Q[1:-1] + 0.25 * Q[2:]
    tg = U(np.gradient(Q, axis=0)); fr = []; prev = None
    for i in range(ns):
        if prev is None: f = KM.frame_from(tg[i])
        else:
            ex = tg[i]; ey = prev[1] - np.dot(prev[1], ex) * ex
            if np.linalg.norm(ey) < 1e-6: ey = prev[2]
            ey = U(ey); f = np.stack([ex, ey, np.cross(ex, ey)], 0)
        fr.append(f); prev = f
    fr = np.array(fr); rr = np.full(ns, r * 0.57); fz = max(2, ns // 18); rr[:fz] *= np.linspace(1.15, 1.0, fz); rr[-fz:] *= np.linspace(1.0, 1.25, fz)
    hr = r * 0.50; rng = K.rnd('rope', node, seed); tint = 0.92 + 0.16 * rng.random()
    for k in range(3):
        ph = 2 * np.pi * k / 3 + 2 * np.pi * tt / lay
        pts = Q + hr * (np.cos(ph)[:, None] * fr[:, 1] + np.sin(ph)[:, None] * fr[:, 2])
        K.tube(node, 'rope', pts, rr, m=5, prm={'seed': seed + 7 * k, 'base': tuple(float(x) * tint for x in base), 'pitch': r * 2.4, 'strands': 1}, caps=caps, w=0.7)


def spar_extra(K, seed):
    return variation(K, 'spar', seed)


# ------------------------------------------------------------------------------------------------- stones and ground
def stone(K, node, c, radii, rng, tone, nu=None, nv=None, amp=0.1, e=(1.7, 1.7), flat=None, yaw=None, tilt=(0, 0), w=1.0):
    """a faceted stone: superellipsoid with its own exponents, a few cleaved planes, bumpy skin, own colour and wear"""
    rs = K.rnd('stone', node, int(rng.integers(1, 1 << 30))); nu = max(18, int((nu or 14) * 1.7)); nv = max(8, int((nv or 7) * 1.7))
    yw = float(rs.uniform(0, 360)) if yaw is None else yaw; R = KM.eul(tilt[0], yw, tilt[1]); c = np.asarray(c, float)
    ee = (float(e[0]) * rs.uniform(0.75, 1.25), float(e[1]) * rs.uniform(0.75, 1.25))
    ph = np.linspace(-np.pi / 2, np.pi / 2, nv + 1)[:, None]; th = np.linspace(0, 2 * np.pi, nu + 1)[None, :]
    def sp(x, p): return np.sign(x) * np.abs(x) ** p
    cp = sp(np.cos(ph), 2.0 / ee[0]); sy = sp(np.sin(ph), 2.0 / ee[0]); Uu = np.stack([cp * sp(np.cos(th), 2.0 / ee[1]), sy * np.ones_like(th), cp * sp(np.sin(th), 2.0 / ee[1])], -1)
    for _ in range(int(rs.integers(2, 5))):
        nn = U(rs.normal(size=3) * np.array([1.0, 0.7, 1.0])); dd = rs.uniform(0.62, 0.9); proj = np.maximum(Uu @ nn, 1e-6); Uu = Uu * np.minimum(1.0, dd / proj)[..., None]
    q = TX.fbm3((Uu.reshape(-1, 3) + c * 7.3).astype(np.float32), 4.0, 3, int(rs.integers(1, 900))).astype(float) - 0.5
    Uu = Uu * (1 + amp * 2.4 * q.reshape(nv + 1, nu + 1, 1)); Uu = Uu * np.asarray(radii, float)
    if flat is not None: Uu[..., 1] = np.maximum(Uu[..., 1], -flat)
    P = c + Uu @ R.T; Uu[:, -1] = Uu[:, 0]; P[:, -1] = P[:, 0]
    prm = {'tone': tone}; prm.update(variation(K, node, tuple(np.round(c, 3))))
    K.grid(node, 'stone', P, prm, out=P - c, wrap='u', w=w)


def mound(K, node, prm, cx, cz, rx, rz, h, n=14, seed=1, nrings=3, tone_hint=None, edge_y=0.0):
    """a heap that ends in a wide skirt dipping under the ground (no disc edge), irregular outline, ripples; the sand colour fades to bare beach at the rim"""
    na = K.R(n * 2, 24); nr_ = 10; rng = K.rnd('mound', node, seed); a = np.linspace(0, 2 * np.pi, na + 1)
    ang = np.stack([np.cos(a), np.sin(a)], 1); q = TX.fbm3(np.stack([ang[:, 0] * 1.3 + seed, ang[:, 1] * 1.3, np.zeros(na + 1)], 1).astype(np.float32), 1.6, 3, seed + 3).astype(float)
    rr = 1.12 + 0.28 * (q - 0.5); rr[-1] = rr[0]; P = np.zeros((nr_ + 1, na + 1, 3))
    for i in range(nr_ + 1):
        t = i / nr_; r_ = 1 - t
        P[i, :, 0] = cx + rx * r_ * rr * ang[:, 0]; P[i, :, 2] = cz + rz * r_ * rr * ang[:, 1]
        dome_ = h * TX.sst(0.10, 1.0, t) ** 1.25; skirt = (-0.045 + 0.05 * TX.sst(0.0, 0.2, t)) * (1 - TX.sst(0.15, 0.3, t))
        P[i, :, 1] = edge_y + dome_ + skirt
    qq = TX.fbm3(P.reshape(-1, 3).astype(np.float32), 5.0, 3, seed + 9).reshape(P.shape[:2]).astype(float) - 0.5
    rip = np.sin((P[..., 0] * 0.8 + P[..., 2] * 1.7) * 9) * 0.004
    P[..., 1] += (qq * 0.03 + rip) * TX.sst(0.08, 0.35, np.linspace(0, 1, nr_ + 1))[:, None]
    P[:, -1] = P[:, 0]; pr = dict(prm); pr['rimfade'] = True
    K.grid(node, 'sand', P, pr, out=np.broadcast_to([0, 1, 0], P.shape), wrap='u', w=0.6)


# ------------------------------------------------------------------------------------------------- cloth
def cloth(K, node, P, prm=None, w=0.8, out=(0, 1, 0), patches=0, fold=1.0):
    """sailcloth with real folds, a few tears with irregular edges, frayed borders, raised patches with stitched borders and raised seams"""
    P = np.asarray(P, float); nr, nc = P.shape[:2]; prm = dict(prm or {}); sd = int(prm.get('seed', 1)); r = K.rnd('cloth', node, sd)
    f = 3; R = (nr - 1) * f + 1; C = (nc - 1) * f + 1; fi = np.linspace(0, nr - 1, R); fj = np.linspace(0, nc - 1, C)
    ii = np.minimum(fi.astype(int), nr - 2); jj = np.minimum(fj.astype(int), nc - 2); b = (fi - ii)[:, None, None]; a = (fj - jj)[None, :, None]
    Pd = (1 - a) * (1 - b) * P[ii][:, jj] + a * (1 - b) * P[ii][:, jj + 1] + (1 - a) * b * P[ii + 1][:, jj] + a * b * P[ii + 1][:, jj + 1]
    su, sv = grid_sizes(P); uu = np.broadcast_to(np.linspace(0, su, C)[None, :], (R, C)); vv = np.broadcast_to(np.linspace(0, sv, R)[:, None], (R, C))
    N0 = grid_normals(Pd, out); flat = Pd.reshape(-1, 3).astype(np.float32); ph1, ph2 = r.uniform(0, 6.28, 2)
    nz = TX.noise3(flat, 2.1, sd + 1).reshape(R, C).astype(float)
    dsp = 0.011 * np.sin(2 * np.pi * (uu * 0.9 + vv * 0.35) / 0.46 + ph1 + 2.2 * nz) + 0.005 * np.sin(2 * np.pi * (uu * 0.4 - vv * 1.1) / 0.19 + ph2) + 0.018 * (TX.fbm3(flat, 1.4, 3, sd + 2).reshape(R, C).astype(float) - 0.5)
    env = TX.sst(0.0, 0.05, np.minimum(np.minimum(uu, su - uu), np.minimum(vv, sv - vv))) * 0.6 + 0.4
    Pd = Pd + N0 * (dsp * env * fold)[..., None]; N0 = grid_normals(Pd, out)
    # tears and frayed borders: margin > 1 keeps the cloth
    fl = Pd.reshape(-1, 3).astype(np.float32); marg = np.full((R, C), 9.0)
    for k in range(int(r.integers(2, 4))):
        cu = r.uniform(0.18, 0.82) * su; cv = r.uniform(0.18, 0.82) * sv; aa = r.uniform(0.05, 0.13); bb_ = r.uniform(0.012, 0.035)
        if r.random() < 0.5: aa, bb_ = bb_ + 0.01, aa * 1.4
        jag = 0.45 * (TX.noise3(fl, 22, sd + 5 + k).reshape(R, C).astype(float) - 0.5) + 0.25 * (TX.noise3(fl, 70, sd + 9 + k).reshape(R, C).astype(float) - 0.5)
        marg = np.minimum(marg, ((uu - cu) / aa) ** 2 + ((vv - cv) / bb_) ** 2 + jag)
    edge = np.minimum(np.minimum(uu, su - uu), np.minimum(vv, sv - vv)); fray = 0.003 + 0.045 * TX.sst(0.62, 0.8, TX.noise3(fl, 5, sd + 3).reshape(R, C).astype(float)) * TX.noise3(fl, 28, sd + 4).reshape(R, C).astype(float)
    marg = np.minimum(marg, 1.0 + (edge - fray) / 0.004)
    CI, CJ, A, B, ISO, polys, cuts, borders = clip_cells(marg, 1.0)
    if len(polys) == 0: return
    pp = bil(Pd, CI, CJ, A, B); nn = U(bil(N0, CI, CJ, A, B)); uv = np.stack([(CJ + A) / (C - 1), (CI + B) / (R - 1)], 1)
    pr = dict(prm); pr.setdefault('seed', sd)
    K._add(node, KM.Chunk('canvas', pr, pp, nn, uv, fan(polys), su, sv, w, True))
    # raised seams (the panel stitching of the texture, as a ridge) where the cloth is whole
    pw = float(prm.get('panel', 0.5)); k = 1
    while k * pw < sv - 0.1:
        q = k * pw / sv * (R - 1); row = int(round(q)); row = min(max(row, 1), R - 2); ok = marg[row] > 1.4; ok[:2] = False; ok[-2:] = False
        run = []
        for j in range(C):
            if ok[j]: run.append(j)
            if (not ok[j] or j == C - 1) and len(run) > 4:
                pth = Pd[row, run] + N0[row, run] * 0.0022; K.tube(node, 'canvas', pth, 0.0032, m=5, prm=dict(pr, seed=sd + 40 + k, base=tuple(0.8 * np.asarray(prm.get('base', (0.55, 0.5, 0.4)))), panel=9.0), caps=(True, True), w=0.5); run = []
            elif not ok[j]: run = []
        k += 1
    # raised patches, sewn on with a stitched border
    for pi_ in range(patches):
        h0 = int(r.integers(int(R * 0.15), int(R * 0.6))); w0 = int(r.integers(int(C * 0.1), int(C * 0.65))); hh = max(6, int(R * 0.22)); ww = max(8, int(C * 0.16))
        if h0 + hh >= R or w0 + ww >= C or marg[h0:h0 + hh + 1, w0:w0 + ww + 1].min() < 1.5: continue
        sub = Pd[h0:h0 + hh + 1, w0:w0 + ww + 1] + N0[h0:h0 + hh + 1, w0:w0 + ww + 1] * 0.0035; sub = sub.copy()
        base = tuple(float(x) * s for x, s in zip(prm.get('base', (0.55, 0.5, 0.4)), (1.1, 1.0, 0.82)))
        K.grid(node, 'canvas', sub, dict(pr, base=base, seed=sd + 70 + pi_, stripe=None, panel=0.15), out=out, double=True, w=0.8)
        loop = np.concatenate([sub[0, :], sub[:, -1], sub[-1, ::-1], sub[::-1, 0]]); loop = loop + np.concatenate([N0[h0, w0:w0 + ww + 1], N0[h0:h0 + hh + 1, w0 + ww], N0[h0 + hh, w0:w0 + ww + 1][::-1], N0[h0:h0 + hh + 1, w0][::-1]]) * 0.0018
        K.tube(node, 'rope', loop[::2], 0.0024, m=4, prm={'seed': sd + 90 + pi_, 'base': (0.62, 0.58, 0.46), 'pitch': 0.01, 'strands': 1}, caps=(False, False), w=0.4)


# ------------------------------------------------------------------------------------------------- chain, float and other small parts
def chain(K, node, pts, nlinks, link=0.075, wire=0.0085, seed=1):
    """individually modelled chain links along a polyline; every other link is turned a quarter"""
    pts = np.asarray(pts, float); seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); tt = np.linspace(0, s[-1], nlinks + 1)
    Q = np.stack([np.interp(tt, s, pts[:, k]) for k in range(3)], 1)
    for i in range(nlinks):
        a = Q[i]; b = Q[i + 1]; ax = U(b - a); fr = KM.frame_from(ax); mid = 0.5 * (a + b); L = np.linalg.norm(b - a) * 0.62; Wl = L * 0.5
        side = fr[1] if i % 2 == 0 else fr[2]; ang = np.linspace(0, 2 * np.pi, 13)
        loop = np.array([mid + ax * L * math.cos(t) * (1.0) + side * Wl * math.sin(t) * 0.0 + fr[2 if i % 2 == 0 else 1] * Wl * math.sin(t) * 1.0 for t in ang]); loop = loop + side * 0.0
        K.tube(node, 'iron', loop, wire, m=5, prm={'rust': 0.92, 'seed': seed + i}, caps=(False, False), w=0.45)


def lathe_sphere(K, node, mat, c, r, prm, seg=14, rings=8, squash=1.0):
    prof = [(r * math.sin(t), r * squash * (-math.cos(t))) for t in np.linspace(0.05, np.pi - 0.05, rings)]
    K.lathe(node, mat, c, prof, seg=seg, prm=prm, w=0.8)


# ------------------------------------------------------------------------------------------------- per-piece extras (small nodes and hardware), called at the end of a max build
def extras(piece, K, ctx=None):
    {'relic_hull': ex_hull, 'lighthouse_stump': ex_lighthouse, 'crate_stack': ex_crates, 'cairn': ex_cairn, 'drying_rack': ex_rack, 'lean_to': ex_lean, 'rain_barrel': ex_barrel, 'wrecked_jetty': ex_jetty}[piece](K, ctx or {})


def take_stone(K, name, c, radii, rng, tone, note='a loose stone, can be lifted', flat=True):
    K.node(name, 'root', c, movable='take', note=note)
    KM.stone_at(K, name, c, radii, rng, tone, nu=14, nv=7, e=(3.2, 2.6), amp=0.13, flat=radii[1] * 0.4 if flat else None)


def ex_hull(K, ctx):
    T = ctx['T']; hp = ctx['hp']; rng = K.rnd('mxhull')
    # barnacle clusters on the hull side in the tide band
    items = []
    for k in range(260):
        u = 1.0 if rng.random() < 0.5 else -1.0; s = rng.uniform(0.08, 0.95); t = rng.uniform(0.40, 0.72); p = T(hp(s, t, u)); eps = 1e-3
        if not (0.04 < p[1] < 0.55) or abs(p[2]) < 0.2: continue
        nrm = U(np.cross(T(hp(s + eps, t, u)) - T(hp(s - eps, t, u)), T(hp(s, t + eps, u)) - T(hp(s, t - eps, u)))); nrm = nrm if nrm[2] * u > 0 else -nrm
        for j in range(5): items.append(dome(p + (rng.normal(size=3) * 0.025) * np.array([1, 0.4, 1]) + nrm * 0.014, nrm, rng.uniform(0.01, 0.02), rng.uniform(0.01, 0.018), 6, rng.uniform(0, 1)))
    add_soup(K, 'hull', 'barn', items)
    # a hatch wheel (rim, spokes and hub) on the bulkhead hatch, handle bar
    hc = ctx['hc']; Rr = ctx['Rr']; hn = Rr @ np.array([1.0, 0, 0]); fr = KM.frame_from(hn, (0, 1, 0)); cw = hc + hn * 0.09
    ring = np.array([cw + 0.17 * (math.cos(t) * fr[1] + math.sin(t) * fr[2]) for t in np.linspace(0, 2 * np.pi, 21)])
    K.tube('hatch', 'iron', ring, 0.014, m=6, prm={'rust': 0.9, 'seed': 910}, caps=(False, False), w=0.6)
    for k in range(5):
        t = 2 * np.pi * k / 5; K.tube('hatch', 'iron', [cw, cw + 0.17 * (math.cos(t) * fr[1] + math.sin(t) * fr[2])], 0.01, m=5, prm={'rust': 0.95, 'seed': 911 + k}, w=0.5)
    K.lathe('hatch', 'iron', hc + hn * 0.05, [(0.0, 0.0), (0.045, 0.0), (0.05, 0.03), (0.0, 0.06)], seg=10, prm={'rust': 0.9, 'seed': 920}, R=Rr @ KM.rot_z(math.radians(-90.0)), w=0.6)
    # a length of chain half buried in the shingle by the stern, and a mooring ring
    chain(K, 'body', [(-4.9, 0.03, 1.2), (-4.4, 0.05, 1.5), (-3.8, 0.04, 1.9), (-3.2, 0.06, 2.0), (-2.7, 0.03, 2.3)], 26, 0.075, 0.0085, 940)
    # two more loose plates, one torn at a corner
    for i, (cx, cz, tilt, yaw) in enumerate(((2.2, 3.1, 8, 40), (-4.4, -2.9, 66, 25))):
        nm = 'plate_%d' % (i + 4); K.node(nm, 'root', (cx, 0.0, cz), movable='take', note='a loose hull plate, salvage')
        R2 = KM.rot_y(math.radians(yaw)) @ KM.rot_z(math.radians(tilt)); c = np.array([cx, 0.45 * math.sin(math.radians(tilt)) + 0.05, cz]); a_, b_ = 0.62, 0.40
        gu = np.linspace(-a_, a_, 25); gv = np.linspace(-b_, b_, 17); Gu, Gv = np.meshgrid(gu, gv); Pp = np.stack([Gu, Gv * 0 + 0.0, Gv], -1); Pp[..., 1] += 0.018 * np.sin(Gu * 5) * np.cos(Gv * 4) + 0.012 * (Gu / a_) ** 2
        Pp = (Pp @ R2.T) + c; Pp[..., 1] = np.maximum(Pp[..., 1], 0.012); nrm = U(R2 @ np.array([0, 1, 0.0]))
        bite = np.sqrt((Gu - a_) ** 2 + (Gv + b_) ** 2) - (0.2 + 0.1 * math.sin(Gu.mean() + i)) + 0.05 * (TX.noise3(Pp.reshape(-1, 3).astype(np.float32), 18, 950 + i).reshape(Gu.shape) - 0.5)
        thick_mc(K, nm, Pp, Pp - nrm * 0.02, np.minimum(bite, 1.0), {'paint': (0.52, 0.56, 0.54), 'rust': 0.8, 'rivets': 0.1, 'seed': 960 + i}, {'rust': 1.0, 'seed': 965 + i, 'paint': None}, prm_rim={'rust': 1.0, 'seed': 970 + i}, noise_seed=980 + i)


def ex_lighthouse(K, ctx):
    rng = K.rnd('mxlh')
    # fallen dressed blocks, each its own node
    for i in range(12):
        a = math.pi / 2 + rng.normal(0, 0.5); rr = rng.uniform(1.2, 4.0); sz = rng.uniform(0.2, 0.32); c = (rr * math.cos(a), sz * 0.5, rr * math.sin(a))
        take_stone(K, 'stone_%02d' % (i + 1), c, (sz * 1.5, sz * 0.8, sz), rng, KM.tone_cycle(rng, ['warm', 'pale', 'grey']), 'a fallen block of the tower, can be lifted')
    lc = ctx['lc']; Rl = ctx['Rl']
    # a finial and a vent ball on the lantern roof, a copper drip ring and the door hinge of the lantern
    K.lathe('lantern', 'iron', lc, [(0.0, 1.98), (0.05, 1.99), (0.09, 2.04), (0.05, 2.1), (0.012, 2.12)], seg=12, prm={'rust': 0.5, 'paint': (0.20, 0.34, 0.30), 'seed': 990, 'galv': False}, R=Rl, w=0.7)
    for k in range(8):
        a = 2 * np.pi * k / 8; p = lc + Rl @ np.array([0.84 * math.cos(a), 0.6, 0.84 * math.sin(a)]); K.tube('lantern', 'iron', [p, p + Rl @ np.array([0.03 * math.cos(a), 0.0, 0.03 * math.sin(a)])], 0.012, m=5, prm={'rust': 0.9, 'seed': 995 + k}, w=0.4)
    # rubble: loose small stones in the breach
    for i in range(30):
        a = math.pi / 2 + rng.normal(0, 0.35); rr = rng.uniform(1.8, 3.4); sz = rng.uniform(0.05, 0.11)
        KM.stone_at(K, 'body', (rr * math.cos(a), sz * 0.4, rr * math.sin(a)), (sz * 1.3, sz * 0.6, sz), rng, KM.tone_cycle(rng, ['warm', 'pale', 'grey']), nu=10, nv=5, e=(3.0, 2.4), amp=0.14, flat=sz * 0.2)


def ex_crates(K, ctx):
    rng = K.rnd('mxcrate')
    for i in range(6):
        nm = 'plank_%02d' % (i + 5); x, z, yaw = rng.uniform(-1.4, 1.4), rng.uniform(-1.1, 1.2), rng.uniform(0, 180)
        K.node(nm, 'root', (x, 0.03, z), movable='take', note='a slat from a broken crate')
        KM.board(K, nm, (x, 0.028, z), (math.cos(math.radians(yaw)), 0.0, math.sin(math.radians(yaw))), (0, 1, 0), rng.uniform(0.5, 0.95), 0.09, 0.022, 'drift', 1000 + i, {'bleach': 0.8})
    # a rope tied round the middle crate with a knot and two tails
    c = np.array([0.55, 0.25, 0.1]); R = KM.eul(3, -14, 0); half = np.array([0.46, 0.0, 0.31])
    loop = [c + R @ np.array([sx * half[0], 0.02, sz * half[2]]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]
    rope(K, 'body', loop, 0.011, 1010)
    rope(K, 'body', [loop[0], loop[0] + (0.1, 0.0, -0.12), loop[0] + (0.2, -0.1, -0.2)], 0.011, 1011)


def crate_hardware(K, name, c, R, size):
    """iron corner straps with nail heads on a slatted crate"""
    L, H, Wd = size; items_pts = []; c = np.asarray(c, float)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for sy in (-1, 1):
                p0 = c + R @ np.array([sx * (L / 2 + 0.001), sy * (H / 2 - 0.045), sz * (Wd / 2 + 0.001)])
                K.box(name, 'iron', c + R @ np.array([sx * (L / 2 + 0.004), sy * (H / 2 - 0.06), sz * (Wd / 2 - 0.05)]), (0.006, 0.12, 0.05), R, {'rust': 0.85, 'seed': 1020 + int(sx + 2 * sz + 4 * sy + 8), 'paint': None}, uax=1, w=0.5)
                items_pts.append((c + R @ np.array([sx * (L / 2 + 0.008), sy * (H / 2 - 0.06), sz * (Wd / 2 - 0.05)]), R @ np.array([sx, 0, 0])))
    items = [dome(p, n, 0.0065, 0.0045, 6, 0.4 * i) for i, (p, n) in enumerate(items_pts)]
    add_soup(K, name, 'nail', items)


def ex_cairn(K, ctx):
    rng = K.rnd('mxcairn'); tones = ['grey', 'slate', 'warm', 'pale', 'rust', 'dark']
    for i in range(10):
        a = rng.uniform(0, 2 * np.pi); rr = rng.uniform(1.0, 1.4); sz = rng.uniform(0.04, 0.09)
        take_stone(K, 'stone_f%02d' % (i + 1), (rr * math.cos(a), sz * 0.3, rr * math.sin(a)), (sz * 1.3, sz * 0.6, sz), rng, tones[int(rng.integers(0, 6))], 'a small stone from the foot of the cairn')


def cairn_rag(K, top):
    """the tied rag: a strip of faded sailcloth with folds, a torn end, a stitched hem seam and a three-strand tie"""
    K.node('rag', 'root', (0.04, top - 0.05, 0.0), movable='swing', note='a rag of faded sailcloth tied to the cairn')
    nr_, nc = 6, 9; P = np.zeros((nr_, nc, 3))
    for i in range(nr_):
        for j in range(nc):
            t = j / (nc - 1); P[i, j] = (0.04 + 0.36 * t, top - 0.05 - 0.06 * i * 0.9 + 0.02 * t * math.sin(t * 5) - 0.09 * t ** 2, 0.02 * math.sin(t * 7 + i) + 0.002 * i + (-0.0675 + 0.027 * i) * 1.0 * 0.0 + np.linspace(-0.045, 0.045, nr_)[i])
    cloth(K, 'rag', P, {'base': (0.55, 0.50, 0.40), 'stripe': (0.3, 0.55, (0.28, 0.36, 0.45)), 'panel': 0.12, 'seed': 5}, w=0.6, out=(0, 0, 1), fold=0.45)
    rope(K, 'rag', [(0.0, top - 0.02, 0.05), (0.03, top - 0.045, -0.05), (0.05, top - 0.07, 0.04), (0.04, top - 0.05, 0.0)], 0.0065, 1100)


def ex_rack(K, ctx):
    rng = K.rnd('mxrack')
    # a sea-green glass float on a three-strand line from the ridge pole, a second spare plank
    K.node('float', 'root', (0.2, 1.62, 0.0), movable='take', note='a glass fishing float on a line')
    lathe_sphere(K, 'float', 'glass', (0.2, 1.62, 0.0), 0.11, {'seed': 1200}, seg=18, rings=11, squash=0.95)
    K.lathe('float', 'glass', (0.2, 1.62, 0.0), [(0.0, 0.1), (0.028, 0.105), (0.03, 0.125), (0.0, 0.126)], seg=10, prm={'seed': 1201}, w=0.5)
    rope(K, 'float', [(0.2, 1.745, 0.0), (0.19, 1.82, 0.0), (0.2, 1.94, 0.02)], 0.008, 1210)
    for k in range(2):
        a = np.pi * (0.1 + 0.8 * k); K.tube('float', 'rope', [(0.2 + 0.1 * math.cos(a), 1.6 + 0.1 * math.sin(a), 0.0), (0.2 + 0.07 * math.cos(a), 1.73, 0.0)], 0.0035, m=4, prm={'seed': 1220 + k, 'base': (0.55, 0.47, 0.34), 'pitch': 0.01, 'strands': 1}, w=0.3)
    # bolts and pegs through the A-frames
    pts = []
    for sgn in (-1, 1):
        for zs in (-1, 1):
            pts.append((sgn * 1.25 + 0.02 * zs, 1.7, zs * 0.12 + 0.0))
    nails(K, 'body', [(p[0], p[1], p[2] + 0.06 * (1 if p[2] > 0 else -1)) for p in pts], (0, 0, 1), 0.012, 0.01)
    for i in range(4):
        x = -1.6 + rng.uniform(0, 3.2); nm = 'plank_%02d' % (i + 2); z = rng.uniform(-0.9, 0.9)
        K.node(nm, 'root', (x, 0.04, z), movable='take', note='a spare driftwood board')
        KM.board(K, nm, (x, 0.035, z), (math.cos(i), 0.0, math.sin(i)), (0, 1, 0), 0.9, 0.12, 0.03, 'drift', 1230 + i, {'bleach': 0.9})


def ex_lean(K, ctx):
    rng = K.rnd('mxlean')
    # a dented iron pot with a rope bail beside the fire ring, tent pegs
    pc = (0.1, 0.0, 2.55)
    K.node('pot', 'root', (pc[0] - 0.55, 0.0, pc[2] + 0.1), movable='take', note='a dented iron pot with a rope handle')
    c0 = (pc[0] - 0.55, 0.0, pc[2] + 0.1)
    K.lathe('pot', 'iron', c0, [(0.0, 0.0), (0.1, 0.0), (0.15, 0.04), (0.17, 0.14), (0.165, 0.2), (0.155, 0.2), (0.16, 0.14), (0.14, 0.05), (0.0, 0.02)], seg=18, prm={'rust': 0.7, 'seed': 1300, 'paint': None}, w=0.9)
    rope(K, 'pot', [(c0[0] + 0.165 * math.cos(a), 0.2 + 0.14 * math.sin(a), c0[2] + 0.165 * 0.0 + 0.0) for a in np.linspace(0, np.pi, 9)], 0.007, 1301)
    for k in range(4):
        sg = 1 if k % 2 else -1; z = -1.2 + 0.8 * (k // 2) * 2.4 - 0.0; nm = 'stake_%02d' % (k + 1); x = sg * 1.68; c = (x, 0.0, z * 0.8)
        K.node(nm, 'root', c, movable='take', note='a tent peg of driftwood')
        KM.spar(K, nm, (x, 0.28, z * 0.8), (x + 0.08 * sg, -0.04, z * 0.8), 0.02, 0.013, 'drift', 1310 + k, wob=0.2, n=5, m=6)
    for i in range(5):
        nm = 'plank_%02d' % (20 + i); x, z = rng.uniform(-2.2, -1.8), rng.uniform(-1.0, 1.4)
        K.node(nm, 'root', (x, 0.05, z), movable='take', note='a stick of firewood')
        KM.board(K, nm, (x, 0.04, z), (math.cos(i * 1.3), 0.02, math.sin(i * 1.3)), (0, 1, 0), 0.8, 0.07, 0.05, 'drift', 1330 + i, {'bleach': 0.9})


def barrel_staves(K, bx, bz, hh, rr_fn):
    """oak staves one by one: painted ochre or pale blue-grey, chipped to bare wood, some shorter, with real thickness and gaps"""
    N = 22; rng = K.rnd('staves'); paints = [(0.66, 0.46, 0.22), (0.62, 0.69, 0.68), None, (0.60, 0.40, 0.19), (0.66, 0.46, 0.22), (0.58, 0.64, 0.64)]
    for k in range(N):
        a0 = 2 * np.pi * k / N; da = 2 * np.pi / N * 0.965; top = hh * (1 - 0.035 * float(rng.random() < 0.3) * rng.uniform(0.3, 1.0)); ny = 14; nx = 4
        ys = np.linspace(0, top, ny); ths = np.linspace(a0 - da / 2, a0 + da / 2, nx); rad = np.array([rr_fn(y) for y in ys])
        Pout = np.zeros((ny, nx, 3)); Pin = np.zeros((ny, nx, 3))
        for i, y in enumerate(ys):
            for j, t in enumerate(ths):
                rr = rad[i] / math.cos(t - a0); Pout[i, j] = (bx + rr * math.cos(t), y, bz + rr * math.sin(t)); Pin[i, j] = (bx + (rr - 0.022) * math.cos(t), y, bz + (rr - 0.022) * math.sin(t))
        pc = paints[k % len(paints)]; prm = {'tone': 'oak', 'bleach': 0.6, 'paint': pc, 'seed': 90 + k}; prm.update(variation(K, 'stave', k)); prm['wearx'] = (0.06, 0.0, prm['wearx'][2]); prm_in = {'tone': 'oak', 'seed': 140 + k, 'paint': None}
        KM.thick_surface(K, 'barrel', Pout, Pin, np.ones((ny - 1, nx - 1), bool), prm, prm_in, mat_out='wood', mat_in='wood', mat_rim='wood', prm_rim={'tone': 'oak', 'seed': 190 + k}, floor=0.0, w_in=0.4)


def ex_barrel(K, ctx):
    rng = K.rnd('mxbarrel'); bx, bz = ctx['bx'], ctx['bz']
    # a ring of squared stones round the foot of the barrel, as in the picture
    n = 14
    for i in range(n):
        a = 2 * np.pi * (i + 0.5) / n; rr = 0.44 + 0.02 * rng.random(); sz = rng.uniform(0.075, 0.1)
        take_stone(K, 'stone_%02d' % (i + 1), (bx + rr * math.cos(a), sz * 0.45, bz + rr * math.sin(a)), (sz * 1.4, sz * 0.8, sz * 0.95), rng, KM.tone_cycle(rng, ['grey', 'warm', 'pale', 'slate']), 'a stone of the ring round the barrel')
    # gutter: rolled bead along both lips, seam straps, end cap; downpipe: three straps with bolts and a flared mouth
    gz = 1.13; r = 0.065; xs = np.linspace(-1.6, 1.62, 40)
    for sgn in (-1, 1):
        pth = [(x, 1.78 - 0.035 * (x + 1.6) / 3.2 + 0.004, gz + sgn * r) for x in xs]; K.tube('gutter', 'iron', pth, 0.0085, m=6, prm={'galv': True, 'rust': 0.6, 'seed': 1400 + int(sgn > 0)}, caps=(True, True), w=0.5)
    for x in (-0.9, 0.3, 1.1):
        pth = [(x, 1.78 - 0.035 * (x + 1.6) / 3.2 - (r + 0.004) * math.sin(a), gz + (r + 0.004) * math.cos(a)) for a in np.linspace(0, np.pi, 16)]; K.tube('gutter', 'iron', pth, 0.006, m=5, prm={'galv': True, 'rust': 0.7, 'seed': 1410}, caps=(True, True), w=0.4)
    for yy, xx, zz in ((1.5, 1.52, gz + 0.02), (1.28, 1.42, gz + 0.02)):
        K.lathe('body', 'iron', (xx, yy, zz), [(0.037, -0.012), (0.04, -0.01), (0.04, 0.01), (0.037, 0.012)], seg=12, prm={'galv': True, 'rust': 0.8, 'seed': 1420}, w=0.4)
        nails(K, 'body', [(xx + 0.04, yy, zz), (xx - 0.04, yy, zz)], (1, 0, 0), 0.007, 0.005, 'rivet')
    K.lathe('body', 'iron', (1.30, 1.04, gz + 0.02), [(0.032, 0.0), (0.05, -0.05), (0.06, -0.08), (0.054, -0.08), (0.027, -0.01)], seg=14, prm={'galv': True, 'rust': 0.7, 'seed': 1430}, w=0.5)
    # hoop rivets: rows of round heads on every hoop, and the lid's iron ring handle
    for hy in (0.10, 0.28, 0.66, 0.84):
        rr = 0.285 + 0.05 * math.sin(math.pi * hy / 0.92) - 0.01 * abs(2 * hy / 0.92 - 1) + 0.01
        pts = [(bx + rr * math.cos(a), hy, bz + rr * math.sin(a)) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)]
        add_soup(K, 'barrel', 'rivet', [dome(p, (p[0] - bx, 0, p[2] - bz), 0.0075, 0.0055, 6, 0.3 * i) for i, p in enumerate(pts)])
    hh = 0.92; ring = [(bx + 0.18 + 0.03 * math.cos(a), hh + 0.035 + 0.03 * math.sin(a), bz) for a in np.linspace(0, 2 * np.pi, 13)]
    K.tube('lid', 'iron', ring, 0.0045, m=5, prm={'rust': 0.8, 'seed': 1440}, caps=(False, False), w=0.4)


def ex_jetty(K, ctx):
    rng = K.rnd('mxjetty')
    # through-bolts with washers at the cap beams, barnacle bands on the piles, a chain from the bollard
    xs = [-4.1, -2.75, -1.4, -0.05, 1.3, 2.65, 4.0]; pts = []
    for i in (1, 3, 4, 6):
        for z in (-0.72, 0.72):
            pts.append((xs[i] + 0.02, 1.2 + 0.07, z))
    add_soup(K, 'body', 'rivet', [dome(p, (0, 1, 0), 0.022, 0.014, 6, 0.4 * i) for i, p in enumerate(pts)])
    items = []
    for i, x in enumerate(xs):
        for sgn in (-1, 1):
            for k in range(14):
                a = rng.uniform(0, 2 * np.pi); y = rng.uniform(0.02, 0.55); n = (math.cos(a), 0.0, math.sin(a)); p = np.array([x + 0.02 + 0.1 * n[0], y, sgn * 0.72 + 0.1 * n[2]])
                for j in range(3): items.append(dome(p + rng.normal(size=3) * 0.012, n, rng.uniform(0.012, 0.022), rng.uniform(0.01, 0.016), 6, rng.uniform(0, 1)))
    add_soup(K, 'body', 'barn', items)
    chain(K, 'bollard', [(3.4, 1.55, 0.2), (3.38, 1.52, 0.38), (3.3, 1.45, 0.6), (3.2, 1.3, 0.72), (3.1, 1.1, 0.8)], 12, 0.07, 0.008, 1500)
    for i in range(6):
        nm = 'plank_%02d' % (40 + i); x, z = rng.uniform(-4.6, -2.0), rng.uniform(-1.2, 1.3)
        K.node(nm, 'root', (x, 0.07, z), movable='take', note='a fallen plank in the shingle')
        KM.board(K, nm, (x, 0.05, z), (math.cos(i * 1.1), 0.05, math.sin(i * 1.1)), (0, 1, 0), rng.uniform(0.9, 1.6), 0.18, 0.045, 'drift', 1510 + i, {'bleach': 0.8})


def barrel_lid(K, bx, bz, hh):
    """the lid as seven planks with two battens, so it reads as boards like the one in the picture"""
    R = 0.29; xs = np.linspace(-R, R, 8)
    for k in range(7):
        xm = 0.5 * (xs[k] + xs[k + 1]); ch = math.sqrt(max(R * R - max(abs(xs[k]), abs(xs[k + 1])) ** 2, 0.0004)) * 1.0 + 0.012
        board(K, 'lid', (bx + xm, hh + 0.017, bz), (0, 0, 1), (0, 1, 0), 2 * ch, (xs[k + 1] - xs[k]) - 0.006, 0.032, 'pale' if k % 3 else 'drift', 94 + k, {'bleach': 0.8})
    board(K, 'lid', (bx, hh + 0.047, bz + 0.1), (1, 0, 0), (0, 1, 0), 0.52, 0.065, 0.026, 'dark', 105, None)
    board(K, 'lid', (bx, hh + 0.047, bz - 0.12), (1, 0, 0), (0, 1, 0), 0.5, 0.065, 0.026, 'dark', 106, None)


# ------------------------------------------------------------------------------------------------- hull and tower plating
def _noise(P, s, seed):
    return TX.noise3(np.asarray(P, np.float32).reshape(-1, 3), s, seed).astype(float)


def hull_flat(K, name, P, nrm_out, margin, prm, th=0.02):
    """a flat plated panel (transom, foredeck, bulkhead) with true thickness and a torn hole edge"""
    P = np.asarray(P, float); nrm_out = U(nrm_out); sh = P.shape[:2]
    m = np.asarray(margin, float) + 0.05 * (_noise(P, 16, 311).reshape(sh) - 0.5) + 0.03 * (_noise(P, 55, 313).reshape(sh) - 0.5)
    m = np.minimum(m, (P[..., 1] + 0.1) * 2.0)
    prm = dict(prm); sd = int(prm.get('seed', 1))
    thick_mc(K, 'hull', P, P - nrm_out * th, m, prm, {'rust': 1.0, 'seed': sd + 1, 'paint': None}, prm_rim={'rust': 1.0, 'seed': sd + 2}, curl=0.012, noise_seed=sd + 7)


def hull_side(K, Pout, Pin, S, Tt, u, T, hp, ns, nt, Rr, off):
    """one side of the hull skin: decay field over the vertices, iso-line holes (no stair steps), 2.6 cm plate with a curled rim, lap straps over the seams with rivet heads"""
    sh = Pout.shape[:2]; hot = _noise(Pout, 1.35 * 1.0, 31 + int(u)).reshape(sh) * 0.0 + TX.fbm3(Pout.reshape(-1, 3).astype(np.float32), 1.35, 3, 31 + int(u)).reshape(sh)
    m = hot - (0.36 + 0.2 * np.exp(-((Tt - 0.0) / 0.1) ** 2) + 0.08 * np.exp(-((Tt - 0.65) / 0.1) ** 2))
    if u < 0:
        m = np.minimum(m, 0.35 * np.maximum(np.maximum(0.3 - S, S - 0.66), Tt - 0.62))
        m = np.minimum(m, 0.35 * np.maximum(np.maximum(0.18 - S, S - 0.3), Tt - 0.3))
    m = np.minimum(m, (Pout[..., 1] + 0.1) * 2.0)
    m = m + 0.05 * (_noise(Pout, 18, 321 + int(u)).reshape(sh) - 0.5) + 0.03 * (_noise(Pout, 60, 323).reshape(sh) - 0.5)
    pm = {'paint': (0.34, 0.41, 0.41) if u > 0 else (0.30, 0.37, 0.37), 'rust': 0.85, 'plates': (1.15, 0.62), 'rivets': 0.12, 'holes': 4.5, 'seed': 500 + int(u > 0) * 10}
    thick_mc(K, 'hull', Pout, Pin, m, pm, dict(pm, paint=None, seed=pm['seed'] + 1, rust=1.0, plates=None, holes=0), prm_rim=dict(rust=1.0, seed=pm['seed'] + 2), curl=0.016, noise_seed=330 + int(u > 0))
    su, sv = grid_sizes(Pout); NV = Pout - Pin; eps = 1e-3; rng = K.rnd('straps', int(u > 0)); items = []
    def outn(pts, tt, ss):
        nv = np.stack([sample_grid(NV[..., k], tt * nt, ss * ns) for k in range(3)], -1); return U(nv)
    def runs(ok):
        out = []; cur = []
        for i, o in enumerate(ok):
            if o: cur.append(i)
            if (not o or i == len(ok) - 1) and len(cur) > 2: out.append(cur); cur = []
            elif not o: cur = []
        return out
    k = 1
    while k * 1.15 / su < 0.985:
        sk = k * 1.15 / su; tt = np.linspace(0.0, 0.97, 30); pts = T(hp(sk, tt, u)); nv = outn(pts, tt, np.full(30, sk)); mv = sample_grid(m, tt * nt, np.full(30, sk) * ns)
        for r_ in runs((mv > 0.07) & (pts[:, 1] > 0.02)):
            pth = pts[r_] + nv[r_] * 0.0105; K.tube('hull', 'iron', pth, np.array([[0.0065, 0.034]] * len(pth)), m=6, prm={'rust': 0.9, 'seed': 560 + k, 'paint': (0.30, 0.36, 0.36)}, rect=6, ref=(0, 1, 0), caps=(True, True), w=0.7)
            ln = np.linalg.norm(np.diff(pth, axis=0), axis=1); cs = np.concatenate([[0], np.cumsum(ln)])
            for d in np.arange(0.05, cs[-1], 0.11):
                q = np.array([np.interp(d, cs, pth[:, c]) for c in range(3)]); n_ = nv[r_][int(np.argmin(abs(cs - d)))]; items.append(dome(q + n_ * 0.003, n_, 0.0075, 0.0055, 6, d * 9))
        k += 1
    k = 1
    while k * 0.62 / sv < 0.96:
        tk = k * 0.62 / sv; ss = np.linspace(0.03, 0.97, 30); pts = T(hp(ss, np.full(30, tk), u)); nv = outn(pts, np.full(30, tk), ss); mv = sample_grid(m, np.full(30, tk) * nt, ss * ns)
        for r_ in runs((mv > 0.07) & (pts[:, 1] > 0.02)):
            K.tube('hull', 'iron', pts[r_] + nv[r_] * 0.0085, np.array([[0.005, 0.026]] * len(r_)), m=6, prm={'rust': 0.9, 'seed': 580 + k, 'paint': (0.30, 0.36, 0.36)}, rect=6, ref=(0, 1, 0), caps=(True, True), w=0.6)
        k += 1
    add_soup(K, 'hull', 'rivet', items)


def tower(K, radius, top_h, R0, R1, H, wt, ch):
    """the masonry ring: pillowed blocks with recessed joints that line up with the baked courses, a broken top that follows block heights with chipped edges, 62 cm thick wall with a rim"""
    nth = 168; ny = 76; th = np.linspace(0, 2 * np.pi, nth + 1); Y = np.linspace(-0.06, 5.5, ny + 1); nb = int(np.maximum(3, np.round(2 * np.pi * 2.0 / 0.55)))
    blk = (np.arange(nth + 1) // (nth / nb)).astype(int)
    ac = (blk + 0.5) / nb * 2 * np.pi; tops = np.array([top_h(np.array([a]))[0] for a in ac])
    topcol = tops[np.minimum(blk, nb - 1)] if False else np.array([top_h(np.array([a]))[0] for a in (np.minimum(blk, nb - 1) + 0.5) / nb * 2 * np.pi])
    TH, YY = np.meshgrid(th, Y); R_ = radius(0.0) if False else None
    rad = R0 + (R1 - R0) * np.clip(YY / H, 0, 1)
    ang = np.arctan2(np.sin(TH), np.cos(TH)); ci = np.floor(YY / ch); fy = YY / ch - ci
    ja = (ang / (2 * np.pi) * nb + 0.5 * (ci % 2) + 0.11 * TX._hash(ci.astype(np.int64).ravel(), np.zeros(ci.size, np.int64), np.zeros(ci.size, np.int64), 700).reshape(ci.shape)) % 1.0
    bid = np.floor(ang / (2 * np.pi) * nb + 0.5 * (ci % 2)); rb = TX._hash(bid.astype(np.int64).ravel(), ci.astype(np.int64).ravel(), np.zeros(ci.size, np.int64), 701).reshape(ci.shape)
    pill = TX.sst(0.0, 0.14, ja) * TX.sst(0.0, 0.14, 1 - ja) * TX.sst(0.0, 0.2, fy) * TX.sst(0.0, 0.2, 1 - fy)
    relief = 0.026 * (1 - pill) + 0.012 * (rb - 0.5)
    r1 = rad + 0.012 * np.sin(YY * 7 + TH * 5) - relief; r0 = rad - wt
    Pout = np.stack([r1 * np.cos(TH), YY, r1 * np.sin(TH)], -1); Pin = np.stack([r0 * np.cos(TH), YY, r0 * np.sin(TH)], -1)
    sh = Pout.shape[:2]; top = np.broadcast_to(topcol[None, :], sh)
    m = top - YY + 0.10 * (_noise(Pout, 6.0, 641).reshape(sh) - 0.5) + 0.05 * (_noise(Pout, 22.0, 643).reshape(sh) - 0.5) - 0.04 * ((YY / ch) % 1.0 > 0.0)
    m[:, -1] = m[:, 0]; Pout[:, -1] = Pout[:, 0]; Pin[:, -1] = Pin[:, 0]
    thick_mc(K, 'tower', Pout, Pin, m, {'axis': (0.0, 0.0), 'radius': 2.0, 'course': ch, 'band': (0.4, 1.7, (0.40, 0.13, 0.10)), 'wash': (0.50, 0.48, 0.43), 'seed': 700}, {'axis': (0.0, 0.0), 'radius': 1.4, 'course': ch, 'wash': (0.33, 0.30, 0.26), 'seed': 701},
             mat_out='plaster', mat_in='plaster', mat_rim='stone', prm_rim={'tone': 'warm', 'seed': 702}, floor=0.0, w_in=0.55, curl=0.02, rim_w=0.7, noise_seed=650)
