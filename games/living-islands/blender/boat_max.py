"""MAX DETAIL LEVEL of the boats of The Gift (the rowing dinghy and the wreck of it): extra parts drawn on top of the hero level (the opt-in top level, see BOAT_MAX.md). Pure python + numpy, no Blender.
Used only by boat_model.build(boat, 'max'); hero, live and far never import this file (the hooks in boat_model.py are all gated on Q.get('mx'), which only the max level sets), so their output is byte for byte unchanged.
Everything is drawn into the nodes that already own the geometry (hull, oar_l, oar_r) so the page's lookups by name are unchanged; the only new node is `motor` (an outboard with a detailed cowl, scale 0.001 = hidden until a page scales it up).
Frame while building: +X forward (bow), +Y port, +Z up, metres, z = 0 is the design waterline (same as boat_model.py).
  planking     a clench nail head at every lap (every 9 cm, on the baked rove positions), a dark butt strip where the baked butt joints are, slightly wavy planks (per piece, about 1 mm),
               barnacles in clusters and weed fringes at the waterline, rib clench heads, gunwale cap nails, bevelled thwarts with through-bolts, floorboard screws
  oars         16-sided looms, stitched leather sleeves with rolled lips, a three-ring rope button, a copper tip band on the blade, painted blade end (starboard oar of the wreck snapped, with splinters)
  rowlocks     bolts through the blocks, socket flanges, a tether line
  bow          an iron fairlead pipe through the stem with flanges, the painter in three strands run through it, an eye splice with whipping
  painter      a three-strand coil, a cut-down bleach-bottle bailer with rim, handle and bottom, a net float with rope rings
  motor        a hidden outboard: lofted two-part cowl with a seam, vent slots, pull cord and handle, tiller, tapered leg, gearcase, skeg, anti-cavitation plate, three-blade prop, clamps
  wreck        torn plank ends with real thickness (end-grain caps) and splinter fans, sprung ribs with clench heads, moss, more barnacles and weed, an anchor with a chain run to the fairlead
No lettering anywhere (no names or numbers), no faces."""
import math
import numpy as np
import boat_model as BM
import boat_tex as BT

unit = BM.unit
TH_LAP, TH_PLANK = BM.TH_LAP, BM.TH_PLANK


# ------------------------------------------------------------------------------------------------- small helpers
def hull_pt(H, u, t, side, off=0.0):
    """point and outward normal on the OUTSIDE of the planking at (u, t) (the lap step included), port (side 0) or starboard (side 1)"""
    u, t = np.broadcast_arrays(np.asarray(u, float), np.asarray(t, float)); ns = H.ns
    k = np.clip(np.floor(t * ns + 1e-9), 0, ns - 1); S = np.clip(t * ns - k, 0, 1); N = H.nrm(u, t)
    P = H.surf(u, t) + N * (TH_LAP * (1 - S) + off)[..., None]
    if side: P = BM.mirror_pts(P); N = BM.mirror_pts(N)
    return P, N


def spline(pts, n=40):
    pts = np.asarray(pts, float); P = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]]); out = []; m = len(pts) - 1; per = max(2, n // m)
    for i in range(m):
        p0, p1, p2, p3 = P[i:i + 4]
        for s in np.linspace(0, 1, per, endpoint=False): out.append(0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s ** 3))
    out.append(pts[-1]); return np.array(out)


def resample(path, ds):
    path = np.asarray(path, float); seg = np.linalg.norm(np.diff(path, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)]); n = max(2, int(s[-1] / ds) + 1)
    q = np.linspace(0, s[-1], n); return np.stack([np.interp(q, s, path[:, i]) for i in range(3)], 1)


def nails(part, mat, sw, P, N, r, h, seg=6, top=0.6, rot=0.0):
    """many small domed heads at once: a frustum with a flat crown, the normal N the way the head faces. Each is 2*seg + seg triangles."""
    P = np.asarray(P, float).reshape(-1, 3); N = unit(np.asarray(N, float).reshape(-1, 3)); n = len(P)
    if n == 0: return
    r = np.broadcast_to(np.asarray(r, float), (n,)); h = np.broadcast_to(np.asarray(h, float), (n,))
    t = np.where(np.abs(N[:, 2:3]) < 0.9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]])); u = unit(np.cross(t, N)); v = np.cross(N, u)
    a = 2 * np.pi * np.arange(seg) / seg + rot; rad = np.cos(a)[None, :, None] * u[:, None, :] + np.sin(a)[None, :, None] * v[:, None, :]
    base = P[:, None, :] + r[:, None, None] * rad; topr = P[:, None, :] + N[:, None, :] * h[:, None, None] + (r * top)[:, None, None] * rad; ctr = P + N * h[:, None]
    V = np.concatenate([base, topr, ctr[:, None, :]], 1); nv = 2 * seg + 1
    nb = unit(rad * 0.95 + N[:, None, :] * 0.3); nt = unit(rad * 0.6 + N[:, None, :] * 0.8); NN = np.concatenate([nb, nt, N[:, None, :]], 1)
    tf = []
    for j in range(seg):
        j2 = (j + 1) % seg; tf += [(j, j2, seg + j2), (j, seg + j2, seg + j), (seg + j, seg + j2, 2 * seg)]
    F = (np.array(tf)[None] + (np.arange(n) * nv)[:, None, None]).reshape(-1, 3)
    uv = np.broadcast_to(BT.sw_uv(sw, 0.5, 0.5), (n * nv, 2))
    part.add(mat, V.reshape(-1, 3), NN.reshape(-1, 3), uv, F)


