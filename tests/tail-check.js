// The Postman's Satchel v0.4.1 — tail check: shipped files,
// version strings, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md',
  'docs/DEVLOG.md', 'favicon.svg', 'LICENSE', 'package.json']) {
  check(`ships ${f}`, fs.existsSync(path.join(ROOT, f)));
}
const pkg = JSON.parse(read('package.json'));
check('package version 0.4.1', pkg.version === '0.4.1', pkg.version);
check('package name postmans-satchel', pkg.name === 'postmans-satchel');
const index = read('index.html');
check('style cache-bust 0.4.1', index.includes('style.css?v=0.4.1'));
check('game cache-bust 0.4.1', index.includes('game.js?v=0.4.1'));
check('title present', index.includes("The Postman's Satchel"));
check('settings wired in markup',
  index.includes('set-shake') && index.includes('set-flash') &&
  index.includes('set-volume'));
check('sorting table shipped', index.includes('id="table"') && index.includes('id="cards"'));
const game = read('game.js');
check('game.js header version 0.4.1', game.includes("Postman's Satchel v0.4.1"));
check('physics import cache-bust 0.4.1', game.includes('physics.js?v=0.4.1'));
check('test hook window.__satchel', game.includes('window.__satchel'));
check('DPR capped at 1.75', game.includes('Math.min(window.devicePixelRatio || 1, 1.75)'));
check('deep links supported', game.includes("params.get('level')") &&
  game.includes("params.get('unlock')"));
check('no neon identity', !/neon/i.test(game) && !/neon/i.test(index));
const physics = read('physics.js');
check('physics header version 0.4.1', physics.includes("Postman's Satchel v0.4.1"));
check('physics VERSION 0.4.1', physics.includes("VERSION = '0.4.1'"));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));
check('depth systems seeded in sim',
  physics.includes('buriedStop') && physics.includes('rainSlipCandidates') &&
  physics.includes('delivery') && physics.includes('rain') && physics.includes('dog'));
check('systems unsealed at M4',
  physics.includes('RULES(true, true, true)') &&
  physics.includes('deliveryConflict') && physics.includes('dogNudge'));
check('game announces system events',
  game.includes('announceEvents') && game.includes('noses in'));
const readme = read('README.md');
check('README play link',
  readme.includes('https://namdev-muse.github.io/postmans-satchel/'));
check('README lists rounds',
  /First Light Lane/.test(readme) && /Chapel Steps/.test(readme) &&
  /Millpond Row/.test(readme) && /Goose Green/.test(readme) &&
  /Tannery Yard/.test(readme) && /The Long Round/.test(readme) &&
  /Post Office Row/.test(readme) && /The Whole Village/.test(readme));
check('README controls', /Shift\+R/.test(readme) && /right-click/.test(readme));

console.log(`\ntail-check: ${passed}/${passed + failed} passed`);
if (failed) process.exitCode = 1;
