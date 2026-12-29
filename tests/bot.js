// The Postman's Satchel v0.5.0 — bot harness: solver line wins at
// par; random, no-input and first-fit-greedy bots fail late rounds.
import {
  ROUNDS, newRun, applyAction, solve, rotations, balance,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

for (const round of ROUNDS) {
  const sol = solve(round);
  const run = newRun(round);
  for (const id of sol.order) {
    const pl = sol.placements[id];
    applyAction(run, { type: 'place', id, rot: pl.rot, x: pl.x, y: pl.y });
  }
  check(`round ${round.n} solver bot wins par ${round.par} rank S`,
    run.status === 'won' && run.moves === round.par && run.rank === 'S',
    `${run.status} ${run.moves} ${run.rank}`);

  // no-input bot never wins
  const idle = newRun(round);
  check(`round ${round.n} no-input bot fails`, idle.status !== 'won');

  // first-fit greedy: authored order, no rotation, first legal pocket
  const greedy = newRun(round);
  let stuck = false;
  for (const p of round.parcels) {
    let done = false;
    outer: for (let y = 0; y < round.rows; y++) {
      for (let x = 0; x < round.cols; x++) {
        if (applyAction(greedy, { type: 'place', id: p.id, rot: 0, x, y }).ok) {
          done = true; break outer;
        }
      }
    }
    if (!done) stuck = true;
  }
  console.log(`  round ${round.n} greedy: status=${greedy.status} stuck=${stuck} ` +
    `beam=${balance(greedy).left}:${balance(greedy).right} allowance=${round.allowance}`);
  if (round.n >= 2) {
    check(`round ${round.n} first-fit greedy fails`, greedy.status !== 'won');
  }

  // random-placement bot: random parcel/rotation/pocket, lifts at
  // random when all packed but lopsided; denials are free (as for
  // a human) so attempts are capped, moves are what run out.
  let wins = 0;
  const T = 300;
  for (let t = 0; t < T; t++) {
    const rand = rng(1000 + t * 7 + round.n);
    const r = newRun(round);
    let attempts = 0;
    while (r.status === 'packing' && attempts++ < 600) {
      const un = round.parcels.filter((p) => !r.placed[p.id]);
      if (!un.length) {
        applyAction(r, { type: 'lift', id: Math.floor(rand() * round.parcels.length) });
        continue;
      }
      const p = un[Math.floor(rand() * un.length)];
      const rots = rotations(p.shape);
      applyAction(r, {
        type: 'place', id: p.id,
        rot: rots[Math.floor(rand() * rots.length)].rot,
        x: Math.floor(rand() * round.cols),
        y: Math.floor(rand() * round.rows),
      });
    }
    if (r.status === 'won') wins++;
  }
  console.log(`  round ${round.n} random bot: ${wins}/${T} wins`);
  if (round.n >= 2) {
    check(`round ${round.n} random bot fails (<=5% wins)`, wins / T <= 0.05,
      `${wins}/${T}`);
  }
}

console.log(`\nbot: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;
