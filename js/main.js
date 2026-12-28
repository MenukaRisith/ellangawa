import { TANKS, KINDS, GUARDS, YEAR } from './data.js';
import { route, fillAt, harvest, farmer, FAMILIES } from './logic.js';
import { smoothScroll } from './scroll.js';

const $ = id => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const press = (buttons, chosen) => buttons.forEach(b => b.setAttribute('aria-pressed', b === chosen));

let stage = null;                  // stays null when the browser has no WebGL
let poured = false;                // the visitor pressed "Let it rain"
let guards = { trees: 1, reeds: 1, ridge: 1, interceptor: 1 };
let season = YEAR[2];

/* Tanks */
let tank = null;
const tankButtons = TANKS.map(t => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = t.name; b.dataset.kind = t.kind;
  b.addEventListener('click', () => chooseTank(t));
  $('tank-list').append(b);
  return b;
});
const labels = TANKS.map(t => {
  const b = document.createElement('button');
  b.type = 'button'; b.tabIndex = -1; b.classList.toggle('low', t.id === 'mahaborupan' || t.id === 'udakadawala');
  b.innerHTML = `<span>${t.name.replace(' wewa', '').replace(' mahawewa', '')}</span>`;
  b.addEventListener('click', () => chooseTank(t));
  $('labels').append(b);
  return b;
});

function chooseTank(t) {
  tank = t;
  const i = TANKS.indexOf(t), [kind, local] = KINDS[t.kind];
  press(tankButtons, tankButtons[i]);
  const path = route(t.id).map(r => r.id);
  labels.forEach((b, n) => { b.classList.toggle('on', n === i); b.classList.toggle('next', path.includes(TANKS[n].id)); });
  const numbers = t.capacity ? `<dl>
      <div><dt>Holds</dt><dd>${Math.round(t.capacity * 10)}<small>million litres</small></dd></div>
      <div><dt>Waters</dt><dd>${t.paddy}<small>hectares of rice</small></dd></div>
      <div><dt>Serves</dt><dd>${t.farmers}<small>farmers</small></dd></div></dl>` : '';
  $('tank-facts').innerHTML = `<h3>${t.name}</h3><p class="kind">${kind} <i>${local}</i></p>${numbers}<p>${t.note}</p>
    <p class="path">Its water goes on to ${route(t.id).map(r => r.name.replace(' wewa', '').replace(' mahawewa', '')).join(', then ')}.</p>`;
  stage?.choose(t.id);
}

/* Guards */
const guardButtons = all('[data-guard]');
for (const b of guardButtons) b.addEventListener('click', () => {
  const key = b.dataset.guard, on = !guards[key];
  guards[key] = +on;
  b.setAttribute('aria-pressed', on);
  $('guard-note').textContent = GUARDS[key][on ? 'on' : 'off'];
  arrange();
});

/* Year */
const seasonButtons = YEAR.map(s => {
  const b = document.createElement('button');
  b.type = 'button'; b.innerHTML = `<b>${s.label}</b><span>${s.months}</span>`;
  b.addEventListener('click', () => chooseSeason(s));
  $('seasons').append(b);
  return b;
});
function chooseSeason(s) {
  season = s;
  press(seasonButtons, seasonButtons[YEAR.indexOf(s)]);
  $('season-text').innerHTML = `<h3>${s.title}</h3><p>${s.text}</p><p>${s.extra}</p>`;
  arrange();
}

/* Sharing a dry field */
let shared = false;
const shareButtons = all('[data-share]');
const plots = Array.from({ length: FAMILIES ** 2 }, () => $('plots').appendChild(document.createElement('i')));
const families = Array.from({ length: FAMILIES }, (_, i) => {
  const li = document.createElement('li');
  li.style.setProperty('--f', `var(--family-${i})`);
  li.innerHTML = `<span>Family ${i + 1}</span><i></i><b></b>`;
  return $('families').appendChild(li);
});
function drawField() {
  const wet = +$('wet').value, result = harvest(wet, shared), without = result.filter(n => !n).length;
  $('wet-out').textContent = wet;
  plots.forEach((plot, i) => {
    const row = Math.floor(i / FAMILIES), column = i % FAMILIES, who = farmer(row, column, wet, shared);
    plot.className = who < 0 ? 'parched' : '';
    plot.style.setProperty('--f', `var(--family-${who < 0 ? row : who})`);
    plot.style.setProperty('--wait', `${(row + column) * 22}ms`);
  });
  families.forEach((li, i) => {
    li.classList.toggle('none', !result[i]);
    li.style.setProperty('--n', result[i] / FAMILIES);
    li.lastChild.textContent = result[i] ? `${result[i]} plot${result[i] > 1 ? 's' : ''}` : 'no crop';
  });
  $('share-note').textContent = without
    ? `${without} ${without > 1 ? 'families get' : 'family gets'} nothing this season, because their rows are too far from the water.`
    : wet === FAMILIES ? 'Water reaches the whole field, so nobody goes without.'
      : `Every family grows ${wet} plot${wet > 1 ? 's' : ''}. The harvest is no bigger, but nobody goes without.`;
}
$('wet').addEventListener('input', drawField);
for (const b of shareButtons) b.addEventListener('click', () => { shared = b.dataset.share === 'yes'; press(shareButtons, b); drawField(); });

/* Rain in the first screen */
$('pour').addEventListener('click', () => {
  poured = !poured;
  $('pour').textContent = poured ? 'Bring back the dry season' : 'Let it rain';
  arrange();
});

/* Menu */
const menu = document.querySelector('.menu');
const openMenu = open => { menu.setAttribute('aria-expanded', open); document.body.classList.toggle('menu-open', open); };
menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));
$('chain').addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { openMenu(false); menu.focus(); } });

