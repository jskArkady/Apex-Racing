import { describe, expect, it } from 'vitest'
import {
  calculateTyreSlip,
  createVehicleMotion,
  getSteeringAngle,
  recordVehicleContact,
  refreshVehicleContact,
  resetVehicleMotion,
  setVehicleCommand,
  updateVehicleMotion,
} from './vehicleMotion'
import { VEHICLE_DYNAMICS } from './vehicleDynamics'

const FORWARD = { x: 0, z: -1 }
const slip = overrides => calculateTyreSlip({
  speed: 30, forwardSpeed: 30, lateralSpeed: 0, engineForce: 0, brakingForce: 0, ...overrides,
})

describe('vehicle motion effects', () => {
  it('stays quiet in clean driving and rises with slides, lock-ups and launches', () => {
    expect(slip()).toBe(0)
    expect(slip({ engineForce: 18000 })).toBe(0)
    expect(slip({ lateralSpeed: 1 })).toBe(0)
    expect(slip({ lateralSpeed: -4 })).toBeCloseTo(slip({ lateralSpeed: 4 }))
    expect(slip({ lateralSpeed: 5 })).toBe(1)

    const emergency = slip({ brakingForce: VEHICLE_DYNAMICS.emergencyBrakingForce })
    const normal = slip({ brakingForce: VEHICLE_DYNAMICS.highSpeedBrakingForce })
    expect(emergency).toBe(1)
    expect(normal).toBeGreaterThan(0.2)
    expect(normal).toBeLessThan(0.6)

    expect(slip({ speed: 2, forwardSpeed: 2, engineForce: 12000 })).toBeGreaterThan(0.5)
    // Pushing against a wall must not smoke forever.
    expect(slip({ speed: 0.1, forwardSpeed: 0.1, engineForce: 12000 })).toBe(0)
    expect(slip({ speed: 4, forwardSpeed: -4, engineForce: -9000 })).toBe(0)
  })

  it('separates sideways travel from the heading', () => {
    const motion = createVehicleMotion()
    updateVehicleMotion(motion, { x: 1, y: 2, z: 3 }, { x: 0, z: -40 }, FORWARD, 1 / 60)
    expect(motion).toMatchObject({ x: 1, y: 2, z: 3, speed: 40, slip: 0 })
    updateVehicleMotion(motion, { x: 1, y: 2, z: 3 }, { x: 5, z: -40 }, FORWARD, 1 / 60)
    expect(motion.slip).toBe(1)
  })

  it('holds the brake lamp through a short pedal gap', () => {
    const motion = createVehicleMotion()
    const step = (force, delta) => {
      setVehicleCommand(motion, 0, 0, force)
      return updateVehicleMotion(motion, FORWARD, { x: 0, z: -20 }, FORWARD, delta).brakeLight
    }
    expect(step(0, 0.02)).toBe(false)
    expect(step(400, 0.02)).toBe(false)
    expect(step(18000, 0.02)).toBe(true)
    expect(step(0, 0.05)).toBe(true)
    expect(step(0, 0.2)).toBe(false)
  })

  it('raises kerb dust near the edge and scrapes only while touching', () => {
    const motion = createVehicleMotion()
    const update = (clearance, touching, speed = 30) => updateVehicleMotion(
      motion, FORWARD, { x: 0, z: -speed }, FORWARD, 1 / 60, clearance, { x: -3, z: 0 }, touching,
    )
    expect(update(6, false)).toMatchObject({ dust: 0, scrape: 0 })
    expect(update(0.4, true).dust).toBeGreaterThan(0.5)
    expect(motion.scrape).toBe(1)
    expect(motion.edgeSide).toBe(-1)
    expect(update(0.4, true, 0)).toMatchObject({ dust: 0, scrape: 0 })
  })

  it('stores the contact relative to the car and ignores missing manifolds', () => {
    const motion = createVehicleMotion()
    const manifold = {
      numSolverContacts: () => 1,
      solverContactPoint: () => ({ x: 11, y: 0.4, z: 18 }),
    }
    expect(recordVehicleContact(motion, { x: 10, y: 0, z: 20 }, manifold)).toMatchObject({ x: 11 })
    expect(motion).toMatchObject({ contactRight: 1, contactForward: 2 })
    expect(recordVehicleContact(motion, { x: 0, z: 0 }, undefined)).toBeNull()
    expect(recordVehicleContact(motion, { x: 0, z: 0 }, { numSolverContacts: () => 0 })).toBeNull()
    expect(recordVehicleContact(motion, undefined, manifold)).toBeNull()
    expect(motion).toMatchObject({ contactRight: 1, contactForward: 2 })
    expect(resetVehicleMotion(motion)).toEqual(createVehicleMotion())
  })

  it('follows the live contact during a slide and prefers the first held body', () => {
    const motion = createVehicleMotion()
    const chassis = {}
    const colliders = { 4: { x: 1.2 }, 9: { x: -1.2 } }
    const body = { collider: () => chassis, translation: () => ({ x: 0, y: 0, z: 0 }) }
    const world = {
      getCollider: handle => colliders[handle],
      contactPair: (own, other, visit) => {
        expect(own).toBe(chassis)
        visit({ numSolverContacts: () => 0 })
        visit({ numSolverContacts: () => 1, solverContactPoint: () => ({ x: other.x, y: 0, z: 0 }) })
      },
    }
    refreshVehicleContact(motion, body, new Set([4, 9]), world)
    expect(motion.contactRight).toBeCloseTo(1.2)
    refreshVehicleContact(motion, body, new Set([77, 9]), world)
    expect(motion.contactRight).toBeCloseTo(-1.2)
    refreshVehicleContact(motion, body, new Set(), world)
    refreshVehicleContact(motion, body, new Set([4]), { timestep: 1 / 60 })
    expect(motion.contactRight).toBeCloseTo(-1.2)
  })

  it('steers further at low speed and keeps left positive', () => {
    expect(getSteeringAngle({ speed: 2, steeringInput: 1 })).toBeCloseTo(0.36)
    expect(getSteeringAngle({ speed: 55, steeringInput: 1 })).toBeCloseTo(0.12)
    expect(getSteeringAngle({ speed: 20, steeringInput: -1 })).toBeLessThan(0)
    expect(getSteeringAngle({ speed: 20, steeringInput: 0 })).toBeCloseTo(0)
  })
})
