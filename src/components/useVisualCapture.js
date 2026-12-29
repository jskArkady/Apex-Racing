import { useEffect, useMemo } from 'react'
import { useGameStore } from '../store/gameStore'
import { parseVisualCaptureRequest } from '../utils/visualCapture'

export function useVisualCapture(gameState, selectedTrackId) {
  const request = useMemo(() => (
    import.meta.env.DEV && typeof window !== 'undefined'
      ? parseVisualCaptureRequest(window.location.search)
      : null
  ), [])

  useEffect(() => {
    if (!request) return undefined

    window.__racingVisualCapture = {
      ...request,
      status: 'booting',
    }
    document.documentElement.dataset.visualCapture = (
      `${request.trackId}:${request.view}`
    )

    const state = useGameStore.getState()
    if (state.gameState === 'menu') {
      state.selectTrack(request.trackId)
      useGameStore.getState().startGame(request.gameMode ?? 'time_trial')
      useGameStore.setState({ gameState: 'playing', countdown: 0 })
    }

    return () => {
      delete window.__racingVisualCapture
      delete document.documentElement.dataset.visualCapture
    }
  }, [request])

  useEffect(() => {
    if (!request) return

    window.__racingVisualCapture = {
      ...request,
      status: selectedTrackId === request.trackId
        ? gameState
        : 'switching-track',
    }
  }, [gameState, selectedTrackId, request])

  return request
}
