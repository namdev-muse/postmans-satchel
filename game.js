// The Postman's Satchel v0.5.0 — dawn village packing puzzle.
// M5 PEAK pass: authored materials, layered village, compact HUD
// clear of the beam, wedged-rim tell, pack squash. Allowance 2 on
// X-XII ships here (M4 gate note).
// Canvas 2D, discrete clicks/taps only, no oracle: the ghost shows
// where a parcel would land, never where it should.
import {
  VERSION, ROUNDS, SYSTEMS, SHAPES, rotations, cellsAt, newRun,
  applyAction, balance, packedCount, occupancy, crushConflict,
  deliveryConflict, isWedged,
} from './physics.js?v=0.5.0';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const unlockAll = params.get('unlock') === '1';

const TINTS = ['#d9b380', '#c8d2b8', '#e3c3a5', '#b9c9d6', '#e6d3a3',
  '#d6b8c4', '#c2d6c9', '#e0bfa0', '#cbc3e0', '#d8cfae'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

let progress = { unlocked: 1, ranks: {} };
let settings = { shake: false, flash: false, volume: 70, muted: false };
try {
  progress = { ...progress, ...JSON.parse(localStorage.getItem('postmans-satchel-progress') || '{}') };
  settings = { ...settings, ...JSON.parse(localStorage.getItem('postmans-satchel-settings') || '{}') };
} catch { /* fresh satchel */ }
const saveProgress = () => { try { localStorage.setItem('postmans-satchel-progress', JSON.stringify(progress)); } catch {} };
const saveSettings = () => { try { localStorage.setItem('postmans-satchel-settings', JSON.stringify(settings)); } catch {} };

let screen = 'menu'; // menu | play | settled | paused
let run = null;
let held = null; // {id, rot}
let mouse = { x: -999, y: -999, inside: false };
let cursor = { x: 0, y: 0 };
let particles = [];
let slides = new Map(); // id -> {dx, dy, start} parcel slide animation
let landedAt = new Map(); // id -> ms, pack squash
let lastEvents = [];
let trauma = 0;
let toastTimer = 0;
let settleTimer = 0;
const startedAt = performance.now();

/* ---------------- sound: paper, leather, brass ---------------- */
let audio = null;
function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === 'suspended') audio.resume();
}
function tone(freq, dur, type = 'sine', gain = 0.16, slide = 0) {
  if (!audio || settings.muted) return;
  const t = audio.currentTime;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain * (settings.volume / 100), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noiseBurst(dur, freq, gain = 0.12) {
  if (!audio || settings.muted) return;
  const t = audio.currentTime;
  const len = Math.floor(audio.sampleRate * dur);
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.createBufferSource(); src.buffer = buf;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = audio.createGain();
  g.gain.value = gain * (settings.volume / 100);
  src.connect(filter).connect(g).connect(audio.destination);
  src.start(t);
}
const sfx = {
  pick: () => noiseBurst(0.09, 2400, 0.10),
  place: (heavy) => { tone(heavy ? 82 : 118, 0.16, 'sine', 0.30, -40); noiseBurst(0.07, 700, 0.14); },
  lift: () => { noiseBurst(0.12, 1800, 0.12); tone(320, 0.08, 'triangle', 0.06, 120); },
  turn: () => tone(520, 0.05, 'triangle', 0.07, 160),
  deny: () => { tone(140, 0.13, 'square', 0.05, -30); noiseBurst(0.05, 400, 0.08); },
  win: () => { tone(196, 0.22, 'sine', 0.28, -60); noiseBurst(0.1, 900, 0.16);
    setTimeout(() => tone(523, 0.3, 'triangle', 0.14), 140);
    setTimeout(() => tone(784, 0.42, 'triangle', 0.14), 300); },
  lose: () => { tone(330, 0.5, 'triangle', 0.14, -140); },
  rain: () => noiseBurst(0.22, 3200, 0.07),
  dog: () => { tone(210, 0.09, 'square', 0.05, -70);
    setTimeout(() => tone(190, 0.08, 'square', 0.04, -60), 110); },
};

/* ---------------- layout ---------------- */
let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function layout() {
  const round = run ? run.round : ROUNDS[0];
  const wide = W > 900 && W > H * 0.95;
  const cell = wide
    ? Math.min((W - 322) * 0.62 / round.cols, H * 0.42 / round.rows, 70)
    : Math.min(W * 0.86 / round.cols, H * 0.30 / round.rows, 118);
  const gw = cell * round.cols, gh = cell * round.rows;
  const cx = wide ? (W - 322) / 2 : W / 2;
  const cy = wide ? H * 0.705 : H * 0.42;
  return { cell, gw, gh, ox: cx - gw / 2, oy: cy - gh / 2, cx, cy, wide };
}

/* ---------------- toast / chips / cards ---------------- */
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
const PAW = '<svg width="13" height="12" viewBox="0 0 13 12" aria-hidden="true">' +
  '<ellipse cx="6.5" cy="8.6" rx="3.4" ry="2.7" fill="currentColor"/>' +
  '<circle cx="1.8" cy="5.4" r="1.5" fill="currentColor"/>' +
  '<circle cx="4.4" cy="3.1" r="1.6" fill="currentColor"/>' +
  '<circle cx="8.6" cy="3.1" r="1.6" fill="currentColor"/>' +
  '<circle cx="11.2" cy="5.4" r="1.5" fill="currentColor"/></svg>';
const RAIN_GLYPH = '<svg width="13" height="14" viewBox="0 0 13 14" aria-hidden="true">' +
  '<path d="M3 1 l-1.4 4 M7 1 L5.6 5 M11 1 L9.6 5 M5 8 L3.6 12 M9 8 L7.6 12" ' +
  'stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const STOP_GLYPH = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">' +
  '<circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
  '<text x="7" y="10.4" text-anchor="middle" font-size="8" font-weight="bold" ' +
  'fill="currentColor" font-family="Georgia, serif">1</text></svg>';
const GLYPHS = { delivery: STOP_GLYPH, rain: RAIN_GLYPH, dog: PAW };
const SYSTEM_FROM = { delivery: 'VII', rain: 'VIII', dog: 'IX' };

// In a round: which systems bind here, and the dog's paw-print
// countdown to his next nudge. On the menu (round = null): when
// each system unseals.
function chipsHTML(round = null) {
  return SYSTEMS.map((sys) => {
    if (!round) {
      return `<span class="chip"><span class="chip-glyph">${GLYPHS[sys.key]}</span>` +
        `${sys.label} — from round ${SYSTEM_FROM[sys.key]}</span>`;
    }
    if (!round.rules[sys.key]) {
      return `<span class="chip"><span class="chip-glyph">?</span>${sys.label} — sealed</span>`;
    }
    let extra = '';
    if (sys.key === 'dog') {
      const until = 4 - (run.moves % 4);
      extra = ` <span class="paws" title="moves until the dog noses a parcel">` +
        PAW.repeat(until) + '</span>' +
        ` <span class="chip-note">noses in ${until}</span>`;
    } else if (sys.key === 'delivery') {
      extra = ' <span class="chip-note">first stop on top</span>';
    } else if (sys.key === 'rain') {
      extra = ' <span class="chip-note">wedge the rim</span>';
    }
    return `<span class="chip live"><span class="chip-glyph">${GLYPHS[sys.key]}</span>` +
      `${sys.label}${extra}</span>`;
  }).join('');
}
function shapeSVG(parcel, rot = 0) {
  const cells = cellsAt(parcel, rot, 0, 0);
  const w = Math.max(...cells.map((c) => c[0])) + 1;
  const h = Math.max(...cells.map((c) => c[1])) + 1;
  const u = 11;
  const rects = cells.map(([x, y]) =>
    `<rect x="${x * u + 0.5}" y="${y * u + 0.5}" width="${u - 1}" height="${u - 1}" rx="2" fill="${TINTS[parcel.id % TINTS.length]}" stroke="#8a6a3b"/>`).join('');
  return `<svg class="shape" width="${w * u}" height="${h * u}" viewBox="0 0 ${w * u} ${h * u}" aria-hidden="true">${rects}</svg>`;
}
const glassSVG = '<svg width="13" height="16" viewBox="0 0 13 16" aria-label="fragile">' +
  '<path d="M2 1 h9 c0 4 -1.6 6 -4.5 6 C3.6 7 2 5 2 1 Z M6.5 7 v6 M3 15 h7" ' +
  'fill="none" stroke="#963a2c" stroke-width="1.6" stroke-linecap="round"/></svg>';

function renderCards() {
  const wrap = $('cards');
  wrap.innerHTML = '';
  run.round.parcels.forEach((p) => {
    const btn = document.createElement('button');
    btn.className = 'waybill'
      + (held && held.id === p.id ? ' held' : '')
      + (run.placed[p.id] ? ' packed' : '');
    btn.innerHTML = `${shapeSVG(p, held && held.id === p.id ? held.rot : 0)}
      <span class="wb-main">
        <span class="wb-name">${p.name}</span>
        <span class="wb-meta">
          <span class="stop-stamp${p.stop === 1 && run.round.rules.delivery ? ' first' : ''}" title="delivery stop">${p.stop}</span>
          <span class="pips">${'<span class="pip"></span>'.repeat(p.weight)}</span>
          ${p.fragile ? glassSVG + '<span>fragile</span>' : ''}
          ${p.weight >= 3 ? '<span>heavy</span>' : ''}
        </span>
      </span>
      <span class="wb-key">${(p.id + 1) % 10}</span>`;
    btn.addEventListener('click', () => { ensureAudio(); cardClicked(p.id); });
    wrap.appendChild(btn);
  });
  $('table-foot').style.display = run.round.parcels.length > 8 ? 'none' : '';
}

function renderHUD() {
  const round = run.round;
  const b = balance(run);
  $('hud-title').textContent = `Round ${ROMAN[round.n - 1]} — ${round.name}`;
  $('hud-moves').textContent =
    `${run.moves} moves · par ${round.par} · bell at ${round.moveLimit}`;
  $('hud-packed').textContent = `packed ${packedCount(run)} / ${round.parcels.length}`;
  $('hud-balance').textContent = b.diff === 0
    ? `beam level · ${b.left} : ${b.right}`
    : `beam ${b.left} : ${b.right} · ${b.left > b.right ? 'left' : 'right'} heavy by ${b.diff} (allowance ${round.allowance})`;
  $('hud-chips').innerHTML = chipsHTML(round);
  const hint = $('hint');
  hint.hidden = false;
  hint.textContent = round.hint;
  $('btn-mute').textContent = settings.muted ? 'Muted' : 'Sound ♪';
}

/* ---------------- game flow ---------------- */
function startRound(n) {
  const round = ROUNDS[n - 1];
  if (!round) return;
  run = newRun(round);
  held = null;
  slides = new Map();
  lastEvents = [];
  cursor = { x: 0, y: 0 };
  particles = [];
  screen = 'play';
  $('menu').hidden = true;
  $('settled').hidden = true;
  $('paused').hidden = true;
  $('hud').hidden = false;
  $('table').hidden = false;
  renderHUD();
  renderCards();
}
function toMenu() {
  screen = 'menu';
  held = null;
  $('hud').hidden = true;
  $('table').hidden = true;
  $('settled').hidden = true;
  $('paused').hidden = true;
  $('menu').hidden = false;
  renderMenu();
}
function renderMenu() {
  const wrap = $('menu-cards');
  wrap.innerHTML = '';
  for (let n = 1; n <= 12; n++) {
    const round = ROUNDS[n - 1];
    const open = !!round; // shipped rounds are open
    const btn = document.createElement('button');
    btn.className = 'round-card';
    btn.disabled = !open;
    btn.innerHTML = `<div class="rc-numeral">${ROMAN[n - 1]}</div>
      <div class="rc-name">${round ? round.name : 'Not yet sorted'}</div>
      <div class="rc-rank">${progress.ranks[n] ? 'rank ' + progress.ranks[n]
        : open ? 'waiting' : 'sealed'}</div>`;
    if (open) btn.addEventListener('click', () => { ensureAudio(); startRound(n); });
    wrap.appendChild(btn);
  }
  $('menu-chips').innerHTML = chipsHTML();
  const done = Object.keys(progress.ranks).length;
  $('menu-foot').textContent = done === 0
    ? 'No round sorted yet. The parcels are waiting on the table.'
    : `${done} round${done === 1 ? '' : 's'} sorted and sealed. The lane remembers a steady hand.`;
  $('set-shake').checked = settings.shake;
  $('set-flash').checked = settings.flash;
  $('set-volume').value = settings.volume;
}

// Name every depth-system event and slide the parcel it moved.
function announceEvents(events) {
  lastEvents = events || [];
  const notes = [];
  for (const ev of lastEvents) {
    const name = run.round.parcels[ev.id].name;
    if (ev.kind === 'rain' && ev.moved) {
      notes.push(`The rain takes it — ${name} slips toward the centre. Wedge the rim!`);
      sfx.rain();
    } else if (ev.kind === 'dog') {
      sfx.dog();
      notes.push(ev.moved
        ? `The dog noses ${name} one pocket toward the wall.`
        : ev.reason === 'wedged'
          ? `The dog sniffs ${name}, but it is sandwiched fast.`
          : `The dog noses at ${name}, but it cannot shift.`);
    }
    if (ev.moved) {
      slides.set(ev.id, { dx: ev.from.x - ev.to.x, dy: 0, start: performance.now() });
    }
  }
  if (notes.length) toast(notes.join(' '));
  return notes.length > 0;
}
function deny(msg) {
  toast(msg);
  sfx.deny();
  if (!settings.shake) trauma = Math.min(1, trauma + 0.18);
}
function burst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 110;
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
      life: 0.55 + Math.random() * 0.4, age: 0,
      color, size: 2 + Math.random() * 3.5,
    });
  }
}
function afterAction(result, px, py) {
  renderHUD();
  renderCards();
  if (run.status === 'won') {
    sfx.win();
    if (!settings.flash) burst(px, py, '#c84b36', 34);
    const n = run.round.n;
    const order = { S: 3, A: 2, B: 1 };
    if (!progress.ranks[n] || order[run.rank] > order[progress.ranks[n]]) {
      progress.ranks[n] = run.rank;
    }
    progress.unlocked = Math.max(progress.unlocked, Math.min(ROUNDS.length, n + 1));
    saveProgress();
    settleTimer = setTimeout(() => showSettled(true), 700);
  } else if (run.status === 'lost') {
    sfx.lose();
    settleTimer = setTimeout(() => showSettled(false), 700);
  }
}
function showSettled(won) {
  screen = 'settled';
  const round = run.round;
  const b = balance(run);
  $('settled-seal').textContent = won ? run.rank : '✕';
  $('settled-title').textContent = won ? 'Satchel packed' : 'The sorting bell rings';
  $('settled-text').textContent = won
    ? `Round ${ROMAN[round.n - 1]} sealed in ${run.moves} moves (par ${round.par}), ` +
      `beam ${b.left} : ${b.right}. Rank ${run.rank} — the lane is yours, postman.`
    : packedCount(run) < round.parcels.length
      ? `${round.parcels.length - packedCount(run)} parcel(s) still on the table when the bell rang. ` +
        'Sort it again — the dawn is patient.'
      : `All packed, but the beam sat ${b.left} : ${b.right}, past the allowance of ${round.allowance}. ` +
        'A lopsided satchel walks badly. Sort it again.';
  $('btn-next').style.display = won && round.n < ROUNDS.length ? '' : 'none';
  $('settled').hidden = false;
}

