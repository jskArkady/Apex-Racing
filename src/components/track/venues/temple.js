import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  COLORS,
  INFIELD_ALBEDO_REPEAT,
  LOW_DETAIL_SURFACE_SEGMENTS,
  PIT_COMPLEX_STRUCTURE_LAYOUTS,
  ROAD_WIDTH,
} from '../geometry/layout.js'
import {
  buildSurfaceRibbon,
  getTrackFrame,
  pushTrackBox,
  pushTrackBoxBanked,
  WORLD_UP,
} from '../geometry/primitives.js'
import { addGrandstands } from '../geometry/grandstands.js'
import {
  TEMPLE_BANKING_LAYOUT,
  TEMPLE_TIMING_TOWER_GLASS,
  TEMPLE_TIMING_TOWER_LAYOUT,
} from './templeLayout.js'

export const TEMPLE_TURF_WORLD_TILE_SIZE = 12

export function createTempleVenueFacadeGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Temple venue graphics require a finite track curve')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Temple venue graphics require a usable road width')
  }

  const atlasInset = 1 / 1024
  const faceOffset = 0.025
  const parts = []

  const addFacade = ({
    width,
    height,
    center,
    across,
    vertical,
    normal,
    column,
    row,
    cropToPhysicalAspect = false,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    let minU = column * 0.5 + atlasInset
    let maxU = (column + 1) * 0.5 - atlasInset
    let minV = row * 0.5 + atlasInset
    let maxV = (row + 1) * 0.5 - atlasInset
    if (cropToPhysicalAspect) {
      const aspect = width / height
      if (aspect > 1) {
        const centerV = (minV + maxV) / 2
        const halfSpanV = (maxV - minV) / (2 * aspect)
        minV = centerV - halfSpanV
        maxV = centerV + halfSpanV
      } else {
        const centerU = (minU + maxU) / 2
        const halfSpanU = (maxU - minU) * aspect / 2
        minU = centerU - halfSpanU
        maxU = centerU + halfSpanU
      }
    }
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true
    parts.push(geometry)
  }

  const banking = TEMPLE_BANKING_LAYOUT
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, banking.progress, point, tangent, side)

  for (const supportSign of [-1, 1]) {
    const [supportWidth, supportHeight, supportLength] = banking.supportSize
    const center = point.clone()
      .addScaledVector(side, supportSign * banking.supportCenterLateral)
      .addScaledVector(WORLD_UP, banking.supportCenterY)

    for (const faceSign of [-1, 1]) {
      const normal = side.clone().multiplyScalar(faceSign)
      addFacade({
        width: supportLength - 0.08,
        height: supportHeight - 0.08,
        center: center.clone().addScaledVector(
          normal,
          supportWidth / 2 + faceOffset,
        ),
        across: new THREE.Vector3().crossVectors(WORLD_UP, normal),
        vertical: WORLD_UP,
        normal,
        column: 0,
        row: 1,
      })
    }
    for (const endSign of [-1, 1]) {
      const normal = tangent.clone().multiplyScalar(endSign)
      addFacade({
        width: supportWidth - 0.08,
        height: supportHeight - 0.08,
        center: center.clone().addScaledVector(
          normal,
          supportLength / 2 + faceOffset,
        ),
        across: side.clone().multiplyScalar(endSign),
        vertical: WORLD_UP,
        normal,
        column: 0,
        row: 1,
      })
    }
  }

  const deckWidth = roadWidth + banking.deckExtraWidth
  const deckCenter = point.clone().addScaledVector(
    WORLD_UP,
    banking.deckCenterY,
  )
  for (const faceSign of [-1, 1]) {
    const normal = side.clone().multiplyScalar(faceSign)
    addFacade({
      width: banking.deckLength - 0.08,
      height: banking.deckHeight - 0.06,
      center: deckCenter.clone().addScaledVector(
        normal,
        deckWidth / 2 + faceOffset,
      ),
      across: new THREE.Vector3().crossVectors(WORLD_UP, normal),
      vertical: WORLD_UP,
      normal,
      column: 0,
      row: 1,
    })
  }
  for (const endSign of [-1, 1]) {
    const normal = tangent.clone().multiplyScalar(endSign)
    addFacade({
      width: deckWidth - 0.08,
      height: banking.deckHeight - 0.06,
      center: deckCenter.clone().addScaledVector(
        normal,
        banking.deckLength / 2 + faceOffset,
      ),
      across: side.clone().multiplyScalar(endSign),
      vertical: WORLD_UP,
      normal,
      column: 0,
      row: 1,
    })
  }
  for (const surfaceSign of [-1, 1]) {
    const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
    addFacade({
      width: deckWidth - 0.08,
      height: banking.deckLength - 0.08,
      center: deckCenter.clone().addScaledVector(
        normal,
        banking.deckHeight / 2 + faceOffset,
      ),
      across: side,
      vertical: tangent.clone().multiplyScalar(-surfaceSign),
      normal,
      column: 1,
      row: 1,
    })
  }

  for (const armSign of [-1, 1]) {
    const roll = armSign * banking.armRoll
    const bankedSide = side.clone()
      .multiplyScalar(Math.cos(roll))
      .addScaledVector(WORLD_UP, Math.sin(roll))
      .normalize()
    const bankedUp = WORLD_UP.clone()
      .multiplyScalar(Math.cos(roll))
      .addScaledVector(side, -Math.sin(roll))
      .normalize()
    const [armWidth, armHeight, armLength] = banking.armSize
    const center = point.clone()
      .addScaledVector(side, armSign * banking.armCenterLateral)
      .addScaledVector(WORLD_UP, banking.armCenterY)

    for (const endSign of [-1, 1]) {
      const normal = tangent.clone().multiplyScalar(endSign)
      addFacade({
        width: armWidth - 0.08,
        height: armHeight - 0.06,
        center: center.clone().addScaledVector(
          normal,
          armLength / 2 + faceOffset,
        ),
        across: bankedSide.clone().multiplyScalar(endSign),
        vertical: bankedUp,
        normal,
        column: 0,
        row: 1,
      })
    }
    for (const sideSign of [-1, 1]) {
      const normal = bankedSide.clone().multiplyScalar(sideSign)
      addFacade({
        width: armLength - 0.08,
        height: armHeight - 0.06,
        center: center.clone().addScaledVector(
          normal,
          armWidth / 2 + faceOffset,
        ),
        across: tangent.clone().multiplyScalar(-sideSign),
        vertical: bankedUp,
        normal,
        column: 0,
        row: 1,
      })
    }
    for (const surfaceSign of [-1, 1]) {
      const normal = bankedUp.clone().multiplyScalar(surfaceSign)
      addFacade({
        width: armWidth - 0.08,
        height: armLength - 0.08,
        center: center.clone().addScaledVector(
          normal,
          armHeight / 2 + faceOffset,
        ),
        across: bankedSide,
        vertical: tangent.clone().multiplyScalar(-surfaceSign),
        normal,
        column: 1,
        row: 1,
      })
    }
  }

  const tower = TEMPLE_TIMING_TOWER_LAYOUT
  const towerPoint = new THREE.Vector3()
  const towerTangent = new THREE.Vector3()
  const towerSide = new THREE.Vector3()
  getTrackFrame(
    curve,
    tower.progress,
    towerPoint,
    towerTangent,
    towerSide,
  )
  const [towerWidth, towerHeight, towerLength] = tower.size
  const towerCenter = towerPoint.clone()
    .addScaledVector(towerSide, tower.lateral)
    .addScaledVector(WORLD_UP, tower.centerY)
  for (const faceSign of [-1, 1]) {
    const normal = towerSide.clone().multiplyScalar(faceSign)
    addFacade({
      width: towerLength - 0.08,
      height: towerHeight - 0.12,
      center: towerCenter.clone().addScaledVector(
        normal,
        towerWidth / 2 + faceOffset,
      ),
      across: new THREE.Vector3().crossVectors(WORLD_UP, normal),
      vertical: WORLD_UP,
      normal,
      column: faceSign > 0 ? 1 : 0,
      row: 0,
    })
  }
  for (const endSign of [-1, 1]) {
    const normal = towerTangent.clone().multiplyScalar(endSign)
    addFacade({
      width: towerWidth - 0.08,
      height: towerHeight - 0.12,
      center: towerCenter.clone().addScaledVector(
        normal,
        towerLength / 2 + faceOffset,
      ),
      across: towerSide.clone().multiplyScalar(endSign),
      vertical: WORLD_UP,
      normal,
      column: endSign > 0 ? 0 : 1,
      row: 0,
    })
  }

  const glass = TEMPLE_TIMING_TOWER_GLASS
  const [glassWidth, glassHeight, glassLength] = glass.size
  const glassCenter = towerPoint.clone()
    .addScaledVector(towerSide, glass.lateral)
    .addScaledVector(WORLD_UP, glass.centerY)
  for (const faceSign of [-1, 1]) {
    const normal = towerSide.clone().multiplyScalar(faceSign)
    addFacade({
      width: glassLength,
      height: glassHeight,
      center: glassCenter.clone().addScaledVector(
        normal,
        glassWidth / 2 + faceOffset,
      ),
      across: new THREE.Vector3().crossVectors(WORLD_UP, normal),
      vertical: WORLD_UP,
      normal,
      column: faceSign > 0 ? 1 : 0,
      row: 0,
    })
  }
  for (const endSign of [-1, 1]) {
    const normal = towerTangent.clone().multiplyScalar(endSign)
    addFacade({
      width: glassWidth,
      height: glassHeight,
      center: glassCenter.clone().addScaledVector(
        normal,
        glassLength / 2 + faceOffset,
      ),
      across: towerSide.clone().multiplyScalar(endSign),
      vertical: WORLD_UP,
      normal,
      column: endSign > 0 ? 0 : 1,
      row: 0,
      cropToPhysicalAspect: true,
    })
  }
  for (const surfaceSign of [-1, 1]) {
    const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
    addFacade({
      width: glassWidth,
      height: glassLength,
      center: glassCenter.clone().addScaledVector(
        normal,
        glassHeight / 2 + faceOffset,
      ),
      across: towerSide,
      vertical: towerTangent.clone().multiplyScalar(-surfaceSign),
      normal,
      column: surfaceSign > 0 ? 1 : 0,
      row: 0,
      cropToPhysicalAspect: true,
    })
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export const TEMPLE_TREE_LAYOUT = Object.freeze(
  Array.from({ length: 36 }, (_, index) => (
    [-1, 1].flatMap(side => (
      [0, 1].map(band => Object.freeze({
        progress: (
          (index + 0.5 + band * 0.46) / 36
        ) % 1,
        lateral: side * (18 + (index % 4) * 3.2 + band * 11),
        height: 7.2 + (index % 6) * 1.05 - band * 0.55,
        along: (
          (index % 3 - 1) * 4.2
          + band * (index % 2 === 0 ? -2.8 : 2.8)
        ),
        variant: (
          index
          + (side > 0 ? 0 : 1)
          + band * 2
        ) % 4,
      }))
    ))
  )).flat(),
)

export function createTempleTreeBillboardGeometry(curve) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Temple tree graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const parts = []
  for (const tree of TEMPLE_TREE_LAYOUT) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, tree.progress, point, tangent, side)
    const lateralSign = Math.sign(tree.lateral)
    const billboardHeight = tree.height * 1.08
    const billboardWidth = tree.height
    const center = point.clone()
      .addScaledVector(side, tree.lateral)
      .addScaledVector(tangent, tree.along)
      .addScaledVector(WORLD_UP, billboardHeight / 2 + 0.006)
    const across = tangent.clone().multiplyScalar(lateralSign)
    const normal = side.clone().multiplyScalar(-lateralSign)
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

