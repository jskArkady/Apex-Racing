import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGameStore } from '../store/gameStore'
import { ParticlePool } from '../utils/particlePool'
import { racerTelemetry } from '../utils/racerTelemetry'
import { SkidMarkBuffer } from '../utils/skidMarks'
import { ROAD_TOP_OFFSET } from './trackGeometry'

const PARTICLE_CAPACITY = 320
const SKID_CAPACITY = 900
const REAR_WHEELS = Object.freeze([
  Object.freeze({ side: -0.96, back: 1.28 }),
  Object.freeze({ side: 0.96, back: 1.28 }),
])
const SMOKE_PER_SECOND = 70
const DUST_PER_SECOND = 30
const SCRAPE_SPARKS_PER_SECOND = 90
const EFFECT_RANGE = 130
const SKID_SLIP_THRESHOLD = 0.16
const SKID_LEVEL = ROAD_TOP_OFFSET + 0.022
const MAX_EFFECT_STEP = 0.1
const MAX_TRAIL_SECONDS = 0.25

const particleVertexShader = /* glsl */`
  attribute vec4 place;
  attribute vec4 tint;
  attribute vec4 motion;
  attribute float cover;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vCover;
  varying float vHeight;
  uniform float ground;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vTint = tint;
    vCover = cover;
    vec4 mvPosition = viewMatrix * vec4(place.xyz, 1.0);
    vec2 corner = position.xy * place.w;
    if (cover > 0.5) {
      float s = sin(motion.w);
      float c = cos(motion.w);
      corner = mat2(c, s, -s, c) * corner;
      // Chase camera sits in the player's own smoke; thin what is on the lens.
      vTint.a *= smoothstep(1.2, 3.4, -mvPosition.z);
    } else {
      vec2 travel = (viewMatrix * vec4(motion.xyz, 0.0)).xy;
      float speed = length(travel);
      vec2 along = speed > 0.001 ? travel / speed : vec2(0.0, 1.0);
      corner = along * corner.y * (1.5 + speed * 0.8) + vec2(along.y, -along.x) * corner.x;
    }
    mvPosition.xy += corner;
    // World height of this corner: the view matrix's second column is world up.
    vHeight = place.y - ground + dot(viewMatrix[1].xy, corner);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const particleFragmentShader = /* glsl */`
  uniform sampler2D puff;
  uniform vec3 light;
  varying vec2 vUv;
  varying vec4 vTint;
  varying float vCover;
  varying float vHeight;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 centred = vUv * 2.0 - 1.0;
    float spark = 1.0 - smoothstep(0.2, 1.0, dot(centred, centred));
    float opacity = vTint.a * mix(spark, texture2D(puff, vUv).r, vCover);
    // Thin out towards the road instead of being sliced by it.
    opacity *= mix(1.0, smoothstep(0.0, 0.45, vHeight), vCover);
    if (opacity < 0.004) discard;
    gl_FragColor = vec4(vTint.rgb * light, 1.0);
    #include <tonemapping_fragment>
    // Filmic tone mapping would bleach a hot spark to white.
    if (vCover < 0.5) gl_FragColor.rgb = vTint.rgb;
    #include <colorspace_fragment>
    #include <fog_fragment>
    // Premultiplied: smoke covers what is behind it, sparks mostly add light.
    gl_FragColor = vec4(gl_FragColor.rgb * opacity, opacity * mix(0.6, 1.0, vCover));
  }
