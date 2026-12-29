import React, { Suspense, useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
import * as THREE from 'three'
import { useGameStore } from './store/gameStore'
import LazyRaceScene from './components/LazyRaceScene'
import RaceSceneBoundary from './components/RaceSceneBoundary'
import RaceLighting from './components/RaceLighting'
import SkyBackdrop from './components/SkyBackdrop'
import { useSkyPanorama } from './components/skyPanorama'
import { keyboardMap, useRaceControls } from './components/useRaceControls'
import { useVisualCapture } from './components/useVisualCapture'
import MainMenu from './ui/MainMenu'
import HUD from './ui/HUD'
import PauseMenu from './ui/PauseMenu'
import EndScreen from './ui/EndScreen'
import { audioEngine } from './utils/AudioEngine'
import { getTrackPreset } from './utils/trackData'
import { GRAPHICS_QUALITY } from './utils/graphicsQuality'

const DEFAULT_TRACK_ENVIRONMENT = Object.freeze({
  skyColor: '#04070d',
  fogColor: '#080d15',
  fogNear: 240,
  fogFar: 880,
  stars: true,
  ambientColor: '#8fa8d2',
  ambientIntensity: 0.48,
  hemisphereSkyColor: '#a8c3ee',
  hemisphereGroundColor: '#252018',
  hemisphereIntensity: 0.74,
  sunColor: '#dce8ff',
  sunIntensity: 2.65,
  sunPosition: Object.freeze([-80, 120, -60]),
})

function NightStars() {
  const positions = useMemo(() => {
    const count = 720
    const points = new Float32Array(count * 3)
    let seed = 0x6d2b79f5
    for (let index = 0; index < count; index += 1) {
      seed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      seed ^= seed + Math.imul(seed ^ (seed >>> 7), 61 | seed)
      const first = ((seed ^ (seed >>> 14)) >>> 0) / 4294967296
      seed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      seed ^= seed + Math.imul(seed ^ (seed >>> 7), 61 | seed)
      const second = ((seed ^ (seed >>> 14)) >>> 0) / 4294967296
      const azimuth = first * Math.PI * 2
      const elevation = 0.12 + second * 1.25
      const radius = 620 + (index % 7) * 9
      points[index * 3] = Math.cos(azimuth) * Math.cos(elevation) * radius
      points[index * 3 + 1] = Math.sin(elevation) * radius
      points[index * 3 + 2] = Math.sin(azimuth) * Math.cos(elevation) * radius
    }
    return points
  }, [])

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#d7e3ff" size={1.35} sizeAttenuation transparent opacity={0.74} />
    </points>
  )
}

function App() {
  const [raceReady, setRaceReady] = useState(false)
  const [raceError, setRaceError] = useState(null)
  const gameState = useGameStore(state => state.gameState)
  const gameMode = useGameStore(state => state.gameMode)
  const selectedTrackId = useGameStore(state => state.selectedTrackId)
  const returnToMenu = useGameStore(state => state.returnToMenu)
  const audioVolume = useGameStore(state => state.settings.audio)
  const quality = useGameStore(state => GRAPHICS_QUALITY[state.settings.graphics] ?? GRAPHICS_QUALITY.high)
  const selectedTrack = useMemo(() => getTrackPreset(selectedTrackId), [selectedTrackId])
  const panorama = useSkyPanorama(selectedTrack.venue)
  const environment = useMemo(() => ({
    ...DEFAULT_TRACK_ENVIRONMENT,
    ...selectedTrack.environment,
  }), [selectedTrack])
  useEffect(() => {
    if (gameState === 'menu') setRaceError(null)
  }, [gameState])

  const visualCaptureRequest = useVisualCapture(gameState, selectedTrackId)

  useEffect(() => {
    audioEngine.setVolume(audioVolume)
  }, [audioVolume])

  const { canvasRef, onKeyboardChange, contextLost } = useRaceControls()
  const interrupted = contextLost || (raceError && gameState !== 'menu')
  return (
    <KeyboardControls map={keyboardMap} onChange={onKeyboardChange}>
      <Canvas
        ref={canvasRef}
        shadows={quality.shadowSize > 0}
        dpr={quality.dpr}
        frameloop={gameState === 'menu' || gameState === 'paused' || gameState === 'finished'
          ? 'demand'
          : 'always'}
        camera={{ position: [0, 5, 12], fov: 58, near: 0.1, far: 1600 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08
        }}
      >
        <color attach="background" args={[environment.skyColor]} />
        <fog attach="fog" args={[environment.fogColor, environment.fogNear, environment.fogFar]} />
        <SkyBackdrop track={selectedTrack} panorama={panorama} />
        {environment.stars && <NightStars />}
        <RaceLighting
          shadowSize={quality.shadowSize}
          environment={environment}
          track={selectedTrack}
          gameMode={gameMode}
        />
        
        {/* Physics and Game Objects */}
        {(gameState === 'playing' || gameState === 'countdown' || gameState === 'paused' || gameState === 'finished') && (
          <RaceSceneBoundary onError={setRaceError}>
            <Suspense fallback={null}>
              <LazyRaceScene
                track={selectedTrack}
                quality={quality}
                panorama={panorama}
                captureRequest={visualCaptureRequest}
                onReady={setRaceReady}
              />
            </Suspense>
          </RaceSceneBoundary>
        )}
        
      </Canvas>
      
      {/* 2D UI Overlay */}
      <div className="ui-layer">
        {!interrupted && gameState === 'menu' && <MainMenu />}
        {!interrupted && (gameState === 'playing' || gameState === 'countdown') && (raceReady ? <HUD /> : (
          <div className="menu-overlay">
            <section className="menu-content">
              <p role="status" aria-live="polite">Preparing race…</p>
              <button className="btn interactive" onClick={returnToMenu}>Back to Menu</button>
            </section>
          </div>
        ))}
        {interrupted && (
          <div className="menu-overlay">
            <section className="menu-content">
              <p role="alert">{contextLost
                ? 'Graphics interrupted. Waiting for the display to recover…'
                : 'The race could not load. Reload the game to try again.'}</p>
              <div className="menu-actions">
                <button className="btn btn-primary interactive" onClick={() => window.location.reload()}>Reload Game</button>
                {!contextLost && <button className="btn interactive" onClick={returnToMenu}>Back to Menu</button>}
              </div>
            </section>
          </div>
        )}
        {!interrupted && gameState === 'paused' && <PauseMenu />}
        {!interrupted && gameState === 'finished' && <EndScreen />}
      </div>
    </KeyboardControls>
  )
}

export default App
