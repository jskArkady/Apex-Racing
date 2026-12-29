// Prefiltered reflection lookups roughly double the cost of a full-screen lit
// surface. Rough, non-metallic scenery shows almost none of that reflection, so
// it opts out of `scene.environment` and is lit by the hemisphere fill instead.
export const REFLECTIVE_METALNESS = 0.3

const removeEnvironmentLookups = (shader) => {
  shader.fragmentShader = `#undef USE_ENVMAP\n${shader.fragmentShader}`
}

export function needsSkyReflections(material) {
  return Boolean(material.isMeshPhysicalMaterial) || material.metalness >= REFLECTIVE_METALNESS
}

export function skipSkyReflectionsWhenMatte(material) {
  if (material?.isMeshStandardMaterial && !needsSkyReflections(material)) {
    material.onBeforeCompile = removeEnvironmentLookups
  }
  return material
}
