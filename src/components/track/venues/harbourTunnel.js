import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ROAD_WIDTH } from '../geometry/layout.js'
import { getTrackFrame, WORLD_UP } from '../geometry/primitives.js'
import {
  getHarbourTunnelLayout,
  getHarbourTunnelLightingLayout,
  HARBOUR_RETAINING_WALL_LAYOUT,
  HARBOUR_TUNNEL_LINER_INNER_OFFSET,
  HARBOUR_TUNNEL_ROOF_CENTER_Y,
  HARBOUR_TUNNEL_ROOF_HEIGHT,
  HARBOUR_TUNNEL_ROOF_UNDERSIDE,
  HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET,
  HARBOUR_TUNNEL_SIDE_WALL_WIDTH,
  HARBOUR_TUNNEL_STRUCTURAL_RIB,
} from './harbourLayout.js'

export function createHarbourTunnelWallGeometry(curve, roadWidth = ROAD_WIDTH) {
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Harbour tunnel wall graphics require a usable road width')
  }

  const layout = getHarbourTunnelLayout(curve)
  const wallHeight = HARBOUR_TUNNEL_ROOF_UNDERSIDE - 0.08
  const wallCenterY = HARBOUR_TUNNEL_ROOF_UNDERSIDE / 2
  const atlasInset = 1 / 1024
  const parts = []

  for (const [panelIndex, progress] of layout.progresses.entries()) {
    for (const sideSign of [-1, 1]) {
      const point = new THREE.Vector3()
      const tangent = new THREE.Vector3()
      const side = new THREE.Vector3()
      getTrackFrame(curve, progress, point, tangent, side)

      // Positive normals face the road on both tunnel walls. Reversing the
      // across vector on the left wall keeps each transform right-handed.
      const panelAcross = tangent.clone().multiplyScalar(sideSign)
      const panelNormal = side.clone().multiplyScalar(-sideSign)
      const center = point.clone()
        .addScaledVector(
          side,
          sideSign * (roadWidth / 2 + HARBOUR_TUNNEL_LINER_INNER_OFFSET),
        )
        .addScaledVector(WORLD_UP, wallCenterY)
      const geometry = new THREE.PlaneGeometry(
        layout.panelLength,
        wallHeight,
      )
      const matrix = new THREE.Matrix4().makeBasis(
        panelAcross,
        WORLD_UP,
        panelNormal,
      )
      matrix.setPosition(center)
      geometry.applyMatrix4(matrix)

      // Alternate the two square atlas modules down the tunnel and offset the
      // opposite wall so the driver's peripheral view never sees a mirrored
      // pair. A one-texel inset prevents mip bleeding across the center split.
      const variant = (panelIndex + (sideSign > 0 ? 0 : 1)) % 2
      const moduleMin = variant * 0.5 + atlasInset
      const moduleMax = (variant + 1) * 0.5 - atlasInset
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
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourTunnelCeilingPortalGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Harbour tunnel ceiling graphics require a usable road width')
  }

  const layout = getHarbourTunnelLayout(curve)
  const atlasInset = 1 / 1024
  const ceilingWidth = roadWidth - 1.58
  const ceilingY = HARBOUR_TUNNEL_ROOF_UNDERSIDE - 0.012
  const portalWallHeight = HARBOUR_TUNNEL_ROOF_UNDERSIDE - 0.08
  const portalWallCenterY = HARBOUR_TUNNEL_ROOF_UNDERSIDE / 2
  const portalFaceOffset = 0.018
  const soffitRollRadians = 0.55
  const soffitWidth = 2.8 - 0.06
  const soffitThickness = 0.42
  const parts = []

  const addAtlasPlane = ({
    width,
    height,
    center,
    across,
    vertical,
    normal,
    column,
    row,
    moduleCropX = 1,
    moduleCropY = 1,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const moduleCenterU = column * 0.5 + 0.25
    const moduleCenterV = row === 0 ? 0.75 : 0.25
    const moduleSpanU = (0.5 - atlasInset * 2) * moduleCropX
    const moduleSpanV = (0.5 - atlasInset * 2) * moduleCropY
    const moduleMinU = moduleCenterU - moduleSpanU / 2
    const moduleMaxU = moduleCenterU + moduleSpanU / 2
    const moduleMinV = moduleCenterV - moduleSpanV / 2
    const moduleMaxV = moduleCenterV + moduleSpanV / 2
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

  for (const [panelIndex, progress] of layout.progresses.entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    addAtlasPlane({
      width: ceilingWidth,
      height: layout.panelLength,
      center: point.clone().addScaledVector(WORLD_UP, ceilingY),
      across: side,
      vertical: tangent,
      normal: WORLD_UP.clone().multiplyScalar(-1),
      column: panelIndex % 2,
      row: 0,
    })

    for (const sideSign of [-1, 1]) {
      const roll = sideSign * -soffitRollRadians
      const rotatedAcross = side.clone()
        .multiplyScalar(Math.cos(roll))
        .addScaledVector(WORLD_UP, Math.sin(roll))
      const soffitNormal = side.clone()
        .multiplyScalar(Math.sin(roll))
        .addScaledVector(WORLD_UP, -Math.cos(roll))
      const soffitCenter = point.clone()
        .addScaledVector(side, sideSign * (roadWidth / 2 - 0.25))
        .addScaledVector(
          WORLD_UP,
          HARBOUR_TUNNEL_ROOF_UNDERSIDE - soffitThickness,
        )
        .addScaledVector(
          soffitNormal,
          soffitThickness / 2 + portalFaceOffset,
        )

      addAtlasPlane({
        width: soffitWidth,
        height: layout.panelLength,
        center: soffitCenter,
        across: rotatedAcross,
        vertical: tangent,
        normal: soffitNormal,
        column: (panelIndex + (sideSign > 0 ? 1 : 0)) % 2,
        row: 0,
      })

      // Curved tangent boxes expose narrow end faces at each panel joint.
      // Portal-casing center crops turn those former bright slivers into
      // intentional structural ribs without introducing a new material.
      for (const endSign of [-1, 1]) {
        const pillarWidth = HARBOUR_TUNNEL_SIDE_WALL_WIDTH - 0.04
        addAtlasPlane({
          width: pillarWidth,
          height: portalWallHeight,
          center: point.clone()
            .addScaledVector(
              side,
              sideSign * (
                roadWidth / 2 + HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET
              ),
            )
            .addScaledVector(
              tangent,
              endSign * (layout.panelLength / 2 + portalFaceOffset),
            )
            .addScaledVector(WORLD_UP, portalWallCenterY),
          across: side.clone().multiplyScalar(endSign),
          vertical: WORLD_UP,
          normal: tangent.clone().multiplyScalar(endSign),
          column: (
            panelIndex
            + (sideSign > 0 ? 1 : 0)
            + (endSign > 0 ? 1 : 0)
          ) % 2,
          row: 1,
          moduleCropX: pillarWidth / portalWallHeight,
        })
      }
    }
  }

  // Cap the entrance and exit edges that remain visible before entering and
  // after leaving the tunnel. Center crops preserve the portal material scale
  // on the thin roof fascia and narrow structural side-wall ends.
  for (const [endIndex, endSign] of [[0, -1], [1, 1]]) {
    const progress = endIndex === 0
      ? layout.progresses[0]
      : layout.progresses.at(-1)
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    const endpoint = point.clone().addScaledVector(
      tangent,
      endSign * (layout.panelLength / 2 + portalFaceOffset),
    )
    const portalNormal = tangent.clone().multiplyScalar(endSign)
    const portalAcross = side.clone().multiplyScalar(endSign)
    const roofFasciaHeight = HARBOUR_TUNNEL_ROOF_HEIGHT - 0.04

    addAtlasPlane({
      width: ceilingWidth,
      height: roofFasciaHeight,
      center: endpoint.clone().addScaledVector(
        WORLD_UP,
        HARBOUR_TUNNEL_ROOF_CENTER_Y,
      ),
      across: portalAcross,
      vertical: WORLD_UP,
      normal: portalNormal,
      column: endIndex,
      row: 1,
      moduleCropY: roofFasciaHeight / ceilingWidth,
    })

  }

  // The six pale structural ribs are large, repeated chase-camera anchors.
  // Reuse the generated portal-casing modules on every face while keeping the
  // original solid boxes underneath for their established shadow behaviour.
  const rib = HARBOUR_TUNNEL_STRUCTURAL_RIB
  const ribWidth = roadWidth - rib.widthInset
  for (const [ribIndex, progress] of getHarbourTunnelLightingLayout(
    curve,
    roadWidth,
  ).progresses.entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    const ribCenter = point.clone().addScaledVector(WORLD_UP, rib.centerY)
    const column = ribIndex % 2

    for (const tangentSign of [-1, 1]) {
      addAtlasPlane({
        width: ribWidth,
        height: rib.height,
        center: ribCenter.clone().addScaledVector(
          tangent,
          tangentSign * (rib.depth / 2 + rib.faceOffset),
        ),
        across: side.clone().multiplyScalar(tangentSign),
        vertical: WORLD_UP,
        normal: tangent.clone().multiplyScalar(tangentSign),
        column,
        row: 1,
        moduleCropY: rib.height / ribWidth,
      })
    }

    for (const sideSign of [-1, 1]) {
      addAtlasPlane({
        width: rib.depth,
        height: rib.height,
        center: ribCenter.clone().addScaledVector(
          side,
          sideSign * (ribWidth / 2 + rib.faceOffset),
        ),
        across: tangent.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal: side.clone().multiplyScalar(sideSign),
        column,
        row: 1,
        moduleCropY: rib.height / rib.depth,
      })
    }

    for (const verticalSign of [-1, 1]) {
      addAtlasPlane({
        width: ribWidth,
        height: rib.depth,
        center: ribCenter.clone().addScaledVector(
          WORLD_UP,
          verticalSign * (rib.height / 2 + rib.faceOffset),
        ),
        across: side,
        vertical: tangent.clone().multiplyScalar(-verticalSign),
        normal: WORLD_UP.clone().multiplyScalar(verticalSign),
        column,
        row: 1,
        moduleCropY: rib.depth / ribWidth,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function createHarbourRetainingWallFacadeGeometry(
  curve,
  roadWidth = ROAD_WIDTH,
) {
  if (!Number.isFinite(roadWidth) || roadWidth <= 4) {
    throw new RangeError('Harbour retaining-wall graphics require a usable road width')
  }

  const {
    progresses,
    lateralOffsetFromRoad,
    centerY,
    width,
    height,
    length,
  } = HARBOUR_RETAINING_WALL_LAYOUT
  const lateral = roadWidth / 2 + lateralOffsetFromRoad
  const panelHeight = height - 0.08
  const faceOffset = 0.018
  const atlasInset = 1 / 1024
  const parts = []

  const addFacade = ({
    facadeWidth,
    facadeHeight = panelHeight,
    center,
    across,
    normal,
    variant,
    moduleCrop = 1,
  }) => {
    const geometry = new THREE.PlaneGeometry(facadeWidth, facadeHeight)
    const matrix = new THREE.Matrix4().makeBasis(across, WORLD_UP, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)

    const moduleCenter = variant * 0.5 + 0.25
    const moduleSpan = (0.5 - atlasInset * 2) * moduleCrop
    const moduleMin = moduleCenter - moduleSpan / 2
    const moduleMax = moduleCenter + moduleSpan / 2
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(moduleMin, moduleMax, uvs.getX(vertex)),
        THREE.MathUtils.lerp(atlasInset, 1 - atlasInset, uvs.getY(vertex)),
      )
    }
    uvs.needsUpdate = true
    parts.push(geometry)
  }

  for (const [wallIndex, progress] of progresses.entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    addFacade({
      facadeWidth: length - 0.08,
      center: point.clone()
        .addScaledVector(side, lateral - width / 2 - faceOffset)
        .addScaledVector(WORLD_UP, centerY),
      across: tangent,
      normal: side.clone().multiplyScalar(-1),
      variant: wallIndex % 2,
    })

    // The hairpin and adjacent road branches expose the nominal rear face.
    addFacade({
      facadeWidth: length - 0.08,
      center: point.clone()
        .addScaledVector(side, lateral + width / 2 + faceOffset)
        .addScaledVector(WORLD_UP, centerY),
      across: tangent.clone().multiplyScalar(-1),
      normal: side,
      variant: (wallIndex + 1) % 2,
    })

    // Use only a narrow center slice of a module on each short end face. This
    // preserves material scale instead of squeezing a square wall bay into a
    // 0.7 m-wide column.
    const endModuleCrop = (width - 0.08) / panelHeight
    for (const endSign of [-1, 1]) {
      addFacade({
        facadeWidth: width - 0.08,
        center: point.clone()
          .addScaledVector(side, lateral)
          .addScaledVector(tangent, endSign * (length / 2 + faceOffset))
          .addScaledVector(WORLD_UP, centerY),
        across: side.clone().multiplyScalar(endSign),
        normal: tangent.clone().multiplyScalar(endSign),
        variant: (wallIndex + (endSign > 0 ? 0 : 1)) % 2,
        moduleCrop: endModuleCrop,
      })
    }
  }

  // These same structural boxes form the tunnel interior and a large exposed
  // retaining wall beside the adjacent hairpin. Cover their outward faces so
  // they do not remain an untextured strip in the player's chase-camera view.
  const tunnelLayout = getHarbourTunnelLayout(curve)
  const tunnelWallHeight = HARBOUR_TUNNEL_ROOF_UNDERSIDE - 0.08
  const tunnelWallCenterY = HARBOUR_TUNNEL_ROOF_UNDERSIDE / 2
  const tunnelOuterOffset = (
    roadWidth / 2
    + HARBOUR_TUNNEL_SIDE_WALL_CENTER_OFFSET
    + HARBOUR_TUNNEL_SIDE_WALL_WIDTH / 2
    + faceOffset
  )
  for (const [panelIndex, progress] of tunnelLayout.progresses.entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    for (const sideSign of [-1, 1]) {
      addFacade({
        facadeWidth: tunnelLayout.panelLength,
        facadeHeight: tunnelWallHeight,
        center: point.clone()
          .addScaledVector(side, sideSign * tunnelOuterOffset)
          .addScaledVector(WORLD_UP, tunnelWallCenterY),
        across: tangent.clone().multiplyScalar(-sideSign),
        normal: side.clone().multiplyScalar(sideSign),
        variant: (panelIndex + (sideSign > 0 ? 0 : 1)) % 2,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
