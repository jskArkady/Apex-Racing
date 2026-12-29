import { isTrackId } from './trackData'

export const PERSONAL_BEST_STORAGE_KEY = 'apex-racing:personal-bests:v1'

export const sanitizePersonalBests = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([trackId, time]) => (
      isTrackId(trackId)
      && Number.isFinite(time)
      && time > 0
      && time < 24 * 60 * 60
    ))
  )
}

export const loadPersonalBests = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {}
    return sanitizePersonalBests(JSON.parse(
      window.localStorage.getItem(PERSONAL_BEST_STORAGE_KEY) ?? '{}'
    ))
  } catch {
    return {}
  }
}

export const savePersonalBests = (personalBests) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(
      PERSONAL_BEST_STORAGE_KEY,
      JSON.stringify(sanitizePersonalBests(personalBests))
    )
  } catch {
    // Storage can be unavailable in privacy mode. Race completion must remain
    // functional even when persistence is denied.
  }
}

export const updatePersonalBest = (personalBests, trackId, lapTime) => {
  const safeBests = sanitizePersonalBests(personalBests)
  if (!isTrackId(trackId) || !Number.isFinite(lapTime) || lapTime <= 0) {
    return safeBests
  }
  const currentBest = safeBests[trackId]
  if (Number.isFinite(currentBest) && currentBest <= lapTime) return safeBests
  return { ...safeBests, [trackId]: lapTime }
}

export const getPersonalBest = (personalBests, trackId) => {
  const value = personalBests?.[trackId]
  return Number.isFinite(value) && value > 0 ? value : 0
}
