import React from 'react'
import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import RaceScene from '../components/RaceScene'
import { useGameStore } from '../store/gameStore'
import { racerTelemetry } from '../utils/racerTelemetry'
import { getTrackPreset } from '../utils/trackData'
import { activeBodies, triggerFrames } from './setup'

const touch = (x, z) => ({ numSolverContacts: () => 1, solverContactPoint: () => ({ x, y: 0.4, z }) })
const bodyNamed = name => Array.from(activeBodies).find(body => body.name === name)

describe('driving effects wiring', () => {
  let view

  beforeEach(() => {
    act(() => {
      useGameStore.getState().returnToMenu()
      useGameStore.getState().startGame('single')
      useGameStore.setState({ gameState: 'playing', countdown: 0 })
    })
    view = render(<RaceScene track={getTrackPreset()} onReady={() => {}} />)
    return () => view.unmount()
  })

  it('publishes throttle, steering and braking for the player and every opponent', () => {
    window.mockKeys.forward = true
    window.mockKeys.left = true
    triggerFrames(1 / 60, 12)
    const { player } = racerTelemetry.motion
    expect(player.engineForce).toBeGreaterThan(0)
    expect(player.steeringInput).toBe(1)
    expect(player.slip).toBeGreaterThan(0)
    expect(player.brakeLight).toBe(false)
    for (const id of ['ai_1', 'ai_2', 'ai_3']) {
      expect(racerTelemetry.motion[id].speed).toBeGreaterThan(0)
      expect(racerTelemetry.motion[id].x).toBeCloseTo(racerTelemetry.positions[id].x)
    }

    window.mockKeys.brake = true
    triggerFrames(1 / 60, 2)
    expect(player.brakeLight).toBe(true)
    const glow = view.container.querySelector('[name="player-formula-car"] [name="formula-brake-glow"]')
    expect(glow.visible).toBe(true)
  })

  it('queues one impact per wall hit, however many triangles it touched', () => {
    triggerFrames(1 / 60, 2)
    racerTelemetry.impacts.length = 0
    const player = bodyNamed('player')
    const { x, z } = player.translation()
    player.triggerCollisionEnter({ manifold: { numSolverContacts: () => 0 } })
    player.triggerCollisionEnter({ manifold: touch(x + 1, z) })
    player.triggerCollisionEnter({ manifold: touch(x + 1, z) })
    expect(racerTelemetry.impacts).toHaveLength(1)
    player.setLinvel({ x: 0, y: 0, z: 30 })
    triggerFrames(1 / 60)
    expect(racerTelemetry.motion.player.scrape).toBeGreaterThan(0)
    player.triggerCollisionExit()
    triggerFrames(1 / 60)
    expect(racerTelemetry.motion.player.scrape).toBe(0)
  })

  it('reports a shared car contact once, at the speed of the faster car', () => {
    triggerFrames(1 / 60, 2)
    racerTelemetry.impacts.length = 0
    racerTelemetry.motion.player.speed = 0
    Object.assign(racerTelemetry.motion.ai_2, { speed: 30, vx: 30, vz: 0 })
    bodyNamed('player').triggerCollisionEnter({ name: 'ai_2', handle: 7, manifold: touch(0, 0) })
    bodyNamed('ai_2').triggerCollisionEnter({ name: 'player', handle: 8, manifold: touch(0, 0) })
    expect(racerTelemetry.impacts.map(({ speed }) => speed)).toEqual([30])

    racerTelemetry.impacts.length = 0
    bodyNamed('ai_1').triggerCollisionEnter({ name: 'ai_3', handle: 9, manifold: touch(0, 0) })
    bodyNamed('ai_3').triggerCollisionEnter({ name: 'ai_1', handle: 10, manifold: touch(0, 0) })
    expect(racerTelemetry.impacts).toHaveLength(1)
  })
})
