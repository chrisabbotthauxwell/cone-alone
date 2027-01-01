// Browser smoke test: boots the built game, fails on any page error, and saves screenshots.
//   npm run build && node tools/shots.mjs [outDir] [districtNumber...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright'); }

const out = process.argv[2] || 'shots';
const only = process.argv.slice(3).map(Number);
mkdirSync(out, { recursive: true });

const SPOTS = [
  [[0, 0, 0], [0, 0, -15.5], [0, 0, -31.5], [0, 0, -38.2]],
  [[0, 0, -1], [0, 0, -15], [0, 0, -25], [0, 3.2, -50]],
  [[0, 0, -5], [0, 0, -24], [0, 0, -36], [0, 0, -54]],
  [[0, 0, -1], [0, 0, -20], [0, 3.3, -32], [0, 6.6, -43]],
  [[0, 0, -2], [0, 0, -20], [0, 1.5, -40], [0, 1.5, -66]],
];

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  const noise = m.text().includes('GL Driver Message');
  if (!noise && (m.type() === 'error' || m.type() === 'warning')) errors.push(m.text());
});
await page.goto(new URL('../dist/index.html', import.meta.url).href);
await page.waitForFunction(() => window.__coneAlone, null, { timeout: 60000 });
const snap = async (name, wait = 1200) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}.png` }); };

if (!only.length) {
  await snap('0-title');
  // The cone select: the pick is saved, shown on the title screen, and used in play.
  await page.click('#cone');
  await snap('0-choose');
  const cards = await page.locator('#cones .card').count();
  if (cards !== 3) errors.push(`the cone select offers ${cards} cones`);
  await page.keyboard.press('Escape');
  if (await page.evaluate(() => window.__coneAlone.mode) !== 'title') errors.push('Esc did not leave the cone select');
  await page.click('#cone');
  await page.click('[data-cone="safety"]');
  const label = await page.locator('#cone').textContent();
  if (label !== 'Cone: Safety') errors.push(`title shows "${label}" after picking the safety cone`);
  await page.click('#new');
  await page.click('[data-cone="safety"]');
  await snap('0-intro-a', 3800);
  await snap('0-intro-b', 2600);

  // A real keyboard drive: the cone has to move and hop.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await page.keyboard.down('w');
  await page.waitForTimeout(2500);
  await page.keyboard.up('w');
  const used = await page.evaluate(() => window.__coneAlone.sim.cone.profile.id);
  if (used !== 'safety') errors.push(`playing as ${used}, not the safety cone`);
  const z = await page.evaluate(() => window.__coneAlone.sim.cone.pos.z);
  if (!(z < -1.5)) errors.push(`keyboard did not move the cone (z=${z})`);
  await page.keyboard.down('Space');
  await page.waitForTimeout(700);
  await page.keyboard.up('Space');
  await snap('0-hop', 250);

  // The tuning panel opens, and a slider changes the live value.
  await page.keyboard.press('t');
  const speed = page.locator('#tune input').first();
  await speed.fill('5.5');
  const shown = await page.locator('#tune label b').first().textContent();
  if (shown !== '5.5') errors.push(`tuning slider shows ${shown}`);
  await snap('0-tune', 600);
  await page.click('#tune .reset');
  await page.keyboard.press('t');
  if (await page.locator('#tune.on').count()) errors.push('tuning panel did not close');

  // The mouse turns the camera with no button held, but not over menus or sliders.
  const yaw = () => page.evaluate(() => window.__coneAlone.view.yaw);
  const turned = async () => {
    const before = await yaw();
    for (let x = 500; x <= 800; x += 60) await page.mouse.move(x, 360);
    await page.waitForTimeout(500);
    return Math.abs((await yaw()) - before) > 0.05;
  };
  await page.mouse.move(500, 360);
  if (!(await turned())) errors.push('moving the mouse did not turn the camera');
  await page.keyboard.press('t');
  if (await turned()) errors.push('the camera turned while the tuning panel was open');
  await page.keyboard.press('t');
  await page.keyboard.press('p');
  if (await turned()) errors.push('the camera turned while paused');
  if (await page.evaluate(() => !!document.pointerLockElement)) errors.push('pause kept the mouse locked');
  await page.click('#resume');
  if (await page.evaluate(() => window.__coneAlone.mode) !== 'playing') errors.push('resume did not resume');
  if (!(await turned())) errors.push('mouse look did not come back after resuming');
  console.log('mouse locked after resume:', await page.evaluate(() => !!document.pointerLockElement));
  // Esc frees a locked mouse without a key event; the game should pause itself.
  if (await page.evaluate(() => !!document.pointerLockElement)) {
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForTimeout(500);
    if (await page.evaluate(() => window.__coneAlone.mode) !== 'paused') errors.push('losing the mouse did not pause');
    await page.click('#resume');
  }
}

for (const [i, spots] of SPOTS.entries()) {
  if (only.length && !only.includes(i + 1)) continue;
  for (const [j, p] of spots.entries()) {
    await page.evaluate(({ i, p, fresh }) => {
      const game = window.__coneAlone;
      if (fresh) game.startLevel(i);
      game.sim.cone.reset(p);
      game.view.snapCamera = true;
    }, { i, p, fresh: j === 0 });
    await snap(`${i + 1}-${j}`, j === 0 ? 3800 : 1500);
  }
}

if (!only.length) {
  // Finish every district by walking the last metre, through to the ending screen.
  for (let i = 0; i < 5; i++) {
    await page.evaluate((i) => {
      const game = window.__coneAlone;
      game.startLevel(i);
      const [x, y, z] = game.sim.level.goal;
      game.sim.cone.reset([x, y, z + 2]);
    }, i);
    await page.waitForTimeout(600);
    await page.keyboard.down('w');
    const want = i === 4 ? 'ending' : 'complete';
    const reached = await page.waitForFunction((m) => window.__coneAlone.mode === m, want, { timeout: 20000 }).then(() => true, () => false);
    await page.keyboard.up('w');
    if (!reached) errors.push(`district ${i + 1} never reached the ${want} screen`);
    if (i === 0 || i === 4) await snap(`6-${want}`);
  }
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => window.__coneAlone.startLevel(0));
  await page.evaluate(() => document.body.classList.add('touch'));
  await snap('7-phone', 3800);
  await page.evaluate(() => window.__coneAlone.startLevel(0));
  await page.keyboard.press('p');
  await page.click('#quit');
  await page.click('#cone');
  await snap('7-phone-choose');

  // The three-sided cone, picked and driven from the keyboard: flop, then lurch and drag.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => document.body.classList.remove('touch'));
  await page.click('[data-cone="nowaiting"]');
  await snap('8-title-nowaiting');
  await page.evaluate(() => window.__coneAlone.startLevel(0));
  await page.waitForTimeout(800);
  await page.keyboard.press('c');
  await page.waitForTimeout(1500);
  const where = () => page.evaluate(() => { const c = window.__coneAlone.sim.cone; return { id: c.profile.id, z: c.pos.z, dragging: c.dragging }; });
  const before = await where();
  await page.keyboard.down('w');
  await snap('8-lurch', 600);
  // Software rendering runs slow, so wait on the game rather than the clock.
  await page.waitForFunction(() => window.__coneAlone.sim.cone.dragging, null, { timeout: 30000 }).catch(() => {});
  const after = await where();
  if (after.id !== 'nowaiting') errors.push(`playing as ${after.id}, not the no waiting cone`);
  if (!(after.z < before.z - 0.5 && after.dragging)) errors.push(`the flopped no waiting cone went from z=${before.z} to ${after.z}, dragging ${after.dragging}`);
  await snap('8-drag', 300);
  await page.keyboard.up('w');
}

await browser.close();
if (errors.length) { console.error([...new Set(errors)].join('\n')); process.exit(1); }
console.log('no page errors');
