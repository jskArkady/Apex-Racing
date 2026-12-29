import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import { useGameStore } from '../store/gameStore'
import { activeBodies, triggerFixedPhysicsSteps } from './setup'

// The default test keyboard reads window.mockKeys, bypassing native event
// propagation and Drei's behavior when a window loses the keyup event.
vi.unmock('@react-three/drei')

const space = { key: ' ', code: 'Space' }
const throttle = { key: 'w', code: 'KeyW' }
const step = () => act(() => { triggerFixedPhysicsSteps(1 / 60) })
const speed = () => {
  const { x, z } = Array.from(activeBodies).find(body => body.name === 'player').linvel()
  return Math.hypot(x, z)
}

beforeEach(() => {
  useGameStore.getState().returnToMenu()
  useGameStore.getState().startGame('time_trial')
  useGameStore.setState({ gameState: 'playing', countdown: 0 })
  render(<App />)
})

afterEach(() => {
  Reflect.deleteProperty(document, 'hidden')
})

it.each(['blur', 'visibilitychange', 'webglcontextlost'])('releases held throttle on %s without a keyup', event => {
  fireEvent.keyDown(window, throttle)
  step()
  const initialSpeed = speed()
  expect(initialSpeed).toBeGreaterThan(0)

  if (event === 'blur') {
    fireEvent.blur(window)
    fireEvent.focus(window)
  } else if (event === 'visibilitychange') {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    fireEvent(document, new Event('visibilitychange'))
    Reflect.deleteProperty(document, 'hidden')
    fireEvent(document, new Event('visibilitychange'))
  } else {
    const canvas = screen.getByTestId('r3f-canvas')
    fireEvent(canvas, new Event('webglcontextlost', { cancelable: true }))
    fireEvent(canvas, new Event('webglcontextrestored'))
  }
  expect(useGameStore.getState().gameState).toBe('paused')
  fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
  step()
  expect(speed()).toBe(initialSpeed)

  fireEvent.keyDown(window, throttle)
  step()
  expect(speed()).toBeGreaterThan(initialSpeed)
})

it('keeps Space on a focused accelerator separate from the global brake', () => {
  const accelerator = screen.getByRole('button', { name: 'Accelerate' })
  accelerator.focus()
  fireEvent.keyDown(accelerator, space)
  fireEvent.keyDown(accelerator, { ...space, repeat: true })
  step()
  expect(speed()).toBeGreaterThan(0)
  fireEvent.keyUp(accelerator, space)
  expect(useGameStore.getState().touchControls.forward).toBe(false)

  accelerator.blur()
  fireEvent.keyDown(window, space)
  step()
  expect(speed()).toBe(0)
})
