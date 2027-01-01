// The cones a player can be. A profile is the cone's shape plus multipliers on top
// of the shared TUNE values, so the in-game sliders keep working for every cone.

const shape = (size) => ({
  size,
  sides: 10, // of the collider hulls; round enough to roll
  height: 0.92 * size, baseR: 0.32 * size, baseH: 0.08 * size, botR: 0.22 * size, topR: 0.055 * size,
});

export const PROFILES = {
  classic: {
    id: 'classic',
    name: 'Classic',
    blurb: 'Orange, steady, and hard to push around.',
    ...shape(1),
    speed: 1,   // walking speed on the ground
    knock: 1,   // how far hazards and wind throw it
    look: { body: '#f2651d', stripe: '#e9ecee', collar: 0xd9551a, base: 0x222226 },
  },
  safety: {
    id: 'safety',
    name: 'Safety',
    blurb: 'Small and quick on its feet, but thrown further by knocks and wind. Jumps no higher or further.',
    ...shape(0.8), // 0.74m tall: still too tall to walk under the garage door
    speed: 1.15,
    knock: 1.35,
    look: { body: '#f4d81e', stripe: '#1f9a4c', collar: 0x2b8f49, base: 0x1e5c33 },
  },
  // Only in the practice yard until its roll has been played (docs/plan/05).
  nowaiting: {
    id: 'nowaiting',
    name: 'No waiting',
    blurb: 'Yellow and three sided. It does not roll so much as lurch.',
    prototype: true,
    ...shape(1),
    sides: 3,
    baseR: 0.36, botR: 0.25, topR: 0.065, // corner distances
    speed: 1,
    knock: 1,
    look: { body: '#f6c813', stripe: '#2b2b30', collar: 0xe0b000, base: 0x242428 },
  },
};

/** The cones a player can choose. */
export const CHOOSABLE = Object.values(PROFILES).filter((p) => !p.prototype);

export const profileFor = (id) => (Object.hasOwn(PROFILES, id) ? PROFILES[id] : PROFILES.classic);
