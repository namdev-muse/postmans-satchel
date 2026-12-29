// The Postman's Satchel v0.2.0 — headless render check: waybill
// menu, round play, named denial, solver-line win via real clicks,
// pause, settings, deep links, size-sweep screenshots.
import { launchGame, makeChecker } from './browser-harness.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUNDS, solve, cellsAt } from '../physics.js';

const SHOTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');
const { check, summary } = makeChecker('render-check');
const game = await launchGame({ width: 1280, height: 720 });
const { page } = game;
const state = () => page.evaluate(() => window.__satchel.state());
async function shot(name) {
  const ok = await game.shot(path.join(SHOTS, name));
  check(`screenshot ${name} captured`, ok);
}

try {
  await game.goto();
  let s = await state();
  check('hook reports version 0.2.0',
    await page.evaluate(() => window.__satchel.version) === '0.2.0');
  check('menu first', s.screen === 'menu', s.screen);
  check('menu title visible', await page.locator('#menu-board h1').isVisible());
  check('twelve waybill cards', await page.locator('#menu-cards .round-card').count() === 12);
  check('rounds I-VI open, VII-XII sealed',
    await page.locator('#menu-cards .round-card:disabled').count() === 6);
  check('three sealed system chips on menu',
    await page.locator('#menu-chips .chip').count() === 3);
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
