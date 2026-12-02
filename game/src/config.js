// SUNLOAM tuning: every layout number, timing value and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Seconds of daylight in one garden day before night falls on its own. */
export const DAY_SECONDS = 80;

/** Days in each season; a year is four seasons, so 28 days. */
export const DAYS_PER_SEASON = 7;

export const SEASONS = [
  { key: 'spring', name: 'Spring', sky: ['#aee3f5', '#e8f9e3'], hill: '#8fce7e', grass: '#79c25f', accent: '#ff9ecb' },
  { key: 'summer', name: 'Summer', sky: ['#7ecbf2', '#fff3c4'], hill: '#6fb84f', grass: '#5cab45', accent: '#ffd93b' },
  { key: 'autumn', name: 'Autumn', sky: ['#f7c98b', '#fdeeda'], hill: '#c98d4b', grass: '#b98a4e', accent: '#e07a2f' },
  { key: 'winter', name: 'Winter', sky: ['#b9cfe8', '#eef4fb'], hill: '#dfe9f2', grass: '#cfdce8', accent: '#7fb2e5' },
];

/** Garden geometry: four raised beds of six plots, the panels on the right. */
export const GARDEN = {
  beds: 4,
  plotsPerBed: 6,
  x: 24,
  y: 84,
  bedW: 800,
  bedH: 118,
  bedGap: 12,
  frame: 10,
};
export const PLOT_W = (GARDEN.bedW - GARDEN.frame * 2) / GARDEN.plotsPerBed;
export const PLOT_H = GARDEN.bedH - GARDEN.frame * 2;

export const PANEL = { x: 880, w: 376, top: 84 };

export const TOP_BAR_H = 64;
export const BOTTOM_Y = 622;

export const START = { coins: 34, canCap: 6 };

export const TOOLS = [
  { key: 'seed', name: 'Seeds', hint: 'Plant the chosen seed' },
  { key: 'water', name: 'Water', hint: 'Water this plot from the can' },
  { key: 'harvest', name: 'Harvest', hint: 'Pick a ripe crop' },
  { key: 'compost', name: 'Compost', hint: 'Feed the soil (2 coins)' },
  { key: 'spray', name: 'Spray', hint: 'Clear aphids (1 coin)' },
];

export const UPGRADES = [
  { key: 'can', name: 'Big Can', blurb: 'Can holds more water', costs: [16, 30], caps: [10, 16] },
  { key: 'sprinkler', name: 'Sprinklers', blurb: 'A bed waters itself each dawn', costs: [24, 40, 55, 70] },
  { key: 'scarecrow', name: 'Scarecrow', blurb: 'Crows never steal; aphids spread slowly', costs: [20, 34] },
  { key: 'glasshouse', name: 'Glasshouse', blurb: 'Bed 4 ignores season and frost', costs: [38] },
];

export const PALETTE = {
  ink: '#2c2417',
  panel: '#fff8e7',
  panelEdge: '#8a6a3f',
  panelSoft: '#f3e7c8',
  wood: '#9a6b3f',
  woodDark: '#75502c',
  soilDry: [176, 137, 104],
  soilWet: [93, 64, 55],
  leaf: '#3e9b3a',
  leafDark: '#2c7430',
  leafLight: '#6fc24f',
  gold: '#f2b63c',
  coin: '#e9a820',
  danger: '#d64541',
  water: '#3fa7d6',
  text: '#3a2d18',
  muted: '#7a6a4d',
  white: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const TITLE_FONT = 'Georgia, "Times New Roman", serif';

/** Where the best year is kept between visits (this browser only). */
export const BEST_KEY = 'sunloam.bestYear';

/** Growth thresholds: seed, sprout, young, mature, ripe. */
export const STAGE_AT = [0.16, 0.42, 0.72, 1];
export const STAGE_NAMES = ['Seed', 'Sprout', 'Young', 'Mature', 'Ripe'];
