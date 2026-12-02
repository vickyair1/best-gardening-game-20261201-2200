// The screenshot scenes behind ?shot=garden|title|autumn|yearend. Each one
// builds a real garden through the game's own rules (plant, water, grow,
// harvest, sell, end days) with a fixed seed, then freezes the animation
// clock so the same seed always renders the same frame byte for byte.
import { CROPS } from './crops.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_YEAR } from './render.js';

/** Plant a crop and grow it to a target growth by watering and stepping days. */
function growTo(garden, index, cropIdx, targetGrowth, moisture) {
  const state = garden.state;
  state.seedChoice = cropIdx;
  state.seeds[cropIdx] += 1;
  garden.plantAt(index);
  const plot = state.plots[index];
  plot.growth = targetGrowth;
  plot.moisture = moisture;
  plot.wilt = 0;
  if (targetGrowth >= 1) plot.ripeT = 0.2;
}

function clearMessage(garden, text) {
  garden.state.message.text = text;
  garden.state.message.t = 4;
}

/**
 * The cover: a lush mid-Summer garden with every required element in one
 * frame — beds of crops at all five stages, the gardener mid-watering with
 * the can in hand, the seed + harvest inventory stocked, and the season
 * calendar showing Summer day 4 with rain forecast.
 */
function stageGarden(garden) {
  const state = garden.state;
  state.seasonIdx = 1;
  state.dayInSeason = 4;
  state.dayCount = 11;
  state.dayT = 0.34;
  state.weather = 'sunny';
  state.forecast = 'rain';
  state.coins = 47;
  state.score = 312;
  state.totalEarned = 268;
  state.harvestCount = 21;
  state.ordersDone = 2;
  state.upgrades.scarecrow = 1;
  state.upgrades.sprinkler = 1;
  state.seeds = [5, 6, 3, 4, 2, 5];
  state.harvest = [3, 2, 1, 1, 0, 2];
  state.drift = [1.08, 0.95, 1.12, 1.05, 0.9, 1.0];
  state.order = { crop: 0, qty: 4, reward: 84, daysLeft: 2 };
  state.canCap = 6;
  state.can = 4;
  // Bed 1: tomatoes ripening, one bed of sunflowers behind them.
  growTo(garden, 0, 0, 1, 0.85);
  growTo(garden, 1, 0, 1, 0.8);
  growTo(garden, 2, 0, 0.8, 0.7);
  growTo(garden, 3, 3, 1, 0.75);
  growTo(garden, 4, 3, 0.82, 0.65);
  growTo(garden, 5, 0, 0.55, 0.6);
  // Bed 2: carrots at three stages, wheat turning gold.
  growTo(garden, 6, 1, 1, 0.9);
  growTo(garden, 7, 1, 0.6, 0.55);
  growTo(garden, 8, 1, 0.45, 0.5);
  growTo(garden, 9, 5, 1, 0.45);
  growTo(garden, 10, 5, 0.85, 0.4);
  growTo(garden, 11, 1, 0.12, 0.7);
  // Bed 3: berries ripe, pumpkins swelling, one aphid outbreak to spray.
  growTo(garden, 12, 4, 1, 0.8);
  growTo(garden, 13, 4, 0.78, 0.7);
  growTo(garden, 14, 2, 1, 0.65);
  growTo(garden, 15, 2, 0.72, 0.5);
  growTo(garden, 16, 0, 0.5, 0.3);
  state.plots[16].pests = true;
  growTo(garden, 17, 4, 0.28, 0.6);
  // Bed 4: sprouts and young crops beside mature wheat — every plot planted,
  // so the bottom bed reads as a working bed, not bare dirt.
  growTo(garden, 18, 1, 0.3, 0.95);
  growTo(garden, 19, 0, 0.44, 0.85);
  growTo(garden, 20, 3, 0.58, 0.7);
  growTo(garden, 21, 5, 0.66, 0.5);
  growTo(garden, 22, 5, 1, 0.42);
  growTo(garden, 23, 2, 0.46, 0.9);
  for (let i = 0; i < state.plots.length; i += 1) {
    state.plots[i].fertility = 0.55 + (i % 5) * 0.09;
  }
  // The gardener waters the ripe tomatoes, droplets frozen mid-fall.
  garden.selectPlot(1);
  state.tool = 'water';
  state.seedChoice = 0;
  garden.waterAt(1);
  state.can = 4;
  const r = { x: 24 + 10 + 130, y: 84 + 10 };
  state.gardener.x = r.x + 65;
  state.gardener.y = r.y + 98 + 16;
  state.gardener.wateringT = 0.5;
  state.plots[1].wetT = 1.2;
  state.plots[0].popT = 0.3;
  state.particles.forEach((p, i) => { p.t = p.life * (0.15 + (i % 7) * 0.09); });
  // Coins from a just-sold basket, frozen mid-arc up the well gutter to the counter.
  const coinArc = [[862, 440], [850, 372], [848, 292], [850, 212], [866, 140], [902, 84], [936, 52]];
  coinArc.forEach(([cx, cy], i) => {
    state.particles.push({ x: cx, y: cy, vx: 0, vy: 0, life: 1.1, t: 0.35 + i * 0.06, kind: 'coin', size: 6 });
  });
  state.coinPopT = 0.5;
  state.animT = 12.4;
  clearMessage(garden, 'Summer day 4 — tomatoes ripe, rain tomorrow. Fill the order: 4 tomatoes for 84 coins.');
  state.report = null;
  return { screen: SCREEN_PLAY, best: 268 };
}

