import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Modules of the generated bodywork atlas.
export const BODYWORK_VARIANTS = Object.freeze({
  spine: 0,
  flank: 1,
  nose: 2,
  carbon: 3,
})
// Modules of the generated livery atlas.
export const LIVERY_VARIANTS = Object.freeze({
  chevron: 0,
  stripes: 1,
  cockpit: 2,
  sweep: 3,
})

export function getAtlasModuleBounds(variant) {
  const atlasInset = 1 / 1024
  const column = variant % 2
  const row = Math.floor(variant / 2)
  return {
    minU: column * 0.5 + atlasInset,
    maxU: (column + 1) * 0.5 - atlasInset,
    minV: row === 0 ? 0.5 + atlasInset : atlasInset,
    maxV: row === 0 ? 1 - atlasInset : 0.5 - atlasInset,
  }
}

export function remapGeometryUvs(geometry, variant) {
  const { minU, maxU, minV, maxV } = getAtlasModuleBounds(variant)
  const uvs = geometry.getAttribute('uv')
  for (let vertex = 0; vertex < uvs.count; vertex += 1) {
    const sourceU = THREE.MathUtils.clamp(uvs.getX(vertex), 0, 1)
    const sourceV = THREE.MathUtils.clamp(uvs.getY(vertex), 0, 1)
    uvs.setXY(
      vertex,
      THREE.MathUtils.lerp(minU, maxU, sourceU),
      THREE.MathUtils.lerp(minV, maxV, sourceV),
    )
  }
  uvs.needsUpdate = true
}

const lerp = THREE.MathUtils.lerp

// Tessellation per tier: points around a hull, rings per metre, wing stations
// and points along a wing chord.
const DETAIL = Object.freeze({
  hero: Object.freeze({ girth: 24, ringsPerMetre: 8, span: 10, chord: 6 }),
  race: Object.freeze({ girth: 16, ringsPerMetre: 5, span: 6, chord: 4 }),
  low: Object.freeze({ girth: 10, ringsPerMetre: 3, span: 4, chord: 4 }),
})

export function getBodyworkDetail(detail) {
  const settings = DETAIL[detail]
  if (!settings) throw new RangeError(`Unsupported Formula bodywork detail tier: ${detail}`)
  return settings
}

// Hull cross-sections from front (-z) to rear. `up`/`down` are heights above
// and below the widest line, `power` squares off the superellipse and `tuck`
// narrows the underside.
const freezeStations = stations => Object.freeze(stations.map(station => Object.freeze({
  x: 0, power: 2.3, tuck: 1, ...station,
})))

export const FUSELAGE_STATIONS = freezeStations([
  { z: -2.4, width: 0.17, y: 0.36, up: 0.045, down: 0.05 },
  { z: -2.3, width: 0.24, y: 0.37, up: 0.07, down: 0.07 },
  { z: -1.95, width: 0.31, y: 0.41, up: 0.1, down: 0.1 },
  { z: -1.45, width: 0.42, y: 0.48, up: 0.15, down: 0.16, power: 2.5 },
  { z: -0.95, width: 0.58, y: 0.54, up: 0.22, down: 0.24, power: 2.7 },
  { z: -0.45, width: 0.76, y: 0.57, up: 0.29, down: 0.3, power: 2.9 },
  { z: 0.1, width: 0.8, y: 0.57, up: 0.3, down: 0.32, power: 3 },
  { z: 0.55, width: 0.72, y: 0.56, up: 0.3, down: 0.31, power: 2.8 },
  { z: 1, width: 0.5, y: 0.52, up: 0.24, down: 0.27, power: 2.5 },
  { z: 1.45, width: 0.32, y: 0.48, up: 0.17, down: 0.2 },
  { z: 1.85, width: 0.2, y: 0.51, up: 0.11, down: 0.11 },
  { z: 2.08, width: 0.15, y: 0.57, up: 0.07, down: 0.07 },
])

export const ENGINE_COVER_STATIONS = freezeStations([
  { z: 0.5, width: 0.3, y: 0.95, up: 0.29, down: 0.3 },
  { z: 0.62, width: 0.36, y: 0.94, up: 0.32, down: 0.3 },
  { z: 0.85, width: 0.36, y: 0.9, up: 0.31, down: 0.3 },
  { z: 1.2, width: 0.27, y: 0.8, up: 0.27, down: 0.25 },
  { z: 1.55, width: 0.17, y: 0.7, up: 0.19, down: 0.2 },
  { z: 1.9, width: 0.09, y: 0.62, up: 0.09, down: 0.1 },
])

