import React from 'react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import RaceReflections, {
  calculateSkyExposure,
  createReflectionProbeScene,
  disposeReflectionProbeScene,
  getCurveProgressFromScore,
} from './RaceReflections'
import RaceScene from './RaceScene'
import {
  HARBOUR_TUNNEL_END_PROGRESS,
  HARBOUR_TUNNEL_START_PROGRESS,
} from './trackGeometry'
import { frameCallbacks } from '../test/setup'
import { racerTelemetry } from '../utils/racerTelemetry'
import { calculateLiveRaceScore } from '../utils/raceLogic'
import { getTrackPreset, TRACK_PRESETS } from '../utils/trackData'
import { GRAPHICS_QUALITY } from '../utils/graphicsQuality'

const TUNNEL_MIDDLE = (HARBOUR_TUNNEL_START_PROGRESS + HARBOUR_TUNNEL_END_PROGRESS) / 2

afterEach(() => {
  vi.restoreAllMocks()
})

function mockProbeRenderer() {
  const targets = []
  const panoramas = []
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => {
    const texture = new THREE.Texture()
    vi.spyOn(texture, 'dispose')
    panoramas.push(texture)
    return texture
  })
  const fromScene = vi.spyOn(THREE.PMREMGenerator.prototype, 'fromScene')
    .mockImplementation((scene) => {
      const target = {
        texture: new THREE.Texture(),
        dispose: vi.fn(),
        usedPanorama: Boolean(scene.getObjectByName('reflection-sky-dome').material.map),
      }
      targets.push(target)
      return target
    })
  const canvas = document.createElement('canvas')
  const invalidate = vi.fn()
  const state = {
    camera: new THREE.PerspectiveCamera(),
    clock: new THREE.Clock(),
    gl: { domElement: canvas },
    invalidate,
    scene: new THREE.Scene(),
  }
  const frame = (delta = 1 / 60) => frameCallbacks.forEach(callback => callback(state, delta))
  const finishDownload = () => {
    panoramas.at(-1).image = { width: 1024, height: 512 }
  }
  return { canvas, invalidate, finishDownload, frame, fromScene, panoramas, scene: state.scene, targets }
}

describe('race reflection probe', () => {
  it('uses the shared sky at medium resolution without owning it', () => {
    const { frame, fromScene, panoramas, targets } = mockProbeRenderer()
    const sky = new THREE.Texture({ width: 1024, height: 512 })
    const dispose = vi.spyOn(sky, 'dispose')
    const view = render(<RaceReflections
      track={getTrackPreset()}
      panorama={sky}
      size={GRAPHICS_QUALITY.medium.reflectionSize}
    />)
    frame()
    expect(panoramas).toHaveLength(0)
    expect(fromScene.mock.calls[0][4]).toEqual({ size: 128 })
    expect(targets[0].usedPanorama).toBe(true)
    view.unmount()
    expect(targets[0].dispose).toHaveBeenCalledOnce()
    expect(dispose).not.toHaveBeenCalled()
  })

  it('keeps tunnel lighting on low without building a reflection probe', () => {
    const { frame, fromScene, panoramas } = mockProbeRenderer()
    const view = render(<RaceReflections
      track={getTrackPreset('harbour_street')}
      size={GRAPHICS_QUALITY.low.reflectionSize}
    />)
    racerTelemetry.progress.player = calculateLiveRaceScore(1, 5, TUNNEL_MIDDLE)
    frame(0.1)
    expect(racerTelemetry.skyExposure).toBeLessThan(1)
    expect(fromScene).not.toHaveBeenCalled()
    expect(panoramas).toHaveLength(0)
    view.unmount()
    expect(racerTelemetry.skyExposure).toBe(1)
  })

  it('starts from the sky colour, then swaps once to the downloaded panorama', () => {
    const { finishDownload, frame, fromScene, scene, targets } = mockProbeRenderer()
    const view = render(<RaceReflections track={getTrackPreset('temple_speedway')} />)

    frame()
    frame()
    expect(fromScene).toHaveBeenCalledTimes(1)
    expect(targets[0].usedPanorama).toBe(false)
    expect(scene.environment).toBe(targets[0].texture)

    finishDownload()
    for (let index = 0; index < 5; index += 1) frame()
    expect(fromScene).toHaveBeenCalledTimes(2)
    expect(targets[1].usedPanorama).toBe(true)
    expect(scene.environment).toBe(targets[1].texture)
    expect(targets[0].dispose).toHaveBeenCalledOnce()
    expect(targets[1].dispose).not.toHaveBeenCalled()
    view.unmount()
  })

  it('releases the probe and restores the scene on unmount and track changes', () => {
    const { finishDownload, frame, panoramas, scene, targets } = mockProbeRenderer()
    const view = render(<RaceReflections track={getTrackPreset('apex_gp')} />)
    finishDownload()
    frame()
    expect(scene.environmentIntensity).toBe(
      getTrackPreset('apex_gp').environment.reflectionIntensity,
    )

    view.rerender(<RaceReflections track={getTrackPreset('harbour_street')} />)
    expect(targets[0].dispose).toHaveBeenCalledOnce()
    expect(panoramas[0].dispose).toHaveBeenCalledOnce()
    finishDownload()
    frame()
    expect(scene.environment).toBe(targets[1].texture)

    view.unmount()
    expect(targets[1].dispose).toHaveBeenCalledOnce()
    expect(panoramas.at(-1).dispose).toHaveBeenCalledOnce()
    expect(scene.environment).toBeNull()
    expect(scene.environmentIntensity).toBe(1)
  })

  it('rebuilds the GPU-only probe after the WebGL context is restored', () => {
    const { canvas, finishDownload, frame, fromScene, invalidate, scene, targets } = mockProbeRenderer()
    const view = render(<RaceReflections track={getTrackPreset('temple_speedway')} />)
    finishDownload()
    frame()
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(invalidate).toHaveBeenCalledOnce()
    frame()
    frame()
    expect(fromScene).toHaveBeenCalledTimes(2)
    expect(scene.environment).toBe(targets[1].texture)
    expect(targets[0].dispose).toHaveBeenCalledOnce()

    view.unmount()
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(invalidate).toHaveBeenCalledOnce()
  })

  it('lights the real race scene', () => {
    const { frame, fromScene, scene, targets } = mockProbeRenderer()
    const view = render(<RaceScene track={getTrackPreset('apex_gp')} onReady={() => {}} />)
    frame()
    expect(targets).toHaveLength(1)
    expect(fromScene.mock.calls[0][4]).toEqual({ size: 256 })
    expect(scene.environment).toBe(targets[0].texture)
    view.unmount()
  })

  it('keeps three opponents on low and skips their livery maps and sky probe', () => {
    const { frame, fromScene } = mockProbeRenderer()
    const view = render(<RaceScene track={getTrackPreset()} quality={GRAPHICS_QUALITY.low} onReady={() => {}} />)
    frame()
    expect(fromScene).not.toHaveBeenCalled()
    expect(view.container.querySelectorAll('[name="ai-formula-car"]')).toHaveLength(3)
    expect(view.container.querySelector('[name="ai-formula-livery-graphics"]')).toBeNull()
    expect(view.container.querySelector('[name="player-formula-livery-graphics"]')).toBeTruthy()
    view.unmount()
  })

  it('fades sky reflections while the player drives through the Harbour tunnel', () => {
    const { finishDownload, frame, scene } = mockProbeRenderer()
    const track = getTrackPreset('harbour_street')
    const open = track.environment.reflectionIntensity
    const view = render(<RaceReflections track={track} />)
    finishDownload()
    frame()
    expect(scene.environmentIntensity).toBe(open)

    racerTelemetry.progress = { player: calculateLiveRaceScore(2, 5, TUNNEL_MIDDLE) }
    frame()
    expect(scene.environmentIntensity).toBeLessThan(open)
    expect(scene.environmentIntensity).toBeGreaterThan(open * 0.5)
    for (let index = 0; index < 180; index += 1) frame()
    expect(scene.environmentIntensity).toBeCloseTo(
      open * calculateSkyExposure('harbour', TUNNEL_MIDDLE),
      3,
    )

    racerTelemetry.progress = { player: calculateLiveRaceScore(2, 7, 0.75) }
    for (let index = 0; index < 180; index += 1) frame()
    expect(scene.environmentIntensity).toBeCloseTo(open, 3)

    racerTelemetry.skyExposure = 0.4
    view.unmount()
    expect(racerTelemetry.skyExposure).toBe(1)
  })
})

