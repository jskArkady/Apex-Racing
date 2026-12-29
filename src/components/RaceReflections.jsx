import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { racerTelemetry } from '../utils/racerTelemetry'
import { START_FINISH_PROGRESS } from '../utils/trackData'
import { createSkyDomeGeometry, useSkyPanorama } from './skyPanorama'
import { GRAPHICS_QUALITY } from '../utils/graphicsQuality'
import {
  HARBOUR_TUNNEL_END_PROGRESS,
  HARBOUR_TUNNEL_START_PROGRESS,
} from './trackGeometry'

const PROBE_RADIUS = 100
// One sky lights the whole scene, so the enclosed tunnel needs its own exposure
// or its floor and barriers would be lit by a sky they cannot see.
const TUNNEL_SKY_EXPOSURE = 0.2
const TUNNEL_FADE_PROGRESS = 0.012
const EXPOSURE_DAMPING = 6
// An unlit ground disc is brighter than the shaded ground it represents; scale
// it down so grass and sand do not flood roofs and barriers with their hue.
const GROUND_BOUNCE_SCALE = 0.5

export function calculateSkyExposure(venue, progress) {
  if (venue !== 'harbour' || !Number.isFinite(progress)) return 1
  const entering = THREE.MathUtils.smoothstep(
    progress,
    HARBOUR_TUNNEL_START_PROGRESS - TUNNEL_FADE_PROGRESS,
    HARBOUR_TUNNEL_START_PROGRESS + TUNNEL_FADE_PROGRESS,
  )
  const leaving = THREE.MathUtils.smoothstep(
    progress,
    HARBOUR_TUNNEL_END_PROGRESS - TUNNEL_FADE_PROGRESS,
    HARBOUR_TUNNEL_END_PROGRESS + TUNNEL_FADE_PROGRESS,
  )
  return THREE.MathUtils.lerp(1, TUNNEL_SKY_EXPOSURE, entering * (1 - leaving))
}

// Telemetry publishes laps * 100 plus the percentage driven past the line.
export function getCurveProgressFromScore(score) {
  if (!Number.isFinite(score)) return null
  return (((score / 100 + START_FINISH_PROGRESS) % 1) + 1) % 1
}

// A closed, unlit scene: the venue sky above the horizon, its bounce colour
// below, and optional floodlight banks. The night panorama is almost black, so
// without those banks a floodlit car would have nothing bright to reflect.
export function createReflectionProbeScene(environment, panorama = null) {
  const scene = new THREE.Scene()
  scene.name = 'race-reflection-probe'
  const add = (geometry, material) => {
    const mesh = new THREE.Mesh(geometry, material)
    scene.add(mesh)
    return mesh
  }

  const dome = add(
    createSkyDomeGeometry(PROBE_RADIUS),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(panorama ? '#ffffff' : environment.skyColor)
        .multiply(new THREE.Color(environment.reflectionTint)),
      map: panorama,
      side: THREE.BackSide,
      toneMapped: false,
    }),
  )
  dome.name = 'reflection-sky-dome'

  const ground = add(
    new THREE.CircleGeometry(PROBE_RADIUS, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(environment.hemisphereGroundColor)
        .multiplyScalar(GROUND_BOUNCE_SCALE),
      toneMapped: false,
    }),
  )
  ground.name = 'reflection-ground'
  ground.position.y = -1

  const banks = environment.reflectionFloodlights
  for (let index = 0; index < (banks?.count ?? 0); index += 1) {
    const azimuth = (index + 0.5) / banks.count * Math.PI * 2
    const bank = add(
      new THREE.PlaneGeometry(banks.width, banks.height),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(banks.color).multiplyScalar(banks.intensity),
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    )
    bank.name = `reflection-floodlight-${index}`
    bank.position.set(
      Math.cos(azimuth) * Math.cos(banks.elevation),
      Math.sin(banks.elevation),
      Math.sin(azimuth) * Math.cos(banks.elevation),
    ).multiplyScalar(PROBE_RADIUS * 0.8)
    bank.lookAt(0, 0, 0)
  }
  return scene
}

export function disposeReflectionProbeScene(scene) {
  scene.traverse((object) => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
}

function renderReflectionProbe(gl, environment, panorama, size) {
  const generator = new THREE.PMREMGenerator(gl)
  const probeScene = createReflectionProbeScene(environment, panorama)
  try {
    return generator.fromScene(probeScene, 0, 0.1, PROBE_RADIUS * 2, { size })
  } finally {
    disposeReflectionProbeScene(probeScene)
    generator.dispose()
  }
}

const hasImage = texture => (texture?.image?.width ?? 0) > 0

// Image-based reflections for the glossy materials in a race.
export default function RaceReflections({ track, size = GRAPHICS_QUALITY.high.reflectionSize, panorama: shared }) {
  const { environment, venue } = track
  const panorama = useSkyPanorama(size ? venue : null, shared)
  const probeRef = useRef(null)

  useEffect(() => () => {
    const probe = probeRef.current
    if (probe) {
      if (probe.target && probe.scene.environment === probe.target.texture) {
        probe.scene.environment = null
        probe.scene.environmentIntensity = 1
      }
      probe.canvas?.removeEventListener('webglcontextrestored', probe.handleRestore)
      probe.target?.dispose()
      probeRef.current = null
    }
    racerTelemetry.skyExposure = 1
  }, [environment, panorama, size])

  useFrame((state, delta) => {
    const { gl, scene } = state
    if (!gl || !scene) return

    // The sky colour stands in until the panorama arrives, or permanently if
    // its download fails, so a race never runs without its sky illumination.
    const usesPanorama = hasImage(panorama)
    let probe = probeRef.current
    const targetExposure = calculateSkyExposure(
      venue,
      getCurveProgressFromScore(racerTelemetry.progress?.player),
    )
    // Tunnel lighting still follows the car when reflections are disabled.
    racerTelemetry.skyExposure = THREE.MathUtils.lerp(
      racerTelemetry.skyExposure,
      targetExposure,
      1 - Math.exp(-EXPOSURE_DAMPING * Math.min(delta, 0.1)),
    )
    if (!size) return
    if (!probe) {
      probe = { canvas: gl.domElement, scene, stale: true, target: null, usesPanorama }
      const created = probe
      // The probe exists only in GPU memory, so unlike textures Three.js cannot
      // restore it. Repaint even when a paused race renders on demand.
      probe.handleRestore = () => {
        created.stale = true
        state.invalidate?.()
      }
      probe.canvas?.addEventListener('webglcontextrestored', probe.handleRestore)
      probeRef.current = probe
      racerTelemetry.skyExposure = targetExposure
    }
    if (probe.stale || probe.usesPanorama !== usesPanorama) {
      const previousTarget = probe.target
      probe.target = renderReflectionProbe(gl, environment, usesPanorama ? panorama : null, size)
      probe.usesPanorama = usesPanorama
      probe.stale = false
      scene.environment = probe.target.texture
      previousTarget?.dispose()
    }
    scene.environmentIntensity = environment.reflectionIntensity * racerTelemetry.skyExposure
  })

  return null
}