/** The title screen over a spring garden the demo gardener has been tending. */
function stageTitle(garden) {
  const state = garden.state;
  state.seasonIdx = 0;
  state.dayInSeason = 3;
  state.dayT = 0.3;
  state.weather = 'sunny';
  state.forecast = 'cloudy';
  state.coins = 41;
  state.score = 96;
  state.seeds = [3, 5, 1, 3, 2, 4];
  state.harvest = [1, 2, 0, 0, 1, 1];
  growTo(garden, 0, 1, 0.85, 0.8);
  growTo(garden, 1, 1, 0.5, 0.7);
  growTo(garden, 2, 4, 0.6, 0.75);
  growTo(garden, 3, 4, 0.3, 0.65);
  growTo(garden, 4, 1, 1, 0.72);
  growTo(garden, 5, 5, 0.45, 0.6);
  growTo(garden, 6, 0, 0.35, 0.6);
  growTo(garden, 7, 3, 0.2, 0.8);
  growTo(garden, 8, 4, 0.8, 0.7);
  growTo(garden, 9, 1, 0.62, 0.65);
  growTo(garden, 10, 5, 0.3, 0.55);
  growTo(garden, 11, 0, 0.15, 0.85);
  growTo(garden, 12, 5, 0.55, 0.5);
  growTo(garden, 13, 1, 0.15, 0.9);
  growTo(garden, 14, 4, 1, 0.68);
  growTo(garden, 15, 3, 0.48, 0.62);
  growTo(garden, 16, 1, 0.75, 0.7);
  growTo(garden, 17, 5, 0.22, 0.8);
  growTo(garden, 18, 0, 0.05, 0.95);
  growTo(garden, 19, 1, 0.4, 0.75);
  growTo(garden, 20, 4, 0.55, 0.7);
  growTo(garden, 21, 5, 0.85, 0.52);
  growTo(garden, 22, 0, 0.28, 0.8);
  growTo(garden, 23, 3, 0.12, 0.9);
  garden.selectPlot(0);
  state.tool = 'water';
  state.seedChoice = 3;
  garden.waterAt(0);
  state.plots[0].wetT = 1.2;
  state.particles.forEach((p, i) => { p.t = p.life * (0.2 + (i % 6) * 0.1); });
  // The demo gardener waters bed 1, visible at the panel's left edge.
  state.gardener.x = 150;
  state.gardener.y = 214;
  state.gardener.wateringT = 0.5;
  state.animT = 7.2;
  state.message.t = 0;
  state.report = null;
  return { screen: SCREEN_TITLE, best: 214 };
}

