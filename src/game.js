import * as THREE from 'three';
import { Track } from './track.js';
import { LEVELS } from './levels.js';
import { buildScenery } from './scenery.js';
import { Bus, SEATS, FRONT_DOOR, BACK_DOOR } from './bus.js';
import { BusStop } from './stop.js';
import { people } from './person.js';
import { tween, delay, clearTweens, lerpAngle, easeInOut, easeOutBounce } from './tween.js';
import { burst, dustRing, clearFx } from './fx.js';
import { ECONOMY, price, MAX_TIER, MERGE_COUNT, START_BUSES, MAX_BUSES, BUS } from './config.js';

const MERGE_COLORS = [
  [0xd8a446, 0xffffff],
  [0x3fb54a, 0xffffff, 0xffd23f],
  [0xe8413c, 0xffffff, 0xffd23f],
  [0x1f7cf2, 0xffd23f, 0x7ff3ff],
];

const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _l = new THREE.Vector3();

const POPUP_AT = new THREE.Vector3(-1.55, 0.9, -0.2); // bus-local, right side

export class Game {
  constructor(scene, ui) {
    this.scene = scene;
    this.ui = ui;
    this.money = 0;
    this.buses = [];
    this.stops = [];
    this.pendingMerge = false;
    this.mergesInFlight = 0;
    this.flying = new Set(); // merged-away buses mid-animation
    this.switching = false;
    this.bought = { bus: 0, merge: 0 }; // lifetime purchases (drive prices)
    this.onLevelChanged = null;

    this.restart(0);
  }

  // Start a route from scratch: no coins, two old buses, starting stops.
  restart(index) {
    for (const b of this.buses) b.dispose();
    this.buses = [];
    this.money = 0;
    this.bought = { bus: 0, merge: 0 };
    this.switching = false;
    this.loadLevel(index);
    for (let i = 0; i < START_BUSES; i++) {
      this.spawnBus(0, (i / START_BUSES) * this.track.length + 4, false);
    }
  }

  // Settings → switch route: restart the chosen route behind the transition.
  switchRoute(index) {
    if (this.switching) return;
    this.switching = true;
    this.ui.transition(LEVELS[index].name, () => this.restart(index));
  }

  // ---------------------------------------------------------------- routes

  // Build a route. Buses carry over (like circuits in GMI); stops reset to the
  // route's starting set.
  loadLevel(index) {
    clearTweens();
    clearFx();
    this.pendingMerge = false;
    this.mergesInFlight = 0;
    for (const v of this.flying) v.dispose();
    this.flying.clear();

    // Drop anyone mid-walk; seated riders stay on their bus.
    for (const p of [...people]) if (!p.seated) p.dispose();
    for (const b of this.buses) {
      b.seats = b.seats.map((p) => (p && p.seated ? p : null));
      Object.assign(b, { state: 'driving', yOffset: 0, v: 0, merging: false, lastServed: null, odo: 0, servedOdo: 0 });
      b.root.scale.setScalar(1);
    }
    if (this.track) this.track.dispose();
    if (this.scenery) this.scenery.removeFromParent();
    this.stops.forEach((s) => s.dispose());

    this.levelIndex = index;
    this.level = LEVELS[index];
    this.track = new Track(this.level);
    this.scene.add(this.track.group);
    this.scenery = buildScenery(this.level, this.track.px);
    this.scene.add(this.scenery);

    this.stops = this.level.stopSlots.map(([x, y]) => new BusStop(this.track, this.track.closestS(this.track.px(x, y))));
    this.stops.forEach((s) => this.scene.add(s.group));
    this.stops.slice(0, this.level.startStops).forEach((s) => s.activate(false));
    this.stopsBought = 0;

    const L = this.track.length;
    this.maxBuses = Math.min(MAX_BUSES, Math.floor(L / (BUS.length + BUS.gap + 2.7)));
    this.buses.forEach((b, i) => {
      b.s = this.track.wrap((i / this.buses.length) * L + 4);
      b.updatePose(this.track);
    });

    // Everything the camera must keep in frame (route plus every stop slot).
    this.fitBox = new THREE.Box3();
    for (const p of this.track.pts) this.fitBox.expandByPoint(p);
    for (const s of this.stops) this.fitBox.expandByPoint(s.group.position);
    this.fitBox.expandByVector(new THREE.Vector3(0.75, 0, 0.75));
    this.fitBox.min.y = 0;
    this.fitBox.max.y = 1.5;

    this.onLevelChanged && this.onLevelChanged();
  }

