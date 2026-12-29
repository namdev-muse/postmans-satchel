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
- The circled number is the delivery stop. Three village rules
  unseal one at a time and then combine:
  - **Delivery order** (from round VII): the first stop rides on
    top. Packing a later stop directly over an earlier one — or
    under a later one — is refused by name, free.
  - **Rain on the rim** (from round VIII): after each pack, an
    unwedged parcel touching the top row slips one pocket toward
    the centre. Wedge rim parcels against a wall or a neighbour — brass ticks
    mark a wedged rim parcel, a blue drip marks one the rain can take.
  - **The village dog** (from round IX): every fourth move he
    noses the lightest packed parcel one pocket toward the nearer
    wall, unless it is sandwiched fast. The paw-print chip counts
    down to his next nudge.
- **Shift+R** (or Backspace) empties the satchel and sorts anew.
  **P** pauses, **M** mutes, **Esc** returns to the waybills.

## Rounds (v1.0.0)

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
| IX | The Dog at the Gate | 8×4 | 10 | 10 | 14 |
| X | Market Cross | 8×4 | 10 | 10 | 16 |
| XI | Wet Paws | 6×5 | 10 | 10 | 17 |
| XII | The Whole Village | 8×5 | 10 | 10 | 17 |

All twelve rounds are on the waybill menu. Rounds I–VI teach the
pack, the beam and the crush rule with the three village rules
sealed but visible; VII, VIII and IX unseal one each, X–XII combine
them. Every shipped round is solver-certified under its binding
rules: a backtracking solver proves a balanced, crush-safe,
stop-safe pack exists and that a placement order packs it at par
without a rain slip or a dog nudge displacing anything.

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
