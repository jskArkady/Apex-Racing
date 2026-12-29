import * as THREE from 'three'
import {
  getSurfaceWearStripBounds,
  INFIELD_ALBEDO_REPEAT,
  TRACK_SURFACE_WEAR_VARIANTS,
} from '../../trackGeometry.js'
import apexBarrierAtlasUrl from '../../../assets/textures/apex-night-barrier-atlas-1024.webp'
import apexCrowdPanelUrl from '../../../assets/textures/apex-night-crowd-panel-1024.webp'
import apexGantryDisplayUrl from '../../../assets/textures/apex-night-gantry-display-1024.webp'
import apexInfieldAlbedoUrl from '../../../assets/textures/apex-desert-infield-albedo-512.webp'
import apexPitLaneStaffSpriteAtlasUrl from '../../../assets/textures/apex-pit-lane-staff-sprite-atlas-1024.webp'
import apexPitGarageFacadeUrl from '../../../assets/textures/apex-night-pit-garage-facade-1024.webp'
import apexRaceControlFacadeAtlasUrl from '../../../assets/textures/apex-night-race-control-facade-atlas-1024.webp'
import apexRaceControlRoofSurfaceAtlasUrl from '../../../assets/textures/apex-race-control-roof-surface-atlas-1024.webp'
import apexMarshalWindowSurfaceAtlasUrl from '../../../assets/textures/apex-marshal-window-surface-atlas-1024.webp'
import apexTentCanopySurfaceAtlasUrl from '../../../assets/textures/apex-tent-canopy-surface-atlas-1024.webp'
import apexTowerRingSurfaceAtlasUrl from '../../../assets/textures/apex-tower-ring-surface-atlas-1024.webp'
import apexVenueFacadeAtlasUrl from '../../../assets/textures/apex-night-tower-hospitality-atlas-1024.webp'
import grandstandStructureAtlasUrl from '../../../assets/textures/grandstand-structure-surface-atlas-1024.webp'
import harbourCrowdPanelUrl from '../../../assets/textures/harbour-day-crowd-panel-1024.webp'
import harbourGantryDisplayUrl from '../../../assets/textures/harbour-day-gantry-display-1024.webp'
import harbourInfieldAlbedoUrl from '../../../assets/textures/harbour-hardscape-infield-albedo-1024.webp'
import harbourApartmentFacadeAtlasUrl from '../../../assets/textures/harbour-apartment-facade-atlas-1024.webp'
import harbourApartmentUpperSurfaceAtlasUrl from '../../../assets/textures/harbour-apartment-upper-surface-atlas-1024.webp'
import harbourBarrierAtlasUrl from '../../../assets/textures/harbour-day-barrier-atlas-1024.webp'
import harbourMarinaAtlasUrl from '../../../assets/textures/harbour-marina-quay-promenade-atlas-1024.webp'
import harbourOpenWaterRippleHeightUrl from '../../../assets/textures/harbour-open-water-ripple-height-1024.webp'
import harbourPitGarageFacadeUrl from '../../../assets/textures/harbour-day-pit-garage-facade-1024.webp'
import harbourRetainingWallAtlasUrl from '../../../assets/textures/harbour-day-retaining-wall-atlas-1024.webp'
import harbourSwimmingPoolAtlasUrl from '../../../assets/textures/harbour-swimming-pool-surface-atlas-1024.webp'
import harbourTunnelCeilingPortalAtlasUrl from '../../../assets/textures/harbour-tunnel-ceiling-portal-atlas-1024.webp'
import harbourTunnelWallAtlasUrl from '../../../assets/textures/harbour-tunnel-wall-atlas-1024.webp'
import harbourYachtFacadeAtlasUrl from '../../../assets/textures/harbour-yacht-facade-atlas-1024.webp'
import harbourYachtRigSurfaceAtlasUrl from '../../../assets/textures/harbour-yacht-rig-surface-atlas-1024.webp'
import harbourYachtUpperSurfaceAtlasUrl from '../../../assets/textures/harbour-yacht-upper-surface-atlas-1024.webp'
import silverstonePitGarageFacadeUrl from '../../../assets/textures/silverstone-day-pit-garage-facade-1024.webp'
import templeCrowdPanelUrl from '../../../assets/textures/temple-day-crowd-panel-1024.webp'
import templeBarrierAtlasUrl from '../../../assets/textures/temple-day-barrier-atlas-1024.webp'
import templeBankingTimingAtlasUrl from '../../../assets/textures/temple-day-banking-timing-atlas-1024.webp'
import templeGantryDisplayUrl from '../../../assets/textures/temple-day-gantry-display-1024.webp'
import templeInfieldAlbedoUrl from '../../../assets/textures/temple-turf-infield-albedo-512.webp'
import templePitGarageFacadeUrl from '../../../assets/textures/temple-day-pit-garage-facade-1024.webp'
import templeTreeSpriteAtlasUrl from '../../../assets/textures/temple-tree-sprite-atlas-1024.webp'
import pitComplexStructureAtlasUrl from '../../../assets/textures/pit-complex-structure-surface-atlas-1024.webp'
import sharedBarrierStructuralSurfaceAtlasUrl from '../../../assets/textures/shared-barrier-structural-surface-atlas-1024.webp'
import sharedBrakingDistanceBoardAtlasUrl from '../../../assets/textures/shared-braking-distance-board-atlas-1024.webp'
import sharedCatchFenceMeshTileUrl from '../../../assets/textures/shared-catch-fence-mesh-tile-1024.webp'
import sharedGantryStructureAtlasUrl from '../../../assets/textures/shared-gantry-structure-surface-atlas-1024.webp'
import sharedKerbSurfaceAtlasUrl from '../../../assets/textures/shared-kerb-surface-atlas-1024.webp'
import sharedPalmTreeSpriteAtlasUrl from '../../../assets/textures/shared-palm-tree-sprite-atlas-1024.webp'
import sharedPalmTrunkSurfaceAtlasUrl from '../../../assets/textures/shared-palm-trunk-surface-atlas-1024.webp'
import sharedTrackSurfaceWearAtlasUrl from '../../../assets/textures/shared-track-surface-wear-strip-atlas-1024.webp'
import sharedTrackLightingSignalAtlasUrl from '../../../assets/textures/shared-track-lighting-signal-atlas-1024.webp'
import sharedTracksideOperationsAtlasUrl from '../../../assets/textures/shared-trackside-operations-atlas-1024.webp'
import sharedCircuitGlowTrimAtlasUrl from '../../../assets/textures/shared-circuit-glow-trim-atlas-1024.webp'
import asphaltAlbedoUrl from '../../../assets/textures/track-asphalt-albedo-512.webp'

