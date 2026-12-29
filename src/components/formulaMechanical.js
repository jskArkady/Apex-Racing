import * as THREE from 'three'
import { createPlateGeometry, mergeParts, remapGeometryUvs } from './formulaBodywork'

export const FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS = Object.freeze({
  cockpitCarbon: 0,
  mechanicalMetal: 1,
  aeroCarbon: 2,
  tintableComposite: 3,
})

export const SUSPENSION_STRUTS = Object.freeze([-1, 1].flatMap(side => [
  [[side * 0.15, 0.37, -1.2], [side * 0.84, 0.3, -1.42]],
  [[side * 0.2, 0.41, -0.95], [side * 0.84, 0.3, -1.42]],
  [[side * 0.2, 0.56, -1.2], [side * 0.84, 0.48, -1.42]],
  [[side * 0.25, 0.58, -0.95], [side * 0.84, 0.48, -1.42]],
  [[side * 0.2, 0.4, 0.98], [side * 0.8, 0.36, 1.28]],
  [[side * 0.14, 0.42, 1.42], [side * 0.8, 0.36, 1.28]],
  [[side * 0.2, 0.6, 1.02], [side * 0.8, 0.56, 1.28]],
  [[side * 0.09, 0.57, 1.44], [side * 0.8, 0.56, 1.28]],
]))
// Halo hoop, from the left mount round the front of the cockpit to the right
// one. Both ends run into the hull.
export const HALO_HOOP = new THREE.CatmullRomCurve3([
  [-0.26, 0.72, 0.58], [-0.33, 1.02, 0.28], [-0.33, 1.08, 0.04], [-0.2, 1.08, -0.21], [0, 1.08, -0.31],
  [0.2, 1.08, -0.21], [0.33, 1.08, 0.04], [0.33, 1.02, 0.28], [0.26, 0.72, 0.58],
].map(point => new THREE.Vector3(...point)))
export const HALO_PILLAR = Object.freeze([[0, 1.08, -0.3], [0, 0.8, -0.557]])
// Plan view of the floor as [z, x], waisted around the rear tyres.
const FLOOR_OUTLINE = Object.freeze([
  [-1.3, -0.24], [-1.02, -0.5], [-0.72, -0.8], [0.78, -0.82], [0.96, -0.72], [1.9, -0.7],
  [1.9, 0.7], [0.96, 0.72], [0.78, 0.82], [-0.72, 0.8], [-1.02, 0.5], [-1.3, 0.24],
])
const FLOOR_FENCES = Object.freeze([-0.44, -0.2, 0.2, 0.44])
const DIFFUSER_FINS = Object.freeze([-0.52, -0.26, 0.26, 0.52])
const ACTIVE_AERO_HINGES = Object.freeze([
  { position: [-0.58, 0.41, -1.98], rotation: [-0.4, 0, 0], size: [0.025, 0.05, 0.2] },
  { position: [0.58, 0.41, -1.98], rotation: [-0.4, 0, 0], size: [0.025, 0.05, 0.2] },
  { position: [-0.42, 1.1, 1.93], rotation: [-0.86, 0, 0], size: [0.022, 0.05, 0.2] },
  { position: [0.42, 1.1, 1.93], rotation: [-0.86, 0, 0], size: [0.022, 0.05, 0.2] },
])

// Wraps both halves of a sphere in one half of the composite module's dark
// panel, clear of the bright divider and bolts down the panel's middle.
function foldPanelUvs(geometry) {
  const uvs = geometry.getAttribute('uv')
  for (let vertex = 0; vertex < uvs.count; vertex += 1) {
    const u = uvs.getX(vertex)
    uvs.setX(vertex, Math.min(u, 1 - u) * 0.88)
  }
  return geometry
}

// The cockpit and wheel hardware share the same vertex-tinted mechanical atlas.
export function applyMechanicalSurface(geometry, variant, color) {
  remapGeometryUvs(geometry, variant)
  const tint = new THREE.Color(color)
  const positions = geometry.getAttribute('position')
  const colors = new Float32Array(positions.count * 3)
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    colors[vertex * 3] = tint.r
    colors[vertex * 3 + 1] = tint.g
    colors[vertex * 3 + 2] = tint.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

function createStrutGeometry(from, to, radius = 0.027, radialSegments = 6) {
  const start = new THREE.Vector3(...from)
  const end = new THREE.Vector3(...to)
  const direction = end.clone().sub(start)
  const length = direction.length()
  const midpoint = start.clone().add(end).multiplyScalar(0.5)
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  )
  const geometry = new THREE.CylinderGeometry(
    radius,
    radius,
    length,
    radialSegments,
  )
  geometry.applyMatrix4(new THREE.Matrix4().compose(
    midpoint,
    quaternion,
    new THREE.Vector3(1, 1, 1),
  ))
  return geometry
}

