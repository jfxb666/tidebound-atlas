// TIDEBOUND ATLAS — every tunable number and world placement in one place.
// World space is 3840 x 2560 px; the tide slider maps to a sea level between
// TIDE.min (low tide) and TIDE.max (high tide). Elevation is authored as
// "height above chart datum": land sits above ~0.66 so it stays dry at high
// water, causeway ridges sit near 0.43 so they surface only at low water.

export const WORLD = { w: 3840, h: 2560, cell: 8, gx: 480, gy: 320 };

export const TIDE = {
  min: 0.24,
  max: 0.66,
  lowCut: 0.40,
  highCut: 0.60,
  wade: 0.09,
  deep: 0.18,
  draft: 0.34,
  slideRate: 0.055,
};

export const PLAYER = {
  walk: 168,
  sprint: 228,
  wadeFactor: 0.52,
  boat: 236,
  boatShallow: 0.62,
  accel: 9.5,
  boatAccel: 2.7,
  boatTurn: 2.1,
};

export const PALETTE = {
  ink: '#10233b',
  night: '#0b1a2e',
  gold: '#f6c66b',
  amber: '#ffb347',
  coral: '#e8785a',
  cream: '#f6ecd8',
  teal: '#3fc3b4',
  cyan: '#7fe3df',
  deepSea: '#14345a',
  midSea: '#1f6380',
  shoal: '#58b5ad',
  paleShoal: '#8fd9c4',
  sandWet: '#c79c76',
  sand: '#e9c893',
  dune: '#b9b47a',
  grass: '#7da36a',
  grassDark: '#4f7d5e',
  moss: '#93ad72',
  rock: '#988f86',
  rockDark: '#6e6a70',
  path: '#c58d5f',
  wood: '#5b4134',
  roofCoral: '#d36f56',
  roofPlum: '#8c5a78',
  roofTeal: '#3f7f86',
};

export const START = { x: 820, y: 1975 };

// Island blobs: cx, cy, ellipse radii, peak height, region tint key.
export const ISLANDS = [
  { id: 'village', cx: 820, cy: 1930, rx: 880, ry: 590, peak: 0.885, tint: 'village' },
  { id: 'tower', cx: 2930, cy: 1230, rx: 760, ry: 560, peak: 0.905, tint: 'tower' },
  { id: 'wreck', cx: 560, cy: 650, rx: 330, ry: 290, peak: 0.815, tint: 'bay' },
  { id: 'wreckbar', cx: 980, cy: 790, rx: 240, ry: 160, peak: 0.752, tint: 'bay' },
  { id: 'mirror', cx: 1950, cy: 660, rx: 170, ry: 150, peak: 0.83, tint: 'mirror' },
  { id: 'cape', cx: 3440, cy: 2100, rx: 310, ry: 270, peak: 0.805, tint: 'cape' },
  { id: 'pierhead', cx: 1510, cy: 1730, rx: 130, ry: 120, peak: 0.79, tint: 'village' },
  { id: 'stack1', cx: 1610, cy: 1150, rx: 90, ry: 70, peak: 0.7, tint: 'tower' },
  { id: 'stack2', cx: 2270, cy: 1010, rx: 70, ry: 60, peak: 0.7, tint: 'tower' },
  { id: 'stack3', cx: 1510, cy: 470, rx: 80, ry: 62, peak: 0.68, tint: 'bay' },
  { id: 'stack4', cx: 3080, cy: 2300, rx: 60, ry: 48, peak: 0.68, tint: 'cape' },
];

export const REGIONS = [
  { id: 'village', name: '月湾渔村', en: 'MOONWAKE VILLAGE', x: 770, y: 2010, r: 480 },
  { id: 'bay', name: '沉船湾', en: 'SHIPWRECK BAY', x: 1180, y: 555, r: 660 },
  { id: 'tower', name: '高塔岛', en: 'HIGH TOWER ISLE', x: 2870, y: 1385, r: 560 },
];

