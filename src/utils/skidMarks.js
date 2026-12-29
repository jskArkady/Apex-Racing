const VERTICES_PER_MARK = 4

// Ring buffer of road-aligned quads. Each wheel extends its own strip and the
// oldest rubber is overwritten once every quad has been used.
export class SkidMarkBuffer {
  constructor(capacity, { width = 0.3, minimumLength = 0.45 } = {}) {
    this.capacity = capacity
    this.halfWidth = width / 2
    this.minimumLength = minimumLength
    this.positions = new Float32Array(capacity * VERTICES_PER_MARK * 3)
    // Opacity and the time it was laid, for age-based fading.
    this.wear = new Float32Array(capacity * VERTICES_PER_MARK * 2)
    this.indices = new Uint16Array(capacity * 6)
    for (let mark = 0; mark < capacity; mark += 1) {
      const vertex = mark * VERTICES_PER_MARK
      this.indices.set(
        [vertex, vertex + 1, vertex + 2, vertex + 2, vertex + 1, vertex + 3],
        mark * 6,
      )
    }
    this.clear()
  }

  clear() {
    this.next = 0
    this.used = 0
    this.strips = new Map()
  }

  // Lays rubber up to the wheel's new position. Returns the written quad, or
  // -1 when nothing changed. A jump longer than `maximumLength` is a respawn.
  extend(wheelId, x, y, z, opacity, time, maximumLength = 6) {
    let strip = this.strips.get(wheelId)
    if (!strip) {
      strip = { active: false, x: 0, z: 0, leftX: 0, leftZ: 0, rightX: 0, rightZ: 0, opacity: 0 }
      this.strips.set(wheelId, strip)
    }
    if (!strip.active) {
      if (opacity > 0) this.start(strip, x, z)
      return -1
    }
    const dx = x - strip.x
    const dz = z - strip.z
    const length = Math.hypot(dx, dz)
    if (length > maximumLength) {
      strip.active = false
      return -1
    }
    if (length < this.minimumLength) {
      if (opacity <= 0 && strip.opacity <= 0) strip.active = false
      return -1
    }

    const sideX = -dz / length * this.halfWidth
    const sideZ = dx / length * this.halfWidth
    if (strip.fresh) {
      strip.leftX = strip.x - sideX
      strip.leftZ = strip.z - sideZ
      strip.rightX = strip.x + sideX
      strip.rightZ = strip.z + sideZ
      strip.fresh = false
    }
    const mark = this.next
    const position = mark * VERTICES_PER_MARK * 3
    const wear = mark * VERTICES_PER_MARK * 2
    const leftX = x - sideX
    const leftZ = z - sideZ
    const rightX = x + sideX
    const rightZ = z + sideZ
    this.positions.set([
      strip.leftX, y, strip.leftZ,
      strip.rightX, y, strip.rightZ,
      leftX, y, leftZ,
      rightX, y, rightZ,
    ], position)
    this.wear.set([
      strip.opacity, time, strip.opacity, time, opacity, time, opacity, time,
    ], wear)
    strip.x = x
    strip.z = z
    strip.leftX = leftX
    strip.leftZ = leftZ
    strip.rightX = rightX
    strip.rightZ = rightZ
    strip.opacity = opacity
    // The closing quad has already faded to zero.
    strip.active = opacity > 0
    this.next = (mark + 1) % this.capacity
    this.used = Math.min(this.capacity, this.used + 1)
    return mark
  }

  start(strip, x, z) {
    strip.active = true
    strip.fresh = true
    strip.x = x
    strip.z = z
    strip.opacity = 0
  }
}