export function createFormulaCockpitMechanicalGeometry({
  primary = '#ef3157',
  accent = '#f4f6ef',
  detail = 'hero',
} = {}) {
  if (!['hero', 'race', 'low'].includes(detail)) {
    throw new RangeError(`Unsupported Formula cockpit detail tier: ${detail}`)
  }
  const showHeroDetail = detail === 'hero'
  const showRaceDetail = detail !== 'low'
  const parts = []

  const addPart = ({
    geometry,
    variant,
    color = '#ffffff',
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
  }) => {
    applyMechanicalSurface(geometry, variant, color)
    geometry.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...scale),
    ))
    parts.push(geometry)
  }

  for (const floorPart of [
    {
      geometry: createPlateGeometry(
        { outline: FLOOR_OUTLINE, thickness: 0.05 },
        0,
        (u, v) => [v, u],
      ).rotateZ(Math.PI / 2),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
      position: [0, 0.17, 0],
    },
    {
      geometry: new THREE.BoxGeometry(0.34, 0.04, 2.9),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
      color: '#b8a884',
      position: [0, 0.13, 0.3],
    },
    {
      // Keel: carries the hull on the floor.
      geometry: new THREE.BoxGeometry(0.3, 0.12, 1.7),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
      position: [0, 0.23, 0.1],
    },
    {
      // Rear wing pylon, ending inside the mainplane.
      geometry: new THREE.BoxGeometry(0.045, 0.49, 0.15),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
      position: [0, 0.755, 1.8],
    },
  ]) {
    addPart(floorPart)
  }
  for (const [from, to] of SUSPENSION_STRUTS) {
    addPart({
      geometry: createStrutGeometry(from, to, 0.021),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
      color: '#c9cecb',
    })
  }

  if (showRaceDetail) {
    for (const x of FLOOR_FENCES) {
      addPart({
        geometry: new THREE.BoxGeometry(0.02, 0.13, 0.5),
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
        position: [x, 0.25, -0.78],
        rotation: [0.06, 0, 0],
      })
    }
    // Sidepod intakes.
    for (const x of [-0.58, 0.58]) {
      addPart({
        geometry: new THREE.CylinderGeometry(0.21, 0.19, 0.04, 16),
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.cockpitCarbon,
        color: '#3a3f3e',
        position: [x, 0.595, -0.515],
        rotation: [Math.PI / 2, 0, 0],
        scale: [0.8, 1, 0.7],
      })
    }
  }

  addPart({
    geometry: new THREE.SphereGeometry(1, 12, 8),
    variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.cockpitCarbon,
    position: [0, 1.0, 0.56],
    scale: [0.14, 0.2, 0.12],
  })
  // Camera on the airbox. Its stalk is long enough to reach every tier's hull.
  for (const [size, y] of [[[0.15, 0.035, 0.09], 1.275], [[0.04, 0.08, 0.06], 1.225]]) {
    addPart({
      geometry: new THREE.BoxGeometry(...size),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
      position: [0, y, 0.66],
    })
  }

  if (showRaceDetail) {
    for (const x of [-0.64, 0.64]) {
      const support = createStrutGeometry(
        [Math.sign(x) * 0.33, 0.85, -0.165],
        [x, 0.96, -0.32],
      )
      addPart({
        geometry: support,
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
      })
      addPart({
        // The module's dark panel is the glass, facing the driver.
        geometry: foldPanelUvs(new THREE.SphereGeometry(1, 10, 6).rotateY(-Math.PI / 2)),
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
        color: primary,
        position: [x, 0.97, -0.34],
        scale: [0.18, 0.08, 0.11],
      })
    }
  }

  addPart({
    geometry: new THREE.SphereGeometry(1, 16, 8),
    variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.cockpitCarbon,
    position: [0, 0.78, 0.04],
    scale: [0.43, 0.23, 0.63],
  })
  addPart({
    // Helmet. The module's dark panel is the visor, facing forwards.
    geometry: new THREE.SphereGeometry(1, 16, 10).rotateY(Math.PI / 2),
    variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
    color: accent,
    position: [0, 1.0, 0.08],
    scale: [0.22, 0.24, 0.23],
  })
  for (const geometry of [
    new THREE.TubeGeometry(HALO_HOOP, 36, 0.032, 8),
    createStrutGeometry(...HALO_PILLAR, 0.028, 8),
  ]) {
    addPart({ geometry, variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.cockpitCarbon })
  }
  addPart({
    geometry: new THREE.CylinderGeometry(0.062, 0.056, 0.2, 14),
    variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
    position: [0, 0.69, 1.93],
    rotation: [Math.PI / 2, 0, 0],
  })

  if (showHeroDetail) {
    for (const hinge of ACTIVE_AERO_HINGES) {
      addPart({
        geometry: new THREE.BoxGeometry(...hinge.size),
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
        position: hinge.position,
        rotation: hinge.rotation,
      })
    }
    for (const x of DIFFUSER_FINS) {
      addPart({
        // Strakes hang under the diffuser.
        geometry: new THREE.BoxGeometry(0.018, 0.1, 0.46),
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
        position: [x, 0.183, 1.74],
        rotation: [-0.28, 0, 0],
      })
    }
  }

  return mergeParts(parts, `formula-cockpit-mechanical-${detail}-geometry`)
}
