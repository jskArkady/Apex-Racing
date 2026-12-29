import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  COLORS,
  MARSHAL_POST_PROGRESS,
  MEDIA_BRIDGE_PROGRESS,
  ROAD_WIDTH,
  TRACKSIDE_OPERATIONS_BODY_LAYOUTS,
} from '../geometry/layout.js'
import {
  addVertexColor,
  getTrackFrame,
  pushTrackBox,
  pushTrackCylinder,
  WORLD_UP,
} from '../geometry/primitives.js'
import {
  APEX_MARSHAL_WINDOW_SURFACE_LAYOUT,
  APEX_MARSHAL_WINDOW_SURFACE_VARIANTS,
  APEX_PIT_STAFF_APPROACH_PROGRESS_OFFSET,
  APEX_PIT_STAFF_LAYOUT,
  APEX_RACE_CONTROL_LAYOUT,
  APEX_RACE_CONTROL_ROOF_LAYOUT,
  APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS,
  APEX_TENT_CANOPY_LAYOUT,
  APEX_TIMING_MAST_LAYOUT,
  APEX_TOWER_RING_LAYOUT,
  APEX_VENUE_FACADE_LAYOUT,
} from './apexLayout.js'

export function createApexTentCanopyGeometry(curve) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Tent-canopy graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const parts = []
  const mapAtlasVariant = (geometry, variant) => {
    const column = variant % 2
    const row = Math.floor(variant / 2)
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
  }

  const addTrackSurface = ({
    geometry,
    progress,
    lateral,
    centerY,
    along = 0,
    variant,
    color = '#ffffff',
  }) => {
    mapAtlasVariant(geometry, variant)
    addVertexColor(geometry, color)
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    point
      .addScaledVector(side, lateral)
      .addScaledVector(tangent, along)
    point.y += centerY
    const rotationMatrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    const matrix = new THREE.Matrix4().compose(
      point,
      new THREE.Quaternion().setFromRotationMatrix(rotationMatrix),
      new THREE.Vector3(1, 1, 1),
    )
    geometry.applyMatrix4(matrix)
    parts.push(geometry)
  }

  for (const canopy of APEX_TENT_CANOPY_LAYOUT) {
    addTrackSurface({
      geometry: new THREE.ConeGeometry(canopy.radius, canopy.height, 4),
      ...canopy,
    })
  }

  const tower = APEX_VENUE_FACADE_LAYOUT.tower
  const crown = tower.crown
  for (let peak = 0; peak < crown.count; peak += 1) {
    const angle = peak / crown.count * Math.PI * 2
    addTrackSurface({
      geometry: new THREE.ConeGeometry(
        crown.radius,
        crown.height,
        crown.segments,
      ),
      progress: tower.progress,
      lateral: tower.lateral + Math.cos(angle) * crown.orbitRadius,
      centerY: crown.centerY,
      along: Math.sin(angle) * crown.orbitRadius,
      variant: crown.variants[peak % crown.variants.length],
    })
  }

  for (const building of APEX_VENUE_FACADE_LAYOUT.hospitality) {
    addTrackSurface({
      geometry: new THREE.BoxGeometry(...building.roof.size),
      progress: building.progress,
      lateral: building.lateral,
      centerY: building.roof.centerY,
      variant: building.roof.variant,
    })
  }

  addTrackSurface({
    geometry: new THREE.BoxGeometry(...tower.flag.size),
    progress: tower.progress,
    lateral: tower.lateral + tower.flag.lateralOffset,
    centerY: tower.flag.centerY,
    variant: tower.flag.variant,
    color: tower.flag.tint,
  })

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Apex canopy surface geometry could not be merged')
  merged.name = 'apex-canopy-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createApexPitStaffBillboardGeometry(curve) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Pit-staff graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const parts = []
  for (const staff of APEX_PIT_STAFF_LAYOUT) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, staff.progress, point, tangent, side)
    const center = point.clone()
      .addScaledVector(side, staff.lateral)
      .addScaledVector(tangent, staff.along)
    const approachPoint = curve.getPointAt(
      ((staff.progress - APEX_PIT_STAFF_APPROACH_PROGRESS_OFFSET) % 1 + 1) % 1,
    )
    const normal = approachPoint.sub(center).setY(0)
    if (normal.lengthSq() < 1e-8) normal.copy(side)
    else normal.normalize()
    const across = new THREE.Vector3()
      .crossVectors(WORLD_UP, normal)
      .normalize()
    center.addScaledVector(WORLD_UP, staff.height / 2 + 0.006)

    const geometry = new THREE.PlaneGeometry(1.35, staff.height)
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const column = staff.variant % 2
    const row = Math.floor(staff.variant / 2)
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