function pickUp(id) {
  held = { id, rot: 0 };
  sfx.pick();
  renderCards();
}
function cardClicked(id) {
  if (screen !== 'play' || run.status !== 'packing') return;
  if (run.placed[id]) {
    if (held) { deny('Hands full — pack or put down what you are holding first.'); return; }
    liftParcel(id);
    return;
  }
  if (held && held.id === id) { held = null; renderCards(); return; }
  pickUp(id);
}
function liftParcel(id) {
  const r = applyAction(run, { type: 'lift', id });
  if (!r.ok) { deny(r.denial); return; }
  sfx.lift();
  if (!announceEvents(r.events)) {
    toast(`${run.round.parcels[id].name} lifted back to the table.`);
  }
  const L = layout();
  afterAction(r, L.cx, L.cy);
}
function anchorFor(targetX, targetY) {
  const p = run.round.parcels[held.id];
  const first = cellsAt(p, held.rot, 0, 0)[0];
  return { x: targetX - first[0], y: targetY - first[1] };
}
function placeAt(targetX, targetY) {
  if (!held) { deny('Nothing in hand — pick a waybill from the table first.'); return; }
  const a = anchorFor(targetX, targetY);
  const p = run.round.parcels[held.id];
  const heldIdBefore = held.id;
  const r = applyAction(run, { type: 'place', id: held.id, rot: held.rot, x: a.x, y: a.y });
  if (!r.ok) { deny(r.denial); return; }
  held = null;
  landedAt.set(heldIdBefore, performance.now());
  sfx.place(p.weight >= 3);
  if (p.weight >= 3 && !settings.shake) trauma = Math.min(1, trauma + 0.22);
  const L = layout();
  burst(L.ox + (targetX + 0.5) * L.cell, L.oy + (targetY + 0.5) * L.cell, '#e8d9ae', 12);
  const spoke = announceEvents(r.events);
  if (!spoke && run.status === 'packing'
    && packedCount(run) === run.round.parcels.length) {
    const b = balance(run);
    toast(`All packed, but the beam sits ${b.left} : ${b.right} — ` +
      `allowance ${run.round.allowance}. Lift and re-balance.`);
  }
  afterAction(r, L.cx, L.cy);
}
function rotateHeld() {
  if (!held) { deny('Nothing in hand to turn — pick a parcel up first.'); return; }
  const rots = rotations(run.round.parcels[held.id].shape);
  const idx = rots.findIndex((r) => r.rot === held.rot);
  held.rot = rots[(idx + 1) % rots.length].rot;
  sfx.turn();
  renderCards(); // the waybill shape turns with the parcel in hand
}

