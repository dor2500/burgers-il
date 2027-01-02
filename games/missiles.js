/** "כיפת בורגר": sauce missiles fall on three burgers; tap the sky to launch patties that blow them up. */
import { drawBurger, drawLayer } from "./art.js";
import { clamp, createStage, lerp, pick, W } from "./kit.js";

const MAGAZINE = 6;
const RELOAD = 0.42; // seconds per patty
const PATTY_SPEED = 760;
const GRILLS = [133, 267]; // the nearer one fires
const KINDS = {
  ketchup: { body: "#dc2626", dark: "#7f1d1d", cap: "#fecaca", trail: "248,113,113", speed: 1, size: 1 },
  mustard: { body: "#facc15", dark: "#a16207", cap: "#fef9c3", trail: "250,204,21", speed: 1.15, size: 1 },
  chili: { body: "#ea580c", dark: "#7c2d12", cap: "#4ade80", trail: "251,146,60", speed: 1.8, size: 0.8 },
  mayo: { body: "#f5f5f4", dark: "#a8a29e", cap: "#60a5fa", trail: "231,229,228", speed: 0.85, size: 1.15 },
  boss: { body: "#b91c1c", dark: "#450a0a", cap: "#facc15", trail: "248,113,113", speed: 0.5, size: 2.3 }
};