const INFIELD_ALBEDO_BY_VENUE = Object.freeze({
  silverstone: templeInfieldAlbedoUrl,
  apex: apexInfieldAlbedoUrl,
  harbour: harbourInfieldAlbedoUrl,
  temple: templeInfieldAlbedoUrl,
})
const INFIELD_ALBEDO_TEXTURE_CONFIG_BY_VENUE = Object.freeze({
  silverstone: Object.freeze({ repeat: INFIELD_ALBEDO_REPEAT, anisotropy: 2 }),
  apex: Object.freeze({ repeat: INFIELD_ALBEDO_REPEAT, anisotropy: 2 }),
  harbour: Object.freeze({ repeat: 28, anisotropy: 4 }),
  temple: Object.freeze({ repeat: INFIELD_ALBEDO_REPEAT, anisotropy: 2 }),
})
const BARRIER_ATLAS_BY_VENUE = Object.freeze({
  silverstone: templeBarrierAtlasUrl,
  apex: apexBarrierAtlasUrl,
  harbour: harbourBarrierAtlasUrl,
  temple: templeBarrierAtlasUrl,
})
const CROWD_PANEL_BY_VENUE = Object.freeze({
  silverstone: templeCrowdPanelUrl,
  apex: apexCrowdPanelUrl,
  harbour: harbourCrowdPanelUrl,
  temple: templeCrowdPanelUrl,
})
const PIT_GARAGE_FACADE_BY_VENUE = Object.freeze({
  silverstone: silverstonePitGarageFacadeUrl,
  apex: apexPitGarageFacadeUrl,
  harbour: harbourPitGarageFacadeUrl,
  temple: templePitGarageFacadeUrl,
})
const GANTRY_DISPLAY_BY_VENUE = Object.freeze({
  silverstone: templeGantryDisplayUrl,
  apex: apexGantryDisplayUrl,
  harbour: harbourGantryDisplayUrl,
  temple: templeGantryDisplayUrl,
})