/* ---------------- input ---------------- */
function cellFromEvent(e) {
  const L = layout();
  const x = Math.floor((e.clientX - L.ox) / L.cell);
  const y = Math.floor((e.clientY - L.oy) / L.cell);
  return { x, y, inside: x >= 0 && y >= 0 && x < run.round.cols && y < run.round.rows };
}
canvas.addEventListener('mousemove', (e) => {
  mouse = { x: e.clientX, y: e.clientY, inside: true };
  if (run && screen === 'play') {
    const c = cellFromEvent(e);
    if (c.inside) cursor = { x: c.x, y: c.y };
  }
});
canvas.addEventListener('mouseleave', () => { mouse.inside = false; });
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (screen === 'play') { ensureAudio(); rotateHeld(); }
});
canvas.addEventListener('click', (e) => {
  ensureAudio();
  if (screen !== 'play' || !run || run.status !== 'packing') return;
  const c = cellFromEvent(e);
  if (!c.inside) {
    if (held) deny('That is not a pocket — pack it inside the satchel.');
    return;
  }
  cursor = { x: c.x, y: c.y };
  if (held) { placeAt(c.x, c.y); return; }
  const id = occupancy(run).get(c.x + ',' + c.y);
  if (id !== undefined) liftParcel(id);
  else deny('Nothing in hand — pick a waybill from the table first.');
});

window.addEventListener('keydown', (e) => {
  ensureAudio();
  const key = e.key;
  if (key === 'm' || key === 'M') {
    settings.muted = !settings.muted; saveSettings();
    if (run) renderHUD();
    toast(settings.muted ? 'Sound off — just birdsong.' : 'Sound on.');
    return;
  }
  if (screen === 'menu') return;
  if (key === 'Escape') {
    if (screen === 'paused') resume();
    else toMenu();
    return;
  }
  if (key === 'p' || key === 'P') {
    if (screen === 'play') pause();
    else if (screen === 'paused') resume();
    return;
  }
  if (screen !== 'play' || !run) return;
  if (/^[0-9]$/.test(key)) {
    const id = (Number(key) + 9) % 10;
    if (id < run.round.parcels.length) cardClicked(id);
    return;
  }
  switch (key) {
    case 'r': rotateHeld(); break;
    case 'R': startRound(run.round.n); toast('Satchel emptied — sort anew.'); break;
    case 'Backspace': e.preventDefault(); startRound(run.round.n); break;
    case 'ArrowLeft': e.preventDefault(); cursor.x = Math.max(0, cursor.x - 1); break;
    case 'ArrowRight': e.preventDefault(); cursor.x = Math.min(run.round.cols - 1, cursor.x + 1); break;
    case 'ArrowUp': e.preventDefault(); cursor.y = Math.max(0, cursor.y - 1); break;
    case 'ArrowDown': e.preventDefault(); cursor.y = Math.min(run.round.rows - 1, cursor.y + 1); break;
    case 'Enter': case ' ': {
      e.preventDefault();
      if (run.status !== 'packing') break;
      if (held) placeAt(cursor.x, cursor.y);
      else {
        const id = occupancy(run).get(cursor.x + ',' + cursor.y);
        if (id !== undefined) liftParcel(id);
        else deny('Nothing in hand — pick a waybill from the table first.');
      }
      break;
    }
    default: break;
  }
});

