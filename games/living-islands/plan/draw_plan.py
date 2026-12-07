"""Draw atlas/island_plan.png from atlas/island_survey.json and atlas/island_plan.json (g-plan-1).
Run: python3 games/living-islands/plan/draw_plan.py
Top-down, north up (page -z is up), x east to the right. Ground shaded by height, sea blue, the high-tide line dark blue,
obstacles grey, the plots coloured and labelled in large plain words, the glass road pale blue."""
import json, math, os, base64
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(os.path.join(ROOT, 'atlas/island_survey.json')))
PL = json.load(open(os.path.join(ROOT, 'atlas/island_plan.json')))
g = S['grid']; N = g['n']; X0, Z0 = g['x0'], g['z0']
VX0, VX1, VZ0, VZ1 = -100, 82, -50, 54      # the view, page metres
PX = 9                                       # pixels per metre
LEG = 330                                    # legend column on the right
W, Hh = int((VX1 - VX0) * PX) + LEG, int((VZ1 - VZ0) * PX) + 70
img = Image.new('RGB', (W, Hh), (250, 248, 242))
px = img.load()
def h_at(x, z):
    i, j = int(round(x - X0)), int(round(z - Z0))
    if i < 0 or j < 0 or i >= N or j >= N: return -9
    return g['h'][j * N + i]
def hb(x, z):
    fx, fz = x - X0, z - Z0; i, j = int(math.floor(fx)), int(math.floor(fz)); a, b = fx - i, fz - j
    q = lambda ii, jj: g['h'][max(0, min(N - 1, jj)) * N + max(0, min(N - 1, ii))]
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b
TIDE = PL['rules']['tideHigh']
def ground_col(h):
    if h < 0:  # sea: deeper is darker
        t = max(0, min(1, -h / 6)); return (int(150 - 90 * t), int(195 - 90 * t), int(225 - 60 * t))
    if h < TIDE:  # the wet shore between mean sea level and the highest tide
        return (214, 205, 170)
    t = max(0, min(1, (h - TIDE) / 6))
    stops = [(0, (196, 214, 160)), (.35, (163, 190, 122)), (.7, (150, 150, 100)), (1, (125, 105, 80))]
    for k in range(len(stops) - 1):
        a, b = stops[k], stops[k + 1]
        if t <= b[0]:
            u = (t - a[0]) / (b[0] - a[0]); return tuple(int(a[1][c] + (b[1][c] - a[1][c]) * u) for c in range(3))
    return stops[-1][1]
mx = lambda x: (x - VX0) * PX
mz = lambda z: (z - VZ0) * PX + 60
for yy in range(60, Hh - 10):
    z = (yy - 60) / PX + VZ0
    for xx in range(0, W - LEG):
        x = xx / PX + VX0
        h = hb(x, z)
        c = ground_col(h)
        # hill shade (light from the north-west)
        dx = hb(x + .5, z) - hb(x - .5, z); dz = hb(x, z + .5) - hb(x, z - .5)
        sh = max(-.25, min(.25, (dx + dz) * -.35)) if h >= 0 else 0
        px[xx, yy] = tuple(max(0, min(255, int(v * (1 + sh)))) for v in c)
d = ImageDraw.Draw(img, 'RGBA')
# obstacles: grey 0.5 m cells
O = PL['obstacles']; ids = base64.b64decode(O['ids']); oc = O['cell']
for k in range(O['w'] * O['d']):
    if ids[k]:
        i, j = k % O['w'], k // O['w']; x, z = O['x0'] + i * oc, O['z0'] + j * oc
        if VX0 <= x <= VX1 and VZ0 <= z <= VZ1: d.rectangle([mx(x), mz(z), mx(x + oc) - 1, mz(z + oc) - 1], fill=(95, 95, 95, 200))
# contour lines: the high-tide line (dark blue, thick) and mean sea level (thin)
def contour(level, col, wdt):
    st = .5
    z = VZ0
    while z < VZ1:
        x = VX0
        while x < VX1:
            a, b, c2 = hb(x, z) - level, hb(x + st, z) - level, hb(x, z + st) - level
            if a * b < 0: d.line([mx(x + st * a / (a - b)), mz(z) - wdt, mx(x + st * a / (a - b)), mz(z) + wdt], fill=col, width=wdt + 1)
            if a * c2 < 0: d.line([mx(x) - wdt, mz(z + st * a / (a - c2)), mx(x) + wdt, mz(z + st * a / (a - c2))], fill=col, width=wdt + 1)
            x += st
        z += st
contour(0, (70, 110, 160, 200), 1)
contour(TIDE, (20, 50, 140, 255), 2)
# roads
for r in PL['roads']:
    pts = [(mx(p[0]), mz(p[1])) for p in r['points']]
    wd = max(4, int(r['width'] * PX))
    d.line(pts, fill=(60, 90, 120, 255), width=wd + 4, joint='curve')
    d.line(pts, fill=(170, 225, 245, 255), width=wd, joint='curve')
COL = {'existing': (120, 120, 120), 'camp': (210, 90, 40), 'rusted hut': (150, 100, 70), 'crab workshop': (230, 140, 30), 'stone store': (130, 100, 160),
       'solar shed': (240, 200, 0), 'lookout': (200, 40, 40), 'bird hide': (40, 140, 160), 'garden 1': (60, 160, 60), 'garden 2': (60, 160, 60),
       'tree nursery': (30, 120, 60), 'orchard': (110, 170, 40), 'barge landing': (30, 90, 200)}
