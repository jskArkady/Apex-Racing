import { StrictMode } from 'react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import FormulaCar, {
  FORMULA_LIVERY_ATLASES,
  FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS,
  FORMULA_LIGHTING_SURFACE_VARIANTS,
  FORMULA_TYRE_SURFACE_VARIANTS,
  HALO_HOOP,
  HALO_PILLAR,
  SUSPENSION_STRUTS,
  WHEEL_LAYOUT,
  createFormulaCockpitMechanicalGeometry,
  createFormulaLightingSurfaceGeometry,
  createFormulaWheelHardwareGeometry,
  createFormulaTyreSurfaceGeometry,
  createFormulaWheelCoverSurfaceGeometry,
} from './FormulaCar'
import { createFormulaBodyworkGeometry, getWingPoint, REAR_WING_ELEMENTS } from './formulaBodywork'
import GhostCar from './GhostCar'
import Opponents from './Opponents'
import { useGameStore } from '../store/gameStore'

const countMeshes = container => container.querySelectorAll('mesh').length
const countNamed = (container, name) => (
  container.querySelectorAll(`[name="${name}"]`).length
)

function expectCoreRaceSilhouette(container, bodyName = 'formula-body') {
  expect(countNamed(container, bodyName)).toBe(1)
  expect(countNamed(container, 'formula-cockpit-mechanical-surfaces')).toBe(1)
  expect(container.querySelectorAll('group[name^="formula-wheel-"]')).toHaveLength(4)
}

// The test DOM keeps no three.js props, so read what a car owned as it lets go.
function releaseCar(car) {
  const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
  const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
  const view = render(car)
  geometryDispose.mockClear()
  materialDispose.mockClear()
  view.unmount()
  return {
    geometries: [...geometryDispose.mock.contexts],
    materials: [...materialDispose.mock.contexts],
  }
}

// Splits a merged geometry back into the separate surfaces it was built from.
function splitPieces(geometry) {
  const { position } = geometry.attributes
  const index = geometry.getIndex()
  const parent = []
  const find = (id) => {
    while (parent[id] !== id) id = parent[id]
    return id
  }
  const idByPoint = new Map()
  const points = []
  const ids = Array.from({ length: position.count }, (_, vertex) => {
    points.push(new THREE.Vector3().fromBufferAttribute(position, vertex))
    const key = points[vertex].toArray().map(value => value.toFixed(4)).join()
    if (!idByPoint.has(key)) idByPoint.set(key, parent.push(parent.length) - 1)
    return idByPoint.get(key)
  })
  const corners = offset => [0, 1, 2].map(corner => index.getX(offset + corner))
  for (let offset = 0; offset < index.count; offset += 3) {
    const [a, b, c] = corners(offset).map(vertex => find(ids[vertex]))
    parent[b] = a
    parent[find(c)] = a
  }
  const pieces = new Map()
  for (let offset = 0; offset < index.count; offset += 3) {
    const face = corners(offset)
    const id = find(ids[face[0]])
    if (!pieces.has(id)) pieces.set(id, [])
    pieces.get(id).push(face.map(vertex => points[vertex]))
  }
  return [...pieces.values()].map(faces => ({
    box: new THREE.Box3().setFromPoints(faces.flat()), faces,
  }))
}

// Whether an edge of one piece passes through a face of the other.
function crosses(piece, other) {
  const ray = new THREE.Ray()
  const hit = new THREE.Vector3()
  const reachable = other.faces.filter(face => (
    piece.box.intersectsBox(new THREE.Box3().setFromPoints(face))
  ))
  return piece.faces.some(face => face.some((from, corner) => {
    const to = face[(corner + 1) % 3]
    const length = from.distanceTo(to)
    if (!length || !other.box.intersectsBox(new THREE.Box3().setFromPoints([from, to]))) return false
    ray.set(from, to.clone().sub(from).divideScalar(length))
    return reachable.some(target => (
      ray.intersectTriangle(...target, false, hit) && hit.distanceTo(from) <= length
    ))
  }))
}