function pause() { screen = 'paused'; $('paused').hidden = false; }
function resume() { screen = 'play'; $('paused').hidden = true; }
$('btn-start').addEventListener('click', () => {
  ensureAudio();
  const next = ROUNDS.find((r) => !progress.ranks[r.n]) || ROUNDS[0];
  startRound(unlockAll ? 1 : Math.min(next.n, progress.unlocked));
});
$('btn-rotate').addEventListener('click', () => { ensureAudio(); rotateHeld(); });
$('btn-restart').addEventListener('click', () => { ensureAudio(); startRound(run.round.n); });
$('btn-mute').addEventListener('click', () => {
  ensureAudio();
  settings.muted = !settings.muted; saveSettings(); renderHUD();
});
$('btn-pause').addEventListener('click', pause);
$('btn-menu').addEventListener('click', toMenu);
$('btn-resume').addEventListener('click', resume);
$('btn-next').addEventListener('click', () => startRound(run.round.n + 1));
$('btn-again').addEventListener('click', () => startRound(run.round.n));
$('btn-settled-menu').addEventListener('click', toMenu);
$('set-shake').addEventListener('change', (e) => { settings.shake = e.target.checked; saveSettings(); });
$('set-flash').addEventListener('change', (e) => { settings.flash = e.target.checked; saveSettings(); });
$('set-volume').addEventListener('input', (e) => { settings.volume = Number(e.target.value); saveSettings(); });

/* ---------------- drawing ---------------- */
// Procedural grain: leather speckle + paper fibre, baked once.
function grainCanvas(base, flecks, n, fibre) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < n; i++) {
    g.fillStyle = flecks[i % flecks.length];
    if (fibre) g.fillRect(rnd() * 128, rnd() * 128, 4 + rnd() * 9, 1);
    else { g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 0.6 + rnd() * 1.7, 0, 7); g.fill(); }
  }
  return c;
}
const leatherGrain = grainCanvas('rgba(0,0,0,0)',
  ['rgba(46,26,12,0.20)', 'rgba(255,220,170,0.10)', 'rgba(30,16,6,0.16)'], 900, false);
const kraftGrain = grainCanvas('rgba(0,0,0,0)',
  ['rgba(122,90,52,0.13)', 'rgba(255,250,235,0.16)'], 420, true);
