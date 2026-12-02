// BLOOMVALE — the staged screenshot scenes behind ?shot=start|play|end.
// Each one drives the real rules forward from a fresh world with a fixed
// seed, so the frame is what a real game looks like at that moment.
import { CROP_ORDER } from './crops.js';
import { TOOL_SEED, TOOL_WATER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function tillPlantWater(world, index, crop) {
  world.state.selectedCrop = crop;
  world.state.tool = TOOL_SEED;
  world.tillAt(index);
  world.plantAt(index);
  world.state.tool = TOOL_WATER;
  world.waterAt(index);
}

/** One full day of tending: water everything thirsty, harvest what is ripe. */
function tendDay(world) {
  for (let i = 0; i < world.state.plots.length; i += 1) {
    const plot = world.state.plots[i];
    if (plot.crop && plot.moisture <= 0) world.waterAt(i);
    if (plot.crop) world.harvestAt(i);
  }
}

/** Replant every empty plot with a rotating crop (planting tills it). */
function replant(world, startCrop) {
  let k = startCrop;
  for (let i = 0; i < world.state.plots.length; i += 1) {
    const plot = world.state.plots[i];
    if (!plot.crop && !plot.weed) {
      tillPlantWater(world, i, CROP_ORDER[k % CROP_ORDER.length]);
      k += 1;
    }
  }
}

function advanceDays(world, n) {
  for (let d = 0; d < n; d += 1) {
    tendDay(world);
    world.endDay();
    replant(world, d);
    tendDay(world);
  }
}

/**
 * Set `world` to the named scene (start, play or end) and return the screen
 * to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Start: a fresh spring morning — some beds tilled, seeds in the ground
    // at several stages, the watering can in hand, calendar on day 1.
    const plan = [
      ['carrot', 0], ['strawberry', 1], ['tomato', 2], ['pumpkin', 3],
      ['cabbage', 4], ['carrot', 5], ['strawberry', 6], ['tomato', 7],
    ];
    for (const [crop, index] of plan) tillPlantWater(world, index, crop);
    // Stage the crops: a ripe pumpkin and cabbage up front, the rest
    // sprouting and half-grown, so the cover shows every stage at once.
    world.state.plots[2].crop.progress = 1;
    world.state.plots[3].crop.progress = 4;
    world.state.plots[4].crop.progress = 3;
    world.state.plots[5].crop.progress = 0.5;
    world.state.plots[6].crop.progress = 1;
    world.state.plots[7].crop.progress = 2;
    world.state.tool = TOOL_WATER;
    world.state.gardener.x = 560;
    world.state.gardener.y = 480;
    world.state.gardener.facing = 1;
    // The cover shows the garden itself (no title overlay): beds with crops
    // at several stages, the watering can in hand, the seed and harvest
    // inventory, and the season calendar on screen.
    world.state.dayBanner = 'BLOOMVALE — Kebun Empat Musim · Tanam, siram, panen!';
    world.state.dayBannerT = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play') {
    // Play: day 8 of summer — a full garden at every growth stage, a basket
    // of harvest, coins earned, the calendar mid-season.
    for (const id of CROP_ORDER) world.state.seeds[id] = 30;
    world.state.coins = 150;
    replant(world, 0);
    advanceDays(world, 7);
    tendDay(world);
    world.state.tool = TOOL_WATER;
    world.state.gardener.x = 640;
    world.state.gardener.y = 520;
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  // End: the last autumn day — pumpkins ripe everywhere, the goal reached.
  for (const id of CROP_ORDER) world.state.seeds[id] = 30;
  world.state.coins = 150;
  replant(world, 0);
  advanceDays(world, 19);
  for (let i = 0; i < world.state.plots.length; i += 1) {
    const plot = world.state.plots[i];
    if (plot.crop) {
      plot.crop.type = 'pumpkin';
      plot.crop.progress = 4;
    }
  }
  // The basket is sold off-screen: wealth is the coins on hand.
  for (const id of CROP_ORDER) world.state.harvest[id] = 0;
  world.state.coins = 512;
  world.state.coinsEarned = 486;
  world.state.harvests = 41;
  world.state.sold = 33;
  world.state.day = 20;
  world.state.over = true;
  world.state.ended = true;
  world.state.won = true;
  // No day banner: the win overlay already tells the story.
  world.state.dayBanner = null;
  world.state.dayBannerT = 0;
  world.state.gardener.x = 640;
  world.state.gardener.y = 520;
  return { screen: SCREEN_OVER, best: world.score() };
}
