import * as THREE from 'three'
import { useSkyPanorama, SKY_DOME_THETA_LENGTH } from './skyPanorama'

export default function SkyBackdrop({ track, panorama }) {
  const texture = useSkyPanorama(track?.venue ?? 'apex', panorama)

  return (
    <mesh
      name="track-sky-backdrop"
      position={[track?.bounds?.centerX ?? 0, -15, track?.bounds?.centerZ ?? 0]}
      renderOrder={-1000}
      frustumCulled={false}
    >
      <sphereGeometry args={[1300, 40, 14, 0, Math.PI * 2, 0, SKY_DOME_THETA_LENGTH]} />
      <meshBasicMaterial
        map={texture}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  )
}