let leatherPat = null, kraftPat = null;
function grainOverlay(pat, x, y, w, h, r) {
  ctx.save();
  rr(x, y, w, h, r); ctx.clip();
  ctx.fillStyle = pat;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b3248');
  sky.addColorStop(0.42, '#5d5a74');
  sky.addColorStop(0.68, '#c98a6b');
  sky.addColorStop(0.86, '#f2c184');
  sky.addColorStop(1, '#f7d9a8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // last stars, fading as the dawn takes the sky
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 197.3) % W), sy = ((i * 89.7) % (H * 0.34));
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i * 1.7));
    ctx.fillStyle = `rgba(253,243,218,${0.5 * tw * (1 - sy / (H * 0.36))})`;
    ctx.beginPath(); ctx.arc(sx, sy, i % 5 === 0 ? 1.8 : 1.1, 0, 7); ctx.fill();
  }
  // church spire on the far hill
  ctx.fillStyle = '#3d4159';
  const spX = W * 0.315;
  const spY = H * 0.66 - Math.sin(spX * 0.004 + 1.2) * H * 0.05
    - Math.sin(spX * 0.011) * 12 + 8;
  ctx.fillRect(spX - 13, spY - 52, 26, 56);
  ctx.beginPath();
  ctx.moveTo(spX - 17, spY - 52); ctx.lineTo(spX, spY - 108); ctx.lineTo(spX + 17, spY - 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98c';
  ctx.fillRect(spX - 4, spY - 44, 8, 15);
  ctx.strokeStyle = '#3d4159'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(spX, spY - 118); ctx.lineTo(spX, spY - 104);
  ctx.moveTo(spX - 5, spY - 113); ctx.lineTo(spX + 5, spY - 113);
  ctx.stroke();
  // sun, low over the rooftops
  const sunX = W * 0.78, sunY = H * 0.62;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, H * 0.55);
  glow.addColorStop(0, 'rgba(255,214,150,0.85)');
  glow.addColorStop(0.25, 'rgba(255,190,120,0.35)');
  glow.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // hills
  ctx.fillStyle = '#4a4a63';
  ctx.beginPath(); ctx.moveTo(0, H * 0.66);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, H * 0.66 - Math.sin(x * 0.004 + 1.2) * H * 0.05 - Math.sin(x * 0.011) * 12);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = '#3a3f57';
  ctx.beginPath(); ctx.moveTo(0, H * 0.74);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, H * 0.74 - Math.sin(x * 0.005 + 4) * H * 0.035);
  }
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  // cottages along the lane
  const baseY = H * 0.86;
  const cottage = (x, w, h, wall, roof) => {
    ctx.fillStyle = wall;
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(x - 8, baseY - h);
    ctx.lineTo(x + w / 2, baseY - h - h * 0.55);
    ctx.lineTo(x + w + 8, baseY - h);
    ctx.closePath(); ctx.fill();
    // chimney smoke
    ctx.fillStyle = 'rgba(240,235,225,0.5)';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.14 + i / 3 + x * 0.01) % 1;
      ctx.beginPath();
      ctx.arc(x + w * 0.72 + ph * 16, baseY - h - h * 0.5 - ph * 44,
        5 + ph * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(x + w * 0.66, baseY - h - h * 0.52, 11, h * 0.34);
    // roof shading + ridge
    ctx.fillStyle = 'rgba(255,214,150,0.20)';
    ctx.beginPath();
    ctx.moveTo(x - 8, baseY - h);
    ctx.lineTo(x + w / 2, baseY - h - h * 0.55);
    ctx.lineTo(x + w / 2, baseY - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,12,0.28)';
    ctx.fillRect(x, baseY - 7, w, 7);
    // lit windows with cross frames and warm spill
    const cols = Math.max(1, Math.floor(w / 44));
    for (let i = 0; i < cols; i++) {
      const wx = x + 14 + i * 42, wy = baseY - h + 18;
      const spill = ctx.createRadialGradient(wx + 8, wy + 11, 2, wx + 8, wy + 11, 30);
      spill.addColorStop(0, 'rgba(255,217,140,0.35)');
      spill.addColorStop(1, 'rgba(255,217,140,0)');
      ctx.fillStyle = spill;
      ctx.beginPath(); ctx.arc(wx + 8, wy + 11, 30, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.fillRect(wx, wy, 17, 22);
      ctx.strokeStyle = 'rgba(70,50,30,0.9)'; ctx.lineWidth = 1.6;
      ctx.strokeRect(wx, wy, 17, 22);
      ctx.beginPath();
      ctx.moveTo(wx + 8.5, wy); ctx.lineTo(wx + 8.5, wy + 22);
      ctx.moveTo(wx, wy + 11); ctx.lineTo(wx + 17, wy + 11);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3428';
    ctx.fillRect(x + w / 2 - 11, baseY - 40, 22, 40);
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath(); ctx.arc(x + w / 2 + 6, baseY - 20, 2, 0, 7); ctx.fill();
  };
  cottage(W * 0.02, 150, 104, '#8d7a68', '#5d4038');
  cottage(W * 0.20, 118, 84, '#7d6e60', '#4e3830');
  cottage(W * 0.60, 132, 96, '#8d7a68', '#5d4038');
  cottage(W * 0.84, 158, 112, '#7d6e60', '#4e3830');
  // post office sign cottage, centre-right
  cottage(W * 0.40, 104, 78, '#96826a', '#6e4638');
  // postbox
  const pbX = Math.max(56, W * 0.07), pbY = baseY;
  ctx.fillStyle = '#963a2c';
  rr(pbX - 17, pbY - 78, 34, 78, 15); ctx.fill();
  ctx.fillStyle = '#7c2d20';
  ctx.fillRect(pbX - 17, pbY - 66, 34, 5);
  ctx.fillStyle = '#2b2118';
  ctx.fillRect(pbX - 10, pbY - 58, 20, 4);
  ctx.fillStyle = '#fdf3da';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('POST', pbX, pbY - 38);

  // the village dog by the postbox: asleep while his rule is
  // sealed, awake and watching the satchel once it binds
  const dogAwake = !!(run && screen !== 'menu' && run.round.rules.dog);
  const dogX = pbX + 40, dogY = baseY;
  const breathe = Math.sin(t * 1.4) * 1.6;
  ctx.fillStyle = 'rgba(20,16,12,0.30)';
  ctx.beginPath(); ctx.ellipse(dogX, dogY + 3, 46, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4f33';
  ctx.beginPath(); ctx.ellipse(dogX, dogY - 13 + breathe * 0.3, 35, 17 + breathe * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7d5a3a';
  ctx.beginPath(); ctx.ellipse(dogX - 6, dogY - 19 + breathe * 0.3, 30, 13, -0.12, 0, Math.PI * 2); ctx.fill();
  // head: resting on paws asleep, raised and watching awake
  const headY = dogAwake ? dogY - 30 : dogY - 11;
  ctx.fillStyle = '#8a6540';
  ctx.beginPath(); ctx.ellipse(dogX + 34, headY, 17, 12, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3f26';
  ctx.beginPath();
  ctx.ellipse(dogX + 27, headY - 6, 7, 12, dogAwake ? -0.25 : 0.5, 0, Math.PI * 2);
  ctx.fill();
  if (dogAwake) {
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(dogX + 40, headY - 3, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fdf3da';
    ctx.beginPath(); ctx.arc(dogX + 41, headY - 4, 0.9, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(dogX + 40, headY - 2, 4.5, 0.25, Math.PI - 0.4); ctx.stroke();
  }
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.ellipse(dogX + 50, headY + 3, 4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  // front paws stretched out, tail curled round
  ctx.fillStyle = '#7d5a3a';
  rr(dogX + 22, dogY - 6, 30, 7, 3.5); ctx.fill();
  ctx.strokeStyle = '#6e4f33'; ctx.lineWidth = 7;
  const wag = dogAwake ? Math.sin(t * 9) * 0.35 : 0;
  ctx.beginPath();
  ctx.arc(dogX - 34, dogY - 10, 15, Math.PI * 0.55 + wag, Math.PI * 1.5 + wag);
  ctx.stroke();
  ctx.fillStyle = '#e8dcc2';
  ctx.beginPath(); ctx.arc(dogX - 46, dogY - 22, 5.5, 0, Math.PI * 2); ctx.fill();
  // rising sleep marks (only while he sleeps)
  ctx.fillStyle = 'rgba(253,243,218,0.85)';
  ctx.textAlign = 'center';
  for (let i = 0; i < (dogAwake ? 0 : 3); i++) {
    const ph = (t * 0.22 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
    ctx.font = `italic bold ${11 + ph * 9}px Georgia, serif`;
    ctx.fillText('z', dogX + 44 + ph * 14, dogY - 30 - ph * 34);
  }
  ctx.globalAlpha = 1;
  // lamppost, still lit
  const lpX = W * 0.685;
  ctx.strokeStyle = '#232838'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(lpX, baseY); ctx.lineTo(lpX, baseY - 128); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lpX, baseY - 140, 2, lpX, baseY - 140, 62);
  lampGlow.addColorStop(0, 'rgba(255,217,140,0.9)');
  lampGlow.addColorStop(1, 'rgba(255,217,140,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(lpX, baseY - 140, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(lpX, baseY - 140, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#232838'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lpX - 13, baseY - 128); ctx.lineTo(lpX, baseY - 156);
  ctx.lineTo(lpX + 13, baseY - 128); ctx.stroke();
  // lane
  ctx.fillStyle = '#333850';
  ctx.fillRect(0, baseY, W, H - baseY);
  ctx.fillStyle = 'rgba(247,217,168,0.16)';
  for (let x = 20; x < W; x += 92) ctx.fillRect(x, baseY + (H - baseY) * 0.42, 44, 5);
  // cobbles catching first light
  for (let i = 0; i < 90; i++) {
    const cxp = (i * 137.5) % W;
    const cyp = baseY + 8 + ((i * 53.3) % Math.max(10, H - baseY - 16));
    ctx.fillStyle = `rgba(247,217,168,${0.05 + (i % 4) * 0.025})`;
    ctx.beginPath();
    ctx.ellipse(cxp, cyp, 9 + (i % 3) * 4, 3.2, 0, 0, 7);
    ctx.fill();
  }
  // garden fence silhouettes at the lane edges
  ctx.fillStyle = '#262b40';
  for (const fx0 of [W * 0.005, W * 0.905]) {
    for (let i = 0; i < 5; i++) {
      const fx = fx0 + i * 17;
      ctx.fillRect(fx, baseY - 30, 5, 32);
      ctx.beginPath();
      ctx.moveTo(fx - 1, baseY - 30); ctx.lineTo(fx + 2.5, baseY - 38);
      ctx.lineTo(fx + 6, baseY - 30); ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(fx0 - 3, baseY - 22, 84, 4);
  }
  // birds heading out with the light
  ctx.strokeStyle = 'rgba(38,48,77,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((t * 26 + i * 190) % (W + 240)) - 120;
    const by = H * 0.16 + i * 26 + Math.sin(t * 1.6 + i) * 7;
    const flap = Math.sin(t * 7 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawBeam(L) {
  const b = balance(run);
  const cx = L.cx, cy = L.oy - 82;
  const half = Math.min(L.gw * 0.42, 205);
  const tilt = Math.max(-0.16, Math.min(0.16, (b.right - b.left) * 0.012));
  // post
  ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy + 34); ctx.lineTo(cx, cy); ctx.stroke();
  ctx.fillStyle = '#b08d4f';
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 2; ctx.stroke();
  const ends = [-1, 1].map((s) => ({
    x: cx + s * half * Math.cos(tilt),
    y: cy + s * half * Math.sin(tilt),
    s,
  }));
  ctx.strokeStyle = '#8a6a3b'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ends[0].x, ends[0].y); ctx.lineTo(ends[1].x, ends[1].y); ctx.stroke();
  ends.forEach((e, i) => {
    const weight = i === 0 ? b.left : b.right;
    // strings + pan
    ctx.strokeStyle = 'rgba(90,64,48,0.9)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - 24, e.y + 24);
    ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + 24, e.y + 24);
    ctx.stroke();
    const panGrad = ctx.createLinearGradient(e.x - 30, e.y + 24, e.x + 30, e.y + 44);
    panGrad.addColorStop(0, '#d9b96e'); panGrad.addColorStop(1, '#8a6a3b');
    ctx.fillStyle = panGrad;
    ctx.beginPath();
    ctx.moveTo(e.x - 30, e.y + 24);
    ctx.quadraticCurveTo(e.x, e.y + 46, e.x + 30, e.y + 24);
    ctx.quadraticCurveTo(e.x, e.y + 33, e.x - 30, e.y + 24);
    ctx.fill();
    ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 1.6; ctx.stroke();
    // brass weights stacked in the pan
    ctx.fillStyle = '#8a6a3b';
    const stack = Math.min(4, Math.ceil(weight / 6));
    for (let k = 0; k < stack; k++) {
      rr(e.x - 12 + k * 2, e.y + 19 - k * 7, 24 - k * 4, 7, 3); ctx.fill();
    }
    // weight on a cream tag hung from the pan — owned, never clipped
    ctx.fillStyle = 'rgba(253,246,224,0.94)';
    rr(e.x - 17, e.y + 40, 34, 20, 5); ctx.fill();
    ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#3a2a10';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(weight), e.x, e.y + 55);
    ctx.font = 'italic bold 12px Georgia, serif';
    ctx.fillStyle = 'rgba(253,243,218,0.95)';
    ctx.textAlign = i === 0 ? 'right' : 'left';
    ctx.fillText(i === 0 ? 'left' : 'right', e.x + (i === 0 ? -38 : 38), e.y + 30);
    ctx.textAlign = 'center';
  });
}

function drawGlass(x, y, s) {
  ctx.strokeStyle = '#963a2c'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - 8 * s);
  ctx.lineTo(x + 6 * s, y - 8 * s);
  ctx.quadraticCurveTo(x + 5 * s, y + 1 * s, x, y + 2 * s);
  ctx.quadraticCurveTo(x - 5 * s, y + 1 * s, x - 6 * s, y - 8 * s);
  ctx.moveTo(x, y + 2 * s); ctx.lineTo(x, y + 8 * s);
  ctx.moveTo(x - 5 * s, y + 9 * s); ctx.lineTo(x + 5 * s, y + 9 * s);
  ctx.stroke();
}

function drawParcelCells(cells, parcel, L, alpha, ghostState, off = null) {
  const inset = 3;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (off) ctx.translate(off.x * L.cell, off.y * L.cell);
  for (const [x, y] of cells) {
    const px = L.ox + x * L.cell, py = L.oy + y * L.cell;
    const base = ghostState === 'bad' ? '#c46a5a'
      : ghostState === 'ok' ? '#a8c69a' : TINTS[parcel.id % TINTS.length];
    const pg = ctx.createLinearGradient(px, py, px + L.cell, py + L.cell);
    pg.addColorStop(0, base); pg.addColorStop(1, base);
    ctx.fillStyle = pg;
    rr(px + inset, py + inset, L.cell - inset * 2, L.cell - inset * 2, 7);
    ctx.fill();
    if (!ghostState && kraftPat) {
      grainOverlay(kraftPat, px + inset, py + inset,
        L.cell - inset * 2, L.cell - inset * 2, 7);
    }
    // kraft paper light + seated shade
    ctx.fillStyle = 'rgba(255,250,235,0.30)';
    rr(px + inset, py + inset, L.cell - inset * 2, (L.cell - inset * 2) * 0.40, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,58,28,0.20)';
    rr(px + inset, py + L.cell - inset - 9, L.cell - inset * 2, 9, 5);
    ctx.fill();
  }
  // outline around the shape's outer edges + string cross
  const key = (x, y) => x + ',' + y;
  const set = new Set(cells.map(([x, y]) => key(x, y)));
  ctx.strokeStyle = ghostState ? '#26304d' : '#7a5a34';
  ctx.lineWidth = ghostState ? 2.4 : 2;
  if (ghostState) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  for (const [x, y] of cells) {
    const px = L.ox + x * L.cell + inset, py = L.oy + y * L.cell + inset;
    const s = L.cell - inset * 2;
    if (!set.has(key(x, y - 1))) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
    if (!set.has(key(x, y + 1))) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    if (!set.has(key(x - 1, y))) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
    if (!set.has(key(x + 1, y))) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (!ghostState) {
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const bx = L.ox + Math.min(...xs) * L.cell, by = L.oy + Math.min(...ys) * L.cell;
    const bw = (Math.max(...xs) - Math.min(...xs) + 1) * L.cell;
    const bh = (Math.max(...ys) - Math.min(...ys) + 1) * L.cell;
    ctx.strokeStyle = 'rgba(110,78,42,0.75)'; ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(bx + bw / 2 - 2, by + 5); ctx.lineTo(bx + bw / 2 - 2, by + bh - 5);
    ctx.moveTo(bx + bw / 2 + 2, by + 5); ctx.lineTo(bx + bw / 2 + 2, by + bh - 5);
    ctx.moveTo(bx + 5, by + bh / 2 - 2); ctx.lineTo(bx + bw - 5, by + bh / 2 - 2);
    ctx.moveTo(bx + 5, by + bh / 2 + 2); ctx.lineTo(bx + bw - 5, by + bh / 2 + 2);
    ctx.stroke();
    ctx.fillStyle = '#8a6a3b';
    ctx.beginPath(); ctx.arc(bx + bw / 2, by + bh / 2, 3.4, 0, 7); ctx.fill();
    // addressee scrawl on a pasted label, capped inside the parcel
    let label = parcel.name.split('—')[0].trim();
    ctx.font = `italic bold ${Math.max(10.5, L.cell * 0.165)}px Georgia, serif`;
    ctx.textAlign = 'center';
    if (bw < L.cell * 2.2 || ctx.measureText(label).width > bw - 26) {
      label = label.replace(/^(The|Miss|Mrs|Dr)\s+/, '').split(' ')[0];
    }
    const labelW = Math.min(bw - 16, ctx.measureText(label).width + 14);
    ctx.fillStyle = 'rgba(90,58,28,0.25)';
    rr(bx + bw / 2 - labelW / 2 + 1.5, by + bh / 2 - 11.5, labelW, 19, 5); ctx.fill();
    ctx.fillStyle = 'rgba(253,246,224,0.92)';
    rr(bx + bw / 2 - labelW / 2, by + bh / 2 - 13, labelW, 19, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(122,90,52,0.65)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = 'rgba(38,48,77,0.94)';
    ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1.5, labelW - 8);
    // stop stamp on the first cell
    const [fx, fy] = cells[0];
    const sx = L.ox + fx * L.cell + L.cell - 17, sy = L.oy + fy * L.cell + 15;
    ctx.save();
    ctx.translate(sx, sy); ctx.rotate(-0.14);
    const stampInk = parcel.stop === 1 && run && run.round.rules.delivery
      ? '#963a2c' : '#2e4a6b';
    ctx.strokeStyle = stampInk; ctx.lineWidth = parcel.stop === 1 ? 2.2 : 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = stampInk;
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(String(parcel.stop), 0, 4);
    ctx.restore();
    // brass weight pips
    for (let i = 0; i < parcel.weight; i++) {
      const px = L.ox + fx * L.cell + 13 + i * 13;
      const py = L.oy + fy * L.cell + L.cell - 13;
      const g = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 6);
      g.addColorStop(0, '#f3d98b'); g.addColorStop(1, '#b08d4f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (parcel.fragile) {
      drawGlass(L.ox + fx * L.cell + 15, L.oy + fy * L.cell + 16, 1);
    }
  }
  ctx.restore();
}

function drawSatchel(L, t) {
  const round = run.round;
  const pad = 26;
  const bx = L.ox - pad, by = L.oy - pad - 16;
  const bw = L.gw + pad * 2, bh = L.gh + pad * 2 + 16;
  // sorting-table shadow + wood
  ctx.fillStyle = 'rgba(20,16,12,0.35)';
  rr(bx - 14, by + bh - 6, bw + 28, 30, 14); ctx.fill();
  // leather body
  const leather = ctx.createLinearGradient(bx, by, bx, by + bh);
  leather.addColorStop(0, '#8a5a36');
  leather.addColorStop(0.5, '#7a4c2c');
  leather.addColorStop(1, '#633d22');
  ctx.fillStyle = leather;
  rr(bx, by, bw, bh, 20); ctx.fill();
  if (leatherPat) grainOverlay(leatherPat, bx, by, bw, bh, 20);
  const worn = ctx.createLinearGradient(bx, by, bx, by + bh);
  worn.addColorStop(0, 'rgba(255,220,170,0.14)');
  worn.addColorStop(0.25, 'rgba(255,220,170,0)');
  worn.addColorStop(1, 'rgba(20,10,4,0.22)');
  ctx.fillStyle = worn;
  rr(bx, by, bw, bh, 20); ctx.fill();
  ctx.strokeStyle = '#4e3018'; ctx.lineWidth = 3; ctx.stroke();
  // flap band + straps + buckles
  ctx.fillStyle = '#6e4526';
  rr(bx, by, bw, 40, 20); ctx.fill();
  ctx.fillRect(bx, by + 24, bw, 16);
  ctx.strokeStyle = 'rgba(253,232,190,0.75)'; ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  rr(bx + 9, by + 9, bw - 18, bh - 18, 14); ctx.stroke();
  ctx.setLineDash([]);
  for (const fx of [0.035, 0.965]) {
    const sx = bx + bw * fx;
    ctx.fillStyle = '#5d3a20';
    ctx.fillRect(sx - 11, by + 2, 22, bh - 4);
    ctx.strokeStyle = '#b08d4f'; ctx.lineWidth = 3;
    rr(sx - 13, by + bh * 0.42, 26, 30, 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 13, by + bh * 0.42 + 15);
    ctx.lineTo(sx + 13, by + bh * 0.42 + 15); ctx.stroke();
  }
  // brass plate
  ctx.fillStyle = '#b08d4f';
  rr(L.cx - 74, by + 7, 148, 26, 6); ctx.fill();
  ctx.strokeStyle = '#7a5a1e'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#4e3a12';
  ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('· ROYAL VILLAGE POST ·', L.cx, by + 24);
  // pockets
  for (let y = 0; y < round.rows; y++) {
    for (let x = 0; x < round.cols; x++) {
      const px = L.ox + x * L.cell, py = L.oy + y * L.cell;
      ctx.fillStyle = (x + y) % 2 ? 'rgba(60,36,18,0.55)' : 'rgba(74,45,23,0.55)';
      rr(px + 2, py + 2, L.cell - 4, L.cell - 4, 8); ctx.fill();
      const inner = ctx.createLinearGradient(px, py, px, py + L.cell);
      inner.addColorStop(0, 'rgba(16,8,3,0.42)');
      inner.addColorStop(0.3, 'rgba(16,8,3,0)');
      inner.addColorStop(1, 'rgba(255,220,170,0.10)');
      ctx.fillStyle = inner;
      rr(px + 2, py + 2, L.cell - 4, L.cell - 4, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(253,232,190,0.28)'; ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      rr(px + 6, py + 6, L.cell - 12, L.cell - 12, 6); ctx.stroke();
      ctx.setLineDash([]);
      if (y === 0 && round.n >= 4) {
        // wet sheen on the rim: rain is coming, though the rule is sealed
        const sheen = ctx.createLinearGradient(px, py, px, py + L.cell * 0.62);
        sheen.addColorStop(0, 'rgba(176,205,232,0.42)');
        sheen.addColorStop(1, 'rgba(176,205,232,0)');
        ctx.fillStyle = sheen;
        rr(px + 2, py + 2, L.cell - 4, L.cell * 0.62, 8); ctx.fill();
        ctx.fillStyle = 'rgba(214,233,248,0.85)';
        for (let d = 0; d < 3; d++) {
          const dx = px + L.cell * (0.24 + d * 0.26)
            + Math.sin(t * 1.7 + x * 2.1 + d * 1.3) * 1.6;
          ctx.beginPath();
          ctx.ellipse(dx, py + 9 + (d % 2) * 5, 2.6, 3.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  if (round.n >= 4) {
    ctx.font = 'italic bold 12.5px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(196,220,242,0.95)';
    ctx.fillText(round.rules.rain
      ? '~ wedge the rim ~' : '~ the wet rim ~',
    L.ox + L.gw, L.oy - 9);
  }
  // centre divider: the two halves of the beam
  ctx.strokeStyle = 'rgba(243,217,139,0.9)'; ctx.lineWidth = 3;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(L.ox + L.gw / 2, L.oy - 6);
  ctx.lineTo(L.ox + L.gw / 2, L.oy + L.gh + 6);
  ctx.stroke();
  ctx.setLineDash([]);
  // placed parcels (sliding ones ease from where they were)
  const nowMs = performance.now();
  run.placed.forEach((pl, id) => {
    if (!pl) return;
    let off = null;
    const slide = slides.get(id);
    if (slide) {
      const k = Math.min(1, (nowMs - slide.start) / 380);
      const ease = 1 - (1 - k) * (1 - k);
      off = { x: slide.dx * (1 - ease), y: slide.dy * (1 - ease) };
      if (k >= 1) slides.delete(id);
    }
    const cells = cellsAt(round.parcels[id], pl.rot, pl.x, pl.y);
    const landed = landedAt.get(id);
    const sq = landed ? Math.min(1, (nowMs - landed) / 200) : 1;
    if (sq < 1 && !settings.flash) {
      const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
      const ccx = L.ox + (Math.min(...xs) + Math.max(...xs) + 1) / 2 * L.cell;
      const ccy = L.oy + (Math.max(...ys) + 1) * L.cell;
      const k = Math.sin(sq * Math.PI) * 0.045;
      ctx.save();
      ctx.translate(ccx, ccy); ctx.scale(1 + k, 1 - k); ctx.translate(-ccx, -ccy);
      drawParcelCells(cells, round.parcels[id], L, 1, null, off);
      ctx.restore();
    } else {
      drawParcelCells(cells, round.parcels[id], L, 1, null, off);
    }
    // wedged-rim tell: brass ticks when wedged, a drip when the
    // rain can take it — the rule readable on the parcel itself
    if (round.rules.rain && cells.some((c) => c[1] === 0)) {
      const xs = cells.map((c) => c[0]);
      const tx = L.ox + (Math.min(...xs) + Math.max(...xs) + 1) / 2 * L.cell;
      if (isWedged(run, id)) {
        ctx.strokeStyle = '#f3d98b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        for (const sgn of [-1, 1]) {
          const ex = tx + sgn * (Math.max(...xs) - Math.min(...xs) + 1) * L.cell / 2;
          ctx.beginPath();
          ctx.moveTo(ex - sgn * 9, L.oy + 4); ctx.lineTo(ex - sgn * 2, L.oy + 4);
          ctx.lineTo(ex - sgn * 2, L.oy + 13);
          ctx.stroke();
        }
      } else {
        const bob = Math.sin(t * 3.2 + id) * 2;
        ctx.fillStyle = 'rgba(176,205,232,0.95)';
        ctx.beginPath();
        ctx.moveTo(tx, L.oy - 12 + bob);
        ctx.quadraticCurveTo(tx + 5, L.oy - 3 + bob, tx, L.oy + 1 + bob);
        ctx.quadraticCurveTo(tx - 5, L.oy - 3 + bob, tx, L.oy - 12 + bob);
        ctx.fill();
        ctx.strokeStyle = '#5d7ea6'; ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
  });
  // rain streaks over the satchel when the rain binds
  if (round.rules.rain) {
    ctx.strokeStyle = 'rgba(196,220,242,0.55)';
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 46; i++) {
      const rx = L.ox - 30 + ((i * 173) % Math.max(60, L.gw + 60));
      const fall = (t * 340 + i * 97) % (L.gh + 130);
      const ry = L.oy - 96 + fall;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3.5, ry + 13);
    }
    ctx.stroke();
  }
  // ghost preview (where it would land — never where it should)
  if (held && screen === 'play' && run.status === 'packing') {
    const a = anchorFor(cursor.x, cursor.y);
    const p = round.parcels[held.id];
    const cells = cellsAt(p, held.rot, a.x, a.y);
    const grid = occupancy(run, held.id);
    const bad = cells.some(([x, y]) => x < 0 || y < 0 || x >= round.cols
      || y >= round.rows || grid.has(x + ',' + y))
      || !!crushConflict(run, held.id, held.rot, a.x, a.y)
      || (round.rules.delivery
        && !!deliveryConflict(run, held.id, held.rot, a.x, a.y));
    drawParcelCells(cells, p, L, 0.62, bad ? 'bad' : 'ok');
    // brass anchor dot: the pocket under the cursor takes this cell
    const [ax, ay] = cells[0];
    ctx.fillStyle = '#b08d4f';
    ctx.beginPath();
    ctx.arc(L.ox + (ax + 0.5) * L.cell, L.oy + (ay + 0.5) * L.cell,
      Math.max(5, L.cell * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4e3a12'; ctx.lineWidth = 2; ctx.stroke();
  }
  // keyboard cursor
  if (screen === 'play') {
    ctx.strokeStyle = 'rgba(253,243,218,0.9)'; ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    rr(L.ox + cursor.x * L.cell + 1, L.oy + cursor.y * L.cell + 1,
      L.cell - 2, L.cell - 2, 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawBeam(L);
}

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const t = (now - startedAt) / 1000;
  ctx.save();
  if (trauma > 0.001 && !settings.shake) {
    const s = trauma * trauma * 13;
    ctx.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
    trauma = Math.max(0, trauma - dt * 1.7);
  }
  if (!leatherPat) {
    leatherPat = ctx.createPattern(leatherGrain, 'repeat');
    kraftPat = ctx.createPattern(kraftGrain, 'repeat');
  }
  drawBackdrop(t);
  if (screen !== 'menu' && run) {
    // warm table light over the lower scene so the satchel reads
    ctx.fillStyle = 'rgba(43,32,22,0.20)';
    ctx.fillRect(0, 0, W, H);
    drawSatchel(layout(), t);
  }
  // particles
  particles = particles.filter((p) => (p.age += dt) < p.life);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const vig = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.42, W / 2, H * 0.52, H * 0.95);
  vig.addColorStop(0, 'rgba(18,20,38,0)');
  vig.addColorStop(1, 'rgba(18,20,38,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------------- boot + test hook ---------------- */
renderMenu();
const levelParam = Number(params.get('level'));
if (levelParam >= 1 && levelParam <= ROUNDS.length) startRound(levelParam);

window.__satchel = {
  version: VERSION,
  state: () => ({
    screen,
    level: run ? run.round.n : null,
    moves: run ? run.moves : 0,
    status: run ? run.status : null,
    rank: run ? run.rank : null,
    packed: run ? packedCount(run) : 0,
    total: run ? run.round.parcels.length : 0,
    held: held ? held.id : null,
    balance: run ? balance(run) : null,
    rules: run ? { ...run.round.rules } : null,
    events: lastEvents.map((e) => ({ kind: e.kind, id: e.id, moved: e.moved })),
  }),
  start: (n) => startRound(n),
  layout: () => layout(),
};
