// BLOOMVALE — every pixel the game shows: the seasonal garden, the
// gardener with her watering can, the season calendar, the seed and
// harvest inventory, and the title / pause / end screens.
import {
  VIEW_W, VIEW_H, TOPBAR_H, GARDEN, SIDEBAR, COLS, ROWS,
  DAYS_PER_SEASON, SEASONS, TOTAL_DAYS, GOAL_WEALTH, DAY_SECONDS,
  PALETTE, FONT, GARDENER_RADIUS,
} from './config.js';
import { CROPS, CROP_ORDER, sellPrice, stageOf } from './crops.js';
import { plotRect, TOOL_HOE, TOOL_SEED, TOOL_WATER, TOOL_HARVEST, TOOLS, TOOL_NAMES } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Sidebar hit regions, in logical coords: main.js routes clicks through these. */
export function layout() {
  const x = SIDEBAR.x;
  const w = SIDEBAR.w;
  const tools = [];
  const toolW = (w - 12) / 2;
  for (let i = 0; i < 4; i += 1) {
    tools.push({
      x: x + 6 + (i % 2) * (toolW + 6),
      y: 116 + Math.floor(i / 2) * 52,
      w: toolW,
      h: 46,
    });
  }
  const seedRows = [];
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    seedRows.push({ x: x + 6, y: 258 + i * 40, w: w - 12, h: 36 });
  }
  return {
    tools,
    seedRows,
    buyButtons: seedRows.map((r) => ({ x: r.x + r.w - 56, y: r.y + 5, w: 50, h: 26 })),
    endDay: { x: x + 6, y: 646, w: w - 12, h: 44 },
    sellAll: { x: x + 6, y: 548, w: w - 12, h: 40 },
    harvestPanel: { x: x + 6, y: 478, w: w - 12, h: 122 },
  };
}

