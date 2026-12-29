import { createGhostMaterials } from '../utils/ghostMaterials'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../store/gameStore'
import { getSteeringAngle } from '../utils/vehicleMotion'
import { createFormulaBodyworkGeometry, createFormulaLiveryGeometry } from './formulaBodywork'
import useSharedFormulaAssets, { loadFormulaAtlas } from './useSharedFormulaAssets'
import { createFormulaLightingSurfaceGeometry } from './formulaLighting'
import { createFormulaCockpitMechanicalGeometry } from './formulaMechanical'
import {
  createFormulaTyreSurfaceGeometry,
  createFormulaWheelCoverSurfaceGeometry,
  createFormulaWheelHardwareGeometry,
  getWheelWidth,
  WHEEL_LAYOUT,
} from './formulaWheels'
import playerFormulaLiveryAtlasUrl from '../assets/textures/player-formula-livery-surface-atlas-1024.webp'
import aiBlueFormulaLiveryAtlasUrl from '../assets/textures/ai-blue-formula-livery-surface-atlas-1024.webp'
import aiGreenFormulaLiveryAtlasUrl from '../assets/textures/ai-green-formula-livery-surface-atlas-1024.webp'
import aiOrangeFormulaLiveryAtlasUrl from '../assets/textures/ai-orange-formula-livery-surface-atlas-1024.webp'
import playerFormulaBodyworkAtlasUrl from '../assets/textures/player-formula-bodywork-surface-atlas-1024.webp'
import aiBlueFormulaBodyworkAtlasUrl from '../assets/textures/ai-blue-formula-bodywork-surface-atlas-1024.webp'
import aiGreenFormulaBodyworkAtlasUrl from '../assets/textures/ai-green-formula-bodywork-surface-atlas-1024.webp'
import aiOrangeFormulaBodyworkAtlasUrl from '../assets/textures/ai-orange-formula-bodywork-surface-atlas-1024.webp'

export {
  FORMULA_LIGHTING_SURFACE_VARIANTS,
  createFormulaBrakeGlowGeometry,
  createFormulaLightingSurfaceGeometry,
} from './formulaLighting'
export {
  FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS,
  HALO_HOOP,
  HALO_PILLAR,
  SUSPENSION_STRUTS,
  createFormulaCockpitMechanicalGeometry,
} from './formulaMechanical'
export {
  FORMULA_TYRE_SURFACE_VARIANTS,
  WHEEL_LAYOUT,
  createFormulaTyreSurfaceGeometry,
  createFormulaWheelCoverSurfaceGeometry,
  createFormulaWheelHardwareGeometry,
} from './formulaWheels'

export const FORMULA_LIVERY_ATLASES = Object.freeze({
  player: Object.freeze({
    id: 'player',
    url: playerFormulaLiveryAtlasUrl,
    bodyworkUrl: playerFormulaBodyworkAtlasUrl,
  }),
  aiBlue: Object.freeze({
    id: 'ai-blue',
    url: aiBlueFormulaLiveryAtlasUrl,
    bodyworkUrl: aiBlueFormulaBodyworkAtlasUrl,
  }),
  aiGreen: Object.freeze({
    id: 'ai-green',
    url: aiGreenFormulaLiveryAtlasUrl,
    bodyworkUrl: aiGreenFormulaBodyworkAtlasUrl,
  }),
  aiOrange: Object.freeze({
    id: 'ai-orange',
    url: aiOrangeFormulaLiveryAtlasUrl,
    bodyworkUrl: aiOrangeFormulaBodyworkAtlasUrl,
  }),
})

const CARBON_EDGE = '#242a29'
const STEERING_RESPONSE = 14

