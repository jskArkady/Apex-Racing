import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLORS, PIT_STRAIGHT_PROGRESS, ROAD_WIDTH, VENUE_CORNER_PROGRESS } from './layout.js'
import { addVertexColor, getTrackFrame, getTurnSide, WORLD_UP } from './primitives.js'

export const TEMPLE_GRAVEL_WORLD_TILE_SIZE = 1.5

function getGravelRunoffLayout(curve, venue, roadWidth = ROAD_WIDTH) {
  if (!['apex', 'temple'].includes(venue)) return Object.freeze([])
  const layout = []
  for (const [cornerIndex, progress] of VENUE_CORNER_PROGRESS[venue].entries()) {
    const turnSide = getTurnSide(curve, progress)
    const outside = -turnSide * (roadWidth / 2 + 2.05)
    for (let stripe = -6; stripe <= 6; stripe += 1) {
      layout.push(Object.freeze({
        kind: 'corner',
        cornerIndex,
        stripe,
        progress: progress + stripe * 0.001,
        lateral: outside,
        centerY: 0.035,
        size: Object.freeze([venue === 'temple' ? 5.2 : 4.1, 0.07, 0.92]),
        color: venue === 'temple' ? COLORS.gravel : COLORS.sandLight,
        texturePhaseU: cornerIndex * 0.31 + (stripe + 6) * 0.17,
        texturePhaseV: cornerIndex * 0.23,
      }))
    }
  }
  return Object.freeze(layout)
}

export function getApexGravelRunoffLayout(curve, roadWidth = ROAD_WIDTH) {
  return Object.freeze([
    ...getGravelRunoffLayout(curve, 'apex', roadWidth),
    ...getApexPitStraightRunoffLayout(roadWidth),
  ])
}

export function getTempleGravelRunoffLayout(curve, roadWidth = ROAD_WIDTH) {
  return getGravelRunoffLayout(curve, 'temple', roadWidth)
}

function createGravelRunoffGeometry(curve, layout, venue) {
  const parts = []
  const remapFace = (geometry, materialIndex, physicalU, physicalV, phaseU, phaseV) => {
    const group = geometry.groups.find(entry => entry.materialIndex === materialIndex)
    const indices = geometry.getIndex().array
    const vertices = new Set(
      Array.from(indices.slice(group.start, group.start + group.count)),
    )
    const uvs = geometry.getAttribute('uv')
    for (const vertex of vertices) {
      uvs.setXY(
        vertex,
        phaseU + uvs.getX(vertex) * physicalU / TEMPLE_GRAVEL_WORLD_TILE_SIZE,
        phaseV + uvs.getY(vertex) * physicalV / TEMPLE_GRAVEL_WORLD_TILE_SIZE,
      )
    }
  }

  for (const runoff of layout) {
    const [width, height, length] = runoff.size
    const geometry = new THREE.BoxGeometry(width, height, length)
    const phaseU = runoff.texturePhaseU
    const phaseV = runoff.texturePhaseV
    for (const materialIndex of [0, 1]) {
      remapFace(geometry, materialIndex, length, height, phaseU, phaseV)
    }
    for (const materialIndex of [2, 3]) {
      remapFace(geometry, materialIndex, width, length, phaseU, phaseV)
    }
    for (const materialIndex of [4, 5]) {
      remapFace(geometry, materialIndex, width, height, phaseU, phaseV)
    }

    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, runoff.progress, point, tangent, side)
    point.addScaledVector(side, runoff.lateral)
    point.y += runoff.centerY
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(point)
    geometry.applyMatrix4(matrix)
    addVertexColor(geometry, runoff.color)
    geometry.getAttribute('uv').needsUpdate = true
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error(`${venue} gravel runoff geometry could not be merged`)
  merged.name = `${venue}-gravel-runoff-geometry`
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createApexGravelRunoffGeometry(curve, roadWidth = ROAD_WIDTH) {
  return createGravelRunoffGeometry(
    curve,
    getApexGravelRunoffLayout(curve, roadWidth),
    'apex',
  )
}

export function createTempleGravelRunoffGeometry(curve, roadWidth = ROAD_WIDTH) {
  return createGravelRunoffGeometry(
    curve,
    getTempleGravelRunoffLayout(curve, roadWidth),
    'temple',
  )
}

export function getApexPitStraightRunoffLayout(roadWidth = ROAD_WIDTH) {
  const layout = []
  // Sakhir uses pale sand-coloured aprons with sparse green painted limits.
  for (const [sideIndex, sideSign] of [-1, 1].entries()) {
    const base = sideSign * (roadWidth / 2 + 1.65)
    const palette = [COLORS.sandLight, COLORS.sand, COLORS.runoffGreen]
    palette.forEach((color, index) => {
      layout.push(Object.freeze({
        kind: 'pitStraight',
        sideSign,
        bandIndex: index,
        progress: PIT_STRAIGHT_PROGRESS,
        lateral: base + sideSign * index * 1.02,
        centerY: 0.055,
        size: Object.freeze([0.9, 0.055, 75]),
        color,
        texturePhaseU: 3.5 + sideIndex * 0.37 + index * 0.19,
        texturePhaseV: 1.75 + sideIndex * 0.29,
      }))
    })
  }
  return Object.freeze(layout)
}