// Right-hand sidepod; the left one mirrors it.
export const SIDEPOD_STATIONS = freezeStations([
  { z: -0.52, x: 0.58, width: 0.42, y: 0.6, up: 0.17, down: 0.19, power: 3.2, tuck: 0.78 },
  { z: -0.35, x: 0.59, width: 0.52, y: 0.59, up: 0.2, down: 0.24, power: 3.2, tuck: 0.72 },
  { z: 0.05, x: 0.59, width: 0.56, y: 0.56, up: 0.21, down: 0.27, power: 3, tuck: 0.66 },
  { z: 0.5, x: 0.54, width: 0.5, y: 0.52, up: 0.18, down: 0.25, power: 2.7, tuck: 0.66 },
  { z: 0.9, x: 0.44, width: 0.38, y: 0.47, up: 0.13, down: 0.2, power: 2.5, tuck: 0.75 },
  { z: 1.25, x: 0.32, width: 0.24, y: 0.42, up: 0.08, down: 0.14, tuck: 0.85 },
  { z: 1.5, x: 0.24, width: 0.1, y: 0.39, up: 0.03, down: 0.08 },
])

const STATION_KEYS = Object.freeze(['x', 'y', 'width', 'up', 'down', 'power', 'tuck'])

// Monotone cubic interpolation: hulls stay smooth without bulging past the
// authored sections.
export function sampleStation(stations, z) {
  const last = stations.length - 1
  const position = THREE.MathUtils.clamp(z, stations[0].z, stations[last].z)
  let index = 0
  while (index < last - 1 && position > stations[index + 1].z) index += 1
  const start = stations[index]
  const end = stations[index + 1]
  const gap = end.z - start.z
  const t = (position - start.z) / gap
  const slope = (from, key) => (
    (stations[from + 1][key] - stations[from][key]) / (stations[from + 1].z - stations[from].z)
  )
  const tangent = (at, key) => {
    if (at === 0) return slope(0, key)
    if (at === last) return slope(last - 1, key)
    const before = slope(at - 1, key)
    const after = slope(at, key)
    return before * after <= 0 ? 0 : 2 * before * after / (before + after)
  }
  const sample = { z: position }
  for (const key of STATION_KEYS) {
    const t2 = t * t
    const t3 = t2 * t
    sample[key] = (2 * t3 - 3 * t2 + 1) * start[key]
      + (t3 - 2 * t2 + t) * gap * tangent(index, key)
      + (3 * t2 - 2 * t3) * end[key]
      + (t3 - t2) * gap * tangent(index + 1, key)
  }
  return sample
}

// `around` runs from the underside (0) up the car's left flank to the ridge
// (0.5) and down its right flank (1), matching the atlas' mirrored halves.
export function getHullPoint(stations, z, around, mirror = 1) {
  const { down, power, tuck, up, width, x, y } = sampleStation(stations, z)
  const angle = around * Math.PI * 2
  const shape = value => Math.sign(value) * Math.abs(value) ** (2 / power)
  const lateral = shape(-Math.sin(angle))
  const vertical = shape(-Math.cos(angle))
  return [
    x * mirror + lateral * width / 2 * lerp(1, tuck, Math.max(0, -vertical)),
    y + vertical * (vertical > 0 ? up : down),
    z,
  ]
}

// Smooth-shaded grid. Rows advance along +z or +x and columns follow the
// surface so that (row step) x (column step) points outwards.
function createSurfaceGeometry(points, uvAt, { closed = false, offset = 0, flip = false } = {}) {
  const rows = points.length
  const columns = points[0].length
  const positions = []
  const normals = []
  const uvs = []
  const alongRow = new THREE.Vector3()
  const alongColumn = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const difference = (target, to, from) => (
    target.set(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  )
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const before = closed && column === 0 ? columns - 2 : Math.max(0, column - 1)
      const after = closed && column === columns - 1 ? 1 : Math.min(columns - 1, column + 1)
      difference(alongRow, points[Math.min(rows - 1, row + 1)][column], points[Math.max(0, row - 1)][column])
      difference(alongColumn, points[row][after], points[row][before])
      normal.crossVectors(alongRow, alongColumn).normalize()
      if (flip) normal.negate()
      const [x, y, z] = points[row][column]
      positions.push(x + normal.x * offset, y + normal.y * offset, z + normal.z * offset)
      normals.push(normal.x, normal.y, normal.z)
      uvs.push(...uvAt(row / (rows - 1), column / (columns - 1)))
    }
  }
  const indices = []
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const a = row * columns + column
      const b = a + columns
      if (flip) indices.push(a, a + 1, b, b, a + 1, b + 1)
      else indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  return createIndexedGeometry(positions, normals, uvs, indices)
}