  // ---------------------------------------------------------------- economy

  addMoney(n) {
    this.money += n;
    this.ui.bumpCoins();
  }

  spend(cost) {
    if (this.money < cost) return false;
    this.money -= cost;
    return true;
  }

  // State of each upgrade for the UI: is it possible, what it costs, can we pay.
  offers() {
    const routeCost = ECONOMY.routeUpgrade[this.levelIndex];
    const merge = { available: this.mergeTier() >= 0 && !this.pendingMerge, cost: price(ECONOMY.merge, this.bought.merge) };
    const bus = { available: this.buses.length < this.maxBuses, cost: price(ECONOMY.addBus, this.bought.bus) };
    const stop = { available: this.stops.some((s) => !s.active), cost: price(this.level.stopPrice, this.stopsBought) };
    const route = {
      available: routeCost !== undefined && !this.pendingMerge && this.mergesInFlight === 0 && !this.switching,
      maxed: routeCost === undefined,
      cost: routeCost ?? 0,
    };
    // Nothing left to buy: the card shows MAX instead of a price.
    bus.maxed = !bus.available;
    stop.maxed = !stop.available;
    merge.maxed = this.buses.length >= this.maxBuses && this.buses.every((b) => b.tier === MAX_TIER);
    for (const o of [merge, bus, stop, route]) o.affordable = o.available && this.money >= o.cost;
    return { merge, bus, stop, route };
  }

  // ---------------------------------------------------------------- upgrades

  mergeTier() {
    for (let t = 0; t < MAX_TIER; t++) {
      if (this.buses.filter((b) => b.tier === t && !b.merging).length >= MERGE_COUNT) return t;
    }
    return -1;
  }

  merge() {
    const o = this.offers().merge;
    if (!o.affordable || this.switching) return;
    this.spend(o.cost);
    this.bought.merge++;
    this.pendingMerge = true;
  }

  addBus() {
    const o = this.offers().bus;
    if (!o.affordable || this.switching) return;
    const L = this.track.length;
    let s = 0;
    if (this.buses.length) {
      // Drop the new bus into the middle of the biggest gap.
      const sorted = [...this.buses].sort((a, b) => a.s - b.s);
      let bestGap = -1;
      sorted.forEach((b, i) => {
        const next = sorted[(i + 1) % sorted.length];
        const gap = sorted.length === 1 ? L : this.track.dist(b.s, next.s);
        if (gap > bestGap) {
          bestGap = gap;
          s = b.s + gap / 2;
        }
      });
      if (bestGap < 2 * (BUS.length + BUS.gap)) return;
    }
    // Never drop it on the bridge.
    _p.set(0, 0, 0);
    for (let tries = 0; tries < 20 && this.track.sample(s, _p).y > 0.01; tries++) s += 1;
    this.spend(o.cost);
    this.bought.bus++;
    this.spawnBus(0, this.track.wrap(s), true);
  }

  addStop() {
    const o = this.offers().stop;
    if (!o.affordable || this.switching) return;
    this.spend(o.cost);
    this.stopsBought++;
    this.stops.find((s) => !s.active).activate(true);
  }

  upgradeRoute() {
    const o = this.offers().route;
    if (!o.affordable) return;
    // A new route is a fresh start: buses, coins and prices all reset.
    this.switchRoute(this.levelIndex + 1);
  }

  spawnBus(tier, s, animated) {
    const bus = new Bus(tier, s);
    this.scene.add(bus.root);
    this.buses.push(bus);
    if (animated) {
      bus.state = 'spawning';
      bus.yOffset = 6;
      tween(0.7, (k) => (bus.yOffset = 6 * (1 - k)), () => {
        bus.yOffset = 0;
        bus.state = 'driving';
        dustRing(bus.root.position);
      }, easeOutBounce);
    }
    bus.updatePose(this.track);
    return bus;
  }

