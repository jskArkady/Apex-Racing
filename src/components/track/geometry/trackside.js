import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  BROADCAST_CAMERA_PROGRESS,
  BROADCAST_CAMERA_SUPPORT_LAYOUT,
  COLORS,
  MARSHAL_POST_PROGRESS,
  PIT_STRAIGHT_PROGRESS,
  ROAD_WIDTH,
  TRACKSIDE_BARRIER_POST_LAYOUT,
  TRACKSIDE_OPERATIONS_BODY_LAYOUTS,
} from './layout.js'
import { addVertexColor, getTrackFrame, pushTrackBox, WORLD_UP } from './primitives.js'
import { APEX_PIT_LANE_EQUIPMENT_LAYOUT, APEX_PIT_WALL_DISPLAY_LAYOUT } from '../venues/apexLayout.js'

export const TRACKSIDE_OPERATIONS_VARIANTS = Object.freeze({
  marshalPost: 0,
  broadcastLens: 1,
  pitWallDisplay: 2,
  broadcastCabinet: 3,
  broadcastHead: 3,
  pitLaneCabinet: 3,
  pitLaneModule: 3,
})

export function addBroadcastCameras(parts, curve, roadWidth = ROAD_WIDTH) {
  // Elevated TV cameras and crane arms are visible in real F1 broadcasts and
  // give the street circuit a stronger event-production silhouette.
  for (const [index, progress] of BROADCAST_CAMERA_PROGRESS.entries()) {
    const side = index % 2 === 0 ? 1 : -1
    const lateral = side * (
      roadWidth / 2 + BROADCAST_CAMERA_SUPPORT_LAYOUT.lateralOffsetFromRoad
    )
    pushTrackBox(
      parts,
      curve,
      progress,
      lateral + side * TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastLens.lateralOffsetFromMast,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastLens.centerY,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastLens.size,
      COLORS.glass,
    )
    pushTrackBox(
      parts,
      curve,
      progress,
      lateral + side * TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastCabinet.lateralOffsetFromMast,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastCabinet.centerY,
      TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastCabinet.size,
      COLORS.dark,
    )
  }
}

export function addTracksideInfrastructure(parts, curve, venue, roadWidth = ROAD_WIDTH) {
  const barrierPosts = TRACKSIDE_BARRIER_POST_LAYOUT
  for (let i = 0; i < barrierPosts.count; i += 1) {
    const progress = i / barrierPosts.count
    const lateral = roadWidth / 2 + barrierPosts.lateralOffsetFromRoad
    pushTrackBox(
      parts,
      curve,
      progress,
      -lateral,
      barrierPosts.centerY,
      barrierPosts.size,
      COLORS.steel,
    )
    pushTrackBox(
      parts,
      curve,
      progress,
      lateral,
      barrierPosts.centerY,
      barrierPosts.size,
      COLORS.steel,
    )
  }
  if (venue !== 'apex') return
}

