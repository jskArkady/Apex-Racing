import { useEffect } from 'react'
import { getTrackPreset } from '../utils/trackData'
import useTrackAssets from './useTrackAssets'
import TrackSurface from './TrackSurface'
import TrackScenery from './TrackScenery'
export { createTrackTrimeshArgs } from './useTrackAssets'

export default function Track({ track, onReady }) {
  const activeTrack = track ?? getTrackPreset()
  const assets = useTrackAssets({ track: activeTrack })

  // Start the countdown only once the road and barrier colliders have mounted
  // inside Physics. A track change must clear readiness until the new commit.
  useEffect(() => {
    if (!assets || !onReady) return
    onReady(true)
    return () => onReady(false)
  }, [assets, onReady])

  if (!assets) return null
  return <group>
    <TrackSurface track={activeTrack} assets={assets} />
    <TrackScenery assets={assets} />
  </group>
}