function createIndexedGeometry(positions, normals, uvs, indices) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

const moduleUv = (variant, mirrored = false) => {
  const { minU, maxU, minV, maxV } = getAtlasModuleBounds(variant)
  return (u, v) => [lerp(minU, maxU, mirrored ? 1 - u : u), lerp(minV, maxV, v)]
}

// Flat, outward-facing lid over a convex outline.
function createLidGeometry(outline, normal, uvAt) {
  const centre = [0, 1, 2].map(axis => (
    outline.reduce((sum, point) => sum + point[axis], 0) / outline.length
  ))
  const [a, b] = outline
  const edge = new THREE.Vector3(a[0] - centre[0], a[1] - centre[1], a[2] - centre[2])
  const next = new THREE.Vector3(b[0] - centre[0], b[1] - centre[1], b[2] - centre[2])
  const forwards = edge.cross(next).dot(new THREE.Vector3(...normal)) > 0
  const vertices = [centre, ...outline]
  const indices = []
  for (let index = 1; index <= outline.length; index += 1) {
    const following = index % outline.length + 1
    indices.push(0, ...(forwards ? [index, following] : [following, index]))
  }
  const uvs = [uvAt(0.5, 0.5), ...outline.map((_, index) => {
    const angle = index / outline.length * Math.PI * 2
    return uvAt(0.5 + Math.cos(angle) * 0.45, 0.5 + Math.sin(angle) * 0.45)
  })]
  return createIndexedGeometry(
    vertices.flat(), vertices.flatMap(() => normal), uvs.flat(), indices,
  )
}

function createHull(stations, bands, settings, mirror = 1) {
  const front = stations[0].z
  const rear = stations[stations.length - 1].z
  // Mirroring moves the hull but walks the ring the same way, keeping winding.
  const hullPoint = (z, around) => getHullPoint(stations, z, around, mirror)
  const parts = []
  for (const { from = front, to = rear, variant } of bands) {
    const rows = Math.max(3, Math.ceil((to - from) * settings.ringsPerMetre) + 1)
    const points = Array.from({ length: rows }, (_, row) => (
      Array.from({ length: settings.girth + 1 }, (__, column) => (
        hullPoint(lerp(from, to, row / (rows - 1)), column / settings.girth)
      ))
    ))
    const uvAt = moduleUv(variant)
    parts.push(createSurfaceGeometry(points, (v, u) => uvAt(u, v), { closed: true }))
  }
  for (const [z, direction] of [[front, -1], [rear, 1]]) {
    const outline = Array.from({ length: settings.girth }, (_, column) => (
      hullPoint(z, column / settings.girth)
    ))
    parts.push(createLidGeometry(outline, [0, 0, direction], moduleUv(BODYWORK_VARIANTS.carbon)))
  }
  return parts
}

// Inverted aerofoils. `pitch` is the X rotation, negative lifts the trailing
// edge; `sweep` and `rise` move the tips back and up.
export const FRONT_WING_ELEMENTS = Object.freeze([
  { key: 'mainplane', span: 2.05, chord: 0.36, thickness: 0.04, y: 0.2, z: -2.28, pitch: -0.05, camber: 0.022, sweep: 0.1, rise: 0.015, variant: BODYWORK_VARIANTS.carbon, paint: 'carbon', tier: 'low' },
  { key: 'flap-1', span: 2.05, chord: 0.22, thickness: 0.026, y: 0.265, z: -2.12, pitch: -0.22, camber: 0.018, sweep: 0.08, rise: 0.045, variant: BODYWORK_VARIANTS.spine, paint: 'accent', tier: 'race' },
  { key: 'flap-2', span: 2.05, chord: 0.18, thickness: 0.022, y: 0.335, z: -2.01, pitch: -0.36, camber: 0.016, sweep: 0.06, rise: 0.05, variant: BODYWORK_VARIANTS.carbon, paint: 'carbon', tier: 'race' },
  { key: 'flap-3', span: 2.05, chord: 0.15, thickness: 0.018, y: 0.405, z: -1.92, pitch: -0.5, camber: 0.014, sweep: 0.02, rise: 0.05, variant: BODYWORK_VARIANTS.flank, paint: 'primary', tier: 'low' },
])
export const REAR_WING_ELEMENTS = Object.freeze({
  mainplane: Object.freeze({ key: 'rear-mainplane', span: 1.5, chord: 0.36, thickness: 0.05, y: 1.03, z: 1.8, pitch: -0.1, camber: 0.035, sweep: 0, rise: 0, variant: BODYWORK_VARIANTS.flank, paint: 'primary', tier: 'low' }),
  flap: Object.freeze({ key: 'rear-flap', span: 1.5, chord: 0.28, thickness: 0.024, y: 1.135, z: 1.985, pitch: -0.86, camber: 0.02, sweep: 0, rise: 0, variant: BODYWORK_VARIANTS.carbon, paint: 'carbon', tier: 'low' }),
  beam: Object.freeze({ key: 'rear-beam', span: 1.5, chord: 0.2, thickness: 0.028, y: 0.68, z: 1.87, pitch: -0.32, camber: 0.018, sweep: 0, rise: 0, variant: BODYWORK_VARIANTS.spine, paint: 'accent', tier: 'race' }),
  diffuser: Object.freeze({ key: 'diffuser', span: 1.36, chord: 0.74, thickness: 0.026, y: 0.24, z: 1.68, pitch: -0.3, camber: 0.03, sweep: 0, rise: 0, variant: BODYWORK_VARIANTS.carbon, paint: 'carbon', tier: 'race' }),
})