function Wheel({
  index,
  side,
  x,
  z,
  radius,
  wheelRefs,
  materials,
  surfaceAssets,
  hardwareGeometry,
}) {
  const width = getWheelWidth(radius)
  return (
    <group
      name={`formula-wheel-${index}`}
      ref={(node) => { wheelRefs.current[index] = node }}
      position={[x, radius, z]}
    >
      {surfaceAssets && (
        <mesh
          name="formula-tyre-surface"
          rotation={[0, 0, Math.PI / 2]}
          geometry={surfaceAssets.tyreGeometry}
          material={materials.tyreMaterial}
          castShadow
          receiveShadow
        />
      )}
      {hardwareGeometry && (
        <mesh
          name="formula-wheel-hardware-surfaces"
          geometry={hardwareGeometry}
          material={materials.mechanicalMaterial}
          receiveShadow
        />
      )}
      {surfaceAssets?.wheelCoverGeometry && (
        <mesh
          name="formula-wheel-cover-surface"
          rotation={[0, side * Math.PI / 2, 0]}
          position={[side * (width / 2 + 0.016), 0, 0]}
          geometry={surfaceAssets.wheelCoverGeometry}
          material={materials.wheelCoverMaterial}
          receiveShadow
        />
      )}
    </group>
  )
}

// Lacquered paint. Only the player's car is close enough for the second, clear
// layer to be worth its cost.
function createBodyworkMaterial(isHero) {
  return isHero
    ? new THREE.MeshPhysicalMaterial({
      roughness: 0.48,
      metalness: 0.2,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    })
    : new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.32 })
}

