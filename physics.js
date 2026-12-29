// The Postman's Satchel v0.4.1 — pure packing sim + solver.
// No DOM, no randomness: the satchel, balance, crush rule and
// ranks are deterministic; rounds are solver-certified. M4
// unseals the depth systems: delivery order (VII), rain on the
// rim (VIII), the village dog (IX), combined X-XII.

export const VERSION = '0.4.1';

export const SHAPES = {
  letter: [[0, 0]],
  domino: [[0, 0], [1, 0]],
  straight3: [[0, 0], [1, 0], [2, 0]],
  ell3: [[0, 0], [0, 1], [1, 1]],
  square: [[0, 0], [1, 0], [0, 1], [1, 1]],
};

// Rotate a shape 90 degrees clockwise, normalised to origin.
export function rotateCells(cells) {
  const rot = cells.map(([x, y]) => [-y, x]);
  const minX = Math.min(...rot.map((c) => c[0]));
  const minY = Math.min(...rot.map((c) => c[1]));
  return rot.map(([x, y]) => [x - minX, y - minY])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

// All distinct rotations of a shape, rotation 0 = as authored.
export function rotations(shape) {
  const out = [];
  let cells = SHAPES[shape].map((c) => [...c]);
  for (let i = 0; i < 4; i++) {
    const key = cells.map((c) => c.join(',')).join(';');
    if (!out.some((r) => r.key === key)) out.push({ rot: i, cells, key });
    cells = rotateCells(cells);
  }
  return out.map(({ rot, cells: c }) => ({ rot, cells: c }));
}

export function cellsAt(parcel, rot, x, y) {
  const r = rotations(parcel.shape).find((q) => q.rot === rot)
    || rotations(parcel.shape)[0];
  return r.cells.map(([cx, cy]) => [x + cx, y + cy]);
}

const P = (name, shape, weight, stop, fragile = false) =>
  ({ name, shape, weight, stop, fragile });

// Depth systems: seeded + sealed at M1, unsealed at M4 — taught
// one at a time (VII delivery, VIII rain, IX dog), combined
// X (delivery+rain), XI (rain+dog), XII (all three).
// Exact binding rules (see GOAL.md):
//  delivery — an earlier-stop parcel with a later-stop parcel
//    directly above any of its cells is buried: placement that
//    buries, or is buried by, a stop-order violation is denied
//    by name, free. The first stop rides on top.
//  rain — after each placement, a parcel touching the wet rim
//    (top row) that is not wedged (no wall or parcel directly
//    beside any of its cells) slips one cell toward the satchel
//    centre if that destination is free, crush-safe and (where
//    delivery also binds) stop-safe. The slip is named.
//  dog — every 4th move, the village dog nudges the lightest
//    placed parcel (ties: most recently placed) one cell toward
//    the nearer side wall if free and crush/stop-safe; wedged or
//    blocked parcels stay put, and the dog is named either way.
export const SYSTEMS = [
  { key: 'delivery', label: 'Delivery order', glyph: 'stop' },
  { key: 'rain', label: 'Rain on the rim', glyph: 'rain' },
  { key: 'dog', label: 'The village dog', glyph: 'dog' },
];

const SEALED = { delivery: false, rain: false, dog: false };
const RULES = (delivery, rain, dog) => ({ delivery, rain, dog });

export const ROUNDS = [
  {
    n: 1, name: 'First Light Lane', cols: 4, rows: 3,
    allowance: 3, moveLimit: 10, rules: { ...SEALED },
    hint: 'Click a parcel, then a satchel pocket. Mind the beam: ' +
      'the two halves must near enough balance.',
    parcels: [
      P('Mrs Hart — seed catalogue', 'domino', 2, 1),
      P('The miller — flour order', 'domino', 2, 2),
      P('Miss Wren — jam jars', 'letter', 1, 3, true),
      P('Old Tomas — twine', 'letter', 1, 1),
    ],
  },
  {
    n: 2, name: 'Chapel Steps', cols: 6, rows: 4,
    allowance: 1, moveLimit: 11, rules: { ...SEALED },
    hint: 'r turns a parcel in hand. A heavy parcel (three pips) ' +
      'must never sit on a fragile one — look for the glass mark.',
    parcels: [
      P('The verger — hymn books', 'ell3', 3, 2),
      P('Dr Ash — tonic bottles', 'ell3', 1, 1, true),
      P('Bakery — yeast sacks', 'straight3', 2, 3),
      P('Schoolhouse — slates', 'straight3', 3, 4),
      P('Mrs Hart — ribbon', 'domino', 1, 2),
      P('The smith — horseshoes', 'domino', 3, 3),
      P('Miss Wren — a postcard', 'letter', 1, 1, true),
      P('Choir — sheet music', 'ell3', 2, 4),
    ],
  },
  {
    n: 3, name: 'Millpond Row', cols: 6, rows: 4,
    allowance: 1, moveLimit: 13, rules: { ...SEALED },
    hint: 'Heavy low, fragile high, and the beam near level: ' +
      'choose what rides where before the pockets fill.',
    parcels: [
      P('The miller — grindstone', 'ell3', 3, 3),
      P('Dr Ash — phials', 'ell3', 1, 2, true),
      P('Bakery — currant loaves', 'straight3', 2, 1),
      P('The smith — gate hinges', 'straight3', 3, 4),
      P('Schoolhouse — atlases', 'domino', 2, 2),
      P('Mrs Hart — preserves', 'domino', 1, 1, true),
      P('The verger — candle ends', 'domino', 2, 3),
      P('Old Tomas — a letter', 'letter', 1, 4),
      P('Bakery — barm cakes', 'domino', 2, 4),
      P('The smith — a key blank', 'letter', 2, 1),
    ],
  },
  {
    n: 4, name: 'Goose Green', cols: 6, rows: 4,
    allowance: 1, moveLimit: 12, rules: { ...SEALED },
    hint: 'A square tea chest joins the post, and it will not turn ' +
      'smaller. Stop stamps run to five now — read them as you pack.',
    parcels: [
      P('Widow Pell — a tea chest', 'square', 3, 2),
      P('The farrier — nails', 'ell3', 3, 4),
      P('Bakery — flour', 'straight3', 2, 3),
      P('Miss Wren — eggs', 'ell3', 1, 1, true),
      P('Old Tomas — lamp oil', 'domino', 2, 5),
      P('Mrs Hart — preserves', 'domino', 1, 3, true),
      P('The verger — psalters', 'domino', 2, 2),
      P('Schoolhouse — ink', 'letter', 2, 1),
    ],
  },
  {
    n: 5, name: 'Tannery Yard', cols: 6, rows: 4,
    allowance: 1, moveLimit: 13, rules: { ...SEALED },
    hint: 'Every pocket will be wanted today. Mind the wet sheen ' +
      'on the rim — rain is coming to the lane, though not yet.',
    parcels: [
      P('The tanner — hide rolls', 'square', 3, 5),
      P('Dr Ash — glass vials', 'ell3', 1, 2, true),
      P('The smith — chain links', 'straight3', 3, 6),
      P('Bakery — sugar sacks', 'straight3', 2, 3),
      P('Widow Pell — preserves', 'domino', 1, 1, true),
      P('The miller — axle grease', 'domino', 3, 4),
      P('Choir — handbells', 'ell3', 2, 3),
      P('Miss Wren — ribbon', 'letter', 1, 2),
      P('Old Tomas — a key', 'letter', 2, 6),
      P('The farrier — rasps', 'domino', 2, 5),
    ],
  },
  {
    n: 6, name: 'The Long Round', cols: 8, rows: 4,
    allowance: 1, moveLimit: 14, rules: { ...SEALED },
    hint: 'The long round: a wider satchel, stops to six, and the ' +
      'village dog asleep by the postbox. Pack as if he might wake.',
    parcels: [
      P('The miller — millstone dressings', 'square', 3, 6),
      P('Dr Ash — lamp glasses', 'square', 1, 2, true),
      P('Bakery — wedding cake', 'ell3', 1, 1, true),
      P('The smith — ploughshares', 'straight3', 3, 5),
      P('Schoolhouse — wall maps', 'straight3', 2, 4),
      P('Widow Pell — quilt batting', 'ell3', 2, 3),
      P('The farrier — shoeing box', 'domino', 3, 6),
      P('Mrs Hart — seed packets', 'domino', 1, 2),
      P('Choir — organ stops', 'domino', 2, 4),
      P('Old Tomas — twine ball', 'letter', 1, 3),
    ],
  },
  {
    n: 7, name: 'Post Office Row', cols: 6, rows: 4,
    allowance: 1, moveLimit: 13, rules: RULES(true, false, false),
    hint: 'Delivery order binds now: the first stop rides on top. ' +
      'Never pack a later stop directly over an earlier one.',
    parcels: [
      P('Miss Wren — glass beads', 'domino', 1, 2, true),
      P('Bakery — bun tins', 'domino', 2, 3),
      P('The verger — a surplice', 'ell3', 2, 1),
      P('The smith — iron wedges', 'domino', 3, 2),
      P('Mrs Hart — curtain cloth', 'ell3', 2, 5),
      P('Dr Ash — a phial', 'letter', 1, 4, true),
      P('The miller — a barley sack', 'straight3', 3, 2),
      P('The farrier — shoeing irons', 'ell3', 3, 4),
      P('Old Tomas — a seed tin', 'letter', 2, 3),
      P('Widow Pell — quilt pieces', 'ell3', 2, 6),
    ],
  },
  {
    n: 8, name: 'Rain Over the Green', cols: 8, rows: 4,
    allowance: 1, moveLimit: 14, rules: RULES(false, true, false),
    hint: 'Rain on the rim: an unwedged parcel on the top row slips ' +
      'toward the centre. Wedge rim parcels against wall or neighbour.',
    parcels: [
      P('Dr Ash — lamp chimneys', 'straight3', 1, 3, true),
      P('Miss Wren — lace collars', 'ell3', 1, 4),
      P('The tanner — lead weights', 'ell3', 3, 3),
      P('Widow Pell — jam jars', 'domino', 1, 2, true),
      P('Bakery — proving cloths', 'ell3', 2, 3),
      P('Schoolhouse — wall charts', 'straight3', 2, 1),
      P('The smith — a length of chain', 'domino', 3, 3),
      P('Mrs Hart — eggs in straw', 'ell3', 1, 5, true),
      P('The miller — mill picks', 'ell3', 3, 3),
      P('Choir — sheet music', 'letter', 1, 3),
    ],
  },
  {
    n: 9, name: 'The Dog at the Gate', cols: 8, rows: 4,
    allowance: 1, moveLimit: 14, rules: RULES(false, false, true),
    hint: 'The dog is awake: every fourth move he noses the lightest ' +
      'packed parcel toward the wall — unless it is wedged fast.',
    parcels: [
      P('Old Tomas — lamp oil', 'domino', 2, 3),
      P('Dr Ash — a phial rack', 'straight3', 1, 1, true),
      P('Miss Wren — meringues', 'ell3', 1, 4, true),
      P('The farrier — a rasp', 'letter', 2, 3),
      P('Bakery — icing flowers', 'straight3', 1, 1, true),
      P('The smith — horseshoes', 'ell3', 3, 2),
      P('The miller — a barley sack', 'straight3', 3, 4),
      P('The tanner — sole leather', 'ell3', 3, 5),
      P('Choir — a handbell case', 'domino', 2, 4),
      P('Mrs Hart — ribbon lengths', 'square', 1, 6),
    ],
  },
  {
    n: 10, name: 'Market Cross', cols: 8, rows: 4,
    allowance: 1, moveLimit: 16, rules: RULES(true, true, false),
    hint: 'Market day: first stop on top, and rain on the rim. ' +
      'Early stops want the top row — wedge them there.',
    parcels: [
      P('The smith — gate ironwork', 'ell3', 3, 2),
      P('Miss Wren — gloves', 'ell3', 1, 1),
      P('The miller — a sack of meal', 'ell3', 3, 2),
      P('Dr Ash — glass droppers', 'ell3', 1, 4, true),
      P('Old Tomas — a brass padlock', 'letter', 2, 3),
      P('The farrier — iron bars', 'straight3', 3, 3),
      P('Bakery — cream horns', 'ell3', 1, 2, true),
      P('Schoolhouse — copybooks', 'ell3', 2, 3),
      P('Choir — surplices', 'ell3', 1, 2),
      P('Widow Pell — a patchwork quilt', 'square', 2, 5),
    ],
  },
  {
    n: 11, name: 'Wet Paws', cols: 6, rows: 5,
    allowance: 1, moveLimit: 17, rules: RULES(false, true, true),
    hint: 'Rain slips the rim toward the centre; the dog noses the ' +
      'lightest toward the wall. Wedge the light things fast.',
    parcels: [
      P('Mrs Hart — seed trays', 'ell3', 2, 1),
      P('Dr Ash — vaccine vials', 'ell3', 1, 1, true),
      P('Bakery — flour sacks', 'ell3', 2, 4),
      P('The smith — iron staples', 'domino', 3, 3),
      P('The miller — a drive chain', 'straight3', 3, 4),
      P('Schoolhouse — map rolls', 'straight3', 2, 2),
      P('Miss Wren — china cups', 'ell3', 1, 6, true),
      P('Choir — a postcard', 'letter', 1, 5),
      P('The tanner — leather offcuts', 'ell3', 3, 2),
      P('Widow Pell — lace', 'ell3', 1, 7),
    ],
  },
  {
    n: 12, name: 'The Whole Village', cols: 8, rows: 5,
    allowance: 1, moveLimit: 17, rules: RULES(true, true, true),
    hint: 'The whole village in one satchel: first stop on top, rain ' +
      'on the rim, the dog at the gate. Pack it level, postman.',
    parcels: [
      P('The verger — candle boxes', 'ell3', 2, 2),
      P('Dr Ash — glass tubing', 'straight3', 1, 2, true),
      P('The smith — forge coal', 'ell3', 3, 1),
      P('The miller — millstone grit', 'ell3', 3, 4),
      P('Miss Wren — a glass ornament', 'letter', 1, 3, true),
      P('Bakery — a fruit cake', 'square', 2, 2),
      P('The farrier — iron shoes', 'ell3', 3, 1),
      P('Mrs Hart — preserving jars', 'square', 1, 2, true),
      P('Choir — a robe box', 'square', 2, 5),
      P('Widow Pell — winter blankets', 'square', 3, 2),
    ],
  },
];

for (const r of ROUNDS) {
  r.parcels.forEach((p, i) => { p.id = i; });
  r.par = r.parcels.length; // a clean pack, no lifts
}

export function newRun(round) {
  return {
    round, moves: 0, status: 'packing', rank: null,
    placed: round.parcels.map(() => null), // {rot,x,y} | null
    placedOrder: [],
  };
}

export function occupancy(run, exceptId = -1) {
  const grid = new Map();
  run.placed.forEach((pl, id) => {
    if (!pl || id === exceptId) return;
    for (const [x, y] of cellsAt(run.round.parcels[id], pl.rot, pl.x, pl.y)) {
      grid.set(x + ',' + y, id);
    }
  });
  return grid;
}

// Would placing parcel id at rot/x/y crush, or be crushed?
// Heavy = weight 3; a heavy cell directly above a fragile cell.
export function crushConflict(run, id, rot, x, y) {
  const parcel = run.round.parcels[id];
  const grid = occupancy(run, id);
  for (const [cx, cy] of cellsAt(parcel, rot, x, y)) {
    if (parcel.weight >= 3) {
      const below = grid.get(cx + ',' + (cy + 1));
      if (below !== undefined && run.round.parcels[below].fragile) {
        return { other: below, kind: 'crushes' };
      }
    }
    if (parcel.fragile) {
      const above = grid.get(cx + ',' + (cy - 1));
      if (above !== undefined && run.round.parcels[above].weight >= 3) {
        return { other: above, kind: 'crushed-by' };
      }
    }
  }
  return null;
}

// Earlier stop buried under a later stop. Returns the buried
// parcel id or -1. (Seeded at M1, binding from round VII.)
export function buriedStop(run) {
  const grid = occupancy(run);
  for (let id = 0; id < run.placed.length; id++) {
    if (!run.placed[id]) continue;
    const p = run.round.parcels[id];
    const pl = run.placed[id];
    for (const [cx, cy] of cellsAt(p, pl.rot, pl.x, pl.y)) {
      const above = grid.get(cx + ',' + (cy - 1));
      if (above !== undefined && above !== id
        && run.round.parcels[above].stop > p.stop) return id;
    }
  }
  return -1;
}

// Would placing parcel id at rot/x/y bury an earlier stop, or be
// buried by a later one? Returns {other, kind} or null.
export function deliveryConflict(run, id, rot, x, y) {
  const parcel = run.round.parcels[id];
  const grid = occupancy(run, id);
  for (const [cx, cy] of cellsAt(parcel, rot, x, y)) {
    const below = grid.get(cx + ',' + (cy + 1));
    if (below !== undefined && run.round.parcels[below].stop < parcel.stop) {
      return { other: below, kind: 'buries' };
    }
    const above = grid.get(cx + ',' + (cy - 1));
    if (above !== undefined && run.round.parcels[above].stop > parcel.stop) {
      return { other: above, kind: 'buried-by' };
    }
  }
  return null;
}

// Wedged sideways: a wall or another parcel directly beside any
// of the parcel's cells. Wedged parcels neither slip in the rain
// nor shift for the dog.
export function isWedged(run, id) {
  const pl = run.placed[id];
  if (!pl) return false;
  const grid = occupancy(run);
  const cells = cellsAt(run.round.parcels[id], pl.rot, pl.x, pl.y);
  return cells.some(([x, y]) =>
    x === 0 || x === run.round.cols - 1
    || (grid.has((x - 1) + ',' + y) && grid.get((x - 1) + ',' + y) !== id)
    || (grid.has((x + 1) + ',' + y) && grid.get((x + 1) + ',' + y) !== id));
}

// Sandwiched: wall or neighbour on BOTH sides (some cell each).
// The dog only respects a parcel packed in on both flanks; a
// single neighbour is something to nose it away from. (Rain
// wedging is the looser any-side rule above.)
export function isSandwiched(run, id) {
  const pl = run.placed[id];
  if (!pl) return false;
  const grid = occupancy(run);
  const cells = cellsAt(run.round.parcels[id], pl.rot, pl.x, pl.y);
  const left = cells.some(([x, y]) => x === 0
    || (grid.has((x - 1) + ',' + y) && grid.get((x - 1) + ',' + y) !== id));
  const right = cells.some(([x, y]) => x === run.round.cols - 1
    || (grid.has((x + 1) + ',' + y) && grid.get((x + 1) + ',' + y) !== id));
  return left && right;
}

// Parcels on the wet rim that are not wedged sideways.
export function rainSlipCandidates(run) {
  const out = [];
  run.placed.forEach((pl, id) => {
    if (!pl) return;
    const cells = cellsAt(run.round.parcels[id], pl.rot, pl.x, pl.y);
    if (!cells.some(([, y]) => y === 0)) return;
    if (!isWedged(run, id)) out.push(id);
  });
  return out;
}

// Can a packed parcel shift one cell sideways (dx = -1 | 1)?
// Destination must be in bounds, free, crush-safe and — where
// delivery binds — stop-safe, so a slip/nudge can never create
// a buried stop the player was forbidden to pack.
function canShift(run, id, dx) {
  const pl = run.placed[id];
  const nx = pl.x + dx;
  const cells = cellsAt(run.round.parcels[id], pl.rot, nx, pl.y);
  if (cells.some(([x, y]) => x < 0 || y < 0
    || x >= run.round.cols || y >= run.round.rows)) return false;
  const grid = occupancy(run, id);
  if (cells.some(([x, y]) => grid.has(x + ',' + y))) return false;
  if (crushConflict(run, id, pl.rot, nx, pl.y)) return false;
  if (run.round.rules.delivery
    && deliveryConflict(run, id, pl.rot, nx, pl.y)) return false;
  return true;
}

// Rain on the rim: after a placement, every unwedged parcel
// touching the top row slips one cell toward the centre (a
// parcel already centred straddles the divider and stays).
// Returns the slip events, in the order they happened.
function rainSlips(run) {
  const events = [];
  for (const id of rainSlipCandidates(run)) {
    if (!run.placed[id] || isWedged(run, id)) continue;
    const pl = run.placed[id];
    const cells = cellsAt(run.round.parcels[id], pl.rot, pl.x, pl.y);
    const avgX = cells.reduce((s, [x]) => s + x, 0) / cells.length;
    const centre = (run.round.cols - 1) / 2;
    if (avgX === centre) continue;
    const dx = avgX < centre ? 1 : -1;
    if (!canShift(run, id, dx)) continue;
    const from = { x: pl.x, y: pl.y };
    run.placed[id] = { rot: pl.rot, x: pl.x + dx, y: pl.y };
    events.push({ kind: 'rain', id, moved: true, dx, from, to: { ...run.placed[id] } });
  }
  return events;
}

// The village dog: every 4th move he noses the lightest packed
// parcel (ties: most recently packed) one cell toward the nearer
// side wall. Wedged or blocked parcels stay put. Returns the
// event, or null when nothing is packed for him to nose.
function dogNudge(run) {
  const packed = run.placedOrder.filter((id) => run.placed[id]);
  if (!packed.length) return null;
  let target = packed[0];
  for (const id of packed) {
    // <= so ties go to the most recently packed
    if (run.round.parcels[id].weight <= run.round.parcels[target].weight) {
      target = id;
    }
  }
  const pl = run.placed[target];
  const from = { x: pl.x, y: pl.y };
  if (isSandwiched(run, target)) {
    return { kind: 'dog', id: target, moved: false, reason: 'wedged', from };
  }
  const cells = cellsAt(run.round.parcels[target], pl.rot, pl.x, pl.y);
  const distLeft = Math.min(...cells.map(([x]) => x));
  const distRight = run.round.cols - 1 - Math.max(...cells.map(([x]) => x));
  const dx = distLeft <= distRight ? -1 : 1;
  if (!canShift(run, target, dx)) {
    return { kind: 'dog', id: target, moved: false, reason: 'blocked', from };
  }
  run.placed[target] = { rot: pl.rot, x: pl.x + dx, y: pl.y };
  return {
    kind: 'dog', id: target, moved: true, dx, from,
    to: { ...run.placed[target] },
  };
}

// Per-cell weight: each pocket a parcel fills carries its weight
// to that half of the satchel.
export function balance(run) {
  const { cols } = run.round;
  let left = 0, right = 0;
  run.placed.forEach((pl, id) => {
    if (!pl) return;
    const p = run.round.parcels[id];
    for (const [x] of cellsAt(p, pl.rot, pl.x, pl.y)) {
      if (x < cols / 2) left += p.weight; else right += p.weight;
    }
  });
  return { left, right, diff: Math.abs(left - right) };
}

export function packedCount(run) {
  return run.placed.filter(Boolean).length;
}

export function isBalanced(run) {
  return balance(run).diff <= run.round.allowance;
}

function settle(run) {
  if (packedCount(run) === run.round.parcels.length && isBalanced(run)) {
    run.status = 'won';
    run.rank = run.moves <= run.round.par ? 'S'
      : run.moves <= run.round.par + 2 ? 'A' : 'B';
  } else if (run.moves >= run.round.moveLimit) {
    run.status = 'lost';
  }
}

// Actions: {type:'place', id, rot, x, y} | {type:'lift', id}.
// Denials are named and free (no move spent). A successful move
// may carry depth-system events (rain slips after a placement,
// the dog's nudge every 4th move); they resolve before the
// round settles, so a slip can break — or make — the beam.
export function applyAction(run, action) {
  if (run.status !== 'packing') {
    return { ok: false, denial: 'The round is settled — walk it anew.' };
  }
  const { round } = run;
  if (action.type === 'lift') {
    const p = round.parcels[action.id];
    if (!p) return { ok: false, denial: 'No such parcel on the table.' };
    if (!run.placed[action.id]) {
      return { ok: false, denial: `${p.name} is still on the table.` };
    }
    run.placed[action.id] = null;
    run.placedOrder = run.placedOrder.filter((i) => i !== action.id);
    run.moves++;
    const events = [];
    if (round.rules.dog && run.moves % 4 === 0) {
      const ev = dogNudge(run);
      if (ev) events.push(ev);
    }
    settle(run);
    return { ok: true, event: 'lift', id: action.id, events };
  }
  if (action.type === 'place') {
    const p = round.parcels[action.id];
    if (!p) return { ok: false, denial: 'No such parcel on the table.' };
    if (run.placed[action.id]) {
      return { ok: false, denial: `${p.name} is already packed — lift it first.` };
    }
    const cells = cellsAt(p, action.rot, action.x, action.y);
    if (cells.some(([x, y]) => x < 0 || y < 0
      || x >= round.cols || y >= round.rows)) {
      return { ok: false, denial: 'That hangs over the satchel edge.' };
    }
    const grid = occupancy(run, action.id);
    const hit = cells.map(([x, y]) => grid.get(x + ',' + y))
      .find((v) => v !== undefined);
    if (hit !== undefined) {
      return {
        ok: false,
        denial: `That pocket is taken by ${round.parcels[hit].name}.`,
      };
    }
    const crush = crushConflict(run, action.id, action.rot, action.x, action.y);
    if (crush) {
      const other = round.parcels[crush.other].name;
      return {
        ok: false,
        denial: crush.kind === 'crushes'
          ? `Too heavy: that would crush ${other} beneath it.`
          : `Not under that weight — ${other} would crush it.`,
      };
    }
    if (round.rules.delivery) {
      const buried = deliveryConflict(run, action.id, action.rot, action.x, action.y);
      if (buried) {
        const other = round.parcels[buried.other];
        return {
          ok: false,
          denial: buried.kind === 'buries'
            ? `Stop ${p.stop} over stop ${other.stop}? That buries ` +
              `${other.name} — the first stop rides on top.`
            : `${other.name} (stop ${other.stop}) rides over that pocket — ` +
              `stop ${p.stop} must not be buried beneath it.`,
        };
      }
    }
    run.placed[action.id] = { rot: action.rot, x: action.x, y: action.y };
    run.placedOrder.push(action.id);
    run.moves++;
    const events = [];
    if (round.rules.rain) events.push(...rainSlips(run));
    if (round.rules.dog && run.moves % 4 === 0) {
      const ev = dogNudge(run);
      if (ev) events.push(ev);
    }
    settle(run);
    return { ok: true, event: 'place', id: action.id, events };
  }
  return { ok: false, denial: 'The postman does not know that move.' };
}

// Backtracking solver: proves a round solvable with balance,
// crush and (where it binds) delivery order satisfied — and,
// where rain/the dog bind, that a placement ORDER exists which
// packs it at par without a slip or nudge displacing anything
// (wedge the rim, mind the fourth move). Returns
// {placements, order, balance} or null. Largest parcels first;
// the beam is pruned by bounds (each unplaced parcel's possible
// left-minus-right contribution is precomputed, so a branch dies
// as soon as no completion can land inside the allowance).
// `rules` overrides the round's own rules (ablation evidence).
function enumeratePackings(round, delivery, cap, nodeLimit = Infinity) {
  const order = round.parcels.map((p) => p.id).sort((a, b) =>
    SHAPES[round.parcels[b].shape].length
    - SHAPES[round.parcels[a].shape].length
    || round.parcels[b].weight - round.parcels[a].weight);
  // Every legal pocket for each parcel, with its beam contribution.
  const options = round.parcels.map((p) => {
    const out = [];
    for (const { rot, cells } of rotations(p.shape)) {
      const w = Math.max(...cells.map((c) => c[0])) + 1;
      const h = Math.max(...cells.map((c) => c[1])) + 1;
      for (let y = 0; y + h <= round.rows; y++) {
        for (let x = 0; x + w <= round.cols; x++) {
          const placed = cells.map(([cx, cy]) => [x + cx, y + cy]);
          let delta = 0;
          for (const [cx] of placed) {
            delta += cx < round.cols / 2 ? p.weight : -p.weight;
          }
          out.push({ rot, x, y, cells: placed, delta });
        }
      }
    }
    return out;
  });
  // Suffix bounds on the beam contribution of parcels order[k..].
  const sufMin = new Array(order.length + 1).fill(0);
  const sufMax = new Array(order.length + 1).fill(0);
  for (let k = order.length - 1; k >= 0; k--) {
    const deltas = options[order[k]].map((o) => o.delta);
    sufMin[k] = sufMin[k + 1] + Math.min(...deltas);
    sufMax[k] = sufMax[k + 1] + Math.max(...deltas);
  }
  const owner = new Array(round.cols * round.rows).fill(-1);
  const chosen = round.parcels.map(() => null);
  const sols = [];
  function legal(id, opt) {
    const p = round.parcels[id];
    for (const [cx, cy] of opt.cells) {
      if (cy + 1 < round.rows) {
        const below = owner[(cy + 1) * round.cols + cx];
        if (below >= 0) {
          if (p.weight >= 3 && round.parcels[below].fragile) return false;
          if (delivery && round.parcels[below].stop < p.stop) return false;
        }
      }
      if (cy > 0) {
        const above = owner[(cy - 1) * round.cols + cx];
        if (above >= 0) {
          if (p.fragile && round.parcels[above].weight >= 3) return false;
          if (delivery && round.parcels[above].stop > p.stop) return false;
        }
      }
    }
    return true;
  }
  let nodes = 0;
  function rec(k, diff) {
    if (sols.length >= cap || ++nodes > nodeLimit) return;
    if (diff + sufMax[k] < -round.allowance
      || diff + sufMin[k] > round.allowance) return;
    if (k === order.length) {
      if (Math.abs(diff) <= round.allowance) {
        sols.push(chosen.map((o) => ({ rot: o.rot, x: o.x, y: o.y })));
      }
      return;
    }
    const id = order[k];
    // Try pockets that keep the beam nearest level first.
    const opts = [...options[id]]
      .sort((a, b) => Math.abs(diff + a.delta) - Math.abs(diff + b.delta));
    for (const opt of opts) {
      if (opt.cells.some(([cx, cy]) => owner[cy * round.cols + cx] >= 0)) continue;
      if (!legal(id, opt)) continue;
      opt.cells.forEach(([cx, cy]) => { owner[cy * round.cols + cx] = id; });
      chosen[id] = opt;
      rec(k + 1, diff + opt.delta);
      chosen[id] = null;
      opt.cells.forEach(([cx, cy]) => { owner[cy * round.cols + cx] = -1; });
      if (sols.length >= cap) return;
    }
  }
  rec(0, 0);
  return sols;
}

// Count balanced, crush-safe packings (delivery per `rules`),
// stopping at `cap`. Ablation evidence: rule on vs rule off.
export function countSolutions(round, rules, cap = 2000) {
  return enumeratePackings(round, rules.delivery, cap).length;
}

// Find a placement order for a target packing that survives the
// binding rain/dog rules with nothing displaced. State is just
// the subset placed (all at their target pockets), so the search
// is over subsets, memoised on failure.
function findOrder(round, placements) {
  const n = round.parcels.length;
  const failed = new Set();
  const touchesRim = placements.map((pl, id) =>
    cellsAt(round.parcels[id], pl.rot, pl.x, pl.y).some(([, y]) => y === 0));
  function rec(mask, run) {
    if (mask === (1 << n) - 1) return [];
    if (failed.has(mask)) return null;
    // Non-rim and heavy parcels first: they wedge the rim and
    // keep the dog's lightest target sturdy.
    const candidates = round.parcels.map((p) => p.id)
      .filter((id) => !(mask & (1 << id)))
      .sort((a, b) => (touchesRim[a] - touchesRim[b])
        || round.parcels[b].weight - round.parcels[a].weight);
    for (const id of candidates) {
      const next = {
        round, moves: run.moves, status: 'packing', rank: null,
        placed: run.placed.map((pl) => (pl ? { ...pl } : null)),
        placedOrder: [...run.placedOrder],
      };
      const pl = placements[id];
      const r = applyAction(next, { type: 'place', id, rot: pl.rot, x: pl.x, y: pl.y });
      if (!r.ok) continue;
      if (r.events.some((e) => e.moved)) continue; // displaced: not this line
      const rest = rec(mask | (1 << id), next);
      if (rest) return [id, ...rest];
    }
    failed.add(mask);
    return null;
  }
  return rec(0, newRun(round));
}

export function solve(round, nodeLimit = Infinity, rules = null) {
  const eff = rules || round.rules;
  const effRound = eff === round.rules ? round : { ...round, rules: eff };
  const packings = enumeratePackings(effRound, eff.delivery, 160, nodeLimit);
  for (const placements of packings) {
    let order;
    if (eff.rain || eff.dog) {
      order = findOrder(effRound, placements);
      if (!order) continue;
    } else {
      order = round.parcels.map((p) => p.id);
    }
    const run = newRun(effRound);
    placements.forEach((pl, id) => { run.placed[id] = { ...pl }; });
    return { placements, order, balance: balance(run) };
  }
  return null;
}