def strand_rope(part, path, r, pitch=0.055, nstr=3, seg=4, sw='rope2', caps=(True, True)):
    """a three-strand laid rope: each strand is its own tube that winds round the centre line once per `pitch`"""
    path = resample(path, pitch / 6.0); n = len(path); T = unit(np.gradient(path, axis=0)); U = np.zeros((n, 3)); V = np.zeros((n, 3)); f = BM.frame_from(T[0]); U[0] = f[1]; V[0] = f[2]
    for i in range(1, n):
        u = U[i - 1] - T[i] * np.dot(U[i - 1], T[i])
        if np.linalg.norm(u) < 1e-9: f = BM.frame_from(T[i]); u = f[1]
        U[i] = unit(u); V[i] = np.cross(T[i], U[i])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    for i in range(nstr):
        phi = 2 * np.pi * s / pitch + 2 * np.pi * i / nstr; off = 0.5 * r * (np.cos(phi)[:, None] * U + np.sin(phi)[:, None] * V)
        BM.add_tube(part, 'Boat', path + off, 0.5 * r, seg, sw, caps)


def chain(part, path, link=0.032, wire=0.0034, sw='chain'):
    """a chain: elliptic links of round wire, alternate links turned a quarter turn, set along a path"""
    pts = resample(path, link * 0.8)
    for i in range(len(pts) - 1):
        c = (pts[i] + pts[i + 1]) / 2; tg = unit(pts[i + 1] - pts[i]); f = BM.frame_from(tg, (0, 0, 1) if i % 2 == 0 else (0, 1, 0)); ey = f[1] if i % 2 == 0 else f[2]
        th = np.linspace(0, 2 * np.pi, 13); loop = c + np.outer(np.cos(th) * link * 0.5, tg) + np.outer(np.sin(th) * link * 0.30, ey)
        BM.add_tube(part, 'Boat', loop, wire, 4, sw, (False, False))


def butts_of(seed, side, k):
    """the butt joint positions that boat_tex.outer_band draws (same generator, same seed), as fractions along the strake"""
    sd = seed + 101 * k + 7919 * side; rng = np.random.default_rng(sd)
    return list(sorted(rng.uniform(0.12, 0.88, 2))) if k % 2 == 0 else list(sorted(rng.uniform(0.2, 0.8, 1)))


def pieces(brk, side, k):
    return [(0.0, 1.0)] if brk is None else brk.get('strake_u', {}).get((side, k), [(0.0, 1.0)])


def inside(ivs, u, pad=0.01): return any(a + pad <= u <= b - pad for a, b in ivs)


# ------------------------------------------------------------------------------------------------- planking
def lap_nails(H, part, spec, brk, rng):
    """a clench nail head every 9 cm along the lap (on the roves that the baked atlas paints), both sides, strakes 2 to the top"""
    L = H.L; us_all = np.arange(1, int(0.98 * L / 0.09)) * 0.09 / L; ns = H.ns
    for side in (0, 1):
        for k in range(1, ns):
            ivs = pieces(brk, side, k); us = np.array([u for u in us_all if inside(ivs, u)])
            if not len(us): continue
            t = np.full_like(us, (k + 0.13) / ns); P, N = hull_pt(H, us, t, side, off=-0.0004)
            nails(part, 'Boat', 'iron', P, N, 0.0058, 0.0030, 6, 0.62)


def butt_strips(H, part, spec, brk, seed):
    """a thin dark butt strip where a plank ends (the same places as the baked butt joints), 4 mm wide and 2 mm proud"""
    ns = H.ns
    for side in (0, 1):
        for k in range(ns):
            ivs = pieces(brk, side, k)
            for ub in butts_of(seed, side, k):
                if not inside(ivs, ub, 0.02): continue
                t0, t1 = k / ns, (k + 1) / ns; tm = (t0 + t1) / 2; P, N = hull_pt(H, ub, tm, side, off=0.0005)
                e = 1e-3; du = hull_pt(H, ub + e, tm, side)[0] - hull_pt(H, ub - e, tm, side)[0]; dt = hull_pt(H, ub, tm + 0.004, side)[0] - hull_pt(H, ub, tm - 0.004, side)[0]
                hgt = float(np.linalg.norm(dt)) / 0.008 * (t1 - t0) * 0.80
                ex = unit(du); ez = unit(N); ey = np.cross(ez, ex); R = np.stack([ex, ey, ez], 1)
                BM.add_box(part, 'Boat', P, (0.004, hgt, 0.0036), R, 'tar', 0)


def wavy_off(U, k, side, amp=0.0012):
    """a gentle hand-planked waviness (about 1 mm) of one plank piece; gated into _shell_piece by the max level only"""
    ph = 1.7 * k + 2.3 * side
    return amp * np.sin(U * (7.0 + 1.3 * k) + ph) * np.sin(U * 2.9 + 0.7 * ph)


