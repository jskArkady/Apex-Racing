import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COLORS, PIT_STRAIGHT_PROGRESS } from './layout.js'
import { addVertexColor, getTrackFrame, pushTrackBox, WORLD_UP } from './primitives.js'

const CROWD_PALETTE = Object.freeze([
  COLORS.crowdBlue,
  COLORS.crowdAmber,
  COLORS.crowdRed,
  COLORS.crowdPale,
])
export const GRANDSTAND_ACCENT_CANOPY = Object.freeze({
  centerY: 5.82,
  width: 11.7,
  height: 0.18,
  lengthOverhang: 2.2,
})
export const GRANDSTAND_ROOF_RIB = Object.freeze({
  centerY: 6.36,
  width: 10.8,
  height: 0.14,
  depth: 0.16,
  count: 5,
})
export const GRANDSTAND_LAYOUTS = Object.freeze({
  silverstone: Object.freeze([
    Object.freeze({
      progress: 0.02,
      side: 1,
      tiers: 6,
      length: 62,
      seatStart: 18,
      crowdSeats: 8,
      crowdSpacing: 3.2,
      accent: '#84cbe8',
    }),
    Object.freeze({
      progress: 0.64,
      side: 1,
      tiers: 5,
      length: 32,
      seatStart: 24,
      crowdSeats: 7,
      crowdSpacing: 2,
      accent: '#84cbe8',
    }),
    Object.freeze({
      progress: 0.82,
      side: -1,
      tiers: 5,
      length: 28,
      seatStart: 23,
      crowdSeats: 6,
      crowdSpacing: 2,
      accent: '#d6dce0',
    }),
  ]),
  apex: Object.freeze([
    Object.freeze({
      progress: PIT_STRAIGHT_PROGRESS,
      side: 1,
      tiers: 6,
      length: 66,
      seatStart: 15.5,
      crowdSeats: 7,
      crowdSpacing: 4.1,
    }),
    Object.freeze({
      progress: 0.2,
      side: -1,
      tiers: 5,
      length: 28,
      seatStart: 16,
      crowdSeats: 6,
      crowdSpacing: 2.05,
    }),
    Object.freeze({
      progress: 0.75,
      side: 1,
      tiers: 5,
      length: 28,
      seatStart: 16,
      crowdSeats: 6,
      crowdSpacing: 2.05,
    }),
  ]),
  harbour: Object.freeze([
    Object.freeze({
      progress: 0.72,
      side: 1,
      tiers: 4,
      length: 30,
      seatStart: 15,
      crowdSeats: 7,
      crowdSpacing: 2,
      accent: COLORS.red,
    }),
  ]),
  temple: Object.freeze([
    Object.freeze({
      progress: PIT_STRAIGHT_PROGRESS,
      side: 1,
      tiers: 6,
      length: 64,
      seatStart: 15.5,
      crowdSeats: 9,
      crowdSpacing: 3.2,
      accent: COLORS.italianGreen,
    }),
    Object.freeze({
      progress: 0.2,
      side: -1,
      tiers: 5,
      length: 34,
      seatStart: 17,
      crowdSeats: 8,
      crowdSpacing: 2.1,
      accent: COLORS.red,
    }),
  ]),
})

function addGrandstand(parts, curve, {
  progress,
  side,
  tiers,
  length,
  seatStart,
  crowdSeats,
  crowdSpacing,
}) {
  for (let tier = 0; tier < tiers; tier += 1) {
    pushTrackBox(
      parts,
      curve,
      progress,
      side * (seatStart + tier * 1.18),
      0.55 + tier * 0.62,
      [2.5, 0.9 + tier * 0.35, length],
      tier % 2 === 0 ? COLORS.seat : COLORS.steel,
    )
  }
  pushTrackBox(parts, curve, progress, side * (seatStart + tiers * 1.22 + 0.5), 6.15, [11.5, 0.32, length + 2], COLORS.concrete)
  for (let tier = 0; tier < tiers; tier += 1) {
    for (let seat = -crowdSeats; seat <= crowdSeats; seat += 1) {
      pushTrackBox(
        parts,
        curve,
        progress,
        side * (seatStart - 1.1 + tier * 1.16),
        1.05 + tier * 0.72,
        [0.24, 0.34, crowdSpacing * 0.55],
        CROWD_PALETTE[(seat + tier + 12) % CROWD_PALETTE.length],
        seat * crowdSpacing,
      )
    }
  }
}

export function addGrandstands(parts, curve, venue = 'apex') {
  for (const layout of GRANDSTAND_LAYOUTS[venue] ?? GRANDSTAND_LAYOUTS.apex) {
    addGrandstand(parts, curve, layout)
  }
}