export const LIGHTHOUSES = [
  {
    id: 'pierhead', name: '月湾港灯', en: 'MOONWAKE PIERHEAD LIGHT', short: 'PIERHEAD',
    x: 1510, y: 1716, region: 'village', desc: '守望着渔村港湾的小灯桩', beam: 0.4,
  },
  {
    id: 'wreck', name: '沉船湾灯', en: 'WRECKERS’ REEF LIGHT', short: 'WRECKERS’ REEF',
    x: 560, y: 600, region: 'bay', desc: '立在旧船骸旁的暗礁灯', beam: 2.1,
  },
  {
    id: 'mirror', name: '镜池灯', en: 'MIRROR LAGOON LIGHT', short: 'MIRROR LAGOON',
    x: 1945, y: 626, region: 'bay', desc: '退潮时才会浮现的环礁灯', beam: 4.0,
  },
  {
    id: 'tower', name: '高塔灯', en: 'HIGH TOWER LIGHT', short: 'HIGH TOWER',
    x: 3040, y: 1000, region: 'tower', desc: '高塔岛之巅的引航主灯', beam: 1.2, big: true,
  },
  {
    id: 'cape', name: '潮汐角灯', en: 'TIDECAPE LIGHT', short: 'TIDECAPE',
    x: 3440, y: 2080, region: 'tower', desc: '群岛东南尽头的风角灯', beam: 3.2,
  },
];

export const OIL_CANS = [
  { id: 'village', x: 905, y: 1902, label: '渔村灯油铺' },
  { id: 'wreckbar', x: 978, y: 830, label: '沉船残骸' },
  { id: 'wreckisle', x: 520, y: 730, label: '暗礁储藏点' },
  { id: 'mirror', x: 1912, y: 692, label: '镜池石台' },
  { id: 'tower', x: 2828, y: 1280, label: '高塔石屋' },
  { id: 'cape', x: 3382, y: 2152, label: '潮汐角石堆' },
];

export const SHELLS = [
  { x: 598, y: 1612, kind: 0 },
  { x: 1078, y: 2196, kind: 1 },
  { x: 1306, y: 2052, kind: 2 },
  { x: 322, y: 1300, kind: 0 },
  { x: 908, y: 766, kind: 1 },
  { x: 430, y: 862, kind: 2 },
  { x: 1582, y: 640, kind: 0 },
  { x: 1852, y: 692, kind: 1 },
  { x: 2034, y: 738, kind: 2 },
  { x: 2604, y: 1524, kind: 0 },
  { x: 2852, y: 1656, kind: 1 },
  { x: 3112, y: 1978, kind: 2 },
  { x: 3332, y: 2126, kind: 0 },
  { x: 366, y: 1836, kind: 1 },
];

// Piers: base (land), anchor (water where the skiff waits).
export const JETTIES = [
  { id: 'north', name: '渔村北栈桥', en: 'NORTH JETTY', bx: 770, by: 1590, ax: 770, ay: 1440 },
  { id: 'east', name: '渔村东栈桥', en: 'EAST JETTY', bx: 1320, by: 1935, ax: 1460, ay: 2025 },
  { id: 'wreck', name: '沉船湾栈桥', en: 'WRECK JETTY', bx: 630, by: 735, ax: 710, ay: 860 },
  { id: 'mirror', name: '镜池栈桥', en: 'MIRROR JETTY', bx: 1950, by: 712, ax: 1950, ay: 800 },
  { id: 'towerN', name: '高塔北栈桥', en: 'TOWER NORTH JETTY', bx: 2930, by: 905, ax: 2930, ay: 795 },
  { id: 'towerS', name: '高塔南栈桥', en: 'TOWER SOUTH JETTY', bx: 2890, by: 1580, ax: 2900, ay: 1665 },
  { id: 'cape', name: '潮汐角栈桥', en: 'CAPE JETTY', bx: 3440, by: 2170, ax: 3440, ay: 2300 },
];

// Low-tide walking causeways (ridges carved into the height field + amber chart lines).
export const LOW_ROUTES = [
  {
    id: 'w0', name: '港灯沙径', en: 'PIERHEAD SANDBAR',
    pts: [[1265, 1700], [1330, 1700], [1380, 1708], [1420, 1716], [1465, 1722]],
  },
  {
    id: 'w1', name: '西滩潮道', en: 'WEST TIDAL CAUSEWAY',
    pts: [[470, 1620], [392, 1470], [350, 1280], [400, 1080], [470, 900], [482, 780], [512, 700], [556, 652]],
  },
  {
    id: 'w1b', name: '残骸支径', en: 'WRECK SPUR',
    pts: [[690, 640], [790, 690], [880, 740], [930, 770]],
  },
  {
    id: 'w2', name: '东行长堤', en: 'LONG EAST CAUSEWAY',
    pts: [[1332, 1900], [1540, 1822], [1790, 1750], [2040, 1680], [2282, 1602], [2472, 1532]],
  },
  {
    id: 'w3', name: '风角沙脊', en: 'CAPE SANDRIDGE',
    pts: [[3100, 1650], [3120, 1810], [3210, 1940], [3310, 2030], [3340, 2060]],
  },
  {
    id: 'w4', name: '北岸潮道', en: 'NORTH SHORE CAUSEWAY',
    pts: [[700, 644], [900, 612], [1150, 592], [1400, 602], [1620, 640], [1780, 660], [1860, 664], [1904, 662]],
  },
];

