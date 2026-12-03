import '@fontsource/press-start-2p';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/700.css';
import './style.css';

import { artCanvas, downloadCanvas, rarityCard, slug, TIER_COLORS } from './card';
import {
  ACHIEVEMENTS, applyRoll, checkAchievements, levelFor, loadState, LUCK_MAX, luckDraws, roll, saveState,
  type SavedCreature,
} from './game';
import { paintGrid, renderGrid, SPECIES, speciesName, type SpeciesId } from './render';
import { randomSeed } from './rng';
import {
  formatOdds, formatPercent, generate, seedFromDna, tierIndex, TIERS, traitChance, TRAIT_LABELS, TRAIT_ORDER,
  type Creature,
} from './traits';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const state = loadState();
let current: Creature;
let species: SpeciesId = state.species;
let busy = false;

const art = $<HTMLCanvasElement>('art');
const actx = art.getContext('2d')!;
actx.imageSmoothingEnabled = false;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- rendering ----------

function drawArt(c: Creature, sp = species) {
  paintGrid(actx, renderGrid(c, sp), 0, 0, art.width);
}

function showCreature(c: Creature) {
  current = c;
  drawArt(c);
  const card = $('card');
  card.dataset.tier = c.tier;
  card.style.setProperty('--tier', TIER_COLORS[c.tier]);
  $('name').textContent = c.name;
  $('serial').textContent = c.serial;
  $('tier').textContent = c.tier;
  $('odds').textContent = formatOdds(c.chance);

  const ul = $('traits');
  ul.innerHTML = '';
  for (const k of TRAIT_ORDER) {
    const opt = c.traits[k];
    const p = traitChance(k, opt);
    const r = p < 0.01 ? 4 : p < 0.03 ? 3 : p < 0.07 ? 2 : p < 0.12 ? 1 : 0;
    const li = document.createElement('li');
    li.className = 'r' + r;
    li.innerHTML = `<span class="k">${TRAIT_LABELS[k]}</span><span class="v"></span><span class="p">${formatPercent(p)}</span>`;
    li.querySelector('.v')!.textContent = opt.name;
    ul.appendChild(li);
  }
  updateSaveButton();
  history.replaceState(null, '', `#${c.dna}-${species}`);
}

function updateSaveButton() {
  const saved = state.collection.some((s) => s.dna === current.dna && s.species === species);
  const b = $('save');
  b.textContent = saved ? '♥ Saved' : '♡ Save';
  b.classList.toggle('on', saved);
}

function renderHud() {
  const lv = levelFor(state.xp);
  $('level').textContent = String(lv.level);
  $('xpFill').style.width = `${Math.round(lv.progress * 100)}%`;
  $('xpText').textContent = `${lv.toNext} xp to next`;
  $('rolls').textContent = state.rolls.toLocaleString();
  const best = state.bestDna ? generate(parseInt(state.bestDna, 16)) : null;
  const bestEl = $('best');
  bestEl.textContent = best ? best.tier : '—';
  bestEl.style.color = best ? TIER_COLORS[best.tier] : '';

  const luckPct = Math.min(1, state.luck / LUCK_MAX);
  $('luckFill').style.width = `${luckPct * 100}%`;
  const draws = luckDraws(state.luck);
  $('luckText').textContent =
    state.luck >= LUCK_MAX ? 'FULL: next roll is Epic+ guaranteed' : `${state.luck}/${LUCK_MAX}${draws > 1 ? ` · best of ${draws} draws` : ''}`;
  document.querySelector('.luck')!.classList.toggle('full', state.luck >= LUCK_MAX);

  const dex = $('dex');
  dex.innerHTML = '';
  for (const t of TIERS) {
    const li = document.createElement('li');
    li.style.setProperty('--c', TIER_COLORS[t]);
    li.className = state.tierCounts[t] ? '' : 'zero';
    li.innerHTML = `${t}<b>${state.tierCounts[t]}</b>`;
    dex.appendChild(li);
  }

  const ach = $('ach');
  ach.innerHTML = '';
  for (const a of ACHIEVEMENTS) {
    const got = state.achievements.includes(a.id);
    const li = document.createElement('li');
    li.className = got ? 'got' : 'locked';
    li.textContent = a.icon;
    li.title = `${a.name}: ${a.desc}${got ? ' ✓' : ''}`;
    ach.appendChild(li);
  }
  $('achCount').textContent = `${state.achievements.length}/${ACHIEVEMENTS.length}`;
}

function renderSpecies() {
  const wrap = $('species');
  wrap.innerHTML = '';
  for (const s of SPECIES) {
    const b = document.createElement('button');
    b.className = 'sp';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s.id === species));
    b.innerHTML = `<span class="emo">${s.emoji}</span>${s.name}`;
    b.onclick = () => setSpecies(s.id);
    wrap.appendChild(b);
  }
}

function setSpecies(id: SpeciesId) {
  species = id;
  state.species = id;
  if (!state.speciesSeen.includes(id)) state.speciesSeen.push(id);
  checkAchievements(state).forEach((a) => toast(`${a.icon} Achievement: ${a.name}`));
  saveState(state);
  renderSpecies();
  renderHud();
  showCreature(current);
}

// ---------- collection ----------