`

const skidVertexShader = /* glsl */`
  attribute vec2 wear;
  uniform float time;
  varying float vOpacity;
  #include <fog_pars_vertex>
  void main() {
    vOpacity = wear.x * (1.0 - smoothstep(18.0, 28.0, time - wear.y));
    vec4 mvPosition = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`

const skidFragmentShader = /* glsl */`
  varying float vOpacity;
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    if (vOpacity < 0.01) discard;
    gl_FragColor = vec4(vec3(0.006), vOpacity);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

// Soft, slightly lumpy disc. Built in code so no request can delay the start.
export function createPuffTexture(size = 64) {
  const data = new Uint8Array(size * size * 4)
  const lump = (x, y) => (
    Math.sin(x * 9.1 + Math.sin(y * 7.3) * 1.7) * Math.cos(y * 8.3 + Math.sin(x * 6.1) * 1.9)
  )
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size * 2 - 1
      const v = (y + 0.5) / size * 2 - 1
      const falloff = 1 - THREE.MathUtils.smoothstep(Math.hypot(u, v) + lump(u, v) * 0.1, 0.1, 0.92)
      const value = Math.round(falloff * (0.82 + lump(v * 1.7, u * 1.7) * 0.18) * 255)
      data.fill(value, (y * size + x) * 4, (y * size + x) * 4 + 4)
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.name = 'race-effects-puff'
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function createParticleAssets() {
  const pool = new ParticlePool(PARTICLE_CAPACITY)
  const geometry = new THREE.InstancedBufferGeometry()
  geometry.name = 'race-particle-geometry'
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(
    [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3,
  ))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.instanceCount = 0
  const packed = {
    place: new THREE.InstancedBufferAttribute(pool.place, 4),
    tint: new THREE.InstancedBufferAttribute(pool.tint, 4),
    motion: new THREE.InstancedBufferAttribute(pool.motion, 4),
    cover: new THREE.InstancedBufferAttribute(pool.cover, 1),
  }
  for (const [name, attribute] of Object.entries(packed)) {
    attribute.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
  }
  const puff = createPuffTexture()
  const material = new THREE.ShaderMaterial({
    name: 'race-particle-material',
    vertexShader: particleVertexShader,
    fragmentShader: particleFragmentShader,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      puff: { value: puff },
      light: { value: new THREE.Color('#ffffff') },
      ground: { value: SKID_LEVEL },
    },
    transparent: true,
    depthWrite: false,
    fog: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  })
  return { attributes: Object.values(packed), geometry, material, pool, puff }
}

function createSkidAssets() {
  const marks = new SkidMarkBuffer(SKID_CAPACITY)
  const geometry = new THREE.BufferGeometry()
  geometry.name = 'race-skid-mark-geometry'
  const positions = new THREE.BufferAttribute(marks.positions, 3).setUsage(THREE.DynamicDrawUsage)
  const wear = new THREE.BufferAttribute(marks.wear, 2).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('wear', wear)
  geometry.setIndex(new THREE.BufferAttribute(marks.indices, 1))
  geometry.setDrawRange(0, 0)
  const material = new THREE.ShaderMaterial({
    name: 'race-skid-mark-material',
    vertexShader: skidVertexShader,
    fragmentShader: skidFragmentShader,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      time: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  return { geometry, marks, material, positions, wear }
}

// Tyre smoke is only as bright as the sky and lamps that light it.
export function getSmokeLight(environment) {
  return environment.stars ? 0.34 : 0.86
}

// Smoke, kerb dust, sparks and rubber for every car in two draw calls.
export default function RaceEffects({ track, particleRate = 1 }) {
  const particles = useMemo(createParticleAssets, [])
  const skids = useMemo(createSkidAssets, [])
  const particleMeshRef = useRef()
  const sessionRef = useRef(null)
  const debtsRef = useRef(new Map())
  const smokeColor = useMemo(() => new THREE.Color('#d9dde0'), [])
  const dustColor = useMemo(
    () => new THREE.Color(track.theme.groundColor).lerp(new THREE.Color('#cbbfa6'), 0.45),
    [track],
  )
  const smokeLight = getSmokeLight(track.environment)

  useEffect(() => () => {
    particles.geometry.dispose()
    particles.material.dispose()
    particles.puff.dispose()
    skids.geometry.dispose()
    skids.material.dispose()
  }, [particles, skids])

  useFrame((_, delta) => {
    const { gameState, raceSessionId } = useGameStore.getState()
    const { pool } = particles
    const { marks } = skids
    const time = skids.material.uniforms.time
    if (sessionRef.current !== raceSessionId) {
      sessionRef.current = raceSessionId
      pool.clear()
      marks.clear()
      debtsRef.current.clear()
      racerTelemetry.impacts.length = 0
      time.value = 0
      skids.geometry.setDrawRange(0, 0)
      particles.geometry.instanceCount = 0
    }
    if (gameState !== 'playing' || !(delta > 0)) return
    const step = Math.min(delta, MAX_EFFECT_STEP)
    const trail = Math.min(delta, MAX_TRAIL_SECONDS)
    time.value += delta

    const viewer = racerTelemetry.motion.player
    for (const id in racerTelemetry.motion) {
      const motion = racerTelemetry.motion[id]
      if (viewer && Math.hypot(motion.x - viewer.x, motion.z - viewer.z) > EFFECT_RANGE) continue
      let debt = debtsRef.current.get(id)
      if (!debt) {
        debt = { smoke: 0, dust: 0, sparks: 0 }
        debtsRef.current.set(id, debt)
      }
      const rightX = -motion.forwardZ
      const rightZ = motion.forwardX
      debt.smoke += motion.slip > 0.12 ? motion.slip * SMOKE_PER_SECOND * step * particleRate : 0
      debt.dust += motion.dust * DUST_PER_SECOND * step * particleRate
      debt.sparks += motion.scrape * SCRAPE_SPARKS_PER_SECOND * step * particleRate

      for (const [index, wheel] of REAR_WHEELS.entries()) {
        const wheelX = motion.x + rightX * wheel.side - motion.forwardX * wheel.back
        const wheelZ = motion.z + rightZ * wheel.side - motion.forwardZ * wheel.back
        const opacity = motion.slip > SKID_SLIP_THRESHOLD ? 0.2 + motion.slip * 0.5 : 0
        const mark = marks.extend(
          `${id}:${index}`,
          wheelX,
          SKID_LEVEL,
          wheelZ,
          opacity,
          time.value,
          4 + motion.speed * delta * 2,
        )
        if (mark >= 0) {
          skids.positions.addUpdateRange(mark * 12, 12)
          skids.wear.addUpdateRange(mark * 8, 8)
          skids.positions.needsUpdate = true
          skids.wear.needsUpdate = true
        }
      }

      const emitFromWheel = (wheel, color, opacity, startSize, endSize) => {
        // Spread births along this frame's travel so fast cars leave a trail
        // instead of one cloud per rendered frame.
        const lag = pool.random() * trail
        pool.puff(
          motion.x + rightX * wheel.side - motion.forwardX * wheel.back - motion.vx * lag,
          SKID_LEVEL + 0.16,
          motion.z + rightZ * wheel.side - motion.forwardZ * wheel.back - motion.vz * lag,
          motion.vx * 0.38,
          motion.vz * 0.38,
          color,
          opacity,
          startSize,
          endSize,
        )
      }
      for (; debt.smoke >= 1; debt.smoke -= 1) {
        emitFromWheel(REAR_WHEELS[pool.random() < 0.5 ? 0 : 1], smokeColor, 0.24 + motion.slip * 0.4, 0.5, 2.3)
      }
      for (; debt.dust >= 1; debt.dust -= 1) {
        emitFromWheel(motion.edgeSide < 0 ? REAR_WHEELS[0] : REAR_WHEELS[1], dustColor, 0.34, 0.35, 1.7)
      }
      const contactX = rightX * motion.contactRight + motion.forwardX * motion.contactForward
      const contactZ = rightZ * motion.contactRight + motion.forwardZ * motion.contactForward
      for (; debt.sparks >= 1; debt.sparks -= 1) {
        const lag = pool.random() * trail
        pool.spark(
          motion.x + contactX - motion.vx * lag,
          SKID_LEVEL + 0.25 + pool.random() * 0.35,
          motion.z + contactZ - motion.vz * lag,
          motion.vx * 0.72 - contactX * 1.2 + pool.spread(1.6),
          1 + pool.random() * 2.6,
          motion.vz * 0.72 - contactZ * 1.2 + pool.spread(1.6),
          SKID_LEVEL,
        )
      }
    }

    for (const impact of racerTelemetry.impacts) {
      const sparks = Math.round(Math.min(26, (impact.speed - 3) * 1.1) * particleRate)
      for (let index = 0; index < sparks; index += 1) {
        pool.spark(
          impact.x,
          SKID_LEVEL + 0.2 + pool.random() * 0.5,
          impact.z,
          impact.vx * 0.5 + pool.spread(4.5),
          1.2 + pool.random() * 4,
          impact.vz * 0.5 + pool.spread(4.5),
          SKID_LEVEL,
        )
      }
    }
    racerTelemetry.impacts.length = 0

    pool.update(step)
    particles.geometry.instanceCount = pool.count
    // Left visible until racing starts so the empty draw compiles its shader.
    if (particleMeshRef.current) particleMeshRef.current.visible = pool.count > 0
    if (pool.count > 0) {
      for (const attribute of particles.attributes) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, pool.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
      particles.material.uniforms.light.value.setScalar(
        smokeLight * THREE.MathUtils.lerp(0.4, 1, racerTelemetry.skyExposure),
      )
    }
    skids.geometry.setDrawRange(0, marks.used * 6)
  })

  return (
    <group name="race-effects">
      <mesh
        name="race-skid-marks"
        geometry={skids.geometry}
        material={skids.material}
        // After the painted road, before every car and glow.
        renderOrder={-0.5}
        frustumCulled={false}
      />
      <mesh
        ref={particleMeshRef}
        name="race-particles"
        geometry={particles.geometry}
        material={particles.material}
        renderOrder={3}
        frustumCulled={false}
      />
    </group>
  )
}
