import React from 'react'
import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import FormulaCar from './FormulaCar'
import RaceEffects from './RaceEffects'
import { useGameStore } from '../store/gameStore'
import { triggerFrames } from '../test/setup'
import { racerTelemetry } from '../utils/racerTelemetry'
import { getTrackPreset } from '../utils/trackData'
import { createVehicleMotion } from '../utils/vehicleMotion'
import { GRAPHICS_QUALITY } from '../utils/graphicsQuality'

const track = getTrackPreset('temple_speedway')

// The scene mock renders meshes as DOM nodes, so read the GPU buffers through
// the geometries this component creates.
function mountEffects(particleRate) {
  const geometries = new Set()
  const setAttribute = THREE.BufferGeometry.prototype.setAttribute
  vi.spyOn(THREE.BufferGeometry.prototype, 'setAttribute').mockImplementation(function track(...args) {
    geometries.add(this)
    return setAttribute.apply(this, args)
  })
  const view = render(<RaceEffects track={track} particleRate={particleRate} />)
  vi.restoreAllMocks()
  const find = name => [...geometries].findLast(geometry => geometry.name === name)
  return {
    view,
    particles: find('race-particle-geometry'),
    skids: find('race-skid-mark-geometry'),
  }
}

function slidingMotion() {
  return Object.assign(createVehicleMotion(), { slip: 1, speed: 20, vz: -20 })
}

describe('race effects', () => {
  beforeEach(() => {
    racerTelemetry.reset()
    useGameStore.setState({ gameState: 'playing', raceSessionId: 901 })
  })

  it('reduces smoke density at lower quality without changing car motion', () => {
    const motion = slidingMotion()
    racerTelemetry.motion.player = motion
    const counts = ['low', 'medium', 'high'].map(id => {
      const { particles, view } = mountEffects(GRAPHICS_QUALITY[id].particleRate)
      triggerFrames(0.1, 1)
      const count = particles.instanceCount
      view.unmount()
      return count
    })
    expect(counts).toEqual([1, 3, 7])
    expect(motion).toEqual(slidingMotion())
  })

  it('draws nothing in clean driving, then smoke and rubber in a slide', () => {
    const { particles, skids, view } = mountEffects()
    const motion = createVehicleMotion()
    racerTelemetry.motion.player = motion
    triggerFrames(1 / 60, 30)
    expect(particles.instanceCount).toBe(0)
    expect(skids.drawRange.count).toBe(0)
    const uploads = () => [
      ...['place', 'tint', 'motion', 'cover'].map(name => particles.getAttribute(name).version),
      ...['position', 'wear'].map(name => skids.getAttribute(name).version),
    ]
    const before = uploads()

    Object.assign(motion, slidingMotion())
    for (let frame = 0; frame < 30; frame += 1) {
      motion.z -= 20 / 60
      triggerFrames(1 / 60)
    }
    expect(particles.instanceCount).toBeGreaterThan(5)
    expect(skids.drawRange.count).toBeGreaterThan(12)
    uploads().forEach((version, index) => expect(version).toBeGreaterThan(before[index]))
    expect(Math.max(...skids.getAttribute('wear').array)).toBeGreaterThan(0.5)
    view.unmount()
  })

  it('raises kerb dust under the wheel nearest the edge', () => {
    const { particles, view } = mountEffects()
    racerTelemetry.motion.player = Object.assign(createVehicleMotion(), {
      dust: 1, edgeSide: -1, speed: 20,
    })
    triggerFrames(1 / 60, 12)
    expect(particles.instanceCount).toBeGreaterThan(2)
    for (let index = 0; index < particles.instanceCount; index += 1) {
      expect(particles.getAttribute('place').getX(index)).toBeLessThan(0)
    }
    view.unmount()
  })

  it('keeps scrape sparks at the touching side as the car turns', () => {
    const { particles, view } = mountEffects()
    // Facing +x, the car's right side points to +z.
    racerTelemetry.motion.player = Object.assign(createVehicleMotion(), {
      scrape: 1, contactRight: 1, forwardX: 1, forwardZ: 0,
    })
    triggerFrames(1 / 60, 3)
    expect(particles.instanceCount).toBeGreaterThan(1)
    for (let index = 0; index < particles.instanceCount; index += 1) {
      expect(particles.getAttribute('place').getZ(index)).toBeGreaterThan(0.6)
      expect(particles.getAttribute('cover').getX(index)).toBe(0)
    }
    view.unmount()
  })

  it('freezes while paused and clears for a new race session', () => {
    const { particles, skids, view } = mountEffects()
    const motion = slidingMotion()
    racerTelemetry.motion.player = motion
    const drive = () => {
      for (let frame = 0; frame < 20; frame += 1) {
        motion.z -= 20 / 60
        triggerFrames(1 / 60)
      }
    }
    drive()
    const paused = [particles.instanceCount, skids.drawRange.count]
    useGameStore.setState({ gameState: 'paused' })
    drive()
    expect([particles.instanceCount, skids.drawRange.count]).toEqual(paused)

    useGameStore.setState({ gameState: 'countdown', raceSessionId: 902 })
    triggerFrames(1 / 60)
    expect([particles.instanceCount, skids.drawRange.count]).toEqual([0, 0])
    view.unmount()
  })

  it('turns queued impacts into sparks once', () => {
    const { particles, view } = mountEffects()
    racerTelemetry.motion.player = createVehicleMotion()
    // The first frame adopts the session and drops anything left from the last.
    triggerFrames(1 / 60)
    racerTelemetry.addImpact({ x: 0, z: 0 }, { vx: 20, vz: 0, speed: 20 })
    triggerFrames(1 / 60)
    const burst = particles.instanceCount
    expect(burst).toBeGreaterThan(8)
    expect(racerTelemetry.impacts).toHaveLength(0)
    triggerFrames(1 / 60)
    expect(particles.instanceCount).toBeLessThanOrEqual(burst)
    view.unmount()
  })

  it('bounds the impact queue and forgets removed racers', () => {
    const car = { vx: 0, vz: 0, speed: 9 }
    for (let index = 0; index < 4; index += 1) racerTelemetry.addImpact({ x: 0, z: 0 }, car)
    expect(racerTelemetry.impacts).toHaveLength(1)
    for (let index = 0; index < 40; index += 1) racerTelemetry.addImpact({ x: 0, z: 0 }, { ...car })
    expect(racerTelemetry.impacts.length).toBeLessThanOrEqual(16)
    racerTelemetry.motion.ai_1 = createVehicleMotion()
    racerTelemetry.remove('ai_1')
    expect(racerTelemetry.motion.ai_1).toBeUndefined()
  })

  it('disposes every buffer, texture and material it owns', () => {
    const disposals = [THREE.BufferGeometry, THREE.Material, THREE.Texture]
      .map(type => vi.spyOn(type.prototype, 'dispose'))
    const view = render(<RaceEffects track={track} />)
    const before = disposals.map(spy => spy.mock.calls.length)
    view.unmount()
    expect(disposals.map((spy, index) => spy.mock.calls.length - before[index])).toEqual([2, 2, 1])
    vi.restoreAllMocks()
  })
})