def rib_nails(H, part, spec, Q, brk):
    """clench heads where a rib crosses each lap, inside"""
    L = H.L; gap = spec.get('rib_gap', 0.26) / max(Q['ribs'], 0.01); n = max(3, int(L / gap)); xs = np.linspace(0.42, L - 0.5, n); ns = H.ns
    for i, x in enumerate(xs):
        if brk is not None and i in brk.get('ribs', {}): continue
        u = H.u_at_x(x, -spec['draft'] * 0.5)
        for side in (0, 1):
            t = np.array([(k + 0.2) / ns for k in range(1, ns)]); P = H.surf(u, t); N = H.nrm(u, t); off = -(TH_PLANK + 0.0035) - 0.0085
            P = P + N * off; N = -N
            if side: P = BM.mirror_pts(P); N = BM.mirror_pts(N)
            nails(part, 'Boat', 'iron', P, N, 0.0062, 0.0030, 6, 0.6)


def gunwale_nails(H, part, spec, Q):
    """cap nails along the gunwale capping, every 11 cm on the centre line"""
    us = np.linspace(0.04, 0.95, 60); P = BM.rail_path(H, us, np.ones_like(us), 0.0, 0.012); seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    q = np.arange(0.05, s[-1], 0.11); pts = np.stack([np.interp(q, s, P[:, i]) for i in range(3)], 1) + np.array([0, 0, 0.0105])
    for side in (0, 1):
        pp = BM.mirror_pts(pts) if side else pts
        nails(part, 'Boat', 'iron', pp, np.tile([0, 0, 1.0], (len(pp), 1)), 0.0055, 0.0028, 6, 0.6)


def barnacles(H, part, rng, n_clusters, brk=None, per=(5, 12), zr=(-0.15, -0.004)):
    """barnacle clusters on the planking at and below the waterline: small fluted cones of several sizes"""
    Ps = []; Ns = []; rs = []
    for _ in range(n_clusters):
        side = int(rng.integers(0, 2)); u0 = rng.uniform(0.06, 0.94); z0 = rng.uniform(zr[0], zr[1]); k0 = int(H.t_at_z(u0, z0) * H.ns)
        if brk is not None and not inside(pieces(brk, side, min(k0, H.ns - 1)), u0): continue
        for _ in range(int(rng.integers(per[0], per[1] + 1))):
            u = float(np.clip(u0 + rng.normal(0, 0.012), 0.02, 0.98)); z = float(np.clip(z0 + rng.normal(0, 0.012), zr[0] - 0.01, 0.02)); t = float(H.t_at_z(u, z))
            P, N = hull_pt(H, u, t, side, off=-0.0006); Ps.append(P); Ns.append(N); rs.append(rng.uniform(0.0045, 0.011))
    if Ps:
        rs = np.array(rs); nails(part, 'Boat', 'barnacle', np.array(Ps), np.array(Ns), rs, rs * 0.85, 7, 0.55)


def weed_fringe(H, part, rng, n, length=(0.08, 0.22)):
    """ribbons of weed hanging down the planking from the waterline"""
    for _ in range(n):
        side = int(rng.integers(0, 2)); u = rng.uniform(0.08, 0.92); ln = rng.uniform(*length); z0 = rng.uniform(-0.03, 0.0); zs = np.linspace(z0, z0 - ln, 6)
        pts = []
        for j, z in enumerate(zs):
            t = float(H.t_at_z(u + 0.004 * math.sin(j * 1.3 + u * 40), z)); P, N = hull_pt(H, u + 0.004 * math.sin(j * 1.3 + u * 40), t, side, off=0.006 + 0.008 * math.sin(j * 0.9 + u * 30) ** 2); pts.append(P)
        BM.add_tube(part, 'BoatTwo', np.array(pts), np.linspace(0.0055, 0.0012, 6), 4, 'weedmax', (False, False))


# ------------------------------------------------------------------------------------------------- inside: thwarts, floor, rowlocks
def bev_thwart(part, x, half, ztop):
    """a thwart with chamfered edges (an octagonal section) and through-bolt heads at both ends"""
    w, h, c = 0.25, 0.028, 0.0065; poly = [(-w / 2 + c, -h / 2), (w / 2 - c, -h / 2), (w / 2, -h / 2 + c), (w / 2, h / 2 - c), (w / 2 - c, h / 2), (-w / 2 + c, h / 2), (-w / 2, h / 2 - c), (-w / 2, -h / 2 + c)]
    BM.add_prism(part, 'Boat', poly, np.array([x, 0, ztop - 0.014]), np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), 2 * half, 'thwart')
    for sg in (1, -1):
        for dx in (-0.07, 0.07):
            nails(part, 'Boat', 'iron', [[x + dx, sg * (half - 0.03), ztop]], [[0, 0, 1.0]], 0.0085, 0.0045, 6, 0.7)


def floor_nails(part, xa, xb, y, bw, zf):
    pts = [[xa + 0.05, y - bw * 0.28, zf + 0.01], [xa + 0.05, y + bw * 0.28, zf + 0.01], [xb - 0.05, y - bw * 0.28, zf + 0.01], [xb - 0.05, y + bw * 0.28, zf + 0.01]]
    nails(part, 'Boat', 'iron', pts, np.tile([0, 0, 1.0], (4, 1)), 0.0058, 0.0028, 6, 0.6)


