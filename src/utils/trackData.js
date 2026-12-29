import * as THREE from 'three';

// Physics, rendering, AI and race logic all consume this exact centreline
// height. Keeping the value named (instead of repeating a literal in each
// subsystem) prevents a visual road and its collider from drifting apart.
export const TRACK_CENTERLINE_Y = 0;
// Rendering, lap timing and grid placement share this exact curve progress.
// Moving the painted line therefore cannot silently leave the race trigger behind.
export { START_FINISH_PROGRESS } from './raceConfig.js';

export const DEFAULT_TRACK_ID = 'apex_gp';
const TRACK_ARC_LENGTH_DIVISIONS = 4096;

// Bahrain International Circuit reference, normalized from the official F1
// circuit map. The scale stays close to the original gameplay lap length while
// preserving Sakhir's long pit straight, Turns 1-4, the Turn 8 hairpin, the
// downhill Turn 10 complex and the long return through Turns 13-15.
const BAHRAIN_DEPTH_SCALE = 0.9;
const apexGrandPrixPoints = [
  new THREE.Vector3(79, TRACK_CENTERLINE_Y, 150),       // Start / finish
  new THREE.Vector3(-50, TRACK_CENTERLINE_Y, 150),      // Main straight
  new THREE.Vector3(-175, TRACK_CENTERLINE_Y, 150),     // Turn 1 braking
  new THREE.Vector3(-187, TRACK_CENTERLINE_Y, 147),
  new THREE.Vector3(-197, TRACK_CENTERLINE_Y, 137),
  new THREE.Vector3(-200, TRACK_CENTERLINE_Y, 125),     // Turn 1
  new THREE.Vector3(-200, TRACK_CENTERLINE_Y, 110),     // Turns 2-3
  new THREE.Vector3(-200, TRACK_CENTERLINE_Y, 93),
  new THREE.Vector3(-192, TRACK_CENTERLINE_Y, -70),     // Turn 4 braking
  new THREE.Vector3(-183, TRACK_CENTERLINE_Y, -88),
  new THREE.Vector3(-168, TRACK_CENTERLINE_Y, -98),     // Turn 4
  new THREE.Vector3(-150, TRACK_CENTERLINE_Y, -100),
  new THREE.Vector3(-130, TRACK_CENTERLINE_Y, -92),
  new THREE.Vector3(-110, TRACK_CENTERLINE_Y, -75),     // Turns 5-7
  new THREE.Vector3(-20, TRACK_CENTERLINE_Y, 0),
  new THREE.Vector3(-5, TRACK_CENTERLINE_Y, 18),
  new THREE.Vector3(3, TRACK_CENTERLINE_Y, 32),         // Turn 8 hairpin
  new THREE.Vector3(2, TRACK_CENTERLINE_Y, 46),
  new THREE.Vector3(-8, TRACK_CENTERLINE_Y, 57),
  new THREE.Vector3(-24, TRACK_CENTERLINE_Y, 62),
  new THREE.Vector3(-43, TRACK_CENTERLINE_Y, 58),
  new THREE.Vector3(-63, TRACK_CENTERLINE_Y, 48),
  new THREE.Vector3(-82, TRACK_CENTERLINE_Y, 37),       // Turn 9
  new THREE.Vector3(-98, TRACK_CENTERLINE_Y, 29),
  new THREE.Vector3(-114, TRACK_CENTERLINE_Y, 31),
  new THREE.Vector3(-126, TRACK_CENTERLINE_Y, 41),
  new THREE.Vector3(-130, TRACK_CENTERLINE_Y, 53),      // Turn 10
  new THREE.Vector3(-127, TRACK_CENTERLINE_Y, 66),
  new THREE.Vector3(-119, TRACK_CENTERLINE_Y, 78),
  new THREE.Vector3(-108, TRACK_CENTERLINE_Y, 89),
  new THREE.Vector3(-94, TRACK_CENTERLINE_Y, 96),
  new THREE.Vector3(-75, TRACK_CENTERLINE_Y, 100),
  new THREE.Vector3(-30, TRACK_CENTERLINE_Y, 100),
  new THREE.Vector3(55, TRACK_CENTERLINE_Y, 100),       // Turn 11 straight
  new THREE.Vector3(75, TRACK_CENTERLINE_Y, 98),
  new THREE.Vector3(88, TRACK_CENTERLINE_Y, 88),
  new THREE.Vector3(95, TRACK_CENTERLINE_Y, 73),        // Turn 11
  new THREE.Vector3(96, TRACK_CENTERLINE_Y, 55),
  new THREE.Vector3(92, TRACK_CENTERLINE_Y, 35),
  new THREE.Vector3(84, TRACK_CENTERLINE_Y, 8),         // Turn 12
  new THREE.Vector3(70, TRACK_CENTERLINE_Y, -2),
  new THREE.Vector3(55, TRACK_CENTERLINE_Y, -10),
  new THREE.Vector3(40, TRACK_CENTERLINE_Y, -15),
  new THREE.Vector3(27, TRACK_CENTERLINE_Y, -23),
  new THREE.Vector3(18, TRACK_CENTERLINE_Y, -35),
  new THREE.Vector3(14, TRACK_CENTERLINE_Y, -50),
  new THREE.Vector3(15, TRACK_CENTERLINE_Y, -68),
  new THREE.Vector3(20, TRACK_CENTERLINE_Y, -84),       // Turn 13 approach
  new THREE.Vector3(28, TRACK_CENTERLINE_Y, -96),
  new THREE.Vector3(40, TRACK_CENTERLINE_Y, -104),
  new THREE.Vector3(55, TRACK_CENTERLINE_Y, -108),
  new THREE.Vector3(72, TRACK_CENTERLINE_Y, -106),
  new THREE.Vector3(88, TRACK_CENTERLINE_Y, -98),       // Turn 13
  new THREE.Vector3(100, TRACK_CENTERLINE_Y, -86),
  new THREE.Vector3(106, TRACK_CENTERLINE_Y, -70),
  new THREE.Vector3(109, TRACK_CENTERLINE_Y, -42),      // Back straight
  new THREE.Vector3(113, TRACK_CENTERLINE_Y, -18),
  new THREE.Vector3(119, TRACK_CENTERLINE_Y, 7),
  new THREE.Vector3(127, TRACK_CENTERLINE_Y, 32),
  new THREE.Vector3(137, TRACK_CENTERLINE_Y, 58),
  new THREE.Vector3(148, TRACK_CENTERLINE_Y, 87),
  new THREE.Vector3(158, TRACK_CENTERLINE_Y, 108),      // Turn 14
  new THREE.Vector3(164, TRACK_CENTERLINE_Y, 125),
  new THREE.Vector3(160, TRACK_CENTERLINE_Y, 139),
  new THREE.Vector3(150, TRACK_CENTERLINE_Y, 147),      // Turn 15
  new THREE.Vector3(138, TRACK_CENTERLINE_Y, 150),
  new THREE.Vector3(122, TRACK_CENTERLINE_Y, 150),      // Finish approach
].map(point => point.setZ(point.z * BAHRAIN_DEPTH_SCALE));

