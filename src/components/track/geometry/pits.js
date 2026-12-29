import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  COLORS,
  GANTRY_ACCENT_CARRIER_LAYOUTS,
  MARSHAL_POST_PROGRESS,
  PIT_COMPLEX_STRUCTURE_LAYOUTS,
  PIT_STRAIGHT_PROGRESS,
  ROAD_WIDTH,
} from './layout.js'
import { addVertexColor, getTrackFrame, pushTrackBox, WORLD_UP } from './primitives.js'
import {
  APEX_MARSHAL_POST_ROOF,
  APEX_PIT_APRON_LAYOUT,
  APEX_PIT_BAY_SERVICE_LAYOUT,
  APEX_PIT_BAY_TRIM_LAYOUT,
  APEX_PIT_GARAGE_HEADER,
  APEX_PIT_SERVICE_PAD_LAYOUT,
  APEX_PIT_WALL_ACCENT_LAYOUT,
  APEX_PIT_WALL_DISPLAY_LAYOUT,
} from '../venues/apexLayout.js'
import {
  TEMPLE_PIT_BAY_TRIM_LAYOUT,
  TEMPLE_START_GANTRY_TRIM_LAYOUT,
  TEMPLE_TIMING_TOWER_CAP,
  TEMPLE_TIMING_TOWER_FLOOR_BANDS,
  TEMPLE_TIMING_TOWER_LAYOUT,
} from '../venues/templeLayout.js'

export const PIT_GARAGE_FACADE_LAYOUTS = Object.freeze({
  silverstone: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -17.3,
    centerY: 3.8,
    totalWidth: 57,
    height: 5.4,
    panelCount: 3,
    panelGap: 0.25,
  }),
  apex: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -16.66,
    centerY: 2.55,
    totalWidth: 54,
    height: 4.4,
    panelCount: 3,
    panelGap: 0.25,
  }),
  harbour: Object.freeze({
    progress: 0.985,
    lateral: -12.78,
    centerY: 3.35,
    totalWidth: 31,
    height: 3.8,
    panelCount: 2,
    panelGap: 0.25,
  }),
  temple: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -16.3,
    centerY: 3,
    totalWidth: 54,
    height: 4.4,
    panelCount: 3,
    panelGap: 0.25,
  }),
})
export const PIT_GARAGE_GLASS_LAYOUTS = Object.freeze({
  silverstone: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -17.8,
    centerY: 3.8,
    size: Object.freeze([0.7, 6.4, 60]),
  }),
  apex: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -17.7,
    centerY: 3.3,
    size: Object.freeze([0.8, 5.6, 57]),
  }),
  harbour: Object.freeze({
    progress: 0.985,
    lateral: -13.2,
    centerY: 3.7,
    size: Object.freeze([0.7, 5.2, 33]),
  }),
  temple: Object.freeze({
    progress: PIT_STRAIGHT_PROGRESS,
    lateral: -16.8,
    centerY: 3.3,
    size: Object.freeze([0.7, 5.4, 57]),
  }),
})

export function addPitComplex(parts, curve) {
  const layout = PIT_COMPLEX_STRUCTURE_LAYOUTS.apex
  pushTrackBox(
    parts,
    curve,
    layout.progress,
    layout.pitWall.lateral,
    layout.pitWall.centerY,
    layout.pitWall.size,
    COLORS.concrete,
  )
  pushTrackBox(
    parts,
    curve,
    layout.progress,
    layout.building.lateral,
    layout.building.centerY,
    layout.building.size,
    COLORS.dark,
  )
  pushTrackBox(
    parts,
    curve,
    layout.progress,
    layout.roof.lateral,
    layout.roof.centerY,
    layout.roof.size,
    COLORS.steel,
  )
  for (const display of APEX_PIT_WALL_DISPLAY_LAYOUT) {
    pushTrackBox(
      parts,
      curve,
      PIT_STRAIGHT_PROGRESS,
      display.bodyLateral,
      display.bodyCenterY,
      display.bodySize,
      COLORS.panel,
      display.along,
    )
  }
}

