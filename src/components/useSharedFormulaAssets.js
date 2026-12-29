import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { createFormulaBrakeGlowGeometry } from './formulaLighting'
import sharedFormulaTyreWheelAtlasUrl from '../assets/textures/shared-formula-tyre-wheel-surface-atlas-1024.webp'
import sharedFormulaCockpitMechanicalAtlasUrl from '../assets/textures/shared-formula-cockpit-mechanical-surface-atlas-1024.webp'
import sharedFormulaLightingSurfaceAtlasUrl from '../assets/textures/shared-formula-lighting-surface-atlas-1024.webp'

export function loadFormulaAtlas(url, name) {
  const texture = new THREE.TextureLoader().load(url)
  texture.name = name
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  return texture
}

function createSurfaces() {
  const tyreTexture = loadFormulaAtlas(
    sharedFormulaTyreWheelAtlasUrl,
    'generated-shared-formula-tyre-wheel-surface-atlas',
  )
  const tyreMaterial = new THREE.MeshStandardMaterial({
    map: tyreTexture,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.FrontSide,
  })
  tyreMaterial.name = 'shared-formula-tyre-surface-material'

  const wheelCoverMaterial = new THREE.MeshStandardMaterial({
    map: tyreTexture,
    roughness: 0.4,
    metalness: 0.58,
    side: THREE.FrontSide,
  })
  wheelCoverMaterial.name = 'shared-formula-wheel-cover-surface-material'

  const mechanicalTexture = loadFormulaAtlas(
    sharedFormulaCockpitMechanicalAtlasUrl,
    'generated-shared-formula-cockpit-mechanical-surface-atlas',
  )
  const mechanicalMaterial = new THREE.MeshStandardMaterial({
    map: mechanicalTexture,
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.58,
    side: THREE.FrontSide,
  })
  mechanicalMaterial.name = 'shared-formula-cockpit-mechanical-surface-material'

  const lightingTexture = loadFormulaAtlas(
    sharedFormulaLightingSurfaceAtlasUrl,
    'generated-shared-formula-lighting-surface-atlas',
  )
  const lightingMaterial = new THREE.MeshStandardMaterial({
    map: lightingTexture,
    emissive: '#ffffff',
    emissiveMap: lightingTexture,
    emissiveIntensity: 1.85,
    roughness: 0.24,
    metalness: 0.08,
    side: THREE.FrontSide,
    toneMapped: false,
  })
  lightingMaterial.name = 'shared-formula-lighting-surface-material'

  return {
    tyreMaterial,
    wheelCoverMaterial,
    mechanicalMaterial,
    lightingMaterial,
    tyreTexture,
    mechanicalTexture,
    lightingTexture,
  }
}

function createBrakeGlowTexture(size = 32) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const distance = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1)
      const halo = Math.max(0, 1 - distance) ** 2.4
      const core = Math.max(0, 1 - distance * 3.4) ** 1.4
      data.set([
        Math.round(Math.min(1, halo + core) * 255),
        Math.round(Math.min(1, halo * 0.1 + core * 0.72) * 255),
        Math.round(Math.min(1, halo * 0.05 + core * 0.5) * 255),
        255,
      ], (y * size + x) * 4)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.name = 'formula-brake-glow'
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function createBrakeGlow() {
  const texture = createBrakeGlowTexture()
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  })
  material.name = 'formula-brake-glow-material'
  return { geometry: createFormulaBrakeGlowGeometry(), material, texture }
}

// Every car borrows the same surfaces, even as its own geometry changes.
// Only cars with a motion signal borrow the brake glow.
const surfaces = { create: createSurfaces, owners: 0, assets: null }
const brakeGlow = { create: createBrakeGlow, owners: 0, assets: null }

function useSharedAssets(group, enabled = true) {
  const [assets, setAssets] = useState(null)
  useEffect(() => {
    if (!enabled) {
      setAssets(null)
      return
    }
    group.assets ??= group.create()
    group.owners += 1
    setAssets(group.assets)
    return () => {
      group.owners -= 1
      if (group.owners > 0) return
      for (const resource of Object.values(group.assets)) resource.dispose()
      group.assets = null
    }
  }, [group, enabled])
  return enabled ? assets : null
}

export default function useSharedFormulaAssets(hasBrakeGlow) {
  const materials = useSharedAssets(surfaces)
  const brakeGlowAssets = useSharedAssets(brakeGlow, hasBrakeGlow)
  return { materials, brakeGlowAssets }
}