// Monaco reference normalized from the official 19-turn map. The ordering is
// Sainte Devote, Casino, the Grand Hotel hairpin, tunnel, Nouvelle chicane,
// Swimming Pool, Rascasse and Anthony Noghes.
const harbourStreetPoints = [
  new THREE.Vector3(-137.5, TRACK_CENTERLINE_Y, -30),
  new THREE.Vector3(-81, TRACK_CENTERLINE_Y, -75),
  new THREE.Vector3(-50, TRACK_CENTERLINE_Y, -50),
  new THREE.Vector3(22, TRACK_CENTERLINE_Y, -20),
  new THREE.Vector3(55, TRACK_CENTERLINE_Y, -2),
  new THREE.Vector3(82, TRACK_CENTERLINE_Y, -30),
  new THREE.Vector3(120, TRACK_CENTERLINE_Y, -40),
  new THREE.Vector3(155, TRACK_CENTERLINE_Y, -38),
  new THREE.Vector3(168, TRACK_CENTERLINE_Y, -20),
  new THREE.Vector3(168, TRACK_CENTERLINE_Y, 5),
  new THREE.Vector3(152, TRACK_CENTERLINE_Y, 22),
  new THREE.Vector3(125, TRACK_CENTERLINE_Y, 23),
  new THREE.Vector3(95, TRACK_CENTERLINE_Y, 44),
  new THREE.Vector3(25, TRACK_CENTERLINE_Y, 38),
  new THREE.Vector3(-5, TRACK_CENTERLINE_Y, 30),
  new THREE.Vector3(-15, TRACK_CENTERLINE_Y, 21),
  new THREE.Vector3(-75, TRACK_CENTERLINE_Y, -42),
  new THREE.Vector3(-105, TRACK_CENTERLINE_Y, -15),
  new THREE.Vector3(-105, TRACK_CENTERLINE_Y, 8),
  new THREE.Vector3(-118, TRACK_CENTERLINE_Y, 23),
  new THREE.Vector3(-125, TRACK_CENTERLINE_Y, 43),
  new THREE.Vector3(-145, TRACK_CENTERLINE_Y, 68),
  new THREE.Vector3(-175, TRACK_CENTERLINE_Y, 68),
  new THREE.Vector3(-195, TRACK_CENTERLINE_Y, 35),
];