def corners(p):
    c, s = math.cos(p['heading']), math.sin(p['heading'])
    return [(p['x'] + u * p['w'] / 2 * c + v * p['d'] / 2 * s, p['z'] - u * p['w'] / 2 * s + v * p['d'] / 2 * c) for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
try:
    F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
    FS = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
    FT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 34)
except Exception:
    F = FS = FT = ImageFont.load_default()
labels = []
for p in PL['plots']:
    poly = [(mx(x), mz(z)) for x, z in corners(p)]
    if p['kind'] == 'wild':
        d.polygon(poly, fill=(40, 120, 40, 40))
        for k in range(4):  # dashed outline
            a, b = poly[k], poly[(k + 1) % 4]; L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, int(L / 14))
            for q in range(0, n, 2): d.line([(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n), (a[0] + (b[0] - a[0]) * (q + 1) / n, a[1] + (b[1] - a[1]) * (q + 1) / n)], fill=(20, 90, 20, 255), width=4)
        continue
    col = COL.get(p['name'], COL['existing'] if p['kind'] == 'existing' else (200, 60, 160))
    d.polygon(poly, fill=col + (150,), outline=(20, 20, 20, 255))
    d.line(poly + [poly[0]], fill=(20, 20, 20, 255), width=3)
for p in PL['plots']:
    labels.append(p)
# labels: big plain words with a white halo; nudge apart when they collide
placed = []
NUDGE = {}
for p in labels:
    name = p['name'].upper() if p['kind'] != 'existing' else p['name']
    f = F if p['kind'] != 'existing' else FS
    bb = d.textbbox((0, 0), name, font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
    cx, cy = mx(p['x']), mz(p['z'])
    best = None
    ys = [mz(z) for x, z in corners(p)]; ph = (max(ys) - min(ys)) / 2
    cands = [(0, -(ph + th / 2 + 8)), (0, ph + th / 2 + 8)] if p['kind'] == 'new' else []   # new plots: the word just above or below, so the plot shows
    cands += [(dx * tw * .6, dy * (th + 8)) for dy in [0, -1, 1, -2, 2, -3, 3, -4, 4] for dx in [0, -1, 1]]
    for ox, oy in cands:
        if True:
            x0, y0 = cx - tw / 2 + ox, cy - th / 2 + oy
            box = (x0 - 4, y0 - 4, x0 + tw + 4, y0 + th + 4)
            if box[0] < 0 or box[2] > W - LEG: continue
            if not any(not (box[2] < q[0] or box[0] > q[2] or box[3] < q[1] or box[1] > q[3]) for q in placed):
                best = (x0, y0, box); break
    if not best: best = (cx - tw / 2, cy - th / 2, (cx - tw / 2, cy - th / 2, cx + tw / 2, cy + th / 2))
    x0, y0, box = best; placed.append(box)
    if abs(x0 + tw / 2 - cx) + abs(y0 + th / 2 - cy) > ph + th: d.line([(cx, cy), (x0 + tw / 2, y0 + th / 2)], fill=(20, 20, 20, 220), width=2)
    fillc = (20, 70, 20) if p['kind'] == 'wild' else (15, 15, 15)
    d.text((x0, y0), name, font=f, fill=fillc, stroke_width=4, stroke_fill=(255, 255, 255))
# title and legend
d.rectangle([0, 0, W, 54], fill=(40, 45, 55))
d.text((16, 10), 'THE GIFT - ISLAND SITE PLAN (level 1)   north is up, 1 square = 10 m', font=FT, fill=(255, 255, 255))
for gx in range(-100, 81, 10):
    d.line([(mx(gx), 60), (mx(gx), Hh - 10)], fill=(0, 0, 0, 22), width=1)
for gz in range(-50, 55, 10):
    d.line([(0, mz(gz)), (W - LEG, mz(gz))], fill=(0, 0, 0, 22), width=1)
LX = W - LEG + 16; y = 74
def key(col, text, kind='box'):
    global y
    if kind == 'box': d.rectangle([LX, y, LX + 34, y + 26], fill=col, outline=(20, 20, 20), width=2)
    elif kind == 'line': d.line([(LX, y + 13), (LX + 34, y + 13)], fill=col, width=8)
    d.text((LX + 46, y), text, font=FS, fill=(20, 20, 20)); y += 38
key((60, 60, 60), 'in the way (props,')
d.text((LX + 46, y - 12), 'trees, rocks, lanes)', font=FS, fill=(20, 20, 20)); y += 18
key((20, 50, 140), 'highest tide line', 'line')
key((214, 205, 170), 'wet shore')
key((196, 214, 160), 'low dry ground')
key((125, 105, 80), 'high ground (6 m)')
key((170, 225, 245), 'glass road', 'line')
key((150, 150, 150), 'kept as it is')
key((200, 230, 200), 'wild: leave alone')
y += 10
d.text((LX, y), 'NEW PLOTS', font=F, fill=(20, 20, 20)); y += 40
for p in PL['plots']:
    if p['kind'] != 'new': continue
    key(COL.get(p['name'], (200, 60, 160)), '%s %gx%g' % (p['name'], p['w'], p['d']))
if PL['notFitted']:
    y += 6; d.text((LX, y), 'DID NOT FIT', font=F, fill=(170, 20, 20)); y += 36
    for m in PL['notFitted']:
        d.text((LX, y), m['name'], font=FS, fill=(170, 20, 20)); y += 28
img.save(os.path.join(ROOT, 'atlas/island_plan.png'), optimize=True)
print('wrote', W, Hh)