function getAerofoilOffset({ camber, thickness }, along, side) {
  // NACA four-digit thickness, scaled so `thickness` is the full depth.
  const depth = 5 * thickness * (
    0.2969 * Math.sqrt(along)
    - 0.126 * along
    - 0.3516 * along ** 2
    + 0.2843 * along ** 3
    - 0.1036 * along ** 4
  )
  return side * depth - camber * 4 * along * (1 - along)
}

export function getWingPoint(element, across, along, side) {
  const reach = across * 2 - 1
  const chordwise = (along - 0.5) * element.chord
  const height = getAerofoilOffset(element, along, side)
  const cos = Math.cos(element.pitch)
  const sin = Math.sin(element.pitch)
  return [
    reach * element.span / 2,
    element.y + height * cos - chordwise * sin + element.rise * reach ** 2,
    element.z + height * sin + chordwise * cos + element.sweep * reach ** 2,
  ]
}

function createWing(element, settings) {
  const { chord: chordSteps, span: spanSteps } = settings
  // Walk the section from the trailing edge over the top to the nose and back
  // underneath. Cosine spacing keeps the leading edge round.
  const walk = Array.from({ length: chordSteps * 2 + 1 }, (_, step) => {
    const phase = step / chordSteps - 1
    return { along: (1 - Math.cos(phase * Math.PI)) / 2, side: phase < 0 ? 1 : -1 }
  })
  const points = Array.from({ length: spanSteps + 1 }, (_, station) => (
    walk.map(({ along, side }) => getWingPoint(element, station / spanSteps, along, side))
  ))
  const uvAt = moduleUv(element.variant)
  const surface = createSurfaceGeometry(points, (across, around) => (
    uvAt(across, Math.abs(around * 2 - 1))
  ))
  const tips = [[0, -1], [spanSteps, 1]].map(([station, direction]) => (
    createWingTip(points[station], chordSteps, direction, uvAt)
  ))
  return [surface, ...tips]
}

// Closes a wing end with a strip between its upper and lower skins. A fan from
// the middle would fold over where the section is cambered.
function createWingTip(section, chordSteps, direction, uvAt) {
  const positions = []
  const uvs = []
  const indices = []
  for (let step = 0; step <= chordSteps; step += 1) {
    positions.push(...section[step], ...section[chordSteps * 2 - step])
    uvs.push(...uvAt(0.4, step / chordSteps), ...uvAt(0.6, step / chordSteps))
    if (step === 0) continue
    const [upper, lower] = [step * 2, step * 2 + 1]
    const faces = []
    // The skins meet at both edges, so the end quads are single triangles.
    if (step > 1) faces.push([upper - 2, lower - 2, lower])
    if (step < chordSteps) faces.push([upper - 2, lower, upper])
    else faces[0] ??= [upper - 2, lower - 2, lower]
    for (const [a, b, c] of faces) indices.push(...(direction < 0 ? [a, c, b] : [a, b, c]))
  }
  const normals = Array.from({ length: positions.length / 3 }, () => [direction, 0, 0]).flat()
  return createIndexedGeometry(positions, normals, uvs, indices)
}

