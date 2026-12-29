import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { trackLength } from '../../../utils/trackData.js'
import { COLORS, ROAD_WIDTH } from './layout.js'
import { addVertexColor, buildSweptBox, getTrackFrame, WORLD_UP } from './primitives.js'
import { HARBOUR_RETAINING_WALL_LAYOUT } from '../venues/harbourLayout.js'

export const BARRIER_SEGMENTS = Math.ceil(trackLength / 4.25)
export const BARRIER_GRAPHICS_BOTTOM_OFFSET = 0.02
export const BARRIER_GRAPHICS_HEIGHT = 1.32
export const CATCH_FENCE_TEXTURE_WORLD_WIDTH = 3.2

export const BARRIER_STRUCTURAL_SURFACE_VARIANTS = Object.freeze({
  concreteCap: 0,
  concreteOuter: 1,
  steelCap: 2,
  steelOuter: 3,
})

export function createBarrierGeometry(curve, samples = BARRIER_SEGMENTS, roadWidth = ROAD_WIDTH) {
  const profile = new THREE.Shape()
  profile.moveTo(-0.25, -0.1)
  profile.lineTo(0.25, -0.1)
  profile.lineTo(0.25, 1.35)
  profile.lineTo(-0.25, 1.35)
  profile.closePath()
  const bounds = new THREE.Box2().setFromPoints(profile.getPoints())
  const offset = roadWidth / 2 + (bounds.max.x - bounds.min.x) / 2
  const options = {
    samples,
    width: bounds.max.x - bounds.min.x,
    height: bounds.max.y - bounds.min.y,
    bottomOffset: bounds.min.y,
  }
  const left = buildSweptBox(curve, { ...options, lateralOffset: -offset })
  const right = buildSweptBox(curve, { ...options, lateralOffset: offset })
  const geometry = mergeGeometries([left, right])
  left.dispose()
  right.dispose()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function createBarrierGraphicsGeometry(
  curve,
  samples = BARRIER_SEGMENTS,
  roadWidth = ROAD_WIDTH,
) {
  if (!curve || typeof curve.getLength !== 'function') {
    throw new TypeError('Barrier graphics require a finite track curve')
  }
  if (!Number.isInteger(samples) || samples < 3) {
    throw new RangeError('Barrier graphics require at least three samples')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Barrier graphics require a usable road width')
  }

  const length = curve.getLength()
  if (!Number.isFinite(length) || length <= 0) {
    throw new RangeError('Barrier graphics require a positive track length')
  }

  const panelCount = samples
  const faceInset = 0.008
  const atlasInset = 1 / 1024
  const parts = []

  for (let panelIndex = 0; panelIndex < panelCount; panelIndex += 1) {
    const startProgress = panelIndex / panelCount
    const endProgress = (panelIndex + 1) / panelCount
    for (const sideSign of [-1, 1]) {
      const start = new THREE.Vector3()
      const startTangent = new THREE.Vector3()
      const startSide = new THREE.Vector3()
      const end = new THREE.Vector3()
      const endTangent = new THREE.Vector3()
      const endSide = new THREE.Vector3()
      getTrackFrame(curve, startProgress, start, startTangent, startSide)
      getTrackFrame(curve, endProgress, end, endTangent, endSide)
      const lateral = sideSign * (roadWidth / 2 - faceInset)
      start.addScaledVector(startSide, lateral)
      end.addScaledVector(endSide, lateral)

      const startBottom = start.clone().addScaledVector(
        WORLD_UP,
        BARRIER_GRAPHICS_BOTTOM_OFFSET,
      )
      const endBottom = end.clone().addScaledVector(
        WORLD_UP,
        BARRIER_GRAPHICS_BOTTOM_OFFSET,
      )
      const startTop = startBottom.clone().addScaledVector(
        WORLD_UP,
        BARRIER_GRAPHICS_HEIGHT,
      )
      const endTop = endBottom.clone().addScaledVector(
        WORLD_UP,
        BARRIER_GRAPHICS_HEIGHT,
      )
      // Reversing the horizontal order on the left wall keeps both faces
      // pointed toward the racing line. Endpoints are shared exactly with the
      // next panel, preventing gaps on the outside of tight corners.
      const [topLeft, topRight, bottomLeft, bottomRight] = sideSign > 0
        ? [startTop, endTop, startBottom, endBottom]
        : [endTop, startTop, endBottom, startBottom]
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([
        topLeft.x, topLeft.y, topLeft.z,
        topRight.x, topRight.y, topRight.z,
        bottomLeft.x, bottomLeft.y, bottomLeft.z,
        bottomRight.x, bottomRight.y, bottomRight.z,
      ], 3))
      geometry.setIndex([0, 2, 1, 2, 3, 1])

      // Alternate both atlas halves and phase-shift the opposite wall so a
      // chase camera never sees a mechanically mirrored pair.
      const variant = (panelIndex + (sideSign > 0 ? 0 : 1)) % 2
      const moduleMin = variant * 0.5 + atlasInset
      const moduleMax = (variant + 1) * 0.5 - atlasInset
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute([
        moduleMin, 1 - atlasInset,
        moduleMax, 1 - atlasInset,
        moduleMin, atlasInset,
        moduleMax, atlasInset,
      ], 2))
      geometry.computeVertexNormals()
      parts.push(geometry)
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createBarrierStructuralSurfaceGeometry(
  curve,
  venue = 'apex',
  samples = BARRIER_SEGMENTS,
  roadWidth = ROAD_WIDTH,
) {
  if (!curve || typeof curve.getLength !== 'function') {
    throw new TypeError('Barrier structural surfaces require a finite track curve')
  }
  if (!Number.isInteger(samples) || samples < 3) {
    throw new RangeError('Barrier structural surfaces require at least three samples')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Barrier structural surfaces require a usable road width')
  }

  const length = curve.getLength()
  if (!Number.isFinite(length) || length <= 0) {
    throw new RangeError('Barrier structural surfaces require a positive track length')
  }

  const atlasInset = 1 / 1024
  const faceOffset = 0.008
  const barrierWidth = 0.5
  const topY = 1.35 + faceOffset
  const outerBottomY = BARRIER_GRAPHICS_BOTTOM_OFFSET
  const outerTopY = 1.35 - faceOffset
  const parts = []
  const topVariant = venue === 'apex'
    ? BARRIER_STRUCTURAL_SURFACE_VARIANTS.concreteCap
    : BARRIER_STRUCTURAL_SURFACE_VARIANTS.steelCap
  const outerVariant = venue === 'apex'
    ? BARRIER_STRUCTURAL_SURFACE_VARIANTS.concreteOuter
    : BARRIER_STRUCTURAL_SURFACE_VARIANTS.steelOuter

  const createMappedQuad = ({
    vertices,
    variant,
    physicalU,
    physicalV,
    color = '#ffffff',
  }) => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(vertices.flatMap(vertex => vertex.toArray()), 3),
    )
    geometry.setIndex([0, 2, 1, 2, 3, 1])

    const column = variant % 2
    const row = Math.floor(variant / 2)
    const moduleMinU = column * 0.5 + atlasInset
    const moduleMaxU = (column + 1) * 0.5 - atlasInset
    const moduleMinV = row === 0 ? 0.5 + atlasInset : atlasInset
    const moduleMaxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
    const maxDimension = Math.max(physicalU, physicalV)
    const cropU = physicalU / maxDimension
    const cropV = physicalV / maxDimension
    const centerU = (moduleMinU + moduleMaxU) / 2
    const centerV = (moduleMinV + moduleMaxV) / 2
    const spanU = (moduleMaxU - moduleMinU) * cropU
    const spanV = (moduleMaxV - moduleMinV) * cropV
    const minU = centerU - spanU / 2
    const maxU = centerU + spanU / 2
    const minV = centerV - spanV / 2
    const maxV = centerV + spanV / 2
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([
      minU, minV,
      maxU, minV,
      minU, maxV,
      maxU, maxV,
    ], 2))
    geometry.computeVertexNormals()
    addVertexColor(geometry, color)
    parts.push(geometry)
  }

  const addMappedBox = ({ progress, lateral, centerY, size, color }) => {
    const [boxWidth, boxHeight, boxLength] = size
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    const center = point.clone()
      .addScaledVector(side, lateral)
      .addScaledVector(WORLD_UP, centerY)
    const halfWidth = boxWidth / 2
    const halfHeight = boxHeight / 2
    const halfLength = boxLength / 2
    const concreteOuter = BARRIER_STRUCTURAL_SURFACE_VARIANTS.concreteOuter

    for (const sideSign of [-1, 1]) {
      const normal = side.clone().multiplyScalar(sideSign)
      const faceCenter = center.clone().addScaledVector(normal, halfWidth)
      const across = tangent.clone().multiplyScalar(sideSign)
      createMappedQuad({
        vertices: [
          faceCenter.clone().addScaledVector(across, -halfLength).addScaledVector(WORLD_UP, -halfHeight),
          faceCenter.clone().addScaledVector(across, halfLength).addScaledVector(WORLD_UP, -halfHeight),
          faceCenter.clone().addScaledVector(across, -halfLength).addScaledVector(WORLD_UP, halfHeight),
          faceCenter.clone().addScaledVector(across, halfLength).addScaledVector(WORLD_UP, halfHeight),
        ],
        variant: concreteOuter,
        physicalU: boxLength,
        physicalV: boxHeight,
        color,
      })
    }
    for (const endSign of [-1, 1]) {
      const normal = tangent.clone().multiplyScalar(endSign)
      const faceCenter = center.clone().addScaledVector(normal, halfLength)
      const across = side.clone().multiplyScalar(-endSign)
      createMappedQuad({
        vertices: [
          faceCenter.clone().addScaledVector(across, -halfWidth).addScaledVector(WORLD_UP, -halfHeight),
          faceCenter.clone().addScaledVector(across, halfWidth).addScaledVector(WORLD_UP, -halfHeight),
          faceCenter.clone().addScaledVector(across, -halfWidth).addScaledVector(WORLD_UP, halfHeight),
          faceCenter.clone().addScaledVector(across, halfWidth).addScaledVector(WORLD_UP, halfHeight),
        ],
        variant: concreteOuter,
        physicalU: boxWidth,
        physicalV: boxHeight,
        color,
      })
    }
    for (const verticalSign of [-1, 1]) {
      const normal = WORLD_UP.clone().multiplyScalar(verticalSign)
      const faceCenter = center.clone().addScaledVector(normal, halfHeight)
      const vertical = tangent.clone().multiplyScalar(verticalSign)
      createMappedQuad({
        vertices: [
          faceCenter.clone().addScaledVector(side, -halfWidth).addScaledVector(vertical, -halfLength),
          faceCenter.clone().addScaledVector(side, halfWidth).addScaledVector(vertical, -halfLength),
          faceCenter.clone().addScaledVector(side, -halfWidth).addScaledVector(vertical, halfLength),
          faceCenter.clone().addScaledVector(side, halfWidth).addScaledVector(vertical, halfLength),
        ],
        variant: verticalSign > 0
          ? BARRIER_STRUCTURAL_SURFACE_VARIANTS.concreteCap
          : concreteOuter,
        physicalU: boxWidth,
        physicalV: boxLength,
        color,
      })
    }
  }

  for (let panelIndex = 0; panelIndex < samples; panelIndex += 1) {
    const startProgress = panelIndex / samples
    const endProgress = (panelIndex + 1) / samples
    const start = new THREE.Vector3()
    const startTangent = new THREE.Vector3()
    const startSide = new THREE.Vector3()
    const end = new THREE.Vector3()
    const endTangent = new THREE.Vector3()
    const endSide = new THREE.Vector3()
    getTrackFrame(curve, startProgress, start, startTangent, startSide)
    getTrackFrame(curve, endProgress, end, endTangent, endSide)
    const panelLength = start.distanceTo(end)

    for (const sideSign of [-1, 1]) {
      const innerLateral = sideSign * roadWidth / 2
      const outerLateral = sideSign * (roadWidth / 2 + barrierWidth)
      const startInner = start.clone()
        .addScaledVector(startSide, innerLateral)
        .setY(topY)
      const startOuter = start.clone()
        .addScaledVector(startSide, outerLateral)
        .setY(topY)
      const endInner = end.clone()
        .addScaledVector(endSide, innerLateral)
        .setY(topY)
      const endOuter = end.clone()
        .addScaledVector(endSide, outerLateral)
        .setY(topY)
      createMappedQuad({
        vertices: sideSign > 0
          ? [startInner, startOuter, endInner, endOuter]
          : [startOuter, startInner, endOuter, endInner],
        variant: topVariant,
        physicalU: barrierWidth,
        physicalV: panelLength,
      })

      const outerFaceLateral = sideSign * (
        roadWidth / 2 + barrierWidth + faceOffset
      )
      const startOuterFace = start.clone().addScaledVector(
        startSide,
        outerFaceLateral,
      )
      const endOuterFace = end.clone().addScaledVector(
        endSide,
        outerFaceLateral,
      )
      const startTop = startOuterFace.clone().setY(outerTopY)
      const endTop = endOuterFace.clone().setY(outerTopY)
      const startBottom = startOuterFace.clone().setY(outerBottomY)
      const endBottom = endOuterFace.clone().setY(outerBottomY)
      createMappedQuad({
        vertices: sideSign > 0
          ? [endTop, startTop, endBottom, startBottom]
          : [startTop, endTop, startBottom, endBottom],
        variant: outerVariant,
        physicalU: panelLength,
        physicalV: outerTopY - outerBottomY,
      })
    }
  }

  if (venue === 'harbour') {
    for (const [index, progress] of (
      HARBOUR_RETAINING_WALL_LAYOUT.progresses.entries()
    )) {
      addMappedBox({
        progress,
        lateral: roadWidth / 2
          + HARBOUR_RETAINING_WALL_LAYOUT.capLateralOffsetFromRoad,
        centerY: HARBOUR_RETAINING_WALL_LAYOUT.capCenterY,
        size: HARBOUR_RETAINING_WALL_LAYOUT.capSize,
        color: index % 2 ? COLORS.red : COLORS.white,
      })
    }

    // The raised retaining-wall caps sit beside, rather than over, the wider
    // wall crowns. Keep those player-visible horizontal concrete faces in the
    // same generated structural atlas without adding another owned resource.
    for (const progress of HARBOUR_RETAINING_WALL_LAYOUT.progresses) {
      const point = new THREE.Vector3()
      const tangent = new THREE.Vector3()
      const side = new THREE.Vector3()
      getTrackFrame(curve, progress, point, tangent, side)
      const halfWidth = HARBOUR_RETAINING_WALL_LAYOUT.width / 2
      const halfLength = HARBOUR_RETAINING_WALL_LAYOUT.length / 2
      const faceCenter = point.clone()
        .addScaledVector(
          side,
          roadWidth / 2
            + HARBOUR_RETAINING_WALL_LAYOUT.lateralOffsetFromRoad,
        )
        .addScaledVector(
          WORLD_UP,
          HARBOUR_RETAINING_WALL_LAYOUT.centerY
            + HARBOUR_RETAINING_WALL_LAYOUT.height / 2
            + faceOffset,
        )
      createMappedQuad({
        vertices: [
          faceCenter.clone().addScaledVector(side, -halfWidth).addScaledVector(tangent, -halfLength),
          faceCenter.clone().addScaledVector(side, halfWidth).addScaledVector(tangent, -halfLength),
          faceCenter.clone().addScaledVector(side, -halfWidth).addScaledVector(tangent, halfLength),
          faceCenter.clone().addScaledVector(side, halfWidth).addScaledVector(tangent, halfLength),
        ],
        variant: BARRIER_STRUCTURAL_SURFACE_VARIANTS.concreteCap,
        physicalU: HARBOUR_RETAINING_WALL_LAYOUT.width,
        physicalV: HARBOUR_RETAINING_WALL_LAYOUT.length,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) {
    throw new Error('Barrier structural surface geometry could not be merged')
  }
  merged.name = 'shared-barrier-structural-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createCatchFenceGeometry(
  curve,
  samples = Math.ceil(trackLength / 10),
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Catch-fence surfaces require a finite track curve')
  }
  if (!Number.isInteger(samples) || samples < 3) {
    throw new RangeError('Catch-fence surfaces require at least three samples')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Catch-fence surfaces require a usable road width')
  }

  const positions = []
  const uvs = []
  const indices = []
  const fenceOffset = roadWidth / 2 + 0.48
  const baseHeight = 1.28
  const topHeight = 4.7
  const topLean = 0.34

  for (const [sideIndex, sideSign] of [-1, 1].entries()) {
    const pointsAtHeight = (progress, height, lean = 0) => {
      const point = new THREE.Vector3()
      const tangent = new THREE.Vector3()
      const side = new THREE.Vector3()
      getTrackFrame(curve, progress, point, tangent, side)
      point.addScaledVector(side, sideSign * (fenceOffset - lean))
      point.y += height
      return point
    }

    const sideVertexOffset = positions.length / 3
    const cumulativeDistances = []
    let distanceAlong = 0
    let previousBase = null
    for (let index = 0; index <= samples; index += 1) {
      const progress = index / samples
      const base = pointsAtHeight(progress, baseHeight)
      const top = pointsAtHeight(progress, topHeight, topLean)
      if (previousBase) distanceAlong += base.distanceTo(previousBase)
      previousBase = base
      positions.push(...base.toArray(), ...top.toArray())
      cumulativeDistances.push(distanceAlong)
    }
    if (!Number.isFinite(distanceAlong) || distanceAlong <= 0) {
      throw new RangeError('Catch-fence surfaces require a finite non-zero curve length')
    }

    const repeatCount = Math.max(
      1,
      Math.round(distanceAlong / CATCH_FENCE_TEXTURE_WORLD_WIDTH),
    )
    for (const cumulativeDistance of cumulativeDistances) {
      const textureU = cumulativeDistance / distanceAlong * repeatCount
        + sideIndex * 0.37
      uvs.push(textureU, 0, textureU, 1)
    }

    for (let panel = 0; panel < samples; panel += 1) {
      const bottomStart = sideVertexOffset + panel * 2
      const topStart = bottomStart + 1
      const bottomEnd = bottomStart + 2
      const topEnd = bottomStart + 3
      if (sideSign > 0) {
        indices.push(
          bottomStart, bottomEnd, topStart,
          bottomEnd, topEnd, topStart,
        )
      } else {
        indices.push(
          bottomStart, topStart, bottomEnd,
          bottomEnd, topStart, topEnd,
        )
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.name = 'shared-catch-fence-surface-geometry'
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
