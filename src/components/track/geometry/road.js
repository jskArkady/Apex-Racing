import * as THREE from 'three'
import { trackLength } from '../../../utils/trackData.js'
import { ROAD_WIDTH } from './layout.js'
import { buildSweptBox, getTrackFrame, WORLD_UP } from './primitives.js'

export const ROAD_SEGMENTS = Math.ceil(trackLength / 3.5)

export const ROAD_TOP_OFFSET = 0.08
export const ROAD_ASPHALT_WORLD_TILE_SIZE = 2.4

function buildSweptSurface(curve, { samples, lateralOffset, width, yOffset }) {
  // The physics road is an open top surface. Reusing the first cross-section
  // for the closing segment keeps the start/finish seam connected without
  // exposing vertical side faces to the contact solver.
  const ringCount = samples
  const positions = new Float32Array(ringCount * 2 * 3)
  const indices = new Uint32Array(samples * 6)
  const halfWidth = width / 2
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()

  for (let i = 0; i < ringCount; i += 1) {
    getTrackFrame(curve, i / samples, point, tangent, side)
    const center = point.clone()
      .addScaledVector(side, lateralOffset)
      .addScaledVector(WORLD_UP, yOffset)
    const left = center.clone().addScaledVector(side, -halfWidth)
    const right = center.clone().addScaledVector(side, halfWidth)
    const vertexOffset = i * 6
    positions[vertexOffset] = left.x
    positions[vertexOffset + 1] = left.y
    positions[vertexOffset + 2] = left.z
    positions[vertexOffset + 3] = right.x
    positions[vertexOffset + 4] = right.y
    positions[vertexOffset + 5] = right.z
  }

  for (let i = 0; i < samples; i += 1) {
    const indexOffset = i * 6
    const current = i * 2
    const next = ((i + 1) % ringCount) * 2
    indices[indexOffset] = current
    indices[indexOffset + 1] = next
    indices[indexOffset + 2] = current + 1
    indices[indexOffset + 3] = current + 1
    indices[indexOffset + 4] = next
    indices[indexOffset + 5] = next + 1
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function createRoadGeometry(curve, samples = ROAD_SEGMENTS, roadWidth = ROAD_WIDTH) {
  // The profile remains explicit so the physical road always has real width
  // and thickness instead of relying on a zero-area extruded line.
  const profile = new THREE.Shape()
  profile.moveTo(-roadWidth / 2, ROAD_TOP_OFFSET)
  profile.lineTo(roadWidth / 2, ROAD_TOP_OFFSET)
  profile.lineTo(roadWidth / 2, -0.52)
  profile.lineTo(-roadWidth / 2, -0.52)
  profile.closePath()
  const bounds = new THREE.Box2().setFromPoints(profile.getPoints())

  const geometry = buildSweptBox(curve, {
    samples,
    lateralOffset: 0,
    width: bounds.max.x - bounds.min.x,
    height: bounds.max.y - bounds.min.y,
    bottomOffset: bounds.min.y,
  })
  // Aggregate has no direction, so project it from above in world metres. The
  // swept lap UVs stretched the grain about six times along the road and
  // squeezed a whole lap of it into the shared start/finish closing segment.
  const positions = geometry.getAttribute('position')
  const uvs = geometry.getAttribute('uv')
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    uvs.setXY(
      vertex,
      positions.getX(vertex) / ROAD_ASPHALT_WORLD_TILE_SIZE,
      positions.getZ(vertex) / ROAD_ASPHALT_WORLD_TILE_SIZE,
    )
  }
  return geometry
}

export function createRoadColliderGeometry(
  curve,
  samples = ROAD_SEGMENTS,
  roadWidth = ROAD_WIDTH,
) {
  return buildSweptSurface(curve, {
    samples,
    lateralOffset: 0,
    width: roadWidth,
    yOffset: ROAD_TOP_OFFSET,
  })
}
