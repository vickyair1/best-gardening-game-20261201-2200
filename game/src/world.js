// SUNLOAM's rules and state, with no drawing in it: the beds and their soil,
// crops growing on their own schedules, water and fertility carried between
// days, weather and its forecast, aphids and crows, market prices and orders,
// upgrades, and the 28-day year. step() advances one fixed step; every action
// returns event flags so the caller can play sounds and announcements.
import { CROPS, WEATHERS, rollWeather, stageOf } from './crops.js';
import { DAYS_PER_SEASON, DAY_SECONDS, GARDEN, PLOT_H, PLOT_W, START, STAGE_NAMES, STEP, UPGRADES } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_ERROR = 16;
export const EVENT_DAY = 32;
export const EVENT_ORDER = 64;
export const EVENT_UPGRADE = 128;
export const EVENT_YEAR = 256;
export const EVENT_COIN = 512;
export const EVENT_RIPE = 1024;

const PLOT_COUNT = GARDEN.beds * GARDEN.plotsPerBed;

/** The pixel rectangle of plot i (beds run top to bottom, plots left to right). */
export function plotRect(index) {
  const bed = Math.floor(index / GARDEN.plotsPerBed);
  const col = index % GARDEN.plotsPerBed;
  return {
    x: GARDEN.x + GARDEN.frame + col * PLOT_W,
    y: GARDEN.y + bed * (GARDEN.bedH + GARDEN.bedGap) + GARDEN.frame,
    w: PLOT_W,
    h: PLOT_H,
    bed,
    col,
  };
}

