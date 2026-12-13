/** "מגדל ההמבורגר": the next layer swings over the burger; tap to drop it. Whatever hangs over is sliced off. */
import { COLORS, drawLayer, FILLINGS, LAYERS } from "./art.js";
import { clamp, createStage, lerp, pick, W } from "./kit.js";

const START_W = 210;
const SKIES = [
  [[43, 20, 16], [17, 24, 39]],
  [[124, 45, 18], [30, 27, 75]],
  [[30, 64, 110], [12, 24, 60]],
  [[17, 16, 52], [4, 6, 20]]
];
const rgb = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")})`;
const stars = Array.from({ length: 46 }, (_, i) => [(i * 83) % W, (i * 137) % 860, 0.6 + ((i * 7) % 10) / 8]);

export function start(host, api) {
  const layers = []; // { id, x, w, y } — y is the bottom edge, growing upwards (world units)
  let height = LAYERS.bunBottom.h;
  let cam = 0;
  let cur = null;
  let offcuts = [];
  let perfect = 0;
  let squash = 0;
  let dead = null;
  let lastId = "";
  layers.push({ id: "bunBottom", x: W / 2, w: START_W, y: 0 });

  const count = () => layers.length - 1;
  const speed = () => Math.min(430, 150 + count() * 8.5);

  function next() {
    const top = layers.at(-1);
    let id;
    do id = count() % 3 === 0 ? "patty" : pick(FILLINGS);
    while (id === lastId);
    lastId = id;
    const dir = count() % 2 ? -1 : 1;
    cur = { id, w: top.w, dir, x: dir > 0 ? -top.w / 2 + 30 : W + top.w / 2 - 30 };
  }

  function drop() {
    if (!cur || dead) return;
    const top = layers.at(-1);
    const off = cur.x - top.x;
    const overlap = top.w - Math.abs(off);
    const sy = screenY(height);
    if (overlap <= 4) {
      offcuts.push({ id: cur.id, x: cur.x, y: sy - 46, w: cur.w, vy: 0, vx: Math.sign(off) * 60, a: 0 });
      cur = null;
      api.sfx("thud");
      stage.shake(0.7);
      finish();
      return;
    }
    let w = overlap;
    let x = top.x + off / 2;
    const isPerfect = Math.abs(off) < 7;
    if (isPerfect) {
      perfect++;
      x = top.x;
      w = Math.min(START_W, top.w + (perfect >= 3 ? 14 : 0)); // three in a row: the burger grows back
      api.add(2 + Math.min(perfect, 5));
      stage.float(perfect >= 3 ? `מושלם ×${perfect}!` : "מושלם!", W / 2, sy - 90, "#fde68a", 26);
      stage.burst(x, sy, ["#fde68a", COLORS[cur.id], "#fff"], 18);
      stage.freeze(0.05);
      stage.shake(0.25);
      api.sfx("ding");
    } else {
      perfect = 0;
      const side = Math.sign(off);
      const cut = cur.w - overlap;
      offcuts.push({ id: cur.id, x: x + side * (overlap / 2 + cut / 2), y: sy, w: cut, vy: -60, vx: side * 90, a: 0 });
      api.add(1);
      api.sfx("pop");
      stage.shake(0.12);
    }
    layers.push({ id: cur.id, x, w, y: height });
    height += LAYERS[cur.id].h - 1;
    squash = 1;
    next();
  }

  /** Lost: drop the top bun on what stands, then zoom out to show the whole tower. */
  function finish() {
    const top = layers.at(-1);
    dead = { t: 0, bun: { x: top.x, w: top.w } };
  }

  const ground = () => stage.H - 70;
  const screenY = (y) => ground() - y + cam;

  function update(dt) {
    squash = Math.max(0, squash - dt * 5);
    cam = lerp(cam, Math.max(0, height - stage.H * 0.42), 1 - Math.exp(-dt * 6));
    if (cur) {
      cur.x += cur.dir * speed() * dt;
      const lim = cur.w / 2 - 30;
      if (cur.x > W + lim) (cur.x = W + lim), (cur.dir = -1);
      if (cur.x < -lim) (cur.x = -lim), (cur.dir = 1);
    }
    for (const o of offcuts) {
      o.vy += 1100 * dt;
      o.y += o.vy * dt;
      o.x += o.vx * dt;
      o.a += (o.vx / 60) * dt;
    }
    offcuts = offcuts.filter((o) => o.y < stage.H + 80);
    if (dead) {
      dead.t += dt;
      if (dead.t > 2.1 && !dead.sent) {
        dead.sent = true;
        api.over({ text: `${count()} שכבות במגדל` });
      }
    }
  }

  function draw(ctx) {
    const t = clamp(height / 1100, 0, 0.999) * (SKIES.length - 1);
    const i = Math.floor(t);
    const g = ctx.createLinearGradient(0, 0, 0, stage.H);
    g.addColorStop(0, rgb(SKIES[i][1], SKIES[i + 1][1], t - i));
    g.addColorStop(1, rgb(SKIES[i][0], SKIES[i + 1][0], t - i));
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, stage.H + 40);
    ctx.fillStyle = "#fff";
    for (const [x, y, r] of stars) {
      ctx.globalAlpha = clamp(height / 700 - 0.35, 0, 0.8);
      ctx.beginPath();
      ctx.arc(x, (y + cam * 0.15) % stage.H, r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    if (dead && dead.t > 0.7) {
      const full = height + 120;
      const k = 1 - (1 - clamp((dead.t - 0.7) / 0.8, 0, 1)) ** 3;
      const z = lerp(1, Math.min(1, (stage.H - 60) / full), k);
      ctx.translate(W / 2, ground());
      ctx.scale(z, z);
      ctx.translate(-W / 2, -ground() - cam * k);
    }
    const gy = screenY(0);
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.ellipse(W / 2, gy + 4, 165, 20, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#374151";
    ctx.beginPath();
    ctx.ellipse(W / 2, gy, 150, 14, 0, 0, 7);
    ctx.fill();
    layers.forEach((l, n) => {
      const y = screenY(l.y);
      if (!dead && (y < -60 || y > stage.H + 60)) return;
      const last = n === layers.length - 1 && squash > 0;
      ctx.save();
      if (last) {
        ctx.translate(l.x, y);
        ctx.scale(1 + squash * 0.07, 1 - squash * 0.28);
        ctx.translate(-l.x, -y);
      }
      drawLayer(ctx, l.id, l.x, y, l.w);
      ctx.restore();
    });
    if (dead) {
      const k = clamp(dead.t / 0.45, 0, 1);
      drawLayer(ctx, "bunTop", dead.bun.x, screenY(height) - (1 - k * k) * 400, Math.max(18, dead.bun.w));
    }
    ctx.restore();
    if (cur) {
      const y = screenY(height) - 46;
      const top = layers.at(-1);
      ctx.fillStyle = "rgba(255,255,255,.06)";
      ctx.fillRect(top.x - top.w / 2, y, top.w, 46);
      drawLayer(ctx, cur.id, cur.x, y, cur.w);
    }
    for (const o of offcuts) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.a);
      drawLayer(ctx, o.id, 0, 0, o.w);
      ctx.restore();
    }
  }

  const stage = createStage(host, { update, draw, tap: drop, reduced: api.reduced });
  next();
  return {
    stage,
    key(e) {
      if (e.key === " " || e.key === "Enter" || e.key === "ArrowDown") return drop(), true;
    },
    state: () => ({ cur, top: layers.at(-1), count: count(), dead }),
    drop
  };
}
