import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { ParticlePool } from './particlePool'
import { SkidMarkBuffer } from './skidMarks'

const GREY = new THREE.Color('#888888')

describe('particle pool', () => {
  it('keeps live particles packed when others expire', () => {
    const pool = new ParticlePool(4, () => 0.5)
    for (let x = 0; x < 3; x += 1) pool.puff(x, 0, 0, 0, 0, GREY, 0.5, 0.4, 2)
    pool.life[0] = 0.05
    pool.update(0.1)
    expect(pool.count).toBe(2)
    expect([pool.place[0], pool.place[4]].map(Math.round).sort()).toEqual([1, 2])
    pool.update(5)
    expect(pool.count).toBe(0)
  })

  it('never exceeds its capacity', () => {
    const pool = new ParticlePool(3)
    for (let index = 0; index < 10; index += 1) pool.spark(0, 1, 0, 0, 0, 0, 0)
    expect(pool.count).toBe(3)
    pool.clear()
    expect(pool.count).toBe(0)
  })

  it('grows and fades smoke while sparks fall and bounce on the road', () => {
    const pool = new ParticlePool(2, () => 0.5)
    pool.puff(0, 0.2, 0, 0, 0, GREY, 0.5, 0.4, 2)
    pool.spark(0, 0.3, 0, 0, 0, 0, 0.1)
    const sizes = []
    let lowest = Infinity
    let bounced = false
    for (let step = 0; step < 24; step += 1) {
      pool.update(1 / 60)
      sizes.push(pool.place[3])
      lowest = Math.min(lowest, pool.place[5])
      bounced ||= pool.motion[5] > 0
      expect(pool.tint[3]).toBeGreaterThanOrEqual(0)
      expect(pool.tint[3]).toBeLessThanOrEqual(0.5)
    }
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
    expect(bounced).toBe(true)
    expect(lowest).toBeGreaterThan(-0.05)
    expect([...pool.place, ...pool.tint, ...pool.motion].every(Number.isFinite)).toBe(true)
  })
})

describe('skid mark buffer', () => {
  it('joins consecutive quads and tapers both ends', () => {
    const marks = new SkidMarkBuffer(8, { width: 0.4, minimumLength: 0.5 })
    expect(marks.extend('a', 0, 0.1, 0, 0.6, 1)).toBe(-1)
    expect(marks.extend('a', 0, 0.1, -0.2, 0.6, 1)).toBe(-1)
    expect(marks.extend('a', 0, 0.1, -1, 0.6, 1)).toBe(0)
    expect(marks.extend('a', 0, 0.1, -2, 0.6, 2)).toBe(1)
    expect(marks.extend('a', 0, 0.1, -3, 0, 3)).toBe(2)
    expect(marks.extend('a', 0, 0.1, -4, 0, 4)).toBe(-1)
    const quad = index => Array.from(marks.positions.slice(index * 12, index * 12 + 12))
    expect(quad(1).slice(0, 6)).toEqual(quad(0).slice(6))
    expect(Math.abs(quad(0)[6] - quad(0)[9])).toBeCloseTo(0.4)
    expect(marks.wear[0]).toBe(0)
    expect(marks.wear[4]).toBeCloseTo(0.6)
    expect(marks.wear[2 * 8 + 4]).toBe(0)
    expect(marks.used).toBe(3)
  })

  it('breaks the strip on a respawn and separates wheels', () => {
    const marks = new SkidMarkBuffer(8)
    marks.extend('a', 0, 0, 0, 1, 0)
    marks.extend('b', 5, 0, 0, 1, 0)
    expect(marks.extend('a', 0, 0, -100, 1, 0)).toBe(-1)
    expect(marks.extend('a', 0, 0, -101, 1, 0)).toBe(-1)
    expect(marks.extend('a', 0, 0, -102, 1, 0)).toBe(0)
    expect(marks.extend('b', 5, 0, -1, 1, 0)).toBe(1)
    expect(marks.positions.slice(0, 12).every(value => Math.abs(value) < 103)).toBe(true)
    expect(marks.positions[2]).toBe(-101)
  })

  it('reuses the oldest quad once full', () => {
    const marks = new SkidMarkBuffer(2)
    const written = [0, -1, -2, -3, -4].map(z => marks.extend('a', 0, 0, z, 1, 0))
    expect(written).toEqual([-1, 0, 1, 0, 1])
    expect(marks.used).toBe(2)
    marks.clear()
    expect(marks.used).toBe(0)
  })
})
