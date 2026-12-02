// The crop catalogue: six crops on six different schedules. Each crop loves
// some seasons and sulks in others, drinks its own amount of water, tires the
// soil by its own amount, and sells for its own price — so what to plant now,
// against what the season rewards, is the game's central choice.

export const CROPS = [
  {
    key: 'tomato', name: 'Tomato', growDays: 3, seedCost: 3, basePrice: 11,
    thirst: 1.15, soilUse: 0.30, tender: true,
    seasons: [0.85, 1.35, 0.8, 0.25], demand: [1.0, 1.3, 0.95, 0.8],
    fruit: '#e8483f', leaf: '#3e9b3a', blurb: 'Fast summer money; thirsty, hates frost.',
  },
  {
    key: 'carrot', name: 'Carrot', growDays: 2, seedCost: 2, basePrice: 7,
    thirst: 0.8, soilUse: 0.18, tender: false,
    seasons: [1.3, 1.0, 1.15, 0.7], demand: [1.2, 0.95, 1.1, 1.0],
    fruit: '#f28c28', leaf: '#57b24a', blurb: 'Quick and forgiving; the steady earner.',
  },
  {
    key: 'pumpkin', name: 'Pumpkin', growDays: 5, seedCost: 5, basePrice: 24,
    thirst: 1.0, soilUse: 0.42, tender: true,
    seasons: [0.6, 1.0, 1.4, 0.15], demand: [0.8, 0.95, 1.45, 0.7],
    fruit: '#ef7d1a', leaf: '#4a9e3f', blurb: 'Slow, hungry, and the autumn jackpot.',
  },
  {
    key: 'sunflower', name: 'Sunflower', growDays: 4, seedCost: 4, basePrice: 16,
    thirst: 0.9, soilUse: 0.24, tender: true,
    seasons: [1.05, 1.3, 0.7, 0.2], demand: [1.1, 1.25, 0.85, 0.75],
    fruit: '#ffd93b', leaf: '#4f9e3d', blurb: 'Tall summer gold; bees love it, crows too.',
  },
  {
    key: 'berry', name: 'Berry', growDays: 4, seedCost: 6, basePrice: 19,
    thirst: 1.25, soilUse: 0.34, tender: true,
    seasons: [1.25, 1.1, 0.75, 0.3], demand: [1.3, 1.05, 0.9, 0.85],
    fruit: '#7d4fa6', leaf: '#2f7d3a', blurb: 'Spring jewel; needs steady water.',
  },
  {
    key: 'wheat', name: 'Wheat', growDays: 3, seedCost: 2, basePrice: 8,
    thirst: 0.65, soilUse: 0.14, tender: false,
    seasons: [1.0, 1.15, 1.05, 0.85], demand: [0.95, 1.05, 1.1, 1.15],
    fruit: '#e8c24a', leaf: '#a8b84a', blurb: 'Hardy in every season; winter bread money.',
  },
];

/** Weather the garden can wake to, with how each kind treats the beds. */
export const WEATHERS = {
  sunny: { name: 'Sunny', growth: 1.0, dry: 1.0, rain: 0 },
  cloudy: { name: 'Cloudy', growth: 0.88, dry: 0.6, rain: 0 },
  rain: { name: 'Rain', growth: 1.12, dry: 0, rain: 1 },
  storm: { name: 'Storm', growth: 1.05, dry: 0, rain: 1 },
  frost: { name: 'Frost', growth: 0.7, dry: 0.35, rain: 0 },
};

/** Pick tomorrow's weather for a season: weights per season index. */
export function rollWeather(random, seasonIdx) {
  const table = [
    [['sunny', 0.4], ['cloudy', 0.3], ['rain', 0.25], ['storm', 0.05]],
    [['sunny', 0.55], ['cloudy', 0.2], ['rain', 0.18], ['storm', 0.07]],
    [['sunny', 0.3], ['cloudy', 0.3], ['rain', 0.3], ['storm', 0.1]],
    [['sunny', 0.25], ['cloudy', 0.3], ['rain', 0.1], ['frost', 0.35]],
  ][seasonIdx];
  let roll = random();
  for (const [key, weight] of table) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return table[table.length - 1][0];
}

/** The growth stage (0 seed .. 4 ripe) a growth fraction shows. */
export function stageOf(growth) {
  if (growth >= 1) return 4;
  if (growth >= 0.72) return 3;
  if (growth >= 0.42) return 2;
  if (growth >= 0.16) return 1;
  return 0;
}