describe('Formula car driving feedback', () => {
  it('lights the brake glow with the motion signal and leaves ghosts without one', () => {
    useGameStore.setState({ gameState: 'playing' })
    const motion = createVehicleMotion()
    const view = render(<FormulaCar isPlayer motion={motion} />)
    const glow = view.container.querySelector('[name="formula-brake-glow"]')
    triggerFrames(1 / 60)
    expect(glow.visible).toBe(false)
    motion.brakeLight = true
    triggerFrames(1 / 60)
    expect(glow.visible).toBe(true)
    // Drawn at zero size on the grid only to compile its shader early.
    glow.scale = new THREE.Vector3(1, 1, 1)
    useGameStore.setState({ gameState: 'countdown' })
    triggerFrames(1 / 60)
    expect(glow.scale.x).toBe(0)
    useGameStore.setState({ gameState: 'playing' })
    triggerFrames(1 / 60)
    expect(glow.scale.x).toBe(1)

    const disposed = vi.spyOn(THREE.Material.prototype, 'dispose')
    const rival = render(<FormulaCar motion={createVehicleMotion()} />)
    const glowDisposals = () => disposed.mock.contexts
      .filter(material => material.name === 'formula-brake-glow-material').length
    view.unmount()
    expect(glowDisposals()).toBe(0)
    rival.unmount()
    expect(glowDisposals()).toBe(1)
    vi.restoreAllMocks()

    const ghost = render(<FormulaCar detail="low" ghost />)
    expect(ghost.container.querySelector('[name="formula-brake-glow"]')).toBeNull()
    ghost.unmount()
  })

  it('steers only the front wheels', () => {
    useGameStore.setState({ gameState: 'playing' })
    const motion = Object.assign(createVehicleMotion(), { steeringInput: 1 })
    const view = render(<FormulaCar isPlayer motion={motion} />)
    const wheels = [0, 1, 2, 3].map(index => {
      const wheel = view.container.querySelector(`[name="formula-wheel-${index}"]`)
      wheel.rotation = new THREE.Euler()
      return wheel
    })
    triggerFrames(1 / 60, 60)
    expect(wheels[0].rotation.y).toBeCloseTo(0.36, 2)
    expect(wheels[1].rotation.y).toBeCloseTo(0.36, 2)
    expect(wheels[0].rotation.order).toBe('YXZ')
    expect(wheels[2].rotation.y).toBe(0)
    expect(wheels[3].rotation.y).toBe(0)
    view.unmount()
  })
})
