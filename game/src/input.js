// Keyboard and mouse input for SUNLOAM. Held keys are read as one-shot action
// flags queued between frames, so a press is never lost and never counted
// twice. The mouse reports its logical position and clicks; the renderer maps
// clicks to plots, tools and panel buttons through the same layout helpers.

export const ACTION_USE = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_END_DAY = 8;
export const ACTION_SELL = 16;
export const ACTION_BUY_SEED = 32;
export const ACTION_REFILL = 64;
export const ACTION_HELP = 128;
export const ACTION_MUTE = 256;

const TOOL_KEYS = { Digit1: 'seed', Digit2: 'water', Digit3: 'harvest', Digit4: 'compost', Digit5: 'spray' };

export function createInput(canvas, toLogical) {
  let actions = 0;
  let toolKey = null;
  let moveX = 0;
  let moveY = 0;
  let seedDir = 0;
  let upgradeKey = null;
  const mouse = { x: -1, y: -1, down: false };
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (event.code.startsWith('Arrow') || event.code.startsWith('Key')) event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'ArrowLeft': case 'KeyA': moveX = -1; break;
      case 'ArrowRight': case 'KeyD': moveX = 1; break;
      case 'ArrowUp': case 'KeyW': moveY = -1; break;
      case 'ArrowDown': moveY = 1; break;
      case 'KeyS': actions |= ACTION_SELL; break;
      case 'Space': case 'Enter': actions |= ACTION_USE | ACTION_CONFIRM; break;
      case 'KeyP': case 'Escape': actions |= ACTION_PAUSE; break;
      case 'KeyN': actions |= ACTION_END_DAY; break;
      case 'KeyB': actions |= ACTION_BUY_SEED; break;
      case 'KeyR': actions |= ACTION_REFILL; break;
      case 'KeyH': actions |= ACTION_HELP; break;
      case 'KeyM': actions |= ACTION_MUTE; break;
      case 'KeyQ': seedDir = -1; break;
      case 'KeyE': seedDir = 1; break;
      default:
        if (TOOL_KEYS[event.code]) {
          if (event.shiftKey) {
            upgradeKey = ['can', 'sprinkler', 'scarecrow', 'glasshouse'][Number(event.code.slice(-1)) - 1] ?? null;
          } else {
            toolKey = TOOL_KEYS[event.code];
          }
        } else if (event.code === 'KeyV') {
          actions |= ACTION_SELL;
        } else {
          return;
        }
    }
    event.preventDefault();
  });

  window.addEventListener('blur', () => {
    moveX = 0;
    moveY = 0;
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    clicks.push({ x: p.x, y: p.y });
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeMove() {
      const move = { x: moveX, y: moveY };
      moveX = 0;
      moveY = 0;
      return move;
    },
    takeToolKey() {
      const key = toolKey;
      toolKey = null;
      return key;
    },
    takeSeedDir() {
      const dir = seedDir;
      seedDir = 0;
      return dir;
    },
    takeUpgradeKey() {
      const key = upgradeKey;
      upgradeKey = null;
      return key;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}