// Monza reference normalized from the official map: Rettifilo, Curva Grande,
// Roggia, both Lesmos, Serraglio, Ascari and the long Parabolica return.
const templeSpeedwayPoints = [
  new THREE.Vector3(165, TRACK_CENTERLINE_Y, 121),
  new THREE.Vector3(55, TRACK_CENTERLINE_Y, 121),
  new THREE.Vector3(-22, TRACK_CENTERLINE_Y, 121),
  new THREE.Vector3(-42, TRACK_CENTERLINE_Y, 116),
  new THREE.Vector3(-68, TRACK_CENTERLINE_Y, 96),
  new THREE.Vector3(-105, TRACK_CENTERLINE_Y, 121),
  new THREE.Vector3(-149, TRACK_CENTERLINE_Y, 121),
  new THREE.Vector3(-187, TRACK_CENTERLINE_Y, 99),
  new THREE.Vector3(-209, TRACK_CENTERLINE_Y, 55),
  new THREE.Vector3(-231, TRACK_CENTERLINE_Y, -22),
  new THREE.Vector3(-214, TRACK_CENTERLINE_Y, -38),
  new THREE.Vector3(-205, TRACK_CENTERLINE_Y, -54),
  new THREE.Vector3(-220, TRACK_CENTERLINE_Y, -76),
  new THREE.Vector3(-245, TRACK_CENTERLINE_Y, -100),
  new THREE.Vector3(-240, TRACK_CENTERLINE_Y, -122),
  new THREE.Vector3(-193, TRACK_CENTERLINE_Y, -135),
  new THREE.Vector3(-138, TRACK_CENTERLINE_Y, -88),
  new THREE.Vector3(-28, TRACK_CENTERLINE_Y, 28),
  new THREE.Vector3(-12, TRACK_CENTERLINE_Y, 38),
  new THREE.Vector3(4, TRACK_CENTERLINE_Y, 42),
  new THREE.Vector3(20, TRACK_CENTERLINE_Y, 50),
  new THREE.Vector3(35, TRACK_CENTERLINE_Y, 55),
  new THREE.Vector3(193, TRACK_CENTERLINE_Y, 58),
  new THREE.Vector3(264, TRACK_CENTERLINE_Y, 66),
  new THREE.Vector3(275, TRACK_CENTERLINE_Y, 94),
  new THREE.Vector3(253, TRACK_CENTERLINE_Y, 121),
];

// Silverstone GP: clockwise from the Hamilton straight through Abbey, the
// Arena loop, Brooklands/Luffield, Copse, Maggotts-Becketts, Stowe and Club.
// Digitized from the official F1 map, uniformly scaled for arcade lap times.
// Arena and Vale are rounded locally to keep full-width barriers continuous.
const silverstoneGrandPrixPoints = [
  [452, 99],
  [515, 146],
  [577, 192],
  [595, 209],
  [605, 229],
  [607, 252],
  [604, 281],
  [601, 307],
  [608, 333],
  [626, 360],
  [654, 393],
  [671, 418],
  [678, 435],
  [676, 446],
  [666, 456],
  [650, 463],
  [628, 466],
  [611, 478],
  [605, 493],
  [611, 508],
  [626, 520],
  [649, 526],
  [676, 527],
  [698, 522],
  [715, 506],
  [748, 466],
  [793, 413],
  [838, 360],
  [883, 307],
  [928, 254],
  [948, 228],
  [954, 209],
  [947, 194],
  [932, 186],
  [905, 184],
  [887, 180],
  [876, 169],
  [874, 152],
  [880, 137],
  [892, 127],
  [908, 126],
  [925, 133],
  [963, 151],
  [992, 169],
  [1015, 190],
  [1031, 216],
  [1041, 247],
  [1047, 291],
  [1053, 349],
  [1060, 410],
  [1067, 453],
  [1068, 473],
  [1061, 491],
  [1048, 504],
  [1028, 513],
  [997, 524],
  [958, 536],
  [914, 545],
  [869, 549],
  [824, 552],
  [797, 557],
  [777, 567],
  [757, 578],
  [739, 580],
  [719, 575],
  [695, 566],
  [674, 562],
  [655, 564],
  [640, 571],
  [624, 585],
  [608, 592],
  [592, 594],
  [577, 589],
  [565, 579],
  [553, 562],
  [541, 542],
  [527, 526],
  [510, 515],
  [443, 480],
  [374, 444],
  [305, 408],
  [236, 372],
  [187, 344],
  [161, 325],
  [146, 306],
  [141, 290],
  [143, 273],
  [153, 256],
  [174, 243],
  [206, 225],
  [234, 205],
  [260, 181],
  [285, 157],
  [306, 138],
  [314, 121],
  [314, 104],
  [316, 87],
  [323, 72],
  [333, 58],
  [354, 48],
  [372, 46],
  [390, 54],
  [415, 71],
].map(([x, z]) => new THREE.Vector3((x - 605) * 0.62, TRACK_CENTERLINE_Y, (z - 318) * 0.62));

