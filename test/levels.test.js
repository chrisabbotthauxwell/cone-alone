import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { LEVELS, loadLevel } from '../src/levels/index.js';
import { PROFILES } from '../src/sim/profiles.js';
import { Bot } from './bot.js';
import { routes } from './routes.js';
import './helpers.js';

export function playthrough(index, cone) {
  const sim = new Sim(loadLevel(index), { cone });
  const bot = new Bot(sim);
  bot.wait(0.4);
  for (const [name, leg] of routes[sim.level.id]) {
    const ok = leg(bot);
    if (!ok) {
      const p = bot.p;
      const recent = bot.trace.slice(-6).map((e) => `${e.t.toFixed(1)}s ${e.type} @${e.x.toFixed(1)},${e.y.toFixed(1)},${e.z.toFixed(1)}`);
      return { ok: false, sim, bot, failed: `${name} (at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})\n${recent.join('\n')}` };
    }
  }
  return { ok: sim.done, sim, bot, failed: 'goal not reached' };
}

for (const cone of Object.keys(PROFILES)) {
  LEVELS.forEach((level, i) => {
    test(`a player can finish ${level.title} as the ${cone} cone`, () => {
      const r = playthrough(i, cone);
      assert.ok(r.ok, r.failed);
      assert.equal(r.sim.respawns, 0);
    });
  });
}
