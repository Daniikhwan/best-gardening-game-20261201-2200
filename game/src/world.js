// BLOOMVALE — the garden simulation: plots, crops, water, days and seasons.
// Everything the game is lives here; the renderer only paints this state.
import {
  COLS, ROWS, PLOT_W, PLOT_H, PLOT_GAP, GARDEN_X, GARDEN_Y, GARDEN,
  DAYS_PER_SEASON, SEASONS, TOTAL_DAYS, GOAL_WEALTH, START_COINS,
  GARDENER_SPEED, WATER_AMOUNT, MOISTURE_DECAY, RAIN_AMOUNT,
  WEED_CHANCE, PEST_CHANCE, RAIN_CHANCE, SEASON_GROWTH_BONUS, DAY_SECONDS,
} from './config.js';
import { CROPS, CROP_ORDER, isHardy, sellPrice, stageOf } from './crops.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_DAY_END = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;
export const EVENT_TILL = 128;
export const EVENT_WEED = 256;
export const EVENT_ERROR = 512;

export const TOOL_HOE = 'hoe';
export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOLS = [TOOL_HOE, TOOL_SEED, TOOL_WATER, TOOL_HARVEST];
export const TOOL_NAMES = {
  [TOOL_HOE]: 'Cangkul',
  [TOOL_SEED]: 'Benih',
  [TOOL_WATER]: 'Ember Siram',
  [TOOL_HARVEST]: 'Sabit Panen',
};

export const PLOT_COUNT = COLS * ROWS;

export function plotRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: GARDEN_X + col * (PLOT_W + PLOT_GAP),
    y: GARDEN_Y + row * (PLOT_H + PLOT_GAP),
    w: PLOT_W,
    h: PLOT_H,
    cx: GARDEN_X + col * (PLOT_W + PLOT_GAP) + PLOT_W / 2,
    cy: GARDEN_Y + row * (PLOT_H + PLOT_GAP) + PLOT_H / 2,
  };
}

