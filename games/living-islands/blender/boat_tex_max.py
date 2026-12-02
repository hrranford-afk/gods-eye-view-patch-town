"""BOAT KIT TEXTURES, MAX LEVEL (pure python and numpy): the opt-in top atlas for the boats built by boat_model.py with --lod max. See BOAT_MAX.md.
boat_tex.py (the default atlas) is not touched by this file; it is only imported when the level is 'max'.
The max level draws on a taller canonical atlas (1024 x 1408: the default 1152 rows plus 256 rows of extra swatches), bakes the same planking bands and swatches at that size
(with the max swatches), enlarges it to 2048 x 2048 and adds fine detail at the final size: grain streaks, hairline checks along the grain, paint chips at the strake edges, salt above the waterline and barnacle
speckle below it. Colour, normal and packed occlusion/roughness/metal maps are all 2048 x 2048. Deterministic. No lettering anywhere.
`max_layout()` is a context manager: inside it boat_tex.band_uv and boat_tex.sw_uv use the taller atlas and know the extra swatches (boat_model.build('...', 'max') builds its UVs inside it)."""
import numpy as np
import boat_tex as BT
from boat_tex import noise2, fbm2, sst, mix

H0_MAX = 1408
ATLAS_MAX = 2048
SW_MAX = {   # extra swatches in canonical rows 1152 .. 1407 (they exist only inside max_layout)
    'endgrain': (0, 1152, 256, 32), 'barnacle': (256, 1152, 128, 32), 'moss': (384, 1152, 128, 32), 'plastic': (512, 1152, 128, 32), 'enamel': (640, 1152, 128, 32),
    'copper': (768, 1152, 128, 32), 'chain': (896, 1152, 128, 32), 'rust': (0, 1184, 128, 32), 'float': (128, 1184, 128, 32), 'gpaint': (256, 1184, 256, 32),
    'weedmax': (512, 1184, 128, 32), 'cowl': (640, 1184, 256, 32), 'rubber': (896, 1184, 128, 32), 'rope2': (0, 1216, 256, 32), 'oarmax': (256, 1216, 256, 32),
}


class max_layout:
    """context: the UV helpers use the taller max atlas and know the extra swatches; the default values come back on exit"""
    def __enter__(s):
        s.h0 = BT.H0; s.sw = dict(BT.SW); BT.H0 = H0_MAX; BT.SW.update(SW_MAX); return s

    def __exit__(s, *a):
        BT.H0 = s.h0; BT.SW.clear(); BT.SW.update(s.sw); return False


def _painted_gunwale(w, h, seed, pal):
    """painted gunwale: cream paint over grey weathered wood, chipped along the edges and in knocks, bare wood showing in the chips"""
    n1 = fbm2(h, w, 70, 1.8, seed, 3)
    wood = mix(np.array((0.44, 0.38, 0.30), np.float32), np.array((0.27, 0.23, 0.18), np.float32), n1)
    paint = np.array(pal['sheer'], np.float32) * (0.90 + 0.14 * noise2(h, w, 90, 6, seed + 1))[..., None]
    y = np.arange(h)[:, None].astype(np.float32); edge = np.maximum(sst(0.30, 0.0, y / h), sst(0.70, 1.0, y / h)) * np.ones((1, w), np.float32)
    loss = np.clip((fbm2(h, w, 26, 4, seed + 2, 4) - 0.5) * 2.4 + 0.55 * edge, 0, 1); pm = sst(0.50, 0.58, loss)
    col = mix(paint, wood, pm); lip = np.clip(pm - sst(0.50, 0.58, loss - 0.04), 0, 1); col = mix(col, paint * 1.12, lip * 0.5)
    ht = 0.35 * (1 - pm) + 0.18 * n1 - 0.2 * pm
    ro = np.clip(0.55 + 0.35 * pm + 0.1 * n1, 0.3, 1.0)
    return col.astype(np.float32), ht.astype(np.float32), ro.astype(np.float32), np.zeros((h, w), np.float32), np.clip(1 - 0.3 * pm, 0.3, 1).astype(np.float32)


