// Game shell: screens, the fixed-step loop, the night-shift clock and saved progress.
import './style.css';
import { Sim, initPhysics, STEP } from './sim/sim.js';
import { LEVELS, loadLevel } from './levels/index.js';
import { View } from './render/view.js';
import { buildIntro, buildSelect, INTRO_LENGTH } from './render/intro.js';
import { PROFILES, profileFor } from './sim/profiles.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { createTuner } from './tune.js';

const $ = (sel) => document.querySelector(sel);
const SAVE = 'cone-alone-v1';
const SHIFT_SECONDS_PER_MINUTE = 1.5; // 6 PM to midnight is nine minutes of play

const save = (() => {
  const fresh = { unlocked: 0, seconds: 0, tapes: {}, luck: false, cone: 'classic' };
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(SAVE)) }; } catch { return fresh; }
})();
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* private mode */ } };

const clockText = (seconds) => {
  const total = 18 * 60 + Math.floor(seconds / SHIFT_SECONDS_PER_MINUTE);
  const h = Math.floor(total / 60) % 24, m = total % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

try {
  await initPhysics();
} catch (error) {
  document.body.textContent = `Cone Alone could not start its physics engine (WebAssembly). ${error.message}`;
  throw error;
}
const canvas = $('#game');
const view = new View(canvas);
const audio = new Audio();

let mode = 'title';
let sim = null;
let index = 0;
let intro = null;
let select = null;
let leaveChoose = null; // what Back does on the cone select
let introT = 0;
let hintTimer = 0;
let toastTimer = 0;

const show = (id) => {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id);
  $('#hud').classList.toggle('on', !id || id === 'pause');
  // A hidden button must not keep focus, or it swallows the hop key.
  if (id) {
    $(`#${id} button`)?.focus();
    input.unlock(); // menus need the cursor
  } else {
    document.activeElement?.blur();
    if (!tuner.open) input.lock();
  }
};

function toast(text, seconds = 2.2) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('on');
  toastTimer = seconds;
}

const TOUCH_WORDS = [['WASD or the arrows', 'the stick'], ['hold W', 'push the stick forward'], ['SPACE', 'Hop'], ['Press C', 'Tap Flop'], ['Press E', 'Tap Ding']];

function hint(message) {
  const text = document.body.classList.contains('touch')
    ? TOUCH_WORDS.reduce((t, [key, button]) => t.replaceAll(key, button), message)
    : message;
  $('#hint').textContent = text;
  $('#hint').classList.add('on');
  hintTimer = 4 + text.length * 0.05;
}

function startLevel(i) {
  sim?.dispose();
  index = i;
  sim = new Sim(loadLevel(i), { cone: save.cone });
  view.load(sim);
  audio.setSong(sim.level.sky);
  mode = 'playing';
  show('');
  $('#district').textContent = `${i + 1}/5 · ${sim.level.title}`;
  $('#card h2').textContent = sim.level.title;
  $('#card p').textContent = sim.level.subtitle;
  $('#card').classList.remove('on');
  void $('#card').offsetWidth; // restart the CSS animation
  $('#card').classList.add('on');
  $('#hint').classList.remove('on');
}

function startIntro() {
  sim?.dispose();
  sim = null;
  intro = buildIntro(view, save.cone);
  introT = 0;
  mode = 'intro';
  audio.setSong('golden');
  show('intro');
}

function title() {
  mode = 'title';
  intro = buildIntro(view, save.cone);
  intro.update(0);
  show('title');
  const list = $('#districts');
  list.replaceChildren(...LEVELS.map((level, i) => {
    const b = document.createElement('button');
    const got = save.tapes[level.id] || 0;
    b.textContent = `${i + 1}. ${level.title}${got ? ` · ${got}/3` : ''}`;
    b.disabled = i > save.unlocked;
    b.onclick = () => { audio.start(); startLevel(i); };
    return b;
  }));
  $('#continue').hidden = save.unlocked === 0;
  $('#cone').textContent = `Cone: ${profileFor(save.cone).name}`;
}