function renderCollection() {
  const wrap = $('collection');
  wrap.innerHTML = '';
  const sort = $<HTMLSelectElement>('sort').value;
  const items = state.collection
    .map((s) => ({ s, c: generate(parseInt(s.dna, 16)) }))
    .sort((a, b) => (sort === 'rare' ? b.c.score - a.c.score : b.s.savedAt - a.s.savedAt));
  for (const { s, c } of items) {
    const btn = document.createElement('div');
    btn.className = 'thumb';
    btn.tabIndex = 0;
    btn.style.setProperty('--c', TIER_COLORS[c.tier]);
    btn.title = `${c.name} · ${c.tier} · ${speciesName(s.species)}`;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const ctx = cv.getContext('2d')!;
    paintGrid(ctx, renderGrid(c, s.species), 0, 0, 96);
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.style.color = TIER_COLORS[c.tier];
    meta.textContent = `${c.tier} · ${c.name}`;
    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '✕';
    del.setAttribute('aria-label', `Remove ${c.name}`);
    del.onclick = (e) => {
      e.stopPropagation();
      state.collection = state.collection.filter((x) => x !== s);
      saveState(state);
      renderCollection();
      updateSaveButton();
    };
    const open = () => {
      species = s.species;
      state.species = species;
      renderSpecies();
      showCreature(c);
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    btn.onclick = open;
    btn.onkeydown = (e) => { if (e.key === 'Enter') open(); };
    btn.append(cv, meta, del);
    wrap.appendChild(btn);
  }
  $('collCount').textContent = state.collection.length ? `(${state.collection.length})` : '';
  $('collEmpty').hidden = state.collection.length > 0;
}

function toggleSave() {
  const i = state.collection.findIndex((s) => s.dna === current.dna && s.species === species);
  if (i >= 0) state.collection.splice(i, 1);
  else {
    const entry: SavedCreature = { dna: current.dna, species, savedAt: Date.now() };
    state.collection.push(entry);
    toast(`♥ Saved ${current.name}`);
  }
  checkAchievements(state).forEach((a) => toast(`${a.icon} Achievement: ${a.name}`));
  saveState(state);
  renderCollection();
  renderHud();
  updateSaveButton();
}

// ---------- fx ----------

function toast(msg: string) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function confetti(n: number) {
  if (reduceMotion) return;
  const colors = ['#ff6b5c', '#ffd166', '#7ee8c7', '#5cb8ff', '#c77dff', '#fff8f0'];
  const rect = art.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'confetti';
    d.style.left = `${rect.left + Math.random() * rect.width}px`;
    d.style.top = `${rect.top - 10}px`;
    d.style.background = colors[i % colors.length];
    d.style.setProperty('--dx', `${(Math.random() - 0.5) * 300}px`);
    d.style.animationDuration = `${1.4 + Math.random() * 1.4}s`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3000);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function doRoll() {
  if (busy) return;
  busy = true;
  const btn = $<HTMLButtonElement>('roll');
  btn.disabled = true;

  const result = roll(state);

  if (!reduceMotion) {
    const wrap = document.querySelector('.art-wrap')!;
    wrap.classList.add('shuffling');
    const frames = 9;
    for (let i = 0; i < frames; i++) {
      drawArt(generate(randomSeed()));
      await sleep(45 + i * i * 2.2);
    }
    wrap.classList.remove('shuffling');
  }

  const res = applyRoll(state, result);
  saveState(state);
  showCreature(result);
  renderHud();

  const ti = tierIndex(result.tier);
  if (ti >= tierIndex('Rare')) {
    const rv = $('reveal');
    rv.textContent = result.tier.toUpperCase() + '!';
    rv.classList.remove('show');
    void rv.offsetWidth;
    rv.classList.add('show');
  }
  if (ti >= tierIndex('Epic')) {
    $('card').classList.remove('shake');
    void $('card').offsetWidth;
    $('card').classList.add('shake');
    confetti(ti >= tierIndex('Legendary') ? 120 : 50);
  }
  if (res.levelUp) toast(`⬆ Level ${res.levelUp}!`);
  res.newAchievements.forEach((a) => toast(`${a.icon} Achievement: ${a.name}`));
  if (res.newBest && state.rolls > 1 && ti >= tierIndex('Rare')) toast(`🏆 New personal best: ${formatOdds(result.chance)}`);

  btn.disabled = false;
  busy = false;
}

// ---------- wiring ----------

$('roll').onclick = doRoll;
$('save').onclick = toggleSave;
$('sort').onchange = renderCollection;
$('dlArt').onclick = () => downloadCanvas(artCanvas(current, species), `${slug(current.name)}-${species}-${current.dna}.png`);
$('dlCard').onclick = async () => downloadCanvas(await rarityCard(current, species), `${slug(current.name)}-${species}-${current.dna}-card.png`);
$('share').onclick = async () => {
  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    toast('🔗 Link copied');
  } catch {
    prompt('Copy this link:', url);
  }
};

const typing = (t: EventTarget | null) => ['INPUT', 'SELECT', 'TEXTAREA'].includes((t as HTMLElement)?.tagName);
// Space always rolls (buttons still activate with Enter), so it never toggles a focused button by accident.
document.addEventListener('keyup', (e) => { if (e.code === 'Space' && !typing(e.target)) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || typing(e.target)) return;
  e.preventDefault();
  if (e.repeat) return;
  $('roll').classList.add('pressed');
  setTimeout(() => $('roll').classList.remove('pressed'), 120);
  doRoll();
});

function fromHash(): Creature | null {
  const m = location.hash.match(/^#([0-9a-f]{1,8})(?:-(\w+))?$/i);
  if (!m) return null;
  const seed = seedFromDna(m[1]);
  if (seed === null) return null;
  const sp = SPECIES.find((s) => s.id === m[2]);
  if (sp) species = sp.id;
  return generate(seed);
}

window.addEventListener('hashchange', () => {
  const c = fromHash();
  if (c && c.dna !== current.dna) { renderSpecies(); showCreature(c); }
});

// boot
renderSpecies();
renderHud();
renderCollection();
showCreature(fromHash() ?? generate(randomSeed()));
renderSpecies();