export function getTracksideOperationsGraphicsLayout(
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  const faceOffset = 0.012
  const layout = []
  const pushVisibleBoxSurfaces = ({
    kind,
    progress,
    lateral,
    along = 0,
    centerY,
    size,
    frontNormalLateralSign,
    frontVariant,
    frontCenterY = centerY,
    frontWidth = size[2],
    frontHeight = size[1],
    includeTop = true,
    includeBottom = false,
    color = '#ffffff',
  }) => {
    const [width, height, length] = size
    const pushPanel = panel => layout.push(Object.freeze({
      kind,
      progress,
      color,
      ...panel,
    }))

    pushPanel({
      surface: 'front',
      normalAxis: 'lateral',
      normalSign: frontNormalLateralSign,
      lateral: lateral + frontNormalLateralSign * (width / 2 + faceOffset),
      along,
      centerY: frontCenterY,
      width: frontWidth,
      height: frontHeight,
      variant: frontVariant,
      cropToPhysicalAspect: false,
    })
    pushPanel({
      surface: 'rear',
      normalAxis: 'lateral',
      normalSign: -frontNormalLateralSign,
      lateral: lateral - frontNormalLateralSign * (width / 2 + faceOffset),
      along,
      centerY,
      width: length,
      height,
      variant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastCabinet,
      cropToPhysicalAspect: true,
    })
    for (const alongSign of [-1, 1]) {
      pushPanel({
        surface: alongSign < 0 ? 'nearEnd' : 'farEnd',
        normalAxis: 'along',
        normalSign: alongSign,
        lateral,
        along: along + alongSign * (length / 2 + faceOffset),
        centerY,
        width,
        height,
        variant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastCabinet,
        cropToPhysicalAspect: true,
      })
    }
    if (includeTop) {
      pushPanel({
        surface: 'top',
        normalAxis: 'vertical',
        normalSign: 1,
        lateral,
        along,
        centerY: centerY + height / 2 + faceOffset,
        width,
        height: length,
        variant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastCabinet,
        cropToPhysicalAspect: true,
      })
    }
    if (includeBottom) {
      pushPanel({
        surface: 'bottom',
        normalAxis: 'vertical',
        normalSign: -1,
        lateral,
        along,
        centerY: centerY - height / 2 - faceOffset,
        width,
        height: length,
        variant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastCabinet,
        cropToPhysicalAspect: true,
      })
    }
  }

  if (venue === 'apex') {
    for (const [index, progress] of MARSHAL_POST_PROGRESS.entries()) {
      const sideSign = index % 2 === 0 ? -1 : 1
      const bodyLateral = sideSign * (roadWidth / 2 + 3.15)
      pushVisibleBoxSurfaces({
        kind: 'marshalPost',
        progress,
        lateral: bodyLateral,
        centerY: TRACKSIDE_OPERATIONS_BODY_LAYOUTS.marshalPost.centerY,
        size: TRACKSIDE_OPERATIONS_BODY_LAYOUTS.marshalPost.size,
        frontNormalLateralSign: -sideSign,
        frontVariant: TRACKSIDE_OPERATIONS_VARIANTS.marshalPost,
        includeTop: false,
      })
    }
  }

  for (const [index, progress] of BROADCAST_CAMERA_PROGRESS.entries()) {
    const sideSign = index % 2 === 0 ? 1 : -1
    const mastLateral = sideSign * (
      roadWidth / 2 + BROADCAST_CAMERA_SUPPORT_LAYOUT.lateralOffsetFromRoad
    )
    const lens = TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastLens
    pushVisibleBoxSurfaces({
      kind: 'broadcastLens',
      progress,
      lateral: mastLateral + sideSign * lens.lateralOffsetFromMast,
      centerY: lens.centerY,
      size: lens.size,
      frontNormalLateralSign: -sideSign,
      frontVariant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastLens,
      includeBottom: true,
    })
    const head = TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastHead
    pushVisibleBoxSurfaces({
      kind: 'broadcastHead',
      progress,
      lateral: mastLateral + sideSign * head.lateralOffsetFromMast,
      centerY: head.centerY,
      size: head.size,
      frontNormalLateralSign: -sideSign,
      frontVariant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastHead,
      includeBottom: true,
    })
    const cabinet = TRACKSIDE_OPERATIONS_BODY_LAYOUTS.broadcastCabinet
    pushVisibleBoxSurfaces({
      kind: 'broadcastCabinet',
      progress,
      lateral: mastLateral + sideSign * cabinet.lateralOffsetFromMast,
      centerY: cabinet.centerY,
      size: cabinet.size,
      frontNormalLateralSign: -sideSign,
      frontVariant: TRACKSIDE_OPERATIONS_VARIANTS.broadcastCabinet,
    })
  }

  if (venue === 'apex') {
    for (const display of APEX_PIT_WALL_DISPLAY_LAYOUT) {
      pushVisibleBoxSurfaces({
        kind: 'pitWallDisplay',
        progress: PIT_STRAIGHT_PROGRESS,
        lateral: display.bodyLateral,
        along: display.along,
        centerY: display.bodyCenterY,
        size: display.bodySize,
        frontNormalLateralSign: 1,
        frontVariant: TRACKSIDE_OPERATIONS_VARIANTS.pitWallDisplay,
        frontCenterY: display.faceCenterY,
        frontWidth: display.faceWidth,
        frontHeight: display.faceHeight,
      })
    }
    for (const equipment of APEX_PIT_LANE_EQUIPMENT_LAYOUT) {
      pushVisibleBoxSurfaces({
        ...equipment,
        frontNormalLateralSign: 1,
        frontVariant: TRACKSIDE_OPERATIONS_VARIANTS[equipment.kind],
        includeBottom: true,
      })
    }
  }

  return Object.freeze(layout)
}

export function createTracksideOperationsGraphicsGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Trackside-operations graphics require a finite track curve')
  }

  const atlasInset = 1 / 1024
  const parts = []
  const remapAtlasModule = (geometry, panel) => {
    const column = panel.variant % 2
    const row = Math.floor(panel.variant / 2)
    let minU = column * 0.5 + atlasInset
    let maxU = (column + 1) * 0.5 - atlasInset
    let minV = row === 0 ? 0.5 + atlasInset : atlasInset
    let maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
    if (panel.cropToPhysicalAspect) {
      const aspect = panel.width / panel.height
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
  }

  for (const panel of getTracksideOperationsGraphicsLayout(venue, roadWidth)) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, panel.progress, point, tangent, side)
    let normal
    let across
    let vertical
    if (panel.normalAxis === 'lateral') {
      normal = side.clone().multiplyScalar(panel.normalSign)
      across = tangent.clone().multiplyScalar(-panel.normalSign)
      vertical = WORLD_UP
    } else if (panel.normalAxis === 'along') {
      normal = tangent.clone().multiplyScalar(panel.normalSign)
      across = side.clone().multiplyScalar(panel.normalSign)
      vertical = WORLD_UP
    } else {
      normal = WORLD_UP.clone().multiplyScalar(panel.normalSign)
      across = side
      vertical = tangent.clone().multiplyScalar(-panel.normalSign)
    }
    const center = point.clone()
      .addScaledVector(side, panel.lateral)
      .addScaledVector(tangent, panel.along)
      .addScaledVector(WORLD_UP, panel.centerY)
    const geometry = new THREE.PlaneGeometry(panel.width, panel.height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    remapAtlasModule(geometry, panel)
    addVertexColor(geometry, panel.color)
    parts.push(geometry)
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
