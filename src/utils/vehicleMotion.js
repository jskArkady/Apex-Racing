import { VEHICLE_DYNAMICS } from './vehicleDynamics'

const BRAKE_LIGHT_MIN_FORCE = 1500
// AI speed control taps the pedal around its target; hold the lamp briefly so
// that reads as one application instead of a flicker.
const BRAKE_LIGHT_HOLD_SECONDS = 0.14
const LAUNCH_SPEED = 10
const EDGE_DUST_WIDTH = 1.7

const ramp = (value, start, end) => Math.max(0, Math.min(1, (value - start) / (end - start)))

// Presentation-only state derived from the controllers. Nothing here feeds
// back into physics, timing or AI decisions.
export function createVehicleMotion() {
  return resetVehicleMotion({})
}

export function resetVehicleMotion(motion) {
  motion.x = 0
  motion.y = 0
  motion.z = 0
  motion.vx = 0
  motion.vz = 0
  motion.forwardX = 0
  motion.forwardZ = -1
  motion.speed = 0
  motion.steeringInput = 0
  motion.engineForce = 0
  motion.brakingForce = 0
  motion.brakeHold = 0
  motion.brakeLight = false
  motion.slip = 0
  motion.dust = 0
  // -1 when the nearest road edge is on the car's left, 1 on its right.
  motion.edgeSide = 0
  motion.scrape = 0
  // Last body contact in the car's own axes, so it turns with the car.
  motion.contactRight = 0
  motion.contactForward = 0
  return motion
}

export function setVehicleCommand(motion, steeringInput, engineForce, brakingForce) {
  motion.steeringInput = steeringInput
  motion.engineForce = engineForce
  motion.brakingForce = brakingForce
}

// How visibly the tyres are working: sideways slide, near-locked braking, or
// wheelspin while pulling away.
export function calculateTyreSlip({ speed, forwardSpeed, lateralSpeed, engineForce, brakingForce }) {
  const slide = ramp(Math.abs(lateralSpeed), 1.4, 5)
  const lockup = ramp(brakingForce / VEHICLE_DYNAMICS.emergencyBrakingForce, 0.65, 1)
    * ramp(speed, 6, 24)
  const wheelspin = engineForce > 0 && forwardSpeed > 0.4
    ? 0.9 * (1 - ramp(forwardSpeed, 0, LAUNCH_SPEED))
    : 0
  return Math.max(slide, lockup, wheelspin)
}

export function updateVehicleMotion(
  motion,
  position,
  velocity,
  forward,
  delta,
  edgeClearance = Infinity,
  outward = null,
  touching = false,
) {
  const { x: forwardX, z: forwardZ } = forward
  motion.x = position.x
  motion.y = position.y
  motion.z = position.z
  motion.vx = velocity.x
  motion.vz = velocity.z
  motion.forwardX = forwardX
  motion.forwardZ = forwardZ
  motion.speed = Math.hypot(velocity.x, velocity.z)
  motion.slip = calculateTyreSlip({
    speed: motion.speed,
    forwardSpeed: velocity.x * forwardX + velocity.z * forwardZ,
    lateralSpeed: velocity.x * -forwardZ + velocity.z * forwardX,
    engineForce: motion.engineForce,
    brakingForce: motion.brakingForce,
  })
  motion.dust = ramp(EDGE_DUST_WIDTH - edgeClearance, 0, EDGE_DUST_WIDTH)
    * ramp(motion.speed, 6, 30)
  motion.edgeSide = outward
    ? Math.sign(outward.x * -forwardZ + outward.z * forwardX)
    : 0
  motion.scrape = touching ? ramp(motion.speed, 5, 28) : 0
  motion.brakeHold = motion.brakingForce > BRAKE_LIGHT_MIN_FORCE
    ? BRAKE_LIGHT_HOLD_SECONDS
    : Math.max(0, motion.brakeHold - delta)
  motion.brakeLight = motion.brakeHold > 0
  return motion
}

// Remembers where the bodywork is touching so scraping throws sparks from there.
export function recordVehicleContact(motion, position, manifold) {
  if (!position) return null
  const point = manifold?.numSolverContacts?.() > 0 ? manifold.solverContactPoint(0) : null
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return null
  const x = point.x - position.x
  const z = point.z - position.z
  motion.contactRight = x * -motion.forwardZ + z * motion.forwardX
  motion.contactForward = x * motion.forwardX + z * motion.forwardZ
  return point
}

// The whole barrier is one collider, so a long slide reports a single "enter".
// Re-read the live contact while it lasts; this only queries the solver.
export function refreshVehicleContact(motion, body, heldHandles, world) {
  if (heldHandles.size === 0 || !world?.contactPair || !body?.collider) return
  const chassis = body.collider(0)
  for (const handle of heldHandles) {
    const other = world.getCollider(handle)
    let point = null
    if (chassis && other) {
      world.contactPair(chassis, other, (manifold) => {
        point ??= recordVehicleContact(motion, body.translation(), manifold)
      })
    }
    if (point) return
  }
}

// Front wheels turn further at parking speed than at 200 km/h.
export function getSteeringAngle({ speed, steeringInput }) {
  return steeringInput * (0.36 - 0.24 * ramp(speed, 5, 45))
}