function createTrackPreset({
  id,
  name,
  shortName,
  inspiration,
  description,
  fidelityMarkers,
  points,
  venue,
  roadWidth = 16,
  theme = {},
  environment = {},
  reference,
}) {
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  // Complex official layouts contain both dense hairpins and long straights.
  // Three's default 200-entry arc-length cache makes getPointAt() jump several
  // metres at those density transitions, which breaks physics continuity.
  curve.arcLengthDivisions = TRACK_ARC_LENGTH_DIVISIONS;
  curve.updateArcLengths();
  const length = curve.getLength();
  const sampledPoints = curve.getSpacedPoints(512);
  const bounds = new THREE.Box3().setFromPoints(sampledPoints);

  return Object.freeze({
    id,
    name,
    shortName,
    inspiration,
    description,
    fidelityMarkers: Object.freeze([...fidelityMarkers]),
    points: Object.freeze(points),
    curve,
    length,
    venue,
    roadWidth,
    reference: Object.freeze({
      ...reference,
      keyFeatures: Object.freeze([...reference.keyFeatures]),
      sceneCues: Object.freeze([...(reference.sceneCues ?? [])]),
    }),
    theme: Object.freeze({
      groundColor: '#101913',
      roadColor: '#353a3b',
      accentColor: '#c7ff36',
      barrierColor: '#bec4be',
      ...theme,
    }),
    environment: Object.freeze({
      skyColor: '#04070d',
      fogColor: '#080d15',
      fogNear: 240,
      fogFar: 880,
      stars: true,
      ambientColor: '#8fa8d2',
      ambientIntensity: 0.48,
      hemisphereSkyColor: '#a8c3ee',
      hemisphereGroundColor: '#252018',
      hemisphereIntensity: 0.74,
      sunColor: '#dce8ff',
      sunIntensity: 2.65,
      sunPosition: Object.freeze([-80, 120, -60]),
      reflectionIntensity: 1,
      reflectionTint: '#ffffff',
      reflectionFloodlights: null,
      ...environment,
    }),
    bounds: Object.freeze({
      minX: bounds.min.x,
      maxX: bounds.max.x,
      minZ: bounds.min.z,
      maxZ: bounds.max.z,
      width: bounds.max.x - bounds.min.x,
      depth: bounds.max.z - bounds.min.z,
      centerX: (bounds.min.x + bounds.max.x) / 2,
      centerZ: (bounds.min.z + bounds.max.z) / 2,
    }),
  });
}