export function createPitGarageFacadeGeometry(curve, venue = 'apex') {
  const layout = PIT_GARAGE_FACADE_LAYOUTS[venue] ?? PIT_GARAGE_FACADE_LAYOUTS.apex
  const glass = PIT_GARAGE_GLASS_LAYOUTS[venue] ?? PIT_GARAGE_GLASS_LAYOUTS.apex
  const {
    progress,
    lateral,
    centerY,
    totalWidth,
    height,
    panelCount,
    panelGap,
  } = layout
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, progress, point, tangent, side)

  const sideSign = Math.sign(lateral) || -1
  const panelAcross = tangent.clone().multiplyScalar(sideSign)
  const panelNormal = new THREE.Vector3()
    .crossVectors(panelAcross, WORLD_UP)
    .normalize()
  const panelWidth = (totalWidth - panelGap * (panelCount - 1)) / panelCount
  const atlasInsetU = 1 / 1024
  const atlasInsetV = 1 / 256
  const parts = []

  for (let panel = 0; panel < panelCount; panel += 1) {
    const along = (panel - (panelCount - 1) / 2) * (panelWidth + panelGap)
    const center = point.clone()
      .addScaledVector(side, lateral)
      .addScaledVector(tangent, along)
      .addScaledVector(WORLD_UP, centerY)
    const geometry = new THREE.PlaneGeometry(panelWidth, height)
    const matrix = new THREE.Matrix4().makeBasis(panelAcross, WORLD_UP, panelNormal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    parts.push(geometry)
  }

  const [glassWidth, glassHeight, glassLength] = glass.size
  const glassPoint = new THREE.Vector3()
  const glassTangent = new THREE.Vector3()
  const glassSide = new THREE.Vector3()
  getTrackFrame(curve, glass.progress, glassPoint, glassTangent, glassSide)
  const glassCenter = glassPoint
    .addScaledVector(glassSide, glass.lateral)
    .addScaledVector(WORLD_UP, glass.centerY)
  const glassPanelLength = glassLength / panelCount
  const sourceAspect = 4
  const mappedAspect = glassPanelLength / glassHeight
  const availableU = 1 - atlasInsetU * 2
  const availableV = 1 - atlasInsetV * 2
  const cropU = Math.min(
    1,
    mappedAspect / sourceAspect * availableV / availableU,
  )
  const minU = 0.5 - (0.5 - atlasInsetU) * cropU
  const maxU = 0.5 + (0.5 - atlasInsetU) * cropU
  const minV = atlasInsetV
  const maxV = 1 - atlasInsetV
  for (const faceSign of [-1, 1]) {
    const normal = glassSide.clone().multiplyScalar(faceSign)
    const across = glassTangent.clone().multiplyScalar(-faceSign)
    for (let panel = 0; panel < panelCount; panel += 1) {
      const along = (panel - (panelCount - 1) / 2) * glassPanelLength
      const geometry = new THREE.PlaneGeometry(glassPanelLength, glassHeight)
      const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
      matrix.setPosition(
        glassCenter.clone()
          .addScaledVector(glassSide, faceSign * (glassWidth / 2 + 0.012))
          .addScaledVector(glassTangent, along),
      )
      geometry.applyMatrix4(matrix)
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
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createPitComplexStructureGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Pit-complex structure graphics require a finite track curve')
  }

  const layout = PIT_COMPLEX_STRUCTURE_LAYOUTS[venue]
    ?? PIT_COMPLEX_STRUCTURE_LAYOUTS.apex
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const parts = []
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, layout.progress, point, tangent, side)

  const remapAtlasQuadrant = (
    geometry,
    column,
    row,
    cropU = 1,
    cropV = 1,
  ) => {
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row * 0.5 + atlasInset
    const maxV = (row + 1) * 0.5 - atlasInset
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      const croppedU = 0.5 + (uvs.getX(vertex) - 0.5) * cropU
      const croppedV = 0.5 + (uvs.getY(vertex) - 0.5) * cropV
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, croppedU),
        THREE.MathUtils.lerp(minV, maxV, croppedV),
      )
    }
    uvs.needsUpdate = true
  }

  const addFace = ({
    center,
    across,
    vertical,
    normal,
    width,
    height,
    module,
    color = '#ffffff',
    cropU = 1,
    cropV = 1,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, module[0], module[1], cropU, cropV)
    addVertexColor(geometry, color)
    parts.push(geometry)
  }

  const getBoxCenter = box => point.clone()
    .addScaledVector(side, box.lateral)
    .addScaledVector(WORLD_UP, box.centerY)

  const addSegmentedLongFaces = ({
    box,
    center,
    maxPanelLength,
    module,
  }) => {
    const [width, height, length] = box.size
    const panelCount = Math.ceil(length / maxPanelLength)
    const panelLength = length / panelCount
    for (const sideSign of [-1, 1]) {
      const normal = side.clone().multiplyScalar(sideSign)
      const across = tangent.clone().multiplyScalar(-sideSign)
      for (let panel = 0; panel < panelCount; panel += 1) {
        const along = (panel - (panelCount - 1) / 2) * panelLength
        addFace({
          center: center.clone()
            .addScaledVector(side, sideSign * (width / 2 + faceOffset))
            .addScaledVector(tangent, along),
          across,
          vertical: WORLD_UP,
          normal,
          width: panelLength,
          height,
          module,
        })
      }
    }
    return { panelCount, panelLength }
  }

  const addEndFaces = ({ box, center, module }) => {
    const [width, height, length] = box.size
    for (const endSign of [-1, 1]) {
      const normal = tangent.clone().multiplyScalar(endSign)
      addFace({
        center: center.clone().addScaledVector(
          tangent,
          endSign * (length / 2 + faceOffset),
        ),
        across: side.clone().multiplyScalar(endSign),
        vertical: WORLD_UP,
        normal,
        width,
        height,
        module,
      })
    }
  }

  const buildingCenter = getBoxCenter(layout.building)
  addSegmentedLongFaces({
    box: layout.building,
    center: buildingCenter,
    maxPanelLength: layout.maxPanelLength,
    module: [0, 1],
  })
  addEndFaces({
    box: layout.building,
    center: buildingCenter,
    module: [1, 1],
  })

  const roofCenter = getBoxCenter(layout.roof)
  const [roofWidth, roofHeight, roofLength] = layout.roof.size
  const roofPanelCount = Math.ceil(roofLength / layout.maxPanelLength)
  const roofPanelLength = roofLength / roofPanelCount
  for (let panel = 0; panel < roofPanelCount; panel += 1) {
    const along = (panel - (roofPanelCount - 1) / 2) * roofPanelLength
    const panelCenter = roofCenter.clone().addScaledVector(tangent, along)
    for (const surfaceSign of [-1, 1]) {
      const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
      addFace({
        center: panelCenter.clone().addScaledVector(
          normal,
          roofHeight / 2 + faceOffset,
        ),
        across: side,
        vertical: tangent.clone().multiplyScalar(-surfaceSign),
        normal,
        width: roofWidth,
        height: roofPanelLength,
        module: surfaceSign > 0 ? [0, 0] : [1, 0],
      })
    }
    for (const sideSign of [-1, 1]) {
      const normal = side.clone().multiplyScalar(sideSign)
      addFace({
        center: panelCenter.clone().addScaledVector(
          side,
          sideSign * (roofWidth / 2 + faceOffset),
        ),
        across: tangent.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal,
        width: roofPanelLength,
        height: roofHeight,
        module: [1, 1],
      })
    }
  }
  addEndFaces({
    box: layout.roof,
    center: roofCenter,
    module: [1, 1],
  })

  if (layout.pitWall) {
    const pitWallCenter = getBoxCenter(layout.pitWall)
    addSegmentedLongFaces({
      box: layout.pitWall,
      center: pitWallCenter,
      maxPanelLength: layout.pitWall.maxPanelLength,
      module: [1, 1],
    })
    addEndFaces({
      box: layout.pitWall,
      center: pitWallCenter,
      module: [1, 1],
    })
  }

  const glass = PIT_GARAGE_GLASS_LAYOUTS[venue]
    ?? PIT_GARAGE_GLASS_LAYOUTS.apex
  const [glassWidth, glassHeight, glassLength] = glass.size
  const glassPoint = new THREE.Vector3()
  const glassTangent = new THREE.Vector3()
  const glassSide = new THREE.Vector3()
  getTrackFrame(curve, glass.progress, glassPoint, glassTangent, glassSide)
  const glassCenter = glassPoint
    .addScaledVector(glassSide, glass.lateral)
    .addScaledVector(WORLD_UP, glass.centerY)
  for (const surfaceSign of [-1, 1]) {
    const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
    addFace({
      center: glassCenter.clone().addScaledVector(
        normal,
        glassHeight / 2 + faceOffset,
      ),
      across: glassSide,
      vertical: glassTangent.clone().multiplyScalar(-surfaceSign),
      normal,
      width: glassWidth,
      height: glassLength,
      module: surfaceSign > 0 ? [0, 0] : [1, 0],
      cropU: glassWidth / glassLength,
    })
  }
  for (const endSign of [-1, 1]) {
    const normal = glassTangent.clone().multiplyScalar(endSign)
    addFace({
      center: glassCenter.clone().addScaledVector(
        normal,
        glassLength / 2 + faceOffset,
      ),
      across: glassSide.clone().multiplyScalar(endSign),
      vertical: WORLD_UP,
      normal,
      width: glassWidth,
      height: glassHeight,
      module: [1, 1],
      cropU: glassWidth / glassHeight,
    })
  }

  const addBoxSurfaces = ({
    progress,
    lateral,
    centerY,
    size,
    color,
    along = 0,
    preservePhysicalAspect = false,
    verticalModule = [1, 1],
    surfaceOffset = faceOffset,
  }) => {
    const [roofWidth, roofHeight, roofLength] = size
    const roofPoint = new THREE.Vector3()
    const roofTangent = new THREE.Vector3()
    const roofSide = new THREE.Vector3()
    getTrackFrame(curve, progress, roofPoint, roofTangent, roofSide)
    const localRoofCenter = roofPoint
      .addScaledVector(roofSide, lateral)
      .addScaledVector(roofTangent, along)
      .addScaledVector(WORLD_UP, centerY)

    const physicalCrop = (width, height) => {
      if (!preservePhysicalAspect) return { cropU: 1, cropV: 1 }
      const maxDimension = Math.max(width, height)
      return {
        cropU: width / maxDimension,
        cropV: height / maxDimension,
      }
    }

    for (const surfaceSign of [-1, 1]) {
      const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
      addFace({
        center: localRoofCenter.clone().addScaledVector(
          normal,
          roofHeight / 2 + surfaceOffset,
        ),
        across: roofSide,
        vertical: roofTangent.clone().multiplyScalar(-surfaceSign),
        normal,
        width: roofWidth,
        height: roofLength,
        module: surfaceSign > 0 ? [0, 0] : [1, 0],
        color,
        ...physicalCrop(roofWidth, roofLength),
      })
    }
    for (const lateralSign of [-1, 1]) {
      const normal = roofSide.clone().multiplyScalar(lateralSign)
      addFace({
        center: localRoofCenter.clone().addScaledVector(
          roofSide,
          lateralSign * (roofWidth / 2 + surfaceOffset),
        ),
        across: roofTangent.clone().multiplyScalar(-lateralSign),
        vertical: WORLD_UP,
        normal,
        width: roofLength,
        height: roofHeight,
        module: verticalModule,
        color,
        ...physicalCrop(roofLength, roofHeight),
      })
    }
    for (const alongSign of [-1, 1]) {
      const normal = roofTangent.clone().multiplyScalar(alongSign)
      addFace({
        center: localRoofCenter.clone().addScaledVector(
          roofTangent,
          alongSign * (roofLength / 2 + surfaceOffset),
        ),
        across: roofSide.clone().multiplyScalar(alongSign),
        vertical: WORLD_UP,
        normal,
        width: roofWidth,
        height: roofHeight,
        module: verticalModule,
        color,
        ...physicalCrop(roofWidth, roofHeight),
      })
    }
  }

  if (venue === 'apex') {
    for (const [index, progress] of MARSHAL_POST_PROGRESS.entries()) {
      addBoxSurfaces({
        progress,
        lateral: (index % 2 === 0 ? -1 : 1) * (roadWidth / 2 + 3.15),
        ...APEX_MARSHAL_POST_ROOF,
      })
    }
    addBoxSurfaces(APEX_PIT_GARAGE_HEADER)
    for (const bay of APEX_PIT_BAY_SERVICE_LAYOUT) {
      addBoxSurfaces({
        ...bay,
        preservePhysicalAspect: true,
      })
    }
    for (const trim of APEX_PIT_BAY_TRIM_LAYOUT) {
      addBoxSurfaces({
        ...trim,
        preservePhysicalAspect: true,
      })
    }
    addBoxSurfaces({
      ...APEX_PIT_APRON_LAYOUT,
      preservePhysicalAspect: true,
    })
    addBoxSurfaces({
      ...APEX_PIT_WALL_ACCENT_LAYOUT,
      preservePhysicalAspect: true,
    })
    for (const pad of APEX_PIT_SERVICE_PAD_LAYOUT) {
      addBoxSurfaces({
        ...pad,
        preservePhysicalAspect: true,
      })
    }
  } else if (venue === 'temple') {
    addBoxSurfaces({
      progress: TEMPLE_TIMING_TOWER_LAYOUT.progress,
      lateral: TEMPLE_TIMING_TOWER_LAYOUT.lateral,
      ...TEMPLE_TIMING_TOWER_CAP,
    })
    for (const floorBand of TEMPLE_TIMING_TOWER_FLOOR_BANDS) {
      addBoxSurfaces(floorBand)
    }
    for (const trim of TEMPLE_PIT_BAY_TRIM_LAYOUT) {
      addBoxSurfaces({
        ...trim,
        preservePhysicalAspect: true,
      })
    }
    // Map Temple's tricolore trim here so every exposed face receives generated detail.
    for (const trim of TEMPLE_START_GANTRY_TRIM_LAYOUT) {
      addBoxSurfaces({
        ...trim,
        preservePhysicalAspect: true,
      })
    }
  }
  if (venue === 'silverstone') {
    // Three rising roof blades echo the Wing silhouette. Reuse the metal
    // quadrant of the shared generated pit-structure atlas on every face.
    for (const along of [-21, 0, 21]) {
      const roof = new THREE.BoxGeometry(12, 0.35, 21.4)
      roof.rotateX(-0.14)
      const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
      matrix.setPosition(point.clone()
        .addScaledVector(side, layout.roof.lateral)
        .addScaledVector(tangent, along)
        .addScaledVector(WORLD_UP, 9.5))
      roof.applyMatrix4(matrix)
      remapAtlasQuadrant(roof, 1, 1)
      addVertexColor(roof, '#ffffff')
      parts.push(roof)
    }
  }
  for (const carrier of GANTRY_ACCENT_CARRIER_LAYOUTS[venue]) {
    addBoxSurfaces({
      ...carrier,
      preservePhysicalAspect: true,
    })
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