def rowlock_extras(H, part, spec, x_r):
    """bolts through the blocks, a socket flange under each crutch and a short tether line to the inwale"""
    for sg in (1, -1):
        zs = H.sheer_z(x_r); y = sg * H.y_inner(x_r, zs - 0.01, -0.025); yc = y - sg * 0.015; ztop = zs + 0.036
        pts = [[x_r + dx, yc + dy, ztop] for dx in (-0.055, 0.055) for dy in (-0.012, 0.012)]
        nails(part, 'Boat', 'iron', pts, np.tile([0, 0, 1.0], (4, 1)), 0.0075, 0.0042, 6, 0.7)
        nails(part, 'Boat', 'iron', [[x_r, y + sg * 0.012, zs + 0.036]], [[0, 0, 1.0]], 0.020, 0.005, 10, 0.85)
        p0 = np.array([x_r + 0.01, y + sg * 0.012, zs + 0.06]); p1 = np.array([x_r + 0.06, y - sg * 0.02, zs + 0.01]); p2 = np.array([x_r + 0.13, y - sg * 0.045, zs + 0.034])
        strand_rope(part, spline([p0, p1, p2], 14), 0.0042, 0.02, 3, 3)


# ------------------------------------------------------------------------------------------------- oars
def oar_extras(part, axis, sgn, inboard, out, snap=False):
    """leather sleeve with stitching and rolled lips, rope button, copper tip band; axis is the oar's unit direction (towards the blade), sgn the side"""
    flip = np.array([1.0, sgn, 1.0]); A = lambda v: axis * v * flip
    # sleeve: 26 cm of leather, a rolled lip at each end, 13 stitches along the seam on the upper side
    s0, s1 = -0.13, 0.13
    BM.add_tube(part, 'Boat', np.array([A(s0), A(s1)]), 0.0285, 14, 'leather', (True, True))
    for s_ in (s0, s1):
        c = A(s_); f = BM.frame_from(axis * flip, (0, 0, 1)); ang = np.linspace(0, 2 * np.pi, 15); ring = c + np.outer(np.cos(ang) * 0.0295, f[1]) + np.outer(np.sin(ang) * 0.0295, f[2])
        BM.add_tube(part, 'Boat', ring, 0.0042, 5, 'leather', (False, False))
    f = BM.frame_from(axis * flip, (0, 0, 1)); top = f[2]
    for s_ in np.linspace(s0 + 0.02, s1 - 0.02, 13):
        c = A(s_) + top * 0.0292; BM.add_tube(part, 'Boat', np.array([c - f[1] * 0.007, c + f[1] * 0.007]), 0.0013, 3, 'rope2', (True, True))
    # rope button: three turned rings inboard of the sleeve
    for s_ in (-0.185, -0.205, -0.225):
        c = A(s_); ang = np.linspace(0, 2 * np.pi, 15); ring = c + np.outer(np.cos(ang) * 0.0255, f[1]) + np.outer(np.sin(ang) * 0.0255, f[2]); BM.add_tube(part, 'Boat', ring, 0.0062, 5, 'rope2', (False, False))
    # grip: ridged end
    for s_ in np.linspace(-inboard + 0.03, -inboard + 0.14, 4):
        c = A(s_); ang = np.linspace(0, 2 * np.pi, 13); ring = c + np.outer(np.cos(ang) * 0.0225, f[1]) + np.outer(np.sin(ang) * 0.0225, f[2]); BM.add_tube(part, 'Boat', ring, 0.0022, 4, 'oar', (False, False))
    if snap: return
    # copper tip band on the blade end
    bl = np.linspace(out - 0.075, out, 4); pb = np.array([A(v) for v in bl]); wid = np.interp(bl, [out - 0.075, out], [0.074, 0.046]); thk = np.interp(bl, [out - 0.075, out], [0.0115, 0.0055])
    BM.add_tube(part, 'Boat', pb, np.stack([wid + 0.0016, thk + 0.0016], 1), 14, 'copper', (False, False), ref=(0, 0, 1))


def splinters(part, c, direction, widths, count, rng, length=(0.02, 0.09), sw='endgrain', thick=0.0065):
    """a fan of torn splinters from a broken end c, pointing along `direction`, each a tapered wedge"""
    d = unit(direction); f = BM.frame_from(d, (0, 0, 1))
    for i in range(count):
        off = f[1] * (rng.uniform(-1, 1) * widths) + f[2] * (rng.uniform(-1, 1) * thick * 0.8); ln = rng.uniform(*length); w = rng.uniform(0.004, 0.0085)
        pts = np.array([c + off + d * (ln * q) + f[1] * (0.012 * q * q * rng.uniform(-1, 1)) for q in np.linspace(0, 1, 4)])
        BM.add_tube(part, 'Boat', pts, np.stack([np.linspace(w, 0.0004, 4), np.linspace(thick, 0.0006, 4)], 1), 4, sw, (False, True), ref=(0, 0, 1))


# ------------------------------------------------------------------------------------------------- bow: fairlead, painter, bailer, float
def stem_frame(H, t):
    ts = np.array([t - 0.02, t + 0.02]); line = H.surf(np.ones(2), ts); line[:, 1] = 0; d = unit(line[1] - line[0]); out = unit(np.cross(d, np.array([0, 1.0, 0]))); out = out * np.sign(out[0] + 1e-9)
    return H.surf(1.0, t) * np.array([1, 0, 1.0]), out


