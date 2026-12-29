import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  BROADCAST_CAMERA_PROGRESS,
  BROADCAST_CAMERA_SUPPORT_LAYOUT,
  COLORS,
  FLOODLIGHT_COUNT,
  GANTRY_DISPLAY_LAYOUTS,
  ROAD_WIDTH,
  START_GANTRY_PROGRESS,
  START_LIGHT_LATERALS,
  START_LIGHT_ROW_LEVELS,
  START_SIGNAL_BODY,
  TRACKSIDE_BARRIER_POST_LAYOUT,
} from './layout.js'
import { getTrackFrame, pushTrackBox, WORLD_UP } from './primitives.js'
import {
  APEX_FLOODLIGHT_LAYOUT,
  APEX_PIT_LANE_LIGHT_LAYOUT,
  APEX_TIMING_MAST_LAYOUT,
  APEX_VENUE_FACADE_LAYOUT,
} from '../venues/apexLayout.js'
import { BRAKING_BOARD_PANEL, getBrakingBoardLayout } from './brakingBoards.js'

export const GANTRY_STRUCTURE_VARIANTS = Object.freeze({
  crossbarFront: 0,
  upright: 1,
  underside: 2,
  serviceBackEnd: 3,
})

export function addStartGantry(parts, curve, roadWidth = ROAD_WIDTH) {
  // Start/finish gantry: a high-contrast anchor visible from the final corner.
  for (const lateral of [-roadWidth / 2 - 1.35, roadWidth / 2 + 1.35]) {
    pushTrackBox(parts, curve, START_GANTRY_PROGRESS, lateral, 3.7, [0.48, 7.4, 0.48], COLORS.steel)
  }
  pushTrackBox(parts, curve, START_GANTRY_PROGRESS, 0, 7.15, [roadWidth + 3.2, 0.8, 0.72], COLORS.dark)
  // The central accent carrier lives in the shared pit-structure surface
  // geometry so its top, soffit, rear, wings, and ends receive generated skin.
  // Five light columns in two rows read as a real F1 start gantry rather than
  // generic floodlights. They stay inside the existing merged scenery draw.
  for (const lateral of START_LIGHT_LATERALS) {
    for (const rowLevel of START_LIGHT_ROW_LEVELS) {
      pushTrackBox(
        parts,
        curve,
        START_GANTRY_PROGRESS,
        lateral,
        rowLevel,
        START_SIGNAL_BODY.size,
        COLORS.red,
      )
    }
  }
}

