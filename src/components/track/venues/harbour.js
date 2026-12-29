import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLORS, PIT_COMPLEX_STRUCTURE_LAYOUTS, ROAD_WIDTH } from '../geometry/layout.js'
import {
  addVertexColor,
  getTrackFrame,
  getTurnSide,
  pushTrackBox,
  pushTrackBoxBanked,
  pushWorldBox,
  WORLD_UP,
} from '../geometry/primitives.js'
import { addGrandstands } from '../geometry/grandstands.js'
import {
  getHarbourTunnelLayout,
  getHarbourTunnelLightingLayout,
  HARBOUR_MARINA_LAYOUT,
  HARBOUR_RETAINING_WALL_LAYOUT,
  HARBOUR_SWIMMING_POOL_PANELS,
  HARBOUR_TUNNEL_ROOF_CENTER_Y,
  HARBOUR_TUNNEL_ROOF_HEIGHT,
  HARBOUR_TUNNEL_ROOF_UNDERSIDE,
  HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET,
  HARBOUR_TUNNEL_SIDE_WALL_WIDTH,
  HARBOUR_TUNNEL_STRUCTURAL_RIB,
  HARBOUR_WATER,
  HARBOUR_YACHT_LAYOUT,
} from './harbourLayout.js'

export const HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS = Object.freeze({
  roofTop: 0,
  roofFasciaSoffit: 1,
  balconyStone: 2,
  glassBand: 3,
})
export const HARBOUR_HAIRPIN_ISLAND_LAYOUT = Object.freeze({
  progress: 0.234,
  lateralFromTurnCenter: 11.2,
  centerY: 0.22,
  radius: 3.4,
  height: 0.4,
  segments: 10,
  tileSize: 3,
  color: '#19391f',
})
const HARBOUR_BUILDING_LENGTH = 13
const HARBOUR_APARTMENT_UPPER_SURFACE_LAYOUT = Object.freeze({
  roof: Object.freeze({
    widthOverhang: 1.1,
    height: 0.7,
    length: 14,
    centerYOffset: 0.45,
  }),
  floors: Object.freeze({
    start: 3,
    step: 3.2,
    topClearance: 1,
  }),
  glass: Object.freeze({
    wallOffset: 0.08,
    size: Object.freeze([0.12, 0.24, 10.8]),
  }),
  balcony: Object.freeze({
    wallOffset: 0.52,
    centerYOffset: -0.58,
    size: Object.freeze([1.15, 0.16, 14.2]),
  }),
})
export const HARBOUR_BUILDINGS = Object.freeze([
  { progress: 0.08, lateral: 16, height: 22, width: 11, color: COLORS.cream },
  { progress: 0.11, lateral: 38, height: 31, width: 12, color: COLORS.apartment },
  { progress: 0.14, lateral: 32, height: 29, width: 12, color: COLORS.salmon },
  { progress: 0.175, lateral: 18, height: 36, width: 14, color: COLORS.cream },
  { progress: 0.21, lateral: -34, height: 25, width: 10, color: COLORS.apartment },
  { progress: 0.255, lateral: 39, height: 23, width: 11, color: COLORS.salmon },
  { progress: 0.29, lateral: 30, height: 34, width: 13, color: COLORS.cream },
  { progress: 0.36, lateral: -31, height: 20, width: 10, color: COLORS.salmon },
  { progress: 0.405, lateral: 34, height: 28, width: 12, color: COLORS.apartment },
  { progress: 0.61, lateral: -36, height: 24, width: 11, color: COLORS.cream },
  { progress: 0.68, lateral: 38, height: 30, width: 13, color: COLORS.salmon },
  { progress: 0.79, lateral: -39, height: 32, width: 13, color: COLORS.apartment },
  { progress: 0.88, lateral: 32, height: 27, width: 11, color: COLORS.apartment },
  { progress: 0.94, lateral: -41, height: 24, width: 12, color: COLORS.cream },
].map(building => Object.freeze(building)))

