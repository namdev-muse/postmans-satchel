// The Postman's Satchel v0.4.1 — sim smoke tests: packing,
// balance, crush, named free denials, ranks, unsealed depth
// systems (delivery VII / rain VIII / dog IX, combined X-XII)
// with ablation evidence.
import {
  VERSION, ROUNDS, SYSTEMS, newRun, applyAction, balance,
  packedCount, solve, buriedStop, rainSlipCandidates, rotations,
} from '../physics.js';

const OFF = { delivery: false, rain: false, dog: false };
const EXPECTED_RULES = [
  OFF, OFF, OFF, OFF, OFF, OFF,
  { delivery: true, rain: false, dog: false },
  { delivery: false, rain: true, dog: false },
  { delivery: false, rain: false, dog: true },
  { delivery: true, rain: true, dog: false },
  { delivery: false, rain: true, dog: true },
  { delivery: true, rain: true, dog: true },
];

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
const place = (id, rot, x, y) => ({ type: 'place', id, rot, x, y });

check('version 0.4.1', VERSION === '0.4.1', VERSION);
check('twelve rounds shipped at M4', ROUNDS.length === 12);
check('three depth systems seeded', SYSTEMS.length === 3);
for (const round of ROUNDS) {
  check(`round ${round.n} binding rules as designed`,
    JSON.stringify(round.rules) === JSON.stringify(EXPECTED_RULES[round.n - 1]),
    JSON.stringify(round.rules));
  check(`round ${round.n} par is parcel count`,
    round.par === round.parcels.length);
  check(`round ${round.n} bell after par`, round.moveLimit > round.par + 2);
  check(`round ${round.n} stop stamps drawn`,
    round.parcels.every((p) => p.stop >= 1));
  const sol = solve(round);
  check(`round ${round.n} solver-certified`, !!sol);
  const run = newRun(round);
  let denied = null;
  let displaced = 0;
  for (const id of sol.order) {
    const pl = sol.placements[id];
    const r = applyAction(run, place(id, pl.rot, pl.x, pl.y));
    if (!r.ok) denied = r.denial;
    displaced += (r.events || []).filter((e) => e.moved).length;
  }
  check(`round ${round.n} certified order displaces nothing`,
    displaced === 0, displaced);
  check(`round ${round.n} solver line wins at par rank S`,
    run.status === 'won' && run.moves === round.par && run.rank === 'S',
    `${run.status} ${run.moves} ${run.rank} ${denied || ''}`);
  check(`round ${round.n} balanced on win`,
    balance(run).diff <= round.allowance, JSON.stringify(balance(run)));
  check(`round ${round.n} all packed on win`,
    packedCount(run) === round.parcels.length);
}

// rotations: ell3 has 4, domino 2, letter 1
check('ell3 rotations', rotations('ell3').length === 4);
check('domino rotations', rotations('domino').length === 2);
check('letter rotations', rotations('letter').length === 1);
check('straight3 rotations', rotations('straight3').length === 2);
check('square rotations', rotations('square').length === 1);
check('stop stamps spread wider by round VI',
  Math.max(...ROUNDS[5].parcels.map((p) => p.stop)) === 6);
check('round VI wider satchel', ROUNDS[5].cols === 8);
check('round XII widest, deepest satchel',
  ROUNDS[11].cols === 8 && ROUNDS[11].rows === 5);
check('round IX wide satchel for the dog', ROUNDS[8].cols === 8);
check('stop stamps spread to seven by round XI',
  Math.max(...ROUNDS[10].parcels.map((p) => p.stop)) === 7);
check('every round ten waybills or fewer (number keys reach all)',
  ROUNDS.every((r) => r.parcels.length <= 10));

// named free denials
{
  const run = newRun(ROUNDS[0]);
  let r = applyAction(run, place(0, 0, 3, 0)); // domino hangs off edge
  check('edge denial named and free',
    !r.ok && /edge/.test(r.denial) && run.moves === 0, r.denial);
  r = applyAction(run, place(0, 0, 0, 0));
  check('place spends a move', r.ok && run.moves === 1);
  r = applyAction(run, place(1, 0, 0, 0)); // overlap
  check('overlap denial names the parcel',
    !r.ok && /taken by/.test(r.denial) && run.moves === 1, r.denial);
  r = applyAction(run, place(0, 0, 2, 0)); // already packed
  check('already-packed denial', !r.ok && /already packed/.test(r.denial), r.denial);
  r = applyAction(run, { type: 'lift', id: 1 }); // still on table
  check('lift-unpacked denial', !r.ok && /still on the table/.test(r.denial), r.denial);
  r = applyAction(run, { type: 'lift', id: 0 });
  check('lift spends a move', r.ok && run.moves === 2 && packedCount(run) === 0);
  r = applyAction(run, { type: 'dance' });
  check('unknown action denied by name', !r.ok && run.moves === 2, r.denial);
}

