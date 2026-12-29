const GRAVITY = 9.81

export const PARTICLE_FLOATS = Object.freeze({ place: 4, tint: 4, motion: 4 })

// Fixed-capacity CPU particles packed for one instanced draw. Dead particles
// are swapped out, so the first `count` instances are always the live ones.
export class ParticlePool {
  constructor(capacity, random = Math.random) {
    this.capacity = capacity
    this.random = random
    this.count = 0
    // xyz + size, rgb + opacity, velocity xyz + rotation.
    this.place = new Float32Array(capacity * PARTICLE_FLOATS.place)
    this.tint = new Float32Array(capacity * PARTICLE_FLOATS.tint)
    this.motion = new Float32Array(capacity * PARTICLE_FLOATS.motion)
    // 1 for lit smoke that covers the scene, 0 for glowing sparks.
    this.cover = new Float32Array(capacity)
    this.age = new Float32Array(capacity)
    this.life = new Float32Array(capacity)
    this.startSize = new Float32Array(capacity)
    this.endSize = new Float32Array(capacity)
    this.opacity = new Float32Array(capacity)
    this.spin = new Float32Array(capacity)
    this.floor = new Float32Array(capacity)
  }

  spread(amount) {
    return (this.random() * 2 - 1) * amount
  }

  // Returns the new slot, or -1 when full: dropping a puff is invisible, while
  // recycling a live one pops.
  spawn(x, y, z, vx, vy, vz, life) {
    if (this.count >= this.capacity) return -1
    const slot = this.count
    this.count += 1
    this.place.set([x, y, z, 0], slot * 4)
    this.motion.set([vx, vy, vz, 0], slot * 4)
    this.age[slot] = 0
    this.life[slot] = life
    return slot
  }

  puff(x, y, z, vx, vz, color, opacity, startSize, endSize) {
    const slot = this.spawn(
      x + this.spread(0.12),
      y,
      z + this.spread(0.12),
      vx + this.spread(0.7),
      0.9 + this.random() * 0.8,
      vz + this.spread(0.7),
      0.55 + this.random() * 0.55,
    )
    if (slot < 0) return
    this.tint.set([color.r, color.g, color.b, 0], slot * 4)
    this.cover[slot] = 1
    this.opacity[slot] = opacity
    this.startSize[slot] = startSize
    this.endSize[slot] = endSize * (0.8 + this.random() * 0.4)
    this.motion[slot * 4 + 3] = this.random() * Math.PI * 2
    this.spin[slot] = this.spread(1.4)
  }

  spark(x, y, z, vx, vy, vz, floor) {
    const slot = this.spawn(x, y, z, vx, vy, vz, 0.3 + this.random() * 0.5)
    if (slot < 0) return
    const heat = 0.22 + this.random() * 0.3
    this.tint.set([1, heat, heat * 0.22, 0], slot * 4)
    this.cover[slot] = 0
    this.opacity[slot] = 1
    this.startSize[slot] = 0.12
    this.endSize[slot] = 0.05
    this.spin[slot] = 0
    this.floor[slot] = floor
  }

  remove(slot) {
    this.count -= 1
    const last = this.count
    if (slot === last) return
    for (const packed of [this.place, this.tint, this.motion]) {
      packed.copyWithin(slot * 4, last * 4, last * 4 + 4)
    }
    for (const values of [
      this.cover, this.age, this.life, this.startSize,
      this.endSize, this.opacity, this.spin, this.floor,
    ]) values[slot] = values[last]
  }

  update(delta) {
    for (let slot = this.count - 1; slot >= 0; slot -= 1) {
      this.age[slot] += delta
      const progress = this.age[slot] / this.life[slot]
      if (progress >= 1) {
        this.remove(slot)
        continue
      }
      const offset = slot * 4
      const { motion, place } = this
      if (this.cover[slot] > 0) {
        const drag = Math.exp(-2.2 * delta)
        motion[offset] *= drag
        motion[offset + 1] *= drag
        motion[offset + 2] *= drag
        motion[offset + 3] += this.spin[slot] * delta
        // Fade in quickly, then thin out as the puff expands.
        this.tint[offset + 3] = this.opacity[slot]
          * Math.min(1, progress * 8) * (1 - progress) ** 1.5
      } else {
        motion[offset + 1] -= GRAVITY * delta
        if (place[offset + 1] <= this.floor[slot] && motion[offset + 1] < 0) {
          place[offset + 1] = this.floor[slot]
          motion[offset + 1] *= -0.4
        }
        this.tint[offset + 3] = this.opacity[slot] * (1 - progress)
      }
      place[offset] += motion[offset] * delta
      place[offset + 1] += motion[offset + 1] * delta
      place[offset + 2] += motion[offset + 2] * delta
      // Smoke expands fastest just after leaving the tyre.
      const growth = 1 - (1 - progress) ** 2
      place[offset + 3] = this.startSize[slot]
        + (this.endSize[slot] - this.startSize[slot]) * growth
    }
  }

  clear() {
    this.count = 0
  }
}