def _flat(w, h, s, base, var, rough, metal, ht, **kw): return BT._flat(w, h, s, base, var, rough, metal, ht, **kw)


def swatch_max(name, w, h, seed, pal):
    """the max level's swatches: the default ones, with a few replaced (gunwale painted and chipped, rope with a strand lay, iron with rust runs) and the extra names of SW_MAX"""
    s = seed + sum(ord(c) for c in name) * 13
    if name == 'gunwale': return _painted_gunwale(w, h, s, pal)
    if name == 'gpaint': return _painted_gunwale(w, h, s + 5, pal)
    if name in ('rope', 'rope2'):
        x = np.arange(w)[None, :].astype(np.float32); y = np.arange(h)[:, None].astype(np.float32)
        lay = 0.5 + 0.5 * np.sin((x * 0.9 + y * 0.35) * 1.0); n = fbm2(h, w, 10, 3, s, 3)
        base = np.array((0.64, 0.52, 0.33), np.float32); col = mix(base, base * 0.40, np.clip(0.55 * (1 - lay) + 0.3 * n, 0, 1))
        fray = sst(0.74, 0.9, noise2(h, w, 3, 3, s + 4)); col = mix(col, base * 1.2, fray * 0.35)
        return col, lay * 0.9 + 0.2 * fray, np.full((h, w), 0.95, np.float32), np.zeros((h, w), np.float32), 0.5 + 0.5 * lay
    if name == 'iron':
        c, ht, ro, me, ao = BT._flat(w, h, s, (0.12, 0.105, 0.10), 0.2, 0.55, 0.8, 0.2, rust=(0.36, 0.17, 0.07))
        run = sst(0.62, 0.8, noise2(h, w, 60, 2, s + 6)); c = mix(c, np.array((0.40, 0.19, 0.07), np.float32), run * 0.5); return c, ht, ro, me * (1 - 0.5 * run), ao
    if name == 'endgrain':
        x = np.arange(w)[None, :].astype(np.float32); y = np.arange(h)[:, None].astype(np.float32); r = np.hypot((x - w * 0.5) * 0.35, y + h * 3.0)
        ring = 0.5 + 0.5 * np.sin(r * 1.35 + fbm2(h, w, 30, 4, s, 3) * 5.0); base = np.array((0.64, 0.52, 0.36), np.float32)
        col = mix(base, base * 0.55, ring * 0.7); rad = sst(0.84, 0.95, noise2(h, w, 2, 14, s + 2)); col = mix(col, base * 0.3, rad * 0.8)
        gry = sst(0.45, 0.8, fbm2(h, w, 20, 5, s + 3, 3)); col = mix(col, np.array((0.55, 0.52, 0.46), np.float32), gry * 0.35)
        return col.astype(np.float32), (ring * 0.4 - rad * 0.9).astype(np.float32), np.full((h, w), 0.9, np.float32), np.zeros((h, w), np.float32), (1 - 0.5 * rad).astype(np.float32)
    if name == 'barnacle':
        n = fbm2(h, w, 5, 4, s, 3); pore = noise2(h, w, 2.4, 2.4, s + 1) > 0.78
        col = mix(np.array((0.78, 0.76, 0.69), np.float32), np.array((0.50, 0.48, 0.42), np.float32), n); col = np.where(pore[..., None], np.array((0.12, 0.11, 0.10), np.float32), col)
        return col.astype(np.float32), (n * 0.8 - pore * 0.8).astype(np.float32), np.full((h, w), 0.92, np.float32), np.zeros((h, w), np.float32), np.where(pore, 0.3, 1.0).astype(np.float32)
    if name == 'moss':
        n = fbm2(h, w, 7, 5, s, 4); col = mix(np.array((0.13, 0.25, 0.06), np.float32), np.array((0.34, 0.42, 0.13), np.float32), n); spore = sst(0.8, 0.9, noise2(h, w, 3, 3, s + 2))
        col = mix(col, np.array((0.50, 0.50, 0.20), np.float32), spore * 0.5); return col.astype(np.float32), (n * 0.9).astype(np.float32), np.full((h, w), 0.95, np.float32), np.zeros((h, w), np.float32), np.full((h, w), 1.0, np.float32)
    if name == 'plastic':
        return BT._flat(w, h, s, (0.82, 0.83, 0.77), 0.10, 0.42, 0.0, 0.05, chips=(0.70, 0.66, 0.50), sx=40, sy=8)
    if name == 'enamel':
        return BT._flat(w, h, s, (0.76, 0.64, 0.32), 0.10, 0.5, 0.0, 0.1, rust=(0.40, 0.19, 0.07), chips=(0.36, 0.34, 0.30), sx=22, sy=6)
    if name == 'cowl':
        c, ht, ro, me, ao = BT._flat(w, h, s, (0.62, 0.66, 0.60), 0.06, 0.45, 0.0, 0.1, chips=(0.60, 0.50, 0.30), sx=40, sy=12)
        seam = (np.abs(np.arange(h)[:, None] - h * 0.5) < 1.5).astype(np.float32) * np.ones((1, w), np.float32)
        return mix(c, np.array((0.07, 0.06, 0.05), np.float32), seam * 0.8), ht - seam * 0.5, ro, me, ao * (1 - 0.4 * seam)
    if name == 'copper':
        n = fbm2(h, w, 12, 5, s, 3); pat = sst(0.5, 0.75, n); col = mix(np.array((0.56, 0.34, 0.19), np.float32), np.array((0.26, 0.46, 0.38), np.float32), pat)
        return col.astype(np.float32), (n * 0.4).astype(np.float32), (0.5 + 0.2 * pat).astype(np.float32), (0.75 * (1 - 0.6 * pat)).astype(np.float32), np.full((h, w), 1.0, np.float32)
    if name == 'chain': return BT._flat(w, h, s, (0.17, 0.12, 0.09), 0.25, 0.7, 0.7, 0.3, rust=(0.40, 0.19, 0.07))
    if name == 'rust':
        n = fbm2(h, w, 9, 5, s, 4); col = mix(np.array((0.34, 0.14, 0.06), np.float32), np.array((0.55, 0.28, 0.10), np.float32), n)
        return col.astype(np.float32), (n * 0.9).astype(np.float32), np.full((h, w), 0.92, np.float32), np.full((h, w), 0.2, np.float32), np.full((h, w), 1.0, np.float32)
    if name == 'float':
        x = np.arange(w)[None, :].astype(np.float32); y = np.arange(h)[:, None].astype(np.float32); wv = 0.5 + 0.5 * np.sin((x + y) * 0.9) * np.sin((x - y) * 0.9); n = fbm2(h, w, 14, 6, s, 3)
        col = mix(np.array((0.78, 0.60, 0.30), np.float32), np.array((0.44, 0.32, 0.15), np.float32), np.clip(0.6 * (1 - wv) + 0.3 * n, 0, 1))
        return col.astype(np.float32), (wv * 0.7).astype(np.float32), np.full((h, w), 0.9, np.float32), np.zeros((h, w), np.float32), (0.6 + 0.4 * wv).astype(np.float32)
    if name == 'weedmax':
        n = fbm2(h, w, 8, 4, s, 3)
        return mix(np.array((0.08, 0.13, 0.04), np.float32), np.array((0.30, 0.30, 0.09), np.float32), n), (n * 0.6).astype(np.float32), np.full((h, w), 0.55, np.float32), np.zeros((h, w), np.float32), np.full((h, w), 1.0, np.float32)
    if name == 'rubber': return BT._flat(w, h, s, (0.07, 0.07, 0.065), 0.2, 0.8, 0.0, 0.3)
    if name == 'oarmax':
        c, ht, ro, me, ao = BT._wood(w, h, s, (0.74, 0.64, 0.46), (0.52, 0.42, 0.28), 0.8, 0.8, 1, 0.8)
        pnt = sst(0.80, 0.84, np.arange(w)[None, :] / float(w)) * np.ones((h, 1), np.float32); chip = sst(0.60, 0.7, fbm2(h, w, 9, 4, s + 3, 3))
        teal = np.array(pal['top'], np.float32) * 1.05; c = mix(c, mix(teal, c, chip * 0.8), pnt); return c, ht, ro, me, ao
    return BT.swatch(name, w, h, seed, pal)