export function getApexRaceControlFacadeLayout(roadWidth = ROAD_WIDTH) {
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Apex race-control graphics require a usable road width')
  }

  const structure = APEX_RACE_CONTROL_LAYOUT
  const [structureWidth, structureHeight, structureLength] = structure.size
  const floorHeight = structureHeight / structure.floors
  const faceOffset = 0.012
  const centerLateral = roadWidth / 2 + structure.lateralOffsetFromRoad
  const layout = []

  for (let floor = 0; floor < structure.floors; floor += 1) {
    const centerY = floorHeight * (floor + 0.5)
    for (const faceSign of [-1, 1]) {
      layout.push(Object.freeze({
        kind: faceSign < 0 ? 'trackFacingFloor' : 'outerServiceFloor',
        progress: structure.progress,
        faceAxis: 'side',
        faceSign,
        lateral: centerLateral + faceSign * (structureWidth / 2 + faceOffset),
        along: 0,
        centerY,
        width: structureLength - 0.08,
        height: floorHeight - 0.06,
        variant: faceSign < 0 ? floor % 2 : 2 + floor % 2,
      }))
    }
    for (const endSign of [-1, 1]) {
      layout.push(Object.freeze({
        kind: endSign < 0 ? 'approachEndFloor' : 'departureEndFloor',
        progress: structure.progress,
        faceAxis: 'end',
        faceSign: endSign,
        lateral: centerLateral,
        along: endSign * (structureLength / 2 + faceOffset),
        centerY,
        width: structureWidth - 0.08,
        height: floorHeight - 0.06,
        variant: 2 + ((floor + (endSign > 0 ? 1 : 0)) % 2),
      }))
    }
  }

  return Object.freeze(layout)
}

export function createApexRaceControlFacadeGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Apex race-control graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const parts = []
  for (const panel of getApexRaceControlFacadeLayout(roadWidth)) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, panel.progress, point, tangent, side)
    const normal = panel.faceAxis === 'side'
      ? side.clone().multiplyScalar(panel.faceSign)
      : tangent.clone().multiplyScalar(panel.faceSign)
    const across = panel.faceAxis === 'side'
      ? tangent.clone().multiplyScalar(-panel.faceSign)
      : side.clone().multiplyScalar(panel.faceSign)
    const center = point.clone()
      .addScaledVector(side, panel.lateral)
      .addScaledVector(tangent, panel.along)
      .addScaledVector(WORLD_UP, panel.centerY)
    const geometry = new THREE.PlaneGeometry(panel.width, panel.height)
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const column = panel.variant % 2
    const row = Math.floor(panel.variant / 2)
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

export function createApexRaceControlRoofSurfaceGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Apex race-control roof graphics require a finite track curve')
  }

  const structure = APEX_RACE_CONTROL_LAYOUT
  const roof = APEX_RACE_CONTROL_ROOF_LAYOUT
  const [structureWidth, structureHeight, structureLength] = structure.size
  const capWidth = structureWidth + roof.edgeOverhang
  const capLength = structureLength + roof.edgeOverhang
  const parts = []
  const atlasInset = 1 / 1024

  const remapFace = (
    geometry,
    materialIndex,
    variant,
    physicalU,
    physicalV,
  ) => {
    const group = geometry.groups.find(entry => (
      entry.materialIndex === materialIndex
    ))
    const index = geometry.getIndex()
    const vertices = new Set(
      Array.from(index.array.slice(group.start, group.start + group.count)),
    )
    const column = variant % 2
    const row = Math.floor(variant / 2)
    const moduleCenterU = column * 0.5 + 0.25
    const moduleCenterV = row === 0 ? 0.75 : 0.25
    const maxDimension = Math.max(physicalU, physicalV)
    const moduleSpanU = (0.5 - atlasInset * 2) * physicalU / maxDimension
    const moduleSpanV = (0.5 - atlasInset * 2) * physicalV / maxDimension
    const minU = moduleCenterU - moduleSpanU / 2
    const maxU = moduleCenterU + moduleSpanU / 2
    const minV = moduleCenterV - moduleSpanV / 2
    const maxV = moduleCenterV + moduleSpanV / 2
    const uvs = geometry.getAttribute('uv')
    for (const vertex of vertices) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
  }

  const capHeight = roof.capHeight
  const geometry = new THREE.BoxGeometry(capWidth, capHeight, capLength)
  const variants = [
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.roofFascia,
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.roofFascia,
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.roofTop,
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.underside,
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.serviceEnd,
    APEX_RACE_CONTROL_ROOF_SURFACE_VARIANTS.serviceEnd,
  ]
  const dimensions = [
    [capLength, capHeight],
    [capLength, capHeight],
    [capWidth, capLength],
    [capWidth, capLength],
    [capWidth, capHeight],
    [capWidth, capHeight],
  ]
  for (let face = 0; face < variants.length; face += 1) {
    remapFace(geometry, face, variants[face], ...dimensions[face])
  }

  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, structure.progress, point, tangent, side)
  point
    .addScaledVector(
      side,
      roadWidth / 2 + structure.lateralOffsetFromRoad,
    )
    .addScaledVector(
      WORLD_UP,
      structure.centerY
        + structureHeight / 2
        - capHeight / 2
        + roof.faceOffset,
    )
  const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
  matrix.setPosition(point)
  geometry.applyMatrix4(matrix)
  geometry.getAttribute('uv').needsUpdate = true
  parts.push(geometry)

  const merged = mergeGeometries(parts)
  for (const part of parts) part.dispose()
  if (!merged) {
    throw new Error('Apex race-control roof surface geometry could not be merged')
  }
  merged.name = 'apex-race-control-roof-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createApexMarshalWindowSurfaceGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Apex marshal-window graphics require a finite track curve')
  }
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Apex marshal-window graphics require a usable road width')
  }

  const layout = APEX_MARSHAL_WINDOW_SURFACE_LAYOUT
  const atlasInset = 1 / 1024
  const [width, height, length] = layout.size
  const expandedSize = [
    width + layout.faceOffset * 2,
    height + layout.faceOffset * 2,
    length + layout.faceOffset * 2,
  ]
  const variants = [
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.frameTrim,
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.frameTrim,
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.windowGlass,
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.underside,
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.serviceFascia,
    APEX_MARSHAL_WINDOW_SURFACE_VARIANTS.serviceFascia,
  ]
  const dimensions = [
    [expandedSize[2], expandedSize[1]],
    [expandedSize[2], expandedSize[1]],
    [expandedSize[0], expandedSize[2]],
    [expandedSize[0], expandedSize[2]],
    [expandedSize[0], expandedSize[1]],
    [expandedSize[0], expandedSize[1]],
  ]
  const parts = []

  const remapFace = (geometry, materialIndex, variant, physicalU, physicalV) => {
    const group = geometry.groups.find(entry => (
      entry.materialIndex === materialIndex
    ))
    const index = geometry.getIndex()
    const vertices = new Set(
      Array.from(index.array.slice(group.start, group.start + group.count)),
    )
    const column = variant % 2
    const row = Math.floor(variant / 2)
    const centerU = column * 0.5 + 0.25
    const centerV = row === 0 ? 0.75 : 0.25
    const maxDimension = Math.max(physicalU, physicalV)
    const spanU = (0.5 - atlasInset * 2) * physicalU / maxDimension
    const spanV = (0.5 - atlasInset * 2) * physicalV / maxDimension
    const minU = centerU - spanU / 2
    const maxU = centerU + spanU / 2
    const minV = centerV - spanV / 2
    const maxV = centerV + spanV / 2
    const uvs = geometry.getAttribute('uv')
    for (const vertex of vertices) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, uvs.getX(vertex)),
        THREE.MathUtils.lerp(minV, maxV, uvs.getY(vertex)),
      )
    }
  }

  for (const [index, progress] of MARSHAL_POST_PROGRESS.entries()) {
    const sideSign = index % 2 === 0 ? -1 : 1
    const lateral = (
      sideSign * (roadWidth / 2 + layout.lateralFromRoad)
      + sideSign * layout.lateralOffset
    )
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    point
      .addScaledVector(side, lateral)
      .addScaledVector(
        WORLD_UP,
        layout.centerY,
      )
    const geometry = new THREE.BoxGeometry(...expandedSize)
    for (let face = 0; face < variants.length; face += 1) {
      remapFace(geometry, face, variants[face], ...dimensions[face])
    }
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(point)
    geometry.applyMatrix4(matrix)
    addVertexColor(geometry, COLORS.glass)
    geometry.getAttribute('uv').needsUpdate = true
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) {
    throw new Error('Apex marshal-window surface geometry could not be merged')
  }
  merged.name = 'apex-marshal-window-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createApexVenueFacadeGeometry(curve) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Apex venue graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const faceOffset = 0.025
  const parts = []

  const addFacade = ({
    width,
    height,
    center,
    normal,
    column,
    row,
  }) => {
    const across = new THREE.Vector3()
      .crossVectors(WORLD_UP, normal)
      .normalize()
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

  const tower = APEX_VENUE_FACADE_LAYOUT.tower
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
  const towerCenter = towerPoint.clone()
    .addScaledVector(towerSide, tower.lateral)
    .addScaledVector(WORLD_UP, tower.centerY)
  const panelRadius = tower.radius + faceOffset
  const panelWidth = (
    2 * panelRadius * Math.tan(Math.PI / tower.panels) + 0.04
  )

  for (let panel = 0; panel < tower.panels; panel += 1) {
    const angle = panel / tower.panels * Math.PI * 2
    const normal = towerSide.clone()
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(towerTangent, Math.sin(angle))
      .normalize()
    addFacade({
      width: panelWidth,
      height: tower.height,
      center: towerCenter.clone().addScaledVector(normal, panelRadius),
      normal,
      column: panel % 2,
      row: 1,
    })
  }

  for (const [buildingIndex, building] of (
    APEX_VENUE_FACADE_LAYOUT.hospitality.entries()
  )) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, building.progress, point, tangent, side)
    const [width, height, length] = building.size
    const center = point.clone()
      .addScaledVector(side, building.lateral)
      .addScaledVector(WORLD_UP, height / 2)

    for (const [faceIndex, face] of [
      { axis: side, sign: -1, width: length, offset: width / 2 },
      { axis: side, sign: 1, width: length, offset: width / 2 },
      { axis: tangent, sign: -1, width, offset: length / 2 },
      { axis: tangent, sign: 1, width, offset: length / 2 },
    ].entries()) {
      const normal = face.axis.clone().multiplyScalar(face.sign)
      addFacade({
        width: face.width - 0.08,
        height: height - 0.08,
        center: center.clone().addScaledVector(
          normal,
          face.offset + faceOffset,
        ),
        normal,
        column: (buildingIndex + faceIndex) % 2,
        row: 0,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createApexTowerRingSurfaceGeometry(curve) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Apex tower-ring graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const radialInset = 0.01
  const parts = []
  const tower = APEX_VENUE_FACADE_LAYOUT.tower
  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, tower.progress, point, tangent, side)
  const towerBase = point.clone().addScaledVector(side, tower.lateral)

  const remapAtlasVariant = (geometry, variant) => {
    const column = variant % 2
    const row = Math.floor(variant / 2)
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row === 0 ? 0.5 + atlasInset : atlasInset
    const maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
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

  const applyWorldTransform = (geometry, center) => {
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
  }

  for (const ring of APEX_TOWER_RING_LAYOUT) {
    const innerRadius = ring.innerRadius > 0
      ? ring.innerRadius + radialInset
      : radialInset
    const outerRadius = ring.radius - radialInset
    if (innerRadius >= outerRadius) {
      throw new RangeError(`Apex tower ring ${ring.kind} has no visible radial span`)
    }

    for (const surfaceSign of [1, -1]) {
      const geometry = new THREE.RingGeometry(
        innerRadius,
        outerRadius,
        ring.segments,
        1,
      )
      geometry.rotateX(surfaceSign > 0 ? -Math.PI / 2 : Math.PI / 2)
      const center = towerBase.clone().addScaledVector(
        WORLD_UP,
        ring.centerY + surfaceSign * (ring.height / 2 + faceOffset),
      )
      applyWorldTransform(geometry, center)
      remapAtlasVariant(
        geometry,
        surfaceSign > 0 ? ring.topVariant : ring.undersideVariant,
      )
      addVertexColor(geometry, ring.tint)
      parts.push(geometry)
    }

    const fascia = new THREE.CylinderGeometry(
      ring.radius + faceOffset,
      ring.radius + faceOffset,
      ring.height - faceOffset * 2,
      ring.segments,
      1,
      true,
    )
    applyWorldTransform(
      fascia,
      towerBase.clone().addScaledVector(WORLD_UP, ring.centerY),
    )
    remapAtlasVariant(fascia, ring.fasciaVariant)
    addVertexColor(fascia, ring.tint)
    parts.push(fascia)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Apex tower-ring surface geometry could not be merged')
  merged.name = 'apex-tower-ring-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function addApexLandmarks(parts, curve, roadWidth = ROAD_WIDTH) {
  // Sakhir's timing structures are concentrated around the pit complex.
  const raceControl = APEX_RACE_CONTROL_LAYOUT
  pushTrackBox(
    parts,
    curve,
    raceControl.progress,
    roadWidth / 2 + raceControl.lateralOffsetFromRoad,
    raceControl.centerY,
    raceControl.size,
    COLORS.dark,
  )

  const timingMastLateral = -roadWidth / 2 + APEX_TIMING_MAST_LAYOUT.lateralOffsetFromRoad
  pushTrackBox(
    parts,
    curve,
    APEX_TIMING_MAST_LAYOUT.progress,
    timingMastLateral,
    APEX_TIMING_MAST_LAYOUT.pole.centerY,
    APEX_TIMING_MAST_LAYOUT.pole.size,
    COLORS.steel,
  )
  for (const [index, crossbar] of APEX_TIMING_MAST_LAYOUT.crossbars.entries()) {
    pushTrackBox(
      parts,
      curve,
      APEX_TIMING_MAST_LAYOUT.progress,
      timingMastLateral,
      crossbar.centerY,
      crossbar.size,
      index === 0 ? COLORS.warm : COLORS.gold,
    )
  }

  // Repeated media bridges and marshal posts establish a believable FIA-grade
  // venue rhythm without relying on copyrighted sponsor textures.
  for (const progress of MEDIA_BRIDGE_PROGRESS) {
    for (const lateral of [-roadWidth / 2 - 1.15, roadWidth / 2 + 1.15]) {
      pushTrackBox(parts, curve, progress, lateral, 2.8, [0.34, 5.6, 0.34], COLORS.steel)
    }
    pushTrackBox(parts, curve, progress, 0, 5.5, [roadWidth + 2.8, 0.72, 0.68], COLORS.dark)
  }

  const windowLayout = APEX_MARSHAL_WINDOW_SURFACE_LAYOUT
  for (const [index, progress] of MARSHAL_POST_PROGRESS.entries()) {
    const side = index % 2 === 0 ? -1 : 1
    const lateral = side * (roadWidth / 2 + windowLayout.lateralFromRoad)
    pushTrackBox(
      parts,
      curve,
      progress,
      lateral,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.marshalPost.centerY,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.marshalPost.size,
      COLORS.dark,
    )
    // Keep the original glass volume for its established shadow silhouette;
    // the generated marshal-window mesh adds the readable player-facing trim.
    pushTrackBox(
      parts,
      curve,
      progress,
      lateral + side * windowLayout.lateralOffset,
      windowLayout.centerY,
      windowLayout.size,
      COLORS.glass,
    )
  }
}

export function addApexSignature(parts, curve) {
  // Official race photography is dominated by the dark cylindrical VIP tower,
  // bright horizontal light bands and its ring of tent-like roof peaks.
  const {
    progress: towerProgress,
    lateral: towerLateral,
  } = APEX_VENUE_FACADE_LAYOUT.tower
  pushTrackCylinder(parts, curve, towerProgress, towerLateral, 13, 7.25, 26, COLORS.navy, 0, 20)
  for (let floor = 0; floor < 8; floor += 1) {
    const floorY = 2.15 + floor * 3.15
    pushTrackCylinder(parts, curve, towerProgress, towerLateral, floorY, 7.8, 0.38, COLORS.cream, 0, 20)
    pushTrackCylinder(
      parts,
      curve,
      towerProgress,
      towerLateral,
      floorY + 1.38,
      7.38,
      0.16,
      floor % 2 === 0 ? COLORS.cyan : COLORS.gold,
      0,
      20,
    )
  }
  pushTrackCylinder(parts, curve, towerProgress, towerLateral, 26.3, 8.5, 0.45, COLORS.steel, 0, 20)
  // The crown cones, flag, flagpole, and hospitality roof caps live in the
  // generated canopy and structural surface geometries so their atlases own
  // every visible face without duplicate solid-colour geometry underneath.

  for (const building of APEX_VENUE_FACADE_LAYOUT.hospitality) {
    pushTrackBox(
      parts,
      curve,
      building.progress,
      building.lateral,
      building.size[1] / 2,
      building.size,
      COLORS.sand,
    )
  }

}