export function plotAt(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function freshPlot() {
  return { tilled: false, moisture: 0, crop: null, weed: false, pest: false };
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START_COINS,
    coinsEarned: 0,
    harvests: 0,
    sold: 0,
    seeds: {},
    harvest: {},
    plots: [],
    tool: TOOL_SEED,
    selectedCrop: 'carrot',
    dayTime: 0,
    weather: 'sunny',
    nextWeather: 'sunny',
    gardener: { x: GARDEN.x + GARDEN.w / 2, y: GARDEN.y + GARDEN.h + 26, tx: null, ty: null, moving: false, facing: 1, action: null, actionT: 0, actPlot: -1 },
    particles: [],
    toasts: [],
    dayBanner: null,
    dayBannerT: 0,
    over: false,
    won: false,
    ended: false,
    message: '',
  };
  for (const id of CROP_ORDER) {
    state.seeds[id] = CROPS[id].startSeeds;
    state.harvest[id] = 0;
  }
  for (let i = 0; i < PLOT_COUNT; i += 1) state.plots.push(freshPlot());

  function seasonIndex() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
  }
  function season() {
    return SEASONS[seasonIndex()];
  }
  function seasonDay() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }
  function wealth() {
    let value = state.coins;
    for (const id of CROP_ORDER) value += state.harvest[id] * sellPrice(CROPS[id], season().id);
    return value;
  }
  function score() {
    return state.coinsEarned + state.harvests * 5 + (state.day - 1) * 10;
  }

  function toast(text, x, y, color) {
    state.toasts.push({ text, x, y, color: color || '#ffffff', t: 0 });
    if (state.toasts.length > 8) state.toasts.shift();
  }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      state.particles.push({
        x, y,
        vx: (random.next() - 0.5) * 140,
        vy: -40 - random.next() * 120,
        t: 0, life: 0.5 + random.next() * 0.5,
        color, size: 2 + random.next() * 3,
      });
    }
  }
  function drops(x, y) {
    for (let i = 0; i < 14; i += 1) {
      state.particles.push({
        x: x - 26 + random.next() * 52, y: y - 34,
        vx: (random.next() - 0.5) * 30, vy: 160 + random.next() * 120,
        t: 0, life: 0.45, color: '#4fc3f7', size: 2.5, drop: true,
      });
    }
  }

  /** Till an untilled plot, or clear its weed / aphids. */
  function tillAt(index) {
    const plot = state.plots[index];
    if (plot.weed) {
      plot.weed = false;
      burst(plotRect(index).cx, plotRect(index).cy, '#7ba05b', 8);
      return EVENT_WEED;
    }
    if (plot.pest) {
      plot.pest = false;
      burst(plotRect(index).cx, plotRect(index).cy, '#ffb74d', 8);
      return EVENT_WEED;
    }
    if (plot.tilled) return EVENT_NONE;
    plot.tilled = true;
    plot.moisture = 20;
    burst(plotRect(index).cx, plotRect(index).cy, '#8a5a33', 8);
    return EVENT_TILL;
  }

  /** Plant the selected seed in a plot: tilling and planting in one motion,
   * so a click on fresh grass answers at once. */
  function plantAt(index) {
    const plot = state.plots[index];
    const r = plotRect(index);
    if (plot.weed || plot.pest) return tillAt(index);
    if (!plot.tilled) {
      plot.tilled = true;
      plot.moisture = 20;
      burst(r.cx, r.cy, '#8a5a33', 8);
    }
    if (plot.crop) return EVENT_NONE;
    const id = state.selectedCrop;
    if (state.seeds[id] <= 0) {
      state.message = `Benih ${CROPS[id].name} habis — beli dulu di panel Benih.`;
      toast(state.message, r.cx, r.y - 6, '#ffb74d');
      return EVENT_ERROR;
    }
    state.seeds[id] -= 1;
    plot.crop = { type: id, progress: 0 };
    burst(r.cx, r.cy, CROPS[id].leaf, 10);
    return EVENT_PLANT;
  }

  /** Water a tilled plot; moisture carries into the next day. */
  function waterAt(index) {
    const plot = state.plots[index];
    const r = plotRect(index);
    if (!plot.tilled) return EVENT_NONE;
    if (plot.moisture >= 100) return EVENT_NONE;
    plot.moisture = Math.min(100, plot.moisture + WATER_AMOUNT);
    drops(r.cx, r.cy);
    return EVENT_WATER;
  }

  /** Harvest a mature crop into the harvest basket. */
  function harvestAt(index) {
    const plot = state.plots[index];
    const r = plotRect(index);
    if (!plot.crop || stageOf(plot.crop) < 3) return EVENT_NONE;
    const id = plot.crop.type;
    plot.crop = null;
    state.harvest[id] += 1;
    state.harvests += 1;
    burst(r.cx, r.cy, CROPS[id].fruit, 14);
    toast(`+1 ${CROPS[id].name}`, r.cx, r.y - 6, '#ffe082');
    return EVENT_HARVEST;
  }

  /** The click on a plot: a mature crop is always harvested first. */
  function applyTool(index) {
    if (index < 0 || index >= PLOT_COUNT || state.over) return EVENT_NONE;
    const plot = state.plots[index];
    if (plot.crop && stageOf(plot.crop) >= 3) return harvestAt(index);
    if (plot.weed || plot.pest) return tillAt(index);
    if (state.tool === TOOL_HOE) return tillAt(index);
    if (state.tool === TOOL_SEED) return plantAt(index);
    if (state.tool === TOOL_WATER) return waterAt(index);
    if (state.tool === TOOL_HARVEST) return harvestAt(index);
    return EVENT_NONE;
  }

  function buySeed(id) {
    const def = CROPS[id];
    if (state.coins < def.cost) {
      state.message = `Koin kurang untuk ${def.name} (${def.cost} koin).`;
      return EVENT_ERROR;
    }
    state.coins -= def.cost;
    state.seeds[id] += 1;
    state.selectedCrop = id;
    state.tool = TOOL_SEED;
    return EVENT_COIN;
  }

  /** Sell the whole harvest basket at today's prices (season crops pay double). */
  function sellAll() {
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id];
      if (n > 0) {
        total += n * sellPrice(CROPS[id], season().id);
        count += n;
        state.harvest[id] = 0;
      }
    }
    if (count === 0) return EVENT_NONE;
    state.coins += total;
    state.coinsEarned += total;
    state.sold += count;
    burst(1070, 560, '#ffc93c', 18);
    toast(`Terjual ${count} panen: +${total} koin`, 1070, 520, '#ffc93c');
    return EVENT_COIN;
  }

  function rollWeather() {
    state.nextWeather = random.next() < RAIN_CHANCE ? 'rain' : 'sunny';
  }

  /** Close the day: crops grow on moist soil, soil dries, weeds and pests appear. */
  function endDay() {
    if (state.over) return EVENT_NONE;
    let grown = 0;
    let thirsty = 0;
    const seasonId = season().id;
    for (const plot of state.plots) {
      if (plot.crop) {
        const def = CROPS[plot.crop.type];
        if (plot.pest) {
          // Aphids eat the day: no growth until cleared.
        } else if (plot.moisture > 0) {
          let gain = 1;
          if (def.season === seasonId) gain += SEASON_GROWTH_BONUS;
          if (seasonId === 'winter' && !isHardy(def)) gain = 0.5;
          plot.crop.progress = Math.min(def.days, plot.crop.progress + gain);
          grown += 1;
        } else {
          thirsty += 1;
        }
      }
      plot.moisture = Math.max(0, plot.moisture - MOISTURE_DECAY);
      if (plot.tilled && !plot.crop && !plot.weed && random.next() < WEED_CHANCE) plot.weed = true;
      if (plot.crop && !plot.pest && stageOf(plot.crop) < 3 && random.next() < PEST_CHANCE) plot.pest = true;
    }
    state.day += 1;
    state.dayTime = 0;
    state.weather = state.nextWeather;
    rollWeather();
    if (state.weather === 'rain') {
      for (const plot of state.plots) {
        if (plot.tilled) plot.moisture = Math.min(100, plot.moisture + RAIN_AMOUNT);
      }
    }
    let event = EVENT_DAY_END;
    if (state.day > TOTAL_DAYS) {
      state.over = true;
      state.ended = true;
      state.won = wealth() >= GOAL_WEALTH;
      event |= state.won ? EVENT_WIN : EVENT_OVER;
      state.dayBanner = state.won
        ? `Panen Raya! Kekayaan kebunmu ${wealth()} koin — target ${GOAL_WEALTH} tercapai!`
        : `Musim berakhir. Kekayaan ${wealth()} koin dari target ${GOAL_WEALTH}. Coba lagi!`;
    } else {
      const seasonName = season().name;
      state.dayBanner = state.weather === 'rain'
        ? `Hari ${state.day} — ${seasonName} · Hujan menyirami kebunmu!`
        : `Hari ${state.day} — ${seasonName} · ${grown} tanaman tumbuh${thirsty ? `, ${thirsty} kehausan` : ''}.`;
    }
    state.dayBannerT = 0;
    return event;
  }

  function reset() {
    state.day = 1;
    state.coins = START_COINS;
    state.coinsEarned = 0;
    state.harvests = 0;
    state.sold = 0;
    state.dayTime = 0;
    state.weather = 'sunny';
    state.nextWeather = 'sunny';
    state.over = false;
    state.won = false;
    state.ended = false;
    state.message = '';
    state.tool = TOOL_SEED;
    state.selectedCrop = 'carrot';
    state.particles = [];
    state.toasts = [];
    state.dayBanner = null;
    state.gardener.x = GARDEN.x + GARDEN.w / 2;
    state.gardener.y = GARDEN.y + GARDEN.h + 26;
    state.gardener.tx = null;
    state.gardener.ty = null;
    state.gardener.action = null;
    for (const id of CROP_ORDER) {
      state.seeds[id] = CROPS[id].startSeeds;
      state.harvest[id] = 0;
    }
    for (const plot of state.plots) {
      plot.tilled = false;
      plot.moisture = 0;
      plot.crop = null;
      plot.weed = false;
      plot.pest = false;
    }
    rollWeather();
  }

  /** Walk the gardener toward a plot, then apply the tool on arrival. */
  function walkToPlot(index) {
    const r = plotRect(index);
    state.gardener.tx = r.cx;
    state.gardener.ty = r.y + r.h + 24;
    state.gardener.actPlot = index;
  }

  function step(dt, moveX, moveY) {
    if (state.over) return EVENT_NONE;
    let event = EVENT_NONE;
    state.dayTime += dt;
    if (state.dayTime >= DAY_SECONDS) event |= endDay();
    const g = state.gardener;
    // Keyboard movement cancels a walk-to target.
    if (moveX !== 0 || moveY !== 0) {
      g.tx = null;
      g.actPlot = -1;
      g.x = Math.min(GARDEN.x + GARDEN.w - 10, Math.max(GARDEN.x + 10, g.x + moveX * GARDENER_SPEED * dt));
      g.y = Math.min(GARDEN.y + GARDEN.h + 30, Math.max(GARDEN.y + 10, g.y + moveY * GARDENER_SPEED * dt));
      g.facing = moveX !== 0 ? Math.sign(moveX) : g.facing;
      g.moving = true;
    } else if (g.tx !== null && g.ty !== null) {
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 8) {
        g.tx = null;
        g.ty = null;
        g.moving = false;
        if (g.actPlot >= 0) {
          const plot = g.actPlot;
          g.actPlot = -1;
          g.action = state.tool;
          g.actionT = 0.28;
          const applied = applyTool(plot);
          event |= applied;
          if (applied & EVENT_WATER) g.action = TOOL_WATER;
        }
      } else {
        g.x += (dx / dist) * GARDENER_SPEED * dt;
        g.y += (dy / dist) * GARDENER_SPEED * dt;
        g.facing = dx !== 0 ? Math.sign(dx) : g.facing;
        g.moving = true;
      }
    } else {
      g.moving = false;
    }
    if (g.actionT > 0) {
      g.actionT -= dt;
      if (g.actionT <= 0) g.action = null;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.drop) p.vy += 260 * dt;
      if (p.t >= p.life) state.particles.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const t = state.toasts[i];
      t.t += dt;
      t.y -= 22 * dt;
      if (t.t > 1.6) state.toasts.splice(i, 1);
    }
    if (state.dayBannerT < 3.2) state.dayBannerT += dt;
    return event;
  }

  /** The plot under the gardener (for the Space key). */
  function nearestPlot() {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const r = plotRect(i);
      const d = Math.hypot(r.cx - state.gardener.x, (r.y + r.h + 24) - state.gardener.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return bestDist < 130 ? best : -1;
  }

  return {
    state,
    seasonIndex, season, seasonDay, wealth, score,
    reset, applyTool, tillAt, plantAt, waterAt, harvestAt,
    buySeed, sellAll, endDay, step, walkToPlot, nearestPlot, toast,
  };
}