// Outlines are [z, y] loops for upright plates. `edgeU` paints the rim with one
// column of the module instead of wrapping the side artwork round it.
const plate = (key, x, thickness, variant, paint, tier, outline, { mirrored = true, edgeU } = {}) => (
  Object.freeze({ key, x, thickness, variant, paint, tier, outline: Object.freeze(outline), mirrored, edgeU })
)
const REAR_ENDPLATE_OUTLINE = [
  [1.56, 0.62], [1.62, 0.52], [1.78, 0.46], [1.94, 0.47], [2.04, 0.54], [2.08, 0.66],
  [2.09, 1.14], [2.09, 1.24], [2.06, 1.265], [1.66, 1.2], [1.58, 1.15], [1.55, 1.04],
]
export const BODYWORK_PLATES = Object.freeze([
  plate('rear-endplate', 0.765, 0.032, BODYWORK_VARIANTS.carbon, 'carbon', 'low', REAR_ENDPLATE_OUTLINE),
  plate('front-endplate', 1.035, 0.028, BODYWORK_VARIANTS.flank, 'primary', 'low', [
    [-2.46, 0.16], [-2.42, 0.13], [-1.98, 0.13], [-1.86, 0.19], [-1.83, 0.33],
    [-1.825, 0.49], [-1.85, 0.52], [-1.96, 0.51], [-2.2, 0.42], [-2.4, 0.3], [-2.46, 0.22],
  ]),
  plate('front-wing-pylon', 0.085, 0.022, BODYWORK_VARIANTS.carbon, 'carbon', 'race', [
    [-2.34, 0.185], [-2.12, 0.205], [-2.08, 0.36], [-2.28, 0.34],
  ]),
  plate('engine-fin', 0, 0.022, BODYWORK_VARIANTS.flank, 'primary', 'low', [
    [0.95, 1.1], [1.18, 0.95], [1.5, 0.78], [1.58, 0.75], [1.6, 0.92], [1.57, 1.06],
    [1.48, 1.14], [1.2, 1.19], [1, 1.19],
    // From straight behind, only the rim shows, where the side's bands would
    // read as dashes. The white centre band continues the engine cover's spine.
  ], { mirrored: false, edgeU: 0.5 }),
])

// Upright plate in the car's side view, centred on `x`.
export function createPlateGeometry({ edgeU, outline, thickness }, x, uvAt) {
  const contour = outline.map(([z, y]) => new THREE.Vector2(z, y))
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse()
  const zs = contour.map(point => point.x)
  const ys = contour.map(point => point.y)
  const [minZ, maxZ, minY, maxY] = [Math.min(...zs), Math.max(...zs), Math.min(...ys), Math.max(...ys)]
  const faces = THREE.ShapeUtils.triangulateShape(contour, [])
  const positions = []
  const normals = []
  const uvs = []
  const indices = []
  for (const direction of [-1, 1]) {
    const start = positions.length / 3
    for (const { x: z, y } of contour) {
      positions.push(x + direction * thickness / 2, y, z)
      normals.push(direction, 0, 0)
      uvs.push(...uvAt((z - minZ) / (maxZ - minZ), (y - minY) / (maxY - minY)))
    }
    // Counter-clockwise in (z, y) faces -x.
    for (const [a, b, c] of faces) {
      indices.push(start + a, ...(direction < 0 ? [start + b, start + c] : [start + c, start + b]))
    }
  }
  for (let index = 0; index < contour.length; index += 1) {
    const a = contour[index]
    const b = contour[(index + 1) % contour.length]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    const start = positions.length / 3
    for (const point of [a, b]) {
      for (const direction of [-1, 1]) {
        positions.push(x + direction * thickness / 2, point.y, point.x)
        normals.push(0, -(b.x - a.x) / length, (b.y - a.y) / length)
        uvs.push(...uvAt(edgeU ?? (point.x - minZ) / (maxZ - minZ), (point.y - minY) / (maxY - minY)))
      }
    }
    indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
  }
  return createIndexedGeometry(positions, normals, uvs, indices)
}

const TIER_ORDER = Object.freeze({ low: 0, race: 1, hero: 2 })

function paintGeometry(geometry, color) {
  const count = geometry.getAttribute('position').count
  const { r, g, b } = new THREE.Color(color)
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(
    Array.from({ length: count }, () => [r, g, b]).flat(), 3,
  ))
}

export function mergeParts(parts, name) {
  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  if (!merged) throw new Error(`${name} could not be merged`)
  merged.name = name
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}

