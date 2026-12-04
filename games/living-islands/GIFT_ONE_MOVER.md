# One mover: job notes (branch g-one-mover)

Started 4 December 2026 from g-grip-slot (1182376c) with cloud-islands merged in.

## Walk the loop (answered before any code)

1. **How does the player know it has started, and what to do next?**
   Nothing new to tap. The crew starts by itself ("The robots are clearing the shore").
   This job changes where robots may stand, not what the player does.
2. **What does it need and where does each come from?**
   Dry ground to stand on (the one ground map: height against the tide, buildings, sites, heaps,
   other robots). Charge (every robot has solar: sun where it stands, or its bay). Daylight
   and dry weather (the crew already shelters at night and in rain). A free heap slot.
3. **What happens when one runs out half-way?**
   - No legal place to stand for a piece or a slot: a named refusal, the piece stays where it
     lies and is offered again. Never a robot pushed onto bad ground.
   - Charge low: the robot sets down what it holds (a ledger entry, a legal place), then goes
     home if it can, or stops and charges in the sun where it stands. Then it carries on.
   - Way blocked or tide in: the piece waits and is tried again when the way clears.
   All three cost only time.
4. **How long does the player wait, and what tells them?**
   A sun charge from low to working level is about half a minute of game time. The robot's
   own line says "charging in the sun" and the percent. A blocked piece is named in the notes.
5. **What does it look like from the player's seat?**
   Robots keep off buildings, heaps, each other and the sea. A low robot stops, stands in the
   sun, then goes on. To be looked at with tests/player-view.mjs before it is called good.
6. **Which finished things does it use that are still switched off?**
   The grip layer (&grip=1) stays opt-in until this passes. Traffic is on in level one.
   Solar as a bought kit (camp_start.js SOLAR) is not the rule here: every crew robot has it.

## The fault, proved with a logged run

Probe: the page of grip-page-test part 5 (stage=jobs, crew=1, grip=1), the grip tick wrapped
so each body move is measured against the crew model's own walkable().

```
t=177.2 GRIP moved r1 (pick, grip approach) 0.040 m from walkable ground onto ground the model calls NOT walkable at 34.23,22.47
t=186.0 r1 pick/carry/j15/OFF
t=186.1 r1 back/over/j15/OFF  why=setting j15 back down
t=191.9 r1 idle  why=21 pieces cannot be reached yet
t=215.9 r1 recharge  why=battery 50 percent: going to charge      (the tool-only reserve)
t=322.4 GRIP moved r1 ... onto ground the model calls NOT walkable (again, same piece)
crew log: r1 lifts j09 / r1 sets j09 back down on the shore: the way to the sorting yard is cut   (five times)
```

Cause: the crew model stands a robot 1.15 m from a piece. The grip layer then shuffles the
body to its arm's own distance (the roller needs 1.37 m), four centimetres at a step, with no
ground test. The body ends off the model's ground, no route leaves it, and the piece is set
back down every time.

## The design

1. One pure module (mover/mover.js) owns where a body may be: ground height against the sea,
   solid footprints, other bodies, each robot kind's own footprint. One `step` moves a body.
2. The crew model routes and walks through it. The grip layer's shuffle and walkTo call it too.
3. Working spots are picked from it (a ring at the arm's distance round the piece or slot),
   so they are legal by construction. None legal: a named refusal.
4. Who holds a piece: the grip ledger decides, the crew model follows at the same instant.
5. Power: one rule, low means set down, then home or sun, then carry on.
