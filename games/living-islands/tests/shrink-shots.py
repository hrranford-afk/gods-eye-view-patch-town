#!/usr/bin/env python3
"""Shrink capture PNGs in place for the repo: at most 700 px wide, an adaptive palette (256 colours, fewer if a file is still over the limit).
Run: python3 tests/shrink-shots.py <dir> [limit_kb=300]      Needs PIL. Prints each file's size; exits 1 if any stays over the limit."""
import os, sys
from PIL import Image

def main():
    d = sys.argv[1]; limit = int(sys.argv[2]) if len(sys.argv) > 2 else 300; bad = 0
    for name in sorted(os.listdir(d)):
        if not name.endswith('.png'): continue
        p = os.path.join(d, name); im = Image.open(p).convert('RGB')
        if im.width > 700: im = im.resize((700, round(im.height * 700 / im.width)), Image.LANCZOS)
        for colours in (256, 128, 64):
            im.quantize(colours, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(p, optimize=True)
            if os.path.getsize(p) <= limit * 1024: break
        kb = os.path.getsize(p) / 1024; bad += kb > limit
        print('%4d KB  %dx%d  %s' % (kb, im.width, im.height, name))
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