export function createGarden(random) {
  const plots = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    plots.push({ crop: -1, growth: 0, moisture: 0.5, fertility: 0.7, pests: false, wilt: 0, withered: false, ripeT: 0, popT: 0, wetT: 0 });
  }
  const state = {
    year: 1, seasonIdx: 0, dayInSeason: 1, dayCount: 1, dayT: 0.06,
    weather: 'sunny', forecast: 'cloudy',
    coins: START.coins, score: 0, totalEarned: 0, harvestCount: 0, ordersDone: 0,
    plots,
    seeds: [4, 4, 0, 2, 0, 3],
    harvest: [0, 0, 0, 0, 0, 0],
    drift: [1, 1, 1, 1, 1, 1],
    can: START.canCap, canCap: START.canCap,
    upgrades: { can: 0, sprinkler: 0, scarecrow: 0, glasshouse: 0 },
    order: null,
    selected: 7, tool: 'water', seedChoice: 0,
    gardener: { x: 300, y: 240, wateringT: 0, harvestT: 0, bounceT: 0, facing: 1 },
    coinPopT: 0,
    particles: [], floaters: [],
    message: { text: '', t: 0 },
    report: null, yearReport: null,
    animT: 0, tendT: 0,
  };

  function say(text) {
    state.message.text = text;
    state.message.t = 4.2;
  }

  function floater(index, text, color) {
    const r = plotRect(index);
    state.floaters.push({ x: r.x + r.w / 2, y: r.y + 26, text, color, t: 1.5 });
    if (state.floaters.length > 14) state.floaters.shift();
  }

  function burst(index, kind, count) {
    const r = plotRect(index);
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x: r.x + r.w / 2 + (random() - 0.5) * 70,
        y: r.y + r.h * 0.45 + (random() - 0.5) * 30,
        vx: (random() - 0.5) * 60, vy: -30 - random() * 60,
        life: 0.7 + random() * 0.5, t: 0, kind, size: 2.5 + random() * 3,
      });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function drops(index) {
    const r = plotRect(index);
    for (let i = 0; i < 34; i += 1) {
      state.particles.push({
        x: r.x + r.w / 2 - 36 + random() * 34, y: r.y + r.h - 60 + random() * 10,
        vx: 22 + random() * 36, vy: 55 + random() * 55,
        life: 0.55 + random() * 0.35, t: 0, kind: 'drop', size: 2.8 + random() * 2.6,
      });
    }
    // Splash rings where the spray lands, so the watering reads on the soil itself.
    for (let i = 0; i < 5; i += 1) {
      state.particles.push({
        x: r.x + r.w / 2 - 20 + random() * 60, y: r.y + r.h - 18 + random() * 10,
        vx: 0, vy: 0, life: 0.5 + random() * 0.3, t: random() * 0.2, kind: 'splash', size: 5 + random() * 5,
      });
    }
  }

  /** Coins that arc from the sell button to the coin counter: money you can watch land. */
  function coinFly(count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x: 960 + (random() - 0.5) * 40, y: 470 + (random() - 0.5) * 20,
        vx: -90 - random() * 60, vy: -140 - random() * 80,
        life: 1.15 + random() * 0.3, t: -i * 0.05, kind: 'coin', size: 5 + random() * 2.5,
      });
    }
    state.coinPopT = 0.9;
  }

  function bedOf(index) {
    return Math.floor(index / GARDEN.plotsPerBed);
  }

  function sheltered(index) {
    return bedOf(index) === GARDEN.beds - 1 && state.upgrades.glasshouse > 0;
  }

  function seasonFactor(cropIdx, index) {
    if (sheltered(index)) return Math.max(1, CROPS[cropIdx].seasons[state.seasonIdx]);
    return CROPS[cropIdx].seasons[state.seasonIdx];
  }

  function priceOf(cropIdx) {
    const crop = CROPS[cropIdx];
    return Math.max(1, Math.round(crop.basePrice * crop.demand[state.seasonIdx] * state.drift[cropIdx]));
  }

  function selectPlot(index) {
    state.selected = Math.max(0, Math.min(PLOT_COUNT - 1, index));
  }

  function moveSelection(dx, dy) {
    const bed = bedOf(state.selected);
    const col = state.selected % GARDEN.plotsPerBed;
    const nextBed = Math.max(0, Math.min(GARDEN.beds - 1, bed + dy));
    const nextCol = Math.max(0, Math.min(GARDEN.plotsPerBed - 1, col + dx));
    selectPlot(nextBed * GARDEN.plotsPerBed + nextCol);
  }

  function setTool(key) {
    state.tool = key;
  }

  function cycleSeed(dir) {
    state.seedChoice = (state.seedChoice + dir + CROPS.length) % CROPS.length;
    state.tool = 'seed';
    say(`${CROPS[state.seedChoice].name} seeds chosen — ${state.seeds[state.seedChoice]} in the pouch.`);
  }

  function buySeed() {
    const crop = CROPS[state.seedChoice];
    if (state.coins < crop.seedCost) {
      say(`Not enough coins for ${crop.name} seeds (${crop.seedCost}). Sell a harvest first.`);
      return EVENT_ERROR;
    }
    state.coins -= crop.seedCost;
    state.coinPopT = 0.5;
    state.seeds[state.seedChoice] += 1;
    say(`Bought 1 ${crop.name} seed. Pouch: ${state.seeds[state.seedChoice]}.`);
    return EVENT_COIN;
  }

  function refillCan() {
    state.can = state.canCap;
    say('The can is full from the well.');
    return EVENT_WATER;
  }

  function plantAt(index) {
    const plot = state.plots[index];
    const crop = CROPS[state.seedChoice];
    if (plot.crop !== -1) {
      say(plot.withered ? 'That withered crop needs composting away first.' : 'That plot is already growing something.');
      return EVENT_ERROR;
    }
    if (state.seeds[state.seedChoice] <= 0) {
      say(`No ${crop.name} seeds in the pouch — press B to buy one for ${crop.seedCost} coins.`);
      return EVENT_ERROR;
    }
    state.seeds[state.seedChoice] -= 1;
    plot.crop = state.seedChoice;
    plot.growth = 0.01;
    plot.wilt = 0;
    plot.ripeT = 0;
    plot.popT = 0.35;
    state.gardener.bounceT = 0.3;
    burst(index, 'puff', 6);
    say(`${crop.name} planted. ${crop.blurb}`);
    return EVENT_PLANT;
  }

  function waterAt(index) {
    const plot = state.plots[index];
    if (state.can <= 0) {
      say('The can is empty — press R to refill it at the well.');
      return EVENT_ERROR;
    }
    state.can -= 1;
    plot.moisture = 1;
    plot.wetT = 1.6;
    plot.wilt = Math.max(0, plot.wilt - 0.6);
    state.gardener.wateringT = 0.65;
    state.gardener.bounceT = 0.25;
    drops(index);
    say(plot.crop === -1 ? 'Soil watered, ready for seeds.' : `Watered. ${CROPS[plot.crop].name} drinks deep.`);
    return EVENT_WATER;
  }

  function harvestAt(index) {
    const plot = state.plots[index];
    if (plot.crop === -1 || plot.withered) {
      say('Nothing ripe to pick here.');
      return EVENT_ERROR;
    }
    if (plot.growth < 1) {
      say(`${CROPS[plot.crop].name} is still ${STAGE_NAMES[stageOf(plot.growth)].toLowerCase()} — not ripe yet.`);
      return EVENT_ERROR;
    }
    const crop = CROPS[plot.crop];
    const bumper = plot.fertility > 0.72 && random() < 0.3;
    const yieldCount = bumper ? 2 : 1;
    state.harvest[plot.crop] += yieldCount;
    state.harvestCount += yieldCount;
    state.score += 2 * yieldCount;
    plot.fertility = Math.max(0.05, plot.fertility - crop.soilUse);
    plot.crop = -1;
    plot.growth = 0;
    plot.pests = false;
    plot.ripeT = 0;
    state.gardener.harvestT = 0.5;
    state.gardener.bounceT = 0.4;
    burst(index, 'spark', bumper ? 18 : 12);
    floater(index, bumper ? `+2 ${crop.name}!` : `+1 ${crop.name}`, '#2c7430');
    say(bumper ? `Bumper harvest! Rich soil gave 2 ${crop.name}.` : `${crop.name} picked. Sell with S when the basket is full.`);
    return EVENT_HARVEST;
  }

  function compostAt(index) {
    const plot = state.plots[index];
    if (plot.withered) {
      plot.crop = -1;
      plot.withered = false;
      plot.growth = 0;
      plot.fertility = Math.min(1, plot.fertility + 0.35);
      burst(index, 'puff', 8);
      say('Withered crop composted back into the soil. Fertility up.');
      return EVENT_PLANT;
    }
    if (state.coins < 2) {
      say('Compost costs 2 coins — sell something first.');
      return EVENT_ERROR;
    }
    state.coins -= 2;
    plot.fertility = Math.min(1, plot.fertility + 0.45);
    burst(index, 'puff', 7);
    say('Soil fed with compost. Rich soil grows faster and can give bumper harvests.');
    return EVENT_PLANT;
  }

  function sprayAt(index) {
    const plot = state.plots[index];
    if (!plot.pests) {
      say('No aphids on this plot.');
      return EVENT_ERROR;
    }
    if (state.coins < 1) {
      say('Spray costs 1 coin.');
      return EVENT_ERROR;
    }
    state.coins -= 1;
    plot.pests = false;
    burst(index, 'puff', 9);
    say('Aphids sprayed away. The crop can grow again.');
    return EVENT_PLANT;
  }

  function useTool() {
    const index = state.selected;
    if (state.tool === 'seed') return plantAt(index);
    if (state.tool === 'water') return waterAt(index);
    if (state.tool === 'harvest') return harvestAt(index);
    if (state.tool === 'compost') return compostAt(index);
    return sprayAt(index);
  }

  function sellAll() {
    let total = 0;
    let sold = 0;
    let events = 0;
    if (state.order && state.harvest[state.order.crop] >= state.order.qty) {
      state.harvest[state.order.crop] -= state.order.qty;
      total += state.order.reward;
      sold += state.order.qty;
      state.ordersDone += 1;
      events |= EVENT_ORDER;
      say(`Order filled! ${state.order.qty} ${CROPS[state.order.crop].name} delivered for ${state.order.reward} coins.`);
      state.order = null;
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      if (state.harvest[i] > 0) {
        total += state.harvest[i] * priceOf(i);
        sold += state.harvest[i];
        state.harvest[i] = 0;
      }
    }
    if (sold === 0) {
      say('The harvest basket is empty — pick something ripe first.');
      return EVENT_ERROR;
    }
    state.coins += total;
    state.score += total;
    state.totalEarned += total;
    coinFly(Math.min(14, 4 + sold));
    if (events & EVENT_ORDER) {
      // A filled order celebrates at the order panel, not just in the toast.
      for (let i = 0; i < 16; i += 1) {
        state.particles.push({
          x: 1060 + (random() - 0.5) * 220, y: 530 + (random() - 0.5) * 30,
          vx: (random() - 0.5) * 90, vy: -40 - random() * 70,
          life: 0.8 + random() * 0.5, t: 0, kind: 'spark', size: 3 + random() * 3,
        });
      }
    }
    if (!(events & EVENT_ORDER)) say(`Sold ${sold} crops for ${total} coins.`);
    return events | EVENT_SELL;
  }

  function buyUpgrade(key) {
    const spec = UPGRADES.find((u) => u.key === key);
    const level = state.upgrades[key];
    if (!spec || level >= spec.costs.length) {
      say(spec ? `${spec.name} is already at its best.` : 'No such upgrade.');
      return EVENT_ERROR;
    }
    const cost = spec.costs[level];
    if (state.coins < cost) {
      say(`${spec.name} costs ${cost} coins — you have ${state.coins}.`);
      return EVENT_ERROR;
    }
    state.coins -= cost;
    state.upgrades[key] += 1;
    if (key === 'can') {
      state.canCap = spec.caps[state.upgrades.can - 1];
      state.can = state.canCap;
    }
    say(`${spec.name} installed! ${spec.blurb}.`);
    return EVENT_UPGRADE;
  }

  function newOrder() {
    const loved = CROPS.map((c, i) => [c.seasons[state.seasonIdx], i]).sort((a, b) => b[0] - a[0]);
    const pick = loved[Math.floor(random() * 3)][1];
    const qty = 2 + Math.floor(random() * 3);
    state.order = {
      crop: pick, qty,
      reward: Math.round(qty * CROPS[pick].basePrice * 1.9),
      daysLeft: 3,
    };
  }

  function gradeFor(earned) {
    if (earned >= 420) return 'S — Master Gardener';
    if (earned >= 300) return 'A — Green Thumb';
    if (earned >= 200) return 'B — Steady Grower';
    if (earned >= 120) return 'C — Budding Keeper';
    return 'D — The Soil Forgives';
  }

  function endDay() {
    const lines = [];
    let events = EVENT_DAY;
    // Ending the day early still lives out its remaining hours: the garden
    // grows through the afternoon before night falls.
    if (state.dayT < 1) events |= advancePlots(1 - state.dayT);
    const weather = WEATHERS[state.weather];

    // Pests spread and arrive overnight.
    const spreadChance = state.upgrades.scarecrow >= 2 ? 0.1 : 0.24;
    const newPests = [];
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = state.plots[i];
      if (plot.crop === -1 || plot.withered) continue;
      if (plot.pests) {
        const neighbours = [i - 1, i + 1, i - GARDEN.plotsPerBed, i + GARDEN.plotsPerBed];
        for (const n of neighbours) {
          if (n >= 0 && n < PLOT_COUNT && bedOf(n) === bedOf(i) || (n >= 0 && n < PLOT_COUNT && Math.abs(bedOf(n) - bedOf(i)) === 1)) {
            const target = state.plots[n];
            if (target.crop !== -1 && !target.withered && !target.pests && random() < spreadChance) newPests.push(n);
          }
        }
      } else if (random() < 0.05) {
        newPests.push(i);
      }
    }
    for (const i of newPests) state.plots[i].pests = true;
    if (newPests.length > 0) lines.push(`Aphids settled on ${newPests.length} plot${newPests.length > 1 ? 's' : ''} — spray them before they spread.`);

    // Crows steal a crop left ripe for a full day, unless a scarecrow stands guard.
    if (state.upgrades.scarecrow === 0) {
      const ripe = state.plots.map((p, i) => [p, i]).filter(([p]) => p.crop !== -1 && !p.withered && p.growth >= 1 && p.ripeT > 0.8);
      if (ripe.length > 0 && random() < 0.35) {
        const [victim, vi] = ripe[Math.floor(random() * ripe.length)];
        lines.push(`A crow stole your ripe ${CROPS[victim.crop].name} in bed ${bedOf(vi) + 1}! A scarecrow would stop that.`);
        victim.crop = -1;
        victim.growth = 0;
        victim.ripeT = 0;
      }
    }

    // Storm washout and frost bite.
    if (state.weather === 'storm') {
      const i = Math.floor(random() * PLOT_COUNT);
      state.plots[i].fertility = Math.max(0.05, state.plots[i].fertility - 0.25);
      lines.push(`The storm washed bed ${bedOf(i) + 1} thin — compost will restore it.`);
    }
    if (state.weather === 'frost') {
      let bitten = 0;
      for (let i = 0; i < PLOT_COUNT; i += 1) {
        const plot = state.plots[i];
        if (plot.crop === -1 || plot.withered || sheltered(i)) continue;
        if (!CROPS[plot.crop].tender) continue;
        plot.growth -= 0.25;
        bitten += 1;
        if (plot.growth < 0) {
          plot.withered = true;
          plot.growth = 0;
        }
      }
      if (bitten > 0) lines.push(`Frost bit ${bitten} tender crop${bitten > 1 ? 's' : ''}. Wheat, carrots and the glasshouse bed shrug it off.`);
    }

    // Soil carries over: rain leaves the beds soaked, sun leaves them thirsty.
    for (const plot of state.plots) {
      plot.moisture = weather.rain ? 1 : Math.max(0, plot.moisture * 0.82 - 0.04);
    }
    // Sprinklers water their beds at dawn.
    for (let bed = 0; bed < state.upgrades.sprinkler; bed += 1) {
      for (let col = 0; col < GARDEN.plotsPerBed; col += 1) {
        state.plots[bed * GARDEN.plotsPerBed + col].moisture = 1;
      }
    }
    if (state.upgrades.sprinkler > 0) lines.push(`Sprinklers watered ${state.upgrades.sprinkler} bed${state.upgrades.sprinkler > 1 ? 's' : ''} at dawn.`);

    // Prices drift; orders age; a fresh order may arrive.
    for (let i = 0; i < CROPS.length; i += 1) {
      state.drift[i] = Math.max(0.75, Math.min(1.35, state.drift[i] + (random() - 0.5) * 0.16));
    }
    if (state.order) {
      state.order.daysLeft -= 1;
      if (state.order.daysLeft <= 0) {
        lines.push(`The ${CROPS[state.order.crop].name} order expired unfilled.`);
        state.order = null;
      }
    }
    if (!state.order && random() < 0.5) {
      newOrder();
      lines.push(`New market order: ${state.order.qty} ${CROPS[state.order.crop].name} for ${state.order.reward} coins in ${state.order.daysLeft} days.`);
      events |= EVENT_ORDER;
    }

    // The calendar turns.
    state.dayT = 0.02;
    state.dayCount += 1;
    state.dayInSeason += 1;
    state.weather = state.forecast;
    if (state.dayInSeason > DAYS_PER_SEASON) {
      state.dayInSeason = 1;
      state.seasonIdx += 1;
      if (state.seasonIdx > 3) {
        state.yearReport = {
          year: state.year, earned: state.totalEarned, harvests: state.harvestCount,
          orders: state.ordersDone, score: state.score, grade: gradeFor(state.totalEarned),
        };
        events |= EVENT_YEAR;
        state.report = null;
        return events;
      }
      lines.push(`A new season begins. Check the calendar — the garden rewards different crops now.`);
    }
    state.forecast = rollWeather(random, state.seasonIdx);
    if (WEATHERS[state.weather].rain) lines.push('Rain fell in the night — every bed is watered for free today.');
    state.report = { lines: lines.length ? lines : ['A quiet night. The garden grows on.'], t: 6 };
    say(`Day ${state.dayInSeason} of the season. ${WEATHERS[state.weather].name} skies; tomorrow looks like ${WEATHERS[state.forecast].name.toLowerCase()}.`);
    return events;
  }

  function nextYear() {
    state.year += 1;
    state.seasonIdx = 0;
    state.dayInSeason = 1;
    state.dayT = 0.04;
    state.weather = 'sunny';
    state.forecast = rollWeather(random, 0);
    state.totalEarned = 0;
    state.harvestCount = 0;
    state.ordersDone = 0;
    state.yearReport = null;
    for (const plot of state.plots) {
      plot.crop = -1;
      plot.growth = 0;
      plot.pests = false;
      plot.withered = false;
      plot.fertility = Math.max(plot.fertility, 0.55);
      plot.moisture = 0.5;
    }
    state.order = null;
    say(`Year ${state.year} begins. Coins and upgrades carry over — grow something grand.`);
  }

  function reset() {
    state.year = 1;
    state.seasonIdx = 0;
    state.dayInSeason = 1;
    state.dayCount = 1;
    state.dayT = 0.06;
    state.weather = 'sunny';
    state.forecast = rollWeather(random, 0);
    state.coins = START.coins;
    state.score = 0;
    state.totalEarned = 0;
    state.harvestCount = 0;
    state.ordersDone = 0;
    state.seeds = [4, 4, 0, 2, 0, 3];
    state.harvest = [0, 0, 0, 0, 0, 0];
    state.drift = [1, 1, 1, 1, 1, 1];
    state.canCap = START.canCap;
    state.can = START.canCap;
    state.upgrades = { can: 0, sprinkler: 0, scarecrow: 0, glasshouse: 0 };
    state.order = { crop: 1, qty: 3, reward: 30, daysLeft: 4 };
    state.selected = 7;
    state.tool = 'seed';
    state.seedChoice = 1;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.coinPopT = 0;
    state.report = null;
    state.yearReport = null;
    for (const plot of state.plots) {
      plot.crop = -1;
      plot.growth = 0;
      plot.moisture = 0.55;
      plot.fertility = 0.72;
      plot.pests = false;
      plot.wilt = 0;
      plot.withered = false;
      plot.ripeT = 0;
      plot.popT = 0;
      plot.wetT = 0;
    }
    say('Spring, day 1. Plant carrots for the market order, water them, and watch the calendar.');
  }

  /** Live out a fraction of a day: soil dries or drinks, crops grow, wilt and ripen. */
  function advancePlots(frac) {
    let events = 0;
    const weather = WEATHERS[state.weather];
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const plot = state.plots[i];
      const thirst = plot.crop === -1 ? 0.35 : CROPS[plot.crop].thirst;
      if (weather.rain) plot.moisture = Math.min(1, plot.moisture + frac * 1.4);
      else plot.moisture = Math.max(0, plot.moisture - frac * 0.5 * weather.dry * thirst);

      if (plot.crop === -1 || plot.withered) continue;
      if (plot.growth >= 1) {
        plot.ripeT += frac;
        if (plot.ripeT > 2.6) {
          plot.withered = true;
          say(`A ripe ${CROPS[plot.crop].name} spoiled unpicked — harvest in time!`);
          events |= EVENT_ERROR;
        }
        continue;
      }
      if (plot.moisture <= 0.02) {
        plot.wilt += frac * 0.85;
        if (plot.wilt >= 1) {
          plot.withered = true;
          say(`A ${CROPS[plot.crop].name} withered from thirst. Compost it and replant.`);
          events |= EVENT_ERROR;
        }
        continue;
      }
      plot.wilt = Math.max(0, plot.wilt - frac * 0.7);
      if (plot.pests) continue;
      const crop = CROPS[plot.crop];
      const moistureFactor = 0.35 + 0.65 * plot.moisture;
      const fertilityFactor = 0.6 + 0.4 * plot.fertility;
      const rate = (1 / crop.growDays) * seasonFactor(plot.crop, i) * weather.growth * moistureFactor * fertilityFactor;
      const before = stageOf(plot.growth);
      plot.growth = Math.min(1, plot.growth + rate * frac);
      const after = stageOf(plot.growth);
      if (after > before) {
        plot.popT = 0.45;
        burst(i, after === 4 ? 'spark' : 'puff', after === 4 ? 12 : 5);
        if (after === 4) {
          floater(i, `${crop.name} ripe!`, '#b8860b');
          events |= EVENT_RIPE;
        }
      }
    }

    return events;
  }

  function step(dt) {
    let events = 0;
    state.animT += dt;
    if (state.message.t > 0) state.message.t -= dt;
    if (state.report) {
      state.report.t -= dt;
      if (state.report.t <= 0) state.report = null;
    }
    if (state.gardener.wateringT > 0) state.gardener.wateringT -= dt;
    if (state.gardener.harvestT > 0) state.gardener.harvestT -= dt;
    if (state.gardener.bounceT > 0) state.gardener.bounceT -= dt;
    if (state.coinPopT > 0) state.coinPopT -= dt;
    for (const plot of state.plots) {
      if (plot.popT > 0) plot.popT -= dt;
      if (plot.wetT > 0) plot.wetT -= dt;
    }

    // The gardener strolls to the selected plot and stands at its near edge.
    const r = plotRect(state.selected);
    const tx = r.x + r.w / 2;
    const ty = r.y + r.h + 16;
    const dx = tx - state.gardener.x;
    const dy = ty - state.gardener.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2) {
      const speed = Math.min(dist, 340 * dt);
      state.gardener.x += (dx / dist) * speed;
      state.gardener.y += (dy / dist) * speed;
      state.gardener.facing = dx < -4 ? -1 : dx > 4 ? 1 : state.gardener.facing;
    }

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.t += dt;
      if (p.t < 0) continue; // staggered coins wait their turn off-screen
      if (p.t >= p.life) {
        state.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'coin') {
        // Coins arc up the well gutter between beds and panels, then home to the
        // coin counter — never across the inventory text.
        const target = p.y > 130 ? { x: 850, y: p.y - 60 } : { x: 948, y: 33 };
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const pull = p.t > 0.25 ? 1100 : 120;
        p.vx += (dx / d) * pull * dt;
        p.vy += (dy / d) * pull * dt;
      } else if (p.kind === 'splash') {
        p.size += 26 * dt;
      } else {
        p.vy += (p.kind === 'drop' ? 320 : -18) * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.t -= dt;
      f.y -= 22 * dt;
      if (f.t <= 0) state.floaters.splice(i, 1);
    }

    if (state.yearReport) return events;

    state.dayT += dt / DAY_SECONDS;
    events |= advancePlots(dt / DAY_SECONDS);
    if (state.dayT >= 1) events |= endDay();
    return events;
  }

  /** One sensible gardening act, for the title-screen demo gardener. */
  function autoTend() {
    state.tendT -= STEP;
    if (state.tendT > 0) return 0;
    state.tendT = 0.55;
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const p = state.plots[i];
      if (p.crop !== -1 && !p.withered && p.growth >= 1) {
        selectPlot(i);
        state.tool = 'harvest';
        return harvestAt(i);
      }
    }
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const p = state.plots[i];
      if (p.pests) {
        selectPlot(i);
        state.tool = 'spray';
        return sprayAt(i);
      }
      if (p.withered) {
        selectPlot(i);
        state.tool = 'compost';
        return compostAt(i);
      }
    }
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const p = state.plots[i];
      if (p.crop !== -1 && p.moisture < 0.35) {
        selectPlot(i);
        state.tool = 'water';
        if (state.can <= 0) return refillCan();
        return waterAt(i);
      }
    }
    const basket = state.harvest.reduce((a, b) => a + b, 0);
    if (basket >= 4) return sellAll();
    for (let i = 0; i < PLOT_COUNT; i += 1) {
      const p = state.plots[i];
      if (p.crop === -1) {
        const best = CROPS.map((c, ci) => [seasonFactor(ci, i) * priceOf(ci) / c.growDays, ci]).sort((a, b) => b[0] - a[0])[0][1];
        selectPlot(i);
        state.seedChoice = best;
        state.tool = 'seed';
        if (state.seeds[best] <= 0) return buySeed();
        return plantAt(i);
      }
    }
    return 0;
  }

  function plotInfo(index) {
    const plot = state.plots[index];
    const bed = bedOf(index) + 1;
    const soilWord = plot.moisture > 0.66 ? 'soaked' : plot.moisture > 0.33 ? 'moist' : plot.moisture > 0.02 ? 'dry' : 'parched';
    const richWord = plot.fertility > 0.66 ? 'rich soil' : plot.fertility > 0.33 ? 'fair soil' : 'tired soil';
    if (plot.crop === -1) {
      return { title: `Bed ${bed} · Empty plot`, line: `Soil ${soilWord}, ${richWord}. Plant ${CROPS[state.seedChoice].name} (Space) or choose seeds with Q/E.` };
    }
    const crop = CROPS[plot.crop];
    if (plot.withered) {
      return { title: `Bed ${bed} · Withered ${crop.name}`, line: 'Compost it (tool 4) to feed the soil, then replant.' };
    }
    const stage = STAGE_NAMES[stageOf(plot.growth)];
    const factor = Math.max(0.1, seasonFactor(plot.crop, index));
    const daysLeft = plot.growth >= 1 ? 0 : Math.max(1, Math.ceil(((1 - plot.growth) * crop.growDays) / factor));
    let line = plot.growth >= 1
      ? `Ripe and ready — harvest it (tool 3) before it spoils. Sells for ${priceOf(plot.crop)} coins.`
      : `${stage} · about ${daysLeft} day${daysLeft > 1 ? 's' : ''} to ripe · soil ${soilWord}, ${richWord}.`;
    if (plot.pests) line = `Aphids! Growth is stalled — spray them (tool 5). ${line}`;
    else if (plot.moisture <= 0.02) line = `Parched and wilting — water now! ${line}`;
    else if (factor >= 1.2) line += ' This season loves it.';
    else if (factor <= 0.4) line += ' Wrong season — it sulks. The glasshouse bed would shelter it.';
    return { title: `Bed ${bed} · ${crop.name} — ${stage}`, line };
  }

  reset();
  return {
    state, reset, step, endDay, nextYear, autoTend,
    selectPlot, moveSelection, setTool, cycleSeed, buySeed, refillCan,
    useTool, plantAt, waterAt, harvestAt, compostAt, sprayAt, sellAll, buyUpgrade,
    priceOf, seasonFactor, plotInfo, sheltered,
  };
}
