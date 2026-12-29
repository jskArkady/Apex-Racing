import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLORS } from '../geometry/layout.js'
import { addVertexColor, WORLD_UP } from '../geometry/primitives.js'
import {
  HARBOUR_MARINA_LAYOUT,
  HARBOUR_SWIMMING_POOL_PANELS,
  HARBOUR_YACHT_LAYOUT,
} from './harbourLayout.js'

export const YACHT_UPPER_SURFACE_VARIANTS = Object.freeze({
  deckTop: 0,
  cabinRoof: 1,
  serviceRoof: 2,
  serviceFascia: 3,
})
export const YACHT_RIG_SURFACE_VARIANTS = Object.freeze({
  mastSide: 0,
  boomSide: 1,
  mastCap: 2,
  boomEnd: 3,
})

export function createHarbourMarinaSurfaceGeometry() {
  const { quay, promenade } = HARBOUR_MARINA_LAYOUT
  const [quayWidth, quayHeight, quayDepth] = quay.size
  const [quayCenterX, quayCenterY, quayCenterZ] = quay.position
  const quayMinX = quayCenterX - quayWidth / 2
  const quayMaxX = quayCenterX + quayWidth / 2
  const promenadeWidth = promenade.maxX - promenade.minX
  if (
    Math.abs(quayMinX - promenade.minX) > 0.001
    || Math.abs(quayMaxX - promenade.maxX) > 0.001
  ) {
    throw new RangeError('Harbour promenade must span the complete quay')
  }
  const panelCount = Math.ceil(promenadeWidth / quay.panelWidth)
  const panelWidth = promenadeWidth / panelCount
  const promenadeDepth = promenade.maxZ - promenade.minZ
  const promenadeRowDepth = promenadeDepth / promenade.rows
  const atlasInset = 1 / 1024
  const parts = []

  const remapAtlasQuadrant = (geometry, column, row) => {
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row * 0.5 + atlasInset
    const maxV = (row + 1) * 0.5 - atlasInset
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true
  }

  const addVerticalPanel = (panelIndex) => {
    const center = new THREE.Vector3(
      quayMinX + (panelIndex + 0.5) * panelWidth,
      quayCenterY,
      quayCenterZ - quayDepth / 2 - 0.012,
    )
    const geometry = new THREE.PlaneGeometry(panelWidth, quayHeight - 0.04)
    const matrix = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(-1, 0, 0),
      WORLD_UP,
      new THREE.Vector3(0, 0, -1),
    )
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, panelIndex % 2, 1)
    parts.push(geometry)
  }

  const addHorizontalPanel = ({
    centerX,
    centerZ,
    depth,
    surfaceY,
    variant,
  }) => {
    const geometry = new THREE.PlaneGeometry(panelWidth, depth)
    const matrix = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, -1),
      WORLD_UP,
    )
    matrix.setPosition(centerX, surfaceY, centerZ)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, variant, 0)
    parts.push(geometry)
  }

  for (let panelIndex = 0; panelIndex < panelCount; panelIndex += 1) {
    const centerX = quayMinX + (panelIndex + 0.5) * panelWidth
    addVerticalPanel(panelIndex)

    for (let row = 0; row < promenade.rows; row += 1) {
      addHorizontalPanel({
        centerX,
        centerZ: promenade.minZ + (row + 0.5) * promenadeRowDepth,
        depth: promenadeRowDepth,
        surfaceY: promenade.surfaceY,
        variant: (panelIndex + row) % 2,
      })
    }

    addHorizontalPanel({
      centerX,
      centerZ: quayCenterZ,
      depth: quayDepth,
      surfaceY: quayCenterY + quayHeight / 2 + 0.012,
      variant: (panelIndex + 1) % 2,
    })
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourSwimmingPoolSurfaceGeometry() {
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const parts = []

  const remapAtlasQuadrant = (
    geometry,
    column,
    row,
    { rotateQuarter = false, cropU = 1, cropV = 1 } = {},
  ) => {
    const moduleCenterU = column * 0.5 + 0.25
    const moduleCenterV = row * 0.5 + 0.25
    const moduleSpanU = (0.5 - atlasInset * 2) * cropU
    const moduleSpanV = (0.5 - atlasInset * 2) * cropV
    const minU = moduleCenterU - moduleSpanU / 2
    const maxU = moduleCenterU + moduleSpanU / 2
    const minV = moduleCenterV - moduleSpanV / 2
    const maxV = moduleCenterV + moduleSpanV / 2
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      const sourceU = uvs.getX(vertex)
      const sourceV = uvs.getY(vertex)
      const sampleU = rotateQuarter ? sourceV : sourceU
      const sampleV = rotateQuarter ? 1 - sourceU : sourceV
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, sampleU),
        THREE.MathUtils.lerp(minV, maxV, sampleV),
      )
    }
    uvs.needsUpdate = true
  }

  const addHorizontalPanel = ({
    centerX,
    centerZ,
    width,
    depth,
    surfaceY,
    column,
    row,
    rotateQuarter,
    cropV,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, depth)
    const matrix = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, -1),
      WORLD_UP,
    )
    matrix.setPosition(centerX, surfaceY, centerZ)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, column, row, { rotateQuarter, cropV })
    parts.push(geometry)
  }

  const addVerticalPanel = ({ center, across, normal, width, height }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, 1, 0)
    parts.push(geometry)
  }

  for (const panel of HARBOUR_SWIMMING_POOL_PANELS) {
    const [width, height, depth] = panel.size
    const [centerX, centerY, centerZ] = panel.position
    const [columns, rows] = panel.topGrid
    const panelWidth = width / columns
    const panelDepth = depth / rows
    const minX = centerX - width / 2
    const minZ = centerZ - depth / 2

    for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
      for (let columnIndex = 0; columnIndex < columns; columnIndex += 1) {
        const isWater = panel.role === 'water'
        addHorizontalPanel({
          centerX: minX + (columnIndex + 0.5) * panelWidth,
          centerZ: minZ + (rowIndex + 0.5) * panelDepth,
          width: panelWidth,
          depth: panelDepth,
          surfaceY: centerY + height / 2 + faceOffset,
          column: isWater ? (columnIndex + rowIndex) % 2 : 0,
          row: isWater ? 1 : 0,
          rotateQuarter: !isWater,
          cropV: isWater ? 1 : Math.min(1, width / panelDepth),
        })
      }
    }
  }

  // Even though these boxes are only a few centimetres thick, a low chase
  // camera can see every perimeter edge against the harbour water. Split the
  // long faces at the same cadence as the top panels so the fascia module is
  // never stretched across the full pool length.
  for (const panel of HARBOUR_SWIMMING_POOL_PANELS) {
    const [width, height, depth] = panel.size
    const [centerX, centerY, centerZ] = panel.position
    const [columns, rows] = panel.topGrid
    const segmentWidth = width / columns
    const segmentDepth = depth / rows
    const minX = centerX - width / 2
    const minZ = centerZ - depth / 2
    const faceHeight = height - 0.01

    for (const sideSign of [-1, 1]) {
      const normal = new THREE.Vector3(sideSign, 0, 0)
      const across = new THREE.Vector3(0, 0, -sideSign)
      for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
        addVerticalPanel({
          center: new THREE.Vector3(
            centerX + sideSign * (width / 2 + faceOffset),
            centerY,
            minZ + (rowIndex + 0.5) * segmentDepth,
          ),
          across,
          normal,
          width: segmentDepth,
          height: faceHeight,
        })
      }
    }

    for (const endSign of [-1, 1]) {
      const normal = new THREE.Vector3(0, 0, endSign)
      const across = new THREE.Vector3(endSign, 0, 0)
      for (let columnIndex = 0; columnIndex < columns; columnIndex += 1) {
        addVerticalPanel({
          center: new THREE.Vector3(
            minX + (columnIndex + 0.5) * segmentWidth,
            centerY,
            centerZ + endSign * (depth / 2 + faceOffset),
          ),
          across,
          normal,
          width: segmentWidth,
          height: faceHeight,
        })
      }
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourYachtFacadeGeometry() {
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const parts = []

  const addFace = ({
    center,
    across,
    normal,
    width,
    height,
    column,
    row,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row * 0.5 + atlasInset
    const maxV = (row + 1) * 0.5 - atlasInset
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

  const addBoxFacades = ({ yacht, box, row }) => {
    const [width, height, length] = box.size
    const localRight = new THREE.Vector3(
      Math.cos(yacht.yaw),
      0,
      -Math.sin(yacht.yaw),
    )
    const localForward = new THREE.Vector3(
      Math.sin(yacht.yaw),
      0,
      Math.cos(yacht.yaw),
    )
    const boxCenter = new THREE.Vector3(
      yacht.x,
      box.centerY,
      yacht.z + box.zOffset,
    )

    for (const sideSign of [-1, 1]) {
      addFace({
        center: boxCenter.clone().addScaledVector(
          localRight,
          sideSign * (width / 2 + faceOffset),
        ),
        across: localForward.clone().multiplyScalar(-sideSign),
        normal: localRight.clone().multiplyScalar(sideSign),
        width: length - 0.05,
        height: height - 0.04,
        column: 0,
        row,
      })
    }

    for (const endSign of [-1, 1]) {
      addFace({
        center: boxCenter.clone().addScaledVector(
          localForward,
          endSign * (length / 2 + faceOffset),
        ),
        across: localRight.clone().multiplyScalar(endSign),
        normal: localForward.clone().multiplyScalar(endSign),
        width: width - 0.05,
        height: height - 0.04,
        column: 1,
        row,
      })
    }
  }

  for (const yacht of HARBOUR_YACHT_LAYOUT.boats) {
    addBoxFacades({ yacht, box: HARBOUR_YACHT_LAYOUT.hull, row: 1 })
    addBoxFacades({ yacht, box: HARBOUR_YACHT_LAYOUT.cabin, row: 0 })
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourYachtUpperSurfaceGeometry() {
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const parts = []

  const addFace = ({
    center,
    across,
    vertical,
    normal,
    width,
    height,
    variant,
    color,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const column = variant % 2
    const isTopRow = variant < 2
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = isTopRow ? 0.5 + atlasInset : atlasInset
    const maxV = isTopRow ? 1 - atlasInset : 0.5 - atlasInset
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true

    const tint = new THREE.Color(color)
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        Array.from(
          { length: geometry.getAttribute('position').count },
          () => [tint.r, tint.g, tint.b],
        ).flat(),
        3,
      ),
    )
    parts.push(geometry)
  }

  for (const [index, yacht] of HARBOUR_YACHT_LAYOUT.boats.entries()) {
    const localRight = new THREE.Vector3(
      Math.cos(yacht.yaw),
      0,
      -Math.sin(yacht.yaw),
    )
    const localForward = new THREE.Vector3(
      Math.sin(yacht.yaw),
      0,
      Math.cos(yacht.yaw),
    )
    const topAcross = localRight.clone().multiplyScalar(-1)
    const topVertical = localForward
    const topSurfaces = [
      {
        box: HARBOUR_YACHT_LAYOUT.hull,
        variant: YACHT_UPPER_SURFACE_VARIANTS.deckTop,
        edgeShrink: 0.05,
        color: COLORS.white,
      },
      {
        box: HARBOUR_YACHT_LAYOUT.cabin,
        variant: YACHT_UPPER_SURFACE_VARIANTS.cabinRoof,
        edgeShrink: 0.05,
        color: COLORS.white,
      },
      {
        box: HARBOUR_YACHT_LAYOUT.upper,
        variant: YACHT_UPPER_SURFACE_VARIANTS.serviceRoof,
        edgeShrink: 0.05,
        color: index % 2 === 0 ? COLORS.red : COLORS.marinaLight,
      },
    ]

    for (const { box, variant, edgeShrink, color } of topSurfaces) {
      const [width, height, length] = box.size
      addFace({
        center: new THREE.Vector3(
          yacht.x,
          box.centerY + height / 2 + faceOffset,
          yacht.z + box.zOffset,
        ),
        across: topAcross,
        vertical: topVertical,
        normal: WORLD_UP,
        width: width - edgeShrink,
        height: length - edgeShrink,
        variant,
        color,
      })
    }

    const upper = HARBOUR_YACHT_LAYOUT.upper
    const [upperWidth, upperHeight, upperLength] = upper.size
    const upperCenter = new THREE.Vector3(
      yacht.x,
      upper.centerY,
      yacht.z + upper.zOffset,
    )
    const upperTint = index % 2 === 0 ? COLORS.red : COLORS.marinaLight
    for (const sideSign of [-1, 1]) {
      addFace({
        center: upperCenter.clone().addScaledVector(
          localRight,
          sideSign * (upperWidth / 2 + faceOffset),
        ),
        across: localForward.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal: localRight.clone().multiplyScalar(sideSign),
        width: upperLength - 0.05,
        height: upperHeight - 0.04,
        variant: YACHT_UPPER_SURFACE_VARIANTS.serviceFascia,
        color: upperTint,
      })
    }
    for (const endSign of [-1, 1]) {
      addFace({
        center: upperCenter.clone().addScaledVector(
          localForward,
          endSign * (upperLength / 2 + faceOffset),
        ),
        across: localRight.clone().multiplyScalar(endSign),
        vertical: WORLD_UP,
        normal: localForward.clone().multiplyScalar(endSign),
        width: upperWidth - 0.05,
        height: upperHeight - 0.04,
        variant: YACHT_UPPER_SURFACE_VARIANTS.serviceFascia,
        color: upperTint,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Harbour yacht upper surface geometry could not be merged')
  merged.name = 'harbour-yacht-upper-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourYachtRigSurfaceGeometry() {
  const atlasInset = 1 / 1024
  const transform = new THREE.Matrix4()
  const scale = new THREE.Vector3(1, 1, 1)
  const rigTint = '#d5d8d6'
  const parts = []

  const getModuleBounds = (variant) => {
    const column = variant % 2
    const isTopRow = variant < 2
    return {
      minU: column * 0.5 + atlasInset,
      maxU: (column + 1) * 0.5 - atlasInset,
      minV: (isTopRow ? 0.5 : 0) + atlasInset,
      maxV: (isTopRow ? 1 : 0.5) - atlasInset,
    }
  }

  const remapGroup = (geometry, materialIndex, variant, transformUv) => {
    const group = geometry.groups.find(candidate => (
      candidate.materialIndex === materialIndex
    ))
    if (!group) {
      throw new Error(`Yacht rig primitive is missing material group ${materialIndex}`)
    }

    const { minU, maxU, minV, maxV } = getModuleBounds(variant)
    const index = geometry.getIndex()
    const uvs = geometry.getAttribute('uv')
    const vertices = new Set()
    for (let offset = group.start; offset < group.start + group.count; offset += 1) {
      vertices.add(index.getX(offset))
    }
    for (const vertex of vertices) {
      const [sourceU, sourceV] = transformUv(
        uvs.getX(vertex),
        uvs.getY(vertex),
      )
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, sourceU),
        THREE.MathUtils.lerp(minV, maxV, sourceV),
      )
    }
    uvs.needsUpdate = true
  }

  const mast = HARBOUR_YACHT_LAYOUT.mast
  const boom = HARBOUR_YACHT_LAYOUT.boom
  const identityUv = (u, v) => [u, v]
  const rotateUv = (u, v) => [v, u]

  for (const yacht of HARBOUR_YACHT_LAYOUT.boats) {
    const mastGeometry = new THREE.CylinderGeometry(
      mast.radius,
      mast.radius,
      mast.height,
      mast.segments,
    )
    remapGroup(
      mastGeometry,
      0,
      YACHT_RIG_SURFACE_VARIANTS.mastSide,
      identityUv,
    )
    remapGroup(
      mastGeometry,
      1,
      YACHT_RIG_SURFACE_VARIANTS.mastCap,
      identityUv,
    )
    remapGroup(
      mastGeometry,
      2,
      YACHT_RIG_SURFACE_VARIANTS.mastCap,
      identityUv,
    )
    mastGeometry.translate(
      yacht.x,
      mast.centerY,
      yacht.z + mast.zOffset,
    )
    addVertexColor(mastGeometry, rigTint)
    parts.push(mastGeometry)

    const boomGeometry = new THREE.BoxGeometry(...boom.size)
    remapGroup(
      boomGeometry,
      0,
      YACHT_RIG_SURFACE_VARIANTS.boomSide,
      identityUv,
    )
    remapGroup(
      boomGeometry,
      1,
      YACHT_RIG_SURFACE_VARIANTS.boomSide,
      identityUv,
    )
    remapGroup(
      boomGeometry,
      2,
      YACHT_RIG_SURFACE_VARIANTS.boomSide,
      rotateUv,
    )
    remapGroup(
      boomGeometry,
      3,
      YACHT_RIG_SURFACE_VARIANTS.boomSide,
      rotateUv,
    )
    remapGroup(
      boomGeometry,
      4,
      YACHT_RIG_SURFACE_VARIANTS.boomEnd,
      identityUv,
    )
    remapGroup(
      boomGeometry,
      5,
      YACHT_RIG_SURFACE_VARIANTS.boomEnd,
      identityUv,
    )
    const quaternion = new THREE.Quaternion().setFromAxisAngle(WORLD_UP, yacht.yaw)
    transform.compose(
      new THREE.Vector3(yacht.x, boom.centerY, yacht.z + boom.zOffset),
      quaternion,
      scale,
    )
    boomGeometry.applyMatrix4(transform)
    addVertexColor(boomGeometry, rigTint)
    parts.push(boomGeometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Harbour yacht rig surface geometry could not be merged')
  merged.name = 'harbour-yacht-rig-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
