import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getStartGridPose, START_GRID } from '../../../utils/startGrid.js'
import { START_FINISH_PROGRESS } from '../../../utils/trackData.js'
import {
  COLORS,
  LOW_DETAIL_SURFACE_SEGMENTS,
  MAJOR_CORNER_PROGRESS,
  ROAD_WIDTH,
  SURFACE_LEVELS,
  VENUE_CORNER_PROGRESS,
} from './layout.js'
import { buildSurfaceRibbon, getTurnSide, pushTrackPrimitive } from './primitives.js'

export const EDGE_LINE_OFFSET = ROAD_WIDTH / 2 - 0.92
export const EDGE_LINE_WIDTH = 0.18
export const SHOULDER_CENTER_OFFSET = ROAD_WIDTH / 2 - 1.45
export const SHOULDER_WIDTH = 0.72

export const CHEVRON_LANE_CENTERS = Object.freeze([-3.5, 3.5])
export const START_GRID_BOX = Object.freeze({
  width: 2.8,
  length: 5.2,
  lineWidth: 0.12,
  level: 0.122,
})
export const TRACK_SURFACE_WEAR_VARIANTS = Object.freeze({
  paint: 0,
  shoulderAsphalt: 1,
  rubberDeposit: 2,
  runoffCoating: 3,
})

// Opaque paint sits beside faded dust in the atlas. Every strip keeps a guard
// band so filtering and edge multisampling cannot reach its neighbour.
const WEAR_STRIP_INSET = 10 / 256

export const FINISH_LINE_LEVEL = 0.134

const GRID_SLOT_LABEL_PATTERNS = Object.freeze({
  ai_1: Object.freeze([-0.48]),
  player: Object.freeze([-0.3, 0.3]),
  ai_2: Object.freeze([-0.48, 0, 0.48]),
  ai_3: Object.freeze([-0.6, -0.2, 0.2, 0.6]),
})

// These markers sit on straights immediately after complex corner groups.
// Keeping the list explicit makes their direction and spacing easy to audit.
export const DIRECTION_MARKER_PROGRESS = Object.freeze([
  0.035,
  0.105,
  0.205,
  0.35,
  0.48,
  0.61,
  0.89,
  0.98,
])
export const SECTOR_LANDMARK_PROGRESS = Object.freeze([1 / 3, 2 / 3])

export function getSurfaceWearStripBounds(variant) {
  return {
    minU: variant * 0.25 + WEAR_STRIP_INSET,
    maxU: (variant + 1) * 0.25 - WEAR_STRIP_INSET,
  }
}

function remapSurfaceWearRibbon(geometry, variant) {
  const { minU, maxU } = getSurfaceWearStripBounds(variant)
  const uvs = geometry.getAttribute('uv')
  for (let vertex = 0; vertex < uvs.count; vertex += 1) {
    uvs.setX(
      vertex,
      THREE.MathUtils.lerp(minU, maxU, vertex % 2),
    )
  }
  uvs.needsUpdate = true
  return geometry
}

function remapSurfaceWearBox(geometry, variant, size) {
  const { minU, maxU } = getSurfaceWearStripBounds(variant)
  const [width, height, length] = size
  const faceDimensions = [
    [length, height],
    [length, height],
    [width, length],
    [width, length],
    [width, height],
    [width, height],
  ]
  const indices = geometry.getIndex()
  const uvs = geometry.getAttribute('uv')

  for (const group of geometry.groups) {
    const [physicalU, physicalV] = faceDimensions[group.materialIndex]
    const vertices = new Set()
    for (let offset = group.start; offset < group.start + group.count; offset += 1) {
      vertices.add(indices.getX(offset))
    }
    const shortSpan = Math.max(Math.min(physicalU, physicalV), 0.12)
    const longSpan = Math.max(physicalU, physicalV)
    const repeatV = Math.max(longSpan / (shortSpan * 4), 0.25)
    const rotate = physicalU > physicalV
    for (const vertex of vertices) {
      const rawU = uvs.getX(vertex)
      const rawV = uvs.getY(vertex)
      const sourceU = rotate ? rawV : rawU
      const sourceV = (rotate ? rawU : rawV) * repeatV
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, sourceU),
        sourceV,
      )
    }
  }
  uvs.needsUpdate = true
  return geometry
}

