import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  COLORS,
  FLOODLIGHT_COUNT,
  MEDIA_BRIDGE_PROGRESS,
  PIT_BAYS,
  PIT_STRAIGHT_PROGRESS,
  ROAD_WIDTH,
  START_GANTRY_PROGRESS,
  START_LIGHT_LATERALS,
  START_LIGHT_ROW_LEVELS,
  START_SIGNAL_BODY,
} from './layout.js'
import {
  buildTrackPanelGeometry,
  getTrackFrame,
  pushTrackGlowBox,
  pushTrackGlowCylinder,
  pushWorldGlowBox,
} from './primitives.js'
import { APEX_FLOODLIGHT_LAYOUT, APEX_PIT_LANE_LIGHT_LAYOUT } from '../venues/apexLayout.js'
import {
  getHarbourTunnelLayout,
  getHarbourTunnelLightingLayout,
  HARBOUR_TUNNEL_LIGHT_FIXTURE,
  HARBOUR_TUNNEL_ROOF_UNDERSIDE,
} from '../venues/harbourLayout.js'
import { TEMPLE_START_GANTRY_TRIM_LAYOUT } from '../venues/templeLayout.js'

export const TRACK_LIGHTING_GRAPHICS_VARIANTS = Object.freeze({
  floodlightFront: 0,
  startSignal: 1,
  tunnelLuminaire: 2,
  tunnelLuminaireService: 3,
  floodlightRear: 3,
  startSignalService: 3,
})
export const TRACK_GLOW_SURFACE_VARIANTS = Object.freeze({
  signalLens: 0,
  amberRail: 1,
  ringBand: 2,
  waterShimmer: 3,
})

