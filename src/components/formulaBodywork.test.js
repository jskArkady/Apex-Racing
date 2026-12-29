import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  BODYWORK_PLATES,
  BODYWORK_VARIANTS,
  createFormulaBodyworkGeometry,
  createFormulaLiveryGeometry,
  ENGINE_COVER_STATIONS,
  FRONT_WING_ELEMENTS,
  FUSELAGE_STATIONS,
  getAtlasModuleBounds,
  getHullPoint,
  getWingPoint,
  LIVERY_VARIANTS,
  REAR_WING_ELEMENTS,
  sampleStation,
  SIDEPOD_STATIONS,
} from './formulaBodywork'

const vertexAt = (attribute, index) => new THREE.Vector3().fromBufferAttribute(attribute, index)
const moduleAt = (uv, index) => (uv.getY(index) > 0.5 ? 0 : 2) + (uv.getX(index) > 0.5 ? 1 : 0)

function expectValidSurface(geometry, minimumAlignment) {
  const { normal, position, uv } = geometry.attributes
  for (const attribute of [normal, position, uv]) {
    expect(attribute.count).toBe(position.count)
    expect(Array.from(attribute.array).every(Number.isFinite)).toBe(true)
  }
  const index = geometry.getIndex()
  let worst = 1
  let degenerate = 0
  for (let offset = 0; offset < index.count; offset += 3) {
    const corners = [0, 1, 2].map(corner => index.getX(offset + corner))
    const [a, b, c] = corners.map(corner => vertexAt(position, corner))
    const face = b.sub(a).cross(c.sub(a))
    if (face.length() < 1e-9) {
      degenerate += 1
      continue
    }
    const shading = corners
      .reduce((sum, corner) => sum.add(vertexAt(normal, corner)), new THREE.Vector3())
      .normalize()
    worst = Math.min(worst, face.normalize().dot(shading))
  }
  // A negative value would be a face that is lit, or culled, from inside.
  expect(worst).toBeGreaterThan(minimumAlignment)
  expect(degenerate / (index.count / 3)).toBeLessThan(0.02)
}

function expectInsideOneModule(geometry) {
  const { uv } = geometry.attributes
  const index = geometry.getIndex()
  const modules = [0, 1, 2, 3].map(getAtlasModuleBounds)
  for (let offset = 0; offset < index.count; offset += 3) {
    const corners = [0, 1, 2].map(corner => index.getX(offset + corner))
    const [u, v] = [uv.getX(corners[0]), uv.getY(corners[0])]
    const bounds = modules[(v > 0.5 ? 0 : 2) + (u > 0.5 ? 1 : 0)]
    for (const corner of corners) {
      expect(uv.getX(corner)).toBeGreaterThanOrEqual(bounds.minU - 1e-6)
      expect(uv.getX(corner)).toBeLessThanOrEqual(bounds.maxU + 1e-6)
      expect(uv.getY(corner)).toBeGreaterThanOrEqual(bounds.minV - 1e-6)
      expect(uv.getY(corner)).toBeLessThanOrEqual(bounds.maxV + 1e-6)
    }
  }
}

// Rivals and ghosts lose detail, never silhouette.
const LOW_SILHOUETTE = [
  'mainplane', 'flap-3', 'rear-mainplane', 'rear-flap', 'front-endplate', 'rear-endplate', 'engine-fin',
]
const FULL_SILHOUETTE = [
  ...LOW_SILHOUETTE, 'flap-1', 'flap-2', 'rear-beam', 'diffuser', 'front-wing-pylon',
]