function pushTrackSurfaceWearBox(
  parts,
  curve,
  progress,
  lateral,
  y,
  size,
  color,
  variant,
  along = 0,
) {
  const geometry = remapSurfaceWearBox(
    new THREE.BoxGeometry(...size),
    variant,
    size,
  )
  pushTrackPrimitive(
    parts,
    curve,
    progress,
    lateral,
    y,
    geometry,
    color,
    along,
  )
}

function addSurfaceGuides(parts, curve, roadWidth = ROAD_WIDTH) {
  const shoulderCenterOffset = roadWidth / 2 - 1.45
  const edgeLineOffset = roadWidth / 2 - 0.92
  // A broad, low-contrast shoulder on each side makes the full driving width
  // legible. Its generated aggregate keeps the strip related to the road.
  for (const lateralOffset of [-shoulderCenterOffset, shoulderCenterOffset]) {
    parts.push(remapSurfaceWearRibbon(buildSurfaceRibbon(curve, {
      samples: LOW_DETAIL_SURFACE_SEGMENTS,
      lateralOffset,
      width: SHOULDER_WIDTH,
      yOffset: SURFACE_LEVELS.shoulder,
      color: '#d7d7d2',
      uvWorldScale: 2.88,
    }), TRACK_SURFACE_WEAR_VARIANTS.shoulderAsphalt))
  }

  // Thin continuous paint reads more cleanly than hundreds of separate boxes.
  for (const lateralOffset of [-edgeLineOffset, edgeLineOffset]) {
    parts.push(remapSurfaceWearRibbon(buildSurfaceRibbon(curve, {
      lateralOffset,
      width: EDGE_LINE_WIDTH,
      color: COLORS.white,
      uvWorldScale: 2.4,
    }), TRACK_SURFACE_WEAR_VARIANTS.paint))
  }

  // Twin tyre traces imply use across the road without creating a false
  // centre-line that could make normal lateral movement look off-course.
  for (const lateralOffset of [-1.45, 1.45]) {
    parts.push(remapSurfaceWearRibbon(buildSurfaceRibbon(curve, {
      samples: LOW_DETAIL_SURFACE_SEGMENTS,
      lateralOffset,
      width: 0.42,
      yOffset: SURFACE_LEVELS.tyreTrace,
      color: '#959a98',
      offsetAt: progress => Math.sin(progress * Math.PI * 10) * 0.24,
      uvWorldScale: 3.6,
    }), TRACK_SURFACE_WEAR_VARIANTS.rubberDeposit))
  }
}

function addCornerReadability(parts, curve, venue, roadWidth = ROAD_WIDTH) {
  const cornerProgress = VENUE_CORNER_PROGRESS[venue] ?? MAJOR_CORNER_PROGRESS
  for (const progress of cornerProgress) {
    const turnSide = getTurnSide(curve, progress)
    const outside = -turnSide * (roadWidth / 2 + 2.05)

    if (venue === 'apex' || venue === 'temple' || venue === 'silverstone') {
      pushTrackSurfaceWearBox(
        parts,
        curve,
        progress,
        outside + turnSide * 2.15,
        0.085,
        [0.65, 0.04, 12],
        venue === 'temple' ? COLORS.italianGreen : COLORS.runoffGreen,
        TRACK_SURFACE_WEAR_VARIANTS.runoffCoating,
      )
    }

    // Paired rubber marks tell the driver where heavy braking begins.
    for (const lateral of [-0.78, 0.78]) {
      pushTrackSurfaceWearBox(
        parts,
        curve,
        progress - 0.018,
        lateral,
        0.114,
        [0.34, 0.022, 8],
        '#959a98',
        TRACK_SURFACE_WEAR_VARIANTS.rubberDeposit,
      )
    }
  }
}

