import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { trackLength } from '../../../utils/trackData.js'
import {
  COLORS,
  MAJOR_CORNER_PROGRESS,
  ROAD_WIDTH,
  SURFACE_LEVELS,
  VENUE_CORNER_PROGRESS,
} from './layout.js'
import { addVertexColor, getTrackFrame, getTurnSide, WORLD_UP } from './primitives.js'

export const CURB_SEGMENTS = Math.ceil(trackLength / 6)

export const CURB_CENTER_OFFSET = ROAD_WIDTH / 2 - 0.38
export const CURB_WIDTH = 0.72

export const KERB_SURFACE_VARIANTS = Object.freeze({
  ribbedTread: 0,
  smoothTread: 1,
  edgeFascia: 2,
  endService: 3,
})

// Offset kerbs travel farther around the outside of a corner than the
// centreline and less around the inside. Segment lengths are measured on each
// offset ribbon; this small overlap then hides tangent/chord approximation.
export const CURB_LENGTH_FACTOR = 1.03

function getOffsetTrackPoint(curve, progress, lateralOffset, target) {
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, progress, target, tangent, side)
  return target.addScaledVector(side, lateralOffset)
}

export function getCurbSegmentLength(curve, segmentIndex, lateralOffset) {
  const centerProgress = (segmentIndex + 0.5) / CURB_SEGMENTS
  const previous = getOffsetTrackPoint(
    curve,
    centerProgress - 1 / CURB_SEGMENTS,
    lateralOffset,
    new THREE.Vector3(),
  )
  const center = getOffsetTrackPoint(curve, centerProgress, lateralOffset, new THREE.Vector3())
  const next = getOffsetTrackPoint(
    curve,
    centerProgress + 1 / CURB_SEGMENTS,
    lateralOffset,
    new THREE.Vector3(),
  )

  return Math.max(previous.distanceTo(center), center.distanceTo(next)) * CURB_LENGTH_FACTOR
}

export function getKerbSurfaceLayout(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  const layout = []
  const palette = venue === 'temple'
    ? [COLORS.red, COLORS.white, COLORS.italianGreen]
    : [COLORS.red, COLORS.white]

  for (let index = 0; index < CURB_SEGMENTS; index += 1) {
    const color = palette[Math.floor(index / 2) % palette.length]
    const progress = (index + 0.5) / CURB_SEGMENTS
    const curbCenterOffset = roadWidth / 2 - 0.38
    for (const [sideIndex, lateral] of [-curbCenterOffset, curbCenterOffset].entries()) {
      layout.push({
        kind: 'boundary',
        progress,
        lateral,
        centerY: 0.12,
        size: [CURB_WIDTH, 0.13, getCurbSegmentLength(curve, index, lateral)],
        color,
        topVariant: (index + sideIndex) % 2 === 0
          ? KERB_SURFACE_VARIANTS.ribbedTread
          : KERB_SURFACE_VARIANTS.smoothTread,
      })
    }
  }

  const cornerProgress = VENUE_CORNER_PROGRESS[venue] ?? MAJOR_CORNER_PROGRESS
  for (const [cornerIndex, progress] of cornerProgress.entries()) {
    const turnSide = getTurnSide(curve, progress)
    const inside = turnSide * (roadWidth / 2 - 1.28)
    for (let tick = -2; tick <= 2; tick += 1) {
      const tickIndex = tick + 2
      layout.push({
        kind: 'corner',
        progress: progress + tick * 0.00065,
        lateral: inside,
        centerY: SURFACE_LEVELS.apex,
        size: [1.25, 0.035, 0.42],
        color: tick % 2 === 0 ? COLORS.red : COLORS.white,
        topVariant: (cornerIndex * 5 + tickIndex) % 2 === 0
          ? KERB_SURFACE_VARIANTS.ribbedTread
          : KERB_SURFACE_VARIANTS.smoothTread,
      })
    }

    if (venue === 'harbour' && Math.abs(progress - 0.59) < 0.03) {
      const outside = -turnSide * (roadWidth / 2 + 2.05)
      for (let stripe = -6; stripe <= 6; stripe += 1) {
        layout.push({
          kind: 'chicane',
          progress: progress + stripe * 0.001,
          lateral: outside,
          centerY: 0.035,
          size: [4.1, 0.07, 0.92],
          color: stripe % 2 === 0 ? COLORS.red : COLORS.white,
          topVariant: (stripe + 6) % 2 === 0
            ? KERB_SURFACE_VARIANTS.ribbedTread
            : KERB_SURFACE_VARIANTS.smoothTread,
        })
      }
    }
  }

  return layout
}

export function createKerbSurfaceGeometry(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  const atlasInset = 1 / 1024
  const parts = []

  const remapFace = (
    geometry,
    materialIndex,
    variant,
    { cropU = 1, cropV = 1 } = {},
  ) => {
    const column = variant % 2
    const isTopRow = variant < 2
    const moduleCenterU = column * 0.5 + 0.25
    const moduleCenterV = isTopRow ? 0.75 : 0.25
    const moduleSpanU = (0.5 - atlasInset * 2) * cropU
    const moduleSpanV = (0.5 - atlasInset * 2) * cropV
    const minU = moduleCenterU - moduleSpanU / 2
    const maxU = moduleCenterU + moduleSpanU / 2
    const minV = moduleCenterV - moduleSpanV / 2
    const maxV = moduleCenterV + moduleSpanV / 2
    const group = geometry.groups.find(entry => entry.materialIndex === materialIndex)
    const indices = geometry.getIndex().array
    const vertices = new Set(
      Array.from(indices.slice(group.start, group.start + group.count)),
    )
    const uvs = geometry.getAttribute('uv')
    for (const vertex of vertices) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
  }

  const getPhysicalCrop = (physicalU, physicalV) => {
    const maxDimension = Math.max(physicalU, physicalV)
    return {
      cropU: physicalU / maxDimension,
      cropV: physicalV / maxDimension,
    }
  }

  for (const kerb of getKerbSurfaceLayout(curve, venue, roadWidth)) {
    const [width, height, length] = kerb.size
    const geometry = new THREE.BoxGeometry(width, height, length)

    // BoxGeometry has one independent four-vertex set per face. Sample a
    // centered atlas slice on every narrow face so authored texels retain one
    // physical scale instead of stretching with each box's proportions.
    remapFace(
      geometry,
      2,
      kerb.topVariant,
      getPhysicalCrop(width, length),
    )
    remapFace(
      geometry,
      3,
      KERB_SURFACE_VARIANTS.endService,
      getPhysicalCrop(width, length),
    )
    for (const materialIndex of [0, 1]) {
      remapFace(
        geometry,
        materialIndex,
        KERB_SURFACE_VARIANTS.edgeFascia,
        getPhysicalCrop(length, height),
      )
    }
    for (const materialIndex of [4, 5]) {
      remapFace(
        geometry,
        materialIndex,
        KERB_SURFACE_VARIANTS.endService,
        getPhysicalCrop(width, height),
      )
    }

    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, kerb.progress, point, tangent, side)
    point.addScaledVector(side, kerb.lateral)
    point.y += kerb.centerY
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(point)
    geometry.applyMatrix4(matrix)
    addVertexColor(geometry, kerb.color)
    geometry.getAttribute('uv').needsUpdate = true
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Kerb surface geometry could not be merged')
  merged.name = 'shared-kerb-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