describe('FormulaCar visual LOD', () => {
  afterEach(() => vi.restoreAllMocks())

  it('requests the player livery and bodywork before the shared surfaces', () => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const { unmount } = render(<FormulaCar isPlayer />)
    const { url, bodyworkUrl } = FORMULA_LIVERY_ATLASES.player
    expect(load.mock.calls.slice(0, 2).map(([source]) => source)).toEqual([url, bodyworkUrl])
    unmount()
  })

  it('keeps shared surfaces through car removal and detail changes until the final owner leaves', () => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const dispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const motion = { brakeLight: false, steeringInput: 0 }
    const field = (rival, detail) => (
      <StrictMode>
        <FormulaCar detail={detail} motion={motion} />
        {rival && <FormulaCar detail="race" motion={motion} />}
      </StrictMode>
    )
    const view = render(field(true, 'hero'))
    // Only count active resources after StrictMode replays the mount effects.
    const active = load.mock.results.map(({ value }) => value)
      .filter(texture => !dispose.mock.contexts.includes(texture))
    expect(active).toHaveLength(3)
    load.mockClear()
    dispose.mockClear()

    view.rerender(field(false, 'hero'))
    view.rerender(field(false, 'low'))
    expect(load).not.toHaveBeenCalled()
    expect(dispose).not.toHaveBeenCalled()

    view.unmount()
    expect(dispose).toHaveBeenCalledTimes(4)
    for (const texture of active) expect(dispose.mock.contexts).toContain(texture)
    expect(dispose.mock.contexts.filter(t => t.name === 'formula-brake-glow')).toHaveLength(1)
  })

  it('maps every safety and status light into the shared emissive atlas', () => {
    expect(FORMULA_LIGHTING_SURFACE_VARIANTS).toEqual({
      verticalRearSafety: 0,
      centralRainLight: 1,
      cyanSideStatus: 2,
      activeAeroStatus: 3,
    })
    const expectations = {
      hero: {
        positions: 144,
        indices: 216,
        variants: [0, 1, 2, 3],
        min: [-0.87, 0.535, 0.21],
        max: [0.87, 1.267, 2.125],
      },
      race: {
        positions: 120,
        indices: 180,
        variants: [0, 1, 2],
        min: [-0.87, 0.535, 0.21],
        max: [0.87, 0.97, 2.125],
      },
      low: {
        positions: 24,
        indices: 36,
        variants: [1],
        min: [-0.1, 0.535, 2.075],
        max: [0.1, 0.625, 2.125],
      },
    }
    const atlasInset = 1 / 1024

    for (const [detail, expected] of Object.entries(expectations)) {
      const geometry = createFormulaLightingSurfaceGeometry(detail)
      const positions = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal')
      const uvs = geometry.getAttribute('uv')
      const indices = geometry.getIndex()
      expect(geometry.name).toBe(`formula-lighting-${detail}-geometry`)
      expect(positions.count).toBe(expected.positions)
      expect(normals.count).toBe(expected.positions)
      expect(uvs.count).toBe(expected.positions)
      expect(indices.count).toBe(expected.indices)
      for (const attribute of [positions, normals, uvs]) {
        expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true)
      }

      const variants = new Set()
      for (let vertex = 0; vertex < uvs.count; vertex += 1) {
        const u = uvs.getX(vertex)
        const v = uvs.getY(vertex)
        expect(u).toBeGreaterThanOrEqual(atlasInset)
        expect(u).toBeLessThanOrEqual(1 - atlasInset)
        expect(v).toBeGreaterThanOrEqual(atlasInset)
        expect(v).toBeLessThanOrEqual(1 - atlasInset)
        variants.add((v < 0.5 ? 2 : 0) + (u >= 0.5 ? 1 : 0))
      }
      expect([...variants].sort()).toEqual(expected.variants)

      for (let index = 0; index < indices.count; index += 3) {
        const aIndex = indices.getX(index)
        const bIndex = indices.getX(index + 1)
        const cIndex = indices.getX(index + 2)
        const a = new THREE.Vector3().fromBufferAttribute(positions, aIndex)
        const b = new THREE.Vector3().fromBufferAttribute(positions, bIndex)
        const c = new THREE.Vector3().fromBufferAttribute(positions, cIndex)
        const geometricNormal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
        const averageNormal = new THREE.Vector3()
          .fromBufferAttribute(normals, aIndex)
          .add(new THREE.Vector3().fromBufferAttribute(normals, bIndex))
          .add(new THREE.Vector3().fromBufferAttribute(normals, cIndex))
          .normalize()
        expect(geometricNormal.dot(averageNormal)).toBeGreaterThan(0.99999)
      }
      expected.min.forEach((value, axis) => {
        expect(geometry.boundingBox.min.getComponent(axis)).toBeCloseTo(value, 5)
        expect(geometry.boundingBox.max.getComponent(axis)).toBeCloseTo(
          expected.max[axis],
          5,
        )
      })
      geometry.dispose()
    }
    expect(() => createFormulaLightingSurfaceGeometry('thumbnail')).toThrow(
      RangeError,
    )
  })

  it('maps the cockpit and mechanical LOD tiers into isolated atlas modules', () => {
    expect(FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS).toEqual({
      cockpitCarbon: 0,
      mechanicalMetal: 1,
      aeroCarbon: 2,
      tintableComposite: 3,
    })

    const vertexCounts = {}
    const atlasInset = 1 / 1024

    for (const detail of ['hero', 'race', 'low']) {
      const geometry = createFormulaCockpitMechanicalGeometry({
        primary: '#2774ff',
        accent: '#f4f6ef',
        detail,
      })
      const positions = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal')
      const uvs = geometry.getAttribute('uv')
      const colors = geometry.getAttribute('color')
      const indices = geometry.getIndex()

      expect(geometry.name).toBe(`formula-cockpit-mechanical-${detail}-geometry`)
      vertexCounts[detail] = positions.count
      expect(normals.count).toBe(positions.count)
      expect(uvs.count).toBe(positions.count)
      expect(colors.count).toBe(positions.count)
      for (const attribute of [positions, normals, uvs, colors]) {
        expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true)
      }

      const usedVariants = new Set()
      for (let vertex = 0; vertex < uvs.count; vertex += 1) {
        const u = uvs.getX(vertex)
        const v = uvs.getY(vertex)
        const column = u < 0.5 ? 0 : 1
        const row = v > 0.5 ? 0 : 1
        const variant = row * 2 + column
        const minU = column * 0.5 + atlasInset
        const maxU = (column + 1) * 0.5 - atlasInset
        const minV = row === 0 ? 0.5 + atlasInset : atlasInset
        const maxV = row === 0 ? 1 - atlasInset : 0.5 - atlasInset
        expect(u).toBeGreaterThanOrEqual(minU)
        expect(u).toBeLessThanOrEqual(maxU)
        expect(v).toBeGreaterThanOrEqual(minV)
        expect(v).toBeLessThanOrEqual(maxV)
        usedVariants.add(variant)
      }
      expect([...usedVariants].sort()).toEqual([0, 1, 2, 3])

      for (let index = 0; index < indices.count; index += 3) {
        const aIndex = indices.getX(index)
        const bIndex = indices.getX(index + 1)
        const cIndex = indices.getX(index + 2)
        const a = new THREE.Vector3().fromBufferAttribute(positions, aIndex)
        const b = new THREE.Vector3().fromBufferAttribute(positions, bIndex)
        const c = new THREE.Vector3().fromBufferAttribute(positions, cIndex)
        const geometricNormal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
        const averageNormal = new THREE.Vector3()
          .fromBufferAttribute(normals, aIndex)
          .add(new THREE.Vector3().fromBufferAttribute(normals, bIndex))
          .add(new THREE.Vector3().fromBufferAttribute(normals, cIndex))
          .normalize()
        expect(geometricNormal.dot(averageNormal)).toBeGreaterThan(0.95)
      }

      const { max, min } = geometry.boundingBox
      expect(min.x).toBeCloseTo(-max.x, 5)
      expect(max.x).toBeLessThan(0.95)
      expect(min.y).toBeGreaterThan(0.05)
      expect(max.y).toBeLessThan(1.35)
      expect(min.z).toBeGreaterThan(-2.3)
      expect(max.z).toBeLessThan(2.1)
      geometry.dispose()
    }
    expect(vertexCounts.hero).toBeLessThan(3_000)
    expect(vertexCounts.race).toBeLessThan(vertexCounts.hero)
    expect(vertexCounts.low).toBeLessThan(vertexCounts.race)

    expect(() => createFormulaCockpitMechanicalGeometry({
      detail: 'thumbnail',
    })).toThrow(RangeError)
  })

  it('maps every wheel hub and brake-caliper face into shared hardware modules', () => {
    for (const side of [-1, 1]) {
      const radius = 0.42
      const width = 0.34
      const geometry = createFormulaWheelHardwareGeometry(
        radius,
        width,
        side,
      )
      const positions = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal')
      const uvs = geometry.getAttribute('uv')
      const colors = geometry.getAttribute('color')
      const indices = geometry.getIndex()

      expect(geometry.name).toBe('formula-wheel-hardware-geometry')
      expect(positions.count).toBeLessThan(600)
      expect(normals.count).toBe(positions.count)
      expect(uvs.count).toBe(positions.count)
      expect(colors.count).toBe(positions.count)
      for (const attribute of [positions, normals, uvs, colors]) {
        expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true)
      }

      const usedVariants = new Set()
      for (let vertex = 0; vertex < uvs.count; vertex += 1) {
        const u = uvs.getX(vertex)
        const v = uvs.getY(vertex)
        expect(u).toBeGreaterThan(0)
        expect(u).toBeLessThan(1)
        expect(v).toBeGreaterThan(0)
        expect(v).toBeLessThan(1)
        usedVariants.add((v > 0.5 ? 0 : 2) + (u > 0.5 ? 1 : 0))
      }
      expect([...usedVariants].sort()).toEqual([
        FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.mechanicalMetal,
        FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.aeroCarbon,
        FORMULA_COCKPIT_MECHANICAL_SURFACE_VARIANTS.tintableComposite,
      ])

      const expectedOuterX = side < 0
        ? [-width / 2 - 0.0395, width / 2 + 0.013]
        : [-width / 2 - 0.013, width / 2 + 0.0395]
      expect(geometry.boundingBox.min.x).toBeCloseTo(expectedOuterX[0], 6)
      expect(geometry.boundingBox.max.x).toBeCloseTo(expectedOuterX[1], 6)
      // The compound stripe sits on the sidewall, inside the rounded shoulder.
      const stripeRadius = radius * 0.72 + 0.012
      for (const axis of ['y', 'z']) {
        expect(geometry.boundingBox.min[axis]).toBeCloseTo(-stripeRadius, 3)
        expect(geometry.boundingBox.max[axis]).toBeCloseTo(stripeRadius, 3)
      }
      expect(stripeRadius).toBeLessThan(radius - 0.05)

      for (let index = 0; index < indices.count; index += 3) {
        const aIndex = indices.getX(index)
        const bIndex = indices.getX(index + 1)
        const cIndex = indices.getX(index + 2)
        const a = new THREE.Vector3().fromBufferAttribute(positions, aIndex)
        const b = new THREE.Vector3().fromBufferAttribute(positions, bIndex)
        const c = new THREE.Vector3().fromBufferAttribute(positions, cIndex)
        const geometricNormal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
        const averageNormal = new THREE.Vector3()
          .fromBufferAttribute(normals, aIndex)
          .add(new THREE.Vector3().fromBufferAttribute(normals, bIndex))
          .add(new THREE.Vector3().fromBufferAttribute(normals, cIndex))
          .normalize()
        expect(geometricNormal.dot(averageNormal)).toBeGreaterThan(0.8)
      }
      const tagged = createFormulaWheelHardwareGeometry(radius, width, side, false, true)
      expect(tagged.getAttribute('position').count - positions.count).toBe(4 * 24)
      tagged.dispose()
      geometry.dispose()
    }

    const compact = createFormulaWheelHardwareGeometry(0.35, 0.29, -1, true)
    expect(compact.name).toBe('formula-wheel-hardware-low-geometry')
    expect(compact.getAttribute('position').count).toBe(64)
    expect(compact.getIndex().count).toBe(120)
    expect(compact.boundingBox.min.x).toBeCloseTo(-(0.29 + 0.018) / 2, 6)
    expect(compact.boundingBox.max.x).toBeCloseTo((0.29 + 0.018) / 2, 6)
    expect(compact.boundingBox.min.y).toBeCloseTo(-0.35 * 0.34 * Math.cos(Math.PI / 10), 6)
    expect(compact.boundingBox.max.y).toBeCloseTo(0.35 * 0.34 * Math.cos(Math.PI / 10), 6)
    expect(() => createFormulaWheelHardwareGeometry(0, 0.3, 1)).toThrow(RangeError)
    expect(() => createFormulaWheelHardwareGeometry(0.4, 0.3, 0)).toThrow(RangeError)
    compact.dispose()
  })

  it('maps the tread, both sidewalls, and wheel cover into isolated atlas quadrants', () => {
    expect(FORMULA_TYRE_SURFACE_VARIANTS).toEqual({
      tread: 0,
      outerSidewall: 1,
      innerSidewall: 2,
      wheelCover: 3,
    })

    for (const side of [-1, 1]) {
      const geometry = createFormulaTyreSurfaceGeometry(0.42, 0.34, side)
      const positions = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal')
      const uvs = geometry.getAttribute('uv')
      const indices = geometry.getIndex()

      expect(geometry.name).toBe('formula-tyre-surface-geometry')
      expect(normals.count).toBe(positions.count)
      expect(uvs.count).toBe(positions.count)
      expect(Array.from(positions.array).every(Number.isFinite)).toBe(true)
      expect(Array.from(normals.array).every(Number.isFinite)).toBe(true)
      expect(Array.from(uvs.array).every(Number.isFinite)).toBe(true)
      expect(geometry.boundingBox.max.x).toBeCloseTo(0.42, 5)
      expect(geometry.boundingBox.max.y).toBeCloseTo(0.17, 5)

      // The axle runs along Y and turns onto X, so +Y becomes the car's left.
      const atlasInset = 1 / 1024
      const variants = new Set()
      for (let vertex = 0; vertex < positions.count; vertex += 1) {
        const flat = Math.abs(normals.getY(vertex)) > 0.9999
          && Math.hypot(positions.getX(vertex), positions.getZ(vertex)) < 0.371
        const isWall = flat && uvs.getX(vertex) + uvs.getY(vertex) !== 0
          && !(uvs.getX(vertex) < 0.5 && uvs.getY(vertex) > 0.5)
        const variant = !isWall
          ? FORMULA_TYRE_SURFACE_VARIANTS.tread
          : Math.sign(normals.getY(vertex)) === -side
            ? FORMULA_TYRE_SURFACE_VARIANTS.outerSidewall
            : FORMULA_TYRE_SURFACE_VARIANTS.innerSidewall
        variants.add(variant)
        const column = variant % 2
        const row = Math.floor(variant / 2)
        expect(uvs.getX(vertex)).toBeGreaterThanOrEqual(column * 0.5 + atlasInset - 1e-6)
        expect(uvs.getX(vertex)).toBeLessThanOrEqual((column + 1) * 0.5 - atlasInset + 1e-6)
        expect(uvs.getY(vertex)).toBeGreaterThanOrEqual((row === 0 ? 0.5 : 0) + atlasInset - 1e-6)
        expect(uvs.getY(vertex)).toBeLessThanOrEqual((row === 0 ? 1 : 0.5) - atlasInset + 1e-6)
      }
      expect(variants.size).toBe(3)

      for (let index = 0; index < indices.count; index += 3) {
        const aIndex = indices.getX(index)
        const bIndex = indices.getX(index + 1)
        const cIndex = indices.getX(index + 2)
        const a = new THREE.Vector3().fromBufferAttribute(positions, aIndex)
        const b = new THREE.Vector3().fromBufferAttribute(positions, bIndex)
        const c = new THREE.Vector3().fromBufferAttribute(positions, cIndex)
        const geometricNormal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
        const averageNormal = new THREE.Vector3()
          .fromBufferAttribute(normals, aIndex)
          .add(new THREE.Vector3().fromBufferAttribute(normals, bIndex))
          .add(new THREE.Vector3().fromBufferAttribute(normals, cIndex))
          .normalize()
        expect(geometricNormal.dot(averageNormal)).toBeGreaterThan(0.95)
      }
      geometry.dispose()
    }

    const cover = createFormulaWheelCoverSurfaceGeometry(0.42)
    const coverUvs = cover.getAttribute('uv')
    expect(cover.name).toBe('formula-wheel-cover-surface-geometry')
    expect(cover.getAttribute('position').count).toBe(26)
    expect(cover.getIndex().count).toBe(72)
    for (let vertex = 0; vertex < coverUvs.count; vertex += 1) {
      expect(coverUvs.getX(vertex)).toBeGreaterThan(0.5)
      expect(coverUvs.getX(vertex)).toBeLessThan(1)
      expect(coverUvs.getY(vertex)).toBeGreaterThan(0)
      expect(coverUvs.getY(vertex)).toBeLessThan(0.5)
    }
    cover.dispose()
  })

  it.each([
    ['hero', 67],
    ['race', 58],
    ['low', 38],
  ])('draws every part of the %s car, joined to the rest', (detail, partCount) => {
    const pieces = [
      createFormulaBodyworkGeometry('shell', detail),
      createFormulaCockpitMechanicalGeometry({ detail }),
      createFormulaLightingSurfaceGeometry(detail),
      ...WHEEL_LAYOUT.map(({ radius, side, x, z }) => (
        createFormulaTyreSurfaceGeometry(radius, radius > 0.4 ? 0.34 : 0.29, side, detail === 'low')
          .rotateZ(Math.PI / 2)
          .translate(x, radius, z)
      )),
    ].flatMap(splitPieces)

    // Walk outwards from the hull through every surface that meets another.
    const attached = new Set([pieces[0]])
    for (const piece of attached) {
      for (const other of pieces) {
        if (attached.has(other) || !piece.box.intersectsBox(other.box)) continue
        if (crosses(piece, other) || crosses(other, piece)) attached.add(other)
      }
    }
    const floating = pieces.filter(piece => !attached.has(piece))
    expect(floating.map(({ box }) => box.getCenter(new THREE.Vector3()).toArray())).toEqual([])
    expect(pieces).toHaveLength(partCount)

    // Two wishbones hold each tyre. Anything else would rub on it.
    const tyres = pieces.slice(-4)
    const touching = pieces.slice(0, -4).filter(piece => tyres.some(tyre => (
      piece.box.intersectsBox(tyre.box) && (crosses(piece, tyre) || crosses(tyre, piece))
    )))
    expect(touching).toHaveLength(2 * tyres.length)
  })

  it.each(['hero', 'race', 'low'])('keeps the engine fin and wing pylon below the rear wing of the %s car', (detail) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    const car = [
      createFormulaBodyworkGeometry('shell', detail),
      createFormulaCockpitMechanicalGeometry({ detail }),
    ].map(geometry => new THREE.Mesh(geometry, material))
    // Both sit on the centre line.
    for (const along of [0.1, 0.3, 0.5, 0.7]) {
      const [, skin, z] = getWingPoint(REAR_WING_ELEMENTS.mainplane, 0.5, along, 1)
      const above = new THREE.Raycaster(new THREE.Vector3(0.005, 3, z), new THREE.Vector3(0, -1, 0))
      expect(above.intersectObjects(car)[0].point.y).toBeCloseTo(skin, 2)
    }
  })

  it.each(['hero', 'race', 'low'])('buries the halo and suspension ends in the %s hull', (detail) => {
    const shell = new THREE.Mesh(
      createFormulaBodyworkGeometry('shell', detail),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    )
    const direction = new THREE.Vector3(0.12, 0.97, 0.21).normalize()
    const hoop = HALO_HOOP.points
    const ends = [
      [hoop[0], hoop[1], 0.032],
      [hoop.at(-1), hoop.at(-2), 0.032],
      ...[
        [...HALO_PILLAR].reverse(), ...SUSPENSION_STRUTS,
      ].map(([root, far], index) => (
        [new THREE.Vector3(...root), new THREE.Vector3(...far), index === 0 ? 0.028 : 0.021]
      )),
    ]
    for (const [end, next, radius] of ends) {
      const axis = next.clone().sub(end).normalize()
      const spoke = new THREE.Vector3(0, 1, 0).cross(axis).setLength(radius)
      for (let step = 0; step < 8; step += 1) {
        const rim = end.clone().add(spoke.clone().applyAxisAngle(axis, step * Math.PI / 4))
        // Leaving more closed hulls than are entered means starting inside one.
        const depth = new THREE.Raycaster(rim, direction).intersectObject(shell)
          .reduce((sum, { face }) => sum + Math.sign(face.normal.dot(direction)), 0)
        expect(depth, `${detail} end at ${rim.toArray()}`).toBeGreaterThan(0)
      }
    }
  })

  it.each([
    ['player', <FormulaCar isPlayer detail="race" />, 'player-formula-bodywork-graphics-geometry', 'hero'],
    [
      'rival',
      <FormulaCar detail="race" liveryAtlas={FORMULA_LIVERY_ATLASES.aiBlue} />,
      'ai-blue-formula-bodywork-graphics-geometry',
      'race',
    ],
    ['ghost', <FormulaCar detail="low" ghost />, 'formula-body-geometry', 'low'],
  ])('builds the %s car at its own tier', (_, car, shellName, tier) => {
    const { geometries } = releaseCar(car)
    const named = name => geometries.filter(geometry => geometry.name === name)
    const size = geometry => geometry.getAttribute('position').count
    const shell = createFormulaBodyworkGeometry('shell', tier)
    expect(named(shellName).map(size)).toEqual([size(shell)])
    expect(named(`formula-cockpit-mechanical-${tier}-geometry`)).toHaveLength(1)
    expect(named(`formula-lighting-${tier}-geometry`)).toHaveLength(1)
    // Only the close-up car carries painted tyre tags.
    const isLow = tier === 'low'
    const hardware = createFormulaWheelHardwareGeometry(0.42, 0.34, 1, isLow, tier === 'hero')
    expect(named(hardware.name).map(size)).toEqual(Array(4).fill(size(hardware)))
  })

  it('sends rivals out at the race tier and the best-lap ghost at the low tier', () => {
    const tiers = car => releaseCar(car).geometries
      .map(({ name }) => name.match(/^formula-cockpit-mechanical-(\w+)-geometry$/)?.[1])
      .filter(Boolean)
    expect(tiers(<Opponents />)).toEqual(['race', 'race', 'race'])

    const initialState = useGameStore.getState()
    const { selectedTrackId } = initialState
    useGameStore.setState({
      ghostEnabled: true,
      lapRecords: {
        [selectedTrackId]: { time: 1, samples: [[0, 0, 0, 0, 0, 0, 0, 1], [1, 0, 0, -1, 0, 0, 0, 1]] },
      },
      personalBests: { [selectedTrackId]: 1 },
    })
    expect(tiers(<GhostCar />)).toEqual(['low'])
    useGameStore.setState(initialState, true)
  })

  it('tints the ghost through vertex colours, since it has no livery atlas', () => {
    const { geometries, materials } = releaseCar(<FormulaCar color="#77e6ff" detail="low" ghost />)
    const body = materials.find(({ name }) => name === 'formula-body-material')
    expect(body.vertexColors).toBe(true)
    const paint = geometries.find(({ name }) => name === 'formula-body-geometry').getAttribute('color')
    const painted = Array.from({ length: paint.count }, (_, vertex) => (
      new THREE.Color().fromBufferAttribute(paint, vertex).getHexString()
    ))
    expect(painted).toContain('77e6ff')
  })

  it('draws the player car in at most seventeen meshes, whatever tier is asked for', () => {
    const view = render(<FormulaCar isPlayer detail="race" />)
    expect(view.container.querySelector('[name="player-formula-car"]')).toBeTruthy()
    expectCoreRaceSilhouette(view.container, 'player-formula-bodywork-graphics')
    expect(countNamed(view.container, 'player-formula-livery-graphics')).toBe(1)
    expect(countNamed(view.container, 'formula-body')).toBe(0)
    expect(countNamed(view.container, 'formula-lighting-surfaces')).toBe(1)
    expect(countNamed(view.container, 'formula-tyre-surface')).toBe(4)
    expect(countNamed(view.container, 'formula-wheel-cover-surface')).toBe(4)
    expect(countNamed(view.container, 'formula-wheel-hardware-surfaces')).toBe(4)
    expect(countMeshes(view.container)).toBeLessThanOrEqual(17)
  })

  it('gives a car without a livery one vertex-coloured shell', () => {
    const { container } = render(<FormulaCar />)
    expectCoreRaceSilhouette(container)
    expect(countNamed(container, 'player-formula-livery-graphics')).toBe(0)
    expect(countNamed(container, 'player-formula-bodywork-graphics')).toBe(0)
    expect(countMeshes(container)).toBeLessThanOrEqual(16)
  })

  it.each([
    ['blue', FORMULA_LIVERY_ATLASES.aiBlue],
    ['green', FORMULA_LIVERY_ATLASES.aiGreen],
    ['orange', FORMULA_LIVERY_ATLASES.aiOrange],
  ])('applies the generated %s livery to an AI race car', (_, liveryAtlas) => {
    const { container } = render(
      <FormulaCar detail="race" liveryAtlas={liveryAtlas} />,
    )

    expectCoreRaceSilhouette(container, 'ai-formula-bodywork-graphics')
    expect(countNamed(container, 'ai-formula-livery-graphics')).toBe(1)
    expect(countNamed(container, 'player-formula-livery-graphics')).toBe(0)
    expect(countNamed(container, 'player-formula-bodywork-graphics')).toBe(0)
    expect(countMeshes(container)).toBeLessThanOrEqual(17)
  })

  it('drops the wheel covers from the low silhouette tier', () => {
    const { container } = render(<FormulaCar detail="low" />)
    expectCoreRaceSilhouette(container)
    expect(countNamed(container, 'formula-tyre-surface')).toBe(4)
    expect(countNamed(container, 'formula-wheel-cover-surface')).toBe(0)
    expect(countNamed(container, 'formula-wheel-hardware-surfaces')).toBe(4)
    expect(countMeshes(container)).toBeLessThanOrEqual(12)
  })
})