export function createGantryDisplayGeometry(curve, venue = 'apex') {
  const layouts = GANTRY_DISPLAY_LAYOUTS[venue] ?? GANTRY_DISPLAY_LAYOUTS.apex
  const parts = []

  for (const {
    progress,
    centerY,
    width,
    height,
    approachOffset,
  } of layouts) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    // Drivers approach each gantry along +tangent. Put the display just in
    // front of the crossbar and orient its positive normal back toward them.
    const panelAcross = side.clone().multiplyScalar(-1)
    const panelNormal = tangent.clone().multiplyScalar(-1)
    const center = point.clone()
      .addScaledVector(tangent, approachOffset)
      .addScaledVector(WORLD_UP, centerY)
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(panelAcross, WORLD_UP, panelNormal)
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

export function getGantryStructureLayout(venue = 'apex', roadWidth = ROAD_WIDTH) {
  const displays = GANTRY_DISPLAY_LAYOUTS[venue] ?? GANTRY_DISPLAY_LAYOUTS.apex
  return displays.map(display => {
    const isStart = display.progress === START_GANTRY_PROGRESS
    const crossbar = Object.freeze({
      centerY: isStart ? 7.15 : 5.5,
      size: Object.freeze([
        roadWidth + (isStart ? 3.2 : 2.8),
        isStart ? 0.8 : 0.72,
        isStart ? 0.72 : 0.68,
      ]),
    })
    const post = Object.freeze({
      centerY: isStart ? 3.7 : 2.8,
      size: Object.freeze([
        isStart ? 0.48 : 0.34,
        isStart ? 7.4 : 5.6,
        isStart ? 0.48 : 0.34,
      ]),
      laterals: Object.freeze([
        -roadWidth / 2 - (isStart ? 1.35 : 1.15),
        roadWidth / 2 + (isStart ? 1.35 : 1.15),
      ]),
    })
    return Object.freeze({
      kind: isStart ? 'start' : 'media',
      progress: display.progress,
      crossbar,
      post,
    })
  })
}

export function createGantryStructureSurfaceGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  const atlasInset = 1 / 1024
  const faceOffset = 0.012
  const maxCrossbarPanelSpan = 2
  const maxPostPanelSpan = 1
  const parts = []

  const remapAtlasQuadrant = (
    geometry,
    variant,
    mirrorU = false,
    cropU = 1,
    cropV = 1,
  ) => {
    const column = variant % 2
    const row = Math.floor(variant / 2)
    const minU = column * 0.5 + atlasInset
    const maxU = (column + 1) * 0.5 - atlasInset
    const minV = row === 0 ? 0.5 + atlasInset : atlasInset
    const maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
    const uvs = geometry.getAttribute('uv')
    for (let vertex = 0; vertex < uvs.count; vertex += 1) {
      const sourceU = mirrorU ? 1 - uvs.getX(vertex) : uvs.getX(vertex)
      const croppedU = 0.5 + (sourceU - 0.5) * cropU
      const croppedV = 0.5 + (uvs.getY(vertex) - 0.5) * cropV
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, croppedU),
        THREE.MathUtils.lerp(minV, maxV, croppedV),
      )
    }
    uvs.needsUpdate = true
  }

  const addPlane = ({
    center,
    across,
    vertical,
    normal,
    width,
    height,
    variant,
    mirrorU = false,
    cropU = 1,
    cropV = 1,
  }) => {
    const geometry = new THREE.PlaneGeometry(width, height)
    const matrix = new THREE.Matrix4().makeBasis(across, vertical, normal)
    matrix.setPosition(center)
    geometry.applyMatrix4(matrix)
    remapAtlasQuadrant(geometry, variant, mirrorU, cropU, cropV)
    parts.push(geometry)
  }

  for (const layout of getGantryStructureLayout(venue, roadWidth)) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, layout.progress, point, tangent, side)

    const [barWidth, barHeight, barDepth] = layout.crossbar.size
    const barCenter = point.clone().addScaledVector(WORLD_UP, layout.crossbar.centerY)
    const barPanelCount = Math.ceil(barWidth / maxCrossbarPanelSpan)
    const barPanelWidth = barWidth / barPanelCount
    for (let panel = 0; panel < barPanelCount; panel += 1) {
      const lateral = (panel - (barPanelCount - 1) / 2) * barPanelWidth
      const segmentCenter = barCenter.clone().addScaledVector(side, lateral)

      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            tangent,
            tangentSign * (barDepth / 2 + faceOffset),
          ),
          across: side.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: tangent.clone().multiplyScalar(tangentSign),
          width: barPanelWidth,
          height: barHeight,
          variant: tangentSign < 0
            ? GANTRY_STRUCTURE_VARIANTS.crossbarFront
            : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
        })
      }

      for (const verticalSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            WORLD_UP,
            verticalSign * (barHeight / 2 + faceOffset),
          ),
          across: side,
          vertical: tangent.clone().multiplyScalar(-verticalSign),
          normal: WORLD_UP.clone().multiplyScalar(verticalSign),
          width: barPanelWidth,
          height: barDepth,
          variant: verticalSign < 0
            ? GANTRY_STRUCTURE_VARIANTS.underside
            : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
        })
      }
    }

    for (const sideSign of [-1, 1]) {
      addPlane({
        center: barCenter.clone().addScaledVector(
          side,
          sideSign * (barWidth / 2 + faceOffset),
        ),
        across: tangent.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal: side.clone().multiplyScalar(sideSign),
        width: barDepth,
        height: barHeight,
        variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
      })
    }

    const [postWidth, postHeight, postDepth] = layout.post.size
    const postBaseY = layout.post.centerY - postHeight / 2
    const postTopY = Math.min(
      layout.post.centerY + postHeight / 2,
      layout.crossbar.centerY - barHeight / 2,
    )
    const exposedPostHeight = postTopY - postBaseY
    const postPanelCount = Math.ceil(exposedPostHeight / maxPostPanelSpan)
    const postPanelHeight = exposedPostHeight / postPanelCount
    for (const lateral of layout.post.laterals) {
      const postBase = point.clone().addScaledVector(side, lateral)
      for (let panel = 0; panel < postPanelCount; panel += 1) {
        const centerY = postBaseY + (panel + 0.5) * postPanelHeight
        const segmentCenter = postBase.clone().addScaledVector(WORLD_UP, centerY)

        for (const tangentSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              tangent,
              tangentSign * (postDepth / 2 + faceOffset),
            ),
            across: side.clone().multiplyScalar(tangentSign),
            vertical: WORLD_UP,
            normal: tangent.clone().multiplyScalar(tangentSign),
            width: postWidth,
            height: postPanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: panel % 2 === 1,
          })
        }

        for (const sideSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              side,
              sideSign * (postWidth / 2 + faceOffset),
            ),
            across: tangent.clone().multiplyScalar(-sideSign),
            vertical: WORLD_UP,
            normal: side.clone().multiplyScalar(sideSign),
            width: postDepth,
            height: postPanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
          })
        }
      }
    }
  }

  const barrierPosts = TRACKSIDE_BARRIER_POST_LAYOUT
  const [barrierPostWidth, barrierPostHeight, barrierPostDepth] = barrierPosts.size
  const barrierPostBaseY = Math.max(
    0,
    barrierPosts.centerY - barrierPostHeight / 2,
  )
  const exposedBarrierPostHeight = (
    barrierPosts.centerY + barrierPostHeight / 2 - barrierPostBaseY
  )
  const barrierPostPanelCount = Math.ceil(
    exposedBarrierPostHeight / maxPostPanelSpan,
  )
  const barrierPostPanelHeight = (
    exposedBarrierPostHeight / barrierPostPanelCount
  )
  const barrierPostLateral = roadWidth / 2 + barrierPosts.lateralOffsetFromRoad
  for (let post = 0; post < barrierPosts.count; post += 1) {
    const progress = post / barrierPosts.count
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)

    for (const lateralSign of [-1, 1]) {
      const postBase = point.clone().addScaledVector(
        side,
        lateralSign * barrierPostLateral,
      )
      for (let panel = 0; panel < barrierPostPanelCount; panel += 1) {
        const centerY = (
          barrierPostBaseY + (panel + 0.5) * barrierPostPanelHeight
        )
        const segmentCenter = postBase.clone().addScaledVector(WORLD_UP, centerY)
        for (const tangentSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              tangent,
              tangentSign * (barrierPostDepth / 2 + faceOffset),
            ),
            across: side.clone().multiplyScalar(tangentSign),
            vertical: WORLD_UP,
            normal: tangent.clone().multiplyScalar(tangentSign),
            width: barrierPostWidth,
            height: barrierPostPanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: (post + panel) % 2 === 1,
            cropU: barrierPostWidth / barrierPostPanelHeight,
          })
        }
        for (const sideSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              side,
              sideSign * (barrierPostWidth / 2 + faceOffset),
            ),
            across: tangent.clone().multiplyScalar(-sideSign),
            vertical: WORLD_UP,
            normal: side.clone().multiplyScalar(sideSign),
            width: barrierPostDepth,
            height: barrierPostPanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: (post + panel + sideSign) % 2 === 0,
            cropU: barrierPostDepth / barrierPostPanelHeight,
          })
        }
      }
      addPlane({
        center: postBase.clone().addScaledVector(
          WORLD_UP,
          barrierPostBaseY + barrierPostHeight + faceOffset,
        ),
        across: side,
        vertical: tangent.clone().multiplyScalar(-1),
        normal: WORLD_UP,
        width: barrierPostWidth,
        height: barrierPostDepth,
        variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
        mirrorU: post % 2 === 1,
      })
    }
  }

  for (const [boardIndex, board] of getBrakingBoardLayout(
    curve,
    venue,
    roadWidth,
  ).entries()) {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, board.progress, point, tangent, side)
    const poleCenter = point.clone()
      .addScaledVector(side, board.lateral)
      .addScaledVector(WORLD_UP, BRAKING_BOARD_PANEL.poleCenterY)
    const poleWidth = BRAKING_BOARD_PANEL.poleWidth
    const poleDepth = BRAKING_BOARD_PANEL.poleDepth
    const poleHeight = BRAKING_BOARD_PANEL.poleHeight

    for (const tangentSign of [-1, 1]) {
      addPlane({
        center: poleCenter.clone().addScaledVector(
          tangent,
          tangentSign * (poleDepth / 2 + faceOffset),
        ),
        across: side.clone().multiplyScalar(tangentSign),
        vertical: WORLD_UP,
        normal: tangent.clone().multiplyScalar(tangentSign),
        width: poleWidth,
        height: poleHeight,
        variant: GANTRY_STRUCTURE_VARIANTS.upright,
        mirrorU: (boardIndex + tangentSign) % 2 === 0,
        cropU: poleWidth / poleHeight,
      })
    }
    for (const sideSign of [-1, 1]) {
      addPlane({
        center: poleCenter.clone().addScaledVector(
          side,
          sideSign * (poleWidth / 2 + faceOffset),
        ),
        across: tangent.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal: side.clone().multiplyScalar(sideSign),
        width: poleDepth,
        height: poleHeight,
        variant: GANTRY_STRUCTURE_VARIANTS.upright,
        mirrorU: (boardIndex + sideSign) % 2 !== 0,
        cropU: poleDepth / poleHeight,
      })
    }
    addPlane({
      center: poleCenter.clone().addScaledVector(
        WORLD_UP,
        poleHeight / 2 + faceOffset,
      ),
      across: side,
      vertical: tangent.clone().multiplyScalar(-1),
      normal: WORLD_UP,
      width: poleWidth,
      height: poleDepth,
      variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
      mirrorU: boardIndex % 2 === 1,
    })
  }

  if (venue === 'apex') {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, APEX_TIMING_MAST_LAYOUT.progress, point, tangent, side)
    const timingMastLateral = (
      -roadWidth / 2 + APEX_TIMING_MAST_LAYOUT.lateralOffsetFromRoad
    )
    const mastBase = point.clone().addScaledVector(side, timingMastLateral)
    const [poleWidth, poleHeight, poleDepth] = APEX_TIMING_MAST_LAYOUT.pole.size
    const poleBaseY = APEX_TIMING_MAST_LAYOUT.pole.centerY - poleHeight / 2
    const polePanelCount = Math.ceil(poleHeight / maxPostPanelSpan)
    const polePanelHeight = poleHeight / polePanelCount

    for (let panel = 0; panel < polePanelCount; panel += 1) {
      const centerY = poleBaseY + (panel + 0.5) * polePanelHeight
      const segmentCenter = mastBase.clone().addScaledVector(WORLD_UP, centerY)
      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            tangent,
            tangentSign * (poleDepth / 2 + faceOffset),
          ),
          across: side.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: tangent.clone().multiplyScalar(tangentSign),
          width: poleWidth,
          height: polePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: panel % 2 === 1,
        })
      }
      for (const sideSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            side,
            sideSign * (poleWidth / 2 + faceOffset),
          ),
          across: tangent.clone().multiplyScalar(-sideSign),
          vertical: WORLD_UP,
          normal: side.clone().multiplyScalar(sideSign),
          width: poleDepth,
          height: polePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: panel % 2 === 0,
        })
      }
    }

    addPlane({
      center: mastBase.clone().addScaledVector(
        WORLD_UP,
        poleBaseY + poleHeight + faceOffset,
      ),
      across: side,
      vertical: tangent.clone().multiplyScalar(-1),
      normal: WORLD_UP,
      width: poleWidth,
      height: poleDepth,
      variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
    })

    for (const crossbar of APEX_TIMING_MAST_LAYOUT.crossbars) {
      const [barWidth, barHeight, barDepth] = crossbar.size
      const barCenter = mastBase.clone().addScaledVector(WORLD_UP, crossbar.centerY)
      const barPanelCount = Math.ceil(barWidth / maxCrossbarPanelSpan)
      const barPanelWidth = barWidth / barPanelCount
      for (let panel = 0; panel < barPanelCount; panel += 1) {
        const lateral = (panel - (barPanelCount - 1) / 2) * barPanelWidth
        const segmentCenter = barCenter.clone().addScaledVector(side, lateral)
        for (const tangentSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              tangent,
              tangentSign * (barDepth / 2 + faceOffset),
            ),
            across: side.clone().multiplyScalar(tangentSign),
            vertical: WORLD_UP,
            normal: tangent.clone().multiplyScalar(tangentSign),
            width: barPanelWidth,
            height: barHeight,
            variant: tangentSign < 0
              ? GANTRY_STRUCTURE_VARIANTS.crossbarFront
              : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
          })
        }
        for (const verticalSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              WORLD_UP,
              verticalSign * (barHeight / 2 + faceOffset),
            ),
            across: side,
            vertical: tangent.clone().multiplyScalar(-verticalSign),
            normal: WORLD_UP.clone().multiplyScalar(verticalSign),
            width: barPanelWidth,
            height: barDepth,
            variant: verticalSign < 0
              ? GANTRY_STRUCTURE_VARIANTS.underside
              : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
          })
        }
      }
      for (const sideSign of [-1, 1]) {
        addPlane({
          center: barCenter.clone().addScaledVector(
            side,
            sideSign * (barWidth / 2 + faceOffset),
          ),
          across: tangent.clone().multiplyScalar(-sideSign),
          vertical: WORLD_UP,
          normal: side.clone().multiplyScalar(sideSign),
          width: barDepth,
          height: barHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
        })
      }
    }

    const tower = APEX_VENUE_FACADE_LAYOUT.tower
    const [flagPoleWidth, flagPoleHeight, flagPoleDepth] = tower.flagPole.size
    const flagPolePanelCount = Math.ceil(flagPoleHeight / maxPostPanelSpan)
    const flagPolePanelHeight = flagPoleHeight / flagPolePanelCount
    const flagPoleBaseY = tower.flagPole.centerY - flagPoleHeight / 2
    const flagPolePoint = new THREE.Vector3()
    const flagPoleTangent = new THREE.Vector3()
    const flagPoleSide = new THREE.Vector3()
    getTrackFrame(
      curve,
      tower.progress,
      flagPolePoint,
      flagPoleTangent,
      flagPoleSide,
    )
    const flagPoleBase = flagPolePoint.clone().addScaledVector(
      flagPoleSide,
      tower.lateral,
    )
    for (let panel = 0; panel < flagPolePanelCount; panel += 1) {
      const segmentCenter = flagPoleBase.clone().addScaledVector(
        WORLD_UP,
        flagPoleBaseY + (panel + 0.5) * flagPolePanelHeight,
      )
      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            flagPoleTangent,
            tangentSign * (flagPoleDepth / 2 + faceOffset),
          ),
          across: flagPoleSide.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: flagPoleTangent.clone().multiplyScalar(tangentSign),
          width: flagPoleWidth,
          height: flagPolePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: panel % 2 === 1,
          cropU: flagPoleWidth / flagPolePanelHeight,
        })
      }
      for (const sideSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            flagPoleSide,
            sideSign * (flagPoleWidth / 2 + faceOffset),
          ),
          across: flagPoleTangent.clone().multiplyScalar(-sideSign),
          vertical: WORLD_UP,
          normal: flagPoleSide.clone().multiplyScalar(sideSign),
          width: flagPoleDepth,
          height: flagPolePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: panel % 2 === 0,
          cropU: flagPoleDepth / flagPolePanelHeight,
        })
      }
    }
    addPlane({
      center: flagPoleBase.clone().addScaledVector(
        WORLD_UP,
        flagPoleBaseY + flagPoleHeight + faceOffset,
      ),
      across: flagPoleSide,
      vertical: flagPoleTangent.clone().multiplyScalar(-1),
      normal: WORLD_UP,
      width: flagPoleWidth,
      height: flagPoleDepth,
      variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
    })

    for (const light of APEX_PIT_LANE_LIGHT_LAYOUT) {
      const lightPoint = new THREE.Vector3()
      const lightTangent = new THREE.Vector3()
      const lightSide = new THREE.Vector3()
      getTrackFrame(
        curve,
        light.progress,
        lightPoint,
        lightTangent,
        lightSide,
      )

      const [poleWidth, poleHeight, poleDepth] = light.pole.size
      const polePanelCount = Math.ceil(poleHeight / maxPostPanelSpan)
      const polePanelHeight = poleHeight / polePanelCount
      const poleBaseY = light.pole.centerY - poleHeight / 2
      const poleBase = lightPoint.clone()
        .addScaledVector(lightSide, light.pole.lateral)
        .addScaledVector(lightTangent, light.along)
      for (let panel = 0; panel < polePanelCount; panel += 1) {
        const segmentCenter = poleBase.clone().addScaledVector(
          WORLD_UP,
          poleBaseY + (panel + 0.5) * polePanelHeight,
        )
        for (const tangentSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              lightTangent,
              tangentSign * (poleDepth / 2 + faceOffset),
            ),
            across: lightSide.clone().multiplyScalar(tangentSign),
            vertical: WORLD_UP,
            normal: lightTangent.clone().multiplyScalar(tangentSign),
            width: poleWidth,
            height: polePanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: panel % 2 === 1,
            cropU: poleWidth / polePanelHeight,
          })
        }
        for (const sideSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              lightSide,
              sideSign * (poleWidth / 2 + faceOffset),
            ),
            across: lightTangent.clone().multiplyScalar(-sideSign),
            vertical: WORLD_UP,
            normal: lightSide.clone().multiplyScalar(sideSign),
            width: poleDepth,
            height: polePanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: panel % 2 === 0,
            cropU: poleDepth / polePanelHeight,
          })
        }
      }
      addPlane({
        center: poleBase.clone().addScaledVector(
          WORLD_UP,
          poleBaseY + poleHeight + faceOffset,
        ),
        across: lightSide,
        vertical: lightTangent.clone().multiplyScalar(-1),
        normal: WORLD_UP,
        width: poleWidth,
        height: poleDepth,
        variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
      })

      const [armWidth, armHeight, armLength] = light.arm.size
      const armPanelCount = Math.ceil(armLength / maxPostPanelSpan)
      const armPanelLength = armLength / armPanelCount
      const armBase = lightPoint.clone()
        .addScaledVector(lightSide, light.arm.lateral)
        .addScaledVector(lightTangent, light.along)
        .addScaledVector(WORLD_UP, light.arm.centerY)
      for (let panel = 0; panel < armPanelCount; panel += 1) {
        const segmentAlong = (panel - (armPanelCount - 1) / 2) * armPanelLength
        const segmentCenter = armBase.clone().addScaledVector(
          lightTangent,
          segmentAlong,
        )
        for (const sideSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              lightSide,
              sideSign * (armWidth / 2 + faceOffset),
            ),
            across: lightTangent.clone().multiplyScalar(-sideSign),
            vertical: WORLD_UP,
            normal: lightSide.clone().multiplyScalar(sideSign),
            width: armPanelLength,
            height: armHeight,
            variant: sideSign < 0
              ? GANTRY_STRUCTURE_VARIANTS.crossbarFront
              : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
            mirrorU: panel % 2 === 1,
            cropV: armHeight / armPanelLength,
          })
        }
        for (const verticalSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              WORLD_UP,
              verticalSign * (armHeight / 2 + faceOffset),
            ),
            across: lightSide,
            vertical: lightTangent.clone().multiplyScalar(-verticalSign),
            normal: WORLD_UP.clone().multiplyScalar(verticalSign),
            width: armWidth,
            height: armPanelLength,
            variant: verticalSign < 0
              ? GANTRY_STRUCTURE_VARIANTS.underside
              : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
            cropU: armWidth / armPanelLength,
          })
        }
      }
      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: armBase.clone().addScaledVector(
            lightTangent,
            tangentSign * (armLength / 2 + faceOffset),
          ),
          across: lightSide.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: lightTangent.clone().multiplyScalar(tangentSign),
          width: armWidth,
          height: armHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
        })
      }
    }
  }

  if (venue === 'apex') {
    const [poleWidth, poleHeight, poleDepth] = APEX_FLOODLIGHT_LAYOUT.pole.size
    const polePanelCount = Math.ceil(poleHeight / maxPostPanelSpan)
    const polePanelHeight = poleHeight / polePanelCount
    const poleBaseY = APEX_FLOODLIGHT_LAYOUT.pole.centerY - poleHeight / 2
    for (let index = 0; index < FLOODLIGHT_COUNT; index += 1) {
      const progress = (
        index / FLOODLIGHT_COUNT + APEX_FLOODLIGHT_LAYOUT.progressOffset
      )
      const lateral = (index % 2 === 0 ? -1 : 1) * (
        roadWidth / 2 + APEX_FLOODLIGHT_LAYOUT.lateralOffsetFromRoad
      )
      const point = new THREE.Vector3()
      const tangent = new THREE.Vector3()
      const side = new THREE.Vector3()
      getTrackFrame(curve, progress, point, tangent, side)
      const poleBase = point.clone().addScaledVector(side, lateral)
      for (let panel = 0; panel < polePanelCount; panel += 1) {
        const segmentCenter = poleBase.clone().addScaledVector(
          WORLD_UP,
          poleBaseY + (panel + 0.5) * polePanelHeight,
        )
        for (const tangentSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              tangent,
              tangentSign * (poleDepth / 2 + faceOffset),
            ),
            across: side.clone().multiplyScalar(tangentSign),
            vertical: WORLD_UP,
            normal: tangent.clone().multiplyScalar(tangentSign),
            width: poleWidth,
            height: polePanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: (index + panel) % 2 === 1,
            cropU: poleWidth / polePanelHeight,
          })
        }
        for (const sideSign of [-1, 1]) {
          addPlane({
            center: segmentCenter.clone().addScaledVector(
              side,
              sideSign * (poleWidth / 2 + faceOffset),
            ),
            across: tangent.clone().multiplyScalar(-sideSign),
            vertical: WORLD_UP,
            normal: side.clone().multiplyScalar(sideSign),
            width: poleDepth,
            height: polePanelHeight,
            variant: GANTRY_STRUCTURE_VARIANTS.upright,
            mirrorU: (index + panel + sideSign) % 2 === 0,
            cropU: poleDepth / polePanelHeight,
          })
        }
      }
    }
  }

  for (const [cameraIndex, progress] of BROADCAST_CAMERA_PROGRESS.entries()) {
    const cameraSideSign = cameraIndex % 2 === 0 ? 1 : -1
    const cameraPoint = new THREE.Vector3()
    const cameraTangent = new THREE.Vector3()
    const cameraSide = new THREE.Vector3()
    getTrackFrame(
      curve,
      progress,
      cameraPoint,
      cameraTangent,
      cameraSide,
    )
    const mastLateral = cameraSideSign * (
      roadWidth / 2 + BROADCAST_CAMERA_SUPPORT_LAYOUT.lateralOffsetFromRoad
    )
    const pole = BROADCAST_CAMERA_SUPPORT_LAYOUT.pole
    const [poleWidth, poleHeight, poleDepth] = pole.size
    const polePanelCount = Math.ceil(poleHeight / maxPostPanelSpan)
    const polePanelHeight = poleHeight / polePanelCount
    const poleBaseY = pole.centerY - poleHeight / 2
    const poleBase = cameraPoint.clone().addScaledVector(cameraSide, mastLateral)
    for (let panel = 0; panel < polePanelCount; panel += 1) {
      const segmentCenter = poleBase.clone().addScaledVector(
        WORLD_UP,
        poleBaseY + (panel + 0.5) * polePanelHeight,
      )
      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            cameraTangent,
            tangentSign * (poleDepth / 2 + faceOffset),
          ),
          across: cameraSide.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: cameraTangent.clone().multiplyScalar(tangentSign),
          width: poleWidth,
          height: polePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: (cameraIndex + panel) % 2 === 1,
          cropU: poleWidth / polePanelHeight,
        })
      }
      for (const sideSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            cameraSide,
            sideSign * (poleWidth / 2 + faceOffset),
          ),
          across: cameraTangent.clone().multiplyScalar(-sideSign),
          vertical: WORLD_UP,
          normal: cameraSide.clone().multiplyScalar(sideSign),
          width: poleDepth,
          height: polePanelHeight,
          variant: GANTRY_STRUCTURE_VARIANTS.upright,
          mirrorU: (cameraIndex + panel + sideSign) % 2 === 0,
          cropU: poleDepth / polePanelHeight,
        })
      }
    }

    const arm = BROADCAST_CAMERA_SUPPORT_LAYOUT.arm
    const [armWidth, armHeight, armDepth] = arm.size
    const armPanelCount = Math.ceil(armWidth / maxPostPanelSpan)
    const armPanelWidth = armWidth / armPanelCount
    const armCenter = cameraPoint.clone()
      .addScaledVector(
        cameraSide,
        mastLateral + cameraSideSign * arm.lateralOffsetFromMast,
      )
      .addScaledVector(WORLD_UP, arm.centerY)
    for (let panel = 0; panel < armPanelCount; panel += 1) {
      const segmentCenter = armCenter.clone().addScaledVector(
        cameraSide,
        (panel - (armPanelCount - 1) / 2) * armPanelWidth,
      )
      for (const tangentSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            cameraTangent,
            tangentSign * (armDepth / 2 + faceOffset),
          ),
          across: cameraSide.clone().multiplyScalar(tangentSign),
          vertical: WORLD_UP,
          normal: cameraTangent.clone().multiplyScalar(tangentSign),
          width: armPanelWidth,
          height: armHeight,
          variant: tangentSign < 0
            ? GANTRY_STRUCTURE_VARIANTS.crossbarFront
            : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
          mirrorU: panel % 2 === 1,
          cropV: armHeight / armPanelWidth,
        })
      }
      for (const verticalSign of [-1, 1]) {
        addPlane({
          center: segmentCenter.clone().addScaledVector(
            WORLD_UP,
            verticalSign * (armHeight / 2 + faceOffset),
          ),
          across: cameraSide,
          vertical: cameraTangent.clone().multiplyScalar(-verticalSign),
          normal: WORLD_UP.clone().multiplyScalar(verticalSign),
          width: armPanelWidth,
          height: armDepth,
          variant: verticalSign < 0
            ? GANTRY_STRUCTURE_VARIANTS.underside
            : GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
          cropV: armDepth / armPanelWidth,
        })
      }
    }
    for (const sideSign of [-1, 1]) {
      addPlane({
        center: armCenter.clone().addScaledVector(
          cameraSide,
          sideSign * (armWidth / 2 + faceOffset),
        ),
        across: cameraTangent.clone().multiplyScalar(-sideSign),
        vertical: WORLD_UP,
        normal: cameraSide.clone().multiplyScalar(sideSign),
        width: armDepth,
        height: armHeight,
        variant: GANTRY_STRUCTURE_VARIANTS.serviceBackEnd,
      })
    }
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error('Gantry structure surface geometry could not be merged')
  merged.name = 'shared-gantry-structure-surface-geometry'
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
