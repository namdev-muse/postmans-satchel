// The Postman's Satchel v1.0.0 — headless render check: waybill
// menu, round play, named denial, solver-line win via real clicks,
// pause, settings, deep links, unsealed systems (delivery chip,
// rain slip, dog countdown + nudge), size-sweep screenshots.
import { launchGame, makeChecker } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUNDS, solve, cellsAt, rotations } from '../physics.js';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1280, height: 720 });
const { page } = game;
const state = () => page.evaluate(() => window.__satchel.state());
async function shot(name) {
  const ok = await game.shot(path.join(SHOTS, name));
  check(`screenshot ${name} captured`, ok);
}

// Pack the first `count` parcels of a round's certified solver
// order with real card + pocket clicks (anchor = first cell).
async function packSolverOrder(roundIdx, count) {
  const round = ROUNDS[roundIdx];
  const sol = solve(round);
  const L = await page.evaluate(() => window.__satchel.layout());
  for (const id of sol.order.slice(0, count)) {
    const pl = sol.placements[id];
    await page.locator('#cards .waybill').nth(id).click();
    await page.waitForTimeout(110);
    const presses = rotations(round.parcels[id].shape)
      .findIndex((r) => r.rot === pl.rot);
    for (let i = 0; i < presses; i++) {
      await page.keyboard.press('r');
      await page.waitForTimeout(70);
    }
    const first = cellsAt(round.parcels[id], pl.rot, pl.x, pl.y)[0];
    await page.mouse.click(
      L.ox + (first[0] + 0.5) * L.cell, L.oy + (first[1] + 0.5) * L.cell);
    await page.waitForTimeout(200);
  }
}