/** Pick a cone, then carry on with `then`. */
function chooseCone(then) {
  mode = 'choose';
  leaveChoose = title;
  select = buildSelect(view, Object.keys(PROFILES));
  const current = profileFor(save.cone).id;
  const cards = Object.values(PROFILES).map((profile) => {
    const b = document.createElement('button');
    b.className = profile.id === current ? 'card chosen' : 'card';
    b.dataset.cone = profile.id;
    const name = document.createElement('b'), blurb = document.createElement('span');
    name.textContent = profile.name;
    blurb.textContent = profile.blurb;
    b.append(name, blurb);
    b.onfocus = b.onpointerenter = () => select.highlight(profile.id);
    b.onclick = () => { audio.start(); save.cone = profile.id; persist(); then(); };
    return b;
  });
  $('#cones').replaceChildren(...cards);
  select.highlight(current);
  show('choose');
  cards.find((b) => b.dataset.cone === current).focus();
}

function complete() {
  const level = sim.level;
  const got = sim.tapes.filter((t) => t.got).length;
  save.tapes[level.id] = Math.max(save.tapes[level.id] || 0, got);
  if (index === LEVELS.length - 1) return ending();
  save.unlocked = Math.max(save.unlocked, index + 1);
  persist();
  mode = 'complete';
  $('#complete h2').textContent = `${level.title}: cleared`;
  $('#complete p').textContent = `It is now ${clockText(save.seconds)}. Reflective tape: ${got}/3. Next: ${LEVELS[index + 1].title}.`;
  show('complete');
}

function ending() {
  mode = 'ending';
  view.lookAhead = 0; // keep the cone above the closing text
  const tapes = Object.values(save.tapes).reduce((a, b) => a + b, 0);
  const onTime = save.seconds <= 360 * SHIFT_SECONDS_PER_MINUTE;
  $('#ending h2').textContent = onTime ? 'Back where you belong.' : 'They waited for you.';
  $('#ending p').textContent = onTime
    ? `You rejoined the line at ${clockText(save.seconds)}, before the shift ended.`
    : `The shift ran over: it is ${clockText(save.seconds)}. Nobody packed up. One space was still empty.`;
  $('#stats').textContent = `Reflective tape ${tapes}/15${save.luck ? ' · Pure Luck: rode the bus upright' : ''}`;
  persist();
  show('ending');
}

function pause(on = mode === 'playing') {
  if (on && mode === 'playing') { mode = 'paused'; show('pause'); }
  else if (!on && mode === 'paused') { mode = 'playing'; show(''); }
}

function toggleMute() {
  audio.setMuted(!audio.muted);
  $('#mute').textContent = audio.muted ? 'Sound: off' : 'Sound: on';
}

const tuner = createTuner($('#tune'), (open) => {
  if (open) input.unlock();
  else if (mode === 'playing') input.lock();
});
const input = new Input(canvas, { onPause: (on = mode === 'playing') => pause(on), onMute: toggleMute, onTune: () => tuner.toggle() });

// Progress is only wiped once a cone is picked, so backing out costs nothing.
$('#new').onclick = () => { audio.start(); chooseCone(() => { Object.assign(save, { seconds: 0, tapes: {}, luck: false }); persist(); startIntro(); }); };
$('#cone').onclick = () => chooseCone(title);
$('#back').onclick = () => leaveChoose();
$('#continue').onclick = () => { audio.start(); startLevel(save.unlocked); };
$('#skip').onclick = () => startLevel(0);
$('#next').onclick = () => startLevel(index + 1);
$('#again').onclick = () => startLevel(index);
$('#resume').onclick = () => pause(false);
$('#restart').onclick = () => startLevel(index);
$('#quit').onclick = title;
$('#home').onclick = title;
$('#mute').onclick = toggleMute;
$('#tuning').onclick = () => { tuner.toggle(true); pause(false); };
addEventListener('keydown', (e) => {
  if (mode === 'intro' && (e.code === 'Enter' || e.code === 'Escape')) startLevel(0);
  else if (mode === 'choose' && e.code === 'Escape') leaveChoose();
});
addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