/** Which sidebar region a logical point hits, or null. */
export function sidebarHit(x, y) {
  const L = layout();
  for (let i = 0; i < L.tools.length; i += 1) {
    const r = L.tools[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'tool', index: i };
  }
  for (let i = 0; i < L.buyButtons.length; i += 1) {
    const r = L.buyButtons[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'buy', crop: CROP_ORDER[i] };
  }
  for (let i = 0; i < L.seedRows.length; i += 1) {
    const r = L.seedRows[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'seed', crop: CROP_ORDER[i] };
  }
  const e = L.endDay;
  if (x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h) return { kind: 'endDay' };
  const s = L.sellAll;
  if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { kind: 'sellAll' };
  return null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let ox = 0;
  let oy = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width));
    canvas.height = Math.max(1, Math.round(rect.height));
    scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    ox = (canvas.width - VIEW_W * scale) / 2;
    oy = (canvas.height - VIEW_H * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  function panel(x, y, w, h, fill) {
    ctx.fillStyle = fill || PALETTE.panel;
    rr(ctx, x, y, w, h, 12);
    ctx.fill();
  }

  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color || PALETTE.text;
    ctx.font = `${weight || 400} ${size}px ${FONT}`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  // ---- crops ----
  function drawCrop(plot, index) {
    const crop = plot.crop;
    const r = plotRect(index);
    const cx = r.cx;
    const base = r.y + r.h - 22;
    const def = CROPS[crop.type];
    const stage = stageOf(crop);
    const sway = Math.sin(Date.now() / 700 + index) * 1.5;
    const j = hash(index);
    if (stage === 0) {
      ctx.fillStyle = def.leaf;
      ctx.beginPath();
      ctx.ellipse(cx - 6, base - 6, 5, 8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 6, base - 6, 5, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.arc(cx, base - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const h = stage === 1 ? 22 : stage === 2 ? 36 : 48;
    // Stem + leaves.
    ctx.strokeStyle = def.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, base);
    ctx.quadraticCurveTo(cx + sway, base - h / 2, cx + sway * 1.4, base - h);
    ctx.stroke();
    ctx.fillStyle = def.leaf;
    for (const [dx, dy, rot] of [[-14, -h * 0.45, -0.7], [14, -h * 0.55, 0.7], [-9, -h * 0.8, -0.4], [9, -h * 0.85, 0.4]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, base + dy, 9, 5, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 2) {
      ctx.fillStyle = def.fruit;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(cx - 8 + j * 4, base - h * 0.7, 4, 0, Math.PI * 2);
      ctx.arc(cx + 9 - j * 4, base - h * 0.55, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (stage === 3) {
      if (crop.type === 'carrot') {
        ctx.fillStyle = def.fruit;
        ctx.beginPath();
        ctx.moveTo(cx - 11, base - 14);
        ctx.lineTo(cx + 11, base - 14);
        ctx.lineTo(cx + 2, base + 4);
        ctx.lineTo(cx - 2, base + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#388e3c';
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath();
          ctx.ellipse(cx + i * 7, base - 24, 4, 10, i * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (crop.type === 'pumpkin') {
        ctx.fillStyle = def.fruit;
        ctx.beginPath();
        ctx.ellipse(cx, base - 12, 22, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#bf5b00';
        ctx.lineWidth = 2;
        for (const dx of [-9, 0, 9]) {
          ctx.beginPath();
          ctx.ellipse(cx, base - 12, 8 + Math.abs(dx) * 0.4, 16, 0, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#8d6e63';
        ctx.fillRect(cx - 2, base - 32, 4, 8);
      } else if (crop.type === 'cabbage') {
        ctx.fillStyle = '#9ccc65';
        ctx.beginPath();
        ctx.arc(cx, base - 14, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = def.fruit;
        ctx.beginPath();
        ctx.arc(cx, base - 14, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#aed581';
        ctx.beginPath();
        ctx.arc(cx - 5, base - 18, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Strawberry / tomato: round fruits hanging on the vine.
        const spots = crop.type === 'strawberry'
          ? [[-13, -h * 0.6], [10, -h * 0.75], [-3, -h * 0.95], [14, -h * 0.4]]
          : [[-14, -h * 0.55], [11, -h * 0.7], [-2, -h * 0.9], [15, -h * 0.35]];
        for (const [dx, dy] of spots) {
          ctx.fillStyle = def.fruit;
          ctx.beginPath();
          ctx.arc(cx + dx, base + dy, crop.type === 'strawberry' ? 7 : 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(cx + dx - 2, base + dy - 2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Ripe glow: a soft gold ring so mature crops read at a glance.
      ctx.strokeStyle = 'rgba(255, 201, 60, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, base - h / 2, 34, 30, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (plot.pest) {
      ctx.fillStyle = '#3e2723';
      for (const [dx, dy] of [[-8, -h * 0.6], [6, -h * 0.8], [0, -h * 0.4]]) {
        ctx.beginPath();
        ctx.arc(cx + dx, base + dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ff8a65';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('kutu!', cx, base - h - 12);
    }
  }

  function drawPlot(plot, index) {
    const r = plotRect(index);
    if (!plot.tilled) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9);
      ctx.stroke();
      // Grass tufts.
      ctx.strokeStyle = PALETTE.grassTuft;
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k += 1) {
        const gx = r.x + 14 + hash(index * 7 + k) * (r.w - 28);
        const gy = r.y + 16 + hash(index * 13 + k) * (r.h - 32);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 3, gy - 9);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 3, gy - 10);
        ctx.stroke();
      }
      return;
    }
    const wet = plot.moisture / 100;
    ctx.fillStyle = wet > 0.4 ? PALETTE.soilWet : PALETTE.soilDry;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 3; f += 1) {
      const fy = r.y + (r.h / 4) * f;
      ctx.beginPath();
      ctx.moveTo(r.x + 8, fy);
      ctx.lineTo(r.x + r.w - 8, fy);
      ctx.stroke();
    }
    if (wet > 0.05) {
      ctx.fillStyle = 'rgba(79, 195, 247, 0.25)';
      rr(ctx, r.x + 4, r.y + r.h - 16, (r.w - 8) * wet, 8, 4);
      ctx.fill();
    }
    if (plot.crop) {
      drawCrop(plot, index);
      if (stageOf(plot.crop) < 3 && plot.moisture <= 0) {
        // Thirsty: a droplet above the plot.
        ctx.fillStyle = '#4fc3f7';
        ctx.beginPath();
        ctx.moveTo(r.cx, r.y + 12);
        ctx.quadraticCurveTo(r.cx + 8, r.y + 24, r.cx, r.y + 28);
        ctx.quadraticCurveTo(r.cx - 8, r.y + 24, r.cx, r.y + 12);
        ctx.fill();
      }
    }
    if (plot.weed) {
      ctx.strokeStyle = '#33691e';
      ctx.lineWidth = 3;
      const cx = r.cx;
      const cy = r.y + r.h / 2;
      for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 10);
        ctx.quadraticCurveTo(cx + Math.sin(a) * 18, cy - 8, cx + Math.sin(a) * 26, cy - 22);
        ctx.stroke();
      }
      ctx.fillStyle = '#ff8a65';
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('gulma!', cx, r.y + 20);
    }
  }

  function drawGardener(world) {
    const g = world.state.gardener;
    const bob = g.moving ? Math.sin(Date.now() / 90) * 2 : 0;
    const x = g.x;
    const y = g.y + bob;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, g.y + 22, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.fillStyle = '#5d4037';
    const legSwing = g.moving ? Math.sin(Date.now() / 90) * 5 : 0;
    ctx.fillRect(x - 9, y + 8 + Math.max(0, legSwing) * 0.3, 7, 12);
    ctx.fillRect(x + 2, y + 8 + Math.max(0, -legSwing) * 0.3, 7, 12);
    // Body: green apron over a shirt.
    ctx.fillStyle = '#ef5350';
    rr(ctx, x - 13, y - 8, 26, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#66bb6a';
    rr(ctx, x - 10, y - 2, 20, 14, 5);
    ctx.fill();
    // Head + straw hat.
    ctx.fillStyle = '#ffcc9e';
    ctx.beginPath();
    ctx.arc(x, y - 16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f9d976';
    ctx.beginPath();
    ctx.ellipse(x, y - 21, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 24, 9, Math.PI, 0);
    ctx.fill();
    // The watering can, always in hand: the gardener's signature tool.
    const canX = x + g.facing * 20;
    const tilt = g.action === TOOL_WATER ? -0.5 : g.facing > 0 ? 0.15 : -0.15;
    ctx.save();
    ctx.translate(canX, y - 2);
    ctx.rotate(tilt * g.facing);
    ctx.fillStyle = '#78909c';
    rr(ctx, -9, -8, 18, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#546e7a';
    ctx.beginPath();
    ctx.moveTo(9, -6);
    ctx.lineTo(20, -12);
    ctx.lineTo(20, -4);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.arc(21, -8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Selected-tool badge above her head.
    const toolLabel = { hoe: 'Cangkul', seed: 'Benih', water: 'Siram', harvest: 'Panen' }[world.state.tool];
    ctx.fillStyle = 'rgba(20,32,22,0.75)';
    rr(ctx, x - 30, y - 52, 60, 18, 9);
    ctx.fill();
    text(toolLabel, x, y - 43, 11, '#ffffff', 'center', 700);
  }

  function drawTopBar(world) {
    const s = world.state;
    const season = world.season();
    ctx.fillStyle = 'rgba(20, 32, 22, 0.88)';
    ctx.fillRect(0, 0, VIEW_W, TOPBAR_H);
    // Title.
    text('BLOOMVALE', 20, 26, 26, '#ffe082', 'left', 800);
    text('Kebun Empat Musim', 20, 54, 13, PALETTE.muted, 'left', 400);
    // Season calendar: four season blocks, five day-dots each.
    let cx = 330;
    text('KALENDER MUSIM', cx, 16, 11, PALETTE.muted, 'left', 700);
    for (let si = 0; si < SEASONS.length; si += 1) {
      const sn = SEASONS[si];
      const bx = cx + si * 118;
      const current = si === world.seasonIndex();
      ctx.fillStyle = current ? 'rgba(255, 224, 130, 0.25)' : 'rgba(255,255,255,0.06)';
      rr(ctx, bx, 26, 110, 38, 8);
      ctx.fill();
      text(sn.name, bx + 8, 36, 11, current ? '#ffe082' : PALETTE.text, 'left', current ? 700 : 400);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNo = si * DAYS_PER_SEASON + d + 1;
        const dx = bx + 12 + d * 18;
        const dy = 54;
        ctx.beginPath();
        ctx.arc(dx, dy, 5, 0, Math.PI * 2);
        if (dayNo < s.day) {
          ctx.fillStyle = '#7ed957';
          ctx.fill();
        } else if (dayNo === s.day) {
          ctx.fillStyle = '#ffc93c';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }
    // Day + weather + coins, right side.
    const rx = VIEW_W - 24;
    text(`Hari ${Math.min(s.day, TOTAL_DAYS)} / ${TOTAL_DAYS}`, rx, 24, 17, PALETTE.text, 'right', 700);
    if (s.weather === 'rain') {
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.arc(rx - 185, 52, 10, 0, Math.PI * 2);
      ctx.arc(rx - 173, 50, 12, 0, Math.PI * 2);
      ctx.arc(rx - 161, 52, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4fc3f7';
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('Hujan', rx - 145, 54);
    } else {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(rx - 173, 52, 10, 0, Math.PI * 2);
      ctx.fill();
      text('Cerah', rx - 158, 54, 12, PALETTE.text, 'left', 400);
    }
    text(`Koin: ${s.coins}`, rx, 52, 17, '#ffc93c', 'right', 800);
    // Day progress bar under the top bar.
    const p = Math.min(1, s.dayTime / DAY_SECONDS);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, TOPBAR_H, VIEW_W, 6);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(0, TOPBAR_H, VIEW_W * p, 6);
  }

  function drawSidebar(world) {
    const s = world.state;
    const L = layout();
    const season = world.season();
    panel(SIDEBAR.x, SIDEBAR.y, SIDEBAR.w, 132);
    text('PERALATAN  (1-4)', SIDEBAR.x + 14, 104, 12, PALETTE.muted, 'left', 700);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const r = L.tools[i];
      const tool = TOOLS[i];
      const selected = s.tool === tool;
      ctx.fillStyle = selected ? '#7ed957' : 'rgba(255,255,255,0.12)';
      rr(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      text(`${i + 1} · ${TOOL_NAMES[tool]}`, r.x + 12, r.y + 23, 14, selected ? '#1b2b17' : PALETTE.text, 'left', selected ? 700 : 400);
    }
    panel(SIDEBAR.x, 228, SIDEBAR.w, 242);
    text('BENIH — klik baris untuk memilih, + untuk beli', SIDEBAR.x + 14, 244, 11, PALETTE.muted, 'left', 700);
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const id = CROP_ORDER[i];
      const def = CROPS[id];
      const r = L.seedRows[i];
      const selected = s.selectedCrop === id && s.tool === TOOL_SEED;
      ctx.fillStyle = selected ? 'rgba(126, 217, 87, 0.25)' : 'rgba(255,255,255,0.06)';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = def.fruit;
      ctx.beginPath();
      ctx.arc(r.x + 16, r.y + 18, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.leaf;
      ctx.beginPath();
      ctx.ellipse(r.x + 16, r.y + 8, 4, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      text(def.name, r.x + 32, r.y + 13, 14, PALETTE.text, 'left', 700);
      text(def.seasonName, r.x + 32, r.y + 28, 10, PALETTE.muted, 'left', 400);
      text(`x${s.seeds[id]}`, r.x + 150, r.y + 18, 14, '#ffffff', 'left', 700);
      text(`${def.cost} koin`, r.x + 196, r.y + 18, 12, '#ffc93c', 'left', 400);
      const b = L.buyButtons[i];
      ctx.fillStyle = s.coins >= def.cost ? '#ffc93c' : 'rgba(255,255,255,0.15)';
      rr(ctx, b.x, b.y, b.w, b.h, 7);
      ctx.fill();
      text('+ Beli', b.x + 25, b.y + 13, 12, s.coins >= def.cost ? '#3e2723' : PALETTE.muted, 'center', 700);
    }
    panel(SIDEBAR.x, 478, SIDEBAR.w, 122);
    text('PANEN — klik panen matang di kebun', SIDEBAR.x + 14, 494, 11, PALETTE.muted, 'left', 700);
    let harvestValue = 0;
    let hy = 514;
    const parts = [];
    for (const id of CROP_ORDER) {
      if (s.harvest[id] > 0) {
        const v = s.harvest[id] * sellPrice(CROPS[id], season.id);
        harvestValue += v;
        parts.push(`${CROPS[id].name} x${s.harvest[id]} (${v})`);
      }
    }
    text(parts.length ? parts.join('  ·  ') : 'Keranjang masih kosong.', SIDEBAR.x + 14, hy, 13, PALETTE.text, 'left', 400);
    text(`Nilai panen: ${harvestValue} koin`, SIDEBAR.x + 14, 534, 13, '#ffc93c', 'left', 700);
    const sl = L.sellAll;
    ctx.fillStyle = harvestValue > 0 ? '#ffc93c' : 'rgba(255,255,255,0.15)';
    rr(ctx, sl.x, sl.y, sl.w, sl.h, 9);
    ctx.fill();
    text(`JUAL SEMUA  (V)  —  +${harvestValue} koin`, sl.x + sl.w / 2, sl.y + 22, 15, harvestValue > 0 ? '#3e2723' : PALETTE.muted, 'center', 700);
    // Goal progress.
    const wealth = world.wealth();
    const gp = Math.min(1, wealth / GOAL_WEALTH);
    text(`TARGET: ${wealth} / ${GOAL_WEALTH} koin di akhir Hari ${TOTAL_DAYS}`, SIDEBAR.x + 14, 614, 12, PALETTE.text, 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    rr(ctx, SIDEBAR.x + 6, 624, SIDEBAR.w - 12, 12, 6);
    ctx.fill();
    ctx.fillStyle = gp >= 1 ? '#7ed957' : '#ffc93c';
    if (gp > 0) {
      rr(ctx, SIDEBAR.x + 6, 624, (SIDEBAR.w - 12) * gp, 12, 6);
      ctx.fill();
    }
    const ed = L.endDay;
    ctx.fillStyle = '#7ed957';
    rr(ctx, ed.x, ed.y, ed.w, ed.h, 9);
    ctx.fill();
    text('AKHIRI HARI  (N)', ed.x + ed.w / 2, ed.y + 22, 15, '#1b2b17', 'center', 800);
    text('WASD jalan · Klik petak = pakai alat · Spasi = kerja · P jeda · M suara', SIDEBAR.x + 14, 698, 11, PALETTE.muted, 'left', 400);
  }

  function drawBackground(world) {
    const season = world.season();
    // Lawn: the whole play area below the top bar is grass, tinted by the
    // season, with soft mowing stripes and a few wildflowers.
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, TOPBAR_H, VIEW_W, VIEW_H - TOPBAR_H);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = TOPBAR_H; y < VIEW_H; y += 96) ctx.fillRect(0, y, VIEW_W, 48);
    const shade = ctx.createLinearGradient(0, TOPBAR_H, 0, VIEW_H);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, TOPBAR_H, VIEW_W, VIEW_H - TOPBAR_H);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 14; i += 1) {
      const fx = 30 + hash(i * 3 + 1) * (VIEW_W - 60);
      const fy = TOPBAR_H + 20 + hash(i * 5 + 2) * (VIEW_H - TOPBAR_H - 40);
      // Keep flowers off the garden beds and the sidebar.
      if (fx > GARDEN.x - 20 && fx < GARDEN.x + GARDEN.w + 20 && fy > GARDEN.y - 10 && fy < GARDEN.y + GARDEN.h + 10) continue;
      if (fx > SIDEBAR.x - 10) continue;
      ctx.fillStyle = ['#ffffff', '#ffd54f', '#f48fb1'][i % 3];
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fence along the garden's top edge.
    ctx.fillStyle = '#8d6e63';
    for (let x = GARDEN.x - 8; x < GARDEN.x + GARDEN.w + 8; x += 34) {
      ctx.fillRect(x, GARDEN.y - 14, 6, 16);
    }
    ctx.fillRect(GARDEN.x - 8, GARDEN.y - 12, GARDEN.w + 16, 4);
    if (world.state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(174, 214, 241, 0.7)';
      ctx.lineWidth = 1.5;
      const t = Date.now() / 16;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 67 + t * 3) % VIEW_W;
        const ry = (i * 53 + t * 9) % VIEW_H;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 14);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(96, 125, 139, 0.18)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (season.id === 'winter') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 24; i += 1) {
        const sx = (i * 97 + Date.now() / 40) % VIEW_W;
        const sy = (i * 61 + Date.now() / 25) % VIEW_H;
        ctx.beginPath();
        ctx.arc(sx, sy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawHover(world, mouse) {
    if (!mouse.inside) return;
    const index = (() => {
      for (let i = 0; i < COLS * ROWS; i += 1) {
        const r = plotRect(i);
        if (mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h) return i;
      }
      return -1;
    })();
    if (index < 0) return;
    const plot = world.state.plots[index];
    const r = plotRect(index);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 11);
    ctx.stroke();
    let label = 'Rumput liar — cangkul dulu (1)';
    if (plot.weed) label = 'Gulma! Klik untuk mencabut';
    else if (plot.pest) label = 'Kutu daun! Klik untuk mengusir';
    else if (plot.crop) {
      const def = CROPS[plot.crop.type];
      const st = stageOf(plot.crop);
      label = st >= 3 ? `${def.name} matang — klik untuk panen!` : `${def.name} · tahap ${st + 1}/4 · ${plot.moisture > 0 ? 'lembap' : 'kering — siram!'}`;
    } else if (plot.tilled) label = `Tanah siap — tanam ${CROPS[world.state.selectedCrop].name} (2) / siram (3)`;
    ctx.fillStyle = 'rgba(20,32,22,0.9)';
    ctx.font = `600 13px ${FONT}`;
    const tw = ctx.measureText(label).width + 24;
    const bw = Math.max(tw, 60);
    const bx = Math.min(Math.max(r.cx - bw / 2, 8), VIEW_W - bw - 8);
    rr(ctx, bx, r.y - 30, bw, 22, 8);
    ctx.fill();
    text(label, bx + bw / 2, r.y - 19, 13, '#ffffff', 'center', 600);
  }

  function drawBanner(world) {
    const s = world.state;
    if (!s.dayBanner || s.dayBannerT > 3.2) return;
    const alpha = s.dayBannerT > 2.6 ? Math.max(0, 1 - (s.dayBannerT - 2.6) / 0.6) : 1;
    ctx.globalAlpha = alpha;
    ctx.font = `700 15px ${FONT}`;
    const w = ctx.measureText(s.dayBanner).width + 36;
    ctx.fillStyle = 'rgba(20,32,22,0.92)';
    rr(ctx, (VIEW_W - w) / 2, TOPBAR_H + 14, w, 34, 17);
    ctx.fill();
    text(s.dayBanner, VIEW_W / 2, TOPBAR_H + 31, 15, '#ffe082', 'center', 700);
    ctx.globalAlpha = 1;
  }

  function drawToasts(world) {
    for (const t of world.state.toasts) {
      ctx.globalAlpha = Math.max(0, 1 - t.t / 1.6);
      ctx.font = `700 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles(world) {
    for (const p of world.state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(10, 18, 12, 0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(VIEW_W / 2 - 330, 150, 660, 120 + lines.length * 30, 'rgba(24, 38, 26, 0.96)');
    ctx.strokeStyle = accent || '#7ed957';
    ctx.lineWidth = 2;
    rr(ctx, VIEW_W / 2 - 330, 150, 660, 120 + lines.length * 30, 14);
    ctx.stroke();
    text(title, VIEW_W / 2, 196, 34, accent || '#7ed957', 'center', 800);
    lines.forEach((line, i) => {
      text(line.text, VIEW_W / 2, 240 + i * 30, line.size || 16, line.color || PALETTE.text, 'center', line.weight || 400);
    });
  }

  function draw(world, screen, best) {
    resize();
    const s = world.state;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawBackground(world);
    // Garden plots.
    for (let i = 0; i < COLS * ROWS; i += 1) drawPlot(s.plots[i], i);
    drawGardener(world);
    drawParticles(world);
    drawTopBar(world);
    drawSidebar(world);
    drawHover(world, currentMouse);
    drawBanner(world);
    drawToasts(world);
    if (screen === SCREEN_TITLE) {
      drawOverlay('BLOOMVALE', [
        { text: 'Kebun Empat Musim — tanam, siram, panen, jadi kaya!', size: 18, color: '#ffe082', weight: 700 },
        { text: 'Cangkul tanah, tanam benih, siram sampai tumbuh, lalu jual panenmu.', size: 16 },
        { text: 'Tiap musim menghadiahi satu tanaman: tanam yang tepat di musim yang tepat.', size: 16 },
        { text: `Raih ${GOAL_WEALTH} koin sebelum Hari ${TOTAL_DAYS} berakhir. Hujan menyiram gratis!`, size: 16 },
        { text: 'Klik atau tekan Spasi untuk mulai berkebun', size: 17, color: '#7ed957', weight: 700 },
      ], '#7ed957');
      if (best > 0) text(`Skor terbaik: ${best}`, VIEW_W / 2, 150 + 120 + 5 * 30 + 26, 15, PALETTE.muted, 'center', 400);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('JEDA', [
        { text: 'Kebunmu menunggu. Tanaman tidak tumbuh saat jeda.', size: 16 },
        { text: 'Tekan P atau klik untuk lanjut berkebun.', size: 16, color: '#7ed957', weight: 700 },
      ], '#ffc93c');
    } else if (screen === SCREEN_OVER) {
      const wealth = world.wealth();
      drawOverlay(s.won ? 'PANEN RAYA!' : 'MUSIM BERAKHIR', [
        { text: s.won ? `Kekayaan kebunmu ${wealth} koin — target ${GOAL_WEALTH} tercapai!` : `Kekayaan ${wealth} koin dari target ${GOAL_WEALTH} — hampir sampai!`, size: 17, color: '#ffe082', weight: 700 },
        { text: `Hari dijalani: ${Math.min(s.day, TOTAL_DAYS)} · Panen: ${s.harvests} tanaman · Terjual: ${s.sold}`, size: 16 },
        { text: `Koin didapat: ${s.coinsEarned} · Skor: ${world.score()} · Terbaik: ${Math.max(best, world.score())}`, size: 16 },
        { text: 'Tekan R atau klik untuk berkebun lagi.', size: 17, color: '#7ed957', weight: 700 },
      ], s.won ? '#7ed957' : '#ff6b5e');
    }
  }

  let currentMouse = { x: -1, y: -1, inside: false };
  return {
    draw,
    toLogical,
    setMouse(m) {
      currentMouse = m;
    },
  };
}