// Grain for the green (roughness) and luminance (bump) channels. `base` is the
// mean roughness multiplier; dry ground stays near one so lamps do not turn it
// into a wet mirror.
export function createSurfaceTexture(size, contrast = 0.35, base = 0.6) {
  const data = new Uint8Array(size * size * 4)
  let seed = 0x9e3779b9
  const wave = (position, cycles) => Math.sin(position / size * Math.PI * 2 * cycles)
  for (let index = 0; index < size * size; index += 1) {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    const grain = (seed >>> 24) / 255
    const x = index % size
    const y = Math.floor(index / size)
    // Whole cycles keep the broad variation continuous across tile borders.
    const mottling = (wave(x, 2) * wave(y, 1) + wave(x + y, 3) * 0.6) * 0.02
    const value = Math.round(THREE.MathUtils.clamp(
      base * 255 + (grain - 0.5) * 120 * contrast + mottling * 255,
      0,
      255,
    ))
    const offset = index * 4
    data[offset] = value
    data[offset + 1] = value
    data[offset + 2] = value
    data[offset + 3] = 255
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const WEAR_OPACITY_TEXELS_PER_STRIP = 64
// `u` spans the visible ribbon, so the guard band outside it stays transparent.
const smoothEdge = (u, feather) => (
  THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0.02, feather)
)
const WEAR_OPACITY_BY_VARIANT = Object.freeze({
  [TRACK_SURFACE_WEAR_VARIANTS.paint]: () => 1,
  [TRACK_SURFACE_WEAR_VARIANTS.shoulderAsphalt]: u => smoothEdge(u, 0.45) * 0.6,
  [TRACK_SURFACE_WEAR_VARIANTS.rubberDeposit]: u => smoothEdge(u, 0.5) * 0.72,
  [TRACK_SURFACE_WEAR_VARIANTS.runoffCoating]: () => 1,
})

// Opacity across the four wear-atlas strips. Paint and coatings keep their hard
// edges; dust and rubber fade out so they read as stains on the asphalt.
export function createSurfaceWearOpacityTexture() {
  const stripCount = Object.keys(TRACK_SURFACE_WEAR_VARIANTS).length
  const width = stripCount * WEAR_OPACITY_TEXELS_PER_STRIP
  const data = new Uint8Array(width * 4)
  for (let x = 0; x < width; x += 1) {
    const strip = Math.floor(x / WEAR_OPACITY_TEXELS_PER_STRIP)
    const { minU, maxU } = getSurfaceWearStripBounds(strip)
    const u = ((x + 0.5) / width - minU) / (maxU - minU)
    data.fill(Math.round(WEAR_OPACITY_BY_VARIANT[strip](u) * 255), x * 4, x * 4 + 4)
  }
  const texture = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat)
  texture.name = 'track-surface-wear-opacity'
  texture.wrapS = THREE.ClampToEdgeWrapping
  texture.wrapT = THREE.RepeatWrapping
  // Mipmaps would average neighbouring strips and fade distant edge lines.
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

const REPEATING = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }

function loadTexture(url, name, {
  wrapS = THREE.ClampToEdgeWrapping,
  wrapT = THREE.ClampToEdgeWrapping,
  anisotropy = 4,
  colorSpace = THREE.SRGBColorSpace,
} = {}) {
  if (!url) return null
  const texture = new THREE.TextureLoader().load(url)
  texture.name = name
  texture.colorSpace = colorSpace
  texture.wrapS = wrapS
  texture.wrapT = wrapT
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = anisotropy
  return texture
}

function createInfieldTexture(venue) {
  const config = INFIELD_ALBEDO_TEXTURE_CONFIG_BY_VENUE[venue]
  if (!config) return null
  const texture = loadTexture(
    INFIELD_ALBEDO_BY_VENUE[venue],
    `generated-${venue}-infield-albedo`,
    { ...REPEATING, anisotropy: config.anisotropy },
  )
  texture.repeat.setScalar(config.repeat)
  return texture
}

function createWaterTexture() {
  const texture = loadTexture(
    harbourOpenWaterRippleHeightUrl,
    'generated-harbour-open-water-ripple-height',
    { ...REPEATING, colorSpace: THREE.NoColorSpace },
  )
  texture.repeat.set(4, 1)
  texture.offset.set(0.17, 0.29)
  return texture
}

