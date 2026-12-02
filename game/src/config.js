// BLOOMVALE — tuning constants. One place for every number that shapes
// how the garden feels: day length, plot layout, water, growth and prices.
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A full day lasts this long in real seconds; N or the button ends it early. */
export const DAY_SECONDS = 60;

/** Four seasons, five days each: a full run is twenty days. */
export const DAYS_PER_SEASON = 5;
export const SEASONS = [
  { id: 'spring', name: 'Musim Semi', sky: '#aee3f5', skyTop: '#7cc8e8', grass: '#7ec850', soil: '#8a5a33', leaf: '#4caf50' },
  { id: 'summer', name: 'Musim Panas', sky: '#bfe8ff', skyTop: '#5fb2e8', grass: '#69b844', soil: '#7d5230', leaf: '#43a047' },
  { id: 'autumn', name: 'Musim Gugur', sky: '#ffd9a0', skyTop: '#f2a65e', grass: '#c9a13b', soil: '#6e4a2c', leaf: '#e07b39' },
  { id: 'winter', name: 'Musim Dingin', sky: '#dfe9f2', skyTop: '#a9c3d8', grass: '#b9cbb0', soil: '#5d4632', leaf: '#7ba05b' },
];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length; // 20

/** Coins the run must be worth by the end of day 20 to win. */
export const GOAL_WEALTH = 500;
export const START_COINS = 30;

/** The garden: 6 columns by 4 rows of plots. */
export const COLS = 6;
export const ROWS = 4;
export const PLOT_W = 128;
export const PLOT_H = 126;
export const PLOT_GAP = 10;
export const GARDEN_X = 24;
export const GARDEN_Y = 96;
/** The whole garden rect, where the gardener walks. */
export const GARDEN = {
  x: GARDEN_X,
  y: GARDEN_Y,
  w: COLS * PLOT_W + (COLS - 1) * PLOT_GAP,
  h: ROWS * PLOT_H + (ROWS - 1) * PLOT_GAP,
};

/** Right sidebar rect. */
export const SIDEBAR = { x: 892, y: 88, w: 364, h: 612 };
/** Top bar height. */
export const TOPBAR_H = 76;

export const GARDENER_SPEED = 280;
export const GARDENER_RADIUS = 16;

/** Watering adds this much moisture (0-100); moisture decays at day end. */
export const WATER_AMOUNT = 55;
export const MOISTURE_DECAY = 45;
export const RAIN_AMOUNT = 45;

/** Chance a tilled empty plot grows a weed overnight; chance a crop gets aphids. */
export const WEED_CHANCE = 0.12;
export const PEST_CHANCE = 0.08;
/** Chance tomorrow is rainy (rain waters every plot). */
export const RAIN_CHANCE = 0.3;

/** A season-matched crop grows one extra step per watered day and sells double. */
export const SEASON_GROWTH_BONUS = 1;
export const SEASON_SELL_MULTIPLIER = 2;

export const PALETTE = {
  panel: 'rgba(20, 32, 22, 0.82)',
  panelLight: 'rgba(255, 255, 255, 0.92)',
  ink: '#22301f',
  text: '#f4f7ee',
  muted: '#c8d4bd',
  gold: '#ffc93c',
  accent: '#7ed957',
  danger: '#ff6b5e',
  water: '#4fc3f7',
  soilDry: '#9c6b43',
  soilWet: '#6b4426',
  grassTuft: '#5da244',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'bloomvale.best';