export function createHarbourHairpinIslandSurfaceGeometry(curve) {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Harbour hairpin island requires a finite track curve')
  }

  const layout = HARBOUR_HAIRPIN_ISLAND_LAYOUT
  const geometry = new THREE.CylinderGeometry(
    layout.radius,
    layout.radius,
    layout.height,
    layout.segments,
  )
  const positions = geometry.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  const uvs = geometry.getAttribute('uv')
  const circumferenceRepeat = Math.PI * 2 * layout.radius / layout.tileSize
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const x = positions.getX(vertex)
    const y = positions.getY(vertex)
    const z = positions.getZ(vertex)
    if (Math.abs(normals.getY(vertex)) > 0.9) {
      uvs.setXY(
        vertex,
        (x + layout.radius) / layout.tileSize,
        (z + layout.radius) / layout.tileSize,
      )
    } else {
      const angle = Math.atan2(z, x)
      uvs.setXY(
        vertex,
        (angle / (Math.PI * 2) + 0.5) * circumferenceRepeat,
        (y + layout.height / 2) / layout.tileSize,
      )
    }
  }
  uvs.needsUpdate = true
  addVertexColor(geometry, layout.color)

  const point = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  getTrackFrame(curve, layout.progress, point, tangent, side)
  point.addScaledVector(
    side,
    getTurnSide(curve, layout.progress) * layout.lateralFromTurnCenter,
  )
  point.y += layout.centerY
  const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
  matrix.setPosition(point)
  geometry.applyMatrix4(matrix)
  geometry.name = 'harbour-hairpin-island-surface-geometry'
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function createHarbourBuildingFacadeGeometry(curve) {
  const roadFacadeWidth = HARBOUR_BUILDING_LENGTH - 0.45
  const faceOffset = 0.025
  const atlasInset = 1 / 1024
  const parts = []

  for (const [buildingIndex, building] of HARBOUR_BUILDINGS.entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, building.progress, point, tangent, side)

    const sideSign = Math.sign(building.lateral) || 1
    const panelHeight = building.height - 0.3
    const facadeCenter = point.clone()
      .addScaledVector(
        side,
        building.lateral - sideSign * (building.width / 2 + faceOffset),
      )
      .addScaledVector(WORLD_UP, building.height / 2 + 0.03)

    const addFacade = ({
      width,
      center,
      across,
      normal,
      variant,
    }) => {
      const geometry = new THREE.PlaneGeometry(width, panelHeight)
      const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
      matrix.setPosition(center)
      geometry.applyMatrix4(matrix)

      const moduleMin = variant * 0.25 + atlasInset
      const moduleMax = (variant + 1) * 0.25 - atlasInset
      const uvs = geometry.getAttribute('uv')
      for (let vertex = 0; vertex < uvs.count; vertex += 1) {
        uvs.setX(vertex, THREE.MathUtils.lerp(
          moduleMin,
          moduleMax,
          uvs.getX(vertex),
        ))
      }
      uvs.needsUpdate = true
      parts.push(geometry)
    }

    addFacade({
      width: roadFacadeWidth,
      center: facadeCenter,
      across: tangent.clone().multiplyScalar(sideSign),
      normal: side.clone().multiplyScalar(-sideSign),
      variant: buildingIndex % 4,
    })

    // Tight street-circuit turns expose even the nominally outside face.
    addFacade({
      width: roadFacadeWidth,
      center: point.clone()
        .addScaledVector(
          side,
          building.lateral + sideSign * (building.width / 2 + faceOffset),
        )
        .addScaledVector(WORLD_UP, building.height / 2 + 0.03),
      across: tangent.clone().multiplyScalar(-sideSign),
      normal: side.clone().multiplyScalar(sideSign),
      variant: (buildingIndex + 3) % 4,
    })

    // Both approach and departure views expose a tower's short end face.
    for (const endSign of [-1, 1]) {
      addFacade({
        width: building.width - 0.15,
        center: point.clone()
          .addScaledVector(side, building.lateral)
          .addScaledVector(
            tangent,
            endSign * (HARBOUR_BUILDING_LENGTH / 2 + faceOffset),
          )
          .addScaledVector(WORLD_UP, building.height / 2 + 0.03),
        across: side.clone().multiplyScalar(endSign),
        normal: tangent.clone().multiplyScalar(endSign),
        variant: (
          buildingIndex + (endSign < 0 ? 1 : 2)
        ) % 4,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

function getHarbourApartmentUpperSurfaceLayout() {
  const layout = []
  const dimensions = HARBOUR_APARTMENT_UPPER_SURFACE_LAYOUT

  for (const building of HARBOUR_BUILDINGS) {
    const sideSign = Math.sign(building.lateral) || 1
    layout.push({
      kind: 'roof',
      progress: building.progress,
      lateral: building.lateral,
      centerY: building.height + dimensions.roof.centerYOffset,
      size: [
        building.width + dimensions.roof.widthOverhang,
        dimensions.roof.height,
        dimensions.roof.length,
      ],
      color: COLORS.terracotta,
    })

    for (
      let floor = dimensions.floors.start;
      floor < building.height - dimensions.floors.topClearance;
      floor += dimensions.floors.step
    ) {
      layout.push({
        kind: 'glass',
        progress: building.progress,
        lateral: building.lateral - sideSign * (
          building.width / 2 + dimensions.glass.wallOffset
        ),
        centerY: floor,
        size: [...dimensions.glass.size],
        color: COLORS.glass,
      })
      layout.push({
        kind: 'balcony',
        progress: building.progress,
        lateral: building.lateral - sideSign * (
          building.width / 2 + dimensions.balcony.wallOffset
        ),
        centerY: floor + dimensions.balcony.centerYOffset,
        size: [...dimensions.balcony.size],
        color: COLORS.stone,
      })
    }
  }

  return layout
}

export function createHarbourApartmentUpperSurfaceGeometry(curve) {
  const atlasInset = 1 / 1024
  const parts = []

  const remapFace = (
    geometry,
    materialIndex,
    variant,
    physicalU,
    physicalV,
  ) => {
    const column = variant % 2
    const isTopRow = variant < 2
    const moduleCenterU = column * 0.5 + 0.25
    const moduleCenterV = isTopRow ? 0.75 : 0.25
    const maxDimension = Math.max(physicalU, physicalV)
    const moduleSpanU = (0.5 - atlasInset * 2) * physicalU / maxDimension
    const moduleSpanV = (0.5 - atlasInset * 2) * physicalV / maxDimension
    const minU = moduleCenterU - moduleSpanU / 2
    const maxU = moduleCenterU + moduleSpanU / 2
    const minV = moduleCenterV - moduleSpanV / 2
    const maxV = moduleCenterV + moduleSpanV / 2
    const group = geometry.groups.find(entry => (
      entry.materialIndex === materialIndex
    ))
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

  for (const surface of getHarbourApartmentUpperSurfaceLayout()) {
    const [width, height, length] = surface.size
    const geometry = new THREE.BoxGeometry(width, height, length)
    const defaultVariant = surface.kind === 'balcony'
      ? HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.balconyStone
      : HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.glassBand
    const faceVariants = surface.kind === 'roof'
      ? [
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofFasciaSoffit,
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofFasciaSoffit,
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofTop,
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofFasciaSoffit,
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofFasciaSoffit,
        HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS.roofFasciaSoffit,
      ]
      : Array.from({ length: 6 }, () => defaultVariant)
    const faceDimensions = [
      [length, height],
      [length, height],
      [width, length],
      [width, length],
      [width, height],
      [width, height],
    ]

    for (let face = 0; face < 6; face += 1) {
      remapFace(
        geometry,
        face,
        faceVariants[face],
        ...faceDimensions[face],
      )
    }

    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, surface.progress, point, tangent, side)
    point.addScaledVector(side, surface.lateral)
    point.y += surface.centerY
    const matrix = new THREE.Matrix4().makeBasis(side, WORLD_UP, tangent)
    matrix.setPosition(point)
    geometry.applyMatrix4(matrix)
    addVertexColor(geometry, surface.color)
    geometry.getAttribute('uv').needsUpdate = true
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) {
    throw new Error('Harbour apartment upper surface geometry could not be merged')
  }
  merged.name = 'harbour-apartment-upper-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function addHarbourSignature(parts, curve, roadWidth = ROAD_WIDTH) {
  // Monaco's hairpin precedes the tunnel, which then opens onto the harbour.
  const tunnelLayout = getHarbourTunnelLayout(curve)
  for (const progress of tunnelLayout.progresses) {
    pushTrackBox(
      parts,
      curve,
      progress,
      0,
      HARBOUR_TUNNEL_ROOF_CENTER_Y,
      [roadWidth - 1.5, HARBOUR_TUNNEL_ROOF_HEIGHT, tunnelLayout.panelLength],
      COLORS.tunnel,
    )
    for (const side of [-1, 1]) {
      pushTrackBox(
        parts,
        curve,
        progress,
        side * (
          roadWidth / 2 + HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET
        ),
        HARBOUR_TUNNEL_ROOF_UNDERSIDE / 2,
        [
          HARBOUR_TUNNEL_SIDE_WALL_WIDTH,
          HARBOUR_TUNNEL_ROOF_UNDERSIDE,
          tunnelLayout.panelLength,
        ],
        COLORS.stone,
      )
      pushTrackBoxBanked(
        parts,
        curve,
        progress,
        side * (roadWidth / 2 - 0.25),
        HARBOUR_TUNNEL_ROOF_UNDERSIDE - 0.42,
        [2.8, 0.42, tunnelLayout.panelLength],
        COLORS.tunnel,
        0,
        side * -0.55,
      )
    }
  }

  const tunnelLighting = getHarbourTunnelLightingLayout(curve, roadWidth)
  // Pale structural ribs break up the former uninterrupted black ceiling.
  // Their lower face remains exactly flush with the documented roof underside,
  // so neither the camera nor vehicle clearance contract changes.
  for (const progress of tunnelLighting.progresses) {
    pushTrackBox(
      parts,
      curve,
      progress,
      0,
      HARBOUR_TUNNEL_STRUCTURAL_RIB.centerY,
      [
        roadWidth - HARBOUR_TUNNEL_STRUCTURAL_RIB.widthInset,
        HARBOUR_TUNNEL_STRUCTURAL_RIB.height,
        HARBOUR_TUNNEL_STRUCTURAL_RIB.depth,
      ],
      COLORS.tunnelRib,
    )
  }

  pushWorldBox(
    parts,
    [HARBOUR_WATER.size[0], 0.05, HARBOUR_WATER.size[2]],
    [HARBOUR_WATER.position[0], 0.025, HARBOUR_WATER.position[2]],
    COLORS.marina,
  )
  pushWorldBox(
    parts,
    HARBOUR_MARINA_LAYOUT.quay.size,
    HARBOUR_MARINA_LAYOUT.quay.position,
    COLORS.stone,
  )
  for (const [index, yacht] of HARBOUR_YACHT_LAYOUT.boats.entries()) {
    const { x, z, yaw } = yacht
    const { hull, cabin, upper } = HARBOUR_YACHT_LAYOUT
    // Monaco's harbour is read from behind the Armco. Give the yachts a
    // proper raised superstructure and mast so they remain identifiable from
    // the chase camera instead of reducing to sub-pixel hulls behind the quay.
    pushWorldBox(parts, hull.size, [x, hull.centerY, z + hull.zOffset], COLORS.white, yaw)
    pushWorldBox(parts, cabin.size, [x, cabin.centerY, z + cabin.zOffset], COLORS.white, yaw)
    pushWorldBox(
      parts,
      upper.size,
      [x, upper.centerY, z + upper.zOffset],
      index % 2 === 0 ? COLORS.red : COLORS.marinaLight,
      yaw,
    )
  }

  for (const building of HARBOUR_BUILDINGS) {
    pushTrackBox(
      parts,
      curve,
      building.progress,
      building.lateral,
      building.height / 2,
      [building.width, building.height, HARBOUR_BUILDING_LENGTH],
      building.color,
    )
  }

  // Retaining walls, road furniture and patched asphalt make the opening
  // sector read as a converted city street rather than a permanent circuit.
  for (const progress of HARBOUR_RETAINING_WALL_LAYOUT.progresses) {
    const layout = HARBOUR_RETAINING_WALL_LAYOUT
    pushTrackBox(
      parts,
      curve,
      progress,
      roadWidth / 2 + layout.lateralOffsetFromRoad,
      layout.centerY,
      [layout.width, layout.height, layout.length],
      COLORS.stone,
    )
  }
  // Swimming Pool and compact harbour stands frame the final sector.
  for (const panel of HARBOUR_SWIMMING_POOL_PANELS) {
    pushWorldBox(parts, panel.size, panel.position, panel.color)
  }
  addGrandstands(parts, curve, 'harbour')

  // Short pit buildings avoid crossing the curving street-circuit start line.
  const pitLayout = PIT_COMPLEX_STRUCTURE_LAYOUTS.harbour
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
    COLORS.terracotta,
  )
}
