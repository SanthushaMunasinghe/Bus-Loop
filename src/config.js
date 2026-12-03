// Game tuning. Economy is intentionally unbalanced for now — just get the loop working.

// Bus tiers, from merge level 1 (old) to 4 (luxury). Fare is paid per passenger.
export const TIERS = [
  { name: 'Old', fare: 2 },
  { name: 'Green', fare: 6 },
  { name: 'Red', fare: 18 },
  { name: 'Blue', fare: 50 },
];
export const MAX_TIER = TIERS.length - 1;

export const CAPACITY = 4;      // seats per bus (all tiers)
export const MERGE_COUNT = 3;   // same-tier buses needed for one merge
export const START_BUSES = 2;
export const START_STOPS = 2;

export const ROAD_WIDTH = 2.1;

export const BUS = {
  length: 3.3,
  width: 1.5,
  maxSpeed: 6.5,   // units / second
  accel: 5.5,
  brake: 8,
  gap: 0.6,        // bumper-to-bumper gap when queued
};

// Upgrade prices. Everything is free while prototyping.
export const PRICES = {
  merge: 0,
  addBus: 0,
  addStop: 0,
};
