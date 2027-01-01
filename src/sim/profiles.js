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
    ...shape(1),
  },
};

export const profileFor = (id) => (Object.hasOwn(PROFILES, id) ? PROFILES[id] : PROFILES.classic);