  // Three buses of a tier become one of the next tier. Waits until two of them
  // are driving (not mid-boarding) so nobody is left walking to a vanished bus.
  tryMerge() {
    const t = this.mergeTier();
    if (t < 0) {
      this.pendingMerge = false;
      return;
    }
    const group = this.buses.filter((b) => b.tier === t && !b.merging);
    const target = group.find((b) => b.state !== 'driving') || group[0];
    const victims = group.filter((b) => b !== target && b.state === 'driving').slice(0, MERGE_COUNT - 1);
    if (victims.length < MERGE_COUNT - 1) return;

    this.pendingMerge = false;
    this.mergesInFlight++;
    target.merging = true;
    for (const v of victims) {
      this.buses.splice(this.buses.indexOf(v), 1);
      this.flying.add(v);
      const start = v.root.position.clone();
      const spin = v.root.rotation.y;
      tween(0.6, (k) => {
        v.root.position.lerpVectors(start, target.root.position, k);
        v.root.position.y = start.y + Math.sin(k * Math.PI) * 3;
        v.root.scale.setScalar(1 - 0.7 * k);
        v.root.rotation.y = spin + k * 6;
      }, () => {
        v.dispose();
        this.flying.delete(v);
      }, easeInOut);
    }
    delay(0.6, () => {
      target.setTier(t + 1);
      target.merging = false;
      this.mergesInFlight--;
      burst(target.root.position.clone().setY(target.root.position.y + 1.2), MERGE_COLORS[t + 1]);
      tween(0.5, (k) => target.root.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.35 * (1 - k * 0.5)), () => target.root.scale.setScalar(1));
    });
  }

  // ---------------------------------------------------------------- traffic

  nextStopFor(bus) {
    const L = this.track.length;
    const brakeDist = (bus.v * bus.v) / (2 * BUS.brake * 1.6);
    let best = null, bd = Infinity;
    for (const stop of this.stops) {
      if (!stop.active) continue;
      const d = this.track.dist(bus.s, stop.s);
      // Never pull back into the stop we just left: it only counts again once
      // the bus has driven at least half a lap away from it.
      if (stop === bus.lastServed && bus.odo - bus.servedOdo < L * 0.5) continue;
      if (d + 0.05 < brakeDist) continue; // too late to stop
      if (d < bd) { bd = d; best = stop; }
    }
    return best;
  }

  updateTraffic(dt) {
    const sorted = [...this.buses].sort((a, b) => a.s - b.s);
    const n = sorted.length;
    sorted.forEach((b, i) => (b.leader = n > 1 ? sorted[(i + 1) % n] : null));

    for (const bus of this.buses) {
      const prevV = bus.v;
      if (bus.state === 'driving') {
        let target = BUS.maxSpeed;
        let gap = Infinity;
        const leader = bus.leader;
        if (leader) {
          gap = this.track.dist(bus.s, leader.s) - BUS.length - BUS.gap;
          const vl = leader.state === 'driving' ? leader.v : 0;
          const vFollow = Math.sqrt(Math.max(0, vl * vl + 2 * BUS.brake * Math.max(0, gap)));
          target = Math.min(target, gap > 0.05 ? Math.max(vFollow, 0.5) : 0);
        }
        const stop = this.nextStopFor(bus);
        let dStop = Infinity;
        if (stop) {
          dStop = this.track.dist(bus.s, stop.s);
          target = Math.min(target, Math.max(Math.sqrt(2 * BUS.brake * dStop), 0.8));
        }
        if (bus.v < target) bus.v = Math.min(target, bus.v + BUS.accel * dt);
        else bus.v = Math.max(target, bus.v - BUS.brake * 1.6 * dt);

        let ds = bus.v * dt;
        if (leader) ds = Math.min(ds, Math.max(0, gap));
        if (stop && ds >= dStop) {
          bus.s = stop.s;
          bus.v = 0;
          this.serve(bus, stop);
        } else {
          bus.s = this.track.wrap(bus.s + ds);
          bus.odo += ds;
          if (ds < bus.v * dt) bus.v = ds / dt;
        }
      } else {
        bus.v = 0;
      }
      bus.acc = (bus.v - prevV) / Math.max(dt, 1e-4);
      bus.updatePose(this.track);
      bus.updateVisual(dt);
    }
  }

  // ---------------------------------------------------------------- stops

  serve(bus, stop) {
    bus.state = 'dwell';
    stop.busAt = bus;

    // A random number of riders get off at the back door and pay —
    // never at the stop where they got on.
    const occupied = bus.seats.map((p, i) => (p && p.boardedAt !== stop ? i : -1)).filter((i) => i >= 0);
    occupied.sort(() => Math.random() - 0.5);
    // At least three get off (or everyone, if fewer are aboard).
    const least = Math.min(3, occupied.length);
    const leaving = occupied.slice(0, least + Math.floor(Math.random() * (occupied.length - least + 1)));
    leaving.forEach((seat, j) => delay(0.15 + j * 0.22, () => {
      const p = bus.seats[seat];
      if (!p) return;
      bus.seats[seat] = null;
      const fare = ECONOMY.fares[bus.tier];
      this.exitPerson(bus, p);
      this.addMoney(fare);
      // Every rider pays the same flat fare (by bus tier, not distance) and
      // gets their own popup beside the bus, by the drop-off platform.
      // They stack upwards in a little column, one per rider.
      this.ui.floater(bus.root.localToWorld(POPUP_AT.clone()), fare, j);
    }));

    const boardStart = 0.15 + leaving.length * 0.22 + (leaving.length ? 0.2 : 0);
    delay(boardStart, () => this.boardLoop(bus, stop));
  }

  boardLoop(bus, stop) {
    let pending = 0;
    let finished = false;
    const depart = () => delay(0.15, () => {
      bus.state = 'driving';
      bus.lastServed = stop;
      bus.servedOdo = bus.odo;
      stop.busAt = null;
      delay(0.6, () => stop.refill(true));
    });
    const next = () => {
      const seat = bus.freeSeat();
      const person = seat >= 0 ? stop.take() : null;
      if (!person) {
        finished = true;
        if (pending === 0) depart();
        return;
      }
      bus.seats[seat] = person;
      person.boardedAt = stop;
      pending++;
      const door = bus.root.localToWorld(FRONT_DOOR.clone()).setY(0);
      person.walkTo(door, 3, () => {
        // Hop up through the front door into the seat.
        bus.paxGroup.attach(person.root);
        const from = person.root.position.clone();
        const to = SEATS[seat];
        const yaw0 = person.root.rotation.y;
        const s0 = person.root.scale.x;
        tween(0.32, (k) => {
          person.root.position.lerpVectors(from, to, k);
          person.root.position.y += Math.sin(k * Math.PI) * 0.7;
          person.root.rotation.y = lerpAngle(yaw0, 0, k);
          person.root.rotation.z = 0;
          person.root.scale.setScalar(s0 + (0.85 - s0) * k);
        }, () => {
          person.seated = true;
          pending--;
          if (finished && pending === 0) depart();
        });
      });
      delay(0.24, next);
    };
    next();
  }

  exitPerson(bus, p) {
    p.seated = false;
    p.root.rotation.x = 0;
    this.scene.attach(p.root);
    const door = bus.root.localToWorld(BACK_DOOR.clone()).setY(0);
    this.track.sample(bus.s, _p, _t);
    Track.left(_t, _l);
    const from = p.root.position.clone();
    const s0 = p.root.scale.x;
    const yaw0 = p.root.rotation.y;
    // Riders leave by the right-side back door onto the inner platform,
    // cross it, and wander off.
    const away = _l.clone().negate(), fwd = _t.clone();
    const yaw1 = Math.atan2(away.x, away.z);
    tween(0.3, (k) => {
      p.root.position.lerpVectors(from, door, k);
      p.root.position.y += Math.sin(k * Math.PI) * 0.6;
      p.root.scale.setScalar(s0 + (1 - s0) * k);
      p.root.rotation.set(0, lerpAngle(yaw0, yaw1, k), 0);
    }, () => {
      const onPlatform = door.clone()
        .addScaledVector(away, 1.0 + Math.random() * 0.3)
        .addScaledVector(fwd, 0.4 + Math.random() * 1.1)
        .setY(0.2);
      p.walkTo(onPlatform, 2.4, () => {
        const off = onPlatform.clone().addScaledVector(away, 1.4 + Math.random() * 0.4).setY(0);
        p.walkTo(off, 2.4, () => {
          tween(0.25, (k) => p.root.scale.setScalar(Math.max(0.001, 1 - k)), () => p.dispose());
        });
      });
    });
  }

  // ---------------------------------------------------------------- loop

  update(dt) {
    if (this.pendingMerge) this.tryMerge();
    this.updateTraffic(dt);
    for (const p of people) p.update(dt);
  }
}
