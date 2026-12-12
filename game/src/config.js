// Starlantern Labyrinth — tuning, chapters and the night palette.
// One keeper, one lantern, three mazes under a falling-star sky: find the
// star keys, slip past the ember wisps, and open the exit gate before the
// lantern burns low. Original art, names and sound throughout.

export const VIEW = { w: 1280, h: 720 };

// The play field (left) and the keeper's chart panel (right).
export const FIELD = { x: 30, y: 96, w: 848, h: 592 };
export const PANEL = { x: 902, y: 96, w: 348, h: 592 };
export const TOPBAR = { x: 30, y: 22, w: 1220, h: 58 };

export const PALETTE = {
  ink: '#070b1d',
  skyTop: '#0a1130',
  skyBottom: '#131b42',
  panel: '#101736',
  panelEdge: '#2c3a78',
  parchment: '#f4e9c8',
  parchmentDim: '#b9b3d9',
  gold: '#ffc857',
  amber: '#ff9e45',
  lantern: '#ffd98a',
  teal: '#3fe0c5',
  cyan: '#59d7ff',
  violet: '#8b7bff',
  rose: '#ff6b9d',
  ember: '#ff7a59',
  wallFace: '#2a3468',
  wallTop: '#46539c',
  wallMoss: '#2fbf9b',
  floorA: '#18204a',
  floorB: '#141b40',
  floorLit: '#2b3568',
};

export const CHAPTERS = [
  {
    id: 1,
    name: 'Chapter I · Moonlit Garden',
    short: 'Moonlit Garden',
    cols: 17, rows: 11,
    algorithm: 'backtracker',
    braid: 0,
    keys: 1, stars: 8, wisps: 0, thorns: 0,
    parTime: 85, parSteps: 175,
    seed: 1000,
    blurb: 'Learn the lantern. One star key sleeps in the garden hedges.',
    sky: ['#0a1130', '#1a2456'],
    accent: '#3fe0c5',
  },
  {
    id: 2,
    name: 'Chapter II · Braided Nebula',
    short: 'Braided Nebula',
    cols: 21, rows: 13,
    algorithm: 'braid',
    braid: 0.45,
    keys: 1, stars: 11, wisps: 2, thorns: 5,
    parTime: 95, parSteps: 155,
    seed: 1003,
    blurb: 'Loops upon loops, and ember wisps patrol the star-dust.',
    sky: ['#120b33', '#2a1a5e'],
    accent: '#8b7bff',
  },
  {
    id: 3,
    name: 'Chapter III · Eclipse Deep',
    short: 'Eclipse Deep',
    cols: 25, rows: 15,
    algorithm: 'prim',
    braid: 0.22,
    keys: 2, stars: 14, wisps: 3, thorns: 9,
    parTime: 110, parSteps: 140,
    seed: 1004,
    blurb: 'Two keys, three wisps, and the dark between the stars.',
    sky: ['#0b0a26', '#33184d'],
    accent: '#ff6b9d',
  },
];

export const TUNING = {
  playerSpeed: 3.55,       // cells per second
  dashSpeed: 6.4,
  wispSpeed: 1.4,
  revealRadius: 2.35,      // cells the lantern truly lights
  chartRadius: 1.25,       // cells inked onto the chart as you walk
  hints: 3,
  hearts: 3,
  starScore: 100,
  keyScore: 250,
  hintSeconds: 4.5,
};
