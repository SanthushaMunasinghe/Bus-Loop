// Game tuning.

// Bus tiers, from merge level 1 (old) to 4 (luxury).
export const TIERS = [
  { name: 'Old' },
  { name: 'Green' },
  { name: 'Red' },
  { name: 'Blue' },
];
export const MAX_TIER = TIERS.length - 1;

export const CAPACITY = 6;      // seats per bus (all tiers)
export const WAITING = 6;       // people waiting at each stop
export const MERGE_COUNT = 3;   // same-tier buses needed for one merge
export const START_BUSES = 1;
export const MAX_BUSES = 20;

export const ROAD_WIDTH = 2.1;

export const BUS = {
  length: 2.4,   // just long enough for three rows of riders
  width: 1.5,
  maxSpeed: 6.5,   // units / second
  accel: 5.5,
  brake: 8,
  gap: 0.6,        // bumper-to-bumper gap when queued
};

// Economy. Balanced by fast-forwarding the real game with a bot player that
// adds stops first, fills the road with buses, then merges: it can afford the
// route upgrade at ~18.5-20 minutes from a one-bus start (with at least 3 riders
// getting off per stop), so a casual player
// lands around 20. Riders per minute are capped by stops (~40/stop), so stops set
// the volume and merges set the fare.
export const ECONOMY = {
  fares: [2, 7, 25, 90],                  // coins per passenger, by bus tier
  addBus: { base: 5, growth: 1.12 },     // nth bus bought costs base * growth^n
  merge: { base: 20, growth: 1.2 },
  routeUpgrade: [34000],                  // cost to move from route i to i+1
  // Stop prices live on each route (levels.js) and restart on a new route.
};

export function price({ base, growth }, n) {
  return Math.round(base * Math.pow(growth, n));
}
