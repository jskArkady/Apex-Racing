import {
  COLORS,
  PIT_BAYS,
  PIT_STRAIGHT_PROGRESS,
  START_GANTRY_PROGRESS,
} from '../geometry/layout.js'

export const TEMPLE_BANKING_LAYOUT = Object.freeze({
  progress: 0.665,
  supportCenterLateral: 12.5,
  supportCenterY: 3.2,
  supportSize: Object.freeze([1.1, 6.4, 4.6]),
  deckCenterY: 6.35,
  deckExtraWidth: 16,
  deckHeight: 0.8,
  deckLength: 7.2,
  armCenterLateral: 28,
  armCenterY: 13,
  armSize: Object.freeze([29, 0.75, 10]),
  armRoll: 0.48,
  beamCenterY: 6.82,
  beamExtraWidth: 14,
  beamHeight: 0.14,
  beamLength: 7.5,
})
export const TEMPLE_TIMING_TOWER_LAYOUT = Object.freeze({
  progress: 0.03,
  lateral: -31,
  centerY: 9,
  size: Object.freeze([7, 18, 6]),
})
export const TEMPLE_TIMING_TOWER_CAP = Object.freeze({
  centerY: 18.4,
  size: Object.freeze([8.2, 0.55, 7.2]),
  color: '#e7dfca',
})
export const TEMPLE_TIMING_TOWER_GLASS = Object.freeze({
  lateral: -27.35,
  centerY: 9.4,
  size: Object.freeze([0.28, 14.6, 4.8]),
})
export const TEMPLE_TIMING_TOWER_FLOOR_BANDS = Object.freeze(
  Array.from({ length: 5 }, (_, floor) => Object.freeze({
    progress: TEMPLE_TIMING_TOWER_LAYOUT.progress,
    lateral: -27.18,
    centerY: 3.25 + floor * 2.85,
    size: Object.freeze([0.12, 0.34, 4.2]),
    color: '#fff4df',
  })),
)
export const TEMPLE_START_GANTRY_TRIM_LAYOUT = Object.freeze(
  [COLORS.italianGreen, COLORS.white, COLORS.red].map((color, index) => (
    Object.freeze({
      progress: START_GANTRY_PROGRESS,
      lateral: -2.6 + index * 2.6,
      centerY: 7.48,
      size: Object.freeze([2.35, 0.18, 0.78]),
      color,
      surfaceOffset: 0.006,
    })
  )),
)
export const TEMPLE_PIT_BAY_TRIM_LAYOUT = Object.freeze(
  PIT_BAYS.map(bay => Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -16.42,
    centerY: 2,
    size: Object.freeze([0.12, 2.7, 3.45]),
    along: bay * 4.75,
    color: [COLORS.italianGreen, COLORS.white, COLORS.red][(bay + 6) % 3],
  })),
)
