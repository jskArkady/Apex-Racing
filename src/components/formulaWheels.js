import * as THREE from 'three'
import { mergeParts, remapGeometryUvs } from './formulaBodywork'
import { applyMechanicalSurface, FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS } from './formulaMechanical'

const FORMULA_CAR_DIMENSIONS = Object.freeze({
  length: 4.82,
  width: 2.18,
  height: 1.28,
  frontWheelRadius: 0.35,
  rearWheelRadius: 0.42,
})

const TREAD_STRIPE = '#f2d33b'
// An unmarked grey patch of the composite module, and the vertex tint that
// turns that grey into the stripe colour.
const PLAIN_COMPOSITE_UV = Object.freeze([0.545, 0.12])
const TREAD_STRIPE_TINT = new THREE.Color(TREAD_STRIPE).multiplyScalar(2.6)
export const FORMULA_TYRE_SURFACE_VARIANTS = Object.freeze({
  tread: 0,
  outerSidewall: 1,
  innerSidewall: 2,
  wheelCover: 3,
})
const TYRE_TAG_ANGLES = Object.freeze([-2.18, -0.62, 0.82, 2.28])

export const WHEEL_LAYOUT = Object.freeze([
  { index: 0, side: -1, x: -0.96, z: -1.42, radius: FORMULA_CAR_DIMENSIONS.frontWheelRadius },
  { index: 1, side: 1, x: 0.96, z: -1.42, radius: FORMULA_CAR_DIMENSIONS.frontWheelRadius },
  { index: 2, side: -1, x: -0.96, z: 1.28, radius: FORMULA_CAR_DIMENSIONS.rearWheelRadius },
  { index: 3, side: 1, x: 0.96, z: 1.28, radius: FORMULA_CAR_DIMENSIONS.rearWheelRadius },
])

export function getWheelWidth(radius) {
  return radius > 0.4 ? 0.34 : 0.29
}

export function createFormulaWheelHardwareGeometry(
  radius,
  width,
  side,
  compact = false,
  showTyreTags = false,
) {
  if (
    !Number.isFinite(radius)
    || radius <= 0
    || !Number.isFinite(width)
    || width <= 0
    || ![-1, 1].includes(side)
  ) {
    throw new RangeError('Formula wheel hardware requires finite dimensions and a wheel side')
  }

  const parts = []
  const addPart = ({
    geometry,
    variant,
    color = '#ffffff',
    position = null,
    rotateToAxle = true,
  }) => {
    applyMechanicalSurface(geometry, variant, color)
    if (rotateToAxle) geometry.rotateZ(Math.PI / 2)
    if (position) geometry.translate(...position)
    parts.push(geometry)
  }

  if (compact) {
    addPart({
      geometry: new THREE.CylinderGeometry(
        radius * 0.34,
        radius * 0.34,
        width + 0.018,
        10,
      ),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
    })
  } else {
    addPart({
      geometry: new THREE.CylinderGeometry(
        radius * 0.43,
        radius * 0.43,
        width + 0.012,
        16,
      ),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
    })
    addPart({
      geometry: new THREE.CylinderGeometry(
        radius * 0.31,
        radius * 0.31,
        width + 0.02,
        20,
      ),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
      color: '#aeb5b1',
    })
    addPart({
      geometry: new THREE.CylinderGeometry(
        radius * 0.14,
        radius * 0.14,
        width + 0.026,
        12,
      ),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
      color: '#c3c9c5',
    })
    addPart({
      geometry: new THREE.BoxGeometry(
        0.035,
        radius * 0.28,
        radius * 0.13,
      ),
      variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
      color: '#e23c32',
      position: [side * (width / 2 + 0.022), radius * 0.08, 0],
      rotateToAxle: false,
    })
    // Compound stripe and tags. They were separate yellow meshes per wheel.
    const addStripe = (geometry, position) => {
      addPart({
        geometry,
        variant: FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
        color: TREAD_STRIPE_TINT,
        position,
        rotateToAxle: false,
      })
      const uvs = geometry.getAttribute('uv')
      for (let vertex = 0; vertex < uvs.count; vertex += 1) uvs.setXY(vertex, ...PLAIN_COMPOSITE_UV)
    }
    addStripe(
      new THREE.TorusGeometry(radius * 0.72, 0.012, 4, 24).rotateY(side * Math.PI / 2),
      [side * (width / 2 + 0.002), 0, 0],
    )
    if (showTyreTags) {
      for (const angle of TYRE_TAG_ANGLES) {
        addStripe(
          new THREE.BoxGeometry(0.026, 0.07, 0.014).rotateX(angle),
          [
            side * (width / 2 + 0.002),
            Math.cos(angle) * radius * 0.58,
            Math.sin(angle) * radius * 0.58,
          ],
        )
      }
    }
  }

  return mergeParts(parts, compact
    ? 'formula-wheel-hardware-low-geometry'
    : 'formula-wheel-hardware-geometry')
}

const TYRE_SHOULDER = 0.05

// Axle along Y, like the cylinder it replaces, but with rounded shoulders.
export function createFormulaTyreSurfaceGeometry(radius, width, side, compact = false) {
  const segments = compact ? 16 : 28
  const steps = compact ? 2 : 3
  const wallRadius = radius - TYRE_SHOULDER
  const profile = []
  for (const end of [-1, 1]) {
    for (let step = 0; step <= steps; step += 1) {
      const angle = (end < 0 ? step : steps - step) / steps * Math.PI / 2
      profile.push([
        wallRadius + Math.sin(angle) * TYRE_SHOULDER,
        end * (width / 2 - TYRE_SHOULDER + Math.cos(angle) * TYRE_SHOULDER),
      ])
    }
  }
  const tread = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  )
  // Lathe V follows the point index; the atlas expects distance across the tyre.
  const treadPositions = tread.getAttribute('position')
  const treadUvs = tread.getAttribute('uv')
  for (let vertex = 0; vertex < treadUvs.count; vertex += 1) {
    treadUvs.setY(vertex, treadPositions.getY(vertex) / width + 0.5)
  }
  remapGeometryUvs(tread, FORMULA_TYRE_SURFACE_VARIANTS.tread)
  const walls = [1, -1].map((end) => {
    const wall = new THREE.CircleGeometry(wallRadius, segments)
      .rotateX(-end * Math.PI / 2)
      .translate(0, end * width / 2, 0)
    // After the axle turns onto X, +Y faces the car's left.
    remapGeometryUvs(wall, side === -end
      ? FORMULA_TYRE_SURFACE_VARIANTS.outerSidewall
      : FORMULA_TYRE_SURFACE_VARIANTS.innerSidewall)
    return wall
  })
  return mergeParts([tread, ...walls], 'formula-tyre-surface-geometry')
}

export function createFormulaWheelCoverSurfaceGeometry(radius) {
  const geometry = new THREE.CircleGeometry(radius * 0.52, 24)
  remapGeometryUvs(geometry, FORMULA_TYRE_SURFACE_VARIANTS.wheelCover)
  geometry.name = 'formula-wheel-cover-surface-geometry'
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}