export const TRACK_PRESETS = Object.freeze([
  createTrackPreset({
    id: DEFAULT_TRACK_ID,
    name: 'Apex Grand Prix',
    shortName: 'Apex GP',
    inspiration: 'Bahrain International Circuit · Sakhir',
    description: 'A floodlit desert lap of long straights, technical switchbacks and heavy braking.',
    fidelityMarkers: ['desert floodlights', 'Sakhir tower', 'tent grandstands', 'Turn 8 hairpin', 'sand runoff'],
    points: apexGrandPrixPoints,
    venue: 'apex',
    roadWidth: 16,
    reference: {
      circuit: 'Bahrain International Circuit',
      source: 'https://www.formula1.com/en/information/bahrain-international-circuit.2CaIdaOTCgQ3Yfnb37NmSS',
      keyFeatures: ['15-turn silhouette', 'desert setting', 'night floodlights', 'Turn 8 hairpin', 'Sakhir tower'],
      sceneSource: 'https://www.formula1.com/en/latest/article/need-to-know-the-most-important-facts-stats-and-trivia-ahead-of-the-2025-bahrain-grand-prix.2UBRH78pLhBrYbZoChAvHZ',
      sceneCues: ['floodlight arrays', 'tiered illuminated tower', 'tent roofs', 'sand runoff', 'night contrast'],
    },
    theme: {
      groundColor: '#6f5a3d',
      roadColor: '#53524f',
      accentColor: '#d8b45c',
      barrierColor: '#d3d0c5',
    },
    environment: {
      skyColor: '#03060b',
      fogColor: '#14141a',
      fogNear: 260,
      fogFar: 940,
      stars: true,
      ambientColor: '#8497bc',
      ambientIntensity: 0.2,
      hemisphereSkyColor: '#9bb5df',
      hemisphereGroundColor: '#5a4026',
      hemisphereIntensity: 0.6,
      sunColor: '#dbe8ff',
      sunIntensity: 2.15,
      sunPosition: [-80, 120, -60],
      reflectionIntensity: 1.15,
      reflectionFloodlights: {
        count: 10,
        color: '#ffe9c8',
        intensity: 9,
        elevation: 0.5,
        width: 13,
        height: 6,
      },
    },
  }),
  createTrackPreset({
    id: 'harbour_street',
    name: 'Harbour Street',
    shortName: 'Harbour',
    inspiration: 'Circuit de Monaco · Monte Carlo',
    description: 'Armco-lined streets link Casino, the hairpin, tunnel and harbour chicanes.',
    fidelityMarkers: ['harbour water', 'tight hairpin', 'tunnel canopy', 'Nouvelle chicane', 'pastel city towers'],
    points: harbourStreetPoints,
    venue: 'harbour',
    roadWidth: 14.4,
    reference: {
      circuit: 'Circuit de Monaco',
      source: 'https://www.fia.com/system/files/decision-document/2025_monaco_event_-_circuit_map_-_monaco_2025_revised.pdf',
      keyFeatures: ['19-turn silhouette', 'Grand Hotel hairpin', 'tunnel', 'harbour', 'Swimming Pool complex'],
      sceneSource: 'https://www.formula1.com/en/latest/article/what-the-teams-said-friday-in-monaco-2025.67l8tJI399aoINXz8ag7D1',
      sceneCues: ['narrow Armco corridor', 'dense apartment facades', 'tunnel lighting', 'harbour water', 'street markings'],
    },
    theme: {
      groundColor: '#8e8b82',
      roadColor: '#5b5f63',
      accentColor: '#d52e3f',
      barrierColor: '#c8cbc7',
    },
    environment: {
      skyColor: '#7fb5dc',
      fogColor: '#b8d2df',
      fogNear: 260,
      fogFar: 900,
      stars: false,
      ambientColor: '#dbe9f1',
      ambientIntensity: 0.3,
      hemisphereSkyColor: '#d7efff',
      hemisphereGroundColor: '#796b58',
      hemisphereIntensity: 1,
      sunColor: '#fff2d4',
      sunIntensity: 3.15,
      sunPosition: [-90, 150, -40],
      reflectionIntensity: 0.6,
      // Neutralizes the saturated blue panorama so open shade is not navy.
      reflectionTint: '#ffe6c8',
    },
  }),
  createTrackPreset({
    id: 'temple_speedway',
    name: 'Temple Speedway',
    shortName: 'Temple',
    inspiration: 'Autodromo Nazionale Monza · Italy',
    description: 'Long parkland straights join Rettifilo, Lesmo, Ascari and the Parabolica.',
    fidelityMarkers: ['long straights', 'heavy-braking chicanes', 'park forest', 'Ascari complex', 'historic oval banking'],
    points: templeSpeedwayPoints,
    venue: 'temple',
    roadWidth: 15.2,
    reference: {
      circuit: 'Autodromo Nazionale Monza',
      source: 'https://www.formula1.com/en/information/italy-autodromo-nazionalemonza.FiJN1jnQlRLeHqOxIt13m',
      keyFeatures: ['11-corner silhouette', 'Rettifilo chicane', 'Lesmo pair', 'Ascari complex', 'Parabolica and old banking'],
      sceneSource: 'https://www.formula1.com/en/racing/2025/italy',
      sceneCues: ['parkland canopy', 'grass verges', 'heavy-braking chicanes', 'historic banking', 'red timing tower'],
    },
    theme: {
      groundColor: '#31502d',
      roadColor: '#5b5d5e',
      accentColor: '#cf343b',
      barrierColor: '#b9beb8',
    },
    environment: {
      skyColor: '#79add2',
      fogColor: '#a9c5d1',
      fogNear: 300,
      fogFar: 980,
      stars: false,
      ambientColor: '#d7e6e8',
      ambientIntensity: 0.28,
      hemisphereSkyColor: '#d8efff',
      hemisphereGroundColor: '#355432',
      hemisphereIntensity: 0.9,
      sunColor: '#fff1d0',
      sunIntensity: 3.0,
      sunPosition: [-110, 145, -70],
      reflectionIntensity: 0.65,
      reflectionTint: '#fff2dc',
    },
  }),
  createTrackPreset({
    id: 'silverstone_gp',
    name: 'Silverstone GP',
    shortName: 'Silverstone',
    inspiration: 'Silverstone Circuit · Great Britain',
    description: 'An open airfield circuit linking sweeping high-speed corners, the Arena loop and the Hangar straight.',
    fidelityMarkers: ['Maggotts-Becketts esses', 'Hangar straight', 'Arena loop', 'angular pit roof', 'open grass runoff'],
    points: silverstoneGrandPrixPoints,
    venue: 'silverstone',
    roadWidth: 16,
    reference: {
      circuit: 'Silverstone Circuit',
      source: 'https://www.formula1.com/en/racing/2025/great-britain',
      keyFeatures: ['18-turn silhouette', 'Arena loop', 'Copse', 'Maggotts-Becketts', 'Hangar straight'],
      sceneSource: 'https://www.formula1.com/en/latest/article/circuit-guide-everything-you-need-to-know-about-silverstone-2026.5Sl0O8g393enBWVIkjRzOr',
      sceneCues: ['open airfield', 'grass runoff', 'angular pit roof', 'low grandstands', 'overcast daylight'],
    },
    theme: {
      groundColor: '#64804c',
      roadColor: '#5b5f63',
      accentColor: '#84cbe8',
      barrierColor: '#d5dad8',
    },
    environment: {
      skyColor: '#b5c6ce',
      fogColor: '#b5c6ce',
      fogNear: 360,
      fogFar: 1150,
      stars: false,
      ambientColor: '#d5e0e6',
      ambientIntensity: 0.3,
      hemisphereSkyColor: '#d7e5ec',
      hemisphereGroundColor: '#66744c',
      hemisphereIntensity: 1,
      sunColor: '#fff5df',
      sunIntensity: 2.4,
      sunPosition: [-90, 160, -70],
      reflectionIntensity: 0.8,
    },
  }),
]);