const MESSAGES = {
  perfect: 'Perfect bounce!', splash: 'Sploosh. You float poorly.', caught: 'Returned to Lost Property.',
  checkpoint: 'Checkpoint', halt: 'Traffic halted. You are very official.', pigeon: 'Pigeon secured. Hold SPACE to glide.',
  pigeonLeft: 'The pigeon has filed a complaint and left.', stack: 'Disguise on: a proper bit of roadworks.',
  board: 'Shredding.', tape: 'Reflective tape!',
};

function handle(e) {
  audio.event(e);
  view.onEvent(e);
  if (e.type === 'hint') hint(e.text);
  else if (e.type === 'goal') complete();
  else if (e.type === 'pureluck') { save.luck = true; persist(); toast('PURE LUCK: upright on a moving bus!', 3.5); }
  else if (MESSAGES[e.type]) toast(MESSAGES[e.type]);
}

let last = performance.now();
let acc = 0;
let clock = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  clock += dt;
  input.looking = mode === 'playing' && !tuner.open;

  if (mode === 'playing') {
    const look = input.takeLook();
    view.yaw -= look.x;
    view.pitch = Math.max(0.08, Math.min(1.2, view.pitch + look.y));
    const controls = input.read(view.yaw);
    acc += dt;
    while (acc >= STEP && mode === 'playing') {
      view.remember();
      sim.step(controls);
      save.seconds += STEP;
      acc -= STEP;
      input.consume();
      for (const e of sim.drainEvents()) handle(e);
    }
    const cone = sim.cone, v = cone.vel;
    audio.motion(Math.hypot(v.x, v.z), cone.grounded, cone.upright);
    view.alpha = acc / STEP;
    view.update(dt, clock);
    updateHud(cone);
  } else {
    acc = 0;
    audio.motion(0, false, true);
    input.takeLook();
    input.read(0); // keeps the gamepad start button responsive
    input.consume();
    if (mode === 'choose') select.update(clock);
    if (mode === 'intro') {
      introT += dt;
      intro.update(introT);
      $('#caption').textContent = intro.caption(introT);
      if (introT > INTRO_LENGTH) startLevel(0);
    }
  }
  if ((hintTimer -= dt) <= 0) $('#hint').classList.remove('on');
  if ((toastTimer -= dt) <= 0) $('#toast').classList.remove('on');
  view.render();
  requestAnimationFrame(frame);
}

function updateHud(cone) {
  $('#clock').textContent = clockText(save.seconds);
  $('#tapes').textContent = `Tape ${sim.tapes.filter((t) => t.got).length}/3`;
  $('#charge').style.opacity = cone.charging ? 1 : 0;
  $('#charge i').style.width = `${cone.charge * 100}%`;
  const status = [];
  if (cone.still) status.push('Standing officially');
  if (sim.glide > 0) status.push(`Pigeon ${sim.glide.toFixed(1)}s`);
  if (sim.stacks) status.push('Disguised');
  const halt = Math.max(0, ...Object.values(sim.halts));
  if (halt > 0) status.push(`Traffic held ${Math.ceil(halt)}s`);
  if (sim.level.winds?.some((w) => w.warning)) status.push('GUST COMING');
  if (cone.upY < 0.5 && cone.grounded) status.push('SPACE to stand up');
  $('#status').textContent = status.join(' · ');
}

title();
requestAnimationFrame(frame);

// Handle for the browser tests and for poking at the game from the console.
window.__coneAlone = { get sim() { return sim; }, get mode() { return mode; }, view, startLevel };
