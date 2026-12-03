// Tiny tween/timer system, ticked from the main loop.

const active = [];

export const linear = (k) => k;
export const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const easeOut = (k) => 1 - (1 - k) * (1 - k);
export const easeOutBack = (k) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};
export const easeOutBounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};

export function tween(duration, update, done, ease = easeInOut) {
  const tw = { t: 0, duration: Math.max(0.0001, duration), update, done, ease, dead: false };
  update && update(ease(0));
  active.push(tw);
  return tw;
}

export function delay(seconds, fn) {
  return tween(seconds, null, fn, linear);
}

export function updateTweens(dt) {
  const list = active.splice(0);
  for (const tw of list) {
    if (tw.dead) continue;
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.duration);
    tw.update && tw.update(tw.ease(k));
    if (k >= 1) {
      tw.dead = true;
      tw.done && tw.done();
    } else {
      active.push(tw);
    }
  }
}

// Drop every running tween and timer (used when switching routes).
export function clearTweens() {
  for (const tw of active) tw.dead = true;
  active.length = 0;
}

export function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
