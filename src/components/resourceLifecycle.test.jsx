import React from 'react'
import { render, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import FormulaCar, { FORMULA_LIVERY_ATLASES } from './FormulaCar'
import SkyBackdrop from './SkyBackdrop'
import Track from './Track'
import useTrackAssets from './useTrackAssets'
import { getTrackPreset, TRACK_PRESETS } from '../utils/trackData'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('owned Three.js resource lifecycle', () => {
  it('retains all six tunnel lights and the full circuit floodlights', () => {
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    expect(view.container.querySelectorAll('[name^="harbour-tunnel-light-"]')).toHaveLength(6)
    view.rerender(<Track track={getTrackPreset('apex_gp')} />)
    expect(view.container.querySelectorAll('[name^="circuit-floodlight-"]').length).toBeGreaterThan(0)
  })

  it('keeps road textures isotropic and blends surface wear before other transparency', () => {
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('temple_speedway')} />)
    const wear = view.container.querySelector('[name="track-surface-wear"]')
    expect(Number(wear.getAttribute('renderorder'))).toBeLessThan(0)
    view.unmount()

    const road = materialDispose.mock.contexts.find(material => (
      material.map?.name === 'generated-track-asphalt-albedo'
    ))
    expect(road.map.repeat.toArray()).toEqual([1, 1])
    expect(road.roughnessMap.repeat.x).toBe(road.roughnessMap.repeat.y)
  })

  it('disposes every externally-created track geometry, material, and texture', () => {
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const geometryDisposalsBeforeUnmount = geometryDispose.mock.calls.length
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length

    view.unmount()

    expect(geometryDispose.mock.calls.length - geometryDisposalsBeforeUnmount).toBe(32)
    expect(materialDispose.mock.calls.length - materialDisposalsBeforeUnmount).toBe(32)
    expect(textureDispose.mock.calls.length - textureDisposalsBeforeUnmount).toBe(34)
  })

  it('keeps only the active circuit resources alive through switches and StrictMode remounts', () => {
    const loads = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const disposals = [THREE.BufferGeometry, THREE.Material, THREE.Texture]
      .map(type => vi.spyOn(type.prototype, 'dispose'))
    const owners = new Map()

    function checkLifetime(active) {
      const counts = new Map()
      for (const spy of disposals) {
        for (const resource of spy.mock.contexts) {
          counts.set(resource, (counts.get(resource) ?? 0) + 1)
        }
      }
      for (const [resource, { assets, label }] of owners) {
        expect(counts.get(resource) ?? 0, label).toBe(assets === active ? 0 : 1)
      }
      // StrictMode can create a temporary set which the consumer never sees.
      for (const { value: texture } of loads.mock.results) {
        if (!owners.has(texture)) expect(counts.get(texture), texture.name).toBe(1)
      }
    }

    function checkCircuit(view, track) {
      const assets = view.result.current
      expect(assets.roadGeometry.isBufferGeometry).toBe(true)
      expect(assets.roadMaterial.map).toBe(assets.asphaltAlbedoTexture)
      for (const [key, resource] of Object.entries(assets)) {
        if (!resource?.dispose) continue
        const label = `${track.id}.${key}`
        expect(owners.has(resource), label).toBe(false)
        owners.set(resource, { assets, label })
      }
      view.rerender({ track })
      expect(view.result.current).toBe(assets)
      checkLifetime(assets)
    }

    const [first, ...rest] = TRACK_PRESETS
    const mount = () => renderHook(useTrackAssets, {
      initialProps: { track: first },
      reactStrictMode: true,
    })
    const view = mount()
    checkCircuit(view, first)
    for (const track of rest) {
      view.rerender({ track })
      checkCircuit(view, track)
    }
    view.unmount()
    checkLifetime(null)

    const remounted = mount()
    checkCircuit(remounted, first)
    remounted.unmount()
    checkLifetime(null)
  })

  it.each([
    [
      'silverstone_gp',
      'temple-turf-infield-albedo-512.webp',
      'temple-day-barrier-atlas-1024.webp',
      'temple-day-crowd-panel-1024.webp',
      'grandstand-structure-surface-atlas-1024.webp',
      'pit-complex-structure-surface-atlas-1024.webp',
      'silverstone-day-pit-garage-facade-1024.webp',
      'temple-day-gantry-display-1024.webp',
      null, null, null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null, null, null,
    ],
    [
      'apex_gp',
      'apex-desert-infield-albedo-512.webp',
      'apex-night-barrier-atlas-1024.webp',
      'apex-night-crowd-panel-1024.webp',
      'grandstand-structure-surface-atlas-1024.webp',
      'pit-complex-structure-surface-atlas-1024.webp',
      'apex-night-pit-garage-facade-1024.webp',
      'apex-night-gantry-display-1024.webp',
      'apex-night-tower-hospitality-atlas-1024.webp',
      'apex-tower-ring-surface-atlas-1024.webp',
      'apex-pit-lane-staff-sprite-atlas-1024.webp',
      'apex-tent-canopy-surface-atlas-1024.webp',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      'shared-palm-tree-sprite-atlas-1024.webp',
      'shared-palm-trunk-surface-atlas-1024.webp',
      null,
      'apex-desert-infield-albedo-512.webp',
    ],
    [
      'harbour_street',
      'harbour-hardscape-infield-albedo-1024.webp',
      'harbour-day-barrier-atlas-1024.webp',
      'harbour-day-crowd-panel-1024.webp',
      'grandstand-structure-surface-atlas-1024.webp',
      'pit-complex-structure-surface-atlas-1024.webp',
      'harbour-day-pit-garage-facade-1024.webp',
      'harbour-day-gantry-display-1024.webp',
      null,
      null,
      null,
      null,
      null,
      'harbour-tunnel-wall-atlas-1024.webp',
      'harbour-tunnel-ceiling-portal-atlas-1024.webp',
      'harbour-apartment-facade-atlas-1024.webp',
      'harbour-apartment-upper-surface-atlas-1024.webp',
      'harbour-day-retaining-wall-atlas-1024.webp',
      'harbour-marina-quay-promenade-atlas-1024.webp',
      'harbour-swimming-pool-surface-atlas-1024.webp',
      'harbour-open-water-ripple-height-1024.webp',
      'harbour-yacht-facade-atlas-1024.webp',
      'harbour-yacht-upper-surface-atlas-1024.webp',
      'harbour-yacht-rig-surface-atlas-1024.webp',
      'shared-palm-tree-sprite-atlas-1024.webp',
      'shared-palm-trunk-surface-atlas-1024.webp',
      null,
      null,
    ],
    [
      'temple_speedway',
      'temple-turf-infield-albedo-512.webp',
      'temple-day-barrier-atlas-1024.webp',
      'temple-day-crowd-panel-1024.webp',
      'grandstand-structure-surface-atlas-1024.webp',
      'pit-complex-structure-surface-atlas-1024.webp',
      'temple-day-pit-garage-facade-1024.webp',
      'temple-day-gantry-display-1024.webp',
      null,
      null,
      null,
      null,
      'temple-day-banking-timing-atlas-1024.webp',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      'temple-tree-sprite-atlas-1024.webp',
      'apex-desert-infield-albedo-512.webp',
    ],
  ])('loads the shared road and venue-specific surface graphics for %s', (
    trackId,
    infieldFile,
    barrierAtlasFile,
    crowdPanelFile,
    grandstandStructureFile,
    pitComplexStructureFile,
    pitGarageFacadeFile,
    gantryDisplayFile,
    apexVenueFacadeFile,
    apexTowerRingSurfaceFile,
    apexPitStaffBillboardFile,
    apexTentCanopyFile,
    templeVenueFacadeFile,
    tunnelWallFile,
    tunnelCeilingPortalFile,
    buildingFacadeFile,
    apartmentUpperSurfaceFile,
    retainingWallFacadeFile,
    marinaSurfaceFile,
    swimmingPoolSurfaceFile,
    openWaterRippleFile,
    yachtFacadeFile,
    yachtUpperSurfaceFile,
    yachtRigSurfaceFile,
    palmTreeBillboardFile,
    palmTrunkSurfaceFile,
    treeBillboardFile,
    gravelRunoffFile,
  ) => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const view = render(<Track track={getTrackPreset(trackId)} />)

    expect(textureLoad).toHaveBeenCalledTimes(
      17
        + Number(Boolean(tunnelWallFile))
        + Number(Boolean(apexVenueFacadeFile))
        + Number(Boolean(apexVenueFacadeFile))
        + Number(Boolean(apexTowerRingSurfaceFile))
        + Number(Boolean(apexPitStaffBillboardFile))
        + Number(Boolean(apexTentCanopyFile))
        + Number(Boolean(templeVenueFacadeFile))
        + Number(Boolean(tunnelCeilingPortalFile))
        + Number(Boolean(buildingFacadeFile))
        + Number(Boolean(apartmentUpperSurfaceFile))
        + Number(Boolean(retainingWallFacadeFile))
        + Number(Boolean(marinaSurfaceFile))
        + Number(Boolean(swimmingPoolSurfaceFile))
        + Number(Boolean(openWaterRippleFile))
        + Number(Boolean(yachtFacadeFile))
        + Number(Boolean(yachtUpperSurfaceFile))
        + Number(Boolean(yachtRigSurfaceFile))
        + Number(Boolean(palmTreeBillboardFile))
        + Number(Boolean(palmTrunkSurfaceFile))
        + Number(Boolean(treeBillboardFile))
        + Number(Boolean(gravelRunoffFile))
        + Number(trackId === 'harbour_street')
        + Number(trackId === 'apex_gp')
        + Number(trackId === 'apex_gp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('track-asphalt-albedo-512.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-braking-distance-board-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-trackside-operations-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-track-lighting-signal-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-circuit-glow-trim-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-gantry-structure-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-kerb-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-track-surface-wear-strip-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-barrier-structural-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-catch-fence-mesh-tile-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(infieldFile))
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(barrierAtlasFile))
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(crowdPanelFile))
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(grandstandStructureFile),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(pitComplexStructureFile),
    )
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(pitGarageFacadeFile))
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(gantryDisplayFile))
    expect(view.container.querySelector('[name="track-barrier-graphics"]')).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-braking-distance-boards"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="trackside-operations-graphics"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-lighting-signal-graphics"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-grandstand-structure-surfaces"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-pit-complex-structure-surfaces"]'),
    ).toBeTruthy()
    expect(view.container.querySelector('[name="track-kerb-surfaces"]')).toBeTruthy()
    expect(view.container.querySelector('[name="track-surface-wear"]')).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-barrier-structural-surfaces"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-gantry-structure-surfaces"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-catch-fence-surfaces"]'),
    ).toBeTruthy()
    if (apexVenueFacadeFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(apexVenueFacadeFile),
      )
      expect(
        view.container.querySelector('[name="track-apex-venue-facades"]'),
      ).toBeTruthy()
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining('apex-night-race-control-facade-atlas-1024.webp'),
      )
      expect(
        view.container.querySelector('[name="track-apex-race-control-facades"]'),
      ).toBeTruthy()
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining('apex-race-control-roof-surface-atlas-1024.webp'),
      )
      expect(
        view.container.querySelector('[name="track-apex-race-control-roof-surfaces"]'),
      ).toBeTruthy()
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining('apex-marshal-window-surface-atlas-1024.webp'),
      )
      expect(
        view.container.querySelector('[name="track-apex-marshal-window-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-apex-venue-facades"]'),
      ).toBeNull()
      expect(
        view.container.querySelector('[name="track-apex-race-control-facades"]'),
      ).toBeNull()
      expect(
        view.container.querySelector('[name="track-apex-race-control-roof-surfaces"]'),
      ).toBeNull()
      expect(
        view.container.querySelector('[name="track-apex-marshal-window-surfaces"]'),
      ).toBeNull()
    }
    if (apexTowerRingSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(apexTowerRingSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-apex-tower-ring-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-apex-tower-ring-surfaces"]'),
      ).toBeNull()
    }
    if (apexPitStaffBillboardFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(apexPitStaffBillboardFile),
      )
      expect(
        view.container.querySelector('[name="track-apex-pit-lane-staff-billboards"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-apex-pit-lane-staff-billboards"]'),
      ).toBeNull()
    }
    if (apexTentCanopyFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(apexTentCanopyFile),
      )
      expect(
        view.container.querySelector('[name="track-apex-tent-canopies"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-apex-tent-canopies"]'),
      ).toBeNull()
    }
    if (templeVenueFacadeFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(templeVenueFacadeFile),
      )
      expect(
        view.container.querySelector('[name="track-temple-venue-facades"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-temple-venue-facades"]'),
      ).toBeNull()
    }
    if (trackId === 'temple_speedway') {
      expect(
        view.container.querySelector('[name="track-temple-grass-verges"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-temple-grass-verges"]'),
      ).toBeNull()
    }
    if (tunnelWallFile) {
      expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(tunnelWallFile))
      expect(view.container.querySelector('[name="track-harbour-tunnel-walls"]')).toBeTruthy()
    } else {
      expect(view.container.querySelector('[name="track-harbour-tunnel-walls"]')).toBeNull()
    }
    if (tunnelCeilingPortalFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(tunnelCeilingPortalFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-tunnel-ceiling-portal"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-tunnel-ceiling-portal"]'),
      ).toBeNull()
    }
    if (buildingFacadeFile) {
      expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(buildingFacadeFile))
      expect(view.container.querySelector('[name="track-harbour-building-facades"]')).toBeTruthy()
    } else {
      expect(view.container.querySelector('[name="track-harbour-building-facades"]')).toBeNull()
    }
    if (apartmentUpperSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(apartmentUpperSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-apartment-upper-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-apartment-upper-surfaces"]'),
      ).toBeNull()
    }
    if (retainingWallFacadeFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(retainingWallFacadeFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-retaining-wall-facades"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-retaining-wall-facades"]'),
      ).toBeNull()
    }
    if (marinaSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(marinaSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-marina-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-marina-surfaces"]'),
      ).toBeNull()
    }
    if (swimmingPoolSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(swimmingPoolSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-swimming-pool-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-swimming-pool-surfaces"]'),
      ).toBeNull()
    }
    if (openWaterRippleFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(openWaterRippleFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-open-water"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-open-water"]'),
      ).toBeNull()
    }
    if (yachtFacadeFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(yachtFacadeFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-yacht-facades"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-yacht-facades"]'),
      ).toBeNull()
    }
    if (yachtUpperSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(yachtUpperSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-yacht-upper-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-yacht-upper-surfaces"]'),
      ).toBeNull()
    }
    if (yachtRigSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(yachtRigSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-harbour-yacht-rig-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-harbour-yacht-rig-surfaces"]'),
      ).toBeNull()
    }
    if (treeBillboardFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(treeBillboardFile),
      )
      expect(
        view.container.querySelector('[name="track-temple-tree-billboards"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-temple-tree-billboards"]'),
      ).toBeNull()
    }
    if (palmTreeBillboardFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(palmTreeBillboardFile),
      )
      expect(
        view.container.querySelector('[name="track-palm-tree-billboards"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-palm-tree-billboards"]'),
      ).toBeNull()
    }
    if (palmTrunkSurfaceFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(palmTrunkSurfaceFile),
      )
      expect(
        view.container.querySelector('[name="track-palm-trunk-surfaces"]'),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-palm-trunk-surfaces"]'),
      ).toBeNull()
    }
    if (gravelRunoffFile) {
      expect(textureLoad).toHaveBeenCalledWith(
        expect.stringContaining(gravelRunoffFile),
      )
      const gravelRunoffMeshName = trackId === 'apex_gp'
        ? 'track-apex-gravel-runoff'
        : 'track-temple-gravel-runoff'
      expect(
        view.container.querySelector(`[name="${gravelRunoffMeshName}"]`),
      ).toBeTruthy()
    } else {
      expect(
        view.container.querySelector('[name="track-apex-gravel-runoff"]'),
      ).toBeNull()
      expect(
        view.container.querySelector('[name="track-temple-gravel-runoff"]'),
      ).toBeNull()
    }
    view.unmount()
  })

  it('configures the shared gantry structure atlas and material', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-gantry-structure-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-gantry-structure-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-gantry-structure-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.68
      && candidate.metalness === 0.25
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.emissiveMap).toBe(texture)
    expect(material.emissiveIntensity).toBe(0.11)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the shared kerb atlas and tint material', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('temple_speedway')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-kerb-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-kerb-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(view.container.querySelector('[name="track-kerb-surfaces"]')).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.9
      && candidate.metalness === 0.02
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.vertexColors).toBe(true)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the shared repeating track-surface wear strips', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-track-surface-wear-strip-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-track-surface-wear-strip-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(view.container.querySelector('[name="track-surface-wear"]')).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.91
      && candidate.metalness === 0
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.alphaMap.name).toBe('track-surface-wear-opacity')
    expect(material.transparent).toBe(true)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the shared barrier cap and outer-service atlas', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-barrier-structural-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-barrier-structural-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-barrier-structural-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.48
      && candidate.metalness === 0.64
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.vertexColors).toBe(true)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the shared repeating alpha-cutout catch-fence tile', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-catch-fence-mesh-tile-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-catch-fence-mesh-tile')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-catch-fence-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.58
      && candidate.metalness === 0.62
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.alphaTest).toBe(0.34)
    expect(material.transparent).toBe(false)
    expect(material.side).toBe(THREE.DoubleSide)
  })

  it('configures the shared palm-trunk side and cap atlas', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-palm-trunk-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-palm-trunk-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-palm-trunk-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.94
      && candidate.metalness === 0
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('tints the shared trackside-operations atlas for Apex pit equipment', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-trackside-operations-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-trackside-operations-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="trackside-operations-graphics"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.74
      && candidate.metalness === 0.12
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.emissiveMap).toBe(texture)
    expect(material.emissiveIntensity).toBe(0.24)
  })

  it('tints the shared pit-structure atlas for the Apex marshal-post roofs', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('pit-complex-structure-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-pit-complex-structure-surface-atlas')
    expect(
      view.container.querySelector('[name="track-pit-complex-structure-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.86
      && candidate.metalness === 0.08
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.DoubleSide)
  })

  it('tints the generated Apex canopy atlas for the tower flag', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('apex-tent-canopy-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-apex-tent-canopy-surface-atlas')
    expect(
      view.container.querySelector('[name="track-apex-tent-canopies"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.96
      && candidate.metalness === 0
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.emissiveMap).toBe(texture)
    expect(material.emissiveIntensity).toBe(0.08)
    expect(material.side).toBe(THREE.DoubleSide)
  })

  it('configures the generated Apex tower-ring surface atlas', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('apex-tower-ring-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-apex-tower-ring-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-apex-tower-ring-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.78
      && candidate.metalness === 0.12
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.emissiveMap).toBe(texture)
    expect(material.emissiveIntensity).toBe(0.06)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the generated Apex race-control roof surface atlas', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('apex-race-control-roof-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-apex-race-control-roof-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-apex-race-control-roof-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.78
      && candidate.metalness === 0.18
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the generated Apex marshal-window surface atlas', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('apex-marshal-window-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-apex-marshal-window-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-apex-marshal-window-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.38
      && candidate.metalness === 0.32
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.emissiveMap).toBe(texture)
    expect(material.emissiveIntensity).toBe(0.1)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the shared generated circuit-glow atlas on the emissive draw', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('shared-circuit-glow-trim-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-shared-circuit-glow-trim-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(view.container.querySelector('[name="track-glow-surfaces"]')).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshBasicMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.transparent === true
      && candidate.opacity === 0.76
    ))
    expect(material).toBeInstanceOf(THREE.MeshBasicMaterial)
  })

  it('tints the shared grandstand atlas for venue accent canopies', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('grandstand-structure-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-grandstand-structure-surface-atlas')
    expect(
      view.container.querySelector('[name="track-grandstand-structure-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 0.84
      && candidate.metalness === 0.08
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.DoubleSide)
  })

  it('reuses generated terrain textures for the Temple grass and gravel surfaces', () => {
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const view = render(<Track track={getTrackPreset('temple_speedway')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('temple-turf-infield-albedo-512.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value
    const gravelLoadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('apex-desert-infield-albedo-512.webp')
    ))
    const gravelTexture = textureLoad.mock.results[gravelLoadIndex]?.value
    const geometryDisposalsBeforeUnmount = geometryDispose.mock.calls.length
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture.name).toBe('generated-temple-infield-albedo')
    expect(texture.repeat.toArray()).toEqual([70, 70])
    expect(gravelLoadIndex).toBeGreaterThanOrEqual(0)
    expect(gravelTexture.name).toBe('generated-temple-gravel-runoff-albedo')
    expect(gravelTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(gravelTexture.wrapS).toBe(THREE.RepeatWrapping)
    expect(gravelTexture.wrapT).toBe(THREE.RepeatWrapping)
    expect(gravelTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(gravelTexture.magFilter).toBe(THREE.LinearFilter)
    expect(gravelTexture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-temple-grass-verges"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="track-temple-gravel-runoff"]'),
    ).toBeTruthy()
    view.unmount()

    expect(geometryDispose.mock.calls.length - geometryDisposalsBeforeUnmount).toBe(23)
    expect(materialDispose.mock.calls.length - materialDisposalsBeforeUnmount).toBe(22)
    expect(textureDispose.mock.calls.length - textureDisposalsBeforeUnmount).toBe(23)
    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 1
      && candidate.metalness === 0
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
    const gravelMaterial = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === gravelTexture
      && candidate.vertexColors === true
      && candidate.roughness === 1
      && candidate.metalness === 0
    ))
    expect(gravelMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(gravelMaterial.side).toBe(THREE.FrontSide)
  })

  it('reuses generated fine gravel across every Apex corner runoff block', () => {
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const view = render(<Track track={getTrackPreset('apex_gp')} />)
    const gravelLoadIndex = textureLoad.mock.calls.findIndex(([url], index) => (
      url.includes('apex-desert-infield-albedo-512.webp')
      && textureLoad.mock.results[index]?.value?.name === 'generated-apex-gravel-runoff-albedo'
    ))
    const gravelTexture = textureLoad.mock.results[gravelLoadIndex]?.value
    const geometryDisposalsBeforeUnmount = geometryDispose.mock.calls.length
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length

    expect(gravelLoadIndex).toBeGreaterThanOrEqual(0)
    expect(gravelTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(gravelTexture.wrapS).toBe(THREE.RepeatWrapping)
    expect(gravelTexture.wrapT).toBe(THREE.RepeatWrapping)
    expect(gravelTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(gravelTexture.magFilter).toBe(THREE.LinearFilter)
    expect(gravelTexture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-apex-gravel-runoff"]'),
    ).toBeTruthy()
    view.unmount()

    expect(geometryDispose.mock.calls.length - geometryDisposalsBeforeUnmount).toBe(29)
    expect(materialDispose.mock.calls.length - materialDisposalsBeforeUnmount).toBe(28)
    expect(textureDispose.mock.calls.length - textureDisposalsBeforeUnmount).toBe(30)
    const gravelMaterial = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === gravelTexture
      && candidate.vertexColors === true
      && candidate.roughness === 1
      && candidate.metalness === 0
    ))
    expect(gravelMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(gravelMaterial.side).toBe(THREE.FrontSide)
  })

  it('configures the Harbour hardscape infield at a readable physical scale', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('harbour-hardscape-infield-albedo-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-harbour-infield-albedo')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(texture.repeat.toArray()).toEqual([28, 28])
    view.unmount()
  })

  it('reuses the generated turf tile for the Harbour hairpin island', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url], index) => (
      url.includes('temple-turf-infield-albedo-512.webp')
      && textureLoad.mock.results[index]?.value?.name
        === 'generated-harbour-hairpin-island-turf'
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-harbour-hairpin-island-surface"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.vertexColors === true
      && candidate.roughness === 1
      && candidate.metalness === 0
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the Harbour apartment upper-surface atlas and material', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('harbour-apartment-upper-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-harbour-apartment-upper-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-harbour-apartment-upper-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.78
      && candidate.metalness === 0.04
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the Harbour yacht upper-surface atlas and tint material', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('harbour-yacht-upper-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-harbour-yacht-upper-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-harbour-yacht-upper-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.64
      && candidate.metalness === 0.05
      && candidate.vertexColors === true
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the Harbour yacht rig atlas as a tintable metal surface', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const loadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('harbour-yacht-rig-surface-atlas-1024.webp')
    ))
    const texture = textureLoad.mock.results[loadIndex]?.value

    expect(loadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-harbour-yacht-rig-surface-atlas')
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="track-harbour-yacht-rig-surfaces"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate instanceof THREE.MeshStandardMaterial
      && candidate.map === texture
      && candidate.roughness === 0.48
      && candidate.metalness === 0.62
      && candidate.vertexColors === true
    ))
    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(material.side).toBe(THREE.FrontSide)
  })

  it('configures the Harbour open-water image as a repeating scalar map', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const view = render(<Track track={getTrackPreset('harbour_street')} />)
    const waterLoadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('harbour-open-water-ripple-height-1024.webp')
    ))
    const texture = textureLoad.mock.results[waterLoadIndex]?.value

    expect(waterLoadIndex).toBeGreaterThanOrEqual(0)
    expect(texture).toBeInstanceOf(THREE.Texture)
    expect(texture.name).toBe('generated-harbour-open-water-ripple-height')
    expect(texture.colorSpace).toBe(THREE.NoColorSpace)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.magFilter).toBe(THREE.LinearFilter)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.anisotropy).toBe(4)
    expect(texture.repeat.toArray()).toEqual([4, 1])
    expect(texture.offset.toArray()).toEqual([0.17, 0.29])
    expect(
      view.container.querySelector('[name="track-harbour-open-water"]'),
    ).toBeTruthy()
    view.unmount()

    const material = materialDispose.mock.contexts.find(candidate => (
      candidate?.name === 'harbour-open-water-material'
    ))
    expect(material).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(material.map).toBe(texture)
    expect(material.bumpMap).toBe(texture)
    expect(material.roughnessMap).toBe(texture)
    expect(material.clearcoatRoughnessMap).toBe(texture)
    expect(material.bumpScale).toBe(0.045)
  })

  it.each([
    ['apex_gp', 'apex-night-sky-panorama-1024.webp'],
    ['harbour_street', 'harbour-day-sky-panorama-1024.webp'],
    ['temple_speedway', 'temple-day-sky-panorama-1024.webp'],
    ['silverstone_gp', 'silverstone-day-sky-panorama-1024.webp'],
  ])('loads the venue-specific sky panorama for %s', (trackId, skyFile) => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const view = render(<SkyBackdrop track={getTrackPreset(trackId)} />)

    expect(textureLoad).toHaveBeenCalledOnce()
    expect(textureLoad).toHaveBeenCalledWith(expect.stringContaining(skyFile))
    view.unmount()
  })

  it('disposes the generated sky panorama when the backdrop unmounts', () => {
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const view = render(<SkyBackdrop track={getTrackPreset('apex_gp')} />)
    const disposalsBeforeUnmount = textureDispose.mock.calls.length

    view.unmount()

    expect(textureDispose.mock.calls.length - disposalsBeforeUnmount).toBe(1)
  })

  it('disposes the body shell and every car geometry when a car unmounts', () => {
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const view = render(<FormulaCar />)
    const countNamedDisposals = name => geometryDispose.mock.contexts.filter(
      geometry => geometry?.name === name,
    ).length
    const bodyBeforeUnmount = countNamedDisposals('formula-body-geometry')
    const tyreBeforeUnmount = countNamedDisposals('formula-tyre-surface-geometry')
    const coverBeforeUnmount = countNamedDisposals('formula-wheel-cover-surface-geometry')
    const hardwareBeforeUnmount = countNamedDisposals('formula-wheel-hardware-geometry')
    const cockpitBeforeUnmount = countNamedDisposals(
      'formula-cockpit-mechanical-hero-geometry',
    )
    const lightingBeforeUnmount = countNamedDisposals(
      'formula-lighting-hero-geometry',
    )

    view.unmount()

    expect(countNamedDisposals('formula-body-geometry') - bodyBeforeUnmount).toBe(1)
    expect(countNamedDisposals('formula-tyre-surface-geometry') - tyreBeforeUnmount).toBe(4)
    expect(countNamedDisposals('formula-wheel-cover-surface-geometry') - coverBeforeUnmount).toBe(4)
    expect(countNamedDisposals('formula-wheel-hardware-geometry') - hardwareBeforeUnmount).toBe(4)
    expect(
      countNamedDisposals('formula-cockpit-mechanical-hero-geometry')
      - cockpitBeforeUnmount,
    ).toBe(1)
    expect(
      countNamedDisposals('formula-lighting-hero-geometry')
      - lightingBeforeUnmount,
    ).toBe(1)
  })

  it('shares the tyre, cockpit-mechanical, and lighting atlases across a four-car field', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const view = render(
      <>
        <FormulaCar />
        <FormulaCar detail="race" />
        <FormulaCar detail="race" />
        <FormulaCar detail="race" />
      </>,
    )
    const tyreLoads = textureLoad.mock.calls.filter(([url]) => (
      url.includes('shared-formula-tyre-wheel-surface-atlas-1024.webp')
    ))
    const tyreTexture = textureLoad.mock.results[
      textureLoad.mock.calls.findIndex(([url]) => (
        url.includes('shared-formula-tyre-wheel-surface-atlas-1024.webp')
      ))
    ]?.value
    const cockpitLoads = textureLoad.mock.calls.filter(([url]) => (
      url.includes('shared-formula-cockpit-mechanical-surface-atlas-1024.webp')
    ))
    const cockpitTexture = textureLoad.mock.results[
      textureLoad.mock.calls.findIndex(([url]) => (
        url.includes('shared-formula-cockpit-mechanical-surface-atlas-1024.webp')
      ))
    ]?.value
    const lightingLoads = textureLoad.mock.calls.filter(([url]) => (
      url.includes('shared-formula-lighting-surface-atlas-1024.webp')
    ))
    const lightingTexture = textureLoad.mock.results[
      textureLoad.mock.calls.findIndex(([url]) => (
        url.includes('shared-formula-lighting-surface-atlas-1024.webp')
      ))
    ]?.value

    expect(tyreLoads).toHaveLength(1)
    expect(cockpitLoads).toHaveLength(1)
    expect(lightingLoads).toHaveLength(1)
    expect(tyreTexture).toBeInstanceOf(THREE.Texture)
    expect(tyreTexture.name).toBe('generated-shared-formula-tyre-wheel-surface-atlas')
    expect(tyreTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(tyreTexture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(tyreTexture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(tyreTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(tyreTexture.magFilter).toBe(THREE.LinearFilter)
    expect(tyreTexture.generateMipmaps).toBe(true)
    expect(tyreTexture.anisotropy).toBe(4)
    expect(cockpitTexture).toBeInstanceOf(THREE.Texture)
    expect(cockpitTexture.name).toBe(
      'generated-shared-formula-cockpit-mechanical-surface-atlas',
    )
    expect(cockpitTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(cockpitTexture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(cockpitTexture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(cockpitTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(cockpitTexture.magFilter).toBe(THREE.LinearFilter)
    expect(cockpitTexture.generateMipmaps).toBe(true)
    expect(cockpitTexture.anisotropy).toBe(4)
    expect(lightingTexture).toBeInstanceOf(THREE.Texture)
    expect(lightingTexture.name).toBe(
      'generated-shared-formula-lighting-surface-atlas',
    )
    expect(lightingTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(lightingTexture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(lightingTexture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(lightingTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(lightingTexture.magFilter).toBe(THREE.LinearFilter)
    expect(lightingTexture.generateMipmaps).toBe(true)
    expect(lightingTexture.anisotropy).toBe(4)
    expect(view.container.querySelectorAll('[name="formula-tyre-surface"]')).toHaveLength(16)
    expect(view.container.querySelectorAll('[name="formula-wheel-cover-surface"]')).toHaveLength(16)
    expect(
      view.container.querySelectorAll('[name="formula-cockpit-mechanical-surfaces"]'),
    ).toHaveLength(4)
    expect(
      view.container.querySelectorAll('[name="formula-lighting-surfaces"]'),
    ).toHaveLength(4)
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length
    view.unmount()

    expect(materialDispose.mock.calls.length - materialDisposalsBeforeUnmount).toBe(8)
    expect(textureDispose.mock.calls.length - textureDisposalsBeforeUnmount).toBe(3)
    expect(textureDispose.mock.contexts).toContain(tyreTexture)
    expect(textureDispose.mock.contexts).toContain(cockpitTexture)
    expect(textureDispose.mock.contexts).toContain(lightingTexture)
    const tyreMaterial = materialDispose.mock.contexts.find(material => (
      material?.name === 'shared-formula-tyre-surface-material'
    ))
    const wheelCoverMaterial = materialDispose.mock.contexts.find(material => (
      material?.name === 'shared-formula-wheel-cover-surface-material'
    ))
    const cockpitMaterial = materialDispose.mock.contexts.find(material => (
      material?.name === 'shared-formula-cockpit-mechanical-surface-material'
    ))
    const lightingMaterial = materialDispose.mock.contexts.find(material => (
      material?.name === 'shared-formula-lighting-surface-material'
    ))
    expect(tyreMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(tyreMaterial.map).toBe(tyreTexture)
    expect(tyreMaterial.roughness).toBe(0.88)
    expect(tyreMaterial.metalness).toBe(0.02)
    expect(tyreMaterial.side).toBe(THREE.FrontSide)
    expect(wheelCoverMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(wheelCoverMaterial.map).toBe(tyreTexture)
    expect(wheelCoverMaterial.roughness).toBe(0.4)
    expect(wheelCoverMaterial.metalness).toBe(0.58)
    expect(wheelCoverMaterial.side).toBe(THREE.FrontSide)
    expect(cockpitMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(cockpitMaterial.map).toBe(cockpitTexture)
    expect(cockpitMaterial.vertexColors).toBe(true)
    expect(cockpitMaterial.roughness).toBe(0.38)
    expect(cockpitMaterial.metalness).toBe(0.58)
    expect(cockpitMaterial.side).toBe(THREE.FrontSide)
    expect(lightingMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(lightingMaterial.map).toBe(lightingTexture)
    expect(lightingMaterial.emissiveMap).toBe(lightingTexture)
    expect(lightingMaterial.emissive.getHex()).toBe(0xffffff)
    expect(lightingMaterial.emissiveIntensity).toBe(1.85)
    expect(lightingMaterial.roughness).toBe(0.24)
    expect(lightingMaterial.metalness).toBe(0.08)
    expect(lightingMaterial.side).toBe(THREE.FrontSide)
    expect(lightingMaterial.toneMapped).toBe(false)
  })

  it('loads and disposes the player-only livery and bodywork graphics resources', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const view = render(<FormulaCar isPlayer />)

    expect(textureLoad).toHaveBeenCalledTimes(5)
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('player-formula-livery-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('player-formula-bodywork-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-formula-tyre-wheel-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(
        'shared-formula-cockpit-mechanical-surface-atlas-1024.webp',
      ),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-formula-lighting-surface-atlas-1024.webp'),
    )
    const bodyworkLoadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes('player-formula-bodywork-surface-atlas-1024.webp')
    ))
    const bodyworkTexture = textureLoad.mock.results[bodyworkLoadIndex]?.value
    expect(bodyworkTexture).toBeInstanceOf(THREE.Texture)
    expect(bodyworkTexture.name).toBe('generated-player-formula-bodywork-surface-atlas')
    expect(bodyworkTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(bodyworkTexture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(bodyworkTexture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(bodyworkTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(bodyworkTexture.magFilter).toBe(THREE.LinearFilter)
    expect(bodyworkTexture.generateMipmaps).toBe(true)
    expect(bodyworkTexture.anisotropy).toBe(4)
    expect(
      view.container.querySelector('[name="player-formula-livery-graphics"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="player-formula-bodywork-graphics"]'),
    ).toBeTruthy()

    const geometryDisposalsBeforeUnmount = geometryDispose.mock.calls.length
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length
    view.unmount()

    expect(
      geometryDispose.mock.calls.length - geometryDisposalsBeforeUnmount,
    ).toBe(16)
    expect(
      materialDispose.mock.calls.length - materialDisposalsBeforeUnmount,
    ).toBe(6)
    expect(
      textureDispose.mock.calls.length - textureDisposalsBeforeUnmount,
    ).toBe(5)
    const bodyworkMaterial = materialDispose.mock.contexts.find(candidate => (
      candidate?.name === 'player-formula-bodywork-graphics-material'
    ))
    expect(bodyworkMaterial).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(bodyworkMaterial.map).toBe(bodyworkTexture)
    expect(bodyworkMaterial.clearcoat).toBeGreaterThan(0.5)
    expect(bodyworkMaterial.side).toBe(THREE.FrontSide)
  })

  it.each([
    ['blue', FORMULA_LIVERY_ATLASES.aiBlue],
    ['green', FORMULA_LIVERY_ATLASES.aiGreen],
    ['orange', FORMULA_LIVERY_ATLASES.aiOrange],
  ])('loads and disposes the generated %s AI livery and bodywork resources', (color, liveryAtlas) => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const view = render(<FormulaCar detail="race" liveryAtlas={liveryAtlas} />)

    expect(textureLoad).toHaveBeenCalledTimes(5)
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(`ai-${color}-formula-livery-surface-atlas-1024.webp`),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(`ai-${color}-formula-bodywork-surface-atlas-1024.webp`),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-formula-tyre-wheel-surface-atlas-1024.webp'),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining(
        'shared-formula-cockpit-mechanical-surface-atlas-1024.webp',
      ),
    )
    expect(textureLoad).toHaveBeenCalledWith(
      expect.stringContaining('shared-formula-lighting-surface-atlas-1024.webp'),
    )
    expect(
      view.container.querySelector('[name="ai-formula-livery-graphics"]'),
    ).toBeTruthy()
    expect(
      view.container.querySelector('[name="ai-formula-bodywork-graphics"]'),
    ).toBeTruthy()
    const bodyworkLoadIndex = textureLoad.mock.calls.findIndex(([url]) => (
      url.includes(`ai-${color}-formula-bodywork-surface-atlas-1024.webp`)
    ))
    const bodyworkTexture = textureLoad.mock.results[bodyworkLoadIndex]?.value
    expect(bodyworkTexture).toBeInstanceOf(THREE.Texture)
    expect(bodyworkTexture.name).toBe(`generated-ai-${color}-formula-bodywork-surface-atlas`)
    expect(bodyworkTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(bodyworkTexture.wrapS).toBe(THREE.ClampToEdgeWrapping)
    expect(bodyworkTexture.wrapT).toBe(THREE.ClampToEdgeWrapping)
    expect(bodyworkTexture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(bodyworkTexture.magFilter).toBe(THREE.LinearFilter)
    expect(bodyworkTexture.generateMipmaps).toBe(true)
    expect(bodyworkTexture.anisotropy).toBe(4)

    const geometryDisposalsBeforeUnmount = geometryDispose.mock.calls.length
    const materialDisposalsBeforeUnmount = materialDispose.mock.calls.length
    const textureDisposalsBeforeUnmount = textureDispose.mock.calls.length
    view.unmount()

    expect(
      geometryDispose.mock.calls.length - geometryDisposalsBeforeUnmount,
    ).toBe(16)
    expect(
      materialDispose.mock.calls.length - materialDisposalsBeforeUnmount,
    ).toBe(6)
    expect(
      textureDispose.mock.calls.length - textureDisposalsBeforeUnmount,
    ).toBe(5)
    const bodyworkMaterial = materialDispose.mock.contexts.find(candidate => (
      candidate?.name === `ai-${color}-formula-bodywork-graphics-material`
    ))
    // Rivals skip the clear layer, which costs more than it shows.
    expect(bodyworkMaterial).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(bodyworkMaterial).not.toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(bodyworkMaterial.map).toBe(bodyworkTexture)
    expect(bodyworkMaterial.side).toBe(THREE.FrontSide)
    expect(geometryDispose.mock.contexts.some(candidate => (
      candidate?.name === `ai-${color}-formula-bodywork-graphics-geometry`
    ))).toBe(true)
  })

  it('cleans every player livery allocation during the StrictMode effect cycle', () => {
    const textureLoad = vi.spyOn(THREE.TextureLoader.prototype, 'load')
    const geometryDispose = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose')
    const materialDispose = vi.spyOn(THREE.Material.prototype, 'dispose')
    const textureDispose = vi.spyOn(THREE.Texture.prototype, 'dispose')
    const countLiveryGeometryDisposals = () => geometryDispose.mock.contexts
      .filter(geometry => (
        geometry?.name === 'player-formula-livery-graphics-geometry'
      )).length
    const countBodyworkGeometryDisposals = () => geometryDispose.mock.contexts
      .filter(geometry => (
        geometry?.name === 'player-formula-bodywork-graphics-geometry'
      )).length
    const countCockpitGeometryDisposals = () => geometryDispose.mock.contexts
      .filter(geometry => (
        geometry?.name === 'formula-cockpit-mechanical-hero-geometry'
      )).length
    const countLightingGeometryDisposals = () => geometryDispose.mock.contexts
      .filter(geometry => (
        geometry?.name === 'formula-lighting-hero-geometry'
      )).length
    const view = render(
      <React.StrictMode>
        <FormulaCar isPlayer />
      </React.StrictMode>,
    )

    expect(textureLoad).toHaveBeenCalledTimes(10)
    expect(countLiveryGeometryDisposals()).toBe(1)
    expect(countBodyworkGeometryDisposals()).toBe(1)
    expect(countCockpitGeometryDisposals()).toBe(1)
    expect(countLightingGeometryDisposals()).toBe(1)
    expect(materialDispose).toHaveBeenCalledTimes(6)
    expect(textureDispose).toHaveBeenCalledTimes(5)

    view.unmount()

    expect(countLiveryGeometryDisposals()).toBe(2)
    expect(countBodyworkGeometryDisposals()).toBe(2)
    expect(countCockpitGeometryDisposals()).toBe(2)
    expect(countLightingGeometryDisposals()).toBe(2)
    expect(materialDispose).toHaveBeenCalledTimes(12)
    expect(textureDispose).toHaveBeenCalledTimes(10)
  })
})