export function createTempleGrassVergeGeometry(curve, roadWidth = ROAD_WIDTH) {
  const parts = []
  const vergeWidth = 5.5

  for (const [sideIndex, sideSign] of [-1, 1].entries()) {
    parts.push(buildSurfaceRibbon(curve, {
      samples: LOW_DETAIL_SURFACE_SEGMENTS,
      lateralOffset: sideSign * (roadWidth / 2 + 3.25),
      width: vergeWidth,
      yOffset: 0.052,
      color: COLORS.grass,
      uvWorldScale: TEMPLE_TURF_WORLD_TILE_SIZE,
      uvRepeat: INFIELD_ALBEDO_REPEAT,
      uvPhase: sideIndex * 0.37,
    }))
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Temple grass verge geometry could not be merged')
  merged.name = 'temple-grass-verge-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function addTempleSignature(parts, curve, roadWidth = ROAD_WIDTH) {
  // Dense woodland, gravel traps and tricolore paint establish Monza's park.
  // The two full-lap grass verges live in their own generated-turf mesh so
  // the infield albedo remains visible instead of being hidden by flat color.
  // Preserved oval banking crosses over the modern Serraglio run to Ascari.
  const banking = TEMPLE_BANKING_LAYOUT
  for (const side of [-1, 1]) {
    pushTrackBox(
      parts,
      curve,
      banking.progress,
      side * banking.supportCenterLateral,
      banking.supportCenterY,
      banking.supportSize,
      COLORS.concrete,
    )
  }
  pushTrackBox(
    parts,
    curve,
    banking.progress,
    0,
    banking.deckCenterY,
    [roadWidth + banking.deckExtraWidth, banking.deckHeight, banking.deckLength],
    COLORS.concrete,
  )
  for (const side of [-1, 1]) {
    pushTrackBoxBanked(
      parts,
      curve,
      banking.progress,
      side * banking.armCenterLateral,
      banking.armCenterY,
      banking.armSize,
      COLORS.concrete,
      0,
      side * banking.armRoll,
    )
  }
  pushTrackBox(
    parts,
    curve,
    banking.progress,
    0,
    banking.beamCenterY,
    [roadWidth + banking.beamExtraWidth, banking.beamHeight, banking.beamLength],
    COLORS.steel,
  )

  addGrandstands(parts, curve, 'temple')

  // Low, white pit building and red timing tower match the Monza straight.
  const pitLayout = PIT_COMPLEX_STRUCTURE_LAYOUTS.temple
  pushTrackBox(
    parts,
    curve,
    pitLayout.progress,
    pitLayout.building.lateral,
    pitLayout.building.centerY,
    pitLayout.building.size,
    COLORS.cream,
  )
  pushTrackBox(
    parts,
    curve,
    pitLayout.progress,
    pitLayout.roof.lateral,
    pitLayout.roof.centerY,
    pitLayout.roof.size,
    COLORS.red,
  )
  pushTrackBox(
    parts,
    curve,
    TEMPLE_TIMING_TOWER_LAYOUT.progress,
    TEMPLE_TIMING_TOWER_LAYOUT.lateral,
    TEMPLE_TIMING_TOWER_LAYOUT.centerY,
    TEMPLE_TIMING_TOWER_LAYOUT.size,
    COLORS.red,
  )
}