def fairlead(H, part, t=0.80):
    """an iron pipe through the stem for the painter, with a flange on each face"""
    c, out = stem_frame(H, t); a = c - out * 0.055; b = c + out * 0.02 + out * 0.012
    BM.add_tube(part, 'Boat', np.array([a, (a + b) / 2, b]), 0.0125, 10, 'iron', (True, True))
    nails(part, 'Boat', 'iron', [c + out * 0.017], [out], 0.030, 0.005, 12, 0.80); nails(part, 'Boat', 'iron', [c - out * 0.03], [-out], 0.030, 0.005, 12, 0.80)
    return a, b, out, c


def painter_and_bailer(H, part, spec, Q, rng):
    """the max painter, mooring line, bailer and net float"""
    L = H.L; zf = BM.floor_z(spec); wreck = spec['pal'] == 'wreck'
    a, b, out, cst = fairlead(H, part)
    cc = np.array([L - 0.62, 0.02, zf + 0.012]); coil = BM.coil_path(cc, 0.115, 0.08, 3.0, 40, cc[2] + 0.009, 0.0135)
    tail = spline([coil[-1], np.array([L - 0.50, 0.0, coil[-1][2] + 0.04]), np.array([L - 0.34, -0.02, zf + 0.12]), a - out * 0.01], 18)
    strand_rope(part, coil, 0.0085, 0.055, 3, 4)
    strand_rope(part, np.vstack([tail, b + out * 0.02]), 0.0085, 0.055, 3, 4)
    # outboard of the fairlead: the line hangs against the stem and ends in an eye splice with whipping
    hang = [b + out * 0.012, b + out * 0.016 + np.array([0.0, 0, -0.07]), b + out * 0.016 + np.array([0.0, 0.0, -0.17]), b + out * 0.012 + np.array([0.0, 0.0, -0.26])]
    strand_rope(part, spline(hang, 14), 0.0085, 0.055, 3, 4)
    eye_c = hang[-1] + np.array([0.0, 0.0, -0.035]); ang = np.linspace(0, 2 * np.pi, 21); eye = eye_c + np.outer(np.cos(ang) * 0.028, [0, 1.0, 0]) + np.outer(np.sin(ang) * 0.036, [0, 0, 1.0])
    strand_rope(part, eye, 0.0075, 0.05, 3, 3, caps=(False, False))
    for dz in (0.0, 0.012, 0.024):                                   # whipping: three turns of tarred twine round the line above the eye
        cw = hang[-1] + np.array([0.0, 0.0, 0.004 - dz]); ring = np.array([cw + np.array([math.cos(q) * 0.0105, math.sin(q) * 0.0105, 0.0]) for q in np.linspace(0, 2 * np.pi, 11)])
        BM.add_tube(part, 'Boat', ring, 0.0020, 4, 'tar', (False, False))
    # bailer: a bleach bottle cut down: two skins with a rim bead, a bottom, a handle
    bx = spec['thw'][0] * L + 0.30; by = -0.30; zb = zf + 0.01; R_ = 0.045; Hh = 0.13
    th = np.linspace(-1.1 * np.pi, 0.1 * np.pi, 22); hh = np.linspace(0, 1, 7); TH_, HH_ = np.meshgrid(th, hh); cut = 1 - 0.45 * (1 - np.cos(TH_ + np.pi / 2)) / 2
    for rr_, sgn in ((R_, 1), (R_ - 0.0022, -1)):
        P = np.stack([bx + HH_ * Hh * cut, by + rr_ * np.cos(TH_), zb + R_ + rr_ * np.sin(TH_)], -1); ctr = np.stack([bx + HH_ * Hh * cut, np.full_like(TH_, by), np.full_like(TH_, zb + R_)], -1)
        BM.add_grid(part, 'BoatTwo', P, BT.sw_uv('plastic', np.clip((TH_ + 1.1 * np.pi) / (1.2 * np.pi), 0, 1), HH_), hint=(P - ctr) * sgn)
    rim = np.stack([bx + Hh * cut[-1], by + R_ * np.cos(th), zb + R_ + R_ * np.sin(th)], -1); BM.add_tube(part, 'BoatTwo', rim, 0.0028, 5, 'plastic', (True, True))
    bot = np.stack([np.full_like(th, bx), by + R_ * np.cos(th), zb + R_ + R_ * np.sin(th)], -1); cen = np.array([bx, by, zb + R_]); Pb = np.vstack([bot, cen]); m = len(th)
    Fb = np.array([[i, i + 1, m] for i in range(m - 1)]); part.add('BoatTwo', Pb, np.tile([-1.0, 0, 0], (m + 1, 1)), np.full((m + 1, 2), BT.sw_uv('plastic', 0.5, 0.5)), Fb)
    hp = spline([[bx + 0.025, by - R_ * 0.98, zb + R_ + 0.004], [bx + 0.045, by - R_ - 0.03, zb + R_ + 0.012], [bx + 0.085, by - R_ - 0.028, zb + R_ + 0.01], [bx + 0.105, by - R_ * 0.97, zb + R_ + 0.0]], 12)
    BM.add_tube(part, 'BoatTwo', hp, 0.0062, 6, 'plastic', (True, True))
    if not wreck:
        # a net float lashed in the bow: a woven-cord ball with three rope rings and a toggle
        xf = L - 1.18; yf = BM.fit_y(H, xf, zf + 0.15, -0.30, 0.085); rf = 0.075; cf = np.array([xf, yf, zf + 0.012 + rf])
        BM.add_sphere(part, 'Boat', cf, (rf, rf, rf * 0.96), 'float', 14, 9)
        for pl in ('xy', 'yz', 'xz'): BM.add_tube(part, 'Boat', BM.torus_path(cf, rf + 0.0016, pl, 18), 0.0030, 4, 'rope2', (False, False))
        BM.add_tube(part, 'Boat', np.array([cf + [0, 0, rf * 0.96], cf + [0.03, 0.01, rf * 0.96 + 0.035], cf + [0.06, 0.03, rf * 0.96 + 0.02]]), 0.0045, 4, 'rope2', (True, True))


