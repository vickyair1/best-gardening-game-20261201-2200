// Boot and the one loop: input is read every frame, the garden advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens: title
// (with a demo gardener tending behind it), play, paused, and the year-end
// report. A help overlay can open over play at any time.
//
// ?seed=N fixes the garden's weather, prices and pests. ?shot=garden|title|
// autumn|yearend (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createGarden, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_ORDER, EVENT_PLANT,
  EVENT_RIPE, EVENT_SELL, EVENT_UPGRADE, EVENT_WATER, EVENT_YEAR, EVENT_COIN,
} from './world.js';
import {
  ACTION_BUY_SEED, ACTION_CONFIRM, ACTION_END_DAY, ACTION_HELP, ACTION_MUTE,
  ACTION_PAUSE, ACTION_REFILL, ACTION_SELL, ACTION_USE, createInput,
} from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_YEAR } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__sunloam = garden;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best year then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, { best: scene.best, garden, hover: -1, help: false, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let help = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let hover = -1;
  let lastAnnounced = '';

  function announce(message) {
    if (message && message !== lastAnnounced) {
      status.textContent = message;
      lastAnnounced = message;
    }
  }

  function react(events) {
    if (!events) return;
    if (events & EVENT_YEAR) {
      audio.year();
      if (garden.state.yearReport && garden.state.yearReport.earned > best) {
        best = garden.state.yearReport.earned;
        saveBest(best);
      }
      if (screen === SCREEN_PLAY) screen = SCREEN_YEAR;
      else garden.nextYear();
    } else if (events & EVENT_UPGRADE) audio.upgrade();
    else if (events & (EVENT_SELL | EVENT_ORDER)) audio.sell();
    else if (events & EVENT_HARVEST) audio.harvest();
    else if (events & EVENT_WATER) audio.water();
    else if (events & EVENT_PLANT) audio.plant();
    else if (events & EVENT_COIN) audio.sell();
    else if (events & EVENT_ERROR) audio.error();
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_RIPE) audio.ripe();
    announce(garden.state.message.text);
  }

  function startYear() {
    garden.reset();
    screen = SCREEN_PLAY;
    help = false;
    announce('Spring, day 1. Plant carrots for the market order, water them, and watch the calendar.');
  }

  function handleClick(click) {
    if (help) {
      help = false;
      return;
    }
    if (screen === SCREEN_TITLE) {
      startYear();
      return;
    }
    if (screen === SCREEN_YEAR) {
      garden.nextYear();
      screen = SCREEN_PLAY;
      announce(garden.state.message.text);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (garden.state.report) {
      garden.state.report = null;
      return;
    }
    const target = renderer.clickTarget(click.x, click.y);
    if (target.kind === 'plot') {
      garden.selectPlot(target.index);
      react(garden.useTool());
    } else if (target.kind === 'tool') {
      garden.setTool(target.key);
    } else if (target.kind === 'seed') {
      garden.state.seedChoice = target.index;
      garden.setTool('seed');
    } else if (target.kind === 'buy') {
      garden.state.seedChoice = target.index;
      garden.setTool('seed');
      react(garden.buySeed());
    } else if (target.kind === 'sell') {
      react(garden.sellAll());
    } else if (target.kind === 'endday') {
      react(garden.endDay());
    } else if (target.kind === 'upgrade') {
      react(garden.buyUpgrade(target.key));
    } else if (target.kind === 'well') {
      react(garden.refillCan());
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    const toolKey = input.takeToolKey();
    const seedDir = input.takeSeedDir();
    const upgradeKey = input.takeUpgradeKey();
    const move = input.takeMove();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_HELP) help = !help;
    if (help) {
      for (const click of clicks) handleClick(click);
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startYear();
      for (const click of clicks) handleClick(click);
      return;
    }
    if (screen === SCREEN_YEAR) {
      if (actions & ACTION_CONFIRM) {
        garden.nextYear();
        screen = SCREEN_PLAY;
        announce(garden.state.message.text);
      }
      for (const click of clicks) handleClick(click);
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (screen !== SCREEN_PLAY) {
      for (const click of clicks) handleClick(click);
      return;
    }
    if (garden.state.report && (actions & ACTION_CONFIRM)) {
      garden.state.report = null;
    } else {
      if (move.x || move.y) garden.moveSelection(move.x, move.y);
      if (toolKey) garden.setTool(toolKey);
      if (seedDir) garden.cycleSeed(seedDir);
      if (upgradeKey) react(garden.buyUpgrade(upgradeKey));
      if (actions & ACTION_USE) react(garden.useTool());
      if (actions & ACTION_BUY_SEED) react(garden.buySeed());
      if (actions & ACTION_REFILL) react(garden.refillCan());
      if (actions & ACTION_SELL) react(garden.sellAll());
      if (actions & ACTION_END_DAY) react(garden.endDay());
    }
    for (const click of clicks) handleClick(click);
    hover = renderer.plotAt(input.mouse.x, input.mouse.y);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    audio.unlock();
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        react(garden.step(STEP));
        garden.autoTend();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY && !help) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        react(garden.step(STEP));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.music(STEP, screen === SCREEN_PLAY || screen === SCREEN_TITLE);
    renderer.draw(garden.state, screen, { best, garden, hover, help, muted: audio.muted });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A tended spring garden behind the title screen.
  stageShot('title', garden);
  announce('SUNLOAM, a year in the garden. Click or press Space to start gardening.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
