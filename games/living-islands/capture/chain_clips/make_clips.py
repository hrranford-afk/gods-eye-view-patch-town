#!/usr/bin/env python3
"""Burn captions into the captured frames and encode one MP4 per clip plus a combined MP4.
Usage: python3 -I make_clips.py RUN_DIR OUT_DIR
Reads RUN_DIR/meta.json and RUN_DIR/frames/clipN/fNNNN.jpg (written by run_clips.js). Frames are never edited except for the caption bar
and, on water frames where the sea draws black, one thin ring at the plank's projected position (the position is read from the game, the ring is drawn here).
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

run, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
meta = json.load(open(os.path.join(run, 'meta.json')))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
f1, f2, f3 = ImageFont.truetype(FB, 25), ImageFont.truetype(FONT, 21), ImageFont.truetype(FONT, 17)
TITLES = {'1': 'PART 1 of 6: plank floating, tender reaches it and loads it',
          '2': 'PART 2 of 6: rowing to the dock, docking, unloading onto the dock',
          '3': 'PART 3 of 6: plank carried up the beach to the yard bench',
          '4': 'PART 4 of 6: robot walks to the bench, arm unfolds, fingers close on the strap, lifts, carries',
          '5': 'PART 5 of 6: robot sets the plank on the cistern bracket, held press fastens it',
          '6': 'PART 6 of 6: rain filling the cistern (gutter, gauge, water level)'}


def wrap(draw, text, font, width):
    words, lines, cur = text.split(' '), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines


def caption(im, clip, fr, i, n):
    W, H = im.size
    d = ImageDraw.Draw(im, 'RGBA')
    mark = False
    if clip == '1' and fr.get('place') == 'water' and fr.get('plp') and not fr['plp']['behind']:
        x, y = (fr['plp']['x'] + 1) / 2 * W, (1 - fr['plp']['y']) / 2 * H
        if 0 < x < W and 0 < y < H:
            d.ellipse([x - 46, y - 46, x + 46, y + 46], outline=(255, 60, 60, 255), width=4)
            mark = True
    state = []
    if fr.get('place'): state.append('ledger place: ' + str(fr['place']))
    if fr.get('job'): state.append('robot job phase: ' + str(fr['job']))
    if clip == '6': state = ['cistern %.1f of 12000 L' % ((fr.get('ml') or 0) / 1000.0) + (', overflow %.0f L' % (fr['overflow'] / 1000.0) if fr.get('overflow') else ''), 'game weather: rain (URL &weather=rain)']
    if clip == '4' and fr.get('gap') is not None and fr.get('job') in ('engage', 'carry', 'unfold', 'align'): state.append('finger gap %.3f m' % fr['gap'])
    adv = fr.get('adv')
    gs = (adv + 0.25) if adv else fr['stride'] * 0.25
    sp = gs * 12
    l1 = TITLES[clip]
    l2 = fr['note'] + ('   [ring = plank position read from the game, drawn by the capture script: the software-GL sea draws black over the plank]' if mark else '')
    l3 = ' | '.join(state)
    l4 = 'STEPPED CAPTURE on a fake clock, software GL (no GPU). %.2f game-s per frame = %.1fx at 12 fps. Frame %d/%d.' % (gs, sp, i, n)
    PH = {'walk': 'robot 0 drives to the bench', 'unfold': 'the arm unfolds to its one grab pose', 'align': 'the page measures the strap against the pad and nudges the robot', 'engage': 'the fingers close on the strap (finger gap shrinks)', 'carry': 'plank lifted off the bench and carried on the arm', 'dest': 'at the cistern: the arm sets the plank on the bracket', 'open': 'fingers open, plank left on the bracket', 'return': 'arm returns'}
    if clip in ('4', '5') and fr.get('job') in PH and not fr['note'].startswith('BUTTON'):
        l2 = 'REAL game motion (job phase "%s"): %s' % (fr['job'], PH[fr['job']])
    lines = [(t, f1, (255, 255, 255, 255)) for t in wrap(d, l1, f1, W - 28)]
    for t in wrap(d, l2, f2, W - 28): lines.append((t, f2, (255, 235, 140, 255)))
    if l3: lines.append((l3, f3, (190, 230, 255, 255)))
    lines.append((l4, f3, (210, 210, 210, 255)))
    hh = sum(f.size + 7 for _, f, _ in lines) + 14
    d.rectangle([0, H - hh, W, H], fill=(0, 0, 0, 185))
    y = H - hh + 8
    for t, f, c in lines:
        d.text((14, y), t, font=f, fill=c); y += f.size + 7
    return im


info = {}
# the arm's set-down (job phase dest) was photographed by the clip 4 loop (it ran until the plank was registered on the bracket); those frames belong to part 5
c4 = meta['clips'].get('4', {}).get('frames', [])
cut = next((k for k, f in enumerate(c4) if f.get('job') == 'dest'), None)
for f in c4: f['clip'] = '4'
if cut is not None:
    tail = c4[cut:]; meta['clips']['4']['frames'] = c4[:cut]
    for f in meta['clips']['5']['frames']: f['clip'] = '5'
    meta['clips']['5']['frames'] = tail + meta['clips']['5']['frames']
for clip in sorted(meta['clips']):
    C = meta['clips'][clip]
    fr = C['frames']
    if not fr: continue
    tmp = os.path.join(out, '_tmp_clip' + clip); os.makedirs(tmp, exist_ok=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp, f))
    n = len(fr)
    for i, f in enumerate(fr, 1):
        im = Image.open(os.path.join(run, 'frames', 'clip' + f.get('clip', clip), f['file'])).convert('RGB')
        caption(im, clip, f, i, n).save(os.path.join(tmp, '%04d.png' % i))
    for k in range(6):   # hold the last frame half a second
        os.link(os.path.join(tmp, '%04d.png' % n), os.path.join(tmp, '%04d.png' % (n + 1 + k)))
    mp4 = os.path.join(out, 'clip%s.mp4' % clip)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '12', '-i', os.path.join(tmp, '%04d.png'), '-vf', 'scale=800:-2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '26', '-preset', 'slow', '-movflags', '+faststart', mp4], check=True)
    info[clip] = {'frames': n, 'mp4': mp4, 'bytes': os.path.getsize(mp4)}
    print(clip, n, os.path.getsize(mp4))
# combined
lst = os.path.join(out, '_concat.txt')
open(lst, 'w').write(''.join("file '%s'\n" % info[c]['mp4'] for c in sorted(info)))
comb = os.path.join(out, 'all_parts.mp4')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', comb], check=True)
print('combined', os.path.getsize(comb))
json.dump(info, open(os.path.join(out, '_encode.json'), 'w'), indent=1)