// crush: heavy over fragile, and fragile under heavy
{
  const run = newRun(ROUNDS[1]);
  // parcel 6 = fragile letter, parcel 5 = heavy domino
  applyAction(run, place(6, 0, 0, 2));
  const r = applyAction(run, place(5, 0, 0, 1)); // heavy above fragile
  check('crush denial named and free',
    !r.ok && /crush/.test(r.denial) && run.moves === 1, r.denial);
  const run2 = newRun(ROUNDS[1]);
  applyAction(run2, place(5, 0, 0, 0));
  const r2 = applyAction(run2, place(6, 0, 0, 1)); // fragile under heavy
  check('crushed-by denial named and free',
    !r2.ok && /crush/.test(r2.denial) && run2.moves === 1, r2.denial);
  const r3 = applyAction(run2, place(6, 0, 0, 2)); // one row clear
  check('fragile clear of heavy packs', r3.ok, r3.denial);
}

// balance gates the win; lifts can re-balance; bell loses
{
  const round = ROUNDS[0];
  const run = newRun(round);
  // pack everything lopsided-left: not a win
  applyAction(run, place(0, 0, 0, 0));
  applyAction(run, place(1, 0, 0, 1));
  applyAction(run, place(2, 0, 0, 2));
  applyAction(run, place(3, 0, 1, 2));
  check('all packed but lopsided is not a win',
    run.status === 'packing' && packedCount(run) === 4
    && balance(run).diff > round.allowance, JSON.stringify(balance(run)));
}
{
  const run = newRun(ROUNDS[0]);
  // waste moves placing/lifting until the bell
  while (run.status === 'packing') {
    applyAction(run, place(3, 0, 0, 0));
    if (run.status === 'packing') applyAction(run, { type: 'lift', id: 3 });
  }
  check('bell rings: lost at move limit',
    run.status === 'lost' && run.moves === ROUNDS[0].moveLimit,
    `${run.status} ${run.moves}`);
  const r = applyAction(run, place(0, 0, 0, 0));
  check('settled round refuses moves', !r.ok && /settled/.test(r.denial), r.denial);
}

// rank A at par+2 (one lift + re-place), B beyond
{
  const round = ROUNDS[0];
  const sol = solve(round);
  const run = newRun(round);
  sol.placements.forEach((pl, id) => {
    if (id < 3) applyAction(run, place(id, pl.rot, pl.x, pl.y));
  });
  const last = sol.placements[3];
  applyAction(run, place(3, last.rot, last.x, last.y)); // would win at par
  check('clean pack rank S', run.rank === 'S', run.rank);
  const runA = newRun(round);
  applyAction(runA, place(3, 0, 3, 2));
  applyAction(runA, { type: 'lift', id: 3 });
  sol.placements.forEach((pl, id) =>
    applyAction(runA, place(id, pl.rot, pl.x, pl.y)));
  check('one wasted pair rank A', runA.status === 'won' && runA.rank === 'A',
    `${runA.status} ${runA.moves} ${runA.rank}`);
}

// binding delivery order (VII): burying denials named + free
{
  const run = newRun(ROUNDS[6]);
  // parcel 2 = stop 1 ell3; parcel 4 = stop 5 ell3
  let r = applyAction(run, place(2, 0, 0, 1));
  check('VII early stop packs', r.ok, r.denial);
  r = applyAction(run, place(4, 2, 0, 0)); // stop 5 over stop 1 cells?
  check('VII burying denial named and free',
    !r.ok && /buries|rides on top/.test(r.denial) && run.moves === 1, r.denial);
  const run2 = newRun(ROUNDS[6]);
  applyAction(run2, place(4, 0, 3, 0)); // stop 5 high
  const r2 = applyAction(run2, place(2, 0, 3, 2)); // stop 1 below it
  check('VII buried-by denial named and free',
    !r2.ok && /buried/.test(r2.denial) && run2.moves === 1, r2.denial);
  check('VII certified pack buries no stop',
    buriedStop(Object.assign(newRun(ROUNDS[6]),
      { placed: solve(ROUNDS[6]).placements })) === -1);
}

// binding rain (VIII): unwedged rim slips, wedged rim stays
{
  const run = newRun(ROUNDS[7]);
  // parcel 9 = letter; unwedged at x=2 on the rim slips to x=3
  const r = applyAction(run, place(9, 0, 2, 0));
  check('VIII rain slip event named in result',
    r.ok && r.events.some((e) => e.kind === 'rain' && e.moved && e.id === 9),
    JSON.stringify(r.events));
  check('VIII slipped toward the centre', run.placed[9].x === 3,
    JSON.stringify(run.placed[9]));
  const run2 = newRun(ROUNDS[7]);
  applyAction(run2, place(9, 0, 0, 0)); // against the wall: wedged
  check('VIII wedged rim parcel stays', run2.placed[9].x === 0);
  const run3 = newRun(ROUNDS[7]);
  applyAction(run3, place(6, 0, 6, 0)); // heavy domino wedged at the wall
  const r3 = applyAction(run3, place(9, 0, 5, 0)); // neighbour-wedged
  check('VIII neighbour-wedged rim parcel stays',
    run3.placed[9] && run3.placed[9].x === 5 && !r3.events.some((e) => e.moved),
    JSON.stringify(run3.placed[9]));
}