describe('reflection helpers', () => {
  it('recovers curve progress from the live race score', () => {
    for (const progress of [0, 0.25, TUNNEL_MIDDLE, 0.99]) {
      expect(getCurveProgressFromScore(calculateLiveRaceScore(3, 5, progress)))
        .toBeCloseTo(progress, 8)
    }
    expect(getCurveProgressFromScore(undefined)).toBeNull()
    expect(getCurveProgressFromScore(Number.NaN)).toBeNull()
  })

  it('only attenuates inside the Harbour tunnel', () => {
    expect(calculateSkyExposure('harbour', TUNNEL_MIDDLE)).toBeLessThan(0.3)
    expect(calculateSkyExposure('harbour', 0.2)).toBe(1)
    expect(calculateSkyExposure('harbour', 0.8)).toBe(1)
    expect(calculateSkyExposure('harbour', null)).toBe(1)
    expect(calculateSkyExposure('temple', TUNNEL_MIDDLE)).toBe(1)
  })

  it('builds a closed probe with floodlight banks only at the night circuit', () => {
    for (const { environment, venue } of TRACK_PRESETS) {
      expect(environment.reflectionIntensity).toBeGreaterThan(0)
      const scene = createReflectionProbeScene(environment)
      const banks = scene.children.filter(({ name }) => name.startsWith('reflection-floodlight-'))
      expect(scene.getObjectByName('reflection-sky-dome').material.side).toBe(THREE.BackSide)
      expect(scene.getObjectByName('reflection-ground')).toBeTruthy()
      expect(banks).toHaveLength(venue === 'apex' ? environment.reflectionFloodlights.count : 0)
      for (const bank of banks) {
        expect(bank.position.y).toBeGreaterThan(0)
        expect(Math.max(...bank.material.color.toArray())).toBeGreaterThan(1)
      }
      disposeReflectionProbeScene(scene)
    }
  })

  it('disposes probe meshes without disposing the borrowed panorama', () => {
    const panorama = new THREE.Texture()
    const disposePanorama = vi.spyOn(panorama, 'dispose')
    const scene = createReflectionProbeScene(getTrackPreset('apex_gp').environment, panorama)
    const disposals = scene.children.flatMap(({ geometry, material }) => [
      vi.spyOn(geometry, 'dispose'),
      vi.spyOn(material, 'dispose'),
    ])
    disposeReflectionProbeScene(scene)
    for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce()
    expect(disposePanorama).not.toHaveBeenCalled()
  })
})