export function start(host, api) {
  const burgers = [66, 200, 334].map((x) => ({ x, alive: true, pop: 0 }));
  let missiles = [];
  let patties = [];
  let blasts = [];
  let splats = [];
  let fries = null;
  let queue = [];
  let wave = 0;
  let spawnIn = 0;
  let banner = null; // { t, title, sub } shown between waves
  let ammo = MAGAZINE;
  let reload = 0;
  let frenzy = 0; // seconds of unlimited patties left
  let hurt = 0;
  let ended = 0;
  let downed = 0;
  const aim = { x: W / 2, y: 260, shown: false };
  const keys = new Set();
  const stars = Array.from({ length: 46 }, () => [Math.random() * W, Math.random(), 0.6 + Math.random() * 1.2]);
  const groundY = () => stage.H - 54;
  const alive = () => burgers.filter((b) => b.alive);

  function nextWave() {
    wave++;
    const pool = ["ketchup", "ketchup", "mustard"];
    if (wave >= 3) pool.push("mayo");
    if (wave >= 4) pool.push("chili");
    if (wave >= 7) pool.push("chili", "mayo");
    queue = Array.from({ length: Math.min(30, 5 + wave * 2) }, () => pick(pool));
    if (wave % 5 === 0) queue.splice(Math.floor(queue.length / 2), 0, "boss");
    spawnIn = 0.3;
    if (wave >= 2) fries = { x: -40, y: 130 + Math.random() * 110, wait: 3 + Math.random() * 5, dir: 1 };
    if (fries && Math.random() < 0.5) Object.assign(fries, { x: W + 40, dir: -1 });
    const news = { 1: "לחצו על השמיים כדי לירות", 3: "זהירות, מיונז מתפצל!", 4: "הצ׳ילי מהיר במיוחד!", 5: "בקבוק ענק בדרך! צריך 3 פגיעות" };
    banner = { t: 1.7, title: `גל ${wave}`, sub: news[wave] || (wave % 5 === 0 ? "בקבוק ענק בדרך!" : "") };
  }

  function launch(kind, x, y, tx) {
    const k = KINDS[kind];
    const gy = groundY() - 20;
    const d = Math.hypot(tx - x, gy - y) || 1;
    const v = Math.min(210, 62 + wave * 10) * k.speed;
    missiles.push({ kind, x, y, sx: x, sy: y, vx: ((tx - x) / d) * v, vy: ((gy - y) / d) * v, hp: kind === "boss" ? 3 : 1, split: kind === "mayo" ? stage.H * (0.3 + Math.random() * 0.15) : 0 });
  }
  function target() {
    const list = alive();
    return list.length && Math.random() < 0.8 ? pick(list).x + (Math.random() - 0.5) * 24 : 20 + Math.random() * (W - 40);
  }

  function fire(x, y) {
    if (ended || (ammo < 1 && !frenzy)) {
      if (!ended) stage.float("טוען קציצות…", W / 2, groundY() - 90, "#fca5a5", 18);
      return;
    }
    const tx = clamp(x, 8, W - 8);
    const ty = clamp(y, 20, groundY() - 70);
    const gx = Math.abs(tx - GRILLS[0]) <= Math.abs(tx - GRILLS[1]) ? GRILLS[0] : GRILLS[1];
    const sy = groundY() - 16;
    if (!frenzy) ammo--;
    patties.push({ x: gx, y: sy, sx: gx, sy, tx, ty, t: 0, d: Math.hypot(tx - gx, ty - sy) / PATTY_SPEED });
    api.sfx("sizzle");
  }

  function explode(x, y, chain, max = 48) {
    blasts.push({ x, y, t: 0, r: 0, max, chain, hits: new Set() });
  }
  const radius = (b) => (b.t < 0.16 ? b.max * (b.t / 0.16) : b.t < 0.5 ? b.max : b.max * Math.max(0, 1 - (b.t - 0.5) / 0.22));

  function strike(m, b) {
    b.hits.add(m);
    const k = KINDS[m.kind];
    if (--m.hp > 0) {
      stage.burst(m.x, m.y, [k.body, k.cap], 8, 180);
      stage.float(`עוד ${m.hp}`, m.x, m.y - 30, "#fde68a", 20);
      api.sfx("thud");
      return;
    }
    m.done = true;
    downed++;
    const chain = b.chain + 1;
    const pts = (m.kind === "boss" ? 100 : m.kind === "chili" ? 20 : 10) * Math.min(5, chain);
    api.add(pts);
    api.sfx("pop");
    stage.float(chain > 1 ? `+${pts} ×${Math.min(5, chain)}` : `+${pts}`, m.x, m.y - 12, chain > 1 ? "#86efac" : "#fde68a", 18 + Math.min(5, chain) * 2);
    stage.burst(m.x, m.y, [k.body, k.dark, "#fff"], m.kind === "boss" ? 34 : 10, m.kind === "boss" ? 380 : 220);
    if (m.kind === "boss") stage.shake(0.5);
    explode(m.x, m.y, chain, m.kind === "boss" ? 96 : 38);
  }

  function bonus() {
    const lost = burgers.find((b) => !b.alive);
    stage.burst(fries.x, fries.y, ["#facc15", "#dc2626", "#fff"], 20, 300);
    if (lost) {
      lost.alive = true;
      lost.pop = 1;
      api.lives(alive().length);
      stage.float("המבורגר חדש!", fries.x, fries.y, "#86efac", 24);
    } else {
      frenzy = 6;
      ammo = MAGAZINE;
      stage.float("קציצות בלי הגבלה!", clamp(fries.x, 110, W - 110), fries.y, "#fde68a", 24);
    }
    fries = null;
    api.sfx("ding");
  }

  function land(m) {
    m.done = true;
    const k = KINDS[m.kind];
    const gy = groundY();
    splats.push({ x: m.x, w: 14 * k.size + Math.random() * 10, color: k.body, life: 7 });
    stage.burst(m.x, Math.min(m.y, gy - 8), [k.body, k.dark], 14, 260);
    const reach = m.kind === "boss" ? 90 : 42;
    const hit = alive().filter((b) => Math.abs(b.x - m.x) < reach);
    if (!hit.length) return;
    for (const b of hit) {
      b.alive = false;
      stage.burst(b.x, gy - 30, ["#f59e0b", "#7c2d12", "#22c55e", "#ef4444"], 26, 340);
    }
    hurt = 1;
    stage.shake(0.7);
    stage.freeze(0.07);
    api.sfx("thud");
    api.lives(alive().length);
    stage.float(alive().length ? "איבדנו המבורגר!" : "המטבח נפל!", W / 2, stage.H * 0.45, "#fca5a5", 28);
    if (!alive().length) ended = 1.1;
  }

  function update(dt) {
    hurt = Math.max(0, hurt - dt * 2.2);
    for (const b of burgers) b.pop = Math.max(0, b.pop - dt * 3);
    for (const s of splats) s.life -= dt;
    splats = splats.filter((s) => s.life > 0);
    const kx = (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
    const ky = (keys.has("ArrowDown") ? 1 : 0) - (keys.has("ArrowUp") ? 1 : 0);
    aim.x = clamp(aim.x + kx * 420 * dt, 8, W - 8);
    aim.y = clamp(aim.y + ky * 420 * dt, 20, groundY() - 70);

    frenzy = Math.max(0, frenzy - dt);
    if (ammo < MAGAZINE && (reload += dt) >= RELOAD) {
      ammo++;
      reload = 0;
    }
    for (const p of patties) {
      p.t += dt / p.d;
      const t = Math.min(1, p.t);
      p.x = lerp(p.sx, p.tx, t);
      p.y = lerp(p.sy, p.ty, t);
      if (p.t >= 1) explode(p.tx, p.ty, 0);
    }
    patties = patties.filter((p) => p.t < 1);

    for (const m of missiles) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.split && m.y > m.split && !ended) {
        m.done = true;
        stage.burst(m.x, m.y, ["#f5f5f4", "#60a5fa"], 8, 160);
        for (const o of [-1, 0, 1]) launch(o ? "ketchup" : "mustard", m.x, m.y, clamp(m.x + o * 110, 20, W - 20));
      } else if (m.y >= groundY() - 20 || (m.y >= groundY() - 96 && burgers.some((b) => b.alive && Math.abs(b.x - m.x) < 32))) {
        if (ended) m.done = true;
        else land(m);
      }
    }
    for (const b of [...blasts]) {
      b.t += dt;
      b.r = radius(b);
      for (const m of missiles) {
        if (!m.done && !b.hits.has(m) && Math.hypot(m.x - b.x, m.y - b.y) < b.r + 9 * KINDS[m.kind].size) strike(m, b);
      }
      if (fries && !ended && Math.hypot(fries.x - b.x, fries.y - b.y) < b.r + 20) bonus();
    }
    blasts = blasts.filter((b) => b.t < 0.72);
    missiles = missiles.filter((m) => !m.done);

    if (ended) {
      if (ended > 0 && (ended -= dt) <= 0) {
        ended = -1;
        api.over({ text: `הגעתם לגל ${wave} ויירטתם ${downed} בקבוקים` });
      }
      return;
    }
    if (fries && (fries.wait -= dt) < 0) {
      fries.x += fries.dir * 62 * dt;
      if (fries.x < -50 || fries.x > W + 50) fries = null;
    }
    if (banner) {
      if ((banner.t -= dt) <= 0) banner = null;
      return;
    }
    if (queue.length) {
      spawnIn -= dt;
      if (spawnIn <= 0) {
        launch(queue.pop(), 20 + Math.random() * (W - 40), -24, target());
        spawnIn = Math.max(0.28, 1.25 - wave * 0.09) * (0.6 + Math.random() * 0.8);
      }
    } else if (!missiles.length) {
      const pts = wave * 5 + alive().length * 10;
      api.add(pts);
      api.sfx("ding");
      stage.float(`הגל נהדף! +${pts}`, W / 2, stage.H * 0.56, "#86efac", 24);
      nextWave();
    }
  }

  /** A sauce bottle flying nozzle first. */
  function drawBottle(ctx, m) {
    const k = KINDS[m.kind];
    const v = Math.hypot(m.vx, m.vy);
    const len = Math.min(m.kind === "boss" ? 150 : 90, Math.hypot(m.x - m.sx, m.y - m.sy));
    const ex = m.x - (m.vx / v) * len;
    const ey = m.y - (m.vy / v) * len;
    if (len > 1) {
      const g = ctx.createLinearGradient(m.x, m.y, ex, ey);
      g.addColorStop(0, `rgba(${k.trail},.75)`);
      g.addColorStop(1, `rgba(${k.trail},0)`);
      ctx.strokeStyle = g;
      ctx.lineWidth = 7 * k.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(Math.atan2(m.vy, m.vx) - Math.PI / 2);
    ctx.scale(k.size, k.size);
    ctx.fillStyle = k.dark; // fins
    ctx.beginPath();
    ctx.moveTo(-7, -16);
    ctx.lineTo(-14, -25);
    ctx.lineTo(14, -25);
    ctx.lineTo(7, -16);
    ctx.fill();
    ctx.fillStyle = k.body;
    ctx.beginPath();
    ctx.roundRect(-8, -21, 16, 27, [4, 4, 5, 5]);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.3)";
    ctx.fillRect(-5, -18, 3, 20);
    ctx.fillStyle = k.dark;
    ctx.fillRect(-8, -12, 16, 7);
    ctx.fillStyle = k.cap;
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(6, 6);
    ctx.lineTo(1.5, 17);
    ctx.lineTo(-1.5, 17);
    ctx.fill();
    ctx.restore();
  }

  function drawFries(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(253,230,138,.16)";
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#fcd34d";
    for (let i = 0; i < 6; i++) ctx.fillRect(-14 + i * 5, -20 + ((i * 7) % 9), 4, 26);
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-17, -4);
    ctx.quadraticCurveTo(0, 5, 17, -4);
    ctx.lineTo(12, 20);
    ctx.lineTo(-12, 20);
    ctx.fill();
    ctx.restore();
  }

  function draw(ctx) {
    const H = stage.H;
    const gy = groundY();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0b1026");
    g.addColorStop(0.65, "#3b1d4a");
    g.addColorStop(1, "#9a3412");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    for (const [x, y, r] of stars) ctx.fillRect(x, y * H * 0.6, r, r);
    // A cheese moon
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(326, 84, 25, 0, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(217,119,6,.35)";
    for (const [x, y, r] of [[318, 76, 6], [335, 90, 5], [331, 72, 3]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(11,15,30,.6)";
    [64, 100, 48, 122, 82, 56, 110, 72, 94, 52].forEach((h, i) => ctx.fillRect(i * 41 - 6, gy - h, 38, h));
    ctx.fillStyle = "#292524";
    ctx.fillRect(-20, gy, W + 40, 90);
    ctx.fillStyle = "rgba(255,255,255,.14)";
    ctx.fillRect(-20, gy, W + 40, 3);
    for (const s of splats) {
      ctx.globalAlpha = clamp(s.life, 0, 0.85);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.ellipse(s.x, gy + 4, s.w, 5, 0, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const x of GRILLS) {
      const a = Math.atan2(aim.y - gy, aim.x - x);
      ctx.save();
      ctx.translate(x, gy - 8);
      ctx.rotate(clamp(a, -Math.PI + 0.3, -0.3));
      ctx.fillStyle = "#78716c";
      ctx.beginPath();
      ctx.roundRect(0, -7, 30, 14, 4);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#57534e";
      ctx.beginPath();
      ctx.arc(x, gy, 17, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = frenzy ? "#facc15" : "#f97316";
      ctx.fillRect(x - 11, gy - 5, 22, 3);
    }
    for (const b of burgers) {
      if (b.alive) drawBurger(ctx, ["patty", "cheese", "lettuce"], b.x, gy + 2 - b.pop * 40, 70);
      else {
        drawLayer(ctx, "burnt", b.x - 8, gy + 2, 48);
        drawLayer(ctx, "bunBottom", b.x + 14, gy + 4, 30);
      }
    }

    if (fries && fries.wait < 0) drawFries(ctx, fries.x, fries.y + (api.reduced ? 0 : Math.sin(stage.time * 3) * 6));
    for (const m of missiles) drawBottle(ctx, m);
    for (const p of patties) {
      ctx.strokeStyle = "rgba(253,186,116,.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of [-5, 5]) ctx.moveTo(p.tx - 5, p.ty + s), ctx.lineTo(p.tx + 5, p.ty - s);
      ctx.stroke();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(stage.time * 14);
      ctx.scale(0.55, 0.55);
      drawLayer(ctx, "patty", 0, 12, 50);
      ctx.restore();
    }
    for (const b of blasts) {
      if (b.r <= 0) continue;
      const f = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      f.addColorStop(0, "rgba(255,251,235,.95)");
      f.addColorStop(0.45, "rgba(253,224,71,.85)");
      f.addColorStop(0.85, "rgba(249,115,22,.7)");
      f.addColorStop(1, "rgba(220,38,38,.25)");
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, 7);
      ctx.fill();
    }

    if (aim.shown) {
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(aim.x, aim.y, 13, 0, 7);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.moveTo(aim.x + dx * 8, aim.y + dy * 8), ctx.lineTo(aim.x + dx * 19, aim.y + dy * 19);
      ctx.stroke();
    }
    // Magazine
    for (let i = 0; i < MAGAZINE; i++) {
      ctx.globalAlpha = frenzy || i < ammo ? 1 : 0.22;
      ctx.save();
      ctx.translate(W / 2 + (i - (MAGAZINE - 1) / 2) * 34, gy + 38);
      ctx.scale(0.55, 0.55);
      drawLayer(ctx, "patty", 0, 0, 52);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (frenzy) stage.text("בלי הגבלה!", W / 2, gy - 96, 17, "#fde68a", { stroke: true });
    if (banner) {
      ctx.globalAlpha = clamp(banner.t * 3, 0, 1);
      stage.text(banner.title, W / 2, H * 0.36, 46, "#fff", { stroke: true });
      if (banner.sub) stage.text(banner.sub, W / 2, H * 0.36 + 42, 19, "#fde68a", { stroke: true });
      ctx.globalAlpha = 1;
    }
    if (hurt) {
      ctx.fillStyle = `rgba(239,68,68,${hurt * 0.25})`;
      ctx.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  const stage = createStage(host, {
    update, draw, tap: fire, reduced: api.reduced,
    move(x, y) {
      aim.x = x;
      aim.y = y;
      aim.shown = false;
    }
  });
  nextWave();
  api.lives(3);
  return {
    stage,
    key(e, down) {
      if (e.key === " " || e.key === "Enter") {
        if (down && !e.repeat) fire(aim.x, aim.y);
      } else if (!e.key.startsWith("Arrow")) return false;
      else down ? keys.add(e.key) : keys.delete(e.key);
      aim.shown = true;
      return true;
    },
    pause: () => keys.clear(),
    state: () => ({ missiles, patties, blasts, burgers, fries, wave, ammo, frenzy, queue, downed }),
    fire
  };
}