def _resize(a, W, H):
    from PIL import Image
    a = np.asarray(a, np.float32)
    if a.ndim == 2: return np.array(Image.fromarray(a, "F").resize((W, H), Image.BILINEAR), np.float32)
    return np.stack([np.array(Image.fromarray(np.ascontiguousarray(a[..., i]), "F").resize((W, H), Image.BILINEAR), np.float32) for i in range(a.shape[2])], -1)


def bake_max(spec, seed=7, zf=None, atlas=ATLAS_MAX):
    """-> dict(color, normal, orm), each atlas x atlas texels (sRGB colour 0..1; OpenGL normal; occlusion R, roughness G, metal B). spec as for boat_tex.bake."""
    with max_layout():
        sp = spec['pal']; Wc, Hc = BT.W0, BT.H0
        color = np.zeros((Hc, Wc, 3), np.float32); ht = np.zeros((Hc, Wc), np.float32); ro = np.full((Hc, Wc), 0.8, np.float32); me = np.zeros((Hc, Wc), np.float32); ao = np.ones((Hc, Wc), np.float32)
        color[...] = np.array(sp['inner'], np.float32)
        def put(x, y, w, h, c, hh, r, m, a):
            color[y:y + h, x:x + w] = c[:h, :w]; ht[y:y + h, x:x + w] = hh[:h, :w]; ro[y:y + h, x:x + w] = r[:h, :w]; me[y:y + h, x:x + w] = m[:h, :w]; ao[y:y + h, x:x + w] = a[:h, :w]
        def pad_rows(y, h, pad):
            for arr in (color, ht, ro, me, ao):
                arr[y:y + pad] = arr[y + pad:y + pad + 1]; arr[y + h - pad:y + h] = arr[y + h - pad - 1:y + h - pad]
        ns = spec['ns']
        for side in (0, 1):
            for k in range(ns):
                x, y, w, h, pad = BT.band_rect(False, side, k); put(x, y, w, h, *BT.outer_band(spec, side, k, w, h, pad, seed, zf)); pad_rows(y, h, pad)
                x, y, w, h, pad = BT.band_rect(True, side, k); put(x, y, w, h, *BT.inner_band(spec, side, k, w, h, pad, seed, zf)); pad_rows(y, h, pad)
        for name, (x, y, w, h) in BT.SW.items():
            r = swatch_max(name, w, h, seed, sp); r = [np.broadcast_to(a, (h, w) + a.shape[2:]) if a.shape[:2] != (h, w) else a for a in r]; put(x, y, w, h, *r)
        A = atlas; sy = A / float(Hc)
        col = _resize(color, A, A); hh = _resize(ht, A, A); rr = _resize(ro, A, A); mm = _resize(me, A, A); aa = _resize(ao, A, A)
        for side in (0, 1):
            for k in range(ns):
                for inner in (False, True):
                    x, y, w, h, pad = BT.band_rect(inner, side, k); r0 = int(round(y * sy)); r1 = int(round((y + h) * sy)); hb = r1 - r0
                    sd = seed + 977 * k + 53 * side + (400 if inner else 0)
                    S = np.clip(((hb - pad * sy) - (np.arange(hb, dtype=np.float32) + 0.5)) / max(1.0, hb - 2 * pad * sy), 0, 1)[:, None] * np.ones((1, A), np.float32)
                    g = noise2(hb, A, 34, 1.15, sd + 1) * 0.6 + noise2(hb, A, 11, 1.0, sd + 2) * 0.4
                    reg = col[r0:r1]; reg *= (0.935 + 0.13 * g)[..., None]; hh[r0:r1] += 0.12 * (g - 0.5)
                    cr = noise2(hb, A, 320, 2.6, sd + 3); chk = sst(0.012, 0.0, np.abs(cr - 0.60)) * (0.35 if not inner else 0.5)    # hairline checks along the grain
                    reg *= (1 - 0.42 * chk)[..., None]; hh[r0:r1] -= 0.5 * chk; aa[r0:r1] *= (1 - 0.5 * chk)
                    if inner: continue
                    edge = np.maximum(sst(0.40, 0.0, S), sst(0.65, 1.0, S) * 0.8)                                                   # paint chips at the strake edges
                    chip = (noise2(hb, A, 4.5, 3.6, sd + 4) > (0.935 - 0.10 * edge)).astype(np.float32)
                    bare = np.array((0.52, 0.47, 0.39), np.float32) * (0.85 + 0.3 * g)[..., None]; reg[:] = mix(reg, bare, chip * 0.8); hh[r0:r1] -= 0.45 * chip; rr[r0:r1] = np.where(chip > 0.5, 0.88, rr[r0:r1])
                    ns_ = noise2(hb, A, 2.2, 2.2, sd + 5); Tt = (k + S) / float(ns)                                                  # salt above, barnacle speckle below the waterline
                    z = zf(np.broadcast_to((np.arange(A, dtype=np.float32) + 0.5)[None, :] / A, (hb, A)), Tt)
                    salt = (ns_ > 0.945).astype(np.float32) * (z > 0.06); reg[:] = mix(reg, np.array((0.80, 0.79, 0.74), np.float32), salt * 0.45)
                    bar = (ns_ > 0.93).astype(np.float32) * (z < -0.01) * (z > -0.30); reg[:] = mix(reg, np.array((0.78, 0.77, 0.70), np.float32), bar * 0.75); hh[r0:r1] += 0.5 * bar
        r0 = int(round(BT.Y_C * sy)); hb = A - r0                                                                                       # the swatch rows: grain and checks
        wl = noise2(hb, A, 30, 1.2, seed + 99); col[r0:] *= (0.94 + 0.12 * wl)[..., None]; hh[r0:] += 0.1 * (wl - 0.5)
        ck = noise2(hb, A, 220, 2.2, seed + 98); cm = sst(0.010, 0.0, np.abs(ck - 0.6)) * 0.4; col[r0:] *= (1 - 0.35 * cm)[..., None]; hh[r0:] -= 0.4 * cm
        col = np.clip(col, 0, 1); gy, gx = np.gradient(hh.astype(np.float32))
        nrm = np.stack([-gx * 2.2 * 1.7, +gy * 2.2 * 1.7, np.ones_like(hh)], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True); nrm = nrm * 0.5 + 0.5
        orm = np.stack([np.clip(aa, 0, 1), np.clip(rr, 0.2, 1), np.clip(mm, 0, 1)], -1)
    return dict(color=col, normal=nrm.astype(np.float32), orm=orm.astype(np.float32))


def encode_max(maps, q=(66, 70, 52)):
    import collector_jpeg as J
    def to8(a): return (np.clip(a, 0, 1) * 255.0 + 0.5).astype(np.uint8)
    return (J.jpeg_bytes(to8(maps['color']), q[0], subsample=True), J.jpeg_bytes(to8(maps['normal']), q[1], chroma_scale=0.6), J.jpeg_bytes(to8(maps['orm']), q[2], chroma_scale=0.6))
