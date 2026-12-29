import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { TRACK_PRESETS } from '../utils/trackData'
import {
  createRoadGeometry,
  getSurfaceWearStripBounds,
  ROAD_ASPHALT_WORLD_TILE_SIZE,
  TRACK_SURFACE_WEAR_VARIANTS,
} from './trackGeometry'
import { createSurfaceTexture, createSurfaceWearOpacityTexture } from './useTrackAssets'

describe('road surface texturing', () => {
  it('maps asphalt at one world scale, including the start/finish seam', () => {
    for (const { curve, length, roadWidth } of TRACK_PRESETS) {
      const samples = Math.ceil(length / 3.5)
      const geometry = createRoadGeometry(curve, samples, roadWidth)
      const positions = geometry.getAttribute('position')
      const uvs = geometry.getAttribute('uv')
      const worldDistance = (a, b) => Math.hypot(
        positions.getX(a) - positions.getX(b),
        positions.getZ(a) - positions.getZ(b),
      )
      const textureDistance = (a, b) => Math.hypot(
        uvs.getX(a) - uvs.getX(b),
        uvs.getY(a) - uvs.getY(b),
      ) * ROAD_ASPHALT_WORLD_TILE_SIZE
      for (let ring = 0; ring < samples; ring += 1) {
        const left = ring * 4
        const nextLeft = ((ring + 1) % samples) * 4
        expect(textureDistance(left, left + 1)).toBeCloseTo(worldDistance(left, left + 1), 2)
        expect(textureDistance(left, nextLeft)).toBeCloseTo(worldDistance(left, nextLeft), 2)
      }
      geometry.dispose()
    }
  })

  it('generates seamless grain around the requested mean roughness', () => {
    const size = 128
    const texture = createSurfaceTexture(size, 0, 0.86)
    const { data } = texture.image
    const value = (x, y) => data[(y * size + x) * 4 + 1]
    let sum = 0
    let largestSeamStep = 0
    for (let index = 0; index < size; index += 1) {
      largestSeamStep = Math.max(
        largestSeamStep,
        Math.abs(value(0, index) - value(size - 1, index)),
        Math.abs(value(index, 0) - value(index, size - 1)),
      )
      for (let x = 0; x < size; x += 1) sum += value(x, index)
    }
    expect(sum / size ** 2 / 255).toBeCloseTo(0.86, 2)
    expect(largestSeamStep).toBeLessThanOrEqual(2)
    texture.dispose()
  })

  it('keeps paint opaque while dust and rubber fade at both edges', () => {
    const texture = createSurfaceWearOpacityTexture()
    const { data, width } = texture.image
    // Filter like the GPU at the UVs the geometry really uses.
    const sample = (textureU) => {
      const x = textureU * width - 0.5
      const left = Math.floor(x)
      const texel = index => data[Math.min(Math.max(index, 0), width - 1) * 4 + 1] / 255
      return THREE.MathUtils.lerp(texel(left), texel(left + 1), x - left)
    }
    const opacity = (variant, u) => {
      const { minU, maxU } = getSurfaceWearStripBounds(variant)
      return sample(THREE.MathUtils.lerp(minU, maxU, u))
    }
    const { paint, rubberDeposit, runoffCoating, shoulderAsphalt } = TRACK_SURFACE_WEAR_VARIANTS

    // Multisampled edges extrapolate UVs slightly beyond the ribbon.
    for (const variant of [paint, runoffCoating]) {
      for (const u of [-0.15, 0, 0.5, 1, 1.15]) expect(opacity(variant, u)).toBe(1)
    }
    for (const variant of [shoulderAsphalt, rubberDeposit]) {
      for (const u of [-0.15, 0, 1, 1.15]) expect(opacity(variant, u)).toBe(0)
      expect(opacity(variant, 0.5)).toBeGreaterThan(0.5)
      expect(opacity(variant, 0.5)).toBeLessThan(1)
    }
    expect(texture.generateMipmaps).toBe(false)
    expect(texture.minFilter).toBe(THREE.LinearFilter)
    texture.dispose()
  })
})
