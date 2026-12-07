#!/bin/sh
# Take pictures of the live game on THIS Mac with Safari and the Mac's own screencapture. Nothing to download.
# Run from games/living-islands:   sh orders/shots/shot_safari.sh
# The first time, macOS asks to allow screen recording for Terminal: the owner must say yes once.
set -e
OUT=orders/shots/out; mkdir -p "$OUT"
URL='https://hrranford-afk.github.io/gods-eye-view-patch-town/living-islands-lab/bench-b/islands_look.html?game=gift&level=1&bench=1'
open -a Safari "$URL"
sleep 40;  screencapture -x "$OUT/01_bench_ready.png"
echo "Now tap 'Build the bench top' in Safari (one tap). Waiting 60 s."
sleep 60;  screencapture -x "$OUT/02_bench_working.png"
sleep 90;  screencapture -x "$OUT/03_bench_later.png"
echo done; ls -la "$OUT"
