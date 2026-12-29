import { START_FINISH_PROGRESS, trackLength } from '../../../utils/trackData.js'

export const ROAD_WIDTH = 16

export const SURFACE_SEGMENTS = Math.ceil(trackLength / 5)
export const LOW_DETAIL_SURFACE_SEGMENTS = Math.ceil(trackLength / 10)
export const INFIELD_ALBEDO_REPEAT = 70

export const START_GANTRY_PROGRESS = START_FINISH_PROGRESS
export const START_LIGHT_LATERALS = Object.freeze([-5, -2.5, 0, 2.5, 5])
export const START_LIGHT_ROW_LEVELS = Object.freeze([6.56, 6.9])
export const START_SIGNAL_BODY = Object.freeze({
  size: Object.freeze([0.68, 0.22, 0.78]),
  lensSize: 0.18,
})
export const BROADCAST_CAMERA_PROGRESS = Object.freeze([0.075, 0.285, 0.515, 0.815])

export const PIT_STRAIGHT_PROGRESS = 0.02
export const PIT_BAYS = Object.freeze([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5])

export const TRACKSIDE_OPERATIONS_BODY_LAYOUTS = Object.freeze({
  marshalPost: Object.freeze({
    centerY: 1.15,
    size: Object.freeze([2.1, 2.3, 1.8]),
  }),
  broadcastLens: Object.freeze({
    lateralOffsetFromMast: -1.68,
    centerY: 4.26,
    size: Object.freeze([0.18, 0.18, 0.22]),
  }),
  broadcastHead: Object.freeze({
    lateralOffsetFromMast: -1.4,
    centerY: 4.28,
    size: Object.freeze([0.48, 0.28, 0.42]),
  }),
  broadcastCabinet: Object.freeze({
    lateralOffsetFromMast: 0.28,
    centerY: 0.86,
    size: Object.freeze([1.28, 1.72, 1.16]),
  }),
})
export const BROADCAST_CAMERA_SUPPORT_LAYOUT = Object.freeze({
  lateralOffsetFromRoad: 6.2,
  pole: Object.freeze({
    centerY: 2.2,
    size: Object.freeze([0.18, 4.4, 0.18]),
  }),
  arm: Object.freeze({
    lateralOffsetFromMast: -0.7,
    centerY: 4.35,
    size: Object.freeze([1.55, 0.16, 0.16]),
  }),
})
export const TRACKSIDE_BARRIER_POST_LAYOUT = Object.freeze({
  count: 48,
  lateralOffsetFromRoad: 0.45,
  centerY: 0.58,
  size: Object.freeze([0.16, 1.25, 0.16]),
})
export const FLOODLIGHT_COUNT = 14

