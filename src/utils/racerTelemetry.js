const MAX_PENDING_IMPACTS = 16

// Mutable, non-reactive samples owned by the active race. Controllers publish
// here; HUD and lighting sample without scheduling React work every frame.
export const racerTelemetry = {
  ghost: null,
  positions: {},
  progress: {},
  // Share of open sky above the player: 1 outdoors, lower inside a tunnel.
  skyExposure: 1,
  // Presentation samples for tyre effects, and contacts not yet drawn as sparks.
  motion: {},
  impacts: [],
  reset() {
    this.ghost = null
    this.positions = {}
    this.progress = {}
    this.skyExposure = 1
    this.motion = {}
    this.impacts.length = 0
  },
  remove(id) {
    delete this.positions[id]
    delete this.progress[id]
    delete this.motion[id]
  },
  // `reporter` is the car that felt the hit and `striker` the faster one. Rapier
  // reports a hit once per touched triangle; one burst per car is enough.
  addImpact(point, reporter, striker = reporter) {
    if (this.impacts.length >= MAX_PENDING_IMPACTS
      || this.impacts.some(impact => impact.reporter === reporter)) return
    this.impacts.push({
      reporter,
      x: point.x,
      z: point.z,
      vx: striker.vx,
      vz: striker.vz,
      speed: striker.speed,
    })
  },
}

// Browser QA gets detached read-only snapshots, never the live mutable bridge.
if (typeof window !== 'undefined') {
  Object.defineProperty(window, '__RACING_TELEMETRY__', {
    configurable: true,
    get: () => Object.freeze({
      positions: Object.freeze(Object.fromEntries(Object.entries(racerTelemetry.positions)
        .map(([id, pose]) => [id, Object.freeze({ ...pose })]))),
      ghost: racerTelemetry.ghost ? Object.freeze({ ...racerTelemetry.ghost }) : null,
      progress: Object.freeze({ ...racerTelemetry.progress }),
    }),
  })
}