export function createCrowdPanelGeometry(curve, venue = 'apex') {
  const parts = []
  const layouts = GRANDSTAND_LAYOUTS[venue] ?? GRANDSTAND_LAYOUTS.apex

  for (const {
    progress,
    side: sideSign,
    tiers,
    length,
    seatStart,
    crowdSeats,
    crowdSpacing,
  } of layouts) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    const lower = point.clone()
      .addScaledVector(side, sideSign * (seatStart - 1.1))
      .addScaledVector(WORLD_UP, 0.84)
    const upper = point.clone()
      .addScaledVector(side, sideSign * (seatStart - 1.1 + (tiers - 1) * 1.16))
      .addScaledVector(WORLD_UP, 1.27 + (tiers - 1) * 0.72)
    const panelUp = upper.clone().sub(lower)
    const panelHeight = panelUp.length()
    panelUp.normalize()

    // Orient the positive panel normal toward the circuit for both sides.
    // This keeps the lit front face visible while preserving a right-handed
    // transform and avoids relying on duplicated back-face geometry.
    const panelAcross = tangent.clone().multiplyScalar(sideSign)
    const panelNormal = new THREE.Vector3()
      .crossVectors(panelAcross, panelUp)
      .normalize()
    const center = lower.clone()
      .add(upper)
      .multiplyScalar(0.5)
      .addScaledVector(side, -sideSign * 0.16)
    const panelWidth = Math.min(
      length - 1,
      crowdSeats * 2 * crowdSpacing + crowdSpacing * 0.55,
    )
    const geometry = new THREE.PlaneGeometry(panelWidth, panelHeight)
    const matrix = new THREE.Matrix4().makeBasis(panelAcross, panelUp, panelNormal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createGrandstandStructureGeometry(curve, venue = 'apex') {
  if (!curve || typeof curve.getPointAt !== 'function') {
    throw new TypeError('Grandstand structure graphics require a finite track curve')
  }

  const layouts = GRANDSTAND_LAYOUTS[venue] ?? GRANDSTAND_LAYOUTS.apex
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const parts = []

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
    preservePhysicalAspect = false,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    const cropU = preservePhysicalAspect && height > width ? width / height : 1
    const cropV = preservePhysicalAspect && width > height ? height / width : 1
    remapAtlasQuadrant(geometry, module[0], module[1], cropU, cropV)
    addVertexColor(geometry, color)
    parts.push(geometry)
  }

  const addBoxFaces = ({
    center,
    localSide,
    localForward,
    size,
    sideModule,
    bottomModule,
    topModule,
    color = '#ffffff',
    preservePhysicalAspect = false,
  }) => {
    const [width, height, length] = size
    const verticalFaceHeight = Math.max(0.04, height - 0.04)

    for (const sideSign of [-1, 1]) {
      const normal = localSide.clone().multiplyScalar(sideSign)
      addFace({
        center: center.clone().addScaledVector(
          normal,
          width / 2 + faceOffset,
        ),
        across: localForward.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal,
        width: length - 0.06,
        height: verticalFaceHeight,
        module: sideModule,
        color,
        preservePhysicalAspect,
      })
    }

    for (const endSign of [-1, 1]) {
      const normal = localForward.clone().multiplyScalar(endSign)
      addFace({
        center: center.clone().addScaledVector(
          normal,
          length / 2 + faceOffset,
        ),
        across: localSide.clone().multiplyScalar(endSign),
        vertical: WORLD_UP,
        normal,
        width: width - 0.06,
        height: verticalFaceHeight,
        module: sideModule,
        color,
        preservePhysicalAspect,
      })
    }

    for (const surfaceSign of [-1, 1]) {
      const normal = WORLD_UP.clone().multiplyScalar(surfaceSign)
      addFace({
        center: center.clone().addScaledVector(
          normal,
          height / 2 + faceOffset,
        ),
        across: localSide,
        vertical: localForward.clone().multiplyScalar(-surfaceSign),
        normal,
        width: width - 0.06,
        height: length - 0.06,
        module: surfaceSign > 0 ? topModule : bottomModule,
        color,
        preservePhysicalAspect,
      })
    }
  }

  for (const {
    progress,
    side: sideSign,
    tiers,
    length,
    seatStart,
    accent = COLORS.gold,
  } of layouts) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    for (let tier = 0; tier < tiers; tier += 1) {
      addBoxFaces({
        center: point.clone()
          .addScaledVector(side, sideSign * (seatStart + tier * 1.18))
          .addScaledVector(WORLD_UP, 0.55 + tier * 0.62),
        localSide: side,
        localForward: tangent,
        size: [2.5, 0.9 + tier * 0.35, length],
        sideModule: [1, 1],
        bottomModule: [1, 1],
        topModule: [0, 1],
      })
    }

    addBoxFaces({
      center: point.clone()
        .addScaledVector(
          side,
          sideSign * (seatStart + tiers * 1.22 + 0.5),
        )
        .addScaledVector(WORLD_UP, 6.15),
      localSide: side,
      localForward: tangent,
      size: [11.5, 0.32, length + 2],
      sideModule: [1, 1],
      bottomModule: [1, 0],
      topModule: [0, 0],
    })

    addBoxFaces({
      center: point.clone()
        .addScaledVector(
          side,
          sideSign * (seatStart + tiers * 1.22 + 0.5),
        )
        .addScaledVector(WORLD_UP, GRANDSTAND_ACCENT_CANOPY.centerY),
      localSide: side,
      localForward: tangent,
      size: [
        GRANDSTAND_ACCENT_CANOPY.width,
        GRANDSTAND_ACCENT_CANOPY.height,
        length + GRANDSTAND_ACCENT_CANOPY.lengthOverhang,
      ],
      sideModule: [1, 1],
      bottomModule: [1, 0],
      topModule: [0, 0],
      color: accent,
    })

    for (
      let rib = -(GRANDSTAND_ROOF_RIB.count - 1) / 2;
      rib <= (GRANDSTAND_ROOF_RIB.count - 1) / 2;
      rib += 1
    ) {
      addBoxFaces({
        center: point.clone()
          .addScaledVector(
            side,
            sideSign * (seatStart + tiers * 1.22 + 0.45),
          )
          .addScaledVector(WORLD_UP, GRANDSTAND_ROOF_RIB.centerY)
          .addScaledVector(tangent, rib * (length / GRANDSTAND_ROOF_RIB.count)),
        localSide: side,
        localForward: tangent,
        size: [
          GRANDSTAND_ROOF_RIB.width,
          GRANDSTAND_ROOF_RIB.height,
          GRANDSTAND_ROOF_RIB.depth,
        ],
        sideModule: [1, 1],
        bottomModule: [1, 0],
        topModule: [0, 0],
        color: COLORS.steel,
        preservePhysicalAspect: true,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
