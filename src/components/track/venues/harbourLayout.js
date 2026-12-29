import * as THREE from 'three'
import { COLORS, ROAD_WIDTH } from '../geometry/layout.js'
import { getTrackFrame } from '../geometry/primitives.js'

export const HARBOUR_TUNNEL_ROOF_CENTER_Y = 6.45
export const HARBOUR_TUNNEL_ROOF_HEIGHT = 0.42
export const HARBOUR_TUNNEL_ROOF_UNDERSIDE = (
  HARBOUR_TUNNEL_ROOF_CENTER_Y - HARBOUR_TUNNEL_ROOF_HEIGHT / 2
)
export const HARBOUR_TUNNEL_START_PROGRESS = 0.43
export const HARBOUR_TUNNEL_END_PROGRESS = 0.562
export const HARBOUR_TUNNEL_MAX_PANEL_SPACING = 6.5
export const HARBOUR_TUNNEL_PANEL_OVERLAP = 1.2
export const HARBOUR_TUNNEL_LIGHT_COUNT = 6
export const HARBOUR_TUNNEL_LIGHT_HEIGHT = 5.55
export const HARBOUR_TUNNEL_LINER_INNER_OFFSET = 0.758
export const HARBOUR_TUNNEL_LIGHT_FIXTURE = Object.freeze({
  centerY: HARBOUR_TUNNEL_ROOF_UNDERSIDE + 0.055,
  size: Object.freeze([1.3, 0.11, 1.05]),
})
export const HARBOUR_TUNNEL_STRUCTURAL_RIB = Object.freeze({
  centerY: HARBOUR_TUNNEL_ROOF_UNDERSIDE + 0.09,
  height: 0.18,
  depth: 0.3,
  widthInset: 1.8,
  faceOffset: 0.012,
})
export const HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET = 1.02
export const HARBOUR_TUNNEL_SIDE_WALL_WIDTH = 0.5
export const HARBOUR_WATER = Object.freeze({
  size: Object.freeze([300, 0.08, 76]),
  position: Object.freeze([20, 0.105, 121]),
})
export const HARBOUR_WATER_SURFACE_Y = (
  HARBOUR_WATER.position[1] + HARBOUR_WATER.size[1] / 2
)
export const HARBOUR_MARINA_LAYOUT = Object.freeze({
  quay: Object.freeze({
    size: Object.freeze([300, 1.1, 0.7]),
    position: Object.freeze([20, 0.55, 82]),
    panelWidth: 6,
  }),
  promenade: Object.freeze({
    minX: -130,
    maxX: 170,
    minZ: 66,
    maxZ: 81.64,
    surfaceY: 0.16,
    rows: 3,
  }),
})
export const HARBOUR_YACHT_LAYOUT = Object.freeze({
  hull: Object.freeze({
    size: Object.freeze([3.2, 0.7, 9.5]),
    centerY: 0.48,
    zOffset: 0,
  }),
  cabin: Object.freeze({
    size: Object.freeze([2.15, 1.35, 4.5]),
    centerY: 1.28,
    zOffset: -0.2,
  }),
  upper: Object.freeze({
    size: Object.freeze([1.72, 0.5, 2.8]),
    centerY: 2.08,
    zOffset: -0.45,
  }),
  mast: Object.freeze({
    radius: 0.08,
    height: 6.6,
    centerY: 4.35,
    zOffset: 0.4,
    segments: 6,
  }),
  boom: Object.freeze({
    size: Object.freeze([0.12, 0.12, 4.4]),
    centerY: 4.55,
    zOffset: 0.1,
  }),
  boats: Object.freeze(
    [-112, -82, -48, -12, 24, 61, 98, 132, 162].map((x, index) => (
      Object.freeze({
        x,
        z: 102 + (index % 3) * 13,
        yaw: index % 2 === 0 ? 0.08 : -0.12,
      })
    )),
  ),
})
export const HARBOUR_SWIMMING_POOL_PANELS = Object.freeze([
  Object.freeze({
    role: 'water',
    size: Object.freeze([8, 0.08, 19]),
    position: Object.freeze([-118, 0.195, 92]),
    topGrid: Object.freeze([2, 4]),
    color: COLORS.marinaLight,
  }),
  Object.freeze({
    role: 'deck',
    size: Object.freeze([0.6, 0.12, 20]),
    position: Object.freeze([-123, 0.215, 92]),
    topGrid: Object.freeze([1, 5]),
    color: COLORS.white,
  }),
])
export const HARBOUR_RETAINING_WALL_LAYOUT = Object.freeze({
  progresses: Object.freeze([0.045, 0.085, 0.125, 0.165, 0.205, 0.245]),
  lateralOffsetFromRoad: 4.2,
  capLateralOffsetFromRoad: 3.78,
  centerY: 2.3,
  width: 0.7,
  height: 4.6,
  length: 15,
  capCenterY: 4.52,
  capSize: Object.freeze([0.16, 0.24, 14.5]),
})

export function getHarbourTunnelLayout(curve) {
  if (!curve || typeof curve.getLength !== 'function') {
    throw new TypeError('Harbour tunnel layout requires a finite track curve')
  }
  const trackLength = curve.getLength()
  if (!Number.isFinite(trackLength) || trackLength <= 0) {
    throw new RangeError('Harbour tunnel layout requires a positive track length')
  }

  const progressSpan = HARBOUR_TUNNEL_END_PROGRESS - HARBOUR_TUNNEL_START_PROGRESS
  const tunnelArcLength = progressSpan * trackLength
  const panelCount = Math.ceil(tunnelArcLength / HARBOUR_TUNNEL_MAX_PANEL_SPACING)
  const panelSpacing = tunnelArcLength / panelCount
  const panelLength = panelSpacing * HARBOUR_TUNNEL_PANEL_OVERLAP
  const progressStep = progressSpan / panelCount
  const progresses = Array.from(
    { length: panelCount },
    (_, index) => HARBOUR_TUNNEL_START_PROGRESS + (index + 0.5) * progressStep,
  )

  return {
    progresses,
    panelCount,
    panelLength,
    panelSpacing,
    tunnelArcLength,
  }
}

export function getHarbourTunnelLightingLayout(curve, roadWidth = ROAD_WIDTH) {
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Harbour tunnel lighting requires a usable road width')
  }

  const tunnelLayout = getHarbourTunnelLayout(curve)
  const progressSpan = HARBOUR_TUNNEL_END_PROGRESS - HARBOUR_TUNNEL_START_PROGRESS
  const progressStep = progressSpan / (HARBOUR_TUNNEL_LIGHT_COUNT + 1)
  const fixtureLateral = Math.max(1.8, roadWidth / 2 - 2.05)
  const progresses = Array.from(
    { length: HARBOUR_TUNNEL_LIGHT_COUNT },
    (_, index) => HARBOUR_TUNNEL_START_PROGRESS + (index + 1) * progressStep,
  )
  const lights = progresses.map((progress, index) => {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    const lateral = (index % 2 === 0 ? -1 : 1) * fixtureLateral
    point.addScaledVector(side, lateral)
    point.y += HARBOUR_TUNNEL_LIGHT_HEIGHT
    return {
      progress,
      lateral,
      position: point.toArray(),
    }
  })

  return {
    count: lights.length,
    spacing: progressStep * curve.getLength(),
    progressStep,
    progresses,
    fixtureLateral,
    lights,
    tunnelArcLength: tunnelLayout.tunnelArcLength,
  }
}
