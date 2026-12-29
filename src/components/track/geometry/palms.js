import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getTrackFrame, getTurnSide, WORLD_UP } from './primitives.js'

export const PALM_TRUNK_SURFACE_VARIANTS = Object.freeze({
  datePalmBark: 0,
  fanPalmBark: 1,
  crownCap: 2,
  baseCap: 3,
})
export const APEX_PALM_TREE_LAYOUT = Object.freeze(
  [0.04, 0.075, 0.11, 0.72, 0.755].map((progress, index) => Object.freeze({
    progress,
    lateral: index < 3 ? -31 : 28,
    height: 5 + (index % 2),
    along: (index % 3 - 1) * 6,
    variant: index % 4,
  })),
)
export const PALM_TREE_APPROACH_PROGRESS_OFFSET = 0.025
const EMPTY_PALM_TREE_LAYOUT = Object.freeze([])

export function getPalmTreeLayout(curve, venue = 'apex') {
  if (!curve || typeof curve.getTangentAt !== 'function') {
    throw new TypeError('Palm-tree layout requires a finite track curve')
  }
  if (venue === 'apex') return APEX_PALM_TREE_LAYOUT
  if (venue !== 'harbour') return EMPTY_PALM_TREE_LAYOUT

  const progress = 0.234
  return Object.freeze([
    Object.freeze({
      progress,
      lateral: getTurnSide(curve, progress) * 9,
      height: 7.2,
      along: 0,
      variant: 1,
    }),
  ])
}

export function createPalmTreeBillboardGeometry(curve, venue = 'apex') {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Palm-tree graphics require a finite track curve')
  }

  const layout = getPalmTreeLayout(curve, venue)
  if (layout.length === 0) {
    throw new RangeError('Palm-tree graphics require an Apex or Harbour venue')
  }

  const atlasInset = 1 / 1024
  const parts = []
  for (const tree of layout) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, tree.progress, point, tangent, side)
    const lateralSign = Math.sign(tree.lateral) || 1
    const billboardHeight = tree.height * 1.12
    const billboardWidth = tree.height * 0.86
    const center = point.clone()
      .addScaledVector(side, tree.lateral)
      .addScaledVector(tangent, tree.along)
    const approachPoint = curve.getPointAt(
      ((tree.progress - PALM_TREE_APPROACH_PROGRESS_OFFSET) % 1 + 1) % 1,
    )
    const normal = approachPoint.sub(center).setY(0)
    if (normal.lengthSq() < 1e-8) {
      normal.copy(side).multiplyScalar(-lateralSign)
    } else {
      normal.normalize()
    }
    const across = new THREE.Vector3()
      .crossVectors(WORLD_UP, normal)
      .normalize()
    center.addScaledVector(WORLD_UP, billboardHeight / 2 + 0.006)
    const geometry = new THREE.PlaneGeometry(
      billboardWidth,
      billboardHeight,
    )
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const column = tree.variant % 2
    const row = Math.floor(tree.variant / 2)
    const moduleMinU = column * 0.5 + atlasInset
    const moduleMaxU = (column + 1) * 0.5 - atlasInset
    const moduleMinV = row === 0 ? 0.5 + atlasInset : atlasInset
    const moduleMaxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(moduleMinU, moduleMaxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(moduleMinV, moduleMaxV, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createPalmTrunkSurfaceGeometry(curve, venue = 'apex') {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Palm-trunk surfaces require a finite track curve')
  }
  const layout = getPalmTreeLayout(curve, venue)
  if (layout.length === 0) {
    throw new RangeError('Palm-trunk surfaces require an Apex or Harbour venue')
  }

  const atlasInset = 1 / 1024
  const parts = []
  const remapGroup = (geometry, materialIndex, variant) => {
    const group = geometry.groups.find(candidate => (
      candidate.materialIndex === materialIndex
    ))
    if (!group) {
      throw new Error(`Palm-trunk cylinder is missing material group ${materialIndex}`)
    }
    const column = variant % 2
    const row = Math.floor(variant / 2)
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row === 0 ? 0.5 + atlasInset : atlasInset
    const maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
    const indices = geometry.getIndex()
    const vertices = new Set()
    for (let offset = group.start; offset < group.start + group.count; offset += 1) {
      vertices.add(indices.getX(offset))
    }
    const uvs = geometry.getAttribute('uv')
    for (const vertex of vertices) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true
  }

  for (const [treeIndex, tree] of layout.entries()) {
    const trunkHeight = tree.height * 0.68
    const geometry = new THREE.CylinderGeometry(
      0.22,
      0.22,
      trunkHeight,
      8,
    )
    remapGroup(
      geometry,
      0,
      treeIndex % 2 === 0
        ? PALM_TRUNK_SURFACE_VARIANTS.datePalmBark
        : PALM_TRUNK_SURFACE_VARIANTS.fanPalmBark,
    )
    remapGroup(geometry, 1, PALM_TRUNK_SURFACE_VARIANTS.crownCap)
    remapGroup(geometry, 2, PALM_TRUNK_SURFACE_VARIANTS.baseCap)

    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, tree.progress, point, tangent, side)
    point
      .addScaledVector(side, tree.lateral)
      .addScaledVector(tangent, tree.along)
      .addScaledVector(WORLD_UP, trunkHeight / 2)
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(point)
    geometry.applyMatrix4(matrix)
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Palm-trunk surface geometry could not be merged')
  merged.name = 'shared-palm-trunk-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