export default function FormulaCar({
  color = '#ef3157',
  accent = '#f4f6ef',
  isPlayer = false,
  liveryAtlas = null,
  rigidBodyRef,
  detail = 'hero',
  ghost = false,
  motion = null,
}) {
  const rootRef = useRef()
  const ghostMaterials = useMemo(() => createGhostMaterials(), [])
  useEffect(() => () => ghostMaterials.dispose(), [ghostMaterials])
  useFrame(() => {
    if (!ghost) return
    rootRef.current?.traverse?.(object => {
      if (!object.isMesh) return
      object.castShadow = false
      object.material = Array.isArray(object.material)
        ? object.material.map(material => ghostMaterials.get(material))
        : ghostMaterials.get(object.material)
    })
  })
  const wheelRefs = useRef([])
  const brakeGlowRef = useRef()
  const steeringAngleRef = useRef(0)

  // The player remains the close-camera hero. AI cars get a race LOD, with an
  // additional low-quality silhouette tier that removes hidden mechanical
  // pieces and multi-element aero while retaining the recognizable outline.
  const showHeroDetail = isPlayer || detail === 'hero'
  const isLowDetail = !isPlayer && detail === 'low'
  const detailTier = isLowDetail
    ? 'low'
    : showHeroDetail ? 'hero' : 'race'
  const palette = useMemo(() => {
    const primary = new THREE.Color(color)
    return {
      primary: `#${primary.getHexString()}`,
      shadow: `#${primary.clone().lerp(new THREE.Color('#050505'), 0.5).getHexString()}`,
    }
  }, [color])
  const resolvedLiveryAtlas = isPlayer ? FORMULA_LIVERY_ATLASES.player : liveryAtlas
  const [liveryAssets, setLiveryAssets] = useState(null)
  const [bodyworkAssets, setBodyworkAssets] = useState(null)
  const [tyreSurfaceAssets, setTyreSurfaceAssets] = useState(null)
  const [cockpitMechanicalAssets, setCockpitMechanicalAssets] = useState(null)
  const [lightingSurfaceAssets, setLightingSurfaceAssets] = useState(null)

  useEffect(() => {
    if (!resolvedLiveryAtlas) {
      setLiveryAssets(null)
      return undefined
    }
    const geometry = createFormulaLiveryGeometry(
      `${resolvedLiveryAtlas.id}-formula-livery-graphics-geometry`,
    )
    const texture = loadFormulaAtlas(
      resolvedLiveryAtlas.url,
      `generated-${resolvedLiveryAtlas.id}-formula-livery-surface-atlas`,
    )
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.42,
      metalness: 0.44,
      emissive: '#ffffff',
      emissiveMap: texture,
      emissiveIntensity: 0.045,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    material.name = `${resolvedLiveryAtlas.id}-formula-livery-graphics-material`
    const assets = { geometry, material, texture }
    setLiveryAssets(assets)
    return () => {
      assets.geometry.dispose()
      assets.material.dispose()
      assets.texture.dispose()
    }
  }, [resolvedLiveryAtlas])

  useEffect(() => {
    const material = createBodyworkMaterial(showHeroDetail)
    let texture = null
    let geometry
    if (resolvedLiveryAtlas) {
      const id = resolvedLiveryAtlas.id
      geometry = createFormulaBodyworkGeometry(
        `${id}-formula-bodywork-graphics-geometry`,
        detailTier,
      )
      texture = loadFormulaAtlas(resolvedLiveryAtlas.bodyworkUrl, `generated-${id}-formula-bodywork-surface-atlas`)
      material.name = `${id}-formula-bodywork-graphics-material`
      material.map = texture
    } else {
      geometry = createFormulaBodyworkGeometry('formula-body-geometry', detailTier, {
        primary: palette.primary,
        shadow: palette.shadow,
        accent,
        carbon: CARBON_EDGE,
      })
      material.name = 'formula-body-material'
      material.vertexColors = true
    }
    const assets = { geometry, material }
    setBodyworkAssets(assets)
    return () => {
      geometry.dispose()
      material.dispose()
      texture?.dispose()
    }
  }, [accent, detailTier, palette, resolvedLiveryAtlas, showHeroDetail])

  // Queue the car-specific textures before the shared surfaces.
  const { materials, brakeGlowAssets } = useSharedFormulaAssets(Boolean(motion))

  useEffect(() => {
    const wheels = WHEEL_LAYOUT.map(({ radius, side }) => ({
      tyreGeometry: createFormulaTyreSurfaceGeometry(
        radius,
        getWheelWidth(radius),
        side,
        isLowDetail,
      ),
      wheelCoverGeometry: isLowDetail
        ? null
        : createFormulaWheelCoverSurfaceGeometry(radius),
    }))
    const assets = { compact: isLowDetail, wheels }
    setTyreSurfaceAssets(assets)
    return () => {
      for (const wheel of wheels) {
        wheel.tyreGeometry.dispose()
        wheel.wheelCoverGeometry?.dispose()
      }
    }
  }, [isLowDetail])

  useEffect(() => {
    const geometry = createFormulaCockpitMechanicalGeometry({
      primary: palette.primary,
      accent,
      detail: detailTier,
    })
    const wheelHardwareGeometries = WHEEL_LAYOUT.map(({ radius, side }) => (
      createFormulaWheelHardwareGeometry(
        radius,
        getWheelWidth(radius),
        side,
        isLowDetail,
        showHeroDetail,
      )
    ))
    const assets = {
      detailTier,
      geometry,
      wheelHardwareGeometries,
    }
    setCockpitMechanicalAssets(assets)
    return () => {
      geometry.dispose()
      for (const wheelGeometry of wheelHardwareGeometries) {
        wheelGeometry.dispose()
      }
    }
  }, [accent, detailTier, isLowDetail, palette.primary, showHeroDetail])

  useEffect(() => {
    const geometry = createFormulaLightingSurfaceGeometry(detailTier)
    const assets = {
      detailTier,
      geometry,
    }
    setLightingSurfaceAssets(assets)
    return () => {
      geometry.dispose()
    }
  }, [detailTier])

  useFrame((state, delta) => {
    const gameState = useGameStore.getState().gameState
    if (motion) {
      if (brakeGlowRef.current) {
        // Draw it at zero size on the grid, so its shader is compiled before
        // the first braking zone instead of during it.
        const onGrid = gameState === 'countdown'
        brakeGlowRef.current.visible = onGrid || motion.brakeLight
        brakeGlowRef.current.scale?.setScalar(onGrid ? 0 : 1)
      }
      if (gameState === 'countdown') steeringAngleRef.current = 0
      if (gameState === 'playing') {
        steeringAngleRef.current = THREE.MathUtils.lerp(
          steeringAngleRef.current,
          getSteeringAngle(motion),
          1 - Math.exp(-STEERING_RESPONSE * Math.min(delta, 0.1)),
        )
      }
      for (const wheel of [wheelRefs.current[0], wheelRefs.current[1]]) {
        if (!wheel?.rotation || typeof wheel.rotation.y !== 'number') continue
        // Yaw the upright first, then spin the wheel about its own axle.
        wheel.rotation.order = 'YXZ'
        wheel.rotation.y = steeringAngleRef.current
      }
    }
    if (gameState !== 'playing') return
    let speedKmh = isPlayer ? Math.abs(useGameStore.getState().speed) : 0
    if (typeof rigidBodyRef?.current?.linvel === 'function') {
      const velocity = rigidBodyRef.current.linvel()
      speedKmh = Math.hypot(velocity.x, velocity.z) * 3.6
    }
    const angularStep = Math.min(speedKmh / 3.6, 95) * Math.min(delta, 0.05)
    wheelRefs.current.forEach((wheel, index) => {
      if (!wheel?.rotation || typeof wheel.rotation.x !== 'number') return
      wheel.rotation.x -= angularStep / WHEEL_LAYOUT[index].radius
    })
    if (rootRef.current?.position && typeof rootRef.current.position.y === 'number') {
      const vibration = Math.min(speedKmh / 260, 1) * 0.007
      rootRef.current.position.y = Math.sin(state.clock.elapsedTime * 48) * vibration
    }
  })

  if (!materials) return null
  return (
    <group ref={rootRef} name={isPlayer ? 'player-formula-car' : 'ai-formula-car'}>
      {/* One smooth shell for hull, sidepods, wings and endplates. */}
      {bodyworkAssets && (
        <mesh
          name={resolvedLiveryAtlas
            ? `${isPlayer ? 'player' : 'ai'}-formula-bodywork-graphics`
            : 'formula-body'}
          geometry={bodyworkAssets.geometry}
          material={bodyworkAssets.material}
          castShadow
          receiveShadow
        />
      )}
      {liveryAssets && (
        <mesh
          name={isPlayer ? 'player-formula-livery-graphics' : 'ai-formula-livery-graphics'}
          geometry={liveryAssets.geometry}
          material={liveryAssets.material}
          receiveShadow
        />
      )}
      {/* Floor, cockpit, halo and suspension share the mechanical atlas. */}
      {cockpitMechanicalAssets && (
        <mesh
          name="formula-cockpit-mechanical-surfaces"
          geometry={cockpitMechanicalAssets.geometry}
          material={materials.mechanicalMaterial}
          castShadow
          receiveShadow
        />
      )}
      {lightingSurfaceAssets?.detailTier === detailTier && (
        <mesh
          name="formula-lighting-surfaces"
          geometry={lightingSurfaceAssets.geometry}
          material={materials.lightingMaterial}
        />
      )}
      {brakeGlowAssets && (
        <mesh
          ref={brakeGlowRef}
          name="formula-brake-glow"
          geometry={brakeGlowAssets.geometry}
          material={brakeGlowAssets.material}
          visible={false}
          renderOrder={1}
        />
      )}
      {WHEEL_LAYOUT.map(wheel => (
        <Wheel
          key={`wheel-${wheel.index}`}
          {...wheel}
          wheelRefs={wheelRefs}
          materials={materials}
          surfaceAssets={tyreSurfaceAssets?.compact === isLowDetail
            ? tyreSurfaceAssets.wheels[wheel.index]
            : null}
          hardwareGeometry={cockpitMechanicalAssets?.wheelHardwareGeometries[wheel.index]}
        />
      ))}
    </group>
  )
}
