import * as THREE from 'three';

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
    this.shownCoins = 0;
    this.lastText = '';

    this.cards = {
      merge: { card: $('card-merge'), btn: $('btn-merge') },
      bus: { card: $('card-bus'), btn: $('btn-bus'), badge: $('badge-bus') },
      stop: { card: $('card-stop'), btn: $('btn-stop'), badge: $('badge-stop') },
    };

    $('settings-btn').addEventListener('click', () => $('settings').classList.remove('hidden'));
    $('btn-close').addEventListener('click', () => $('settings').classList.add('hidden'));
    $('btn-restart').addEventListener('click', () => location.reload());
  }

  bind(game) {
    this.game = game;
    this.cards.merge.btn.addEventListener('click', () => game.merge());
    this.cards.bus.btn.addEventListener('click', () => game.addBus());
    this.cards.stop.btn.addEventListener('click', () => game.addStop());
  }

  // Pixel bounds of the play area between the HUD and the upgrade panel.
  playArea() {
    const app = $('app').getBoundingClientRect();
    const top = $('coin-pill').getBoundingClientRect().bottom - app.top + 8;
    const bottom = $('panel').getBoundingClientRect().top - app.top - 4;
    return { top, bottom };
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

  setCard(c, enabled, badge) {
    if (c.btn.disabled === enabled) {
      c.btn.disabled = !enabled;
      c.card.classList.toggle('disabled', !enabled);
    }
    if (c.badge && badge !== undefined && c.badge.textContent !== badge) c.badge.textContent = badge;
  }

  update(dt, camera, width, height) {
    const g = this.game;

    // Coin counter rolls toward the real value.
    this.shownCoins += (g.money - this.shownCoins) * Math.min(1, dt * 12);
    if (Math.abs(g.money - this.shownCoins) < 0.5) this.shownCoins = g.money;
    const text = formatCoins(this.shownCoins);
    if (text !== this.lastText) this.coinsEl.textContent = this.lastText = text;

    const activeStops = g.stops.filter((s) => s.active).length;
    this.setCard(this.cards.merge, g.canMerge());
    this.setCard(this.cards.bus, g.canAddBus(), `${g.buses.length}/${g.maxBuses}`);
    this.setCard(this.cards.stop, g.canAddStop(), `${activeStops}/${g.stops.length}`);

    // Coin popups follow their spot in the world and drift up.
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.age += dt;
      _v.copy(f.pos).project(camera);
      const x = (_v.x * 0.5 + 0.5) * width;
      const y = (-_v.y * 0.5 + 0.5) * height - f.age * 45;
      f.el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      f.el.style.opacity = f.age > 1.3 ? Math.max(0, 1 - (f.age - 1.3) / 0.4) : 1;
      if (f.age > 1.7) {
        f.el.remove();
        this.floaters.splice(i, 1);
      }
    }
  }
}
