import { Physics } from '@react-three/rapier'
import Car from './Car'
import GhostCar from './GhostCar'
import Track from './Track'
import Opponents from './Opponents'
import RaceEffects from './RaceEffects'
import RaceReflections from './RaceReflections'
import { useGameStore } from '../store/gameStore'
import { VEHICLE_DYNAMICS } from '../utils/vehicleDynamics'
import { GRAPHICS_QUALITY } from '../utils/graphicsQuality'

export default function RaceScene({ track, captureRequest, onReady, quality = GRAPHICS_QUALITY.high, panorama }) {
  const gameState = useGameStore(state => state.gameState)
  const gameMode = useGameStore(state => state.gameMode)

  return (
    <Physics
      paused={gameState === 'paused' || gameState === 'finished'}
      gravity={[0, -9.81, 0]}
      timeStep={VEHICLE_DYNAMICS.physicsStep}
    >
      <RaceReflections track={track} size={quality.reflectionSize} panorama={panorama} />
      <Track track={track} onReady={onReady} />
      <Car track={track} captureRequest={captureRequest} />
      {gameMode === 'time_trial' && <GhostCar />}
      {gameMode === 'single' && <Opponents track={track} visualDetail={quality.opponentDetail} />}
      <RaceEffects track={track} particleRate={quality.particleRate} />
    </Physics>
  )
}
