import { useLayoutEffect, useState } from 'react'
import { TriMeshFlags } from '@dimforge/rapier3d-compat'
import { getTrackPreset } from '../utils/trackData'
import { getFloodlightPositions, getHarbourTunnelLightingLayout, ROAD_WIDTH } from './trackGeometry'
import { createTrackGeometries } from './track/assets/geometries.js'
import { createTrackTextures } from './track/assets/textures.js'
import { createTrackMaterials } from './track/assets/materials.js'

export { createSurfaceTexture, createSurfaceWearOpacityTexture } from './track/assets/textures.js'

export function createTrackTrimeshArgs(geometry) {
  const positions = geometry?.getAttribute?.('position')?.array
  const sourceIndices = geometry?.getIndex?.()?.array
  if (!(positions instanceof Float32Array) || !sourceIndices) {
    throw new TypeError('Track collider geometry must provide indexed Float32 positions')
  }
  return [
    positions,
    Uint32Array.from(sourceIndices),
    TriMeshFlags.FIX_INTERNAL_EDGES,
  ]
}

export default function useTrackAssets({ track }) {
  const activeTrack = track ?? getTrackPreset()
  const { curve, venue } = activeTrack
  const roadWidth = activeTrack.roadWidth ?? ROAD_WIDTH
  const [current, setCurrent] = useState(null)

  // Allocate on commit. StrictMode can discard a render and replay the effect;
  // each setup must own a fresh set until its matching cleanup.
  useLayoutEffect(() => {
    const geometries = createTrackGeometries(activeTrack, roadWidth)
    const textures = createTrackTextures(venue)
    const materials = createTrackMaterials(activeTrack, textures, geometries)
    const assets = {
      ...geometries,
      ...textures,
      ...materials,
      roadColliderArgs: createTrackTrimeshArgs(geometries.roadColliderGeometry),
      barrierColliderArgs: createTrackTrimeshArgs(geometries.barrierGeometry),
      floodlights: getFloodlightPositions(curve, venue, roadWidth),
      tunnelLights: venue === 'harbour'
        ? getHarbourTunnelLightingLayout(curve, roadWidth).lights
        : [],
    }
    setCurrent({ track: activeTrack, assets })

    // Maps on materials borrow the textures owned by this track.
    return () => {
      for (const group of [geometries, textures, materials]) {
        for (const resource of Object.values(group)) resource?.dispose()
      }
    }
  }, [activeTrack, curve, venue, roadWidth])

  return current?.track === activeTrack ? current.assets : null
}