// The whole painted car except wheels, cockpit and mechanical parts. With
// `paint` it also carries vertex colours for cars that have no livery atlas.
export function createFormulaBodyworkGeometry(name, detail = 'hero', paint = null) {
  const settings = getBodyworkDetail(detail)
  const visible = ({ tier }) => TIER_ORDER[tier] <= TIER_ORDER[detail]
  const parts = []
  const add = (geometries, role) => {
    for (const geometry of geometries) {
      if (paint) paintGeometry(geometry, paint[role])
      parts.push(geometry)
    }
  }

  add(createHull(FUSELAGE_STATIONS, [
    { to: -0.95, variant: BODYWORK_VARIANTS.nose },
    { from: -0.95, variant: BODYWORK_VARIANTS.flank },
  ], settings), 'primary')
  add(createHull(ENGINE_COVER_STATIONS, [{ variant: BODYWORK_VARIANTS.spine }], settings), 'primary')
  for (const mirror of [-1, 1]) {
    add(createHull(SIDEPOD_STATIONS, [{ variant: BODYWORK_VARIANTS.flank }], settings, mirror), 'shadow')
  }
  for (const element of [...FRONT_WING_ELEMENTS, ...Object.values(REAR_WING_ELEMENTS)]) {
    if (visible(element)) add(createWing(element, settings), element.paint)
  }
  for (const panel of BODYWORK_PLATES) {
    if (!visible(panel)) continue
    const uvAt = moduleUv(panel.variant)
    for (const side of panel.mirrored ? [-1, 1] : [1]) {
      add([createPlateGeometry(panel, panel.x * side, uvAt)], panel.paint)
    }
  }
  return mergeParts(parts, name)
}

const LIVERY_OFFSET = 0.007

function createHullPatch(stations, [from, to], [left, right], variant, { mirror = 1, mirrored = false } = {}) {
  const rows = Math.ceil((to - from) * 9)
  // Whole 32nds of a turn, so a column lies on the hull's widest line, where the
  // tucked underside starts. Otherwise the bodywork cuts through the graphics.
  const columns = Math.round((right - left) * 32)
  const points = Array.from({ length: rows + 1 }, (_, row) => (
    Array.from({ length: columns + 1 }, (__, column) => getHullPoint(
      stations, lerp(from, to, row / rows), lerp(left, right, column / columns), mirror,
    ))
  ))
  const uvAt = moduleUv(variant, mirrored)
  return createSurfaceGeometry(points, (v, u) => uvAt(u, v), { offset: LIVERY_OFFSET })
}

function createWingPatch(element, [from, to], side, variant) {
  const inset = 0.03
  const across = 4
  const along = 6
  const points = Array.from({ length: across + 1 }, (_, station) => (
    Array.from({ length: along + 1 }, (__, step) => getWingPoint(
      element, lerp(inset, 1 - inset, station / across), lerp(from, to, step / along), side,
    ))
  ))
  const uvAt = moduleUv(variant)
  return createSurfaceGeometry(points, uvAt, { offset: LIVERY_OFFSET, flip: side > 0 })
}

// Team graphics follow the same surfaces as the bodywork, a few millimetres
// proud of them.
export function createFormulaLiveryGeometry(name) {
  const endplate = BODYWORK_PLATES[0]
  const scaled = {
    outline: endplate.outline.map(([z, y]) => [1.82 + (z - 1.82) * 0.93, 0.86 + (y - 0.86) * 0.95]),
    thickness: endplate.thickness + LIVERY_OFFSET,
  }
  return mergeParts([
    createWingPatch(REAR_WING_ELEMENTS.flap, [0.05, 0.96], -1, LIVERY_VARIANTS.chevron),
    createWingPatch(REAR_WING_ELEMENTS.mainplane, [0.08, 0.92], 1, LIVERY_VARIANTS.stripes),
    createHullPatch(FUSELAGE_STATIONS, [-1.75, -0.5], [0.3125, 0.6875], LIVERY_VARIANTS.cockpit),
    ...[-1, 1].map(mirror => createHullPatch(
      SIDEPOD_STATIONS,
      [-0.44, 1.05],
      mirror < 0 ? [0.1875, 0.6875] : [0.3125, 0.8125],
      LIVERY_VARIANTS.sweep,
      { mirror, mirrored: mirror > 0 },
    )),
    ...[-1, 1].map(side => createPlateGeometry(
      scaled,
      endplate.x * side,
      moduleUv(LIVERY_VARIANTS.sweep),
    )),
  ], name)
}
