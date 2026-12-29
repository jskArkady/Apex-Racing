import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import apexSkyPanoramaUrl from '../assets/textures/apex-night-sky-panorama-1024.webp'
import harbourSkyPanoramaUrl from '../assets/textures/harbour-day-sky-panorama-1024.webp'
import silverstoneSkyPanoramaUrl from '../assets/textures/silverstone-day-sky-panorama-1024.webp'
import templeSkyPanoramaUrl from '../assets/textures/temple-day-sky-panorama-1024.webp'

const SKY_PANORAMA_BY_VENUE = Object.freeze({
  silverstone: silverstoneSkyPanoramaUrl,
  apex: apexSkyPanoramaUrl,
  harbour: harbourSkyPanoramaUrl,
  temple: templeSkyPanoramaUrl,
})

// The panoramas cover the dome plus a narrow band below the horizon, not a
// full equirectangular sphere. The visible backdrop and the reflection probe
// must share this mapping so highlights line up with the drawn sky.
export const SKY_DOME_THETA_LENGTH = Math.PI / 2 + 0.12

export function createSkyDomeGeometry(radius) {
  return new THREE.SphereGeometry(
    radius,
    40,
    14,
    0,
    Math.PI * 2,
    0,
    SKY_DOME_THETA_LENGTH,
  )
}

export function loadSkyPanorama(venue = 'apex') {
  const url = SKY_PANORAMA_BY_VENUE[venue] ?? SKY_PANORAMA_BY_VENUE.apex
  const panorama = new THREE.TextureLoader().load(url)
  panorama.name = `generated-${venue}-sky-panorama`
  panorama.colorSpace = THREE.SRGBColorSpace
  panorama.wrapS = THREE.RepeatWrapping
  panorama.wrapT = THREE.ClampToEdgeWrapping
  panorama.minFilter = THREE.LinearMipmapLinearFilter
  panorama.magFilter = THREE.LinearFilter
  panorama.generateMipmaps = true
  panorama.anisotropy = 2
  return panorama
}

// The menu backdrop outlives individual races. A reflection probe borrows
// its texture, so returning to the menu must only dispose the probe target.
export function useSkyPanorama(venue, shared) {
  const texture = useMemo(() => shared ?? (venue ? loadSkyPanorama(venue) : null), [venue, shared])
  useEffect(() => {
    if (!shared && texture) return () => texture.dispose()
  }, [shared, texture])
  return texture
}