# ------------------------------------------------------------------------------------------------- wreck: torn ends, moss, anchor
def torn_ends(H, part, brk, rng):
    """end-grain caps with real thickness at every torn plank end, and a fan of splinters on each"""
    ns = H.ns; nj = 9
    for (side, k), ivs in brk.get('strake_u', {}).items():
        t0, t1 = k / ns, (k + 1) / ns
        for (u0, u1) in ivs:
            for u, sgn in ((u0, -1), (u1, 1)):
                if (u <= 0.001 and sgn < 0) or (u >= 0.999 and sgn > 0): continue
                ts = t0 + (t1 - t0) * np.linspace(0, 1, nj); S = (ts - t0) / (t1 - t0); uu = np.full(nj, u)
                Po, No = hull_pt(H, uu, ts, side); Pi = H.surf(uu, ts) - H.nrm(uu, ts) * TH_PLANK
                if side: Pi = BM.mirror_pts(Pi)
                e = 1e-3; tg = hull_pt(H, u + e, ts[nj // 2], side)[0] - hull_pt(H, u - e, ts[nj // 2], side)[0]; tg = unit(tg)
                jag = (rng.random(nj) - 0.5) * 0.018 * np.sin(np.linspace(0, np.pi, nj)) ** 0.5
                Po2 = Po + tg * (sgn * jag)[:, None]; Pi2 = Pi + tg * (sgn * (jag + (rng.random(nj) - 0.5) * 0.01))[:, None]
                G = np.stack([Po2, Pi2], 0); UV = BT.sw_uv('endgrain', np.array([np.linspace(0.1, 0.9, nj)] * 2), np.array([[0.2] * nj, [0.8] * nj]))
                BM.add_grid(part, 'BoatTwo', G, UV, hint=np.broadcast_to(tg * sgn, G.shape))
                mid = (Po2[nj // 2] + Pi2[nj // 2]) / 2; splinters(part, mid, tg * sgn, 0.03, 4, rng)


def moss(H, part, brk, rng, n=30):
    """moss cushions on the inside of the wreck's lower planking and on the broken edges"""
    ns = H.ns
    for _ in range(n):
        side = int(rng.integers(0, 2)); k = int(rng.integers(0, 3)); u = rng.uniform(0.2, 0.9)
        if not inside(pieces(brk, side, k), u, 0.03): continue
        t = (k + rng.uniform(0.2, 0.8)) / ns; P = H.surf(u, t) - H.nrm(u, t) * (TH_PLANK + 0.003)
        if side: P = BM.mirror_pts(P)
        BM.add_sphere(part, 'Boat', P, (rng.uniform(0.025, 0.07), rng.uniform(0.02, 0.05), 0.008), 'moss', 9, 5, bump=0.35, rng=rng)


def anchor_and_chain(H, part, spec, a_end):
    """a small fisherman's anchor lying in the bow with its chain run to the fairlead"""
    L = H.L; z0 = BM.floor_z(spec) + 0.13; a0 = np.array([L - 2.05, -0.12, z0]); iron = 'chain'; sc = 0.75
    BM.add_cyl(part, 'Boat', a0, a0 + np.array([0.80 * sc, 0.0, 0.04]), 0.017, 8, iron)
    BM.add_cyl(part, 'Boat', a0 + np.array([0.68 * sc, -0.27 * sc, 0.04]), a0 + np.array([0.68 * sc, 0.27 * sc, 0.04]), 0.013, 8, iron)
    for sg in (1, -1):
        arm = np.array([[a0[0] - 0.02, a0[1] + sg * (0.04 + 0.22 * sc * math.sin(t)), a0[2] - 0.01 + 0.10 * sc * (1 - math.cos(t))] for t in np.linspace(0, 1.2, 8)])
        BM.add_tube(part, 'Boat', arm, np.linspace(0.016, 0.011, 8), 6, iron, (True, True))
        fl = arm[-1]; BM.add_prism(part, 'Boat', [(-0.035, 0), (0.035, 0), (0.0, 0.07)], fl, np.array([1.0, 0, 0]), np.array([0, sg * 0.4, 1.0]), 0.012, 'chain')
    ring_c = a0 + np.array([0.80 * sc + 0.03, 0.0, 0.04]); BM.add_tube(part, 'Boat', BM.torus_path(ring_c, 0.04, 'xz', 14), 0.008, 5, iron, (False, False))
    path = spline([ring_c + np.array([0.04, 0, 0.0]), ring_c + np.array([0.30, 0.10, 0.03]), ring_c + np.array([0.55, -0.05, 0.05]), ring_c + np.array([0.85, 0.02, 0.07]), a_end], 28)
    chain(part, path, 0.034, 0.0034)


# ------------------------------------------------------------------------------------------------- the hidden outboard
def loft(part, mat, sw, secs, seg=28, cap_top=True, p=2.4):
    """lofted rings of rounded-rectangle (superellipse) section: secs = [(z, cx, cy, rx, ry), ...] bottom to top"""
    a = np.linspace(0, 2 * np.pi, seg + 1); ca, sa = np.cos(a), np.sin(a); e = 2.0 / p
    G = np.array([[[cx + rx * np.sign(c) * abs(c) ** e, cy + ry * np.sign(s) * abs(s) ** e, z] for c, s in zip(ca, sa)] for (z, cx, cy, rx, ry) in secs]); nz = len(secs)
    cen = np.array([[[cx, cy, z]] * (seg + 1) for (z, cx, cy, rx, ry) in secs]); U, V = np.meshgrid(np.linspace(0, 1, seg + 1), np.linspace(0, 1, nz))
    BM.add_grid(part, mat, G, BT.sw_uv(sw, U, V), hint=G - cen)
    if cap_top:
        z, cx, cy, rx, ry = secs[-1]; ring = G[-1, :-1]; Pc = np.vstack([ring, [cx, cy, z + 0.004]]); m = len(ring); F = np.array([[i, (i + 1) % m, m] for i in range(m)])
        part.add(mat, Pc, np.tile([0, 0, 1.0], (m + 1, 1)), np.full((m + 1, 2), BT.sw_uv(sw, 0.5, 0.95)), F)


def revolve_x(part, mat, sw, c, prof, seg=20):
    """a body of revolution about the x axis through c: prof = [(x, radius), ...] from the tail to the nose"""
    a = np.linspace(0, 2 * np.pi, seg + 1); G = np.array([[[c[0] + x, c[1] + r * np.cos(q), c[2] + r * np.sin(q)] for q in a] for x, r in prof]); cen = np.array([[[c[0] + x, c[1], c[2]]] * (seg + 1) for x, r in prof])
    U, V = np.meshgrid(np.linspace(0, 1, seg + 1), np.linspace(0, 1, len(prof))); BM.add_grid(part, mat, G, BT.sw_uv(sw, U, V), hint=G - cen)


def build_motor(nodes, H, spec):
    """the outboard: pivot on the steering axis at the transom top; parts are built in build-frame coordinates (shifted by the pivot)"""
    p0 = np.array([-0.12, 0.0, H.sheer_z(0.0) + 0.0]); nd = BM.Node('motor', 'boat', p0, 'optional outboard motor with a detailed cowl; hidden at rest by scale 0.001 (set the scale to 1 to show it); pivot on the steering axis at the transom top, rotate about Z to steer; +X is forward'); nd.hide = True
    pt = nd.part; S = lambda v: np.asarray(v, float) + p0
    lower = [(0.04, 0.0, 0, 0.112, 0.082), (0.09, 0.0, 0, 0.122, 0.092), (0.15, 0.0, 0, 0.126, 0.096), (0.205, 0.0, 0, 0.124, 0.095)]
    upper = [(0.20, 0.0, 0, 0.124, 0.095), (0.25, 0.0, 0, 0.120, 0.092), (0.30, 0.0, 0, 0.108, 0.082), (0.345, 0.0, 0, 0.088, 0.066), (0.38, 0.0, 0, 0.060, 0.044), (0.395, 0.0, 0, 0.030, 0.022)]
    allsec = [(z, cx + p0[0], cy, rx, ry) for (z, cx, cy, rx, ry) in lower + upper[1:]]; allsec = [(z + p0[2], cx, cy, rx, ry) for (z, cx, cy, rx, ry) in allsec]
    loft(pt, 'Boat', 'cowl', allsec, 30, True, 2.6)
    for sgy in (1, -1):                                                             # vent slots on both sides
        for i in range(5): BM.add_box(pt, 'Boat', S([-0.005 + 0.0, sgy * 0.0925, 0.19 + i * 0.016]), (0.075, 0.006, 0.0075), None, 'rubber', 0)
    BM.add_box(pt, 'Boat', S([0.0, 0.0, 0.052]), (0.14, 0.11, 0.012), None, 'iron', 0)                        # bottom cowl lip
    cord = spline([S([0.118, 0.0, 0.30]), S([0.16, 0.0, 0.30]), S([0.20, 0.0, 0.265]), S([0.215, 0.0, 0.25])], 10); strand_rope(pt, cord, 0.0035, 0.02, 3, 3)
    BM.add_tube(pt, 'Boat', np.array([S([0.215, -0.04, 0.25]), S([0.215, 0.04, 0.25])]), 0.011, 8, 'rubber', (True, True))
    BM.add_tube(pt, 'Boat', np.array([S([0.10, -0.075, 0.12]), S([0.135, -0.09, 0.115])]), 0.010, 6, 'iron', (True, True))   # fuel connector
    hose = spline([S([0.135, -0.09, 0.115]), S([0.25, -0.13, 0.10]), S([0.38, -0.09, 0.03]), S([0.55, -0.12, -0.04])], 16); BM.add_tube(pt, 'Boat', hose, 0.0068, 6, 'rubber', (True, True))
    nails(pt, 'Boat', 'iron', [S([0.1234, 0.045, 0.255])], [[1.0, 0, 0]], 0.012, 0.012, 8, 0.8)            # choke knob
    leg = [(-0.52, 0.0, 0, 0.050, 0.034), (-0.42, 0.0, 0, 0.054, 0.036), (-0.25, 0.0, 0, 0.062, 0.040), (-0.10, 0.0, 0, 0.068, 0.044), (0.02, 0.0, 0, 0.076, 0.050), (0.05, 0.0, 0, 0.080, 0.056)]
    loft(pt, 'Boat', 'enamel', [(z + p0[2], cx + p0[0], cy, rx, ry) for (z, cx, cy, rx, ry) in leg], 20, False, 2.2)
    BM.add_box(pt, 'Boat', S([-0.02, 0.0, -0.37]), (0.26, 0.17, 0.009), None, 'iron', 0)                       # anti-cavitation plate
    prof = [(-0.15, 0.003), (-0.12, 0.022), (-0.07, 0.038), (0.0, 0.0445), (0.07, 0.044), (0.11, 0.034), (0.14, 0.014), (0.152, 0.003)]
    gc = S([-0.01, 0.0, -0.575]); revolve_x(pt, 'Boat', 'cowl', gc, prof, 20)
    BM.add_prism(pt, 'Boat', [(-0.10, 0.0), (0.09, 0.0), (0.07, -0.07), (-0.045, -0.085)], gc + np.array([0, 0, -0.038]), np.array([1.0, 0, 0]), np.array([0, 0, 1.0]), 0.012, 'iron')
    hub = gc + np.array([-0.15, 0, 0]); revolve_x(pt, 'Boat', 'copper', hub, [(-0.045, 0.004), (-0.035, 0.016), (0.0, 0.021), (0.03, 0.018)], 12)
    for i in range(3):
        ph = 2 * np.pi * i / 3 + 0.4; tg = np.array([0, -math.sin(ph), math.cos(ph)]); rd = np.array([0, math.cos(ph), math.sin(ph)])
        BM.add_prism(pt, 'Boat', [(-0.010, 0.012), (0.020, 0.016), (0.026, 0.060), (0.002, 0.074), (-0.018, 0.042)], hub + np.array([-0.018, 0, 0]), tg, rd, 0.0045, 'copper')
    for sg in (1, -1):                                                              # clamp: pads on the transom, screws, T handles
        BM.add_box(pt, 'Boat', S([0.165, sg * 0.062, 0.075]), (0.012, 0.045, 0.07), None, 'iron', 0)
        BM.add_tube(pt, 'Boat', np.array([S([0.12, sg * 0.062, 0.075]), S([0.26, sg * 0.062, 0.075])]), 0.0075, 7, 'iron', (True, True))
        BM.add_tube(pt, 'Boat', np.array([S([0.26, sg * 0.062 - 0.035, 0.075]), S([0.26, sg * 0.062 + 0.035, 0.075])]), 0.0065, 6, 'iron', (True, True))
    BM.add_box(pt, 'Boat', S([0.085, 0.0, 0.05]), (0.10, 0.17, 0.045), None, 'iron', 0)
    tl = spline([S([0.10, 0.0, 0.11]), S([0.30, 0.0, 0.155]), S([0.52, 0.0, 0.20]), S([0.66, 0.0, 0.215])], 14); BM.add_tube(pt, 'Boat', tl, np.linspace(0.018, 0.014, len(tl)), 8, 'iron', (True, True))
    BM.add_tube(pt, 'Boat', np.array([S([0.66, 0.0, 0.215]), S([0.82, 0.0, 0.235])]), 0.0215, 10, 'rubber', (True, True))
    nodes['motor'] = nd


# ------------------------------------------------------------------------------------------------- entry
def add_max_dinghy(nodes, H, spec, Q, rng, x_r, wreck, brk, seed):
    """everything the max level adds on top of the hero parts (the gated hooks in boat_model.py handle the thwarts, floor, painter, bailer and oars)"""
    part = nodes['hull'].part
    lap_nails(H, part, spec, brk, rng); butt_strips(H, part, spec, brk, seed); rib_nails(H, part, spec, Q, brk); gunwale_nails(H, part, spec, Q); rowlock_extras(H, part, spec, x_r)
    if wreck:
        torn_ends(H, part, brk, rng); moss(H, part, brk, rng, 34); barnacles(H, part, rng, 46, brk, (6, 14)); weed_fringe(H, part, rng, 40, (0.10, 0.30))
        c, out = stem_frame(H, 0.80); anchor_and_chain(H, part, spec, c - out * 0.04)
    else:
        barnacles(H, part, rng, 26, None, (5, 11)); weed_fringe(H, part, rng, 16)
        build_motor(nodes, H, spec)