// binding dog (IX): fourth move, lightest, sandwiched stays
{
  const run = newRun(ROUNDS[8]);
  // three sturdy parcels, then the light ribbon square in the open
  applyAction(run, place(5, 0, 0, 2)); // horseshoes w3
  applyAction(run, place(6, 0, 3, 3)); // barley sack w3
  applyAction(run, place(7, 0, 6, 1)); // sole leather w3
  const r = applyAction(run, place(9, 0, 3, 0)); // ribbon square w1, move 4
  const dog = r.events.find((e) => e.kind === 'dog');
  check('IX dog acts on the fourth move', !!dog, JSON.stringify(r.events));
  check('IX dog noses the lightest parcel',
    dog && dog.id === 9 && dog.moved, JSON.stringify(dog));
  check('IX nudged toward the nearer wall', run.placed[9].x !== 3,
    JSON.stringify(run.placed[9]));
  // sandwiched lightest stays put, still named
  const run2 = newRun(ROUNDS[8]);
  applyAction(run2, place(5, 0, 0, 0)); // w3 at left wall
  applyAction(run2, place(9, 0, 2, 0)); // ribbon square w1 (move 2)
  applyAction(run2, place(7, 0, 4, 0)); // w3 right of the ribbon
  const r2 = applyAction(run2, place(6, 0, 0, 3)); // move 4: dog sniffs
  const dog2 = r2.events.find((e) => e.kind === 'dog');
  check('IX sandwiched lightest stays, dog named',
    dog2 && dog2.id === 9 && !dog2.moved && run2.placed[9].x === 2,
    JSON.stringify(dog2));
}

// ablation: each system is load-bearing (rule off changes play)
{
  // delivery: the rules-off solver pack buries a stop on VII/X/XII
  for (const n of [7, 10, 12]) {
    const round = ROUNDS[n - 1];
    const solOff = solve(round, Infinity, OFF);
    const runOff = newRun(round);
    solOff.placements.forEach((pl, id) => { runOff.placed[id] = { ...pl }; });
    check(`ablation round ${n}: delivery off buries a stop`,
      buriedStop(runOff) !== -1, buriedStop(runOff));
    const solOn = solve(round);
    const runOn = newRun(round);
    solOn.placements.forEach((pl, id) => { runOn.placed[id] = { ...pl }; });
    check(`ablation round ${n}: delivery on buries none`,
      buriedStop(runOn) === -1, buriedStop(runOn));
  }
  // rain/dog: random placement orders of the certified pack win
  // far less often under binding rules than with rules off (100%).
  function rng(seed) {
    let s2 = seed >>> 0;
    return () => { s2 = (s2 * 1664525 + 1013904223) >>> 0; return s2 / 4294967296; };
  }
  for (const n of [8, 9, 10, 11, 12]) {
    const round = ROUNDS[n - 1];
    const sol = solve(round);
    let wins = 0, displacedRuns = 0;
    const T = 300;
    for (let t = 0; t < T; t++) {
      const rand = rng(5000 + t * 13 + n);
      const order = round.parcels.map((p) => p.id);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const run = newRun(round);
      let moved = false;
      for (const id of order) {
        const pl = sol.placements[id];
        const r = applyAction(run, place(id, pl.rot, pl.x, pl.y));
        if ((r.events || []).some((e) => e.moved)) moved = true;
      }
      if (run.status === 'won') wins++;
      if (moved) displacedRuns++;
    }
    console.log(`  ablation round ${n}: random-order wins ${wins}/${T}, ` +
      `slip/nudge in ${displacedRuns}/${T} runs (rules off: ${T}/${T})`);
    check(`ablation round ${n}: binding rules bite random orders`,
      wins < T * 0.85 && displacedRuns > T * 0.1,
      `wins ${wins} displaced ${displacedRuns}`);
  }
}

// seeded helpers still read true under binding rules
{
  const run = newRun(ROUNDS[1]);
  applyAction(run, place(6, 0, 0, 1));
  applyAction(run, place(4, 0, 0, 0));
  check('buriedStop spots earlier stop under later', buriedStop(run) === 6,
    buriedStop(run));
  const run2 = newRun(ROUNDS[7]);
  applyAction(run2, place(3, 0, 2, 2)); // below the rim
  check('no rain candidates below the rim',
    rainSlipCandidates(run2).length === 0, rainSlipCandidates(run2));
}

console.log(`\nsmoke: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;
