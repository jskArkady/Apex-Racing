import { COLORS, PIT_BAYS, PIT_STRAIGHT_PROGRESS } from '../geometry/layout.js'

export const APEX_TOWER_RING_SURFACE_VARIANTS = Object.freeze({
  ledgeTop: 0,
  underside: 1,
  paleFascia: 2,
  accentFascia: 3,
})
export const APEX_VENUE_FACADE_LAYOUT = Object.freeze({
  tower: Object.freeze({
    progress: 0.53,
    lateral: -36,
    radius: 7.25,
    centerY: 13,
    height: 25.7,
    panels: 8,
    crown: Object.freeze({
      count: 8,
      orbitRadius: 5.8,
      centerY: 28.15,
      radius: 2.45,
      height: 4.2,
      segments: 10,
      variants: Object.freeze([0, 3, 0, 3, 0, 3, 0, 3]),
    }),
    flagPole: Object.freeze({
      centerY: 31.8,
      size: Object.freeze([0.18, 6.8, 0.18]),
    }),
    flag: Object.freeze({
      lateralOffset: 1.4,
      centerY: 34.2,
      size: Object.freeze([2.8, 1.35, 0.12]),
      variant: 0,
      tint: '#d23d43',
    }),
  }),
  hospitality: Object.freeze(
    [0.12, 0.3, 0.62, 0.84].map((progress, index) => Object.freeze({
      progress,
      lateral: (index % 2 === 0 ? 1 : -1) * 30,
      size: Object.freeze([19, 3.6, 12]),
      roof: Object.freeze({
        centerY: 3.72,
        size: Object.freeze([20, 0.25, 13]),
        variant: index % 2 === 0 ? 0 : 3,
      }),
    })),
  ),
})
export const APEX_TOWER_RING_LAYOUT = Object.freeze([
  ...Array.from({ length: 8 }, (_, floor) => Object.freeze({
    kind: 'ledge',
    centerY: 2.15 + floor * 3.15,
    radius: 7.8,
    innerRadius: APEX_VENUE_FACADE_LAYOUT.tower.radius,
    height: 0.38,
    segments: 20,
    topVariant: APEX_TOWER_RING_SURFACE_VARIANTS.ledgeTop,
    undersideVariant: APEX_TOWER_RING_SURFACE_VARIANTS.underside,
    fasciaVariant: APEX_TOWER_RING_SURFACE_VARIANTS.paleFascia,
    tint: '#ffffff',
  })),
  ...Array.from({ length: 8 }, (_, floor) => Object.freeze({
    kind: 'accent',
    centerY: 3.53 + floor * 3.15,
    radius: 7.38,
    innerRadius: APEX_VENUE_FACADE_LAYOUT.tower.radius,
    height: 0.16,
    segments: 20,
    topVariant: APEX_TOWER_RING_SURFACE_VARIANTS.underside,
    undersideVariant: APEX_TOWER_RING_SURFACE_VARIANTS.underside,
    fasciaVariant: APEX_TOWER_RING_SURFACE_VARIANTS.accentFascia,
    tint: floor % 2 === 0 ? '#41d6ff' : '#d8b45c',
  })),
  Object.freeze({
    kind: 'crownCap',
    centerY: 26.3,
    radius: 8.5,
    innerRadius: 0,
    height: 0.45,
    segments: 20,
    topVariant: APEX_TOWER_RING_SURFACE_VARIANTS.ledgeTop,
    undersideVariant: APEX_TOWER_RING_SURFACE_VARIANTS.underside,
    fasciaVariant: APEX_TOWER_RING_SURFACE_VARIANTS.accentFascia,
    tint: '#8d9293',
  }),
])
export const APEX_RACE_CONTROL_LAYOUT = Object.freeze({
  progress: 0.35,
  lateralOffsetFromRoad: 15,
  centerY: 5.1,
  size: Object.freeze([5.8, 10.2, 4.4]),
  floors: 4,
})
export const APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS = Object.freeze({
  roofTop: 0,
  roofFascia: 1,
  underside: 2,
  serviceEnd: 3,
})
export const APEX_RACE_CONTROL_ROOF_LAYOUT = Object.freeze({
  capHeight: 0.18,
  edgeOverhang: 0.024,
  faceOffset: 0.012,
})
export const APEX_MARSHAL_WINDOW_SURFACE_VARIANTS = Object.freeze({
  windowGlass: 0,
  frameTrim: 1,
  underside: 2,
  serviceFascia: 3,
})
export const APEX_MARSHAL_WINDOW_SURFACE_LAYOUT = Object.freeze({
  centerY: 1.2,
  lateralFromRoad: 3.15,
  lateralOffset: -0.05,
  faceOffset: 0.012,
  size: Object.freeze([2.16, 0.18, 1.1]),
})
export const APEX_TIMING_MAST_LAYOUT = Object.freeze({
  progress: 0.69,
  lateralOffsetFromRoad: -17,
  pole: Object.freeze({
    centerY: 8.5,
    size: Object.freeze([0.3, 17, 0.3]),
  }),
  crossbars: Object.freeze([
    Object.freeze({ centerY: 17.2, size: Object.freeze([4.2, 0.25, 0.25]) }),
    Object.freeze({ centerY: 13.5, size: Object.freeze([2.5, 0.18, 0.18]) }),
  ]),
})
export const APEX_TENT_CANOPY_LAYOUT = Object.freeze(
  Array.from({ length: 9 }, (_, index) => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: 22,
    centerY: 8.2,
    radius: 5.1,
    height: 3.8,
    along: (index - 4) * 7,
    variant: index % 4,
  })),
)
export const APEX_PIT_STAFF_APPROACH_PROGRESS_OFFSET = 0.012
export const APEX_PIT_STAFF_LAYOUT = Object.freeze(
  PIT_BAYS
    .filter(bay => bay % 2 === 0)
    .flatMap((bay, bayIndex) => [-0.42, 0.42].map((offset, staffIndex) => (
      Object.freeze({
        progress: PIT_STRAIGHT_PROGRESS,
        lateral: -11.8 + offset,
        along: bay * 4.8,
        height: 1.82,
        variant: (bayIndex * 2 + staffIndex) % 4,
      })
    ))),
)
const PIT_WALL_SCREEN_ALONG = Object.freeze([-26, -19.5, -13, -6.5, 0, 6.5, 13, 19.5, 26])
export const APEX_PIT_WALL_DISPLAY_LAYOUT = Object.freeze([
  ...[-4, -2, 0, 2, 4].map(screen => Object.freeze({
    along: screen * 5.2,
    bodyLateral: -8.95,
    bodyCenterY: 1.55,
    bodySize: Object.freeze([0.14, 0.7, 1.8]),
    faceCenterY: 1.58,
    faceWidth: 1.4,
    faceHeight: 0.42,
  })),
  ...PIT_WALL_SCREEN_ALONG.map(along => Object.freeze({
    along,
    bodyLateral: -8.72,
    bodyCenterY: 0.85,
    bodySize: Object.freeze([0.16, 1.08, 1.85]),
    faceCenterY: 1.08,
    faceWidth: 1.34,
    faceHeight: 0.46,
  })),
])
export const APEX_FLOODLIGHT_LAYOUT = Object.freeze({
  progressOffset: 0.018,
  lateralOffsetFromRoad: 3.5,
  pole: Object.freeze({
    centerY: 3.7,
    size: Object.freeze([0.2, 7.4, 0.2]),
  }),
  head: Object.freeze({
    centerY: 7.25,
    size: Object.freeze([3.1, 2, 0.18]),
  }),
})
export const APEX_PIT_BAY_SERVICE_LAYOUT = Object.freeze(
  PIT_BAYS.map(bay => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -17.15,
    centerY: 1.45,
    size: Object.freeze([0.85, 2.5, 4.1]),
    along: bay * 4.8,
    color: '#ffffff',
    verticalModule: Object.freeze([0, 1]),
  })),
)
export const APEX_PIT_BAY_TRIM_LAYOUT = Object.freeze(
  PIT_BAYS.map(bay => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -17.08,
    centerY: 2.65,
    size: Object.freeze([0.16, 0.18, 4.1]),
    along: bay * 4.8,
    color: bay % 2 === 0 ? COLORS.red : COLORS.concrete,
  })),
)
export const APEX_PIT_APRON_LAYOUT = Object.freeze({
  progress: PIT_STRAIGHT_PROGRESS,
  lateral: -18,
  centerY: 0.12,
  size: Object.freeze([8.5, 0.18, 72]),
  color: COLORS.concrete,
})
export const APEX_PIT_WALL_ACCENT_LAYOUT = Object.freeze({
  progress: PIT_STRAIGHT_PROGRESS,
  lateral: -9.2,
  centerY: 1.08,
  size: Object.freeze([0.16, 0.12, 74]),
  color: COLORS.red,
})
export const APEX_PIT_SERVICE_PAD_LAYOUT = Object.freeze(
  PIT_BAYS.map(bay => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -13.2,
    centerY: 0.16,
    size: Object.freeze([1.8, 0.055, 3.1]),
    along: bay * 4.8,
    color: bay % 2 === 0 ? COLORS.sandLight : COLORS.navy,
  })),
)
export const APEX_PIT_LANE_EQUIPMENT_LAYOUT = Object.freeze(
  PIT_BAYS
    .filter(bay => bay % 2 === 0)
    .flatMap(bay => {
      const along = bay * 4.8 + 0.6
      return [
        Object.freeze({
          kind: 'pitLaneCabinet',
          progress: PIT_STRAIGHT_PROGRESS,
          lateral: -12.65,
          centerY: 0.38,
          size: Object.freeze([0.55, 0.55, 0.9]),
          along,
          color: COLORS.panel,
        }),
        Object.freeze({
          kind: 'pitLaneModule',
          progress: PIT_STRAIGHT_PROGRESS,
          lateral: -12.62,
          centerY: 0.72,
          size: Object.freeze([0.36, 0.2, 0.7]),
          along,
          color: COLORS.warm,
        }),
      ]
    }),
)
export const APEX_PIT_LANE_LIGHT_LAYOUT = Object.freeze(
  [-21, 18].map(along => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    along,
    pole: Object.freeze({
      lateral: 10.4,
      centerY: 2.35,
      size: Object.freeze([0.18, 4.7, 0.18]),
    }),
    arm: Object.freeze({
      lateral: 10.1,
      centerY: 4.62,
      size: Object.freeze([0.18, 0.18, 1.5]),
    }),
    head: Object.freeze({
      lateral: 9.8,
      centerY: 4.5,
      size: Object.freeze([0.42, 0.3, 0.48]),
    }),
  })),
)
export const APEX_PIT_GARAGE_HEADER = Object.freeze({
  progress: PIT_STRAIGHT_PROGRESS,
  lateral: -17.2,
  centerY: 5.65,
  size: Object.freeze([2.6, 0.28, 58]),
  color: '#d8b45c',
})
export const APEX_MARSHAL_POST_ROOF = Object.freeze({
  centerY: 2.42,
  size: Object.freeze([2.35, 0.25, 2.05]),
  color: COLORS.red,
})