describe('Formula bodywork surfaces', () => {
  it('interpolates hulls without overshooting the authored sections', () => {
    for (const stations of [FUSELAGE_STATIONS, ENGINE_COVER_STATIONS, SIDEPOD_STATIONS]) {
      for (let index = 0; index < stations.length - 1; index += 1) {
        const [start, end] = [stations[index], stations[index + 1]]
        expect(sampleStation(stations, start.z).width).toBeCloseTo(start.width, 10)
        for (const t of [0.25, 0.5, 0.75]) {
          const sample = sampleStation(stations, THREE.MathUtils.lerp(start.z, end.z, t))
          for (const key of ['width', 'up', 'down', 'y']) {
            expect(sample[key]).toBeGreaterThanOrEqual(Math.min(start[key], end[key]) - 1e-9)
            expect(sample[key]).toBeLessThanOrEqual(Math.max(start[key], end[key]) + 1e-9)
          }
        }
      }
    }
  })

  it('mirrors the sidepods across the car', () => {
    for (const around of [0.1, 0.25, 0.4, 0.5, 0.7]) {
      const [rightX, rightY] = getHullPoint(SIDEPOD_STATIONS, 0.2, around, 1)
      const [leftX, leftY] = getHullPoint(SIDEPOD_STATIONS, 0.2, 1 - around, -1)
      expect(leftX).toBeCloseTo(-rightX, 10)
      expect(leftY).toBeCloseTo(rightY, 10)
    }
  })

  it.each(['hero', 'race', 'low'])('builds an outward-facing, atlas-mapped %s shell', (detail) => {
    const geometry = createFormulaBodyworkGeometry('shell', detail)
    expectValidSurface(geometry, 0.4)
    expectInsideOneModule(geometry)
    // Stays inside the footprint the wheels, collider and camera were set for.
    const { max, min } = geometry.boundingBox
    expect(min.x).toBeCloseTo(-max.x, 5)
    expect(max.x).toBeLessThan(1.1)
    expect(min.y).toBeGreaterThan(0.05)
    expect(max.y).toBeLessThan(1.3)
    expect(min.z).toBeGreaterThan(-2.52)
    expect(max.z).toBeLessThan(2.13)
    expect(geometry.getAttribute('color')).toBeUndefined()
    geometry.dispose()
  })

  it.each([
    ['hero', FULL_SILHOUETTE],
    ['race', FULL_SILHOUETTE],
    ['low', LOW_SILHOUETTE],
  ])('draws every hull, wing and plate of the %s car', (detail, silhouette) => {
    const geometry = createFormulaBodyworkGeometry('shell', detail)
    const { position } = geometry.attributes
    const drawnPoints = new Set()
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      drawnPoints.add(vertexAt(position, vertex).toArray().join())
    }
    const draws = points => points.every(point => drawnPoints.has(point.map(Math.fround).join()))

    for (const [stations, mirror] of [
      [FUSELAGE_STATIONS, 1], [ENGINE_COVER_STATIONS, 1], [SIDEPOD_STATIONS, 1], [SIDEPOD_STATIONS, -1],
    ]) {
      const ridgeEnds = [stations[0], stations.at(-1)]
      expect(draws(ridgeEnds.map(({ z }) => getHullPoint(stations, z, 0.5, mirror)))).toBe(true)
    }
    const wings = [...FRONT_WING_ELEMENTS, ...Object.values(REAR_WING_ELEMENTS)]
      .filter(wing => draws([0, 1].map(across => getWingPoint(wing, across, 0, -1))))
    const plates = BODYWORK_PLATES
      .filter(({ outline, thickness, x }) => draws(outline.map(([z, y]) => [x + thickness / 2, y, z])))
    expect([...wings, ...plates].map(({ key }) => key).sort()).toEqual([...silhouette].sort())
    geometry.dispose()
  })

  it('hangs the wings between their endplates and pylons', () => {
    const plate = name => BODYWORK_PLATES.find(({ key }) => key === name)
    const innerFace = ({ thickness, x }) => x - thickness / 2
    const { beam, flap, mainplane } = REAR_WING_ELEMENTS
    for (const { span } of FRONT_WING_ELEMENTS) {
      expect(span / 2).toBeGreaterThan(innerFace(plate('front-endplate')))
    }
    for (const { span } of [beam, flap, mainplane]) {
      expect(span / 2).toBeGreaterThan(innerFace(plate('rear-endplate')))
    }
    // Seen from the side, every element ends inside its plate as well.
    const covers = ({ outline }, z, y) => outline.reduce((inside, [z1, y1], index) => {
      const [z2, y2] = outline.at(index - 1)
      const crossed = (y1 > y) !== (y2 > y) && z < (z2 - z1) * (y - y1) / (y2 - y1) + z1
      return crossed ? !inside : inside
    }, false)
    for (const [end, wings] of [
      [plate('front-endplate'), FRONT_WING_ELEMENTS], [plate('rear-endplate'), [beam, flap, mainplane]],
    ]) {
      for (const wing of wings) {
        for (const along of [0, 0.25, 0.5, 0.75, 1]) {
          const [, y, z] = getWingPoint(wing, innerFace(end) / wing.span + 0.5, along, 1)
          expect(covers(end, z, y), `${wing.key} at ${along}`).toBe(true)
        }
      }
    }
    // The pylon feet sink into the front mainplane.
    const [frontPlane] = FRONT_WING_ELEMENTS
    const pylon = plate('front-wing-pylon')
    for (const [z, y] of pylon.outline.slice(0, 2)) {
      const along = (z - frontPlane.z) / frontPlane.chord + 0.5
      const [, top] = getWingPoint(frontPlane, pylon.x / frontPlane.span + 0.5, along, 1)
      expect(y).toBeLessThan(top)
    }
  })

  it("runs each hull's artwork from nose to tail in its own module", () => {
    const geometry = createFormulaBodyworkGeometry('shell')
    const { position, uv } = geometry.attributes
    const artworkAt = (stations, { z }) => {
      const ridge = new THREE.Vector3(...getHullPoint(stations, z, 0.5))
      return Array.from({ length: position.count }, (_, vertex) => vertex)
        .filter(vertex => vertexAt(position, vertex).distanceTo(ridge) < 1e-6)
        .map(vertex => [moduleAt(uv, vertex), uv.getY(vertex)])
    }
    const { flank, nose, spine } = BODYWORK_VARIANTS
    for (const [stations, front, rear] of [
      [FUSELAGE_STATIONS, nose, flank], [ENGINE_COVER_STATIONS, spine, spine], [SIDEPOD_STATIONS, flank, flank],
    ]) {
      expect(artworkAt(stations, stations[0]))
        .toContainEqual([front, expect.closeTo(getAtlasModuleBounds(front).minV, 5)])
      expect(artworkAt(stations, stations.at(-1)))
        .toContainEqual([rear, expect.closeTo(getAtlasModuleBounds(rear).maxV, 5)])
    }
    geometry.dispose()
  })

  it.each(['hero', 'race', 'low'])('paints the %s engine fin rim with the white centre band', (detail) => {
    const { outline, thickness } = BODYWORK_PLATES.find(({ key }) => key === 'engine-fin')
    const geometry = createFormulaBodyworkGeometry('shell', detail)
    const { normal, position, uv } = geometry.attributes
    const rim = Array.from({ length: position.count }, (_, vertex) => vertex).filter((vertex) => {
      const { x, y, z } = vertexAt(position, vertex)
      return Math.abs(normal.getX(vertex)) < 0.5
        && Math.abs(Math.abs(x) - thickness / 2) < 1e-6
        && outline.some(([cornerZ, cornerY]) => Math.hypot(z - cornerZ, y - cornerY) < 1e-6)
    })
    // Every corner ends two edges, on both faces.
    expect(rim).toHaveLength(outline.length * 4)
    const { maxU, minU } = getAtlasModuleBounds(BODYWORK_VARIANTS.flank)
    for (const vertex of rim) expect(uv.getX(vertex)).toBeCloseTo((minU + maxU) / 2, 5)
    geometry.dispose()
  })

  it('spends geometry by tier', () => {
    const [hero, race, low] = ['hero', 'race', 'low'].map((detail) => {
      const geometry = createFormulaBodyworkGeometry('shell', detail)
      const triangles = geometry.getIndex().count / 3
      geometry.dispose()
      return triangles
    })
    expect(hero).toBeLessThan(8_000)
    expect(race).toBeLessThan(hero * 0.5)
    expect(low).toBeLessThan(race * 0.5)
    expect(() => createFormulaBodyworkGeometry('shell', 'cinematic')).toThrow(RangeError)
  })

  it('colours every part of a car that has no livery atlas', () => {
    const paint = { primary: '#ff0000', shadow: '#00ff00', accent: '#0000ff', carbon: '#ffffff' }
    const geometry = createFormulaBodyworkGeometry('shell', 'race', paint)
    const color = geometry.getAttribute('color')
    const used = new Set()
    for (let vertex = 0; vertex < color.count; vertex += 1) {
      used.add(new THREE.Color().fromBufferAttribute(color, vertex).getHexString())
    }
    expect([...used].sort()).toEqual(['0000ff', '00ff00', 'ff0000', 'ffffff'])
    geometry.dispose()
  })

  it('lays the livery just outside the wing and hull it follows', () => {
    const geometry = createFormulaLiveryGeometry('livery')
    expect(geometry.name).toBe('livery')
    expectValidSurface(geometry, 0.8)
    expectInsideOneModule(geometry)
    const { normal, position, uv } = geometry.attributes

    // Every point on the nose patch is a few millimetres proud.
    let checked = 0
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const point = vertexAt(position, vertex)
      if (point.z > -0.6 || Math.abs(point.x) > 0.3) continue
      const inside = point.sub(vertexAt(normal, vertex).multiplyScalar(0.007))
      const section = sampleStation(FUSELAGE_STATIONS, inside.z)
      const x = Math.abs(inside.x) / (section.width / 2)
      const y = (inside.y - section.y) / section.up
      expect(x ** section.power + y ** section.power).toBeCloseTo(1, 1)
      expect(moduleAt(uv, vertex)).toBe(LIVERY_VARIANTS.cockpit)
      checked += 1
    }
    expect(checked).toBeGreaterThan(50)

    // The chevron must face the chase camera, behind and above the car.
    const camera = new THREE.Vector3(0, 3, 8)
    const top = REAR_WING_ELEMENTS.flap
    const facing = []
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const point = vertexAt(position, vertex)
      if (point.y < 1.06 || point.z < 1.9 || Math.abs(point.x) > 0.7) continue
      facing.push(vertexAt(normal, vertex).dot(camera.clone().sub(point).normalize()))
    }
    expect(top.pitch).toBeLessThan(-0.5)
    expect(facing.length).toBeGreaterThan(10)
    expect(Math.min(...facing)).toBeGreaterThan(0)
    geometry.dispose()
  })

  it('wraps mirrored graphics round the outer flank of both sidepods', () => {
    const geometry = createFormulaLiveryGeometry('livery')
    const { normal, position, uv } = geometry.attributes
    const pods = { left: [], right: [] }
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const point = vertexAt(position, vertex)
      // The sweep graphics ahead of the rear endplates.
      if (moduleAt(uv, vertex) !== LIVERY_VARIANTS.sweep || point.z > 1.1) continue
      const { x, y, z } = point.addScaledVector(vertexAt(normal, vertex), -0.007)
      const pod = sampleStation(SIDEPOD_STATIONS, z)
      const height = (y - pod.y) / (y > pod.y ? pod.up : pod.down)
      const tuck = THREE.MathUtils.lerp(1, pod.tuck, Math.max(0, -height))
      const reach = (Math.abs(x) - pod.x) / (pod.width / 2 * tuck)
      expect(Math.abs(reach) ** pod.power + Math.abs(height) ** pod.power).toBeCloseTo(1, 1)
      const isLower = height < -0.05
      if (isLower) expect(reach).toBeGreaterThan(0)
      pods[x < 0 ? 'left' : 'right'].push({
        isLower, u: uv.getX(vertex), v: uv.getY(vertex), x: Math.abs(x), y, z,
      })
    }
    expect(pods.left.length).toBeGreaterThan(100)
    expect(pods.right).toHaveLength(pods.left.length)
    expect(pods.left.some(({ isLower }) => isLower)).toBe(true)
    for (const left of pods.left) {
      const right = pods.right.find(({ x, y, z }) => (
        Math.hypot(x - left.x, y - left.y, z - left.z) < 1e-5
      ))
      expect(right?.u).toBeCloseTo(left.u, 5)
      expect(right?.v).toBeCloseTo(left.v, 5)
    }
    geometry.dispose()
  })

  it('keeps the rear wing and endplate graphics clear of the bodywork', () => {
    const shell = new THREE.Mesh(
      createFormulaBodyworkGeometry('shell'),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    )
    const geometry = createFormulaLiveryGeometry('livery')
    const { normal, position, uv } = geometry.attributes
    const clear = [0, 0, 0, 0]
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const point = vertexAt(position, vertex)
      if (point.z < 1.5) continue
      // Just behind visible artwork lies the outside of the panel it decorates.
      const inwards = vertexAt(normal, vertex).negate()
      const [hit] = new THREE.Raycaster(point, inwards, 0, 0.012).intersectObject(shell)
      if (hit?.face.normal.dot(inwards) < 0) clear[moduleAt(uv, vertex)] += 1
    }
    expect(clear[LIVERY_VARIANTS.chevron]).toBeGreaterThan(25)
    expect(clear[LIVERY_VARIANTS.stripes]).toBeGreaterThan(25)
    expect(clear[LIVERY_VARIANTS.sweep]).toBeGreaterThan(40)
    geometry.dispose()
    shell.geometry.dispose()
  })

  it('stripes the upper side of the rear mainplane', () => {
    const geometry = createFormulaLiveryGeometry('livery')
    const { normal, position } = geometry.attributes
    let stripes = 0
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const { x, y, z } = vertexAt(position, vertex)
      // Ahead of the flap and between the endplates.
      if (Math.abs(x) > 0.74 || y < 0.95 || y > 1.07 || z < 1.6 || z > 1.88) continue
      expect(normal.getY(vertex)).toBeGreaterThan(0.5)
      stripes += 1
    }
    expect(stripes).toBeGreaterThan(15)
    geometry.dispose()
  })

  it('lifts the trailing edge of a negatively pitched wing', () => {
    const { flap } = REAR_WING_ELEMENTS
    const [, leadingY, leadingZ] = getWingPoint(flap, 0.5, 0, 1)
    const [, trailingY, trailingZ] = getWingPoint(flap, 0.5, 1, 1)
    expect(trailingY).toBeGreaterThan(leadingY + 0.15)
    expect(trailingZ).toBeGreaterThan(leadingZ + 0.1)
  })
})