const TRACK_PRESET_MAP = new Map(TRACK_PRESETS.map(preset => [preset.id, preset]));
const defaultTrackPreset = TRACK_PRESET_MAP.get(DEFAULT_TRACK_ID);

export function isTrackId(trackId) {
  return TRACK_PRESET_MAP.has(trackId);
}

export function getTrackPreset(trackId = DEFAULT_TRACK_ID) {
  return TRACK_PRESET_MAP.get(trackId) ?? defaultTrackPreset;
}

export const trackPoints = defaultTrackPreset.points;

// Create a closed curve shared by track generation, AI, and checkpoints
export const trackCurve = defaultTrackPreset.curve;
export const trackLength = defaultTrackPreset.length;
export const trackBounds = defaultTrackPreset.bounds;

// Get a point and tangent on the curve given a progress percentage (0 to 1)
export function getTrackPointAndTangent(progress, trackId = DEFAULT_TRACK_ID) {
  const numericProgress = Number(progress);
  if (!Number.isFinite(numericProgress)) {
    throw new RangeError('Track progress must be a finite number');
  }

  // JavaScript's remainder keeps the dividend sign, so normalize twice to
  // keep Three.js curve sampling inside its supported [0, 1) domain.
  const t = ((numericProgress % 1.0) + 1.0) % 1.0;
  const curve = getTrackPreset(trackId).curve;
  const point = curve.getPointAt(t);
  const tangent = curve.getTangentAt(t);
  return { point, tangent };
}