function addFinishStripe(parts, curve, roadWidth = ROAD_WIDTH) {
  const gridColumns = 16
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < gridColumns; column += 1) {
      const lateral = -roadWidth / 2 + (column + 0.5) * (roadWidth / gridColumns)
      const color = (row + column) % 2 === 0 ? COLORS.white : COLORS.dark
      pushTrackSurfaceWearBox(
        parts,
        curve,
        START_FINISH_PROGRESS,
        lateral,
        FINISH_LINE_LEVEL,
        [roadWidth / gridColumns, 0.025, 0.8],
        color,
        TRACK_SURFACE_WEAR_VARIANTS.paint,
        row * 0.8 - 0.4,
      )
    }
  }
}

function addStartGridMarkings(parts, curve) {
  // Paint the exact shared physics grid instead of maintaining a second set
  // of approximate world-space boxes. The player's slot gets one lime edge,
  // enough to orient the chase camera without adding road clutter.
  const gridTrackLength = curve.getLength()
  const halfGridWidth = START_GRID_BOX.width / 2
  const halfGridLength = START_GRID_BOX.length / 2
  for (const racerId of Object.keys(START_GRID.single)) {
    const pose = getStartGridPose(racerId, 'single', curve, gridTrackLength)
    const frontColor = racerId === 'player' ? COLORS.lime : COLORS.white
    for (const along of [-halfGridLength, halfGridLength]) {
      pushTrackSurfaceWearBox(
        parts,
        curve,
        pose.progress,
        pose.lateralOffset,
        START_GRID_BOX.level,
        [START_GRID_BOX.width, 0.025, START_GRID_BOX.lineWidth],
        along === halfGridLength ? frontColor : COLORS.white,
        TRACK_SURFACE_WEAR_VARIANTS.paint,
        along,
      )
    }
    for (const side of [-1, 1]) {
      pushTrackSurfaceWearBox(
        parts,
        curve,
        pose.progress,
        pose.lateralOffset + side * halfGridWidth,
        START_GRID_BOX.level,
        [START_GRID_BOX.lineWidth, 0.025, START_GRID_BOX.length],
        COLORS.white,
        TRACK_SURFACE_WEAR_VARIANTS.paint,
      )
    }
    for (const mark of GRID_SLOT_LABEL_PATTERNS[racerId] ?? []) {
      pushTrackSurfaceWearBox(
        parts,
        curve,
        pose.progress,
        pose.lateralOffset + mark,
        START_GRID_BOX.level + 0.008,
        [0.16, 0.024, 0.78],
        racerId === 'player' ? COLORS.lime : COLORS.warm,
        TRACK_SURFACE_WEAR_VARIANTS.paint,
        -0.82,
      )
    }
  }
}

export function createTrackSurfaceWearGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  if (!curve || typeof curve.getLength !== 'function') {
    throw new TypeError('Track surface-wear graphics require a finite curve')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Track surface-wear graphics require a usable road width')
  }

  const parts = []
  addSurfaceGuides(parts, curve, roadWidth)
  addCornerReadability(parts, curve, venue, roadWidth)
  addFinishStripe(parts, curve, roadWidth)
  addStartGridMarkings(parts, curve)
  const pitExitColor = venue === 'temple'
    ? COLORS.italianGreen
    : venue === 'harbour' ? COLORS.white : COLORS.runoffGreen
  pushTrackSurfaceWearBox(
    parts,
    curve,
    0.055,
    -roadWidth / 2 + 1.25,
    0.11,
    [0.12, 0.03, 18],
    pitExitColor,
    TRACK_SURFACE_WEAR_VARIANTS.paint,
  )

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Track surface-wear geometry could not be merged')
  merged.name = 'track-surface-wear-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
