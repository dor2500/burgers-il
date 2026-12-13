/** "מטבח בלחץ": copy the customer's burger from the bottom up. Each correct burger adds time. */
import { burgerHeight, COLORS, drawBurger, drawLayer, FILLINGS, LAYERS } from "./art.js";
import { clamp, createStage, pick, shuffle, W } from "./kit.js";

const START = 45;
const FACES = ["🧑", "👩", "👨‍🦱", "👵", "🧔", "👩‍🦰", "👮", "👷", "🧕", "👨‍🎤", "🧑‍🚀", "🥷"];

export function start(host, api) {
  let time = START;
  let served = 0;
  let order = [];
  let built = [];
  let face = "🧑";
  let combo = 0;
  let drop = 0;
  let wobble = 0;
  let leaving = 0;
  let ended = 0;
  let intro = 1;

  host.classList.add("has-pad");
  const board = document.createElement("div");
  board.className = "arc-board";
  const pad = document.createElement("div");
  pad.className = "kitchen-pad";
  pad.setAttribute("role", "group");
  pad.setAttribute("aria-label", "תוספות");
  host.append(board, pad);
  FILLINGS.forEach((id, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.id = id;
    const c = document.createElement("canvas");
    c.width = 136;
    c.height = 56;
    const g = c.getContext("2d");
    g.scale(2, 2);
    drawLayer(g, id, 34, 25 - (id === "cheese" ? 5 : 0), 54);
    const label = document.createElement("span");
    label.textContent = LAYERS[id].label;
    const k = document.createElement("kbd");
    k.textContent = String(i + 1);
    b.append(c, label, k);
    pad.appendChild(b);
  });
  // pointerdown, not click: fast players tap quicker than clicks are recognised.
  pad.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button");
    if (b) add(b.dataset.id);
  });
  pad.addEventListener("click", (e) => {
    if (e.detail === 0 && e.target.closest("button")) add(e.target.closest("button").dataset.id); // keyboard / screen reader
  });

  function newOrder() {
    const n = clamp(2 + Math.floor(served / 2), 2, 7);
    order = shuffle(["patty", ...Array.from({ length: n - 1 }, () => pick(FILLINGS))]);
    built = [];
    face = pick(FACES);
    intro = 1;
  }

  function add(id) {
    if (ended || leaving || paused) return;
    if (order[built.length] !== id) {
      combo = 0;
      time -= 3;
      wobble = 1;
      api.sfx("thud");
      stage.shake(0.35);
      stage.float("פחות 3 שניות", W / 2, stage.H * 0.35, "#fca5a5", 22);
      const btn = pad.querySelector(`[data-id="${id}"]`);
      btn.classList.remove("is-wrong");
      void btn.offsetWidth;
      btn.classList.add("is-wrong");
      return;
    }
    built.push(id);
    drop = 1;
    api.sfx("pop");
    api.add(2);
    if (built.length < order.length) return;
    served++;
    combo++;
    const bonus = order.length * 4 + Math.min(combo, 10) * 2;
    time = Math.min(60, time + 2 + order.length * 0.9);
    api.add(bonus);
    api.sfx("ding");
    stage.float(`+${bonus}`, W * 0.28, stage.H * 0.3, "#86efac", 30);
    stage.burst(W * 0.28, stage.H * 0.5, ["#fde68a", "#f97316", COLORS[id]], 24, 320);
    leaving = 0.001;
  }

  function update(dt) {
    drop = Math.max(0, drop - dt * 7);
    wobble = Math.max(0, wobble - dt * 3.5);
    intro = Math.max(0, intro - dt * 4);
    if (ended) {
      if (ended > 0 && (ended -= dt) <= 0) {
        ended = -1;
        api.over({ text: served === 1 ? "לקוח אחד שבע" : `${served} לקוחות שבעים` });
      }
      return;
    }
    if (leaving) {
      leaving += dt;
      if (leaving > 0.65) {
        leaving = 0;
        newOrder();
      }
    } else time -= dt;
    if (time <= 0) {
      time = 0;
      ended = 0.7;
      api.sfx("thud");
    }
  }

  function draw(ctx) {
    const H = stage.H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#1b2436");
    g.addColorStop(1, "#2a1712");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.beginPath();
    ctx.roundRect(16, 14, W - 32, 24, 12);
    ctx.fill();
    const tw = (W - 40) * clamp(time / 60, 0, 1);
    ctx.fillStyle = time < 10 ? (Math.sin(stage.time * 12) > 0 ? "#ef4444" : "#b91c1c") : "#ea580c";
    ctx.beginPath();
    ctx.roundRect(W - 20 - tw, 18, tw, 16, 8);
    ctx.fill();
    stage.text(`${Math.ceil(time)} שנ׳`, W / 2, 27, 15, "#fff", { stroke: true });

    const counter = H - 30;
    const w = 136;
    const s = Math.min(1.15, (counter - 150) / (76 + order.length * 17));
    const paper = Math.max(56, counter - 8 - burgerHeight(order) * s - 72); // the ticket is as long as its burger
    // The order, on a paper ticket (right); the burger being built (left).
    const cx = W * 0.74;
    ctx.save();
    ctx.translate(intro ** 2 * 190, 0);
    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.roundRect(cx - 90, paper, 180, counter + 8 - paper, 10);
    ctx.fill();
    stage.text("ההזמנה", cx + 22, paper + 30, 18, "#44403c");
    ctx.font = "32px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(face, cx - 50, paper + 32);
    ctx.translate(cx, counter - 8);
    ctx.scale(s, s);
    drawBurger(ctx, order, 0, 0, w);
    ctx.restore();

    ctx.fillStyle = "#57341f";
    ctx.fillRect(-20, counter, W * 0.5 + 16, 60);
    ctx.save();
    ctx.translate(W * 0.25 + Math.sin(wobble * 30) * 6 * wobble - (leaving > 0.3 ? ((leaving - 0.3) / 0.35) ** 2 * 300 : 0), counter);
    ctx.scale(s, s);
    ctx.fillStyle = "#d1d5db";
    ctx.beginPath();
    ctx.ellipse(0, 2, 80, 8, 0, 0, 7);
    ctx.fill();
    ctx.scale(1 + drop * 0.05, 1 - drop * 0.12);
    const y = drawBurger(ctx, built, 0, 0, w, { top: false });
    if (leaving) drawLayer(ctx, "bunTop", 0, y - Math.max(0, 1 - leaving / 0.18) * 120, w);
    else {
      // Where the next layer goes
      ctx.strokeStyle = "rgba(255,255,255,.4)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-w / 2, y - 24, w, 20, 8);
      ctx.stroke();
    }
    ctx.restore();
    if (combo > 1) stage.text(`רצף ×${combo}`, W * 0.25, 64, 18, "#fdba74");
    stage.text("בונים מלמטה למעלה", W * 0.25, 88, 14, "#cbd5e1", { weight: 700 });
  }

  let paused = false;
  newOrder();
  const stage = createStage(board, { update, draw, reduced: api.reduced });
  return {
    stage,
    key(e, down) {
      const i = "12345678".indexOf(e.key);
      if (i < 0 || e.key.length !== 1) return false;
      if (down && !e.repeat) add(FILLINGS[i]);
      return true;
    },
    pause: () => (paused = true),
    resume: () => (paused = false),
    cleanup: () => host.classList.remove("has-pad"),
    state: () => ({ time, order, built, served, leaving }),
    put: add
  };
}
