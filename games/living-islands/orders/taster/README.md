# Order: the island taster (7 Dec), for the town. Owner's idea; the town makes it.

The owner wants a short taster that shows how far the island has come. Made by the town, not by the game's Claude.

## What to make
One page, `orders/taster/taster.html`, plain HTML, no outside scripts, that works on an iPad held upright (698 x 890).
A short story in cards, oldest to newest, one card per step, each with: the day, one plain sentence, one picture, one link.
1. The first road (pictures: `shots/road/real1/`)        link: `../road-c/islands_look.html?game=gift&level=1&road=1`
2. The jetty fitted with the feeler blade (`shots/jetty/f1/`)  link: `../jetty-6dec/islands_look.html?game=gift&level=1&jetty=demo`
3. The first garden (`shots/garden/g1/`)                link: `../garden-6dec/islands_look.html?game=gift&level=1&garden=1`
4. The wings and the toolbox (`shots/garden/w2/`)        link: `../wings-b/islands_look.html?game=gift&level=1&garden=1`
5. The first workbench, whose rules the town itself wrote (`shots/bench/b1/`) link: `../bench-7dec/islands_look.html?game=gift&level=1&bench=1`
Links are relative to the Lab folder (`living-islands-lab/`); the page will be published at `living-islands-lab/taster/`.
Pick the ONE best picture per card yourself (that is the creative part: your choice, say why in a note).
Short sentences. Dyslexia-friendly: big text, no walls of words. Leave a space at the top for an intro picture (`intro.jpg`).

## Intro picture
The owner wants pictures for the intro made by ChatGPT, pencil sketch first. If the town can send that order itself,
the owner decides whether it does (it may cost money). Otherwise leave `intro.jpg` empty; the page must look fine without it.

## Done when
`node orders/taster/check.js` says PASS (it will be added by the game's Claude), and a note `orders/taster/NOTES.md`
says which picture you chose for each card and why. Do not touch any game file.