export function getTrackLightingGraphicsLayout(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  if (
    !curve
    || typeof curve.getPointAt !== 'function'
    || typeof curve.getTangentAt !== 'function'
  ) {
    throw new TypeError('Track-lighting graphics require a finite track curve')
  }

  const faceOffset = 0.012
  const layout = []
  const [signalWidth, signalHeight, signalDepth] = START_SIGNAL_BODY.size
  const signalFaceWidth = signalWidth - 0.04
  const signalFaceHeight = signalHeight - 0.04
  const signalFaceDepth = signalDepth - 0.04
  const signalHousingOffset = faceOffset - 0.002

  for (const lateral of START_LIGHT_LATERALS) {
    for (const centerY of START_LIGHT_ROW_LEVELS) {
      layout.push(Object.freeze({
        kind: 'startSignal',
        surface: 'lens',
        progress: START_GANTRY_PROGRESS,
        lateral,
        along: -(signalDepth / 2 + faceOffset),
        centerY,
        width: START_SIGNAL_BODY.lensSize,
        height: START_SIGNAL_BODY.lensSize,
        normalAxis: 'along',
        normalSign: -1,
        variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.startSignal,
      }))
      for (const serviceFace of [
        {
          surface: 'frontHousing',
          lateral,
          along: -(signalDepth / 2 + signalHousingOffset),
          centerY,
          width: signalFaceWidth,
          height: signalFaceHeight,
          normalAxis: 'along',
          normalSign: -1,
          atlasCropV: signalFaceHeight / signalFaceWidth,
        },
        {
          surface: 'rear',
          lateral,
          along: signalDepth / 2 + faceOffset,
          centerY,
          width: signalFaceWidth,
          height: signalFaceHeight,
          normalAxis: 'along',
          normalSign: 1,
          atlasCropV: signalFaceHeight / signalFaceWidth,
        },
        ...[-1, 1].map(normalSign => ({
          surface: normalSign < 0 ? 'nearEnd' : 'farEnd',
          lateral: lateral + normalSign * (signalWidth / 2 + faceOffset),
          along: 0,
          centerY,
          width: signalFaceDepth,
          height: signalFaceHeight,
          normalAxis: 'lateral',
          normalSign,
          atlasCropV: signalFaceHeight / signalFaceDepth,
        })),
        ...[-1, 1].map(normalSign => ({
          surface: normalSign < 0 ? 'bottom' : 'top',
          lateral,
          along: 0,
          centerY: centerY + normalSign * (signalHeight / 2 + faceOffset),
          width: signalFaceWidth,
          height: signalFaceDepth,
          normalAxis: 'vertical',
          normalSign,
          atlasCropU: signalFaceWidth / signalFaceDepth,
        })),
      ]) {
        layout.push(Object.freeze({
          kind: 'startSignalService',
          progress: START_GANTRY_PROGRESS,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.startSignalService,
          ...serviceFace,
        }))
      }
    }
  }

  if (venue === 'apex') {
    const [headWidth, headHeight, headDepth] = APEX_FLOODLIGHT_LAYOUT.head.size
    for (let index = 0; index < FLOODLIGHT_COUNT; index += 1) {
      const progress = index / FLOODLIGHT_COUNT + APEX_FLOODLIGHT_LAYOUT.progressOffset
      const lateral = (index % 2 === 0 ? -1 : 1)
        * (roadWidth / 2 + APEX_FLOODLIGHT_LAYOUT.lateralOffsetFromRoad)
      for (const face of [
        {
          kind: 'floodlightFront',
          surface: 'front',
          lateral,
          along: -(headDepth / 2 + faceOffset),
          centerY: APEX_FLOODLIGHT_LAYOUT.head.centerY,
          width: headWidth,
          height: headHeight,
          normalAxis: 'along',
          normalSign: -1,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightFront,
        },
        {
          kind: 'floodlightRear',
          surface: 'rear',
          lateral,
          along: headDepth / 2 + faceOffset,
          centerY: APEX_FLOODLIGHT_LAYOUT.head.centerY,
          width: headWidth,
          height: headHeight,
          normalAxis: 'along',
          normalSign: 1,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        },
        ...[-1, 1].map(normalSign => ({
          kind: 'floodlightRear',
          surface: normalSign < 0 ? 'nearEnd' : 'farEnd',
          lateral: lateral + normalSign * (headWidth / 2 + faceOffset),
          along: 0,
          centerY: APEX_FLOODLIGHT_LAYOUT.head.centerY,
          width: headDepth,
          height: headHeight,
          normalAxis: 'lateral',
          normalSign,
          atlasCropU: headDepth / headHeight,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        })),
        ...[-1, 1].map(normalSign => ({
          kind: 'floodlightRear',
          surface: normalSign < 0 ? 'bottom' : 'top',
          lateral,
          along: 0,
          centerY: APEX_FLOODLIGHT_LAYOUT.head.centerY
            + normalSign * (headHeight / 2 + faceOffset),
          width: headWidth,
          height: headDepth,
          normalAxis: 'vertical',
          normalSign,
          atlasCropV: headDepth / headWidth,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        })),
      ]) {
        layout.push(Object.freeze({
          ...face,
          progress,
        }))
      }
    }
    for (const light of APEX_PIT_LANE_LIGHT_LAYOUT) {
      const [headWidth, headHeight, headDepth] = light.head.size
      for (const face of [
        {
          kind: 'floodlightFront',
          surface: 'front',
          lateral: light.head.lateral - (headWidth / 2 + faceOffset),
          along: light.along,
          centerY: light.head.centerY,
          width: headDepth,
          height: headHeight,
          normalAxis: 'lateral',
          normalSign: -1,
          atlasCropV: headHeight / headDepth,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightFront,
        },
        {
          kind: 'floodlightRear',
          surface: 'rear',
          lateral: light.head.lateral + (headWidth / 2 + faceOffset),
          along: light.along,
          centerY: light.head.centerY,
          width: headDepth,
          height: headHeight,
          normalAxis: 'lateral',
          normalSign: 1,
          atlasCropV: headHeight / headDepth,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        },
        ...[-1, 1].map(normalSign => ({
          kind: 'floodlightRear',
          surface: normalSign < 0 ? 'nearEnd' : 'farEnd',
          lateral: light.head.lateral,
          along: light.along + normalSign * (headDepth / 2 + faceOffset),
          centerY: light.head.centerY,
          width: headWidth,
          height: headHeight,
          normalAxis: 'along',
          normalSign,
          atlasCropV: headHeight / headWidth,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        })),
        ...[-1, 1].map(normalSign => ({
          kind: 'floodlightRear',
          surface: normalSign < 0 ? 'bottom' : 'top',
          lateral: light.head.lateral,
          along: light.along,
          centerY: light.head.centerY
            + normalSign * (headHeight / 2 + faceOffset),
          width: headWidth,
          height: headDepth,
          normalAxis: 'vertical',
          normalSign,
          atlasCropU: headWidth / headDepth,
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.floodlightRear,
        })),
      ]) {
        layout.push(Object.freeze({
          ...face,
          progress: light.progress,
        }))
      }
    }
  } else if (venue === 'harbour') {
    const tunnelLighting = getHarbourTunnelLightingLayout(curve, roadWidth)
    const [fixtureWidth, fixtureHeight, fixtureDepth] = (
      HARBOUR_TUNNEL_LIGHT_FIXTURE.size
    )
    for (const progress of tunnelLighting.progresses) {
      for (const sideSign of [-1, 1]) {
        const lateral = sideSign * tunnelLighting.fixtureLateral
        layout.push(Object.freeze({
          kind: 'tunnelLuminaire',
          progress,
          lateral,
          along: 0,
          centerY: HARBOUR_TUNNEL_ROOF_UNDERSIDE - faceOffset,
          width: 1.22,
          height: 0.97,
          normalAxis: 'vertical',
          normalSign: -1,
          surface: 'down',
          variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.tunnelLuminaire,
        }))
        for (const normalSign of [-1, 1]) {
          layout.push(Object.freeze({
            kind: 'tunnelLuminaireService',
            progress,
            lateral,
            along: normalSign * fixtureDepth / 2,
            centerY: HARBOUR_TUNNEL_LIGHT_FIXTURE.centerY,
            width: fixtureWidth,
            height: fixtureHeight,
            normalAxis: 'along',
            normalSign,
            surface: normalSign < 0 ? 'nearEnd' : 'farEnd',
            atlasCropV: fixtureHeight / fixtureWidth,
            variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.tunnelLuminaireService,
          }))
          layout.push(Object.freeze({
            kind: 'tunnelLuminaireService',
            progress,
            lateral: lateral + normalSign * fixtureWidth / 2,
            along: 0,
            centerY: HARBOUR_TUNNEL_LIGHT_FIXTURE.centerY,
            width: fixtureDepth,
            height: fixtureHeight,
            normalAxis: 'lateral',
            normalSign,
            surface: normalSign < 0 ? 'left' : 'right',
            atlasCropV: fixtureHeight / fixtureDepth,
            variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.tunnelLuminaireService,
          }))
          layout.push(Object.freeze({
            kind: 'tunnelLuminaireService',
            progress,
            lateral,
            along: 0,
            centerY: (
              HARBOUR_TUNNEL_LIGHT_FIXTURE.centerY
              + normalSign * fixtureHeight / 2
            ),
            width: fixtureWidth,
            height: fixtureDepth,
            normalAxis: 'vertical',
            normalSign,
            surface: normalSign < 0 ? 'bottomHousing' : 'top',
            atlasCropV: fixtureDepth / fixtureWidth,
            variant: TRACK_LIGHTING_GRAPHICS_VARIANTS.tunnelLuminaireService,
          }))
        }
      }
    }
  }

  return Object.freeze(layout)
}

