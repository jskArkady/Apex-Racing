import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SURFACE_LEVELS, SURFACE_SEGMENTS } from './layout.js'

export const WORLD_UP = new THREE.Vector3(0, 1, 0)
const _point = new THREE.Vector3()
const _tangent = new THREE.Vector3()
const _side = new THREE.Vector3()
const _matrix = new THREE.Matrix4()
const _rotationMatrix = new THREE.Matrix4()
const _quaternion = new THREE.Quaternion()
const _scale = new THREE.Vector3(1, 1, 1)

export function getTrackFrame(curve, progress, point = _point, tangent = _tangent, side = _side) {
  curve.getPointAt(((progress % 1) + 1) % 1, point)
  curve.getTangentAt(((progress % 1) + 1) % 1, tangent).normalize()
  side.crossVectors(WORLD_UP, tangent)
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0)
  side.normalize()
  return { point, tangent, side }
}

export function buildSweptBox(curve, { samples, lateralOffset, width, height, bottomOffset }) {
  // Reuse the first cross-section for the closing segment. A duplicated final
  // ring is visually identical, but leaves coincident, disconnected boundary
  // edges in the Rapier trimesh exactly on the start/finish line.
  const ringCount = samples
  const positions = new Float32Array(ringCount * 4 * 3)
  const uvs = new Float32Array(ringCount * 4 * 2)
  const indices = []
  const halfWidth = width / 2
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()

  for (let i = 0; i < ringCount; i += 1) {
    getTrackFrame(curve, i / samples, point, tangent, side)
    const center = point.clone().addScaledVector(side, lateralOffset)
    const ring = [
      center.clone().addScaledVector(side, -halfWidth).addScaledVector(WORLD_UP, bottomOffset + height),
      center.clone().addScaledVector(side, halfWidth).addScaledVector(WORLD_UP, bottomOffset + height),
      center.clone().addScaledVector(side, -halfWidth).addScaledVector(WORLD_UP, bottomOffset),
      center.clone().addScaledVector(side, halfWidth).addScaledVector(WORLD_UP, bottomOffset),
    ]

    for (let j = 0; j < 4; j += 1) {
      const vertexOffset = (i * 4 + j) * 3
      positions[vertexOffset] = ring[j].x
      positions[vertexOffset + 1] = ring[j].y
      positions[vertexOffset + 2] = ring[j].z
      const uvOffset = (i * 4 + j) * 2
      uvs[uvOffset] = j % 2
      uvs[uvOffset + 1] = i / samples
    }
  }

  for (let i = 0; i < samples; i += 1) {
    const a = i * 4
    const b = ((i + 1) % ringCount) * 4
    indices.push(
      a, b, a + 1, a + 1, b, b + 1,
      a + 2, a + 3, b + 2, a + 3, b + 3, b + 2,
      a, a + 2, b, a + 2, b + 2, b,
      a + 1, b + 1, a + 3, a + 3, b + 1, b + 3,
    )
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function addVertexColor(geometry, color) {
  const rgb = new THREE.Color(color)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = rgb.r
    colors[i * 3 + 1] = rgb.g
    colors[i * 3 + 2] = rgb.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

function pushBox(parts, size, position, quaternion, color) {
  const geometry = new THREE.BoxGeometry(size[0], size[1], size[2])
  _matrix.compose(position, quaternion, _scale)
  geometry.applyMatrix4(_matrix)
  addVertexColor(geometry, color)
  parts.push(geometry)
}

export function pushWorldBox(parts, size, position, color, yaw = 0) {
  const quaternion = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, yaw)
  pushBox(parts, size, new THREE.Vector3(...position), quaternion, color)
}

export function pushTrackBox(parts, curve, progress, lateral, y, size, color, along = 0) {
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, progress, point, tangent, side)
  point.addScaledVector(side, lateral).addScaledVector(tangent, along)
  point.y += y
  _rotationMatrix.makeBasis(side, WORLD_UP, tangent)
  _quaternion.setFromRotationMatrix(_rotationMatrix)
  pushBox(parts, size, point, _quaternion, color)
}

function remapAtlasUvs(geometry, variant, cropU = 1, cropV = 1) {
  const atlasInset = 1 / 1024
  const column = variant % 2
  const row = Math.floor(variant / 2)
  const minU = column * 0.5 + atlasInset
  const maxU = (column + 1) * 0.5 - atlasInset
  const minV = row === 0 ? 0.5 + atlasInset : atlasInset
  const maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
  const uvs = geometry.getAttribute('uv')
  for (let vertex = 0; vertex < uvs.count; vertex += 1) {
    const u = 0.5 + (uvs.getX(vertex) - 0.5) * cropU
    const v = 0.5 + (uvs.getY(vertex) - 0.5) * cropV
    uvs.setXY(
      vertex,
      THREE.MathUtils.lerp(minU, maxU, u),
      THREE.MathUtils.lerp(minV, maxV, v),
    )
  }
  uvs.needsUpdate = true
  return geometry
}

export function buildTrackPanelGeometry(curve, layout) {
  const parts = []
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const across = new THREE.Vector3()
  const vertical = new THREE.Vector3()
  const normal = new THREE.Vector3()

  for (const panel of layout) {
    getTrackFrame(curve, panel.progress, point, tangent, side)
    point.addScaledVector(side, panel.lateral)
      .addScaledVector(tangent, panel.along)
      .addScaledVector(WORLD_UP, panel.centerY)

    // Keep the plane's winding outward and its artwork upright on both faces.
    if (panel.normalAxis === 'lateral') {
      normal.copy(side).multiplyScalar(panel.normalSign)
      across.copy(tangent).multiplyScalar(-panel.normalSign)
      vertical.copy(WORLD_UP)
    } else if (panel.normalAxis === 'along') {
      normal.copy(tangent).multiplyScalar(panel.normalSign)
      across.copy(side).multiplyScalar(panel.normalSign)
      vertical.copy(WORLD_UP)
    } else {
      normal.copy(WORLD_UP).multiplyScalar(panel.normalSign)
      across.copy(side)
      vertical.copy(tangent).multiplyScalar(-panel.normalSign)
    }
    _matrix.makeBasis(across, vertical, normal).setPosition(point)
    const geometry = new THREE.PlaneGeometry(panel.width, panel.height)
    geometry.applyMatrix4(_matrix)
    parts.push(remapAtlasUvs(geometry, panel.variant, panel.atlasCropU, panel.atlasCropV))
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function pushTrackGlowBox(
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
  const geometry = remapAtlasUvs(
    new THREE.BoxGeometry(...size),
    variant,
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

export function pushTrackGlowCylinder(
  parts,
  curve,
  progress,
  lateral,
  y,
  radius,
  height,
  color,
  variant,
  along = 0,
  segments = 10,
) {
  const geometry = remapAtlasUvs(
    new THREE.CylinderGeometry(radius, radius, height, segments),
    variant,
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

export function pushWorldGlowBox(parts, size, position, color, variant, yaw = 0) {
  const geometry = remapAtlasUvs(new THREE.BoxGeometry(...size), variant)
  const quaternion = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, yaw)
  _matrix.compose(new THREE.Vector3(...position), quaternion, _scale)
  geometry.applyMatrix4(_matrix)
  addVertexColor(geometry, color)
  parts.push(geometry)
}

export function pushTrackPrimitive(parts, curve, progress, lateral, y, geometry, color, along = 0, localRotation) {
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, progress, point, tangent, side)
  point.addScaledVector(side, lateral).addScaledVector(tangent, along)
  point.y += y
  _rotationMatrix.makeBasis(side, WORLD_UP, tangent)
  _quaternion.setFromRotationMatrix(_rotationMatrix)
  if (localRotation) _quaternion.multiply(localRotation)
  _matrix.compose(point, _quaternion, _scale)
  geometry.applyMatrix4(_matrix)
  addVertexColor(geometry, color)
  parts.push(geometry)
}

export function pushTrackCylinder(parts, curve, progress, lateral, y, radius, height, color, along = 0, segments = 10) {
  pushTrackPrimitive(
    parts,
    curve,
    progress,
    lateral,
    y,
    new THREE.CylinderGeometry(radius, radius, height, segments),
    color,
    along,
  )
}

export function pushTrackBoxBanked(parts, curve, progress, lateral, y, size, color, along, roll) {
  const localRotation = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    roll,
  )
  pushTrackPrimitive(
    parts,
    curve,
    progress,
    lateral,
    y,
    new THREE.BoxGeometry(...size),
    color,
    along,
    localRotation,
  )
}

export function buildSurfaceRibbon(curve, {
  samples = SURFACE_SEGMENTS,
  lateralOffset = 0,
  width,
  yOffset = SURFACE_LEVELS.edgeLine,
  color,
  offsetAt = () => 0,
  uvWorldScale = null,
  uvRepeat = 1,
  uvPhase = 0,
}) {
  const positions = new Float32Array((samples + 1) * 2 * 3)
  const normals = new Float32Array((samples + 1) * 2 * 3)
  const uvs = new Float32Array((samples + 1) * 2 * 2)
  const indices = new Uint32Array(samples * 6)
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const surfaceNormal = new THREE.Vector3()
  const previousCenter = new THREE.Vector3()
  let distanceAlong = 0

  for (let i = 0; i <= samples; i += 1) {
    const progress = i / samples
    getTrackFrame(curve, progress, point, tangent, side)
    const center = point.clone()
      .addScaledVector(side, lateralOffset + offsetAt(progress))
      .addScaledVector(WORLD_UP, yOffset)
    if (i > 0) distanceAlong += center.distanceTo(previousCenter)
    previousCenter.copy(center)
    surfaceNormal.crossVectors(tangent, side).normalize()

    for (let edge = 0; edge < 2; edge += 1) {
      const vertex = center.clone().addScaledVector(side, (edge - 0.5) * width)
      const positionOffset = (i * 2 + edge) * 3
      positions[positionOffset] = vertex.x
      positions[positionOffset + 1] = vertex.y
      positions[positionOffset + 2] = vertex.z
      normals[positionOffset] = surfaceNormal.x
      normals[positionOffset + 1] = surfaceNormal.y
      normals[positionOffset + 2] = surfaceNormal.z

      const uvOffset = (i * 2 + edge) * 2
      if (Number.isFinite(uvWorldScale) && uvWorldScale > 0) {
        uvs[uvOffset] = (
          edge * width / uvWorldScale + uvPhase
        ) / uvRepeat
        uvs[uvOffset + 1] = distanceAlong / uvWorldScale / uvRepeat
      } else {
        uvs[uvOffset] = edge
        uvs[uvOffset + 1] = progress
      }
    }
  }

  const setOutwardTriangle = (indexOffset, a, b, c) => {
    const aOffset = a * 3
    const bOffset = b * 3
    const cOffset = c * 3
    const abX = positions[bOffset] - positions[aOffset]
    const abY = positions[bOffset + 1] - positions[aOffset + 1]
    const abZ = positions[bOffset + 2] - positions[aOffset + 2]
    const acX = positions[cOffset] - positions[aOffset]
    const acY = positions[cOffset + 1] - positions[aOffset + 1]
    const acZ = positions[cOffset + 2] - positions[aOffset + 2]
    const crossX = abY * acZ - abZ * acY
    const crossY = abZ * acX - abX * acZ
    const crossZ = abX * acY - abY * acX
    const outward = (
      crossX * normals[aOffset]
      + crossY * normals[aOffset + 1]
      + crossZ * normals[aOffset + 2]
    ) >= 0
    indices[indexOffset] = a
    indices[indexOffset + 1] = outward ? b : c
    indices[indexOffset + 2] = outward ? c : b
  }

  for (let i = 0; i < samples; i += 1) {
    const indexOffset = i * 6
    const current = i * 2
    const next = current + 2
    setOutwardTriangle(indexOffset, current, next, current + 1)
    setOutwardTriangle(indexOffset + 3, current + 1, next, next + 1)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  return addVertexColor(geometry, color)
}

export function getTurnSide(curve, progress) {
  const before = curve.getTangentAt(((progress - 0.008) % 1 + 1) % 1).normalize()
  const after = curve.getTangentAt((progress + 0.008) % 1).normalize()
  const turn = new THREE.Vector3().crossVectors(before, after).y
  return turn === 0 ? 1 : Math.sign(turn)
}
