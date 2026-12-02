"""MAX DETAIL LEVEL of the beach collector: extra parts drawn on top of the hero level (the opt-in top level, see ROBOT_MAX.md). Pure python + numpy, no Blender.
Used only by collector_model.build(lod='max') and robot_build.build_robot(lod='max'); hero, live and far never import this file, so their output is unchanged byte for byte.
add_max(nodes, L, seed, tracks=True) takes the node dict that the hero parts have just filled and adds, to the nodes that already own the geometry (so the page's rotations by name still move everything):
  tracks      every link gets a pin barrel, an outer side lug and a rivet; road wheels get a rim ring, a bolt circle and a domed cap; sprocket teeth; frame bolts; a coil tensioner spring on each side
  lens        ONE new node `lens` (child of the head): housing, o-ring, bezel ring, bolts, sun shade, glass dome, cable; the only round lens of the machine
  head        rivet rows on the brow and lip, more side bolts
  shells      bevelled frame strips round the cell field and along the foot flange, with rivets; a rope lashing across the right half
  chassis     rivets and bevelled seams on the front plate, hinge leaves with bolts, rail bolts, two hose runs to the neck
  hopper      bevelled corner and wall strips with rivets, back straps, lid ribs, hinge knuckles, a rope lashing on the tow bar
  arm         hydraulic cylinders with pistons and spring sleeves, hose pairs with clamps, bolt circles at the shoulder and the elbow, a coil spring round the wrist boot, clevis plates
  gripper     chunky padded fingers: knuckle, painted bracket with rivets, thick rubber pad with seven tread ridges, claw nub, return spring
  lamp        a cage of four ribs over the lamp cap and a bolt ring
Every helper draws into a node's MB builder in builder coordinates (+X forward, +Y left, +Z up, metres), like the hero parts. Textures: collector_tex.SHADERS_MAX (extra scratches, rope chafe, lens coating) behind the same level."""
import math
import numpy as np
import collector_model as CM
import collector_sheet as CS


# ------------------------------------------------------------------------------------------------- small geometry helpers (all draw into a node's builder)
def _unit(v):
    v = np.asarray(v, float); return v / max(np.linalg.norm(v), 1e-12)

def _basis(n):
    """u, v with u x v = n"""
    n = _unit(n); t = np.array([1.0, 0, 0]) if abs(n[0]) < 0.9 else np.array([0, 1.0, 0]); u = _unit(np.cross(t, n)); v = np.cross(n, u); return u, v

def stack(b, mat, p, n, rings, seg=8, fan_top=True, edge=None, fix=False, rot=0.0):
    """a body of revolution about the axis n from the point p: rings = [(radius, height along n), ...] from the base up; flat top (fan) when fan_top. Used for bolt heads, rivets, barrels, discs."""
    p = np.asarray(p, float); u, v = _basis(n); n = _unit(n); V = []; F = []
    for r, h in rings:
        for j in range(seg):
            a = rot + 2 * math.pi * j / seg; V.append(p + n * h + r * (math.cos(a) * u + math.sin(a) * v))
    for k in range(len(rings) - 1):
        for j in range(seg):
            j2 = (j + 1) % seg; F.append((k * seg + j, k * seg + j2, (k + 1) * seg + j2, (k + 1) * seg + j))
    top = None
    if fan_top:
        V.append(p + n * rings[-1][1]); c = len(V) - 1; k = len(rings) - 1
        for j in range(seg): F.append((k * seg + j, k * seg + (j + 1) % seg, c))
    if edge is None: E = np.zeros(len(V))
    else:
        E = np.zeros(len(V))
        for k, ev in enumerate(edge): E[k * seg:(k + 1) * seg] = ev
    b.raw(mat, False, np.array(V), F, edge=E)
    if fix: b.fix.append(p.copy())

def rivet(b, p, n, d=0.0065, h=0.0026, fix=False):
    """a domed rivet head: 6 sides, a flat crown, 18 triangles"""
    stack(b, 'bolt', p, n, [(d / 2, 0.0), (d * 0.36, h)], seg=6, fan_top=True, fix=fix)

def hexbolt(b, p, n, d=0.011, h=0.006, fix=False):
    """a hex bolt head with a chamfered top: 30 triangles"""
    stack(b, 'bolt', p, n, [(d / 2, 0.0), (d / 2, h * 0.7), (d * 0.38, h)], seg=6, fan_top=True, edge=[0, 0.5, 0.9], fix=fix)

def _frames(P):
    """parallel-transport frames along a polyline: tangents, u, v with u x v = t"""
    P = np.asarray(P, float); n = len(P); T = np.zeros((n, 3))
    T[1:-1] = P[2:] - P[:-2]; T[0] = P[1] - P[0]; T[-1] = P[-1] - P[-2]; T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12)
    U = np.zeros((n, 3)); Vv = np.zeros((n, 3)); u, v = _basis(T[0]); U[0] = u; Vv[0] = v
    for i in range(1, n):
        u = U[i - 1] - T[i] * np.dot(U[i - 1], T[i]); nu = np.linalg.norm(u)
        if nu < 1e-9: u, v = _basis(T[i])
        else: u = u / nu; v = np.cross(T[i], u)
        U[i] = u; Vv[i] = np.cross(T[i], u) * 1.0
    # make u x v = t
    for i in range(n):
        if np.dot(np.cross(U[i], Vv[i]), T[i]) < 0: Vv[i] = -Vv[i]
    return T, U, Vv

