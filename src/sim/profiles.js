// The cones a player can be. A profile is the cone's shape plus multipliers on top
// of the shared TUNE values, so the in-game sliders keep working for every cone.

const shape = (size) => ({
  size,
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
};

export const profileFor = (id) => (Object.hasOwn(PROFILES, id) ? PROFILES[id] : PROFILES.classic);