export function createTrackLightingGraphicsGeometry(
  curve,
  venue = 'apex',
  roadWidth = ROAD_WIDTH,
) {
  const layout = getTrackLightingGraphicsLayout(curve, venue, roadWidth)
  return buildTrackPanelGeometry(curve, layout)
}

export function createCircuitGlowGeometry(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  const parts = []
  for (const lateral of START_LIGHT_LATERALS) {
    for (const rowLevel of START_LIGHT_ROW_LEVELS) {
      pushTrackGlowBox(
        parts,
        curve,
        START_GANTRY_PROGRESS,
        lateral,
        rowLevel,
        [0.5, 0.13, 0.56],
        COLORS.red,
        TRACK_GLOW_SURFACE_VARIANTS.signalLens,
      )
    }
  }

  if (venue === 'apex') {
    for (const bay of PIT_BAYS) {
      pushTrackGlowBox(
        parts,
        curve,
        PIT_STRAIGHT_PROGRESS,
        -17.05,
        2.78,
        [0.12, 0.12, 3.4],
        COLORS.warm,
        TRACK_GLOW_SURFACE_VARIANTS.amberRail,
        bay * 4.8,
      )
    }
    for (const progress of [START_GANTRY_PROGRESS, ...MEDIA_BRIDGE_PROGRESS]) {
      pushTrackGlowBox(
        parts,
        curve,
        progress,
        0,
        progress === START_GANTRY_PROGRESS ? 7.18 : 5.53,
        [6.9, 0.13, 0.74],
        COLORS.gold,
        TRACK_GLOW_SURFACE_VARIANTS.amberRail,
      )
    }
    for (let floor = 0; floor < 8; floor += 1) {
      pushTrackGlowCylinder(
        parts,
        curve,
        0.53,
        -36,
        3.53 + floor * 3.15,
        7.48,
        0.12,
        floor % 2 === 0 ? COLORS.cyan : COLORS.gold,
        TRACK_GLOW_SURFACE_VARIANTS.ringBand,
        0,
        20,
      )
    }
  } else if (venue === 'harbour') {
    const tunnelLayout = getHarbourTunnelLayout(curve)
    // Continuous side service strips give the eye a direction line through the
    // bend without adding another transparent material or draw call.
    for (const progress of tunnelLayout.progresses) {
      for (const side of [-1, 1]) {
        pushTrackGlowBox(
          parts,
          curve,
          progress,
          side * (roadWidth / 2 - 0.72),
          3.82,
          [0.1, 0.1, tunnelLayout.panelLength],
          COLORS.warm,
          TRACK_GLOW_SURFACE_VARIANTS.amberRail,
        )
      }
    }
    pushWorldGlowBox(
      parts,
      [285, 0.04, 62],
      [20, 0.065, 121],
      COLORS.waterGlow,
      TRACK_GLOW_SURFACE_VARIANTS.waterShimmer,
    )
  } else if (venue === 'temple') {
    for (const trim of TEMPLE_START_GANTRY_TRIM_LAYOUT) {
      pushTrackGlowBox(
        parts,
        curve,
        trim.progress,
        trim.lateral,
        7.5,
        [2.2, 0.1, 0.7],
        trim.color,
        TRACK_GLOW_SURFACE_VARIANTS.amberRail,
      )
    }
    pushTrackGlowBox(
      parts,
      curve,
      0.03,
      -27.45,
      13.8,
      [0.08, 0.5, 4.6],
      COLORS.red,
      TRACK_GLOW_SURFACE_VARIANTS.ringBand,
    )
  }

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

export function getFloodlightPositions(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  if (venue !== 'apex') return []
  return [0.015, 0.14, 0.28, 0.42, 0.56, 0.7, 0.82, 0.94].map((progress, index) => {
    const point = new THREE.Vector3()
    const tangent = new THREE.Vector3()
    const side = new THREE.Vector3()
    getTrackFrame(curve, progress, point, tangent, side)
    point.addScaledVector(side, (index % 2 === 0 ? -1 : 1) * (roadWidth / 2 + 3.5))
    point.y += 7.1
    return point.toArray()
  })
}