def sweep(b, mat, P, rad, seg=6, closed=False, caps=False, edge=0.0, smooth=True):
    """a tube along the polyline P (n x 3) with radius rad (a number or one per point): hoses, wires, springs, rings, rope strands"""
    P = np.asarray(P, float); n = len(P); rad = np.broadcast_to(np.asarray(rad, float), (n,))
    T, U, Vv = _frames(P)
    V = np.zeros((n * seg, 3))
    for j in range(seg):
        a = 2 * math.pi * j / seg; V[j::seg] = P + rad[:, None] * (math.cos(a) * U + math.sin(a) * Vv)
    F = []; last = n if closed else n - 1
    for i in range(last):
        i2 = (i + 1) % n
        for j in range(seg):
            j2 = (j + 1) % seg; F.append((i * seg + j, i * seg + j2, i2 * seg + j2, i2 * seg + j))
    V = list(V)
    if caps and not closed:
        for idx, flip in ((0, True), (n - 1, False)):
            V.append(P[idx]); c = len(V) - 1
            for j in range(seg):
                a_, b_ = idx * seg + j, idx * seg + (j + 1) % seg
                F.append((c, b_, a_) if flip else (c, a_, b_))
    b.raw(mat, smooth, np.array(V), F, edge=np.full(len(V), edge))

def catmull(pts, per=6):
    """a smooth polyline through the control points (Catmull-Rom, per samples a span)"""
    pts = [np.asarray(p, float) for p in pts]; out = []
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(per):
            t = k / per; out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1]); return np.array(out)

def spring(b, mat, p0, p1, r, turns, wire, per_turn=8, seg=5, taper_ends=True):
    """a coil spring from p0 to p1 (the helix axis), coil radius r, wire radius `wire`"""
    p0 = np.asarray(p0, float); p1 = np.asarray(p1, float); ax = _unit(p1 - p0); L = np.linalg.norm(p1 - p0); u, v = _basis(ax); n = int(turns * per_turn) + 1; pts = []
    for i in range(n):
        t = i / (n - 1); a = 2 * math.pi * turns * t; pts.append(p0 + ax * L * t + r * (math.cos(a) * u + math.sin(a) * v))
    sweep(b, mat, pts, wire, seg=seg, caps=True)

def bevel_strip(b, mat, P, N, width=0.006, h=0.0022, mode=1):
    """a raised strip with bevelled sides along the surface path P (points) with outward normals N: the bevel corners carry the paint-wear edge value, so the paint chips off them"""
    P = np.asarray(P, float); N = np.asarray(N, float); n = len(P); T = np.zeros((n, 3)); T[1:-1] = P[2:] - P[:-2]; T[0] = P[1] - P[0]; T[-1] = P[-1] - P[-2]
    T = T / np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-12); S = np.cross(T, N); S = S / np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-12)
    hw = width / 2; prof = [(-hw, 0.0, 0.0), (-hw * 0.62, h, 0.95), (-hw * 0.22, h, 0.05), (hw * 0.22, h, 0.05), (hw * 0.62, h, 0.95), (hw, 0.0, 0.0)]
    V = []; E = []
    for i in range(n):
        for (s, hh, e) in prof: V.append(P[i] + S[i] * s + N[i] * hh); E.append(e)
    k = len(prof); F = [(i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j) for i in range(n - 1) for j in range(k - 1)]
    # profile runs left to right (+S = T x N), so the quads wind with the outward normal already
    b.raw(mat, False, np.array(V), F, edge=np.array(E), mode=mode)

