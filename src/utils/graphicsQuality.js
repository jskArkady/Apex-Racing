// Only presentation varies. Physics, track collision geometry and timing stay identical.
export const GRAPHICS_QUALITY = Object.freeze({
  low: {
    label: 'Low', dpr: 0.75, shadowSize: 0, reflectionSize: 0,
    opponentDetail: 'low', particleRate: 0.25,
  },
  medium: {
    label: 'Medium', dpr: 1, shadowSize: 768, reflectionSize: 128,
    opponentDetail: 'race', particleRate: 0.5,
  },
  high: {
    label: 'High', dpr: [1, 1.25], shadowSize: 1536, reflectionSize: 256,
    opponentDetail: 'race', particleRate: 1,
  },
})
