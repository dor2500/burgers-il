/** "גשם של תוספות": move the bun, catch only what the order asks for, and dodge the burnt patties. */
import { burgerHeight, COLORS, drawBurger, drawLayer, FILLINGS } from "./art.js";
import { clamp, createStage, lerp, pick, W } from "./kit.js";

const BUN = 96;
const CARD_H = 92;

export function start(host, api) {
  let lives = 3;
  let level = 0;
  let order = [];
  let caught = [];
  let items = [];
  let x = W / 2;
  let target = W / 2;
  let spawnIn = 0.6;
  let patience = 1;
  let combo = 0;
  let served = null;
  let hurt = 0;
  let ended = 0;
  const keys = new Set();

  function newOrder() {
    level++;
    const n = Math.min(6, 2 + Math.ceil(level / 2));
    order = ["patty", ...Array.from({ length: n - 1 }, () => pick(FILLINGS))];
    caught = [];
    patience = 1;
  }
  /** What the order still needs (an order can ask for the same thing twice). */
  function missing() {
    const left = [...order];
    for (const id of caught) left.splice(left.indexOf(id), 1);
    return left;
  }
  const floorY = () => stage.H - 46;

  function hit(text) {
    lives--;
    combo = 0;
    hurt = 1;
    api.lives(lives);
    api.sfx("thud");
    stage.shake(0.6);
    stage.float(text, W / 2, stage.H / 2, "#fca5a5", 26);
    if (lives <= 0 && !ended) ended = 0.8;
  }

  function spawn() {
    const need = missing();
    const r = Math.random();
    const bad = Math.min(0.3, 0.1 + level * 0.018);
    const id = r < bad ? "burnt" : r < bad + 0.55 && need.length ? pick(need) : pick(FILLINGS);
    items.push({
      id, x: 40 + Math.random() * (W - 80), y: CARD_H - 10,
      vy: 120 + Math.min(230, level * 17) + Math.random() * 60, a: 0, va: (Math.random() - 0.5) * 6
    });
  }

  function catchItem(it, top) {
    it.done = true;
    if (it.id === "burnt") {
      stage.burst(it.x, top, ["#3f3f46", "#f97316"], 16);
      return hit("שרוף!");
    }
    if (!missing().includes(it.id)) return hit("לא הזמינו את זה!");
    caught.push(it.id);
    combo++;
    const pts = 5 + Math.min(10, combo);
    api.add(pts);
    api.sfx("pop");
    stage.float(`+${pts}`, it.x, top - 14);
    stage.burst(it.x, top, [COLORS[it.id], "#fff"], 7, 170);
    if (missing().length) return;
    const bonus = 20 + level * 5 + Math.round(patience * 20);
    api.add(bonus);
    api.sfx("ding");
    stage.float(`הזמנה מוכנה! +${bonus}`, W / 2, stage.H * 0.42, "#86efac", 26);
    stage.burst(x, top - 20, ["#fde68a", "#f97316", "#22c55e"], 30, 340);
    served = { t: 0 };
  }

  function update(dt) {
    hurt = Math.max(0, hurt - dt * 2.5);
    if (ended) {
      if (ended > 0 && (ended -= dt) <= 0) {
        ended = -1;
        api.over({ text: level === 2 ? "הזמנה אחת יצאה מהמטבח" : `${level - 1} הזמנות יצאו מהמטבח` });
      }
      return;
    }
    if (served && (served.t += dt) > 0.95) {
      served = null;
      items = [];
      newOrder();
    }
    const kb = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
    if (kb) target += kb * 520 * dt;
    target = clamp(target, BUN / 2, W - BUN / 2);
    x = lerp(x, target, 1 - Math.exp(-dt * 22));
    if (!served) {
      patience -= dt / Math.max(13, 24 - level * 0.7 + order.length);
      if (patience <= 0) {
        hit("הלקוח הלך!");
        caught = [];
        patience = 1;
      }
      spawnIn -= dt;
      if (spawnIn <= 0) {
        spawn();
        spawnIn = Math.max(0.36, 0.85 - level * 0.035);
      }
    }
    for (const it of items) {
      const top = floorY() - burgerHeight(caught, false);
      const before = it.y;
      it.y += it.vy * dt;
      it.a += it.va * dt;
      if (!served && !ended && before <= top && it.y >= top && Math.abs(it.x - x) < BUN / 2 + 20) catchItem(it, top);
    }
    items = items.filter((it) => !it.done && it.y < stage.H + 40);
  }

  function draw(ctx) {
    const H = stage.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#172033");
    g.addColorStop(1, "#3b1a12");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // Diner wall tiles
    ctx.strokeStyle = "rgba(255,255,255,.035)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= W; i += 40) ctx.moveTo(i, 0), ctx.lineTo(i, H);
    for (let i = 0; i <= H; i += 40) ctx.moveTo(0, i), ctx.lineTo(W, i);
    ctx.stroke();

    for (const it of items) {
      ctx.save();
      ctx.globalAlpha = served ? 0.25 : 1;
      ctx.translate(it.x, it.y);
      ctx.rotate(Math.sin(it.a) * 0.25);
      drawLayer(ctx, it.id, 0, 10, 72);
      ctx.restore();
    }

    ctx.fillStyle = "#4b2a17";
    ctx.fillRect(-20, floorY() + 6, W + 40, 80);
    ctx.fillStyle = "rgba(255,255,255,.08)";
    ctx.fillRect(-20, floorY() + 6, W + 40, 3);
    const t = served ? served.t : 0;
    const bx = x + (t > 0.5 ? ((t - 0.5) / 0.45) ** 2 * (W + 120) : 0);
    ctx.fillStyle = "#9ca3af";
    ctx.beginPath();
    ctx.ellipse(bx, floorY() + 2, 64, 7, 0, 0, 7);
    ctx.fill();
    const topY = drawBurger(ctx, caught, bx, floorY(), BUN, { top: false });
    if (served) drawLayer(ctx, "bunTop", bx, topY - Math.max(0, 1 - t / 0.22) * 160, BUN);

    // The order card: what to catch, with a tick over what is already in.
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.roundRect(10, 8, W - 20, CARD_H - 18, 12);
    ctx.fill();
    ctx.fillStyle = "#e7e0cc";
    ctx.beginPath();
    ctx.roundRect(22, CARD_H - 24, W - 44, 6, 3);
    ctx.fill();
    const bw = (W - 44) * Math.max(0, patience);
    ctx.fillStyle = patience > 0.35 ? "#16a34a" : "#dc2626";
    ctx.beginPath();
    ctx.roundRect(W - 22 - bw, CARD_H - 24, bw, 6, 3);
    ctx.fill();
    const got = [...caught];
    const cell = (W - 40) / order.length;
    order.forEach((id, i) => {
      const cx = W - 20 - cell * (i + 0.5);
      const k = got.indexOf(id);
      if (k >= 0) got.splice(k, 1);
      ctx.globalAlpha = k >= 0 ? 0.25 : 1;
      drawLayer(ctx, id, cx, 48, Math.min(52, cell - 10));
      ctx.globalAlpha = 1;
      if (k < 0) return;
      ctx.strokeStyle = "#16a34a";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 9, 40);
      ctx.lineTo(cx - 2, 48);
      ctx.lineTo(cx + 12, 30);
      ctx.stroke();
    });
    if (hurt) {
      ctx.fillStyle = `rgba(239,68,68,${hurt * 0.22})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  newOrder();
  const stage = createStage(host, { update, draw, move: (mx) => (target = mx), reduced: api.reduced });
  api.lives(3);
  return {
    stage,
    key(e, down) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return false;
      down ? keys.add(e.key) : keys.delete(e.key);
      return true;
    },
    pause: () => keys.clear(),
    state: () => ({ items, missing: missing(), x, lives, level, served, top: floorY() - burgerHeight(caught, false) }),
    aim: (v) => (target = v)
  };
}
