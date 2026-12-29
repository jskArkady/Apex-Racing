import { useLayoutEffect, useRef, useState } from 'react'
import { useGameStore } from '../store/gameStore'
import { LAP_OPTIONS, AI_DIFFICULTIES } from '../utils/raceConfig'
import { GRAPHICS_QUALITY } from '../utils/graphicsQuality'
import { TRACK_PRESETS } from '../utils/trackData'
import { formatTime } from '../utils/formatTime'
import { getTrackPreviewData } from '../utils/trackPreviewData'
import { getMenuHero } from '../assets/menuHeroes'
import CircuitPreview from './CircuitPreview'

export { createTrackPreview, projectPreviewPoint, TRACK_PREVIEW_PILL_SIZE } from './CircuitPreview'

export default function MainMenu() {
  const ghostEnabled = useGameStore(state => state.ghostEnabled)
  const setGhostEnabled = useGameStore(state => state.setGhostEnabled)
  const raceOptions = useGameStore(state => state.raceOptions)
  const updateRaceOptions = useGameStore(state => state.updateRaceOptions)
  const startChampionship = useGameStore(state => state.startChampionship)
  const startGame = useGameStore(state => state.startGame)
  const selectedTrackId = useGameStore(state => state.selectedTrackId)
  const selectTrack = useGameStore(state => state.selectTrack)
  const settings = useGameStore(state => state.settings)
  const lapRecords = useGameStore(state => state.lapRecords)
  const personalBests = useGameStore(state => state.personalBests)
  const updateSettings = useGameStore(state => state.updateSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButton = useRef(null)
  const settingsPanel = useRef(null)
  useLayoutEffect(() => {
    if (settingsOpen) settingsPanel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [settingsOpen])
  const [failedHeroId, setFailedHeroId] = useState(null)
  const selectedTrack = TRACK_PRESETS.find(track => track.id === selectedTrackId) ?? TRACK_PRESETS[0]
  const selectedPersonalBest = personalBests?.[selectedTrack.id] ?? 0
  const ghostRecord = lapRecords[selectedTrack.id]
  const ghostAvailable = ghostRecord?.time === selectedPersonalBest && ghostRecord?.samples?.length > 1
  const menuHero = failedHeroId === selectedTrack.id ? null : getMenuHero(selectedTrack.id)
  const handleTrackOptionKeyDown = (event, currentIndex) => {
    let nextIndex = null
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TRACK_PRESETS.length
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TRACK_PRESETS.length) % TRACK_PRESETS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = TRACK_PRESETS.length - 1
    }

    if (nextIndex === null) return
    event.preventDefault()
    selectTrack(TRACK_PRESETS[nextIndex].id)
    event.currentTarget.parentElement
      ?.querySelectorAll('[role="radio"]')
      [nextIndex]?.focus()
  }

  return (
    <main
      className={`menu-overlay main-menu${menuHero ? ' main-menu-with-hero' : ''}`}
      data-menu-hero={menuHero ? selectedTrack.id : undefined}
    >
      {menuHero && (
        <picture className="menu-hero" aria-hidden="true">
          <source
            media="(orientation: portrait)"
            type="image/webp"
            srcSet={menuHero.portrait.srcSet}
            sizes="100vw"
          />
          <img
            className="menu-hero-image"
            src={menuHero.wide.src}
            srcSet={menuHero.wide.srcSet}
            sizes="100vw"
            width={menuHero.wide.width}
            height={menuHero.wide.height}
            alt=""
            aria-hidden="true"
            decoding="async"
            fetchPriority="high"
            loading="eager"
            draggable={false}
            onError={() => setFailedHeroId(selectedTrack.id)}
          />
        </picture>
      )}
      <section className="menu-content" aria-labelledby="game-title">
        <div className="menu-heading">
          <span className="eyebrow">{selectedTrack.shortName} · {raceOptions.laps} {raceOptions.laps === 1 ? 'lap' : 'laps'}</span>
          <h1 className="menu-title" id="game-title">APEX RACING</h1>
          <p>{selectedTrack.description}</p>
          <p className="menu-personal-best">
            <span>Personal best</span>
            <strong>{selectedPersonalBest > 0 ? formatTime(selectedPersonalBest) : 'NO TIME SET'}</strong>
          </p>
          <div className="driving-hint" aria-label="Quick controls">
            <span><kbd>WASD</kbd> Drive</span>
            <span><kbd>R</kbd> Recover</span>
            <span><kbd>Esc</kbd> Pause</span>
          </div>
          <div className="touch-hint">Hold ACCEL and steer with the arrows. Tap ↻ to recover.</div>
        </div>

        <div className="mode-panel">
        <div className="race-options">
          <label className="ghost-option"><input type="checkbox" checked={ghostEnabled} onChange={event => setGhostEnabled(event.target.checked)} />Personal best ghost (Time Trial)</label>
          <p className="ghost-hint">{ghostAvailable ? 'Saved best-lap ghost ready' : 'Set a new best without recovery to save a ghost.'}</p>
          <label>Laps
            <select value={raceOptions.laps} onChange={event => updateRaceOptions({ laps: Number(event.target.value) })}>
              {LAP_OPTIONS.map(laps => <option key={laps} value={laps}>{laps}</option>)}
            </select>
          </label>
          <label>AI difficulty
            <select value={raceOptions.difficulty} onChange={event => updateRaceOptions({ difficulty: event.target.value })}>
              {Object.entries(AI_DIFFICULTIES).map(([value, option]) => <option key={value} value={value}>{option.label}</option>)}
            </select>
          </label>
        </div>
        <div className="menu-actions" aria-label="Choose race mode">
          <button aria-label="Start Race" aria-describedby="start-race-description" className="btn btn-primary interactive" onClick={() => startGame('single')}>
            <span>Start Race</span><small id="start-race-description">4-car grid · {raceOptions.laps} {raceOptions.laps === 1 ? 'lap' : 'laps'}</small>
          </button>
          <button aria-label="Time Trial" aria-describedby="time-trial-description" className="btn interactive" onClick={() => startGame('time_trial')}>
            <span>Time Trial</span><small id="time-trial-description">Race the clock</small>
          </button>
          <button className="btn championship-mode interactive" onClick={startChampionship}>
            <span>Championship</span><small>{TRACK_PRESETS.length} circuits · 10 / 6 / 4 / 2 points</small>
          </button>
          <button
            ref={settingsButton}
            className="btn btn-quiet settings-toggle interactive"
            aria-label="Settings"
            aria-expanded={settingsOpen}
            aria-controls="race-settings"
            onClick={() => setSettingsOpen(open => !open)}
          >
            Settings <small>Graphics · Audio · Controls</small>
          </button>
        </div>

        </div>

        {settingsOpen ? (
          <aside ref={settingsPanel} className="settings-panel" id="race-settings" aria-labelledby="settings-title">
            <h2 id="settings-title">Settings</h2>
            <label className="graphics-setting">
              Graphics
              <select
                autoFocus
                value={settings.graphics ?? 'high'}
                onChange={event => updateSettings({ graphics: event.target.value })}
                aria-describedby="quality-hint"
              >
                {Object.entries(GRAPHICS_QUALITY).map(([id, preset]) => (
                  <option key={id} value={id}>{preset.label}</option>
                ))}
              </select>
            </label>
            <p id="quality-hint" aria-live="polite">
              {settings.graphics === 'low' ? 'Lower resolution, no shadows or sky reflections.'
                : settings.graphics === 'medium' ? 'Reduced shadows, reflections and effects.'
                  : 'Full shadows, reflections and effects.'}
            </p>
            <label className="range-setting">
              <span>Audio <output>{settings.audio}%</output></span>
              <input
                type="range"
                aria-label="Audio volume"
                min="0"
                max="100"
                value={settings.audio}
                onChange={event => updateSettings({ audio: Number(event.target.value) })}
              />
            </label>
            <section className="driving-guide" aria-labelledby="controls-title">
              <h2 id="controls-title">Controls</h2>
              <p className="touch-hint">Hold ACCEL to drive, use ← and → to steer, and hold BRAKE to reverse. Tap ↻ to recover or Ⅱ to pause.</p>
              <dl>
                <div><dt>Accelerate</dt><dd><kbd>W</kbd> <kbd>↑</kbd></dd></div>
                <div><dt>Steer</dt><dd><kbd>A</kbd> <kbd>D</kbd> <kbd>←</kbd> <kbd>→</kbd></dd></div>
                <div><dt>Brake / reverse</dt><dd><kbd>S</kbd> <kbd>↓</kbd></dd></div>
                <div><dt>Brake</dt><dd><kbd>Space</kbd></dd></div>
                <div><dt>Recover car</dt><dd><kbd>R</kbd></dd></div>
                <div><dt>Pause / resume</dt><dd><kbd>Esc</kbd></dd></div>
              </dl>
              <p>Recover at the last checkpoint or the starting grid. This lap won’t save a ghost.</p>
            </section>
            <button className="btn interactive" onClick={() => {
              setSettingsOpen(false)
              settingsButton.current?.focus()
            }}>Done</button>
          </aside>
        ) : (
          <aside className="controls-guide track-picker-panel" aria-labelledby="track-picker-title">
            <h2 id="track-picker-title">Circuit</h2>
            <CircuitPreview track={selectedTrack} />
            <div className="track-picker" role="radiogroup" aria-label="Choose circuit">
              {TRACK_PRESETS.map((track, index) => (
                <button
                  key={track.id}
                  type="button"
                  className={'track-option interactive ' + (track.id === selectedTrackId ? 'track-option-active' : '')}
                  role="radio"
                  aria-checked={track.id === selectedTrackId}
                  aria-label={`Select ${track.name}`}
                  aria-describedby={`track-description-${track.id}`}
                  tabIndex={track.id === selectedTrackId ? 0 : -1}
                  onClick={() => selectTrack(track.id)}
                  onKeyDown={event => handleTrackOptionKeyDown(event, index)}
                >
                  <span className="track-option-title">
                    <span className="track-option-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="track-option-name">{track.name}</span>
                    <span className="track-option-code">{getTrackPreviewData(track.id).code}</span>
                  </span>
                  <small id={`track-description-${track.id}`}>
                    {track.id === selectedTrackId ? <strong className="track-option-selected">Selected · </strong> : null}
                    {track.inspiration}
                  </small>
                </button>
              ))}
            </div>
            <p className="track-fidelity">{selectedTrack.fidelityMarkers.join(' · ')}</p>
          </aside>
        )}
      </section>
    </main>
  )
}
