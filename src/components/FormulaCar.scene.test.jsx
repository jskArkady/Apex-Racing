import { act, createRoot, extend } from '@react-three/fiber'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { frameCallbacks } from '../test/setup'
import FormulaCar, { FORMULA_LIVERY_ATLASES, WHEEL_LAYOUT } from './FormulaCar'

extend(THREE)

// Other car tests render into plain DOM, which drops transforms and shadow
// flags. These mount the car in a real three.js scene behind a stub renderer.
let root
async function mountCar(car) {
  const canvas = document.createElement('canvas')
  const renderer = {
    domElement: canvas,
    render() {},
    setPixelRatio() {},
    setSize() {},
    shadowMap: {},
    xr: { addEventListener() {}, removeEventListener() {} },
  }
  root = createRoot(canvas)
  await root.configure({
    frameloop: 'never',
    gl: () => renderer,
    size: { height: 1, left: 0, top: 0, width: 1 },
  })
  let store
  await act(async () => { store = root.render(car) })
  const { scene } = store.getState()
  scene.updateMatrixWorld(true)
  return scene
}

const player = <FormulaCar isPlayer />
const rival = <FormulaCar detail="race" liveryAtlas={FORMULA_LIVERY_ATLASES.aiBlue} />

describe('FormulaCar in a scene', () => {
  beforeAll(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true })
  afterAll(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = false })
  afterEach(() => act(async () => root.unmount()))

  it.each([['player', player], ['rival', rival]])(
    'stands the %s car on four wheels that face outwards',
    async (_, car) => {
      const scene = await mountCar(car)
      for (const { index, radius, side, x, z } of WHEEL_LAYOUT) {
        const wheel = scene.getObjectByName(`formula-wheel-${index}`)
        const mesh = wheel.getObjectByName('formula-tyre-surface')
        const tyre = new THREE.Box3().setFromObject(mesh, true)
        const centre = tyre.getCenter(new THREE.Vector3())
        const size = tyre.getSize(new THREE.Vector3())
        for (const [axis, value] of [x, radius, z].entries()) {
          expect(centre.getComponent(axis)).toBeCloseTo(value, 3)
        }
        expect(size.x).toBeLessThan(size.y / 2)

        const cover = wheel.getObjectByName('formula-wheel-cover-surface')
        const outerFace = Math.abs(x) + size.x / 2
        expect(new THREE.Box3().setFromObject(cover, true).min.x * side).toBeGreaterThan(outerFace)
        // One-sided, so a cover turned inwards would not be drawn.
        expect(cover.getWorldDirection(new THREE.Vector3()).x * side).toBeCloseTo(1, 5)
        // The stripe and caliper stand proud of the outer wall only.
        const hub = new THREE.Box3()
          .setFromObject(wheel.getObjectByName('formula-wheel-hardware-surfaces'), true)
        expect((hub.min.x + hub.max.x) / 2 * side).toBeGreaterThan(Math.abs(x) + 0.005)

        // The wall seen from outside carries the outer sidewall artwork.
        const { position, uv } = mesh.geometry.attributes
        const point = new THREE.Vector3()
        const outerWall = Array.from({ length: position.count }, (__, vertex) => vertex)
          .filter((vertex) => {
            point.fromBufferAttribute(position, vertex)
            const isCentral = Math.hypot(point.x, point.z) < 0.1
            return isCentral && Math.abs(mesh.localToWorld(point).x * side - outerFace) < 1e-4
          })
        expect(outerWall.length).toBeGreaterThan(0)
        for (const vertex of outerWall) {
          expect(uv.getX(vertex) > 0.5 && uv.getY(vertex) > 0.5).toBe(true)
        }
      }
    },
  )

  it.each([['player', player], ['rival', rival]])(
    'shades the %s car with its own shadow, wheels included',
    async (name, car) => {
      const scene = await mountCar(car)
      const owner = name === 'player' ? 'player' : 'ai'
      const shadowed = [
        `${owner}-formula-bodywork-graphics`,
        'formula-cockpit-mechanical-surfaces',
        'formula-tyre-surface',
      ]
      for (const part of shadowed) {
        const meshes = scene.getObjectsByProperty('name', part)
        expect(meshes.length, part).toBeGreaterThan(0)
        expect(meshes.every(mesh => mesh.castShadow && mesh.receiveShadow), part).toBe(true)
      }
      for (const [part, count] of [
        [`${owner}-formula-livery-graphics`, 1],
        ['formula-wheel-hardware-surfaces', 4],
        ['formula-wheel-cover-surface', 4],
      ]) {
        const meshes = scene.getObjectsByProperty('name', part)
        expect(meshes, part).toHaveLength(count)
        expect(meshes.every(mesh => mesh.receiveShadow), part).toBe(true)
      }
    },
  )

  it('draws the ghost translucent and without a shadow', async () => {
    const scene = await mountCar(<FormulaCar color="#77e6ff" detail="low" ghost />)
    frameCallbacks.forEach(callback => callback({ clock: { elapsedTime: 0 } }, 1 / 60))
    const meshes = []
    scene.traverse((object) => { if (object.isMesh) meshes.push(object) })
    expect(meshes.length).toBeGreaterThan(8)
    for (const { castShadow, material, name } of meshes) {
      expect(castShadow, name).toBe(false)
      expect(material.transparent && material.opacity < 0.5, name).toBe(true)
    }
  })
})
