# Devlog — The Postman's Satchel

## v1.0.0 — release (2026-12-29)

Twelve dawn-village rounds, solver-certified under their binding
rules: pack every parcel, balance the beam, never crush the fragile
post — then mind the delivery order, the rain on the rim and the
village dog as they unseal and combine. Release-only bump from the
playtested v0.5.0 build (scorecard avg 2.5, none below 2; rounds
X–XII live playtested GO); no gameplay, feel or UI changes.

## v0.5.0 — PEAK graphics + menu max-out (2026-12-29)

- Materials: procedural leather grain + worn shading on the satchel,
  kraft fibre, double string with knot and pasted labels on parcels,
  paper fibre on every waybill surface, pocket inner shadow.
- Village: fading stars, church spire on the far hill, roof shading,
  window cross-frames with warm spill, cobbled lane, garden fences,
  vignette. Menu gains a postmark stamp; rank seal slams in.
- Legibility: compact HUD clears the balance beam on 8-column rounds;
  beam weights ride cream tags hung from the pans, side labels sit
  outside the pans; parcel labels shorten on narrow parcels so
  neighbours never collide.
- Rain tell: brass corner ticks on a wedged rim parcel, a bobbing
  blue drip on one the rain can take.
- Pack squash on landing; allowance eased to 2 on rounds X–XII
  (M4 gate note) so the combined-systems rounds balance fairly.

## v0.4.1 — playtest legibility fix (2026-12-29)

First live playtest of the unsealed rules: VII and IX won at par,
rank S, first attempt; VIII, X, XI and XII beat the playtester in
three attempts each — balance dead-ends compounded by anchor/ghost
misreads. Fixes: a brass anchor dot marks the ghost's first cell,
the held waybill's shape turns with the parcel, the turn key reads
lowercase r everywhere (Shift+R sorts anew), and the bell gives
two more moves on the combined rounds X–XII for a recovery line
(random-bot wins unchanged: 0/300, 3/300, 0/300). Round VIII then
flipped to an S-rank win; X–XII still dead-ended unaided, so their
beam allowance eases to 2 (random-bot 0/300, 9/300, 0/300) — the
combined systems are the challenge, not a one-pip beam.

## v0.4.0 — M4 the rules unseal (2026-12-29)

Delivery order binds on VII, rain on VIII, the dog on IX, combined
X (delivery+rain), XI (rain+dog) and XII (all three). The first
stop rides on top — burying placements are refused by name, free,
naming both stops. An unwedged parcel on the wet rim slips toward
the centre after each pack, animated and named ("the rain takes
it"); every fourth move the dog noses the lightest packed parcel
toward the nearer wall unless it is sandwiched fast, with a
paw-print countdown chip owning the timer. The solver now certifies
a placement *order* as well as a pack: subset search over simulated
moves proves each round packs at par, rank S, with nothing
displaced. Ablation evidence: with delivery off, the solver's pack
buries a stop on VII, X and XII; random placement orders of the
certified pack win only 115/300 (VIII), 181/300 (IX), 144/300 (X),
198/300 (XI) and 114/300 (XII) under binding rules, against 300/300
with the rules off. Two retunes so the systems bite: round IX
widened to 8×4 with a light square ribbon parcel (the dog was
toothless in the dense 6×5), and the XII robe box gained a pip
after rain slips accidentally balanced the greedy bot's pack.

## v0.3.0 — M3 the full twelve (2026-12-29)

Rounds VII–XII join the waybill menu, so the whole village is
sortable: Post Office Row (6×4, stops to six), Rain Over the Green
(8×4, wet rim end to end), The Dog at the Gate (a deeper 6×5
satchel), Market Cross (8×4, nearly every pocket wanted), Wet Paws
(6×5, stops to seven) and The Whole Village (8×5, four square
parcels). The three depth rules stay sealed for one more milestone,
but their seeds are drawn into every hint. Each new round is
solver-certified at par with the beam inside allowance 1; the
first-fit greedy bot fails all six and random placement wins at most
8/300. The solver itself learned to prune by beam bounds, so
certifying the big satchels takes milliseconds instead of minutes.
Baseline visual scorecard logged for the M5 PEAK pass.

## v0.2.0 — M2 rounds IV–VI (2026-12-29)

Three more rounds, sawtooth-paced: Goose Green rests (par 8, bell
slack +4) and introduces the square parcel — a tea chest that will
not turn smaller; Tannery Yard spikes (every one of the 24 pockets
wanted, par 10); The Long Round climaxes on a wider 8×4 satchel
with stops running to six. Depth seeds show their faces while the
rules stay sealed: stop stamps spread wider, the top row of pockets
glistens with a wet sheen and droplets labelled "the wet rim" from
round IV on, and the village dog sleeps curled by the postbox,
breathing, sleep marks rising. Bot evidence: solver line wins IV–VI
at par rank S (beams 21:21, 26:25, 26:27); first-fit greedy fails
all three (IV beam 26:16, V stuck with a parcel unplaced, VI beam
34:19); random placement wins 7/300, 1/300 and 11/300.

## v0.1.0 — M1 core (2026-12-29, prebuilt locally by the chain)

The seventy-fourth game, and the 2D game of its loop: a dawn village
postal packing puzzle in vanilla Canvas 2D. One verb — pack the
satchel. Parcels wait on the sorting table as waybill cards; pick one
up, turn it with R, pack it into a leather pocket. Every pack and
lift is a move. The round is won when everything is packed, the
balance beam sits inside the allowance, and nothing fragile has been
crushed under the heavy post (crush placements are refused by name,
free). Par is a clean pack; S/A/B ranks against it, sorting bell as
the move limit.

Three solver-certified rounds ship: First Light Lane (teaches pack +
balance), Chapel Steps (teaches turning and the crush rule),
Millpond Row (heavy low, fragile high, beam near level). The menu
shows all twelve waybills, IV–XII sealed. Three depth systems are
seeded and sealed as "?" chips — delivery order (stop stamps already
drawn), rain on the rim, and the village dog — with their exact
binding rules written into the sprint GOAL and pure helper checks in
the sim, ready to unseal one at a time in M4.

Bot evidence at M1: solver line wins every round at par, rank S;
first-fit greedy (no turning) fails II (stuck, beam 21:15) and III
(beam 27:17 against allowance 1); random placement wins 11/300 on II
and 6/300 on III (255/300 on the teaching round, as intended).
Identity is custom-authored end to end: waybill-tag UI with punched
hole and dashed stitching, kraft parcels with string, stop stamps
and brass weight pips, a stitched leather satchel under a tilting
balance beam, and the dawn village — cottages, postbox, lamppost,
chimney smoke, birds — animated behind the menu. No neon, no emoji,
no stock buttons.