function createApexTextures(venue) {
  const apex = venue === 'apex'
  return {
    apexVenueFacadeTexture: apex
      ? loadTexture(apexVenueFacadeAtlasUrl, 'generated-apex-venue-facade-atlas')
      : null,
    apexRaceControlFacadeTexture: apex
      ? loadTexture(apexRaceControlFacadeAtlasUrl, 'generated-apex-race-control-facade-atlas')
      : null,
    apexRaceControlRoofSurfaceTexture: apex
      ? loadTexture(apexRaceControlRoofSurfaceAtlasUrl, 'generated-apex-race-control-roof-surface-atlas')
      : null,
    apexMarshalWindowSurfaceTexture: apex
      ? loadTexture(apexMarshalWindowSurfaceAtlasUrl, 'generated-apex-marshal-window-surface-atlas')
      : null,
    apexPitStaffBillboardTexture: apex
      ? loadTexture(apexPitLaneStaffSpriteAtlasUrl, 'generated-apex-pit-lane-staff-sprite-atlas', { anisotropy: 2 })
      : null,
    apexTentCanopyTexture: apex
      ? loadTexture(apexTentCanopySurfaceAtlasUrl, 'generated-apex-tent-canopy-surface-atlas')
      : null,
    apexTowerRingSurfaceTexture: apex
      ? loadTexture(apexTowerRingSurfaceAtlasUrl, 'generated-apex-tower-ring-surface-atlas')
      : null,
  }
}

function createHarbourTextures(venue) {
  const harbour = venue === 'harbour'
  return {
    tunnelWallTexture: harbour
      ? loadTexture(harbourTunnelWallAtlasUrl, 'generated-harbour-tunnel-wall-atlas')
      : null,
    tunnelCeilingPortalTexture: harbour
      ? loadTexture(harbourTunnelCeilingPortalAtlasUrl, 'generated-harbour-tunnel-ceiling-portal-atlas')
      : null,
    buildingFacadeTexture: harbour
      ? loadTexture(harbourApartmentFacadeAtlasUrl, 'generated-harbour-apartment-facade-atlas')
      : null,
    apartmentUpperSurfaceTexture: harbour
      ? loadTexture(harbourApartmentUpperSurfaceAtlasUrl, 'generated-harbour-apartment-upper-surface-atlas')
      : null,
    retainingWallFacadeTexture: harbour
      ? loadTexture(harbourRetainingWallAtlasUrl, 'generated-harbour-retaining-wall-atlas')
      : null,
    marinaSurfaceTexture: harbour
      ? loadTexture(harbourMarinaAtlasUrl, 'generated-harbour-marina-surface-atlas')
      : null,
    swimmingPoolSurfaceTexture: harbour
      ? loadTexture(harbourSwimmingPoolAtlasUrl, 'generated-harbour-swimming-pool-surface-atlas')
      : null,
    openWaterRippleTexture: harbour ? createWaterTexture() : null,
    yachtFacadeTexture: harbour
      ? loadTexture(harbourYachtFacadeAtlasUrl, 'generated-harbour-yacht-facade-atlas')
      : null,
    yachtUpperSurfaceTexture: harbour
      ? loadTexture(harbourYachtUpperSurfaceAtlasUrl, 'generated-harbour-yacht-upper-surface-atlas')
      : null,
    yachtRigSurfaceTexture: harbour
      ? loadTexture(harbourYachtRigSurfaceAtlasUrl, 'generated-harbour-yacht-rig-surface-atlas')
      : null,
  }
}

