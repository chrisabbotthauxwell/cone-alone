// One intended solution per district, written as named legs so a failure says where.

const entity = (sim, type, n = 0) => sim.entities.filter((e) => e.type === type)[n];
const mover = (sim, kind, n = 0) => sim.entities.filter((e) => e.kind === kind)[n];

export const routes = {
  suburbs: [
    ['walk to the kerb', (b) => b.walk(0, -3.8)],
    ['hop the kerb', (b) => b.hop(0, -6.5, { charge: 0.15 })],
    ['cross the verge', (b) => b.walk(0, -11.6)],
    ['spring over the boxes', (b) => b.hop(0, -15.6, { charge: 1 })],
    ['line up for the door', (b) => b.walk(0, -17.6)],
    // Crawl well clear before standing, or the point catches on the door.
    ['roll under the garage door', (b) => b.roll(0, -19.9)],
    ['reach the lawn', (b) => b.walk(0, -22.3)],
    ['time the first mower', (b) => b.waitFor(() => { const m = mover(b.sim, 'mower', 0); return m.pos.x > 1.5 && m.vel.x > 0; }) && b.walk(0, -26.2, { tol: 0.5 })],
    ['time the second mower', (b) => b.waitFor(() => { const m = mover(b.sim, 'mower', 1); return m.pos.x > 1.5 && m.vel.x > 0; }) && b.walk(0, -30.4, { tol: 0.5 })],
    ['ding the dog from the side', (b) => {
      if (!b.walk(3.6, -31.8) || !b.stand()) return false;
      b.ding();
      return b.walk(-2.6, -31.8) && b.waitFor(() => entity(b.sim, 'dog').state === 'sniff', 8);
    }],
    ['slip through the gate', (b) => b.walk(0, -33.4) && b.walk(0, -36.6)],
    ['board the skateboard', (b) => b.walk(0, -38.5, { tol: 0.15 }) && !!b.sim.ride],
    ['ride down the hill', (b) => b.walk(0, -57, { tol: 1.2, slow: 0.1 })],
    ['roll up to the bus stop', (b) => {
      if (b.sim.ride && !b.hop(0, -58, { charge: 0.2 })) return false;
      return b.walk(0, -59) && b.waitFor(() => Math.abs(entity(b.sim, 'ped').pos.x) > 2.5) && b.walk(0, -66, { tol: 0.6 });
    }],
  ],

  precinct: [
    ['skate across the wax', (b) => b.walk(2.1, -6, { slow: 2 }) && b.walk(2.1, -10, { slow: 2, tol: 0.6 }) && b.walk(0, -14.8, { slow: 2, tol: 0.6 })],
    ['thread the cafe', (b) => b.walk(0.4, -16.5)
      && b.waitFor(() => Math.abs(entity(b.sim, 'ped', 0).pos.x - 0.4) > 2 && entity(b.sim, 'ped', 0).path.step === 1 ? entity(b.sim, 'ped', 0).pos.x > 1.5 : false)
      && b.walk(0.4, -19.2)
      && b.waitFor(() => entity(b.sim, 'ped', 1).pos.x < -1.4)
      && b.walk(0, -23.8)],
    ['put on a disguise', (b) => b.walk(-4.8, -25, { tol: 0.2 }) && b.sim.stacks === 1],
    ['stroll past the cleaner', (b) => b.walk(-1.9, -29) && b.walk(-1.9, -38.8)],
    ['ride the escalator up', (b) => b.walk(-1.9, -41) && b.walk(-1.9, -50, { limit: 20 })],
    ['leap the first gap', (b) => b.walk(0, -50.4) && b.walk(0, -53.2, { tol: 0.25 }) && b.hop(0, -57.6, { charge: 0.6 })],
    ['leap the second gap', (b) => b.walk(0, -59.3, { tol: 0.25 }) && b.hop(0, -63.8, { charge: 0.7 })],
    ['leave by the arch', (b) => b.walk(0, -68, { tol: 0.6 })],
  ],

  canal: [
    ['to the bank', (b) => b.walk(0, -7.5, { tol: 0.2 }) && b.stand()],
    ['hop aboard the first barge', (b) => b.waitFor(() => { const m = mover(b.sim, 'barge', 0); return m.pos.x < -0.7 && m.pos.x > -1.6 && m.vel.x > 0; }) && b.hop(0, -10.3, { charge: 0.5, run: false }) && b.p.y > -0.2],
    ['hop to the second barge', (b) => {
      const a = mover(b.sim, 'barge', 0), c = mover(b.sim, 'barge', 1);
      return b.walk(() => a.pos.x, -11.7, { tol: 0.25 }) && b.waitFor(() => Math.abs(c.pos.x + c.vel.x * 0.9 - (b.p.x + a.vel.x * 0.4)) < 0.9, 60)
        && b.hop(() => c.pos.x, -15.3, { charge: 1, run: false }) && b.p.y > -0.2;
    }],
    ['step ashore', (b) => b.walk(() => mover(b.sim, 'barge', 1).pos.x, -16.2, { tol: 0.25 }) && b.hop(() => mover(b.sim, 'barge', 1).pos.x, -19.4, { charge: 0.7, run: false }) && b.walk(0, -20.5)],
    ['queue for the bridge', (b) => b.walk(0, -25.6, { tol: 0.15 })],
    ['dodge the first duck', (b) => {
      const d = entity(b.sim, 'duck', 0);
      return b.waitFor(() => d.pos.x > 1.2 && d.path.step === 1) && b.walk(0, -30.2, { tol: 0.2 });
    }],
    ['dodge the second duck', (b) => {
      const d = entity(b.sim, 'duck', 1);
      return b.waitFor(() => d.pos.x < -1.2 && d.path.step === 1) && b.walk(0, -35.3, { tol: 0.3 });
    }],
    ['trap the pigeon', (b) => b.walk(0, -37.5, { tol: 0.2 }) && b.sim.glide > 0],
    ['glide over the canal', (b) => b.walk(0, -39.4) && b.hop(0, -53.5, { charge: 1, glide: true, limit: 8 })],
    ['finish in the park', (b) => b.walk(3.5, -53) && b.waitFor(() => entity(b.sim, 'ped').pos.x < -1) && b.walk(1.5, -58) && b.walk(0, -65, { tol: 0.6 })],
  ],

  downtown: [
    ['stand on the striped patch', (b) => b.walk(0, -3.1, { tol: 0.25 }) && b.stand() && b.waitFor(() => b.sim.halts.crossing > 0, 2)],
    ['cross while it is stopped', (b) => b.waitFor(() => {
      // Let anything already past the stop line clear the crossing.
      const lanes = b.sim.entities.filter((e) => e.type === 'lane');
      return lanes.every((l) => l.vehicles.every((v) => Math.abs(v.pos.x) > 3 || Math.abs(v.vel.x) < 0.1));
    }, 4) && b.walk(0, -19.5)],
    ['climb the first deck', (b) => b.walk(0, -21.8, { tol: 0.2 }) && b.hop(0, -24, { charge: 1, run: false }) && b.p.y > 1],
    ['climb the second deck', (b) => b.walk(0.9, -24.8, { tol: 0.25 }) && b.hop(3.2, -25.8, { charge: 1, run: false }) && b.p.y > 2],
    ['climb the third deck', (b) => b.walk(3.1, -26.3, { tol: 0.25 }) && b.hop(0, -27.8, { charge: 1, run: false }) && b.p.y > 3.1],
    ['step onto the roof', (b) => b.walk(0, -28.5, { tol: 0.25 }) && b.hop(0, -31.8, { charge: 0.5, run: false }) && b.p.y > 3.1],
    // One hop into the vent, then keep steering forward: walking back off the roof tips it over.
    ['ride the updraft', (b) => b.walk(0, -35.4, { tol: 0.3 }) && b.hop(0, -42.5, { charge: 0.6 }) && b.p.y > 6],
    ['hop to the crane deck', (b) => b.walk(0, -46.4, { tol: 0.25 }) && b.hop(0, -50.6, { charge: 0.9, run: false }) && b.p.y > 6],
    ['and off to the overpass', (b) => b.walk(0, -52.1, { tol: 0.25 }) && b.hop(0, -56.5, { charge: 0.9, run: false }) && b.p.y > 6 && b.walk(0, -59, { tol: 0.6 })],
  ],

  highway: [
    ['grab a second cone', (b) => b.walk(2.4, -3, { tol: 0.2 }) && b.sim.stacks === 1],
    ['push through the first gust', (b) => b.walk(0, -8) && b.walk(0, -15.2, { tol: 0.25 })],
    ['first gap', (b) => b.waitFor(() => !b.sim.level.winds[1].active) && b.hop(0, -20, { charge: 0.6 })],
    ['onto the steel plate', (b) => b.walk(0, -22.2, { tol: 0.25 }) && b.waitFor(() => b.sim.level.winds[1].warning || b.sim.level.winds[1].active) && b.waitFor(() => !b.sim.level.winds[1].active && !b.sim.level.winds[1].warning) && b.hop(0, -27, { charge: 0.7 })],
    ['off the steel plate', (b) => b.walk(0, -28, { tol: 0.25 }) && b.hop(0, -32, { charge: 0.6 })],
    ['up to the slip road', (b) => b.walk(0, -40, { tol: 0.5 })],
    ['stop the lorries', (b) => b.walk(0, -41.8, { tol: 0.25 }) && b.stand() && b.waitFor(() => b.sim.halts.sliproad > 0, 2)
      && b.waitFor(() => b.sim.entities.filter((e) => e.type === 'lane').every((l) => l.vehicles.every((v) => Math.abs(v.pos.x) > 4 || Math.abs(v.vel.x) < 0.1)), 4)],
    ['cross the slip road', (b) => b.walk(0, -55, { tol: 0.4 })],
    ['ride the scissor lift', (b) => {
      const lift = mover(b.sim, 'lift');
      return b.walk(0, -56.4, { tol: 0.2 }) && b.waitFor(() => lift.pos.z > -58.6) && b.hop(0, -58.6, { charge: 0.2 })
        && b.waitFor(() => lift.pos.z < -61.4) && b.hop(0, -64.5, { charge: 0.4 });
    }],
    ['home', (b) => b.walk(0, -71, { tol: 0.6 })],
  ],
};
