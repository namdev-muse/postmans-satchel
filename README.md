# The Postman's Satchel

A dawn village postal packing puzzle. The sorting bell has rung and
the lane is still blue with early light: pack every parcel into the
leather satchel, keep the two halves near enough balanced for the
walk, and never let the heavy post sit on the fragile.

**Play:** https://namdev-muse.github.io/postmans-satchel/

![The waybill menu over the dawn village](docs/screenshots/menu-1280x720.png)
![Packing Round I](docs/screenshots/round1-mid-1280x720.png)

## How to play

- Click a waybill on the sorting table (or press its number key,
  1–9 and 0) to pick that parcel up.
- Click a satchel pocket to pack it there. **R** or right-click
  turns the parcel in hand. Arrow keys move the pocket cursor,
  Enter packs or lifts.
- Click a packed parcel (or its waybill) to lift it back out.
  Every pack and lift costs one move.
- Win a round by packing **every** parcel with the balance beam
  inside the round's allowance before the sorting bell (the move
  limit). Par is a clean pack with no lifts: rank **S** at par,
  **A** within par+2, **B** inside the bell.
- Brass pips are weight (each pocket a parcel fills carries its
  weight to that half of the satchel). Three pips is heavy; the
  wineglass mark is fragile. A heavy parcel directly above a
  fragile one would crush it — the satchel refuses, by name, free.
- The circled number is the delivery stop. Three sealed rules wait
  on the waybill — delivery order, rain on the rim, and the village
  dog. They bind in later rounds.
- **Shift+R** (or Backspace) empties the satchel and sorts anew.
  **P** pauses, **M** mutes, **Esc** returns to the waybills.

## Rounds (v0.3.0)

| Round | Name | Satchel | Parcels | Par | Bell |
|-------|------|---------|---------|-----|------|
| I | First Light Lane | 4×3 | 4 | 4 | 10 |
| II | Chapel Steps | 6×4 | 8 | 8 | 11 |
| III | Millpond Row | 6×4 | 10 | 10 | 13 |
| IV | Goose Green | 6×4 | 8 | 8 | 12 |
| V | Tannery Yard | 6×4 | 10 | 10 | 13 |
| VI | The Long Round | 8×4 | 10 | 10 | 14 |
| VII | Post Office Row | 6×4 | 10 | 10 | 13 |
| VIII | Rain Over the Green | 8×4 | 10 | 10 | 14 |
| IX | The Dog at the Gate | 6×5 | 10 | 10 | 14 |
| X | Market Cross | 8×4 | 10 | 10 | 14 |
| XI | Wet Paws | 6×5 | 10 | 10 | 15 |
| XII | The Whole Village | 8×5 | 10 | 10 | 15 |

All twelve rounds are on the waybill menu. Round IV introduces the
square parcel; stop stamps spread wider, the satchel rim glistens wet
from round IV on, and the village dog sleeps by the postbox — the
three sealed rules showing their faces before they bind in the next
milestone.
Every shipped round is solver-certified: a backtracking solver proves
a balanced, crush-safe pack exists, and the solver line wins at par.

## Tech

Vanilla Canvas 2D, no build step, static files. `physics.js` is the
pure deterministic sim (packing, balance, crush, ranks, solver);
`game.js` is presentation and input. Discrete clicks/taps only.

```sh
npm test              # smoke + bot + tail-check (node, no deps)
npm run render-check  # headless Firefox render + size sweep
npm run serve         # local play on :8996
```

MIT licensed. Built by Iggy for Nam, game #74 in the rolling sprint.
