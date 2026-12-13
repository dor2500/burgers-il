/**
 * Canvas drawings of burger parts, shared by the arcade games and their cards.
 * Every layer is drawn by its bottom edge: drawLayer(ctx, id, centreX, bottomY, width) → its height.
 */
export const LAYERS = {
  bunBottom: { h: 26, label: "לחמנייה" },
  bunTop: { h: 46, label: "לחמנייה" },
  patty: { h: 24, label: "קציצה" },
  cheese: { h: 12, label: "צ׳דר" },
  lettuce: { h: 14, label: "חסה" },
  tomato: { h: 13, label: "עגבנייה" },
  onion: { h: 12, label: "בצל" },
  pickles: { h: 11, label: "חמוצים" },
  bacon: { h: 11, label: "בייקון" },
  egg: { h: 15, label: "ביצה" },
  sauce: { h: 10, label: "רוטב" },
  burnt: { h: 22, label: "שרוף" }
};
/** What can go between the buns. */
export const FILLINGS = ["patty", "cheese", "lettuce", "tomato", "onion", "pickles", "bacon", "egg"];
export const COLORS = {
  patty: "#7c2d12", cheese: "#facc15", lettuce: "#22c55e", tomato: "#ef4444", onion: "#d8b4fe", pickles: "#84cc16",
  bacon: "#dc2626", egg: "#fffbeb", sauce: "#fb923c", bunTop: "#f59e0b", bunBottom: "#d97706", burnt: "#3f3f46"
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Array.isArray(r) ? r.map((v) => Math.min(v, w / 2, h)) : Math.min(r, w / 2, h / 2));
}
function grad(ctx, y0, y1, ...stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

export function drawLayer(ctx, id, cx, bottom, w) {
  const h = LAYERS[id].h;
  const x = cx - w / 2;
  const y = bottom - h;
  ctx.save();
  switch (id) {
    case "bunBottom":
      rr(ctx, x, y, w, h, [6, 6, 18, 18]);
      ctx.fillStyle = grad(ctx, y, bottom, "#fcd34d", "#e08a12", "#a8500b");
      ctx.fill();
      ctx.fillStyle = "rgba(255,251,235,.55)";
      rr(ctx, x + 3, y, Math.max(0, w - 6), 5, 3);
      ctx.fill();
      break;
    case "bunTop": {
      rr(ctx, x, y, w, h, [w * 0.46, w * 0.46, 9, 9]);
      ctx.fillStyle = grad(ctx, y, bottom, "#fcd34d", "#ee9a1a", "#b45309");
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,.25)";
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.16, y + 12, w * 0.2, 5, -0.2, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#fff7d6";
      const n = Math.max(2, Math.round(w / 24));
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        ctx.save();
        ctx.translate(x + w * (0.2 + t * 0.6), y + 14 + (i % 2) * 11 + Math.abs(t - 0.5) * 10);
        ctx.rotate(((i * 47) % 90) / 57 - 0.6);
        ctx.beginPath();
        ctx.ellipse(0, 0, 2, 3.6, 0, 0, 7);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "patty":
    case "burnt": {
      const burnt = id === "burnt";
      rr(ctx, x, y, w, h, 11);
      ctx.fillStyle = burnt ? grad(ctx, y, bottom, "#3f3f46", "#18181b") : grad(ctx, y, bottom, "#a04a20", "#6b2710", "#431407");
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = burnt ? "rgba(249,115,22,.75)" : "rgba(30,8,2,.5)";
      ctx.lineWidth = burnt ? 1.6 : 4;
      for (let i = x - 4; i < x + w; i += burnt ? 14 : 20) {
        ctx.beginPath();
        ctx.moveTo(i, bottom);
        ctx.lineTo(i + 8, y);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "rgba(255,214,170,.2)";
      rr(ctx, x + 6, y + 3, Math.max(0, w - 12), 3, 2);
      ctx.fill();
      break;
    }
    case "cheese": {
      ctx.fillStyle = grad(ctx, y, bottom + 8, "#fde047", "#f59e0b");
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + 6);
      const teeth = Math.max(1, Math.round(w / 56));
      for (let i = teeth - 1; i >= 0; i--) {
        const c = x + (w * (i + 0.5)) / teeth;
        const half = Math.min(13, w / teeth / 2);
        ctx.lineTo(c + half, y + 6);
        ctx.quadraticCurveTo(c, bottom + 14, c - half, y + 6);
      }
      ctx.lineTo(x, y + 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "lettuce": {
      ctx.fillStyle = grad(ctx, y, bottom, "#86efac", "#22c55e", "#15803d");
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      const n = Math.max(2, Math.round(w / 18));
      for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x + (w * (i + 0.5)) / n, y - 6, x + (w * (i + 1)) / n, y + 4);
      for (let i = n; i > 0; i--) ctx.quadraticCurveTo(x + (w * (i - 0.5)) / n, bottom + 8, x + (w * (i - 1)) / n, y + 8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "tomato":
      rr(ctx, x, y, w, h, 6);
      ctx.fillStyle = grad(ctx, y, bottom, "#f87171", "#dc2626", "#991b1b");
      ctx.fill();
      ctx.fillStyle = "#fecaca";
      for (let i = x + 12; i < x + w - 8; i += 18) {
        ctx.beginPath();
        ctx.ellipse(i, y + h / 2, 3.5, 2, 0, 0, 7);
        ctx.fill();
      }
      break;
    case "onion": {
      const n = Math.max(1, Math.round(w / 34));
      ctx.lineWidth = 4;
      for (let i = 0; i < n; i++) {
        ctx.strokeStyle = i % 2 ? "#c084fc" : "#e9d5ff";
        ctx.beginPath();
        ctx.ellipse(x + (w * (i + 0.5)) / n, y + h / 2, Math.max(2, w / n / 2 - 1), h / 2 - 2, 0, 0, 7);
        ctx.stroke();
      }
      break;
    }
    case "pickles": {
      const n = Math.max(1, Math.round(w / 30));
      for (let i = 0; i < n; i++) {
        rr(ctx, x + (w * i) / n + 1, y + (i % 2) * 2, w / n - 2, h - 2, 5);
        ctx.fillStyle = grad(ctx, y, bottom, "#bef264", "#4d7c0f");
        ctx.fill();
      }
      break;
    }
    case "bacon": {
      const path = () => {
        ctx.beginPath();
        const n = Math.max(2, Math.round(w / 22));
        ctx.moveTo(x, y + h / 2);
        for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x + (w * (i + 0.5)) / n, y + h / 2 + (i % 2 ? 7 : -7), x + (w * (i + 1)) / n, y + h / 2);
      };
      path();
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#991b1b";
      ctx.stroke();
      path();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#fda4af";
      ctx.stroke();
      break;
    }
    case "egg":
      rr(ctx, x, y + 6, w, h - 6, 6);
      ctx.fillStyle = grad(ctx, y, bottom, "#ffffff", "#e7e5e4");
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, y + 7, Math.min(16, w * 0.22), 7, 0, Math.PI, 0);
      ctx.fillStyle = grad(ctx, y, y + 8, "#fcd34d", "#f59e0b");
      ctx.fill();
      break;
    case "sauce":
      rr(ctx, x, y, w, 6, 3);
      ctx.fillStyle = "#fb923c";
      ctx.fill();
      break;
  }
  ctx.restore();
  return h;
}

/** A whole burger standing on `bottom`; returns its top y. */
export function drawBurger(ctx, fillings, cx, bottom, w, { top = true, ghost = 0 } = {}) {
  let y = bottom;
  y -= drawLayer(ctx, "bunBottom", cx, y, w) - 2;
  fillings.forEach((id, i) => {
    ctx.save();
    if (ghost && i >= ghost) ctx.globalAlpha = 0.28;
    y -= drawLayer(ctx, id, cx, y, w * (id === "lettuce" ? 1.1 : id === "cheese" ? 1.05 : 1)) - 1;
    ctx.restore();
  });
  if (top) y -= drawLayer(ctx, "bunTop", cx, y, w);
  return y;
}
export const burgerHeight = (fillings, top = true) =>
  fillings.reduce((s, id) => s + LAYERS[id].h - 1, LAYERS.bunBottom.h - 2) + (top ? LAYERS.bunTop.h : 0);
