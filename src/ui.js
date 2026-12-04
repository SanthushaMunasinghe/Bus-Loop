import * as THREE from 'three';
import { LEVELS } from './levels.js';

export function formatCoins(n) {
  if (n < 1000) return String(Math.floor(n));
  const units = ['K', 'M', 'B', 'T'];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return n.toFixed(1) + units[i];
}

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();

export class UI {
  constructor() {
    this.coinsEl = $('coins');
    this.pill = $('coin-pill');
    this.layer = $('floaters');
    this.floaters = [];
    this.flyCoins = [];
    this.shownCoins = 0;
    this.lastText = '';
    this.paused = false;

    const card = (name, badge) => ({
      card: $(`card-${name}`),
      btn: $(`btn-${name}`),
      price: $(`btn-${name}`).querySelector('.price'),
      coin: $(`btn-${name}`).querySelector('.coin'),
      badge: badge ? $(`badge-${name}`) : null,
      state: '',
    });
    this.cards = { merge: card('merge'), bus: card('bus', true), stop: card('stop', true), route: card('route') };

    $('settings-btn').addEventListener('click', () => this.setPaused(true, 'settings'));
    $('btn-close').addEventListener('click', () => this.setPaused(false));
    $('btn-restart').addEventListener('click', () => location.reload());
    $('pause-btn').addEventListener('click', () => this.setPaused(true, 'paused'));
    $('btn-resume').addEventListener('click', () => this.setPaused(false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.paused) this.setPaused(true, 'paused');
    });
  }

  bind(game) {
    this.game = game;

    // One button per route in settings; picking one restarts it.
    const list = $('route-list');
    this.routeBtns = LEVELS.map((level, i) => {
      const b = document.createElement('button');
      b.className = 'buy';
      b.innerHTML = `<span class="price">${level.name}</span>`;
      b.addEventListener('click', () => {
        this.setPaused(false);
        game.switchRoute(i);
      });
      list.appendChild(b);
      return b;
    });
    $('settings-btn').addEventListener('click', () => {
      this.routeBtns.forEach((b, i) => b.classList.toggle('current', i === game.levelIndex));
    });

    this.cards.merge.btn.addEventListener('click', () => game.merge());
    this.cards.bus.btn.addEventListener('click', () => game.addBus());
    this.cards.stop.btn.addEventListener('click', () => game.addStop());
    this.cards.route.btn.addEventListener('click', () => game.upgradeRoute());
  }

  setPaused(on, panel) {
    this.paused = on;
    $('paused').classList.toggle('hidden', !(on && panel === 'paused'));
    $('settings').classList.toggle('hidden', !(on && panel === 'settings'));
  }

  // Pixel bounds of the play area between the HUD and the upgrade panel.
  playArea() {
    const app = $('app').getBoundingClientRect();
    const top = $('coin-pill').getBoundingClientRect().bottom - app.top + 8;
    const bottom = $('panel').getBoundingClientRect().top - app.top - 4;
    return { top, bottom };
  }

  // Fade to the route title, swap routes under cover, fade back in.
  transition(title, swap) {
    const el = $('transition');
    $('transition-text').textContent = title;
    el.classList.add('show');
    setTimeout(() => {
      swap();
      this.clearFloaters();
      setTimeout(() => el.classList.remove('show'), 700);
    }, 500);
  }

  bumpCoins() {
    this.pill.classList.remove('bump');
    void this.pill.offsetWidth;
    this.pill.classList.add('bump');
  }

  floater(worldPos, amount) {
    const el = document.createElement('div');
    el.className = 'floater';
    el.innerHTML = `<span class="amt">+${formatCoins(amount)}</span><i class="coin"></i><i class="coin"></i>`;
    this.layer.appendChild(el);
    const f = {
      el,
      pos: worldPos.clone(),
      amount,
      age: 0,
      add: (n) => {
        f.amount += n;
        f.age = Math.min(f.age, 0.3);
        el.querySelector('.amt').textContent = '+' + formatCoins(f.amount);
        el.classList.remove('pop');
        void el.offsetWidth;
        el.classList.add('pop');
      },
    };
    this.floaters.push(f);
    return f;
  }

  // Coins that pop out of a bus and fly into the coin counter.
  // `away` is a world point the coins should burst away from (the bus).
  coinBurst(worldPos, n, away) {
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      el.className = 'coin flycoin';
      el.style.opacity = '0';
      this.layer.appendChild(el);
      this.flyCoins.push({ el, pos: worldPos.clone(), away: away ? away.clone() : null, age: -i * 0.06, started: false });
    }
  }

  clearFloaters() {
    for (const f of this.floaters) f.el.remove();
    this.floaters.length = 0;
    for (const c of this.flyCoins) c.el.remove();
    this.flyCoins.length = 0;
  }

  updateFlyCoins(dt, camera, width, height) {
    if (!this.flyCoins.length) return;
    const app = $('app').getBoundingClientRect();
    const r = this.pill.querySelector('.coin').getBoundingClientRect();
    const tx = r.left + r.width / 2 - app.left, ty = r.top + r.height / 2 - app.top;
    const POP = 0.38, FLY = 0.5;
    for (let i = this.flyCoins.length - 1; i >= 0; i--) {
      const c = this.flyCoins[i];
      c.age += dt;
      if (c.age < 0) continue;
      if (!c.started) {
        // Burst out of the fare text, away from the bus (and its riders).
        _v.copy(c.pos).project(camera);
        c.x0 = (_v.x * 0.5 + 0.5) * width;
        c.y0 = (-_v.y * 0.5 + 0.5) * height;
        let dx = 0, dy = -1;
        if (c.away) {
          _v.copy(c.away).project(camera);
          dx = c.x0 - (_v.x * 0.5 + 0.5) * width;
          dy = c.y0 - (-_v.y * 0.5 + 0.5) * height;
          const l = Math.hypot(dx, dy) || 1;
          dx /= l; dy /= l;
        }
        const sp = width * (0.32 + Math.random() * 0.18), side = (Math.random() - 0.5) * width * 0.35;
        c.vx = dx * sp - dy * side;
        c.vy = dy * sp + dx * side;
        c.started = true;
        c.el.style.opacity = '1';
      }
      let x, y, s = 1;
      if (c.age < POP) {
        const t = c.age;
        const slow = 1 - t / (2 * POP); // ease out
        x = c.x0 + c.vx * t * slow;
        y = c.y0 + c.vy * t * slow;
        s = 0.5 + Math.min(1, t / 0.12) * 0.5;
      } else {
        const px = c.x0 + c.vx * POP * 0.5, py = c.y0 + c.vy * POP * 0.5;
        const k = Math.min(1, (c.age - POP) / FLY);
        const e = k * k * k; // ease in: speeds up toward the counter
        x = px + (tx - px) * e;
        y = py + (ty - py) * e;
        s = 1 - 0.35 * e;
        if (k >= 1) {
          c.el.remove();
          this.flyCoins.splice(i, 1);
          this.bumpCoins();
          continue;
        }
      }
      c.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${s})`;
    }
  }

  // offer = { available, affordable, cost, maxed? }
  setCard(c, offer, badge) {
    const label = offer.maxed ? 'MAX' : formatCoins(offer.cost);
    const state = `${offer.available}|${offer.affordable}|${label}`;
    if (state !== c.state) {
      c.state = state;
      c.btn.disabled = !offer.affordable;
      c.card.classList.toggle('disabled', !offer.available);
      c.card.classList.toggle('poor', offer.available && !offer.affordable);
      c.price.textContent = label;
      if (c.coin) c.coin.style.display = offer.maxed ? 'none' : '';
    }
    if (c.badge && c.badge.textContent !== badge) c.badge.textContent = badge;
  }

  // dt is game time (0 while paused); frame is real time.
  update(dt, camera, width, height, frame = dt) {
    const g = this.game;

    // Coin counter rolls toward the real value.
    this.shownCoins += (g.money - this.shownCoins) * Math.min(1, frame * 12);
    if (Math.abs(g.money - this.shownCoins) < 0.5) this.shownCoins = g.money;
    const text = formatCoins(this.shownCoins);
    if (text !== this.lastText) this.coinsEl.textContent = this.lastText = text;

    const o = g.offers();
    const activeStops = g.stops.filter((s) => s.active).length;
    this.setCard(this.cards.merge, o.merge);
    this.setCard(this.cards.bus, o.bus, `${g.buses.length}/${g.maxBuses}`);
    this.setCard(this.cards.stop, o.stop, `${activeStops}/${g.stops.length}`);
    this.setCard(this.cards.route, o.route);

    this.updateFlyCoins(dt, camera, width, height);

    // Coin popups follow their spot in the world and drift up.
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.age += dt;
      _v.copy(f.pos).project(camera);
      const x = (_v.x * 0.5 + 0.5) * width;
      const y = (-_v.y * 0.5 + 0.5) * height - f.age * 8;
      f.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      f.el.style.opacity = f.age > 1.3 ? Math.max(0, 1 - (f.age - 1.3) / 0.4) : 1;
      if (f.age > 1.7) {
        f.el.remove();
        this.floaters.splice(i, 1);
      }
    }
  }
}
