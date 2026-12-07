// Tuning, palette and fiction constants for Kestrel Drift.
// One clear job: every number the game balances on lives here.
export const VIEW = { width: 1280, height: 800 };

export const MISSION_SECONDS = 720; // 12:00 until the Ember Flare ends the run
export const WORLD_RADIUS = 2100;

export const SHIP = {
  accel: 270,
  turn: 3.6,
  maxSpeed: 470,
  drag: 0.1,
  brake: 2.4,
  fuelMax: 120,
  hullMax: 100,
  thrustDrain: 3.5, // fuel per second of thrust
  scanCost: 2,
  spawnOffset: 150, // distance from Beacon Station at launch
};

export const SCAN = {
  range: 430,
  cooldown: 2.5,
  pulseSeconds: 1.1,
};

export const MINING = {
  rangeExtra: 70, // beyond a body's radius
  secondsPerOre: 2.2,
  oreCredit: 25,
};

export const SURVEY_CREDIT = 150;
export const RELIC_CREDIT = 300;
export const VICTORY_BONUS = 500;
export const DOCK_RANGE = 150;
export const DOCK_SPEED = 95;
export const REFUEL_RATE = 30; // fuel per second while docked

// Six planets, each with its own look, orbit and ore. Angles are starting phases.
export const PLANET_DEFS = [
  {
    name: 'Vireo', orbit: 430, size: 44, period: 420, phase: 0.6,
    colors: ['#9fe870', '#2e7d6b', '#dff3d8'], glow: '#7ed491',
    ore: 6, blurb: 'temperate oceans, algal reefs',
  },
  {
    name: 'Cinder', orbit: 640, size: 52, period: 540, phase: 2.4,
    colors: ['#ff9a3d', '#c33d21', '#ffd9a0'], glow: '#ff7a3d',
    ore: 8, blurb: 'magma vents, basalt plains',
  },
  {
    name: 'Sable', orbit: 880, size: 40, period: 660, phase: 4.1,
    colors: ['#e8c07a', '#a8763e', '#f7e8c8'], glow: '#e0b060',
    ore: 5, blurb: 'dune seas, buried aquifers',
  },
  {
    name: 'Tide', orbit: 1150, size: 58, period: 780, phase: 1.2,
    colors: ['#5db8e8', '#1d5f9e', '#cfeeff'], glow: '#5db8e8',
    ore: 7, blurb: 'open ocean, storm cells',
  },
  {
    name: 'Frost', orbit: 1450, size: 48, period: 900, phase: 5.3,
    colors: ['#dcefff', '#7fa8d0', '#ffffff'], glow: '#a8d4f0',
    ore: 6, blurb: 'ice sheets, cryo geysers',
  },
  {
    name: 'Gale', orbit: 1750, size: 72, period: 1050, phase: 3.3,
    colors: ['#e8b8d8', '#9e6fa8', '#f7e0f0'], glow: '#d8a0c8',
    ore: 9, blurb: 'banded clouds, ring shepherds', ring: true,
  },
];

// Three relics hidden in the dark. Fly close and scan to log them.
export const RELIC_DEFS = [
  { name: 'Vesper-9 Derelict', angle: 0.9, orbit: 760, blurb: 'a silent probe, older than the Reach' },
  { name: 'Monolith of Teth', angle: 2.4, orbit: 1300, blurb: 'a black slab, warm to the scan' },
  { name: 'Comet Long Night', angle: 4.4, orbit: 980, blurb: 'a slow comet, trailing blue ice' },
];

export const STATION = { name: 'Beacon Kestrel', orbit: 560, period: 480, phase: 2.2, size: 26 };

export const BELT = { inner: 990, outer: 1080, count: 42 };

export const STAR = { name: 'Ember', radius: 110, glow: '#ffb347' };

export const COLORS = {
  ink: '#e8f0ff',
  dim: '#9fb4d8',
  amber: '#ffc857',
  cyan: '#6fd8ff',
  danger: '#ff6b5e',
  good: '#7ee787',
  panel: 'rgba(8, 16, 32, 0.72)',
  panelLine: 'rgba(140, 180, 255, 0.25)',
};
