# Devlog — The Postman's Satchel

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
