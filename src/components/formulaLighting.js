import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { getAtlasModuleBounds, mergeParts } from './formulaBodywork'

export const FORMULA_LIGHTING_SURFACE_VARIANTS = Object.freeze({
  verticalRearSafety: 0,
  centralRainLight: 1,
  cyanSideStatus: 2,
  activeAeroStatus: 3,
})

const REAR_LIGHT_STRIPS = Object.freeze([
  [-0.765, 0.84, 2.09],
  [0, 0.58, 2.1],
  [0.765, 0.84, 2.09],
])
const SIDE_SAFETY_LIGHTS = Object.freeze([
  [-0.845, 0.63, 0.24],
  [0.845, 0.63, 0.24],
])
const BRAKE_GLOW_SIZE = Object.freeze([[0.62, 0.95], [0.95, 0.6], [0.62, 0.95]])

// Halo quads just behind the three rear lamps. They only draw while braking,
// so the always-on rear safety lights stay as they were.
export function createFormulaBrakeGlowGeometry() {
  const parts = REAR_LIGHT_STRIPS.map(([x, y, z], index) => (
    new THREE.PlaneGeometry(...BRAKE_GLOW_SIZE[index]).translate(x, y, z + 0.05)
  ))
  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.name = 'formula-brake-glow-geometry'
  return merged
}

function remapLightingBoxUvs(geometry, variant, size) {
  const { minU, maxU, minV, maxV } = getAtlasModuleBounds(variant)
  const [width, height, depth] = size
  const faceDimensions = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ]
  const indices = geometry.getIndex()
  const uvs = geometry.getAttribute('uv')

  for (const group of geometry.groups) {
    const [physicalU, physicalV] = faceDimensions[group.materialIndex]
    const maxDimension = Math.max(physicalU, physicalV)
    const cropU = physicalU / maxDimension
    const cropV = physicalV / maxDimension
    const sourceMinU = 0.5 - cropU / 2
    const sourceMaxU = 0.5 + cropU / 2
    const sourceMinV = 0.5 - cropV / 2
    const sourceMaxV = 0.5 + cropV / 2
    const vertices = new Set()
    for (let offset = group.start; offset < group.start + group.count; offset += 1) {
      vertices.add(indices.getX(offset))
    }
    for (const vertex of vertices) {
      const sourceU = THREE.MathUtils.lerp(
        sourceMinU,
        sourceMaxU,
        uvs.getX(vertex),
      )
      const sourceV = THREE.MathUtils.lerp(
        sourceMinV,
        sourceMaxV,
        uvs.getY(vertex),
      )
      uvs.setXY(
        vertex,
        THREE.MathUtils.lerp(minU, maxU, sourceU),
        THREE.MathUtils.lerp(minV, maxV, sourceV),
      )
    }
  }
  uvs.needsUpdate = true
}

export function createFormulaLightingSurfaceGeometry(detail = 'hero') {
  if (!['hero', 'race', 'low'].includes(detail)) {
    throw new RangeError(`Unsupported Formula lighting detail tier: ${detail}`)
  }
  const showRaceDetail = detail !== 'low'
  const showHeroDetail = detail === 'hero'
  const layout = []

  for (const [index, position] of REAR_LIGHT_STRIPS.entries()) {
    if (!showRaceDetail && index !== 1) continue
    layout.push({
      position,
      rotation: [0, 0, 0],
      size: index === 1 ? [0.2, 0.09, 0.05] : [0.055, 0.26, 0.05],
      variant: index === 1
        ? FORMULA_LIGHTING_SURFACE_VARIANTS.centralRainLight
        : FORMULA_LIGHTING_SURFACE_VARIANTS.verticalRearSafety,
    })
  }
  if (showRaceDetail) {
    for (const position of SIDE_SAFETY_LIGHTS) {
      layout.push({
        position,
        rotation: [0, 0, 0],
        size: [0.05, 0.16, 0.06],
        variant: FORMULA_LIGHTING_SURFACE_VARIANTS.cyanSideStatus,
      })
    }
  }
  if (showHeroDetail) {
    layout.push({
      position: [0, 1.253, 2.07],
      rotation: [0, 0, 0],
      size: [1.08, 0.028, 0.03],
      variant: FORMULA_LIGHTING_SURFACE_VARIANTS.activeAeroStatus,
    })
  }

  const parts = layout.map((panel) => {
    const geometry = new THREE.BoxGeometry(...panel.size)
    remapLightingBoxUvs(geometry, panel.variant, panel.size)
    geometry.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...panel.position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...panel.rotation)),
      new THREE.Vector3(1, 1, 1),
    ))
    return geometry
  })
  return mergeParts(parts, `formula-lighting-${detail}-geometry`)
}
