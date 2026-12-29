import { afterEach, describe, expect, it, vi } from 'vitest'
import { PREFERENCES_STORAGE_KEY } from './gameStore'

const reloadStore = async () => {
  vi.resetModules()
  return (await import('./gameStore')).useGameStore
}

const defaults = {
  settings: { audio: 50, graphics: 'high' },
  raceOptions: { laps: 1, difficulty: 'hard' },
  ghostEnabled: true,
}

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

describe('player preferences', () => {
  it('restores only the selected preferences and applies them on the next start', async () => {
    const store = await reloadStore()
    expect(store.getState()).toMatchObject(defaults)
    store.getState().updateSettings({ graphics: 'medium' })
    store.getState().updateSettings({ audio: 0 })
    store.getState().updateRaceOptions({ laps: 5, difficulty: 'easy' })
    store.getState().setGhostEnabled(false)
    store.getState().startChampionship()

    const selected = {
      settings: { audio: 0, graphics: 'medium' },
      raceOptions: { laps: 5, difficulty: 'easy' },
      ghostEnabled: false,
    }
    expect(JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY))).toEqual(selected)
    const fresh = await reloadStore()
    expect(fresh.getState()).toMatchObject({
      ...selected, gameState: 'menu', championship: null, raceSessionId: 0, countdown: 3, maxLaps: 1,
    })
    fresh.getState().startGame('time_trial')
    expect(fresh.getState()).toMatchObject({ ...selected, raceSessionId: 1, countdown: 3, maxLaps: 5 })
    fresh.getState().returnToMenu()
    expect(fresh.getState()).toMatchObject({
      ...selected, gameState: 'menu', raceSessionId: 2, countdown: 0, maxLaps: 5,
    })
  })

  it('falls back per field and ignores race state or unknown settings in storage', async () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify({
      settings: { audio: null, graphics: 'low', extra: 1 },
      raceOptions: { laps: 3, difficulty: 'constructor' },
      ghostEnabled: 'false',
      gameState: 'playing',
      championship: { round: 1 },
    }))
    const store = await reloadStore()
    expect(store.getState().settings).toEqual({ audio: 50, graphics: 'low' })
    expect(store.getState()).toMatchObject({
      raceOptions: { laps: 3, difficulty: 'hard' },
      ghostEnabled: true, gameState: 'menu', championship: null,
    })
  })

  it.each(['{', 'null', '{"settings":{"graphics":"__proto__"},"raceOptions":{"laps":2}}'])(
    'recovers from malformed data %s', async data => {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, data)
      const store = await reloadStore()
      expect(store.getState()).toMatchObject(defaults)
    },
  )

  it.each(['denied', 'full'])('supports in-memory changes with %s storage', async failure => {
    if (failure === 'denied') {
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
        throw new DOMException('Storage access denied', 'SecurityError')
      })
    } else {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Storage full', 'QuotaExceededError')
      })
    }
    const store = await reloadStore()
    expect(store.getState()).toMatchObject(defaults)
    store.getState().updateSettings({ audio: 65, graphics: 'low' })
    store.getState().updateRaceOptions({ laps: 3, difficulty: 'normal' })
    store.getState().setGhostEnabled(false)
    store.getState().startGame()
    expect(store.getState()).toMatchObject({
      settings: { audio: 65, graphics: 'low' },
      raceOptions: { laps: 3, difficulty: 'normal' },
      ghostEnabled: false, gameState: 'countdown', maxLaps: 3,
    })
  })

  it('writes only on actual preference changes, never on telemetry updates', async () => {
    const store = await reloadStore()
    const write = vi.spyOn(Storage.prototype, 'setItem')
    store.getState().updateSettings({ graphics: 'low' })
    store.getState().updateSettings({ graphics: 'low' })
    store.getState().updateSettings({ graphics: 'ultra' })
    store.getState().updateRaceOptions({ laps: 2 })
    store.getState().setGhostEnabled(true)
    store.getState().startGame()
    store.setState({ gameState: 'playing' })
    store.getState().updateRaceOptions({ laps: 5 })
    store.getState().updateRaceFrame(1 / 60, 90, 2000, 2)
    expect(write).toHaveBeenCalledTimes(1)
    expect(store.getState().settings.graphics).toBe('low')
  })
})