try {
  await game.goto();
  let s = await state();
  check('hook reports version 1.0.0',
    await page.evaluate(() => window.__satchel.version) === '1.0.0');
  check('menu first', s.screen === 'menu', s.screen);
  check('menu title visible', await page.locator('#menu-board h1').isVisible());
  check('twelve waybill cards', await page.locator('#menu-cards .round-card').count() === 12);
  check('all twelve rounds open at M4',
    await page.locator('#menu-cards .round-card:disabled').count() === 0);
  check('three system chips on menu',
    await page.locator('#menu-chips .chip').count() === 3);
  check('menu chips name the unsealing rounds',
    /from round VII/.test(await page.locator('#menu-chips').textContent()) &&
    /from round IX/.test(await page.locator('#menu-chips').textContent()));
  check('settings toggles present',
    await page.locator('#set-shake').count() === 1 &&
    await page.locator('#set-flash').count() === 1 &&
    await page.locator('#set-volume').count() === 1);
  await shot('menu-1280x720.png');

  await page.click('#btn-start');
  await page.waitForTimeout(400);
  s = await state();
  check('round I starts in play', s.screen === 'play' && s.level === 1, JSON.stringify(s));
  check('four waybills on the table', await page.locator('#cards .waybill').count() === 4);
  check('sealed chips in HUD', await page.locator('#hud-chips .chip').count() === 3);
  check('hint teaches the round', await page.locator('#hint').isVisible());
  await shot('round1-1280x720.png');

  // named denial is free: click a pocket with nothing in hand
  const L = await page.evaluate(() => window.__satchel.layout());
  await page.mouse.click(L.ox + L.cell * 0.5, L.oy + L.cell * 0.5);
  await page.waitForTimeout(200);
  s = await state();
  check('empty-hands denial spends no move', s.moves === 0, s.moves);
  check('denial toast named',
    /Nothing in hand/.test(await page.locator('#toast').textContent()));

  // pack the solver line with real card clicks + pocket clicks.
  // Anchor = parcel's first cell, so click that cell; rotate with R.
  const { placements } = solve(ROUNDS[0]);
  for (let id = 0; id < placements.length; id++) {
    const pl = placements[id];
    await page.locator('#cards .waybill').nth(id).click();
    await page.waitForTimeout(120);
    // rotate until held rot matches: read via repeated R presses
    const rotsNeeded = pl.rot; // rot values here are 0/1 steps for these shapes
    for (let i = 0; i < rotsNeeded; i++) {
      await page.keyboard.press('r');
      await page.waitForTimeout(80);
    }
    const first = cellsAt(ROUNDS[0].parcels[id], pl.rot, pl.x, pl.y)[0];
    await page.mouse.click(
      L.ox + (first[0] + 0.5) * L.cell, L.oy + (first[1] + 0.5) * L.cell);
    await page.waitForTimeout(220);
    if (id === 1) await shot('round1-mid-1280x720.png');
  }
  await page.waitForTimeout(1100);
  s = await state();
  check('round I packed at par 4, rank S',
    s.status === 'won' && s.moves === 4 && s.rank === 'S', JSON.stringify(s));
  check('settled overlay visible', await page.locator('#settled').isVisible());
  await shot('win-1280x720.png');

  // next round, pause/resume, restart, menu
  await page.click('#btn-next');
  await page.waitForTimeout(400);
  s = await state();
  check('round II starts', s.screen === 'play' && s.level === 2 && s.total === 8,
    JSON.stringify(s));
  await shot('round2-1280x720.png');
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  check('pause overlay shows', await page.locator('#paused').isVisible());
  await page.click('#btn-resume');
  await page.waitForTimeout(200);
  check('resume hides pause', !(await page.locator('#paused').isVisible()));
  await page.keyboard.press('1');
  await page.waitForTimeout(150);
  s = await state();
  check('number key picks a parcel up', s.held === 0, JSON.stringify(s));
  await page.keyboard.press('R'); // Shift+R restart
  await page.waitForTimeout(200);
  s = await state();
  check('Shift+R sorts anew free', s.moves === 0 && s.level === 2 && s.held === null);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  s = await state();
  check('Escape returns to menu', s.screen === 'menu', s.screen);

  // deep link to round VI: wider satchel, wet rim, ten waybills
  await game.goto('?level=6&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('deep link round VI', s.screen === 'play' && s.level === 6 && s.total === 10,
    JSON.stringify(s));
  check('round VI hint names the dog',
    /dog/.test(await page.locator('#hint').textContent()));
  await shot('round6-1280x720.png');

  // deep link to round III
  await game.goto('?level=3&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('deep link round III', s.screen === 'play' && s.level === 3 && s.total === 10,
    JSON.stringify(s));
  await shot('round3-1280x720.png');

  // late game: round XII, pack half the solver line for the capture
  await game.goto('?level=12&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('deep link round XII', s.screen === 'play' && s.level === 12 && s.total === 10,
    JSON.stringify(s));
  check('round XII all three systems live',
    await page.locator('#hud-chips .chip.live').count() === 3);
  await packSolverOrder(11, 6);
  s = await state();
  check('round XII half packed by real clicks', s.packed === 6, JSON.stringify(s));
  await shot('round12-mid-1280x720.png');

  // M4: delivery binds on VII, rain slips on VIII, dog counts on IX
  await game.goto('?level=7&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('round VII delivery rule live',
    s.rules.delivery && !s.rules.rain && !s.rules.dog, JSON.stringify(s.rules));
  check('round VII one live chip',
    await page.locator('#hud-chips .chip.live').count() === 1);
  check('round VII hint teaches delivery order',
    /first stop rides on top/.test(await page.locator('#hint').textContent()));
  await shot('round7-1280x720.png');

  await game.goto('?level=8&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('round VIII rain rule live', s.rules.rain && !s.rules.dog,
    JSON.stringify(s.rules));
  // sheet music (letter, id 9) unwedged on the wet rim: rain slips it
  const L8 = await page.evaluate(() => window.__satchel.layout());
  await page.locator('#cards .waybill').nth(9).click();
  await page.waitForTimeout(120);
  await page.mouse.click(L8.ox + 2.5 * L8.cell, L8.oy + 0.5 * L8.cell);
  await page.waitForTimeout(300);
  s = await state();
  check('rain slip event fired', s.events.some((e) => e.kind === 'rain' && e.moved),
    JSON.stringify(s.events));
  check('rain slip named in toast',
    /rain takes it/.test(await page.locator('#toast').textContent()));
  await shot('round8-rain-1280x720.png');

  await game.goto('?level=9&unlock=1');
  await page.waitForTimeout(400);
  s = await state();
  check('round IX dog rule live', s.rules.dog && !s.rules.rain,
    JSON.stringify(s.rules));
  check('dog paw countdown chip shows four',
    /noses in 4/.test(await page.locator('#hud-chips').textContent()));
  await packSolverOrder(8, 4); // fourth move: the dog acts, named either way
  s = await state();
  check('dog event on the fourth move',
    s.moves === 4 && s.events.some((e) => e.kind === 'dog'),
    JSON.stringify(s));
  check('dog named in toast',
    /dog/.test(await page.locator('#toast').textContent()));
  await shot('round9-dog-1280x720.png');

  // fail state: pack and lift the same parcel until the bell rings
  await game.goto('?level=12&unlock=1');
  await page.waitForTimeout(400);
  for (let i = 0; i < 22; i++) {
    await page.keyboard.press('1');
    await page.waitForTimeout(90);
    s = await state();
    if (s.status !== 'packing') break;
    if (s.held !== null) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(90);
    }
  }
  await page.waitForTimeout(1000);
  s = await state();
  check('bell rings on wasted moves', s.status === 'lost', JSON.stringify(s));
  check('fail overlay names the bell',
    /sorting bell/.test(await page.locator('#settled-title').textContent()));
  await shot('fail-1280x720.png');

  // back to round III for the size sweep
  await game.goto('?level=3&unlock=1');
  await page.waitForTimeout(400);

  // size sweep: ultrawide + portrait must not clip the satchel
  await page.setViewportSize({ width: 2560, height: 1080 });
  await page.waitForTimeout(500);
  await shot('round3-2560x1080.png');
  await page.setViewportSize({ width: 1080, height: 2340 });
  await page.waitForTimeout(500);
  await shot('round3-1080x2340.png');
  const Lp = await page.evaluate(() => window.__satchel.layout());
  check('portrait satchel inside viewport',
    Lp.ox >= 0 && Lp.ox + Lp.gw <= 1080 && Lp.oy >= 0, JSON.stringify(Lp));

  check('no page errors', game.errors.length === 0, game.errors.join(' | '));
} finally {
  await game.close();
}
summary();