def rivet_row(b, P, N, step=2, d=0.0062, fix_every=3):
    for i in range(0, len(P), step): rivet(b, P[i] + N[i] * 0.0008, N[i], d, fix=(i // step) % fix_every == 0)

def circle_pts(c, axis, R, n=28, start=0.0):
    u, v = _basis(axis); c = np.asarray(c, float); return np.array([c + R * (math.cos(start + 2 * math.pi * k / n) * u + math.sin(start + 2 * math.pi * k / n) * v) for k in range(n)])


# ------------------------------------------------------------------------------------------------- tracks
def tracks_max(nodes, L):
    wheels = CM.WHEELS; yc = CM.TRACK_Y; width = CM.TRACK_W; pitch = L['pitch']; thick = 0.014
    poly, loop = CM.track_loop(wheels, pitch, L['circ'])
    (xs_, zs_, rs_), (xi_, zi_, ri_) = wheels[0], wheels[1]
    RW = CM.ROAD_X if (xs_, xi_) == (-0.26, 0.285) else tuple(xs_ + (xi_ - xs_) * (0.125 + 0.105 * k) / 0.545 for k in range(4))
    for side, name in ((1, 'track_l'), (-1, 'track_r')):
        if name not in nodes: continue
        b = nodes[name].b; y = side * yc; yo = y + side * (width / 2)
        for (p, t) in loop:                                     # every link: pin barrel between this link and the next, an outer side lug and its rivet
            ang = -math.degrees(math.atan2(t[1], t[0])); tv = np.array([t[0], t[1]]); nrm = np.array([t[1], -t[0]])
            pj = p - tv * pitch * 0.5 - nrm * thick * 0.5
            b.cyl_y('guard', (pj[0], y, pj[1]), 0.0115, width + 0.010, seg=6)
            c = p - nrm * thick / 2
            b.box('guard', (c[0], yo + side * 0.0030, c[1]), (pitch * 0.52, 0.0060, thick + 0.010), (0, ang, 0), skip=((2,) if side > 0 else (4,)))
            q = p - nrm * 0.0035
            rivet(b, (q[0], yo + side * 0.0058, q[1]), (0, side, 0), 0.0058, 0.0024)
        for xr in RW:                                           # road wheels: rim ring, bolt circle, domed cap on the outer face
            ys = y + side * (width / 2 + 0.002) + side * 0.0115
            b.cyl_y('guard', (xr, ys, 0.065), 0.060, 0.006, seg=16)
            for k in range(6):
                a = 2 * math.pi * k / 6 + (0.25 if side > 0 else 0.0)
                hexbolt(b, (xr + 0.0215 * math.cos(a), ys + side * 0.003, 0.065 + 0.0215 * math.sin(a)), (0, side, 0), 0.0085, 0.0040, fix=(k % 3 == 0))
            stack(b, 'hub', (xr, ys + side * 0.003, 0.065), (0, side, 0), [(0.0115, 0.0), (0.0105, 0.003), (0.0070, 0.0055)], seg=12)
        for (x, z, r) in wheels[:1]:                            # sprocket teeth on the outer face of the drive end
            ys = y + side * (width / 2 + 0.002 + 0.0105)
            for k in range(12):
                a = 2 * math.pi * k / 12; R = r * 0.66
                b.box('guard', (x + R * math.cos(a), ys, z + R * math.sin(a)), (0.018, 0.008, 0.015), (0, -math.degrees(a), 0))
        ys = y + side * (width / 2 + 0.002)
        zb = (zs_ + zi_) / 2 - 0.012; xb = np.linspace(xs_ + 0.04, xi_ - 0.04, 9)
        for k, xk in enumerate(xb):                              # bolts along the frame bar
            rivet(b, (xk, ys + side * 0.006, zb + (0.009 if k % 2 else -0.009)), (0, side, 0), 0.0075, 0.003, fix=(k % 2 == 0))
        # the coil tensioner spring on the frame: between two brackets, wound over a rod
        zsp = zb + 0.038; x0, x1 = RW[1] + 0.02, RW[3] + 0.015; yy = ys + side * 0.0125
        b.box('guard', (x0 - 0.006, yy, zsp - 0.012), (0.010, 0.014, 0.040)); b.box('guard', (x1 + 0.006, yy, zsp - 0.012), (0.010, 0.014, 0.040))
        b.rod('guard', (x0, yy, zsp), (x1, yy, zsp), 0.0055, 0.0055, seg=6)
        spring(b, 'metal', (x0 + 0.004, yy, zsp), (x1 - 0.004, yy, zsp), 0.0125, 8, 0.0032, per_turn=7, seg=5)


# ------------------------------------------------------------------------------------------------- the lens (one new node, child of the head)
LENS_AT = np.array([0.4985, 0.0, 0.3075])      # centre of the lens on the front of the pod (the visor band is z 0.2885 to 0.3265)

def lens_max(nodes, L):
    """ONE round lens eye: a painted housing barrel with an o-ring, a steel bezel ring held by six bolts, a sun shade over the top, a dark glass dome and a cable. Node `lens`, child of the head."""
    C = LENS_AT.copy(); nd = CM.Node('lens', 'head', C, CM.AXES.get('lens')); nodes['lens'] = nd; b = nd.b; X = np.array([1.0, 0, 0])
    stack(b, 'arm', C + X * -0.006, X, [(0.0485, 0.0), (0.0485, 0.034), (0.0465, 0.046), (0.0425, 0.050)], seg=32, fan_top=False, edge=[0.4, 0.2, 0.7, 0.9])        # housing barrel, painted
    stack(b, 'grime', C + X * 0.044, X, [(0.0425, 0.0), (0.0425, 0.0004)], seg=32, fan_top=True)                                                                    # dark annulus behind the glass
    sweep(b, 'rubber', circle_pts(C + X * -0.004, X, 0.0495, 32), 0.0034, seg=6, closed=True)                                                                           # o-ring between housing and pod
    sweep(b, 'guard', circle_pts(C + X * 0.0505, X, 0.0385, 32), 0.0058, seg=8, closed=True)                                                                            # bezel ring
    sweep(b, 'metal', circle_pts(C + X * 0.0535, X, 0.0268, 28), 0.0026, seg=6, closed=True)                                                                            # retaining ring round the glass
    b.sq('lens', tuple(C + X * 0.0425), (0.062, 0.062, 0.024), (0, 90, 0), e1=0.85, e2=0.85, nu=6, nv=32, smooth=True, half=True)                                       # the glass dome
    for k in range(6):
        a = 2 * math.pi * k / 6 + 0.26; q = C + np.array([0.0, math.cos(a), math.sin(a)]) * 0.0385
        hexbolt(b, q + X * 0.0535, X, 0.0072, 0.0035, fix=(k % 2 == 0))
    # sun shade: a short curved visor over the top third of the bezel
    arc = np.linspace(math.radians(25), math.radians(155), 14); Ri, Ro = 0.0525, 0.0555; x0, x1 = 0.020, 0.066; V = []; F = []
    for a in arc:
        for R in (Ri, Ro):
            for x in (x0, x1): V.append(C + np.array([x, math.cos(a) * R, math.sin(a) * R]))
    for i in range(len(arc) - 1):
        o = i * 4; o2 = o + 4
        F += [(o + 2, o2 + 2, o2 + 3, o + 3), (o + 1, o + 0, o2 + 0, o2 + 1), (o + 3, o2 + 3, o2 + 1, o + 1), (o + 0, o2 + 0, o2 + 2, o + 2)]
    # check winding against the outward direction: the outer face (R = Ro) should point away from the axis
    Vn = np.array(V); f0 = F[0]; nrm = np.cross(Vn[f0[1]] - Vn[f0[0]], Vn[f0[2]] - Vn[f0[0]]); cen = Vn[list(f0)].mean(0) - C; cen[0] = 0
    if np.dot(nrm, cen) < 0: F = [tuple(reversed(q)) for q in F]
    b.raw('arm', False, Vn, F, edge=np.full(len(Vn), 0.5))
    for sy in (-1, 1):                                            # two mounting lugs to the pod sides, with bolts
        b.box('guard', C + np.array([-0.012, sy * 0.0545, 0.0]), (0.026, 0.012, 0.030)); hexbolt(b, C + np.array([-0.012, sy * 0.0605, 0.0]), (0, sy, 0), 0.010, 0.0045)
    cab = catmull([C + np.array([0.0, 0.0, 0.047]), C + np.array([-0.010, 0.012, 0.062]), C + np.array([-0.050, 0.030, 0.072]), np.array([0.400, 0.030, 0.0705])], 6)
    sweep(b, 'rubber', cab, 0.0036, seg=6, caps=True)
    return nd


# ------------------------------------------------------------------------------------------------- head, lamp
def head_max(nodes, L):
    b = nodes['head'].b
    for yy in np.linspace(-0.068, 0.072, 7): rivet(b, (0.5165 + 0.0004, yy, 0.3385), (1, 0, 0), 0.0062, 0.0026, fix=True)               # front face of the brow hood
    for yy in np.linspace(-0.060, 0.062, 6): rivet(b, (0.5085, yy, 0.2735), (1, 0, 0), 0.0058, 0.0024)                               # lower lip
    for sy in (-1, 1):
        for xx in (0.372, 0.405, 0.438):
            hexbolt(b, (xx, sy * 0.1043, 0.312), (0, sy, 0), 0.0085, 0.0038, fix=True); hexbolt(b, (xx, sy * 0.1043, 0.281), (0, sy, 0), 0.0085, 0.0038)
        b.box('guard', (0.405, sy * 0.1048, 0.2955), (0.080, 0.002, 0.004))                                                         # a bead along the side plate

def lamp_max(nodes, L):
    nd = nodes['lamp']; b = nd.b; x, y, z = CM.LAMP_AT; base = np.array([x, y, z + 0.032 + 0.007]); d = 0.05
    for k in range(4):                                            # cage ribs over the cap
        a = math.pi / 4 + k * math.pi / 2; dirh = np.array([math.cos(a), math.sin(a), 0.0]); pts = []
        for t in np.linspace(0, 1, 9):
            ang = t * math.pi / 2; pts.append(base + dirh * (d * 0.56 * math.cos(ang)) + np.array([0, 0, d * 0.78 * math.sin(ang)]))
        sweep(b, 'guard', pts, 0.0024, seg=5, caps=True)
    sweep(b, 'guard', circle_pts(base + np.array([0, 0, 0.003]), (0, 0, 1), d * 0.58, 18), 0.0026, seg=5, closed=True)
    for k in range(6):
        a = 2 * math.pi * k / 6; hexbolt(b, base + np.array([math.cos(a) * d * 0.64 * 1.0, math.sin(a) * d * 0.64, -0.0085]), (0, 0, 1), 0.0085, 0.0034, fix=(k % 2 == 0))


# ------------------------------------------------------------------------------------------------- shells
def _shell_grid(S, nx, nt):
    V, Q, E, idx, xs, YS = CM.shell_surface(S, nx, nt)
    Nrm = CM._grid_normals(V, [(q[0], q[1], q[2]) for q in Q]).reshape(nx, nt, 3)
    return V.reshape(nx, nt, 3), Nrm

def _line_i(V, Nrm, f, js):
    """points and normals along a constant-column line at the fractional column f over the rows js"""
    i0 = int(math.floor(f)); t = f - i0; i1 = min(i0 + 1, V.shape[0] - 1)
    P = V[i0, js] * (1 - t) + V[i1, js] * t; N = Nrm[i0, js] * (1 - t) + Nrm[i1, js] * t
    return P, N / np.linalg.norm(N, axis=1, keepdims=True)

def _line_j(V, Nrm, f, iss):
    j0 = int(math.floor(f)); t = f - j0; j1 = min(j0 + 1, V.shape[1] - 1)
    P = V[iss, j0] * (1 - t) + V[iss, j1] * t; N = Nrm[iss, j0] * (1 - t) + Nrm[iss, j1] * t
    return P, N / np.linalg.norm(N, axis=1, keepdims=True)

def _mirror(P, N, side):
    if side > 0: return P, N
    return P * np.array([1, -1, 1]), N * np.array([1, -1, 1])

def shell_max(nodes, L, ropes):
    S = CM.SHELL; nx, nt = L['dome']; V, Nrm = _shell_grid(S, nx, nt)
    for side, name in ((1, 'shell_l'), (-1, 'shell_r')):
        if name not in nodes: continue
        b = nodes[name].b
        def strip(P, N, rivets=True, step=2, width=0.0065, h=0.0024):
            P2, N2 = _mirror(P + N * 0.0003, N, side)
            if side < 0:                                   # the mirrored path reverses the winding: reverse the path so the strip still faces outward
                P2, N2 = P2[::-1], N2[::-1]
            bevel_strip(b, 'paint', P2, N2, width, h)
            if rivets: rivet_row(b, P2 + N2 * h, N2, step=step, d=0.0058)
        rows = np.arange(2, nt - 2); cols = np.arange(2, nx - 2)
        for f in (2.4, nx - 4.55):                          # cross strips round the cell field (nx = 28: columns 2.4 and 23.45)
            P, N = _line_i(V, Nrm, f, rows); strip(P, N)
        for f in (1.55, nt - 3.5):                          # long strips along both sides of the cell field
            P, N = _line_j(V, Nrm, f, cols); strip(P, N)
        P, N = _line_j(V, Nrm, nt - 1.9, np.arange(1, nx - 1)); strip(P, N, step=2, width=0.0085, h=0.0030)       # the foot flange above the gasket line
        if name == 'shell_r' and ropes is not None:        # a rope lashing across the right half (two strands, twisted), with a knot at each end
            f = 11.5; js = np.arange(1, nt - 1); P, N = _line_i(V, Nrm, f, js); P, N = _mirror(P, N, side)
            T = np.gradient(P, axis=0); T = T / np.linalg.norm(T, axis=1, keepdims=True); Sd = np.cross(T, N); Sd = Sd / np.linalg.norm(Sd, axis=1, keepdims=True)
            # densify
            fine = np.linspace(0, len(P) - 1, (len(P) - 1) * 5 + 1); Pf = np.array([np.interp(fine, np.arange(len(P)), P[:, k]) for k in range(3)]).T
            Nf = np.array([np.interp(fine, np.arange(len(P)), N[:, k]) for k in range(3)]).T; Nf = Nf / np.linalg.norm(Nf, axis=1, keepdims=True)
            Sf = np.array([np.interp(fine, np.arange(len(P)), Sd[:, k]) for k in range(3)]).T; Sf = Sf / np.linalg.norm(Sf, axis=1, keepdims=True)
            ph = np.arange(len(Pf)) * 1.15
            for sg in (0, 1):
                off = np.sin(ph + sg * math.pi) * 0.0021; up_ = 0.0042 + np.cos(ph + sg * math.pi) * 0.0015
                sweep(b, 'twine', Pf + Nf * up_[:, None] + Sf * off[:, None], 0.0027, seg=5, caps=True)
            ropes.append(Pf + Nf * 0.004)
            for end in (0, -1): stack(b, 'twine', Pf[end] + Nf[end] * 0.0015, Nf[end], [(0.0075, 0.0), (0.0068, 0.0045), (0.0035, 0.0085)], seg=8)


# ------------------------------------------------------------------------------------------------- chassis
def chassis_max(nodes, L):
    b = nodes['chassis'].b; xf = 0.33 + 0.035 + 0.0006                           # the front plate face
    ys = np.linspace(-0.145, 0.145, 13); P = np.array([(xf, y, 0.215) for y in ys]); N = np.tile([1.0, 0, 0], (len(P), 1))
    bevel_strip(b, 'paint', P, N, 0.007, 0.0026); rivet_row(b, P + N * 0.0026, N, step=2, d=0.006)
    for y in (-0.105, 0.105):
        zs = np.linspace(0.165, 0.268, 9); P = np.array([(xf, y, z) for z in zs]); N = np.tile([1.0, 0, 0], (len(P), 1))
        bevel_strip(b, 'paint', P, N, 0.007, 0.0026); rivet_row(b, P + N * 0.0026, N, step=2, d=0.006)
    for sy in (-1, 1):                                                         # hinge leaves and bolts on the deck brackets
        for dx in (-0.014, 0.034):
            for dy in (-0.017, 0.017): hexbolt(b, (CM.HINGE[0] + dx, sy * 0.175 + dy, 0.2815), (0, 0, 1), 0.0095, 0.0045, fix=True)
        stack(b, 'hub', (CM.HINGE[0], sy * 0.175 + sy * 0.037, CM.HINGE[2] + 0.003), (0, sy, 0), [(0.0145, 0.0), (0.0125, 0.003), (0.0085, 0.0055)], seg=12)
    for sy in (-1, 1):                                                         # bolts along the collar rails
        for x in np.linspace(-0.27, 0.27, 9): hexbolt(b, (x, sy * 0.2125, 0.2705), (0, sy, 0), 0.0085, 0.0034)
    for sy in (-1, 1):                                                         # two hose runs from the arm turret forward to the neck bellows
        pts = catmull([np.array([0.075, sy * 0.034, 0.292]), np.array([0.150, sy * 0.050, 0.282]), np.array([0.235, sy * 0.044, 0.289]), np.array([0.305, sy * 0.032, 0.299])], 6)
        sweep(b, 'rubber', pts, 0.0058, seg=7, caps=True)
        for t in (0.25, 0.55, 0.8):
            i = int(t * (len(pts) - 1)); b.box('metal', pts[i] + np.array([0, 0, 0.0]), (0.012, 0.016, 0.017)); hexbolt(b, pts[i] + np.array([0, 0, 0.0085]), (0, 0, 1), 0.0075, 0.0030)


# ------------------------------------------------------------------------------------------------- hopper and lid
def hopper_max(nodes, L, ropes):
    H = CM.HOP; x0, x1, w, z0, z1 = H['x0'], H['x1'], H['w'], H['z0'], H['z1']; b = nodes['hopper'].b; cx = (x0 + x1) / 2
    for sy in (-1, 1):                                                         # vertical bevelled strips near both ends of both side walls, with rivets
        for x in (x0 + 0.022, x1 - 0.022):
            zs = np.linspace(z0 + 0.045, z1 - 0.045, 10); P = np.array([(x, sy * (w / 2 + 0.0006), z) for z in zs]); N = np.tile([0.0, sy, 0.0], (len(P), 1))
            bevel_strip(b, 'paint2', P[::1] if sy > 0 else P[::-1], N, 0.008, 0.0028); rivet_row(b, P + N * 0.0028, N, step=1, d=0.0062, fix_every=2)
    for z in (z0 + 0.075, z1 - 0.075):                                         # straps across the back (x0 face)
        ys = np.linspace(-w / 2 + 0.03, w / 2 - 0.03, 13); P = np.array([(x0 - 0.0006, y, z) for y in ys]); N = np.tile([-1.0, 0, 0], (len(P), 1))
        bevel_strip(b, 'paint2', P[::-1], N, 0.012, 0.0032); rivet_row(b, P + N * 0.0032, N, step=2, d=0.0064, fix_every=2)
    # rope lashing round the tow bar: a helix of rope round the bar (axis y) with a knot
    zb = z0 + 0.03; ys = np.linspace(-0.045, 0.045, 40); a = np.linspace(0, 2 * math.pi * 4.5, 40)
    for sg in (0, 1):
        hp = np.array([(x0 - 0.002 + 0.0105 * math.cos(ai + sg * math.pi), y, zb + 0.0105 * math.sin(ai + sg * math.pi)) for y, ai in zip(ys, a)])
        sweep(b, 'twine', hp, 0.0036, seg=5, caps=True)
    if ropes is not None: ropes.append(np.array([(x0 - 0.002, y, zb) for y in np.linspace(-0.045, 0.045, 12)]))
    stack(b, 'twine', (x0 - 0.002, 0.05, zb + 0.012), (0, 0.4, 1.0), [(0.0085, 0.0), (0.0075, 0.005), (0.004, 0.0095)], seg=8)
    # lid
    lb = nodes['hopper_lid'].b; lz = z1 + 0.012; px = nodes['hopper_lid'].pivot[0]; ztop = lz + 0.004 + 0.011 + 0.006 + 0.0007
    for y in (-0.095, 0.095):
        xs = np.linspace(x0 + 0.035, x1 - 0.02, 8); P = np.array([(x, y, ztop) for x in xs]); N = np.tile([0.0, 0, 1.0], (len(P), 1))
        bevel_strip(lb, 'paint2', P if y > 0 else P[::-1], N, 0.010, 0.0030); rivet_row(lb, P + N * 0.003, N, step=1, d=0.0062, fix_every=2)
    for k in range(5):                                                         # hinge knuckles with a pin head at each end
        yk = -w * 0.36 + k * w * 0.18; lb.cyl_y('guard', (px, yk, lz), 0.034, 0.025, seg=16)
    for sy in (-1, 1): stack(lb, 'hub', (px, sy * w * 0.455, lz), (0, sy, 0), [(0.0125, 0.0), (0.0115, 0.003), (0.0075, 0.0055)], seg=12)


# ------------------------------------------------------------------------------------------------- arm and gripper
def _cyl_x(b, mat, x0, x1, y, z, d, seg=12):
    stack(b, mat, (x0, y, z), (1, 0, 0), [(d / 2, 0.0), (d / 2, x1 - x0)], seg=seg, fan_top=True)

def _hydraulic(b, y, z, xa, xb, xc, xd, spring_mat='metal'):
    """a cylinder (barrel xa..xb) with a bright piston rod (xb..xc), two clevis blocks with pins, and a spring sleeve wound over the rod; all above the arm at (y, z)"""
    _cyl_x(b, 'metal', xa, xb, y, z, 0.023, 14); stack(b, 'hub', (xb, y, z), (1, 0, 0), [(0.0125, 0.0), (0.0125, 0.004), (0.0075, 0.007)], seg=12)
    _cyl_x(b, 'guard', xb, xc, y, z, 0.0095, 10)
    for x in (xa, xc):
        b.box('guard', (x, y, z - 0.011), (0.020, 0.016, 0.022)); b.cyl_y('hub', (x, y, z - 0.020), 0.012, 0.022, seg=10)
    spring(b, spring_mat, (xb + 0.007, y, z), (xc - 0.006, y, z), 0.0125, 5, 0.0028, per_turn=7, seg=5)
    for k in range(3): stack(b, 'rubber', (xa + (xb - xa) * (0.2 + 0.3 * k), y, z), (1, 0, 0), [(0.0128, 0.0), (0.0128, 0.006)], seg=12, fan_top=True)

def _hose_run(b, pts, clamps, d=0.0042):
    pts = catmull(pts, 7); sweep(b, 'rubber', pts, d, seg=6, caps=True)
    for t in clamps:
        i = int(t * (len(pts) - 1)); b.box('guard', pts[i], (0.011, 0.030, 0.0065)); rivet(b, pts[i] + np.array([0, 0.011, 0.0034]), (0, 0, 1), 0.0062, 0.0026, fix=True); rivet(b, pts[i] + np.array([0, -0.011, 0.0034]), (0, 0, 1), 0.0062, 0.0026)

def arm_max(nodes, L):
    S = CM.SHOULDER; E = CM.ELBOW_STOW; W = CM.WRIST_STOW; dy = CM.ARM_DY; zc = S[2]
    bb = nodes['arm_base'].b; bm = nodes['arm_mid'].b; bt = nodes['arm_tip'].b
    yu = dy; yf = -dy; xs_, xe, xw = S[0], E[0], W[0]
    # upper arm: hydraulic cylinder on top, a hose pair along both shoulders of the arm with clamps, bolt circles at the shoulder
    _hydraulic(bb, yu, zc + 0.034, xs_ - 0.045, xs_ - 0.145, xs_ - 0.255, xe)
    for sy in (-1, 1):
        yy = yu + sy * 0.0175
        _hose_run(bb, [np.array([xs_ - 0.012, yy, zc + 0.031]), np.array([xs_ - 0.08, yy, zc + 0.0285]), np.array([(xs_ + xe) / 2, yy, zc + 0.0255]), np.array([xe + 0.075, yy, zc + 0.0285]), np.array([xe + 0.02, yy, zc + 0.031])], (0.25, 0.5, 0.75) if sy > 0 else (0.35, 0.65))
    for sy in (-1, 1):
        ysf = sy * (0.0535 + dy * 0.0) + 0.0
        for k in range(8):
            a = 2 * math.pi * k / 8 + 0.2; hexbolt(bb, (xs_ + 0.0335 * math.cos(a), sy * 0.0545 + (dy if sy < 0 else 0) * 0.0, zc + 0.0335 * math.sin(a)), (0, sy, 0), 0.0085, 0.0034, fix=(k % 2 == 0))
        sweep(bb, 'guard', circle_pts((xs_, sy * 0.0555, zc), (0, sy, 0), 0.0245, 28), 0.0034, seg=6, closed=True)
    # elbow: bolt circle on both faces, a domed cover
    for sy in (-1, 1):
        for k in range(6):
            a = 2 * math.pi * k / 6 + 0.3; hexbolt(bm, (xe + 0.0245 * math.cos(a), sy * (dy + 0.0255 + 0.0), zc + 0.0245 * math.sin(a)), (0, sy, 0), 0.0075, 0.0030, fix=(k % 3 == 0))
        stack(bm, 'hub', (xe, sy * (dy + 0.0255), zc), (0, sy, 0), [(0.0145, 0.0), (0.0135, 0.004), (0.0085, 0.0075)], seg=14)
    # forearm: hydraulic cylinder, hose pair ending in a manifold block, a coil spring round the wrist boot
    _hydraulic(bm, yf, zc + 0.034, xe + 0.045, xe + 0.140, xe + 0.235, xw, 'metal')
    for sy in (-1, 1):
        yy = yf + sy * 0.0175
        _hose_run(bm, [np.array([xe + 0.012, yy, zc + 0.031]), np.array([xe + 0.08, yy, zc + 0.0285]), np.array([(xe + xw) / 2, yy, zc + 0.0255]), np.array([xw - 0.045, yy, zc + 0.0285])], (0.3, 0.62) if sy > 0 else (0.4, 0.75))
    bm.box('guard', (xw - 0.036, yf, zc + 0.030), (0.028, 0.046, 0.016))
    for sy in (-1, 1): hexbolt(bm, (xw - 0.036, yf + sy * 0.014, zc + 0.038), (0, 0, 1), 0.0085, 0.0034, fix=True)
    spring(bm, 'metal', (xw - 0.076, yf, zc), (xw - 0.008, yf, zc), 0.0245, 6, 0.0040, per_turn=9, seg=5)
    # palm: cover plates top and bottom with rivets; clevis plates over and under each finger knuckle
    Wp = np.array([xw, yf, zc])
    for sz in (-1, 1):
        bt.sq('arm', tuple(Wp + np.array([0.047, 0.0, sz * 0.0310])), (0.078, 0.066, 0.011), e1=0.34, e2=0.38, nu=3, nv=10, smooth=True)
        for (dx, dyy) in ((0.020, -0.024), (0.020, 0.024), (0.070, -0.024), (0.070, 0.024)): rivet(bt, Wp + np.array([dx + 0.0, dyy, sz * 0.0366]), (0, 0, sz), 0.0065, 0.0028, fix=(sz > 0))
    for s in (1, -1):
        pv = Wp + np.array([0.08, s * 0.026, 0.0])
        for sz in (-1, 1):
            bt.box('guard', tuple(pv + np.array([0.0, 0.0, sz * 0.0315])), (0.040, 0.036, 0.006))
            hexbolt(bt, tuple(pv + np.array([0.0, 0.0, sz * 0.0345])), (0, 0, sz), 0.016, 0.0055, fix=(sz > 0))

def gripper_max(nodes, L):
    W = CM.WRIST_STOW; dy = CM.ARM_DY; Wp = W + np.array([0, -dy, 0])
    for name, s in (('finger_l', 1), ('finger_r', -1)):
        nd = nodes[name]; b = nd.b; pv = nd.pivot.copy()
        stack(b, 'hub', pv + np.array([0, 0, -0.0215]), (0, 0, 1), [(0.0185, 0.0), (0.0185, 0.043)], seg=16, fan_top=True)                          # knuckle
        spring(b, 'metal', pv + np.array([0, 0, -0.016]), pv + np.array([0, 0, 0.016]), 0.0215, 4, 0.0030, per_turn=8, seg=5)                          # return spring round the knuckle
        b.sq('arm', tuple(pv + np.array([0.052, s * 0.0125, 0.0])), (0.088, 0.014, 0.054), e1=0.34, e2=0.34, nu=3, nv=12, smooth=True)                                  # painted bracket, outer side
        for zz in (-0.014, 0.014):
            for xx in (0.030, 0.062, 0.094): rivet(b, pv + np.array([xx, s * 0.0200, zz]), (0, s, 0), 0.0068, 0.0028, fix=(zz > 0 and xx < 0.07))
        b.sq('rubber', tuple(pv + np.array([0.078, -s * 0.0055, 0.0])), (0.094, 0.026, 0.058), e1=0.46, e2=0.5, nu=4, nv=16, smooth=True)                           # the thick pad
        yin = -s * (0.0055 + 0.013 + 0.0013)
        for k in range(7):                                                                                                                               # tread ridges across the grip face
            b.box('rubber', tuple(pv + np.array([0.042 + 0.0107 * k, yin, 0.0])), (0.0052, 0.0034, 0.048), skip=((4,) if s > 0 else (2,)))
        b.sq('rubber', tuple(pv + np.array([0.126, -s * 0.0075, 0.0])), (0.026, 0.022, 0.046), e1=0.6, e2=0.6, nu=3, nv=10, smooth=True)                                # claw nub at the tip
        b.box('guard', tuple(pv + np.array([0.060, -s * 0.0055, 0.0310])), (0.036, 0.020, 0.004)); b.box('guard', tuple(pv + np.array([0.060, -s * 0.0055, -0.0310])), (0.036, 0.020, 0.004))   # pad retaining straps
        for xx in (0.048, 0.072):
            hexbolt(b, tuple(pv + np.array([xx, -s * 0.0055, 0.0330])), (0, 0, 1), 0.0075, 0.0030); hexbolt(b, tuple(pv + np.array([xx, -s * 0.0055, -0.0330])), (0, 0, -1), 0.0075, 0.0030)


# ------------------------------------------------------------------------------------------------- the whole level
def add_max(nodes, L, seed, tracks=True):
    """add the max-level parts to the node dict of one machine (call after the hero parts, before the pose). Returns the features the texture shaders use (rope paths, the lens centre)."""
    import collector_tex as TX
    ropes = []
    if tracks: tracks_max(nodes, L)
    lens_max(nodes, L); head_max(nodes, L); lamp_max(nodes, L)
    shell_max(nodes, L, ropes); chassis_max(nodes, L); hopper_max(nodes, L, ropes); arm_max(nodes, L); gripper_max(nodes, L)
    TX.MAX_FEATURES.clear(); TX.MAX_FEATURES.update({'ropes': [np.asarray(r, np.float32) for r in ropes], 'lens': np.asarray(LENS_AT, np.float32)})
    return TX.MAX_FEATURES
