import * as THREE from 'three'
import { calculateVehicleActuation, VEHICLE_DYNAMICS } from './vehicleDynamics'

// Each car keeps its own command between render frames and Rapier substeps.
export function createVehiclePhysics() {
  return {
    rotation: new THREE.Quaternion(),
    forward: new THREE.Vector3(),
    right: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    speed: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    command: { engineForce: 0, brakingForce: 0, steeringInput: 0, gripScale: 1 },
    actuation: {},
    driveImpulse: new THREE.Vector3(),
    lateralImpulse: new THREE.Vector3(),
    torques: [new THREE.Vector3(), new THREE.Vector3()],
    torqueIndex: 0,
    angularVelocity: new THREE.Vector3(),
  }
}

export function readVehicleKinematics(physics, rotation, linearVelocity) {
  const { forward, right, velocity } = physics
  physics.rotation.copy(rotation)
  forward.set(0, 0, -1).applyQuaternion(physics.rotation)
  // Pitch and roll after a collision must never direct thrust into the road.
  forward.y = 0
  if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1)
  else forward.normalize()
  right.set(-forward.z, 0, forward.x)
  velocity.copy(linearVelocity)
  physics.speed = Math.hypot(velocity.x, velocity.z)
  physics.forwardSpeed = velocity.dot(forward)
  physics.lateralSpeed = velocity.dot(right)
  return physics
}

export function calculateDriveImpulses(physics, body, timestep) {
  const { command } = physics
  command.forwardSpeed = physics.forwardSpeed
  command.lateralSpeed = physics.lateralSpeed
  command.mass = body.mass()
  command.delta = timestep || VEHICLE_DYNAMICS.physicsStep
  return calculateVehicleActuation(command, physics.actuation)
}

export function applyDriveImpulses(physics, body, collisionEscape = false) {
  const { actuation, forward, right, torques, torqueIndex } = physics
  body.applyImpulse(physics.driveImpulse.copy(forward).multiplyScalar(actuation.forwardImpulse), true)
  const torque = torques[torqueIndex].set(0, actuation.steeringImpulse, 0)
  physics.torqueIndex = 1 - torqueIndex
  body.applyTorqueImpulse(torque, true)
  body.applyImpulse(physics.lateralImpulse.copy(right).multiplyScalar(actuation.lateralImpulse), true)

  if (actuation.steeringForce === 0 || typeof body.setAngvel !== 'function') return
  const angular = typeof body.angvel === 'function' ? body.angvel() : null
  const yaw = angular?.y ?? 0
  const minimumYawRate = Math.sign(actuation.steeringForce) * (collisionEscape
    ? VEHICLE_DYNAMICS.collisionEscapeYawRate
    : 0.22 + actuation.steeringSpeedFactor * 0.28)
  if (Math.abs(yaw) < Math.abs(minimumYawRate)) {
    const blend = collisionEscape ? 1 : Math.min(10 * actuation.controlDelta, 1)
    physics.angularVelocity.set(
      angular?.x ?? 0,
      THREE.MathUtils.lerp(yaw, minimumYawRate, blend),
      angular?.z ?? 0,
    )
    body.setAngvel(physics.angularVelocity, true)
  }
}
