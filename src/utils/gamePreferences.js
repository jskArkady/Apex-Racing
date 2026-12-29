import { AI_DIFFICULTIES, DEFAULT_RACE_OPTIONS, LAP_OPTIONS } from './raceConfig'
import { GRAPHICS_QUALITY } from './graphicsQuality'

export const PREFERENCES_STORAGE_KEY = 'apex-racing:preferences:v1'

export const normalizeSettings = (settings, fallback = { audio: 50, graphics: 'high' }) => ({
  audio: Number.isFinite(settings?.audio)
    ? Math.max(0, Math.min(100, settings.audio)) : fallback.audio,
  graphics: typeof settings?.graphics === 'string' && Object.hasOwn(GRAPHICS_QUALITY, settings.graphics)
    ? settings.graphics : fallback.graphics,
})

export const normalizeRaceOptions = (options, fallback = DEFAULT_RACE_OPTIONS) => ({
  laps: LAP_OPTIONS.includes(options?.laps) ? options.laps : fallback.laps,
  difficulty: typeof options?.difficulty === 'string' && Object.hasOwn(AI_DIFFICULTIES, options.difficulty)
    ? options.difficulty : fallback.difficulty,
})

export const loadPreferences = () => {
  let stored
  try {
    stored = JSON.parse(window.localStorage.getItem(PREFERENCES_STORAGE_KEY))
  } catch {
    // Malformed or inaccessible storage should still allow a fresh game.
  }
  return {
    settings: normalizeSettings(stored?.settings),
    raceOptions: normalizeRaceOptions(stored?.raceOptions),
    ghostEnabled: typeof stored?.ghostEnabled === 'boolean' ? stored.ghostEnabled : true,
  }
}

// Only explicit menu changes persist. Race-frame updates never touch storage.
export const savePreferences = (state, {
  settings = state.settings,
  raceOptions = state.raceOptions,
  ghostEnabled = state.ghostEnabled,
}) => {
  if (settings.audio === state.settings.audio && settings.graphics === state.settings.graphics
    && raceOptions.laps === state.raceOptions.laps && raceOptions.difficulty === state.raceOptions.difficulty
    && ghostEnabled === state.ghostEnabled) return state

  const preferences = { settings, raceOptions, ghostEnabled }
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // Keep preferences in memory when storage is denied or full.
  }
  return preferences
}
