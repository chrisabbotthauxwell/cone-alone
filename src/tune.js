// Live sliders for the feel of the cone. Changed values are remembered in this browser.
import { TUNE } from './sim/cone.js';
import { LOOK } from './render/look.js';

const SAVE = 'cone-alone-tune';

const SLIDERS = [
  ['Top speed', TUNE, 'walkMax', 3, 6.5, 0.1],
  ['Starting speed', TUNE, 'walkMin', 1, 3, 0.1],
  ['Seconds to build momentum', TUNE, 'momentumTime', 0.4, 2.5, 0.1],
  ['Acceleration', TUNE, 'accel', 8, 40, 1],
  ['Braking', TUNE, 'brake', 5, 40, 1],
  ['Momentum lost doubling back', TUNE, 'reverseBleed', 0, 10, 0.5],
  ['Air control', TUNE, 'airAccel', 0, 16, 0.5],
  ['Tap hop', TUNE, 'hopMin', 3.5, 6.5, 0.1],
  ['Full hop', TUNE, 'hopMax', 6, 10, 0.1],
  ['Seconds to full coil', TUNE, 'chargeTime', 0.2, 0.9, 0.05],
  ['Slow-down while coiling', TUNE, 'coil', 0, 0.8, 0.05],
  ['Rolling speed', TUNE, 'rollSpeed', 1.5, 5, 0.1],
  ['Dragging speed', TUNE, 'dragSpeed', 0.6, 3.5, 0.1],
  ['Settling after the swing', TUNE, 'swingDamping', 0.1, 1, 0.05],
  ['Mouse sensitivity', LOOK, 'mouse', 0.3, 3, 0.1],
  ['Rolling circle size', TUNE, 'rollRadius', 1.1, 4, 0.1],
  ['Waddle', LOOK, 'waddle', 0, 0.3, 0.01],
  ['Camera distance', LOOK, 'camera', 3.5, 8, 0.1],
];

const defaults = Object.fromEntries(SLIDERS.map(([, target, key]) => [key, target[key]]));
const changed = () => Object.fromEntries(SLIDERS.filter(([, t, k]) => t[k] !== defaults[k]).map(([, t, k]) => [k, t[k]]));
const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(changed())); } catch { /* private mode */ } };

export function createTuner(panel, onToggle = () => {}, extra = []) {
  // Extra sliders go on top: they are what this build is here to try.
  SLIDERS.unshift(...extra);
  for (const [, target, key] of extra) defaults[key] = target[key];
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE)) || {};
    for (const [, target, key, min, max] of SLIDERS) {
      if (Number.isFinite(stored[key])) target[key] = Math.min(max, Math.max(min, stored[key]));
    }
  } catch { /* nothing saved */ }

  const list = panel.querySelector('.sliders');
  const output = panel.querySelector('textarea');
  const rows = SLIDERS.map(([label, target, key, min, max, step]) => {
    const row = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step });
    const value = document.createElement('b');
    const show = () => { input.value = target[key]; value.textContent = target[key]; };
    input.oninput = () => { target[key] = Number(input.value); value.textContent = target[key]; persist(); };
    input.onchange = () => input.blur(); // hand the arrow keys back to the cone
    row.append(label, value, input);
    list.append(row);
    show();
    return show;
  });

  const toggle = (on = !panel.classList.contains('on')) => {
    panel.classList.toggle('on', on);
    document.activeElement?.blur();
    onToggle(on);
  };
  panel.querySelector('.reset').onclick = () => {
    for (const [, target, key] of SLIDERS) target[key] = defaults[key];
    rows.forEach((show) => show());
    output.hidden = true;
    persist();
  };
  panel.querySelector('.copy').onclick = () => {
    const text = JSON.stringify(changed());
    output.hidden = false;
    output.value = text;
    output.select();
    navigator.clipboard?.writeText(text).catch(() => { /* the text box is the fallback */ });
  };
  panel.querySelector('.close').onclick = () => toggle(false);
  return { toggle, get open() { return panel.classList.contains('on'); } };
}