export function createTrackTextures(venue) {
  const apex = venue === 'apex'
  const harbour = venue === 'harbour'
  const temple = venue === 'temple'
  const palms = apex || harbour
  const asphaltTexture = createSurfaceTexture(128, 0.5, 0.86)
  // A coarser tile than the albedo keeps the two repeats from lining up.
  asphaltTexture.repeat.set(0.3, 0.3)
  const terrainTexture = createSurfaceTexture(96, 0.5, 0.9)
  terrainTexture.repeat.set(70, 70)

  return {
    asphaltAlbedoTexture: loadTexture(asphaltAlbedoUrl, 'generated-track-asphalt-albedo', REPEATING),
    trackSurfaceWearTexture: loadTexture(
      sharedTrackSurfaceWearAtlasUrl,
      'generated-shared-track-surface-wear-strip-atlas',
      { wrapT: THREE.RepeatWrapping },
    ),
    infieldAlbedoTexture: createInfieldTexture(venue),
    harbourHairpinIslandTexture: harbour
      ? loadTexture(templeInfieldAlbedoUrl, 'generated-harbour-hairpin-island-turf', REPEATING)
      : null,
    templeGravelRunoffTexture: temple
      ? loadTexture(apexInfieldAlbedoUrl, 'generated-temple-gravel-runoff-albedo', REPEATING)
      : null,
    apexGravelRunoffTexture: apex
      ? loadTexture(apexInfieldAlbedoUrl, 'generated-apex-gravel-runoff-albedo', REPEATING)
      : null,
    barrierAtlasTexture: loadTexture(BARRIER_ATLAS_BY_VENUE[venue], `generated-${venue}-barrier-atlas`),
    barrierStructuralSurfaceTexture: loadTexture(
      sharedBarrierStructuralSurfaceAtlasUrl,
      'generated-shared-barrier-structural-surface-atlas',
    ),
    catchFenceTexture: loadTexture(
      sharedCatchFenceMeshTileUrl,
      'generated-shared-catch-fence-mesh-tile',
      { wrapS: THREE.RepeatWrapping },
    ),
    brakingBoardGraphicsTexture: loadTexture(
      sharedBrakingDistanceBoardAtlasUrl,
      'generated-shared-braking-distance-board-atlas',
    ),
    tracksideOperationsGraphicsTexture: loadTexture(
      sharedTracksideOperationsAtlasUrl,
      'generated-shared-trackside-operations-atlas',
    ),
    trackLightingGraphicsTexture: loadTexture(
      sharedTrackLightingSignalAtlasUrl,
      'generated-shared-track-lighting-signal-atlas',
    ),
    circuitGlowTrimTexture: loadTexture(
      sharedCircuitGlowTrimAtlasUrl,
      'generated-shared-circuit-glow-trim-atlas',
    ),
    kerbSurfaceTexture: loadTexture(sharedKerbSurfaceAtlasUrl, 'generated-shared-kerb-surface-atlas'),
    crowdPanelTexture: loadTexture(
      CROWD_PANEL_BY_VENUE[venue],
      `generated-${venue}-crowd-panel`,
      { anisotropy: 2 },
    ),
    grandstandStructureTexture: loadTexture(
      grandstandStructureAtlasUrl,
      'generated-grandstand-structure-surface-atlas',
    ),
    pitComplexStructureTexture: loadTexture(
      pitComplexStructureAtlasUrl,
      'generated-pit-complex-structure-surface-atlas',
    ),
    pitGarageFacadeTexture: loadTexture(
      PIT_GARAGE_FACADE_BY_VENUE[venue],
      `generated-${venue}-pit-garage-facade`,
      { anisotropy: 2 },
    ),
    gantryDisplayTexture: loadTexture(
      GANTRY_DISPLAY_BY_VENUE[venue],
      `generated-${venue}-gantry-display`,
      { anisotropy: 2 },
    ),
    gantryStructureSurfaceTexture: loadTexture(
      sharedGantryStructureAtlasUrl,
      'generated-shared-gantry-structure-surface-atlas',
    ),
    ...createApexTextures(venue),
    ...createHarbourTextures(venue),
    treeBillboardTexture: temple
      ? loadTexture(templeTreeSpriteAtlasUrl, 'generated-temple-tree-sprite-atlas', { anisotropy: 2 })
      : null,
    palmTreeBillboardTexture: palms
      ? loadTexture(sharedPalmTreeSpriteAtlasUrl, 'generated-shared-palm-tree-sprite-atlas', { anisotropy: 2 })
      : null,
    palmTrunkSurfaceTexture: palms
      ? loadTexture(sharedPalmTrunkSurfaceAtlasUrl, 'generated-shared-palm-trunk-surface-atlas')
      : null,
    templeVenueFacadeTexture: temple
      ? loadTexture(templeBankingTimingAtlasUrl, 'generated-temple-banking-timing-atlas')
      : null,
    asphaltTexture,
    trackSurfaceWearOpacityTexture: createSurfaceWearOpacityTexture(),
    terrainTexture,
  }
}