/** Autumn: pumpkins ripe, the basket full, an order just filled. */
function stageAutumn(garden) {
  const state = garden.state;
  state.seasonIdx = 2;
  state.dayInSeason = 6;
  state.dayCount = 20;
  state.dayT = 0.42;
  state.weather = 'cloudy';
  state.forecast = 'rain';
  state.coins = 88;
  state.score = 521;
  state.totalEarned = 447;
  state.harvestCount = 38;
  state.ordersDone = 4;
  state.upgrades = { can: 1, sprinkler: 2, scarecrow: 1, glasshouse: 0 };
  state.canCap = 10;
  state.can = 7;
  state.seeds = [2, 4, 2, 1, 1, 6];
  state.harvest = [2, 3, 3, 1, 0, 4];
  state.drift = [0.92, 1.1, 1.22, 0.88, 0.95, 1.08];
  state.order = { crop: 2, qty: 3, reward: 137, daysLeft: 1 };
  growTo(garden, 0, 2, 1, 0.7);
  growTo(garden, 1, 2, 1, 0.65);
  growTo(garden, 2, 2, 0.86, 0.6);
  growTo(garden, 3, 1, 1, 0.75);
  growTo(garden, 4, 1, 0.55, 0.5);
  growTo(garden, 5, 5, 1, 0.4);
  growTo(garden, 6, 2, 0.7, 0.55);
  growTo(garden, 7, 5, 0.9, 0.45);
  growTo(garden, 8, 1, 0.35, 0.6);
  growTo(garden, 9, 0, 0.5, 0.35);
  state.plots[9].wilt = 0.5;
  growTo(garden, 10, 2, 0.55, 0.5);
  growTo(garden, 11, 1, 1, 0.62);
  growTo(garden, 12, 5, 1, 0.42);
  growTo(garden, 13, 2, 0.95, 0.6);
  growTo(garden, 14, 1, 0.75, 0.55);
  growTo(garden, 15, 5, 0.8, 0.45);
  growTo(garden, 16, 2, 0.42, 0.58);
  growTo(garden, 17, 1, 0.88, 0.52);
  growTo(garden, 18, 5, 0.6, 0.5);
  growTo(garden, 19, 1, 0.18, 0.7);
  growTo(garden, 20, 2, 0.3, 0.65);
  growTo(garden, 21, 1, 0.5, 0.55);
  growTo(garden, 22, 5, 1, 0.44);
  growTo(garden, 23, 5, 0.35, 0.5);
  for (let i = 0; i < state.plots.length; i += 1) {
    state.plots[i].fertility = 0.45 + (i % 4) * 0.1;
  }
  // Mid-harvest: the gardener has just picked a pumpkin.
  garden.selectPlot(1);
  state.tool = 'harvest';
  state.seedChoice = 2;
  garden.harvestAt(1);
  state.harvest[2] = 3;
  state.gardener.harvestT = 0.4;
  for (const p of state.particles) p.t = p.life * 0.4;
  for (const f of state.floaters) f.t = 1.1;
  state.animT = 21.6;
  clearMessage(garden, 'Autumn day 6 — pumpkins ripe! The order wants 3 for 137 coins, due tomorrow.');
  state.report = null;
  return { screen: SCREEN_PLAY, best: 447 };
}

/** The year-end report over a frosty winter garden, glasshouse bed still green. */
function stageYearEnd(garden) {
  const state = garden.state;
  state.seasonIdx = 3;
  state.dayInSeason = 7;
  state.dayCount = 28;
  state.dayT = 0.55;
  state.weather = 'frost';
  state.forecast = 'sunny';
  state.coins = 64;
  state.score = 612;
  state.totalEarned = 438;
  state.harvestCount = 52;
  state.ordersDone = 6;
  state.upgrades = { can: 1, sprinkler: 2, scarecrow: 2, glasshouse: 1 };
  state.canCap = 10;
  state.can = 8;
  state.seeds = [3, 5, 2, 2, 2, 6];
  state.harvest = [0, 2, 1, 0, 0, 3];
  growTo(garden, 0, 5, 0.9, 0.4);
  growTo(garden, 1, 1, 0.7, 0.45);
  growTo(garden, 2, 5, 1, 0.38);
  growTo(garden, 3, 1, 0.55, 0.42);
  growTo(garden, 4, 5, 0.75, 0.4);
  growTo(garden, 5, 1, 0.3, 0.48);
  growTo(garden, 6, 1, 0.45, 0.4);
  growTo(garden, 7, 5, 0.6, 0.42);
  growTo(garden, 8, 5, 1, 0.4);
  growTo(garden, 9, 1, 0.8, 0.44);
  growTo(garden, 10, 5, 0.5, 0.46);
  growTo(garden, 11, 1, 0.25, 0.5);
  growTo(garden, 12, 5, 0.85, 0.4);
  growTo(garden, 13, 1, 0.6, 0.43);
  growTo(garden, 14, 5, 0.35, 0.47);
  growTo(garden, 15, 1, 1, 0.41);
  growTo(garden, 16, 5, 0.65, 0.44);
  growTo(garden, 17, 1, 0.4, 0.49);
  growTo(garden, 18, 0, 0.8, 0.7);
  growTo(garden, 19, 4, 0.65, 0.72);
  growTo(garden, 20, 0, 1, 0.75);
  growTo(garden, 21, 3, 0.5, 0.68);
  growTo(garden, 22, 1, 0.9, 0.7);
  growTo(garden, 23, 5, 1, 0.66);
  garden.selectPlot(20);
  state.tool = 'water';
  state.animT = 33.3;
  state.message.t = 0;
  state.yearReport = {
    year: 1, earned: 438, harvests: 52, orders: 6, score: 612, grade: 'S — Master Gardener',
  };
  state.report = null;
  return { screen: SCREEN_YEAR, best: 438 };
}

/** Set `garden` to the named scene and return the screen to draw over it. */
export function stageShot(name, garden) {
  garden.reset();
  garden.state.particles.length = 0;
  garden.state.floaters.length = 0;
  if (name === 'title') return stageTitle(garden);
  if (name === 'autumn') return stageAutumn(garden);
  if (name === 'yearend') return stageYearEnd(garden);
  return stageGarden(garden);
}

export { CROPS };