// High-tide sailing lanes (deep channels carved into the seabed + cyan chart lines).
export const HIGH_ROUTES = [
  {
    id: 'b1', name: '西湾航线', en: 'WEST BAY LANE',
    pts: [[770, 1440], [710, 1300], [650, 1130], [650, 990], [710, 860]],
  },
  {
    id: 'b2', name: '镜池航道', en: 'MIRROR CHANNEL',
    pts: [[770, 1440], [1000, 1320], [1280, 1150], [1560, 980], [1780, 880], [1900, 860], [1950, 850], [1950, 800]],
  },
  {
    id: 'b3', name: '东湾航线', en: 'EAST BAY LANE',
    pts: [[1460, 2025], [1700, 1950], [1960, 1905], [2210, 1860], [2450, 1810], [2650, 1770], [2830, 1700], [2900, 1665]],
  },
  {
    id: 'b4', name: '南角航线', en: 'SOUTH CAPE LANE',
    pts: [[2900, 1665], [2860, 1850], [2920, 2040], [3060, 2200], [3250, 2300], [3440, 2300]],
  },
  {
    id: 'b5', name: '镜塔联络线', en: 'MIRROR–TOWER LINK',
    pts: [[1950, 800], [1950, 860], [2080, 925], [2330, 915], [2580, 860], [2790, 810], [2930, 795]],
  },
];

// Scenic landmarks shown on the chart and labelled in the world.
export const LANDMARKS = [
  { id: 'clock', name: '停摆潮汐钟', en: 'THE STOPPED TIDE CLOCK', x: 820, y: 1916, icon: 'clock' },
  { id: 'windmill', name: '海风磨坊', en: 'SEABREEZE MILL', x: 548, y: 2072, icon: 'mill' },
  { id: 'shipwreck', name: '断桅古船', en: 'THE BROKEN-MAST WRECK', x: 980, y: 786, icon: 'wreck' },
  { id: 'mirrorpool', name: '镜池环礁', en: 'MIRROR LAGOON', x: 1950, y: 910, icon: 'ring' },
  { id: 'observatory', name: '观潮石塔', en: 'TIDE-WATCH RUIN', x: 2888, y: 1092, icon: 'ruin' },
  { id: 'stones', name: '风角立石', en: 'CAPE STANDING STONES', x: 3352, y: 2200, icon: 'stones' },
];

export const SHOT_POSES = {
  causeway: {
    tide: 0.02,
    player: { mode: 'walk', x: 446, y: 980, facing: -1.95 },
    camera: { x: 668, y: 946 },
    lit: [],
    oilCarried: 1,
    oilTaken: ['village'],
    shells: [5, 1],
    elapsed: 184,
  },
  high: {
    tide: 0.94,
    player: { mode: 'boat', x: 622, y: 1086, facing: -1.62, speed: 190 },
    camera: { x: 548, y: 1004 },
    lit: ['pierhead'],
    oilCarried: 2,
    oilTaken: ['village', 'wreckbar'],
    shells: [5, 1, 0],
    elapsed: 402,
  },
  light: {
    tide: 0.74,
    player: { mode: 'walk', x: 3006, y: 1082, facing: -1.48 },
    camera: { x: 2970, y: 1030 },
    lit: ['pierhead', 'wreck', 'mirror', 'cape', 'tower'],
    oilCarried: 0,
    oilTaken: ['village', 'wreckbar', 'wreckisle', 'mirror', 'tower', 'cape'],
    shells: [0, 1, 2, 3, 4, 5, 6, 7, 10, 12],
    elapsed: 1128,
    freshLight: 'tower',
  },
  atlas: {
    tide: 0.08,
    player: { mode: 'walk', x: 820, y: 1975, facing: -0.6 },
    camera: { x: 820, y: 1975 },
    lit: ['pierhead', 'wreck', 'mirror', 'tower', 'cape'],
    oilCarried: 0,
    oilTaken: ['village', 'wreckbar', 'wreckisle', 'mirror', 'tower', 'cape'],
    shells: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
    elapsed: 1296,
    atlas: true,
  },
};
