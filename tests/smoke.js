// The Postman's Satchel v0.3.0 — sim smoke tests: packing,
// balance, crush, named free denials, ranks, sealed depth seeds.
import {
  VERSION, ROUNDS, SYSTEMS, newRun, applyAction, balance,
  packedCount, solve, buriedStop, rainSlipCandidates, rotations,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}
const place = (id, rot, x, y) => ({ type: 'place', id, rot, x, y });

check('version 0.3.0', VERSION === '0.3.0', VERSION);
check('twelve rounds shipped at M3', ROUNDS.length === 12);
check('three depth systems seeded', SYSTEMS.length === 3);
for (const round of ROUNDS) {
  check(`round ${round.n} systems sealed`,
    !round.rules.delivery && !round.rules.rain && !round.rules.dog);
  check(`round ${round.n} par is parcel count`,
    round.par === round.parcels.length);
  check(`round ${round.n} bell after par`, round.moveLimit > round.par + 2);
  check(`round ${round.n} stop stamps drawn`,
    round.parcels.every((p) => p.stop >= 1));
  const sol = solve(round);
  check(`round ${round.n} solver-certified`, !!sol);
  const run = newRun(round);
  let denied = null;
  sol.placements.forEach((pl, id) => {
    const r = applyAction(run, place(id, pl.rot, pl.x, pl.y));
    if (!r.ok) denied = r.denial;
  });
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
check('round IX deeper satchel', ROUNDS[8].rows === 5);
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

// seeded depth helpers (sealed rules, pure checks)
{
  const run = newRun(ROUNDS[1]);
  // parcel 6 stop1 fragile letter under parcel 4 stop2 domino
  applyAction(run, place(6, 0, 0, 1));
  applyAction(run, place(4, 0, 0, 0));
  check('buriedStop spots earlier stop under later', buriedStop(run) === 6,
    buriedStop(run));
  const run2 = newRun(ROUNDS[1]);
  applyAction(run2, place(4, 0, 2, 0)); // on the rim, unwedged
  check('rain candidate on unwedged rim',
    rainSlipCandidates(run2).includes(4), rainSlipCandidates(run2));
  applyAction(run2, place(6, 0, 1, 0)); // wedges it sideways
  check('wedged rim parcel is no rain candidate',
    !rainSlipCandidates(run2).includes(4), rainSlipCandidates(run2));
}

console.log(`\nsmoke: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;
