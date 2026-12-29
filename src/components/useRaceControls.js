import { useCallback, useEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'

export const keyboardMap = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'left', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'right', keys: ['ArrowRight', 'KeyD'] },
  { name: 'brake', keys: ['Space'] },
  { name: 'reset', keys: ['KeyR'] },
  { name: 'pause', keys: ['Escape'] },
]

export function useRaceControls() {
  const canvasRef = useRef(null)
  const keyboardState = useRef({})
  const [contextLost, setContextLost] = useState(false)
  const pauseGame = useGameStore(state => state.pauseGame)
  const onKeyboardChange = useCallback((_, __, state) => {
    keyboardState.current = state
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const suspendDriving = () => {
      // A key released outside the window never reaches Drei's keyup listener.
      for (const { name, keys } of keyboardMap) {
        if (keyboardState.current[name]) {
          window.dispatchEvent(new KeyboardEvent('keyup', { key: keys[0], code: keys[0] }))
        }
      }
      pauseGame()
    }
    const handleVisibilityChange = () => {
      if (document.hidden) suspendDriving()
    }
    const handleContextLost = event => {
      event.preventDefault()
      suspendDriving()
      setContextLost(true)
    }
    const handleContextRestored = () => setContextLost(false)
    window.addEventListener('blur', suspendDriving)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    canvas?.addEventListener('webglcontextlost', handleContextLost)
    canvas?.addEventListener('webglcontextrestored', handleContextRestored)
    return () => {
      window.removeEventListener('blur', suspendDriving)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      canvas?.removeEventListener('webglcontextlost', handleContextLost)
      canvas?.removeEventListener('webglcontextrestored', handleContextRestored)
    }
  }, [pauseGame])

  useEffect(() => {
    if (contextLost) return
    const handleKeyDown = event => {
      if (event.key !== 'Escape' || event.repeat) return
      const state = useGameStore.getState()
      if (state.gameState === 'playing' || state.gameState === 'countdown') state.pauseGame()
      else if (state.gameState === 'paused') state.resumeGame()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [contextLost])

  return { canvasRef, onKeyboardChange, contextLost }
}
