// Drawing only: the garden's state in, pixels out. The 1280x720 playfield is
// scaled to fit the window and centred. Beds are the hero: soil darkens with
// moisture, every crop is drawn recognisably at each of its five stages, the
// gardener always carries the watering can, and the right-hand panels keep
// the season calendar and the seed + harvest inventory on screen at all times.
import { BOTTOM_Y, DAYS_PER_SEASON, FIELD, FONT, GARDEN, PALETTE, PANEL, SEASONS, TITLE_FONT, TOOLS, TOP_BAR_H, UPGRADES } from './config.js';
import { CROPS, WEATHERS, stageOf } from './crops.js';
import { plotRect } from './world.js';
import { plotHash } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_YEAR = 'year';

const WELL = { x: 834, y: 96, w: 38, h: 54 };
const CAL = { x: PANEL.x, y: 84, w: PANEL.w, h: 190 };
const INV = { x: PANEL.x, y: 284, w: PANEL.w, h: 216 };
const ORD = { x: PANEL.x, y: 508, w: PANEL.w, h: 84 };
const TOOL_X = 24;
const TOOL_Y = BOTTOM_Y + 12;
const TOOL_W = 76;
const TOOL_H = 74;
const ENDDAY = { x: 1096, y: BOTTOM_Y + 14, w: 160, h: 46 };
const SELLBTN = { x: PANEL.x + 14, y: INV.y + INV.h - 38, w: 150, h: 28 };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function soilColour(moisture) {
  const d = PALETTE.soilDry;
  const w = PALETTE.soilWet;
  return `rgb(${Math.round(lerp(d[0], w[0], moisture))},${Math.round(lerp(d[1], w[1], moisture))},${Math.round(lerp(d[2], w[2], moisture))})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function text(value, x, y, size, colour, align, weight, font) {
    ctx.font = `${weight || 400} ${size}px ${font || FONT}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h, title) {
    ctx.fillStyle = 'rgba(58,42,20,0.18)';
    roundRect(x + 3, y + 4, w, h, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (title) {
      ctx.fillStyle = PALETTE.panelSoft;
      roundRect(x + 2, y + 2, w - 4, 30, 10);
      ctx.fill();
      text(title, x + w / 2, y + 23, 15, PALETTE.text, 'center', 700);
    }
  }

  function drawBackdrop(state) {
    const season = SEASONS[state.seasonIdx];
    const sky = ctx.createLinearGradient(0, 0, 0, 240);
    sky.addColorStop(0, season.sky[0]);
    sky.addColorStop(1, season.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Hills and grass.
    ctx.fillStyle = season.hill;
    ctx.beginPath();
    ctx.moveTo(0, 92);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, 74 + Math.sin(x * 0.011 + state.seasonIdx) * 10);
    }
    ctx.lineTo(FIELD.width, 120);
    ctx.lineTo(0, 120);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 100, FIELD.width, FIELD.height - 100);
    // Grass speckles, fixed per season so frames stay stable.
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    for (let i = 0; i < 90; i += 1) {
      const gx = plotHash(i, state.seasonIdx * 31 + 3) * FIELD.width;
      const gy = 108 + plotHash(i, 77) * (FIELD.height - 120);
      ctx.fillRect(gx, gy, 5, 2);
    }
    // Sun travelling its arc; moon sliver near dusk.
    const sunX = 140 + state.dayT * 1000;
    const sunY = 96 - Math.sin(state.dayT * Math.PI) * 58;
    ctx.fillStyle = 'rgba(255,217,59,0.35)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd93b';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds (frozen drift from animT keeps screenshots stable).
    ctx.fillStyle = state.weather === 'storm' ? 'rgba(90,100,120,0.85)' : 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((plotHash(i, 5) * 1400 + state.animT * (6 + i * 2)) % 1420) - 70;
      const cy = 30 + i * 16;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 26, cy + 4, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dusk and dawn tints.
    if (state.dayT > 0.8) {
      ctx.fillStyle = `rgba(240,140,60,${(state.dayT - 0.8) * 0.9})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    } else if (state.dayT < 0.08) {
      ctx.fillStyle = `rgba(255,190,170,${(0.08 - state.dayT) * 1.6})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.weather === 'storm') {
      ctx.fillStyle = 'rgba(40,50,80,0.22)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function drawWeatherFx(state) {
    const t = state.animT;
    if (state.weather === 'rain' || state.weather === 'storm') {
      ctx.strokeStyle = 'rgba(190,225,250,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 70; i += 1) {
        const x = (plotHash(i, 11) * 1400 + t * 260) % 1340 - 30;
        const y = (plotHash(i, 13) * 800 + t * 620) % 760 - 20;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 5, y + 15);
      }
      ctx.stroke();
    }
    if (state.seasonIdx === 2) {
      ctx.fillStyle = 'rgba(224,122,47,0.8)';
      for (let i = 0; i < 24; i += 1) {
        const x = (plotHash(i, 21) * 1300 + Math.sin(t * 0.9 + i) * 22) % 1300;
        const y = (plotHash(i, 23) * 720 + t * 26) % 730;
        ctx.beginPath();
        ctx.ellipse(x, y, 6.5, 4, t + i, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (state.seasonIdx === 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 40; i += 1) {
        const x = (plotHash(i, 31) * 1300 + Math.sin(t * 0.7 + i * 2) * 14) % 1300;
        const y = (plotHash(i, 37) * 720 + t * 34) % 730;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (state.seasonIdx === 0 || state.seasonIdx === 1) {
      for (let i = 0; i < 3; i += 1) {
        const bx = 160 + i * 260 + Math.sin(t * 0.5 + i * 2.1) * 60;
        const by = 150 + i * 120 + Math.cos(t * 0.8 + i) * 18;
        const flap = Math.sin(t * 14 + i * 2) * 0.7;
        ctx.fillStyle = i % 2 ? '#ff9ecb' : '#ffd93b';
        ctx.beginPath();
        ctx.ellipse(bx - 5, by, 6, 3.4, flap, 0, Math.PI * 2);
        ctx.ellipse(bx + 5, by, 6, 3.4, -flap, 0, Math.PI * 2);
        ctx.fill();
      }
      // A bee working the beds in a lazy figure-eight.
      const beeX = 420 + Math.sin(t * 0.55) * 190;
      const beeY = 240 + Math.sin(t * 1.1) * 46;
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath();
      ctx.ellipse(beeX, beeY, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a2d18';
      ctx.fillRect(beeX - 3, beeY - 5, 2.4, 10);
      ctx.fillRect(beeX + 1, beeY - 5, 2.4, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(beeX - 2, beeY - 7, 5, 2.6, -0.5 + Math.sin(t * 30) * 0.3, 0, Math.PI * 2);
      ctx.ellipse(beeX + 3, beeY - 7, 5, 2.6, 0.5 - Math.sin(t * 30) * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function leaf(x, y, size, angle, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(size * 0.5, 0, size * 0.55, size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlant(cropIdx, stage, cx, baseY, scale, wilted, seedSalt) {
    const crop = CROPS[cropIdx];
    const lean = (plotHash(seedSalt, cropIdx * 3 + 1) - 0.5) * 0.16;
    const droop = wilted ? 0.45 : 0;
    const leafCol = wilted ? '#8a8a4a' : crop.leaf;
    const darkCol = wilted ? '#6e6e38' : PALETTE.leafDark;
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate(lean + droop * 0.4);
    ctx.scale(scale, scale * (wilted ? 0.72 : 1));
    if (stage === 0) {
      // A sown row: a clear soil mound with three seeds and the first green crack,
      // so a freshly planted plot never reads as empty dirt.
      ctx.fillStyle = '#c9a876';
      ctx.beginPath();
      ctx.ellipse(0, -2, 17, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6a3f';
      ctx.beginPath();
      ctx.ellipse(0, -3, 11, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6e8c8';
      ctx.beginPath();
      ctx.arc(-6, -6, 3.2, 0, Math.PI * 2);
      ctx.arc(1, -7, 3.2, 0, Math.PI * 2);
      ctx.arc(7, -5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = leafCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(1, -7);
      ctx.quadraticCurveTo(2, -12, 5, -14);
      ctx.stroke();
      leaf(4, -13, 8, -0.6, leafCol);
      ctx.restore();
      return;
    }
    const h = [0, 27, 41, 52, 58][stage];
    if (crop.key === 'wheat') {
      for (let s = -1; s <= 1; s += 1) {
        ctx.strokeStyle = stage >= 3 ? '#c9a83a' : leafCol;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(s * 5, 0);
        ctx.quadraticCurveTo(s * 7, -h * 0.6, s * 9 + (stage === 4 ? 4 : 0), -h);
        ctx.stroke();
        if (stage >= 2) {
          ctx.fillStyle = stage === 4 ? crop.fruit : '#b9c25e';
          for (let g = 0; g < 3; g += 1) {
            ctx.beginPath();
            ctx.ellipse(s * 9 + (stage === 4 ? 4 : 0) + (g - 1) * 3.4, -h + g * 5.5, 3.8, 6, 0.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      return;
    }
    if (crop.key === 'carrot') {
      ctx.strokeStyle = leafCol;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let s = -2; s <= 2; s += 1) {
        ctx.beginPath();
        ctx.moveTo(s * 2.4, -3);
        ctx.quadraticCurveTo(s * 5, -h * 0.55, s * 7.5, -h * (0.85 - Math.abs(s) * 0.1));
        ctx.stroke();
      }
      ctx.strokeStyle = darkCol;
      ctx.lineWidth = 1.6;
      for (let s = -1; s <= 1; s += 1) {
        ctx.beginPath();
        ctx.moveTo(s * 3, -3);
        ctx.quadraticCurveTo(s * 6, -h * 0.4, s * 9, -h * 0.6);
        ctx.stroke();
      }
      if (stage === 2) {
        ctx.fillStyle = '#f5a54a';
        ctx.beginPath();
        ctx.ellipse(0, -2, 4, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (stage === 4) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath();
        ctx.ellipse(0, -3, 12, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d96f14';
        ctx.fillRect(-9, -5, 18, 2.2);
        ctx.fillRect(-7, -1.5, 14, 1.8);
      } else if (stage === 3) {
        ctx.fillStyle = '#f5a54a';
        ctx.beginPath();
        ctx.ellipse(0, -2, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (crop.key === 'pumpkin') {
      leaf(-12, -6, 20, -0.4, leafCol);
      leaf(12, -6, 20, Math.PI + 0.4, darkCol);
      leaf(0, -10, 18, -Math.PI / 2, leafCol);
      if (stage >= 2) {
        const r = stage === 2 ? 7 : stage === 3 ? 12 : 19;
        ctx.fillStyle = stage === 4 ? crop.fruit : '#7fae4e';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.55, r, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = stage === 4 ? '#c75f0e' : '#5d8a38';
        ctx.lineWidth = 1.8;
        for (const off of [-0.5, 0, 0.5]) {
          ctx.beginPath();
          ctx.ellipse(off * r * 0.7, -r * 0.55, r * 0.34, r * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#5d8a38';
        ctx.fillRect(-2, -r * 1.3, 4, 6);
      }
      ctx.restore();
      return;
    }
    // Stemmed crops: tomato, sunflower, berry.
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3, -h * 0.55, 0, -h);
    ctx.stroke();
    leaf(-2, -h * 0.35, 15, Math.PI + 0.5, leafCol);
    leaf(2, -h * 0.55, 15, -0.5, darkCol);
    if (stage >= 2) leaf(-2, -h * 0.75, 13, Math.PI + 0.9, leafCol);
    if (crop.key === 'tomato') {
      if (stage >= 3) {
        const fruitCol = stage === 4 ? crop.fruit : '#9ccb6a';
        for (const [fx, fy] of [[-9, -h * 0.62], [8, -h * 0.8], [0, -h * 0.45]]) {
          ctx.fillStyle = fruitCol;
          ctx.beginPath();
          ctx.arc(fx, fy, stage === 4 ? 7 : 5, 0, Math.PI * 2);
          ctx.fill();
          if (stage === 4) {
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath();
            ctx.arc(fx - 2, fy - 2, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else if (crop.key === 'sunflower') {
      if (stage === 3) {
        ctx.fillStyle = '#7fae4e';
        ctx.beginPath();
        ctx.arc(0, -h - 4, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (stage === 4) {
        ctx.fillStyle = crop.fruit;
        for (let p = 0; p < 10; p += 1) {
          const a = (p / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 11, -h - 6 + Math.sin(a) * 11, 7, 3.6, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#6e4a1f';
        ctx.beginPath();
        ctx.arc(0, -h - 6, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (crop.key === 'berry') {
      ctx.fillStyle = leafCol;
      ctx.beginPath();
      ctx.arc(-8, -h * 0.55, 11, 0, Math.PI * 2);
      ctx.arc(8, -h * 0.6, 12, 0, Math.PI * 2);
      ctx.arc(0, -h * 0.82, 11, 0, Math.PI * 2);
      ctx.fill();
      if (stage >= 3) {
        ctx.fillStyle = stage === 4 ? crop.fruit : '#c9a8d8';
        for (const [fx, fy] of [[-10, -h * 0.5], [6, -h * 0.66], [-2, -h * 0.85], [11, -h * 0.42], [-6, -h * 0.72]]) {
          ctx.beginPath();
          ctx.arc(fx, fy, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPlot(state, index, hover) {
    const plot = state.plots[index];
    const r = plotRect(index);
    ctx.fillStyle = soilColour(plot.moisture);
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // Furrows and fertility speckles.
    ctx.strokeStyle = 'rgba(60,40,24,0.25)';
    ctx.lineWidth = 2;
    for (let f = 1; f <= 2; f += 1) {
      ctx.beginPath();
      ctx.moveTo(r.x + 6, r.y + (r.h / 3) * f);
      ctx.lineTo(r.x + r.w - 6, r.y + (r.h / 3) * f);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,240,200,0.5)';
    const speckles = Math.round(plot.fertility * 7);
    for (let s = 0; s < speckles; s += 1) {
      ctx.fillRect(r.x + 8 + plotHash(index, s + 40) * (r.w - 16), r.y + 8 + plotHash(index, s + 60) * (r.h - 16), 3, 2);
    }
    if (state.weather === 'frost') {
      ctx.fillStyle = 'rgba(230,242,252,0.35)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    // A fresh watering leaves a sheen on the soil that fades as it soaks in.
    if (plot.wetT > 0) {
      ctx.fillStyle = `rgba(120,200,240,${Math.min(0.22, plot.wetT * 0.14)})`;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = 'rgba(220,245,255,0.5)';
      for (let s = 0; s < 4; s += 1) {
        ctx.beginPath();
        ctx.ellipse(r.x + 14 + plotHash(index, s + 120) * (r.w - 28), r.y + 12 + plotHash(index, s + 130) * (r.h - 24), 7, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (plot.crop !== -1) {
      if (plot.withered) {
        ctx.strokeStyle = '#7a5c33';
        ctx.lineWidth = 2.4;
        for (let s = -1; s <= 1; s += 1) {
          ctx.beginPath();
          ctx.moveTo(r.x + r.w / 2 + s * 16, r.y + r.h - 16);
          ctx.quadraticCurveTo(r.x + r.w / 2 + s * 20, r.y + r.h - 34, r.x + r.w / 2 + s * 26, r.y + r.h - 30);
          ctx.stroke();
        }
      } else {
        const stage = stageOf(plot.growth);
        const wilted = plot.wilt > 0.35;
        const baseY = r.y + r.h - 14;
        // Growth pop: a crop that just changed stage swells briefly, so growth is
        // something the player watches happen, not just infers between days.
        const pop = plot.popT > 0 ? 1 + Math.sin(Math.min(1, plot.popT / 0.45) * Math.PI) * 0.22 : 1;
        if (stage === 4) {
          // A soft gold glow under ripe crops, readable even on a contact sheet.
          const glow = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.55, 4, r.x + r.w / 2, r.y + r.h * 0.55, r.w * 0.42);
          glow.addColorStop(0, 'rgba(255,217,59,0.30)');
          glow.addColorStop(1, 'rgba(255,217,59,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(r.x, r.y, r.w, r.h);
        }
        drawPlant(plot.crop, stage, r.x + r.w * 0.27, baseY, 0.98 * pop, wilted, index * 3);
        drawPlant(plot.crop, stage, r.x + r.w * 0.52, baseY + 3, 1.18 * pop, wilted, index * 3 + 1);
        drawPlant(plot.crop, stage, r.x + r.w * 0.77, baseY, 0.98 * pop, wilted, index * 3 + 2);
        if (stage === 4) {
          const pulse = 0.65 + Math.sin(state.animT * 3 + index) * 0.25;
          ctx.strokeStyle = `rgba(242,182,60,${pulse})`;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.ellipse(r.x + r.w / 2, r.y + r.h * 0.52, r.w * 0.36, r.h * 0.32, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#fff3b0';
          for (let s = 0; s < 4; s += 1) {
            const sx = r.x + r.w * (0.24 + s * 0.17);
            const sy = r.y + 15 + Math.sin(state.animT * 4 + index + s * 2) * 3;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 7);
            ctx.lineTo(sx + 2.6, sy);
            ctx.lineTo(sx, sy + 7);
            ctx.lineTo(sx - 2.6, sy);
            ctx.closePath();
            ctx.fill();
          }
        }
        if (plot.pests) {
          ctx.fillStyle = '#3a2d18';
          for (let s = 0; s < 8; s += 1) {
            ctx.beginPath();
            ctx.arc(r.x + 18 + plotHash(index, s + 90) * (r.w - 36), r.y + 24 + plotHash(index, s + 99) * 34, 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
          const bob = Math.sin(state.animT * 5) * 2;
          ctx.fillStyle = PALETTE.danger;
          ctx.beginPath();
          ctx.arc(r.x + r.w - 15, r.y + 15 + bob, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          text('!', r.x + r.w - 15, r.y + 22 + bob, 17, '#ffffff', 'center', 800);
        }
      }
    }
    if (index === state.selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.4;
      ctx.setLineDash([9, 6]);
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
      ctx.setLineDash([]);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    } else if (index === hover) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    }
  }

  function drawBeds(state, hover) {
    for (let bed = 0; bed < GARDEN.beds; bed += 1) {
      const bx = GARDEN.x;
      const by = GARDEN.y + bed * (GARDEN.bedH + GARDEN.bedGap);
      ctx.fillStyle = 'rgba(40,28,12,0.25)';
      roundRect(bx + 4, by + 6, GARDEN.bedW, GARDEN.bedH, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.wood;
      roundRect(bx, by, GARDEN.bedW, GARDEN.bedH, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.woodDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.woodDark;
      for (let p = 0; p < 5; p += 1) {
        ctx.fillRect(bx + 14 + p * (GARDEN.bedW - 28) / 4, by + 3, 3, 4);
        ctx.fillRect(bx + 14 + p * (GARDEN.bedW - 28) / 4, by + GARDEN.bedH - 7, 3, 4);
      }
      for (let col = 0; col < GARDEN.plotsPerBed; col += 1) {
        drawPlot(state, bed * GARDEN.plotsPerBed + col, hover);
      }
      if (bed === GARDEN.beds - 1 && state.upgrades.glasshouse > 0) {
        ctx.fillStyle = 'rgba(200,235,250,0.22)';
        roundRect(bx + 4, by + 4, GARDEN.bedW - 8, GARDEN.bedH - 8, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(240,252,255,0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        for (let p = 1; p < 4; p += 1) {
          ctx.moveTo(bx + (GARDEN.bedW / 4) * p, by + 6);
          ctx.lineTo(bx + (GARDEN.bedW / 4) * p, by + GARDEN.bedH - 6);
        }
        ctx.stroke();
        text('GLASSHOUSE', bx + GARDEN.bedW - 12, by + 20, 11, 'rgba(255,255,255,0.95)', 'right', 700);
      }
      if (bed < state.upgrades.sprinkler) {
        ctx.fillStyle = PALETTE.water;
        ctx.beginPath();
        ctx.arc(bx + 16, by + 16, 5, 0, Math.PI * 2);
        ctx.fill();
        text('sprinkler', bx + 26, by + 20, 10, 'rgba(255,255,255,0.9)', 'left', 700);
      }
      // Marigolds along the bed's front edge: the garden is kept, not just planted.
      for (let f = 0; f < 9; f += 1) {
        const fx = bx + 34 + f * 88 + plotHash(bed * 9 + f, 7) * 18;
        const fy = by + GARDEN.bedH - 2;
        ctx.strokeStyle = '#3e9b3a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx, fy + 4);
        ctx.lineTo(fx, fy - 4);
        ctx.stroke();
        ctx.fillStyle = f % 3 === 0 ? '#ffd93b' : '#f28c28';
        ctx.beginPath();
        ctx.arc(fx, fy - 7, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(fx, fy - 7, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (state.upgrades.scarecrow > 0) {
      const sx = GARDEN.x + GARDEN.bedW - 30;
      const sy = GARDEN.y - 6;
      ctx.strokeStyle = '#6e4a1f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy + 44);
      ctx.lineTo(sx, sy + 6);
      ctx.moveTo(sx - 16, sy + 16);
      ctx.lineTo(sx + 16, sy + 16);
      ctx.stroke();
      ctx.fillStyle = '#c94f38';
      ctx.fillRect(sx - 9, sy + 10, 18, 20);
      ctx.fillStyle = '#f2d492';
      ctx.beginPath();
      ctx.arc(sx, sy + 4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8c24a';
      ctx.fillRect(sx - 11, sy - 2, 22, 4);
    }
  }

  function drawWell(state) {
    const { x, y, w } = WELL;
    ctx.fillStyle = '#8d99a6';
    roundRect(x, y + 22, w, 26, 6);
    ctx.fill();
    ctx.strokeStyle = '#5d6a76';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#4a5a68';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + 24, w / 2 - 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e4a1f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 24);
    ctx.lineTo(x + 4, y + 2);
    ctx.moveTo(x + w - 4, y + 24);
    ctx.lineTo(x + w - 4, y + 2);
    ctx.stroke();
    ctx.fillStyle = '#a34a2e';
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 4);
    ctx.lineTo(x + w / 2, y - 8);
    ctx.lineTo(x + w + 2, y + 4);
    ctx.closePath();
    ctx.fill();
    text('WELL', x + w / 2, y + 64, 11, '#ffffff', 'center', 700);
    text('R', x + w / 2, y + 78, 11, 'rgba(255,255,255,0.85)', 'center', 700);
  }

  function drawCan(x, y, tilt, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#2f8fae';
    roundRect(-9, -7, 18, 15, 4);
    ctx.fill();
    ctx.strokeStyle = '#1f6a82';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(20, 3);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2f8fae';
    ctx.stroke();
    ctx.fillStyle = '#1f6a82';
    ctx.beginPath();
    ctx.ellipse(21, 4, 4, 6, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-3, -9, 6, Math.PI, 0);
    ctx.strokeStyle = '#1f6a82';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-6, -5, 4, 10);
    ctx.restore();
  }

  function drawGardener(state) {
    const g = state.gardener;
    const bob = Math.sin(state.animT * 9) * 1.2;
    // A little hop when a tool lands: planting, watering and picking all answer at once.
    const hop = g.bounceT > 0 ? -Math.sin(Math.min(1, g.bounceT / 0.4) * Math.PI) * 5 : 0;
    const x = g.x;
    const y = g.y + bob + hop;
    ctx.fillStyle = 'rgba(40,60,25,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, g.y + 4, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Boots and overalls.
    ctx.fillStyle = '#5d3d1e';
    ctx.fillRect(x - 10, y - 8, 8, 8);
    ctx.fillRect(x + 3, y - 8, 8, 8);
    ctx.fillStyle = '#3f7d8c';
    ctx.fillRect(x - 10, y - 26, 8, 19);
    ctx.fillRect(x + 3, y - 26, 8, 19);
    ctx.fillRect(x - 11, y - 40, 22, 16);
    // Shirt and arms.
    ctx.fillStyle = '#f6e8c8';
    ctx.fillRect(x - 12, y - 52, 24, 14);
    ctx.strokeStyle = '#e8c9a0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 48);
    ctx.lineTo(x - 17, y - 32);
    ctx.stroke();
    const watering = g.wateringT > 0;
    ctx.beginPath();
    ctx.moveTo(x + 11, y - 48);
    ctx.lineTo(x + 19, y - (watering ? 30 : 34));
    ctx.stroke();
    // The watering can, always in hand; it tilts while watering.
    drawCan(x + 22, y - (watering ? 26 : 30), watering ? -0.55 : 0.08, 1.05);
    if (watering) {
      ctx.strokeStyle = 'rgba(120,200,240,0.9)';
      ctx.lineWidth = 3.2;
      for (let s = 0; s < 7; s += 1) {
        const sx = x + 40 + s * 3;
        const sy = y - 18 + s * 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 10, sy + 12, sx + 14, sy + 26);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(160,220,250,0.7)';
      ctx.beginPath();
      ctx.ellipse(x + 56, y + 8, 16, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The other hand holds the chosen tool's kit.
    if (state.tool === 'seed') {
      ctx.fillStyle = '#a5763f';
      roundRect(x - 24, y - 36, 13, 12, 3);
      ctx.fill();
      ctx.fillStyle = '#e8d9a8';
      ctx.beginPath();
      ctx.arc(x - 18, y - 34, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.tool === 'harvest') {
      ctx.strokeStyle = '#8a5f2e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 25, y - 34);
      ctx.lineTo(x - 11, y - 34);
      ctx.lineTo(x - 14, y - 24);
      ctx.lineTo(x - 22, y - 24);
      ctx.closePath();
      ctx.stroke();
    } else if (state.tool === 'compost') {
      ctx.fillStyle = '#6e5a33';
      roundRect(x - 24, y - 36, 12, 13, 3);
      ctx.fill();
    } else if (state.tool === 'spray') {
      ctx.fillStyle = '#d64541';
      ctx.fillRect(x - 22, y - 38, 7, 12);
      ctx.fillRect(x - 20, y - 42, 3, 5);
    }
    // Head and straw hat.
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(x, y - 60, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2d18';
    ctx.beginPath();
    ctx.arc(x - 3.4, y - 61, 1.5, 0, Math.PI * 2);
    ctx.arc(x + 3.4, y - 61, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2d18';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - 57, 4, 0.25, Math.PI - 0.25);
    ctx.stroke();
    ctx.fillStyle = '#e8c24a';
    ctx.beginPath();
    ctx.ellipse(x, y - 67, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 9, y - 76, 18, 9);
    ctx.fillStyle = '#c94f38';
    ctx.fillRect(x - 9, y - 70, 18, 3);
    if (g.harvestT > 0) {
      ctx.fillStyle = 'rgba(255,243,176,0.9)';
      ctx.beginPath();
      ctx.arc(x + 16, y - 44, 3, 0, Math.PI * 2);
      ctx.arc(x - 14, y - 50, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function weatherGlyph(key, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    if (key === 'sunny') {
      ctx.fillStyle = '#f2b63c';
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2b63c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * size * 0.62, Math.sin(a) * size * 0.62);
        ctx.lineTo(Math.cos(a) * size * 0.85, Math.sin(a) * size * 0.85);
        ctx.stroke();
      }
    } else if (key === 'cloudy') {
      ctx.fillStyle = '#9fb4c4';
      ctx.beginPath();
      ctx.ellipse(0, 1, size * 0.62, size * 0.36, 0, 0, Math.PI * 2);
      ctx.ellipse(size * 0.3, -size * 0.16, size * 0.36, size * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'rain') {
      ctx.fillStyle = '#9fb4c4';
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.18, size * 0.6, size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3fa7d6';
      ctx.lineWidth = 2;
      for (const off of [-0.3, 0, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(off * size, size * 0.12);
        ctx.lineTo(off * size - 2, size * 0.5);
        ctx.stroke();
      }
    } else if (key === 'storm') {
      ctx.fillStyle = '#6e7f92';
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.2, size * 0.62, size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(-3, size * 0.4);
      ctx.lineTo(0, size * 0.4);
      ctx.lineTo(-2, size * 0.7);
      ctx.lineTo(4, size * 0.28);
      ctx.lineTo(1, size * 0.28);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7fb2e5';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -size * 0.5, Math.sin(a) * -size * 0.5);
        ctx.lineTo(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawTopBar(state, muted) {
    ctx.fillStyle = 'rgba(255,248,231,0.94)';
    roundRect(12, 8, FIELD.width - 24, TOP_BAR_H - 8, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text('SUNLOAM', 28, 42, 25, '#4a7d2e', 'left', 800, TITLE_FONT);
    const season = SEASONS[state.seasonIdx];
    text(`Year ${state.year} · ${season.name} · Day ${state.dayInSeason} of ${DAYS_PER_SEASON}`, 188, 42, 16.5, PALETTE.text, 'left', 700);
    weatherGlyph(state.weather, 470, 32, 22);
    text(`${WEATHERS[state.weather].name} today · tomorrow ${WEATHERS[state.forecast].name.toLowerCase()}`, 490, 40, 15, PALETTE.text, 'left', 600);
    // Day progress as a sun track.
    const trackX = 760;
    const trackW = 150;
    ctx.fillStyle = '#e8dcbc';
    roundRect(trackX, 30, trackW, 10, 5);
    ctx.fill();
    ctx.fillStyle = '#f2b63c';
    roundRect(trackX, 30, trackW * Math.min(1, state.dayT), 10, 5);
    ctx.fill();
    text('day', trackX + trackW / 2, 54, 10, PALETTE.muted, 'center', 700);
    // Coins, score and can. The coin counter pops when money lands.
    const coinPop = state.coinPopT > 0 ? 1 + Math.sin(Math.min(1, state.coinPopT / 0.9) * Math.PI) * 0.3 : 1;
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath();
    ctx.arc(948, 33, 11 * coinPop, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b97e0e';
    ctx.lineWidth = 2;
    ctx.stroke();
    text('c', 948, 39, 14, '#7a5205', 'center', 800);
    text(String(state.coins), 966, 42, Math.round(23 * coinPop), PALETTE.text, 'left', 800);
    text(`Score ${state.score}`, 1040, 42, 17, PALETTE.text, 'left', 700);
    drawCan(1158, 36, 0.08, 0.9);
    for (let i = 0; i < state.canCap; i += 1) {
      ctx.fillStyle = i < state.can ? PALETTE.water : '#d8cdb2';
      ctx.fillRect(1176 + (i % 8) * 9, 26 + Math.floor(i / 8) * 12, 7, 9);
    }
    text(muted ? 'sound off (M)' : '', 1252, 54, 10, PALETTE.muted, 'right', 600);
  }

  function drawCalendar(state) {
    panel(CAL.x, CAL.y, CAL.w, CAL.h, 'SEASON CALENDAR');
    const cellW = 33;
    const cellH = 25;
    const gap = 4;
    const gridX = CAL.x + 94;
    const gridY = CAL.y + 40;
    for (let s = 0; s < 4; s += 1) {
      const y = gridY + s * (cellH + 6);
      ctx.fillStyle = SEASONS[s].accent;
      ctx.beginPath();
      ctx.arc(CAL.x + 20, y + cellH / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      text(SEASONS[s].name, CAL.x + 30, y + 18, 13.5, PALETTE.text, 'left', 700);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const x = gridX + d * (cellW + gap);
        const isToday = s === state.seasonIdx && d === state.dayInSeason - 1;
        const isPast = s < state.seasonIdx || (s === state.seasonIdx && d < state.dayInSeason - 1);
        const isTomorrow = (s === state.seasonIdx && d === state.dayInSeason)
          || (state.dayInSeason === DAYS_PER_SEASON && s === state.seasonIdx + 1 && d === 0);
        ctx.fillStyle = isToday ? '#ffd93b' : isPast ? SEASONS[s].accent : '#f7efda';
        roundRect(x, y, cellW, cellH, 5);
        ctx.fill();
        ctx.strokeStyle = isToday ? '#b8860b' : '#c9b98d';
        ctx.lineWidth = isToday ? 2.6 : 1.2;
        ctx.stroke();
        text(String(d + 1), x + cellW / 2, y + 17, 12.5, PALETTE.text, 'center', isToday ? 800 : 600);
        if (isToday) weatherGlyph(state.weather, x + cellW - 8, y + 8, 11);
        if (isTomorrow) weatherGlyph(state.forecast, x + cellW - 8, y + 8, 11);
      }
    }
    const season = SEASONS[state.seasonIdx];
    text(`${season.name} · Day ${state.dayInSeason} of ${DAYS_PER_SEASON} — tomorrow: ${WEATHERS[state.forecast].name}`, CAL.x + CAL.w / 2, CAL.y + CAL.h - 12, 13.5, PALETTE.text, 'center', 700);
  }

  function drawInventory(state, garden) {
    panel(INV.x, INV.y, INV.w, INV.h, 'SEEDS & HARVEST');
    const rowH = 23;
    const startY = INV.y + 40;
    text('crop', INV.x + 52, startY - 4, 10.5, PALETTE.muted, 'left', 700);
    text('seeds', INV.x + 176, startY - 4, 10.5, PALETTE.muted, 'center', 700);
    text('basket', INV.x + 228, startY - 4, 10.5, PALETTE.muted, 'center', 700);
    text('sells', INV.x + 286, startY - 4, 10.5, PALETTE.muted, 'center', 700);
    for (let i = 0; i < CROPS.length; i += 1) {
      const y = startY + i * rowH;
      const crop = CROPS[i];
      if (i === state.seedChoice) {
        ctx.fillStyle = '#f3e2ae';
        roundRect(INV.x + 8, y - 2, INV.w - 16, rowH - 1, 6);
        ctx.fill();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(INV.x + 12, y - 2, 34, rowH);
      ctx.clip();
      drawPlant(i, 4, INV.x + 29, y + rowH - 3, 0.42, false, 500 + i);
      ctx.restore();
      text(crop.name, INV.x + 52, y + 16, 14.5, PALETTE.text, 'left', 700);
      text(String(state.seeds[i]), INV.x + 176, y + 17, 16, PALETTE.text, 'center', 800);
      text(String(state.harvest[i]), INV.x + 228, y + 17, 16, state.harvest[i] > 0 ? '#2c7430' : PALETTE.text, 'center', 800);
      ctx.fillStyle = PALETTE.coin;
      ctx.beginPath();
      ctx.arc(INV.x + 272, y + 11, 7, 0, Math.PI * 2);
      ctx.fill();
      text(String(garden.priceOf(i)), INV.x + 296, y + 17, 15, PALETTE.text, 'left', 700);
      // Market depth at a glance: today's price drift as an arrow, and a gold dot
      // when this crop loves the current season (plant it now).
      const drift = state.drift[i];
      if (drift > 1.03 || drift < 0.97) {
        text(drift > 1 ? '▲' : '▼', INV.x + 322, y + 16, 11, drift > 1 ? '#2c7430' : '#d64541', 'left', 800);
      }
      if (crop.seasons[state.seasonIdx] >= 1.2) {
        ctx.fillStyle = '#f2b63c';
        ctx.beginPath();
        ctx.arc(INV.x + 46, y + 8, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      const ripeReady = state.plots.filter((pl) => pl.crop === i && pl.growth >= 1 && !pl.withered).length;
      if (ripeReady > 0) {
        // The badge sits right after the crop's name, wherever the name ends.
        ctx.font = `700 14.5px ${FONT}`;
        const badgeX = INV.x + 52 + ctx.measureText(crop.name).width + 6;
        ctx.fillStyle = '#f2b63c';
        roundRect(badgeX, y + 3, 30, 15, 7);
        ctx.fill();
        text(`${ripeReady} ripe`, badgeX + 15, y + 15, 9, '#5d3d00', 'center', 800);
      }
      // Buy-one-seed button.
      ctx.fillStyle = '#fffdf4';
      roundRect(INV.x + INV.w - 44, y + 1, 32, 20, 5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      text('+1', INV.x + INV.w - 28, y + 16, 12, PALETTE.text, 'center', 800);
    }
    ctx.fillStyle = '#4a7d2e';
    roundRect(SELLBTN.x, SELLBTN.y, SELLBTN.w, SELLBTN.h, 8);
    ctx.fill();
    text('Sell all  (S)', SELLBTN.x + SELLBTN.w / 2, SELLBTN.y + 20, 15, '#ffffff', 'center', 800);
    text('Click row = choose · B = buy', INV.x + INV.w - 12, SELLBTN.y + 19, 11.5, PALETTE.muted, 'right', 600);
  }

  function drawOrderUpgrades(state) {
    panel(ORD.x, ORD.y, ORD.w, ORD.h, null);
    if (state.order) {
      const crop = CROPS[state.order.crop];
      text(`ORDER: ${state.order.qty} × ${crop.name} → ${state.order.reward} coins`, ORD.x + 14, ORD.y + 22, 14.5, '#8a5a00', 'left', 800);
      const have = Math.min(state.harvest[state.order.crop], state.order.qty);
      text(`basket ${have}/${state.order.qty} · ${state.order.daysLeft} day${state.order.daysLeft > 1 ? 's' : ''} left`, ORD.x + 14, ORD.y + 40, 12, state.order.daysLeft <= 1 ? PALETTE.danger : PALETTE.muted, 'left', 600);
      // Order progress: how much of the order the basket already covers.
      const barX = ORD.x + 190;
      const barW = 172;
      ctx.fillStyle = '#e8dcbc';
      roundRect(barX, ORD.y + 30, barW, 9, 4);
      ctx.fill();
      ctx.fillStyle = have >= state.order.qty ? '#4a7d2e' : '#f2b63c';
      roundRect(barX, ORD.y + 30, barW * (have / state.order.qty), 9, 4);
      ctx.fill();
      if (have >= state.order.qty) text('READY!', barX + barW / 2, ORD.y + 24, 11, '#4a7d2e', 'center', 800);
    } else {
      text('No market order today — the next may arrive at dawn.', ORD.x + 14, ORD.y + 24, 13, PALETTE.muted, 'left', 600);
      text(`Orders filled this year: ${state.ordersDone}`, ORD.x + 14, ORD.y + 42, 12, PALETTE.muted, 'left', 600);
    }
    const boxW = 86;
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const up = UPGRADES[i];
      const x = ORD.x + 12 + i * (boxW + 6);
      const y = ORD.y + 48;
      const level = state.upgrades[up.key];
      const maxed = level >= up.costs.length;
      ctx.fillStyle = maxed ? '#e6f2d8' : '#fffdf4';
      roundRect(x, y, boxW, 32, 6);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      text(up.name, x + boxW / 2, y + 13, 10.5, PALETTE.text, 'center', 800);
      for (let p = 0; p < up.costs.length; p += 1) {
        ctx.fillStyle = p < level ? '#4a7d2e' : '#d8cdb2';
        ctx.beginPath();
        ctx.arc(x + boxW / 2 - (up.costs.length - 1) * 6 + p * 12, y + 21, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      text(maxed ? 'MAX' : `${up.costs[level]}c`, x + boxW / 2, y + 30, 9.5, maxed ? '#4a7d2e' : '#8a5a00', 'center', 800);
    }
  }

  function toolIcon(key, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (key === 'seed') {
      ctx.fillStyle = '#a5763f';
      roundRect(-11, -8, 22, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#e8d9a8';
      ctx.beginPath();
      ctx.arc(-4, -4, 3, 0, Math.PI * 2);
      ctx.arc(4, -5, 3, 0, Math.PI * 2);
      ctx.arc(0, 1, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'water') {
      drawCan(0, 0, 0.1, 1.1);
    } else if (key === 'harvest') {
      ctx.strokeStyle = '#8a5f2e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(13, -6);
      ctx.lineTo(9, 10);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#e8483f';
      ctx.beginPath();
      ctx.arc(-5, -8, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f28c28';
      ctx.beginPath();
      ctx.arc(5, -9, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'compost') {
      ctx.fillStyle = '#6e5a33';
      roundRect(-10, -10, 20, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#8fce7e';
      ctx.beginPath();
      ctx.ellipse(0, -4, 6, 3.4, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#d64541';
      ctx.fillRect(-6, -6, 12, 17);
      ctx.fillRect(-3, -12, 6, 7);
      ctx.fillStyle = 'rgba(214,69,65,0.5)';
      ctx.beginPath();
      ctx.arc(10, -10, 3, 0, Math.PI * 2);
      ctx.arc(14, -6, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function wrapText(value, x, y, maxWidth, size, colour, lineHeight, weight) {
    ctx.font = `${weight || 400} ${size}px ${FONT}`;
    const words = value.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > maxWidth && line) {
        text(line, x, ly, size, colour, 'left', weight);
        line = word;
        ly += lineHeight;
      } else {
        line = trial;
      }
    }
    if (line) text(line, x, ly, size, colour, 'left', weight);
    return ly;
  }

  function drawBottomBar(state, garden) {
    ctx.fillStyle = 'rgba(255,248,231,0.96)';
    roundRect(12, BOTTOM_Y, FIELD.width - 24, 90, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const x = TOOL_X + i * (TOOL_W + 8);
      const selected = state.tool === tool.key;
      ctx.fillStyle = selected ? '#f3e2ae' : '#fffdf4';
      roundRect(x, TOOL_Y - (selected ? 4 : 0), TOOL_W, TOOL_H, 9);
      ctx.fill();
      ctx.strokeStyle = selected ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 2.8 : 1.5;
      ctx.stroke();
      toolIcon(tool.key, x + TOOL_W / 2, TOOL_Y + 26 - (selected ? 4 : 0));
      text(tool.name, x + TOOL_W / 2, TOOL_Y + 58 - (selected ? 4 : 0), 13, PALETTE.text, 'center', 800);
      ctx.fillStyle = '#4a7d2e';
      ctx.beginPath();
      ctx.arc(x + 13, TOOL_Y + 11 - (selected ? 4 : 0), 8, 0, Math.PI * 2);
      ctx.fill();
      text(String(i + 1), x + 13, TOOL_Y + 15 - (selected ? 4 : 0), 11, '#ffffff', 'center', 800);
      if (tool.key === 'water') {
        text(`${state.can}/${state.canCap}`, x + TOOL_W - 8, TOOL_Y + 15 - (selected ? 4 : 0), 11, PALETTE.water, 'right', 800);
      }
      if (tool.key === 'seed') {
        text(`${state.seeds[state.seedChoice]}×`, x + TOOL_W - 8, TOOL_Y + 15 - (selected ? 4 : 0), 11, '#8a5a00', 'right', 800);
      }
    }
    const info = garden.plotInfo(state.selected);
    text(info.title, 452, TOOL_Y + 22, 17, PALETTE.text, 'left', 800);
    wrapText(info.line, 452, TOOL_Y + 44, 620, 13.5, PALETTE.muted, 17, 600);
    ctx.fillStyle = '#37548c';
    roundRect(ENDDAY.x, ENDDAY.y, ENDDAY.w, ENDDAY.h, 9);
    ctx.fill();
    ctx.fillStyle = '#f6e8c8';
    ctx.beginPath();
    ctx.arc(ENDDAY.x + 26, ENDDAY.y + 23, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#37548c';
    ctx.beginPath();
    ctx.arc(ENDDAY.x + 31, ENDDAY.y + 20, 8, 0, Math.PI * 2);
    ctx.fill();
    text('End Day (N)', ENDDAY.x + 92, ENDDAY.y + 30, 16, '#ffffff', 'center', 800);
    text('Move: arrows/WAD · Space: use tool · P pause · H help', ENDDAY.x + ENDDAY.w / 2, ENDDAY.y + 66, 10.5, PALETTE.muted, 'center', 600);
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (p.t < 0) continue;
      const fade = 1 - p.t / p.life;
      if (p.kind === 'coin') {
        continue; // coins draw later, over the panels
      } else if (p.kind === 'splash') {
        ctx.strokeStyle = `rgba(160,220,250,${0.75 * fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(63,167,214,${0.85 * fade})`;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(242,182,60,${fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(150,120,80,${0.5 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const f of state.floaters) {
      const fade = Math.min(1, f.t / 0.5);
      ctx.font = `800 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = `rgba(255,248,231,${fade})`;
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.globalAlpha = fade;
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawDayOneHint(state) {
    // First-day onboarding: the whole loop in one ribbon, gone after day 1.
    if (state.year !== 1 || state.dayCount !== 1 || state.report || state.yearReport) return;
    const hint = 'Day 1:  1 Plant carrots (tool 1, Space)   →   2 Water them (tool 2)   →   3 Harvest when ripe   →   S sell';
    ctx.font = `700 14.5px ${FONT}`;
    const w = ctx.measureText(hint).width + 40;
    const x = (FIELD.width - w) / 2;
    const y = 66;
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    roundRect(x, y, w, 28, 14);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    text(hint, FIELD.width / 2, y + 19, 14.5, '#5d3d00', 'center', 700);
  }

  function drawToast(state) {
    if (state.message.t <= 0 || !state.message.text) return;
    ctx.font = `700 15px ${FONT}`;
    const w = Math.min(760, ctx.measureText(state.message.text).width + 36);
    const x = (FIELD.width - w) / 2;
    const y = 594;
    ctx.fillStyle = 'rgba(44,36,23,0.88)';
    roundRect(x, y, w, 26, 13);
    ctx.fill();
    text(state.message.text, FIELD.width / 2, y + 18, 14.5, '#fff8e7', 'center', 700);
  }

  function drawReport(state) {
    if (!state.report) return;
    const w = 560;
    const x = (FIELD.width - w) / 2;
    const y = 210;
    ctx.fillStyle = 'rgba(30,40,20,0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, 190, 'MORNING REPORT');
    let ly = y + 62;
    for (const line of state.report.lines.slice(0, 4)) {
      ly = wrapText(`• ${line}`, x + 24, ly, w - 48, 14.5, PALETTE.text, 19, 600) + 22;
    }
    text('Click to start the day', x + w / 2, y + 172, 13, '#4a7d2e', 'center', 800);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(28,42,18,0.34)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 660;
    const h = 452;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 10;
    panel(x, y, w, h, null);
    text('SUNLOAM', FIELD.width / 2, y + 86, 64, '#4a7d2e', 'center', 800, TITLE_FONT);
    text('a year in the garden', FIELD.width / 2, y + 120, 21, '#8a5a00', 'center', 700, TITLE_FONT);
    const lines = [
      'Plant six crops across four seasons. Water, feed and guard them,',
      'fill market orders, and turn one small garden into a fortune.',
      '',
      'Move with arrows or W/A/D, or click a plot. Tools on 1–5,',
      'Space uses the tool. B buys seeds · R refills the can ·',
      'S sells the basket · N ends the day · H opens help.',
      '',
      'Watch the calendar: each season rewards different crops,',
      'and rain waters every bed for free.',
    ];
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 162 + i * 24, 16, PALETTE.text, 'center', 600);
    });
    if (best > 0) text(`Best year so far: ${best} coins earned`, FIELD.width / 2, y + h - 76, 14, PALETTE.muted, 'center', 700);
    ctx.fillStyle = '#4a7d2e';
    roundRect(FIELD.width / 2 - 190, y + h - 58, 380, 42, 10);
    ctx.fill();
    text('Click or press Space to start gardening', FIELD.width / 2, y + h - 30, 17, '#ffffff', 'center', 800);
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(28,42,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 720;
    const h = 500;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, 'HOW TO GARDEN');
    const rows = [
      ['Goal', 'Earn as much as you can in one 28-day year. The year-end report grades you S to D.'],
      ['Plant', 'Tool 1 (Seeds): Q/E or click a seed row to choose, Space or click a plot to plant. B buys a seed.'],
      ['Water', 'Tool 2: the can holds a few waters; R refills it at the well. Dry soil wilts crops; rain waters all.'],
      ['Harvest', 'Tool 3: pick ripe crops (gold ring). Rich soil can give a double bumper harvest.'],
      ['Sell', 'S or the Sell button: the basket sells at today\'s prices. Filling a market order pays a bonus.'],
      ['Soil', 'Tool 4 composts (2c): fertility makes crops grow faster. Harvesting tires the soil.'],
      ['Pests', 'Tool 5 sprays aphids (1c). Crows steal ripe crops unless you own a scarecrow.'],
      ['Seasons', 'Each crop loves some seasons and sulks in others — the calendar shows what to plant now.'],
      ['Upgrades', 'Click an upgrade box (or Shift+1–4): bigger can, sprinklers, scarecrow, glasshouse bed.'],
      ['Keys', 'Arrows/WAD move · 1–5 tools · Space use · N end day · P pause · M sound · H this help.'],
    ];
    let ly = y + 62;
    for (const [head, body] of rows) {
      text(head, x + 24, ly, 15, '#4a7d2e', 'left', 800);
      ly = wrapText(body, x + 130, ly, w - 156, 13.5, PALETTE.text, 17, 500) + 13;
    }
    text('Press H or click to close', FIELD.width / 2, y + h - 18, 13, '#4a7d2e', 'center', 800);
  }

  function drawYearReport(state) {
    const report = state.yearReport;
    if (!report) return;
    ctx.fillStyle = 'rgba(28,42,18,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 580;
    const h = 462;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, `YEAR ${report.year} — THE GARDEN REPORT`);
    text(report.grade, FIELD.width / 2, y + 108, 34, '#4a7d2e', 'center', 800, TITLE_FONT);
    const rows = [
      ['Coins earned', `${report.earned}`],
      ['Crops harvested', `${report.harvests}`],
      ['Market orders filled', `${report.orders}`],
      ['Final score', `${report.score}`],
      ['Coins kept for next year', `${state.coins}`],
    ];
    rows.forEach(([label, value], i) => {
      const ry = y + 152 + i * 34;
      text(label, x + 70, ry, 17, PALETTE.muted, 'left', 600);
      text(value, x + w - 70, ry, 19, PALETTE.text, 'right', 800);
    });
    // The grade ladder: coins earned against the S threshold (420), with the
    // A/B/C marks, so the report reads as a score chase, not just a verdict.
    const ladderX = x + 70;
    const ladderW = w - 140;
    const ladderY = y + 152 + rows.length * 34 + 6;
    ctx.fillStyle = '#e8dcbc';
    roundRect(ladderX, ladderY, ladderW, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#4a7d2e';
    roundRect(ladderX, ladderY, ladderW * Math.min(1, report.earned / 420), 12, 6);
    ctx.fill();
    for (const [mark, label] of [[120, 'C'], [200, 'B'], [300, 'A'], [420, 'S']]) {
      const mx = ladderX + ladderW * (mark / 420);
      ctx.fillStyle = '#8a6a3f';
      ctx.fillRect(mx - 1, ladderY - 3, 2, 18);
      text(label, mx, ladderY + 28, 11, PALETTE.muted, 'center', 800);
    }
    text(`${report.earned} / 420 coins for S`, FIELD.width / 2, ladderY + 44, 12.5, PALETTE.muted, 'center', 700);
    ctx.fillStyle = '#4a7d2e';
    roundRect(FIELD.width / 2 - 170, y + h - 62, 340, 42, 10);
    ctx.fill();
    text(`Click or press Space for year ${report.year + 1}`, FIELD.width / 2, y + h - 34, 16, '#ffffff', 'center', 800);
  }

  function draw(state, screen, extras) {
    const opts = extras || {};
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#24351c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(state);
    drawBeds(state, opts.hover ?? -1);
    drawWell(state);
    drawGardener(state);
    drawParticles(state);
    drawWeatherFx(state);
    drawTopBar(state, opts.muted);
    drawCalendar(state);
    drawInventory(state, opts.garden);
    drawOrderUpgrades(state);
    drawBottomBar(state, opts.garden);
    // Coins fly over the panels on their way to the counter.
    for (const p of state.particles) {
      if (p.kind !== 'coin' || p.t < 0) continue;
      const fade = 1 - p.t / p.life;
      ctx.fillStyle = `rgba(233,168,32,${fade})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(185,126,14,${fade})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = `rgba(255,243,176,${fade})`;
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y - 1.5, p.size * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    if (screen === SCREEN_PLAY) drawDayOneHint(state);
    drawToast(state);
    if (screen === SCREEN_PLAY) drawReport(state);
    if (screen === SCREEN_TITLE) drawTitle(state, opts.best || 0);
    if (screen === SCREEN_YEAR) drawYearReport(state);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(28,42,18,0.4)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(FIELD.width / 2 - 200, 300, 400, 110, null);
      text('Paused', FIELD.width / 2, 352, 30, PALETTE.text, 'center', 800, TITLE_FONT);
      text('The garden waits. Press P to resume.', FIELD.width / 2, 382, 15, PALETTE.muted, 'center', 600);
    }
    if (opts.help) drawHelp();
  }

  function plotAt(x, y) {
    for (let i = 0; i < GARDEN.beds * GARDEN.plotsPerBed; i += 1) {
      const r = plotRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
    }
    return -1;
  }

  function clickTarget(x, y) {
    if (x >= ENDDAY.x && x <= ENDDAY.x + ENDDAY.w && y >= ENDDAY.y && y <= ENDDAY.y + ENDDAY.h) return { kind: 'endday' };
    if (x >= SELLBTN.x && x <= SELLBTN.x + SELLBTN.w && y >= SELLBTN.y && y <= SELLBTN.y + SELLBTN.h) return { kind: 'sell' };
    if (x >= WELL.x - 6 && x <= WELL.x + WELL.w + 6 && y >= WELL.y - 12 && y <= WELL.y + WELL.h + 26) return { kind: 'well' };
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tx = TOOL_X + i * (TOOL_W + 8);
      if (x >= tx && x <= tx + TOOL_W && y >= TOOL_Y - 4 && y <= TOOL_Y + TOOL_H) return { kind: 'tool', key: TOOLS[i].key };
    }
    const rowH = 23;
    const startY = INV.y + 40;
    for (let i = 0; i < CROPS.length; i += 1) {
      const ry = startY + i * rowH;
      if (x >= INV.x + INV.w - 44 && x <= INV.x + INV.w - 12 && y >= ry + 1 && y <= ry + 21) return { kind: 'buy', index: i };
      if (x >= INV.x + 8 && x <= INV.x + INV.w - 8 && y >= ry - 2 && y <= ry + rowH - 3) return { kind: 'seed', index: i };
    }
    const boxW = 86;
    for (let i = 0; i < UPGRADES.length; i += 1) {
      const ux = ORD.x + 12 + i * (boxW + 6);
      const uy = ORD.y + 48;
      if (x >= ux && x <= ux + boxW && y >= uy && y <= uy + 32) return { kind: 'upgrade', key: UPGRADES[i].key };
    }
    const plot = plotAt(x, y);
    if (plot !== -1) return { kind: 'plot', index: plot };
    return { kind: 'none' };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, plotAt, clickTarget };
}
