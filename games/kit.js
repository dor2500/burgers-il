/**
 * The canvas stage the action games run on: a 400-unit-wide portrait world scaled to its host, a
 * clamped game loop, trauma-based shake, hit-stop, particles and floating score text.
 * With prefers-reduced-motion there is no shake, hit-stop or particles (the games still play).
 */
export const W = 400;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const FONT = '"Rubik", "Heebo", system-ui, sans-serif';

export function createStage(host, { update, draw, tap, move, reduced }) {
  const canvas = document.createElement("canvas");
  canvas.className = "arc-canvas";
  host.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const stage = { W, H: 640, ctx, canvas, trauma: 0, time: 0 };
  let scale = 1;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let stop = 0;
  let parts = [];
  let texts = [];

  let ready = false;
  function resize() {
    const hw = host.clientWidth;
    const hh = host.clientHeight;
    if (!hw || !hh) return;
    stage.H = clamp((hh / hw) * W, 520, 860);
    scale = Math.min(hw / W, hh / stage.H);
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${stage.H * scale}px`;
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(stage.H * scale * dpr);
    if (ready && !raf) render();
  }

  function step(dt) {
    if (stop > 0) {
      stop -= dt;
      return;
    }
    stage.time += dt;
    update(dt);
    stage.trauma = Math.max(0, stage.trauma - dt * 1.8);
    for (const p of parts) {
      p.life -= dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
    }
    parts = parts.filter((p) => p.life > 0);
    for (const t of texts) t.life -= dt;
    texts = texts.filter((t) => t.life > 0);
  }

  function render() {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.clearRect(0, 0, W, stage.H);
    ctx.save();
    if (stage.trauma > 0 && !reduced) {
      const s = stage.trauma ** 2;
      const t = stage.time * 32;
      ctx.translate(10 * s * Math.sin(t * 1.7), 8 * s * Math.sin(t * 2.3));
    }
    draw(ctx);
    for (const p of parts) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life * 2.5, 0, 1);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    for (const t of texts) {
      const k = 1 - t.life / t.max;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.5 : 1.1 - Math.min(0.1, (k - 0.15) * 0.5);
      ctx.save();
      ctx.globalAlpha = clamp(t.life * 3, 0, 1);
      ctx.translate(t.x, t.y - (reduced ? 0 : k * 42));
      ctx.scale(pop, pop);
      stage.text(t.text, 0, 0, t.size, t.color, { stroke: true });
      ctx.restore();
    }
    ctx.restore();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Two half steps on slow frames keep the motion (and the hit tests) steady.
    if (dt > 0.025) {
      step(dt / 2);
      step(dt / 2);
    } else step(dt);
    render();
  }

  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * stage.H];
  };
  // The whole play area listens, so taps beside a narrow canvas count too.
  const onDown = (e) => {
    if (!raf) return;
    e.preventDefault();
    const [x, y] = toWorld(e);
    move?.(x, y);
    tap?.(x, y);
  };
  const onMove = (e) => raf && move?.(...toWorld(e));
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointermove", onMove);
  const ro = new ResizeObserver(resize);
  ro.observe(host); // fires after start() returns, and draws the first frame
  resize();
  ready = true;

  return Object.assign(stage, {
    step,
    render,
    play() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    pause() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      canvas.remove();
    },
    shake(amount) {
      stage.trauma = Math.min(1, stage.trauma + amount);
    },
    freeze(seconds) {
      if (!reduced) stop = Math.max(stop, seconds);
    },
    burst(x, y, colors, n = 14, power = 260) {
      if (reduced) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = power * (0.35 + Math.random() * 0.65);
        parts.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, a, va: (Math.random() - 0.5) * 14,
          size: 4 + Math.random() * 6, life: 0.5 + Math.random() * 0.4, color: pick(colors)
        });
      }
    },
    float(text, x, y, color = "#fde68a", size = 22) {
      texts.push({ text, x, y, color, size, life: 0.9, max: 0.9 });
    },
    text(str, x, y, size, color, { align = "center", stroke = false, weight = 900 } = {}) {
      ctx.direction = "rtl";
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.font = `${weight} ${size}px ${FONT}`;
      if (stroke) {
        ctx.lineJoin = "round";
        ctx.lineWidth = size / 5;
        ctx.strokeStyle = "rgba(11,15,25,.85)";
        ctx.strokeText(str, x, y);
      }
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
    }
  });
}
