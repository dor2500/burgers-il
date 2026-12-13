/** "אש על הגריל": patties cook on six spots. Tap in the golden window to flip, and again to serve. */
import { clamp, createStage, lerp, W } from "./kit.js";

const PERFECT = 0.62; // the golden window opens here, as a share of a side's cooking time; at 1 it burns
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], clamp(t, 0, 1)))).join(",")})`;
const RAW = [232, 120, 112];
const DONE = [122, 52, 22];
const CHAR = [28, 22, 22];

export function start(host, api) {
  const slots = Array.from({ length: 6 }, () => null);
  let lives = 3;
  let served = 0;
  let combo = 0;
  let spawnIn = 0.3;
  let smoke = [];
  let ended = 0;
  const level = () => 1 + served / 6;
  const sideTime = () => Math.max(1.7, 3.7 - level() * 0.22);
  const maxOn = () => Math.min(6, 2 + Math.floor(served / 4));

  const gridH = () => Math.min(540, stage.H - 120);
  const pos = (i) => [W / 2 + (i % 2 ? -1 : 1) * 92, (stage.H - gridH()) / 2 + 20 + gridH() * ((Math.floor(i / 2) + 0.5) / 3)];

  function burn(i) {
    const [x, y] = pos(i);
    slots[i] = null;
    lives--;
    combo = 0;
    api.lives(lives);
    api.sfx("thud");
    stage.shake(0.6);
    stage.burst(x, y, ["#18181b", "#52525b", "#f97316"], 18);
    stage.float("נשרף!", x, y, "#fca5a5", 24);
    if (lives <= 0 && !ended) ended = 0.9;
  }

  function act(i) {
    const p = slots[i];
    if (!p || ended || p.flip > 0) return;
    const [x, y] = pos(i);
    if (p.cook < PERFECT) {
      combo = 0;
      p.nudge = 1;
      stage.float("עוד לא!", x, y - 30, "#fecaca", 20);
      api.sfx("tick");
      return;
    }
    combo++;
    const pts = 5 + Math.min(15, combo);
    api.add(pts);
    stage.float(`+${pts}`, x, y - 34);
    if (p.side === 0) {
      p.side = 1;
      p.first = p.cook;
      p.cook = 0;
      p.flip = 1;
      api.sfx("sizzle");
      return;
    }
    served++;
    slots[i] = null;
    api.add(10);
    api.sfx("ding");
    stage.burst(x, y, ["#fde68a", "#f97316", "#fff"], 16);
    stage.shake(0.12);
    if (combo % 10 === 0) stage.float(`רצף ${combo}!`, W / 2, stage.H / 2, "#86efac", 30);
  }

  function tap(x, y) {
    let best = -1;
    let bd = 85;
    slots.forEach((p, i) => {
      const [px, py] = pos(i);
      const d = Math.hypot(px - x, py - y);
      if (p && d < bd) (bd = d), (best = i);
    });
    if (best >= 0) act(best);
  }

  function update(dt) {
    for (const s of smoke) (s.y -= 34 * dt), (s.r += 12 * dt), (s.life -= dt);
    smoke = smoke.filter((s) => s.life > 0);
    if (ended) {
      if (ended > 0 && (ended -= dt) <= 0) {
        ended = -1;
        api.over({ text: `${served} קציצות יצאו מהגריל` });
      }
      return;
    }
    spawnIn -= dt;
    const free = slots.flatMap((p, i) => (p ? [] : [i]));
    if (spawnIn <= 0 && 6 - free.length < maxOn()) {
      const i = free[Math.floor(Math.random() * free.length)];
      slots[i] = { side: 0, cook: 0, flip: 0, land: 1, nudge: 0, speed: 0.85 + Math.random() * 0.4 };
      spawnIn = Math.max(0.35, 1.3 - level() * 0.12);
    }
    slots.forEach((p, i) => {
      if (!p) return;
      p.land = Math.max(0, p.land - dt * 4);
      p.nudge = Math.max(0, p.nudge - dt * 4);
      if (p.flip > 0) {
        p.flip = Math.max(0, p.flip - dt * 3.2);
        return;
      }
      p.cook += (dt / sideTime()) * p.speed;
      if (p.cook > PERFECT && !api.reduced && Math.random() < dt * 8) {
        const [x, y] = pos(i);
        smoke.push({ x: x + (Math.random() - 0.5) * 50, y: y - 20, r: 5, life: 1, dark: p.cook > 0.85 });
      }
      if (p.cook >= 1) burn(i);
    });
  }

  function drawPatty(ctx, p, i) {
    const [x, y] = pos(i);
    const ready = p.cook >= PERFECT && !p.flip;
    const danger = p.cook > 0.86;
    ctx.save();
    ctx.translate(x + (p.nudge ? Math.sin(p.nudge * 22) * 5 : 0), y);
    const s = 1 + p.land * 0.4;
    ctx.translate(0, p.flip ? -Math.sin((1 - p.flip) * Math.PI) * 46 : 0);
    ctx.scale(s, s * (p.flip ? Math.max(0.12, Math.abs(Math.cos((1 - p.flip) * Math.PI))) : 1));
    // The side facing up: raw at first, then the grilled one.
    ctx.fillStyle = p.side ? mix(DONE, CHAR, (p.first - PERFECT) * 1.6) : mix(RAW, DONE, p.cook * 0.4);
    ctx.beginPath();
    for (let k = 0; k <= 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const r = 44 + Math.sin(a * 5 + i) * 1.6 + Math.sin(a * 8 + i * 2) * 1;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.35)";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (p.side) {
      ctx.strokeStyle = "rgba(20,8,4,.7)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      for (const o of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(-28 + Math.abs(o) * 0.4, o);
        ctx.lineTo(28 - Math.abs(o) * 0.4, o);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(255,255,255,.22)";
      for (const [a, b] of [[-18, -12], [10, -20], [20, 8], [-8, 16]]) {
        ctx.beginPath();
        ctx.ellipse(a, b, 5, 3, a, 0, 7);
        ctx.fill();
      }
    }
    ctx.restore();
    if (p.flip) return;

    const arc = (from, to, color, w) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.arc(x, y, 57, -Math.PI / 2 + from * Math.PI * 2, -Math.PI / 2 + to * Math.PI * 2);
      ctx.stroke();
    };
    arc(0, 1, "rgba(0,0,0,.65)", 10);
    arc(PERFECT, 1, "rgba(250,204,21,.45)", 10);
    arc(0, p.cook, danger ? "#ef4444" : ready ? "#facc15" : "#e7e5e4", 6);
    if (!ready) return;
    const pulse = api.reduced ? 1 : 1 + 0.08 * Math.sin(stage.time * 14);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    stage.text(p.side ? "הגישו!" : "הפכו!", 0, 0, 22, danger ? "#fecaca" : "#fef08a", { stroke: true });
    ctx.restore();
  }

  function draw(ctx) {
    const H = stage.H;
    ctx.fillStyle = "#120d0d";
    ctx.fillRect(-20, -20, W + 40, H + 40);
    const gh = gridH() + 40;
    const gy = (H - gh) / 2 + 20;
    ctx.fillStyle = "#292524";
    ctx.beginPath();
    ctx.roundRect(14, gy, W - 28, gh, 26);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(26, gy + 12, W - 52, gh - 24, 18);
    ctx.clip();
    const glow = api.reduced ? 0.5 : 0.5 + 0.1 * Math.sin(stage.time * 3.1) + 0.05 * Math.sin(stage.time * 7.3);
    const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 330);
    g.addColorStop(0, `rgba(249,115,22,${glow})`);
    g.addColorStop(0.6, `rgba(185,28,28,${glow * 0.8})`);
    g.addColorStop(1, "rgba(69,10,10,.8)");
    ctx.fillStyle = "#1c0f0a";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let y = gy + 20; y < gy + gh; y += 22) {
      ctx.fillStyle = "#0c0a09";
      ctx.fillRect(20, y, W - 40, 10);
      ctx.fillStyle = "rgba(255,255,255,.1)";
      ctx.fillRect(20, y, W - 40, 2);
    }
    ctx.restore();
    slots.forEach((p, i) => p && drawPatty(ctx, p, i));
    for (const s of smoke) {
      ctx.fillStyle = s.dark ? `rgba(40,40,40,${s.life * 0.4})` : `rgba(255,255,255,${s.life * 0.16})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 7);
      ctx.fill();
    }
    if (combo > 2) stage.text(`רצף ×${combo}`, W / 2, Math.max(24, gy - 18), 20, "#fdba74");
  }

  const stage = createStage(host, { update, draw, tap, reduced: api.reduced });
  api.lives(3);
  return {
    stage,
    key(e, down) {
      const i = "123456".indexOf(e.key);
      if (i < 0 || e.key.length !== 1) return false;
      if (down && !e.repeat) act(i);
      return true;
    },
    state: () => ({ slots, lives, served, PERFECT }),
    act
  };
}