/* Which part of the page is on screen decides the camera and the state of the model */
const mix = (a, b, k) => a + (b - a) * k;
const rainAt = s => s.id === 'top' ? +poured : Math.max(+poured, +(s.dataset.rain ?? 1));
const scenes = all('[data-shot]').map(el => ({ el, say: el.matches('.step') && el.querySelector('.say') }));
const chapters = all('#chain a[href^="#"]').map(link => ({ link, el: document.querySelector(link.hash) }));
let scene = scenes[0], visible = true, footTop = Infinity, dryShown = -1;

/** Page positions are read once, here, so that scrolling never has to ask for the layout. */
function measure() {
  const y = scrollY;
  for (const s of [...scenes, ...chapters]) {
    const r = s.el.getBoundingClientRect();
    s.top = r.top + y; s.bottom = r.bottom + y;
    if (s.say) s.words = s.top + s.say.offsetTop - s.el.offsetTop + s.say.offsetHeight / 2;
  }
  footTop = document.querySelector('.foot').getBoundingClientRect().top + y;
  arrange();
}

function arrange() {
  const y = scrollY, middle = y + innerHeight * .55;
  scene = scenes.find(s => s.top <= middle && s.bottom > middle) ?? scene;
  visible = footTop > y;
  for (const s of scenes) if (s.say) {       // words fade with the distance from their resting place
    const rest = innerWidth < 900 ? .74 : .53, away = calm.matches ? 0 : (s.words - y) / innerHeight - rest;
    s.say.style.opacity = Math.min(1, Math.max(0, (.72 - Math.abs(away)) / .34)).toFixed(3);
  }
  for (const { link, top, bottom } of chapters) {
    link.style.setProperty('--full', Math.min(1, Math.max(0, (middle - top) / (bottom - top))).toFixed(3));
    if (top <= middle && bottom > middle) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  }

  // Around the line between two scenes the camera is on its way from one to the other
  const n = scenes.indexOf(scene), zone = innerHeight;
  const near = (middle - scene.top < scene.bottom - middle && n > 0) || n === scenes.length - 1 ? n - 1 : n;
  let k = Math.min(1, Math.max(0, (middle - scenes[near].bottom) / zone + .5));
  k = k * k * (3 - 2 * k);
  const first = scenes[near].el, second = scenes[near + 1].el;

  const id = scene.el.closest('section').id, lost = scene.el.dataset.lost?.split(' ');
  const state = id === 'year' ? season : id === 'share' ? { water: .25, dry: .9, crop: .3 } : { water: .95, dry: 0, crop: .75 };
  const rain = mix(rainAt(first), rainAt(second), k);
  const dry = id === 'top' || id === 'rain' ? 1 - rain : state.dry;
  const step = Math.round(dry * 20) * 5;      // the colour eases between these steps in CSS
  if (step !== dryShown) document.body.style.setProperty('--dry', `${dryShown = step}%`);
  document.body.dataset.scene = id;
  if (!stage) return;
  stage.aim(first.dataset.shot, second.dataset.shot, k);
  stage.choose(id === 'tanks' ? tank?.id : null);
  const whole = { trees: 1, reeds: 1, ridge: 1, interceptor: 1 };
  const parts = lost ? Object.fromEntries(Object.keys(whole).map(g => [g, +!lost.includes(g)])) : id === 'guards' ? guards : whole;
  Object.assign(stage.target, parts, { rain, water: state.water, dry: state.dry, crop: state.crop });
  wake();
}

/* Draw loop: runs only while the model can be seen, and rests when nothing moves */
let running = false, before = 0, filled = 0;
function wake() {
  if (running || !visible || document.hidden) return;
  running = true; before = performance.now();
  requestAnimationFrame(frame);
}
function frame(at) {
  const seconds = Math.min(.05, (at - before) / 1000); before = at;
  // Rain falls for as long as the tanks are still filling
  stage.target.falling = stage.target.rain - stage.now.rain > .02 ? 1 : 0;
  const moving = stage.step(seconds);
  stage.draw();
  const full = TANKS.filter(t => fillAt(t.id, stage.now.rain) > .97).length;
  if (full !== filled) $('filled').textContent = filled = full;
  if (scene.el.id === 'tanks') labels.forEach((b, i) => {
    const p = stage.locate(TANKS[i].id);
    b.style.transform = `translate(${p.x}px, ${p.y}px)`;
  });
  if (moving && visible && !document.hidden) requestAnimationFrame(frame); else running = false;
}

chooseTank(TANKS.find(t => t.id === 'palugaswewa'));
chooseSeason(YEAR[2]);
drawField();
measure();
smoothScroll(calm);
addEventListener('scroll', arrange, { passive: true });
addEventListener('resize', () => { stage?.resize(); measure(); });
new ResizeObserver(measure).observe($('main'));
document.addEventListener('visibilitychange', wake);
addEventListener('pointermove', e => {
  if (stage && e.pointerType === 'mouse') Object.assign(stage.pointer, { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 });
}, { passive: true });
calm.addEventListener('change', arrange);

try {
  const { createStage } = await import('./stage.js');
  stage = createStage($('stage'), calm);
  stage.resize();
  document.body.classList.add('ready');
  arrange();
  stage.arrive(1.5);
} catch (error) {
  console.warn('The 3D model could not start.', error);
  document.body.classList.add('flat');
}

/* The chain drawn in the footer fills once it is seen */
new IntersectionObserver(([entry], watch) => {
  if (entry.isIntersecting) { entry.target.classList.add('full'); watch.disconnect(); }
}, { threshold: .4 }).observe($('profile'));
