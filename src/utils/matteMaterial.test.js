import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { skipSkyReflectionsWhenMatte } from './matteMaterial'

const compileFragment = (material) => {
  const shader = { fragmentShader: 'void main() {}' }
  skipSkyReflectionsWhenMatte(material)?.onBeforeCompile(shader)
  return shader.fragmentShader
}

describe('matte material reflections', () => {
  it('removes reflection lookups only from rough, non-metallic materials', () => {
    expect(compileFragment(new THREE.MeshStandardMaterial({ metalness: 0.08 })))
      .toMatch(/^#undef USE_ENVMAP\n/)
    for (const material of [
      new THREE.MeshStandardMaterial({ metalness: 0.62 }),
      new THREE.MeshPhysicalMaterial({ metalness: 0.02, clearcoat: 1 }),
      new THREE.MeshBasicMaterial(),
    ]) expect(compileFragment(material)).toBe('void main() {}')
  })

  it('ignores assets that are not materials', () => {
    for (const asset of [null, undefined, [], new THREE.Texture(), new THREE.BufferGeometry()]) {
      expect(skipSkyReflectionsWhenMatte(asset)).toBe(asset)
    }
  })
})