export const SURFACE_LEVELS = Object.freeze({
  tyreTrace: 0.094,
  shoulder: 0.096,
  edgeLine: 0.112,
  chevron: 0.116,
  apex: 0.126,
})
export const COLORS = {
  concrete: '#c7cac3',
  dark: '#171b1b',
  groove: '#0d1111',
  shoulder: '#343a38',
  red: '#d23d43',
  white: '#fff4df',
  lime: '#c7ff36',
  warm: '#ffd58a',
  steel: '#3e4746',
  glass: '#172629',
  seat: '#293231',
  panel: '#101716',
  runoffBlue: '#2d7fd3',
  runoffPink: '#b03f68',
  orange: '#f47b2e',
  water: '#134b68',
  waterGlow: '#41d6ff',
  forest: '#19391f',
  hedge: '#2d5c2f',
  tunnel: '#11181b',
  tunnelRib: '#596462',
  stone: '#d4d0c4',
  crowdBlue: '#55a7ff',
  crowdAmber: '#ffb44a',
  crowdRed: '#f15a55',
  crowdPale: '#d9e2dc',
  signal: '#bfff35',
  cyan: '#41d6ff',
  sand: '#c8b184',
  sandLight: '#ded0ad',
  desertRock: '#806849',
  navy: '#15243a',
  gold: '#d8b45c',
  marina: '#17677d',
  marinaLight: '#42a9bf',
  terracotta: '#b9694e',
  salmon: '#d99a82',
  cream: '#e7dfca',
  apartment: '#c8b99e',
  italianGreen: '#168447',
  runoffGreen: '#2f7c46',
  gravel: '#b9a67c',
  grass: '#376638',
  tifosi: '#d92f39',
}
export const PIT_COMPLEX_STRUCTURE_LAYOUTS = Object.freeze({
  silverstone: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    maxPanelLength: 10,
    building: Object.freeze({ lateral: -23, centerY: 3.8, size: Object.freeze([10, 7.6, 62]) }),
    roof: Object.freeze({ lateral: -23, centerY: 7.8, size: Object.freeze([11, 0.35, 64]) }),
    pitWall: null,
  }),
  apex: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    maxPanelLength: 10,
    building: Object.freeze({
      lateral: -23,
      centerY: 3.1,
      size: Object.freeze([10, 6.2, 58]),
    }),
    roof: Object.freeze({
      lateral: -23,
      centerY: 6.35,
      size: Object.freeze([11, 0.35, 60]),
    }),
    pitWall: Object.freeze({
      lateral: -9.4,
      centerY: 0.55,
      size: Object.freeze([0.28, 1.1, 74]),
      maxPanelLength: 5,
    }),
  }),
  harbour: Object.freeze({
    progress: 0.985,
    maxPanelLength: 10,
    building: Object.freeze({
      lateral: -18,
      centerY: 3.4,
      size: Object.freeze([9, 6.8, 34]),
    }),
    roof: Object.freeze({
      lateral: -17.8,
      centerY: 7,
      size: Object.freeze([10, 0.35, 35]),
    }),
    pitWall: null,
  }),
  temple: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    maxPanelLength: 10,
    building: Object.freeze({
      lateral: -22,
      centerY: 3.1,
      size: Object.freeze([10, 6.2, 58]),
    }),
    roof: Object.freeze({
      lateral: -22,
      centerY: 6.45,
      size: Object.freeze([11, 0.4, 60]),
    }),
    pitWall: null,
  }),
})
export const MEDIA_BRIDGE_PROGRESS = Object.freeze([0.245, 0.585, 0.855])
export const GANTRY_DISPLAY_LAYOUTS = Object.freeze({
  silverstone: Object.freeze([
    Object.freeze({
      progress: START_GANTRY_PROGRESS,
      centerY: 7.28,
      width: 7.2,
      height: 0.48,
      approachOffset: -0.402,
    }),
  ]),
  apex: Object.freeze([
    Object.freeze({
      progress: START_GANTRY_PROGRESS,
      centerY: 7.28,
      width: 7.2,
      height: 0.48,
      approachOffset: -0.402,
    }),
    ...MEDIA_BRIDGE_PROGRESS.map(progress => Object.freeze({
      progress,
      centerY: 5.5,
      width: 7.2,
      height: 0.54,
      approachOffset: -0.382,
    })),
  ]),
  harbour: Object.freeze([
    Object.freeze({
      progress: START_GANTRY_PROGRESS,
      centerY: 7.28,
      width: 7.2,
      height: 0.48,
      approachOffset: -0.402,
    }),
  ]),
  temple: Object.freeze([
    Object.freeze({
      progress: START_GANTRY_PROGRESS,
      centerY: 7.28,
      width: 7.2,
      height: 0.48,
      approachOffset: -0.402,
    }),
  ]),
})
export const GANTRY_ACCENT_CARRIER_LAYOUTS = Object.freeze({
  silverstone: Object.freeze(GANTRY_DISPLAY_LAYOUTS.silverstone.map(display => Object.freeze({
    progress: display.progress,
    lateral: 0,
    centerY: 7.18,
    size: Object.freeze([7.2, 0.22, 0.78]),
    color: '#84cbe8',
    surfaceOffset: 0.006,
  }))),
  apex: Object.freeze(GANTRY_DISPLAY_LAYOUTS.apex.map((display, index) => (
    Object.freeze({
      progress: display.progress,
      lateral: 0,
      centerY: index === 0 ? 7.18 : 5.52,
      size: Object.freeze(index === 0
        ? [7.2, 0.22, 0.78]
        : [7.2, 0.16, 0.72]),
      color: COLORS.gold,
      surfaceOffset: 0.006,
    })
  ))),
  harbour: Object.freeze(GANTRY_DISPLAY_LAYOUTS.harbour.map(display => (
    Object.freeze({
      progress: display.progress,
      lateral: 0,
      centerY: 7.18,
      size: Object.freeze([7.2, 0.22, 0.78]),
      color: COLORS.red,
      surfaceOffset: 0.006,
    })
  ))),
  temple: Object.freeze(GANTRY_DISPLAY_LAYOUTS.temple.map(display => (
    Object.freeze({
      progress: display.progress,
      lateral: 0,
      centerY: 7.18,
      size: Object.freeze([7.2, 0.22, 0.78]),
      color: COLORS.italianGreen,
      surfaceOffset: 0.006,
    })
  ))),
})
export const MARSHAL_POST_PROGRESS = Object.freeze([0.12, 0.31, 0.47, 0.66, 0.84])

export const MAJOR_CORNER_PROGRESS = Object.freeze([0.168, 0.504, 0.544, 0.59, 0.716, 0.906, 0.952])

export const VENUE_CORNER_PROGRESS = Object.freeze({
  silverstone: Object.freeze([0.067, 0.14, 0.17, 0.325, 0.365, 0.51, 0.655, 0.85, 0.94]),
  apex: Object.freeze([0.135, 0.255, 0.445, 0.585, 0.705, 0.805, 0.925]),
  harbour: Object.freeze([0.055, 0.234, 0.59, 0.735, 0.905]),
  temple: Object.freeze([0.19, 0.35, 0.475, 0.535, 0.695, 0.91]),
})
