import { racerTelemetry } from '../utils/racerTelemetry';
import { ghostRecorder } from '../utils/ghostLap';
import { finishChampionshipRound } from '../utils/championship';
import { create } from 'zustand';
import { loadLapRecords, saveLapRecords, recordSector } from '../utils/lapRecords';
import { handleCheckpointPass, sortRacersWithCheckpoints, getRacerRank } from '../utils/raceLogic';
import { RACE_LAPS, LAP_OPTIONS, DEFAULT_RACE_OPTIONS } from '../utils/raceConfig';
import { loadPreferences, normalizeRaceOptions, normalizeSettings, savePreferences } from '../utils/gamePreferences';
import {
  getPersonalBest, loadPersonalBests, sanitizePersonalBests, savePersonalBests, updatePersonalBest
} from '../utils/personalBests';
import { DEFAULT_TRACK_ID, isTrackId, TRACK_PRESETS } from '../utils/trackData';

export { PREFERENCES_STORAGE_KEY } from '../utils/gamePreferences';
export { PERSONAL_BEST_STORAGE_KEY } from '../utils/personalBests';

const createRacers = (gameMode = 'single') => [
  { id: 'player', lap: 1, nextCheckpointIndex: 1, lastCheckpointTime: 0, finished: false, totalTime: 0, currentTime: 0 },
  ...(gameMode === 'time_trial' ? [] : [
    { id: 'ai_1', lap: 1, nextCheckpointIndex: 1, lastCheckpointTime: 0, finished: false, totalTime: 0, currentTime: 0 },
    { id: 'ai_2', lap: 1, nextCheckpointIndex: 1, lastCheckpointTime: 0, finished: false, totalTime: 0, currentTime: 0 },
    { id: 'ai_3', lap: 1, nextCheckpointIndex: 1, lastCheckpointTime: 0, finished: false, totalTime: 0, currentTime: 0 }
  ])
];

const nextRaceSessionId = (value) => (
  Number.isSafeInteger(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER
    ? value + 1
    : 1
);

const normalizeTrackId = (trackId) => isTrackId(trackId) ? trackId : DEFAULT_TRACK_ID;

const TOUCH_CONTROL_NAMES = [
  'forward',
  'backward',
  'left',
  'right',
  'brake',
  'reset'
];
const TOUCH_CONTROL_NAME_SET = new Set(TOUCH_CONTROL_NAMES);

const createTouchControls = () => ({
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
  reset: false
});

const hasActiveTouchControl = (controls) => (
  controls && TOUCH_CONTROL_NAMES.some((name) => controls[name] === true)
);

const createRaceFields = (gameMode, selectedTrackId, personalBests) => ({
  gameMode,
  selectedTrackId,
  currentSplits: [],
  lastLapSplits: [],
  lastSector: 0,
  sectorTime: 0,
  sectorDelta: null,
  lap: 1,
  position: 1,
  totalRacers: gameMode === 'time_trial' ? 1 : 4,
  currentTime: 0,
  bestLapTime: getPersonalBest(personalBests, selectedTrackId),
  lastLapTime: 0,
  totalTime: 0,
  speed: 0,
  rpm: 0,
  gear: 1,
  nextCheckpointIndex: 1,
  totalCheckpoints: 10,
  isDrivingBackwards: false,
  touchControls: createTouchControls(),
  racers: createRacers(gameMode),
});

const createRaceReset = (state, {
  gameMode = state.gameMode,
  gameState = 'countdown',
  selectedTrackId = state.selectedTrackId,
} = {}) => {
  racerTelemetry.reset();
  const { raceOptions = DEFAULT_RACE_OPTIONS, personalBests } = state;
  return {
    ...createRaceFields(gameMode, normalizeTrackId(selectedTrackId), personalBests),
    gameState,
    raceSessionId: nextRaceSessionId(state.raceSessionId),
    maxLaps: LAP_OPTIONS.includes(raceOptions.laps) ? raceOptions.laps : RACE_LAPS,
    countdown: gameState === 'countdown' ? 3 : 0,
    personalBests: sanitizePersonalBests(personalBests),
  };
};

const finiteNonNegativeOr = (value, fallback) => (
  Number.isFinite(value) && value >= 0 ? value : fallback
);

const addFiniteNonNegative = (left, right, fallback) => {
  const sum = left + right;
  return Number.isFinite(sum) && sum >= 0 ? sum : fallback;
};

const getLeaderboardPosition = (racers, fallback = 1) => {
  const rank = getRacerRank(sortRacersWithCheckpoints(racers), 'player');
  return rank === -1 ? fallback : rank;
};

const getStandings = (state, racers, finished) => ({
  racers,
  position: getLeaderboardPosition(racers, state.position),
  championship: finished
    ? finishChampionshipRound(state.championship, racers)
    : state.championship,
  ...(finished ? { touchControls: createTouchControls() } : {}),
});

// An explicit finish includes the active lap without crossing a checkpoint.
const getFinishResult = (state) => {
  const accumulatedTime = finiteNonNegativeOr(state.totalTime, 0);
  const activeLapTime = finiteNonNegativeOr(state.currentTime, 0);
  const finalTotalTime = addFiniteNonNegative(
    accumulatedTime,
    activeLapTime,
    accumulatedTime
  );
  const finalLapTime = activeLapTime > 0 ? activeLapTime : state.lastLapTime;
  const bestLapTime = activeLapTime > 0
    && (!Number.isFinite(state.bestLapTime) || state.bestLapTime <= 0 || activeLapTime < state.bestLapTime)
    ? activeLapTime
    : finiteNonNegativeOr(state.bestLapTime, 0);
  const racers = state.racers.map((racer) => racer.id === 'player'
    ? {
        ...racer,
        lap: state.lap,
        nextCheckpointIndex: state.nextCheckpointIndex,
        finished: true,
        totalTime: finalTotalTime,
        currentTime: activeLapTime
      }
    : racer);
  const personalBests = updatePersonalBest(
    state.personalBests,
    state.selectedTrackId,
    finalLapTime
  );
  return {
    gameState: 'finished',
    totalTime: finalTotalTime,
    lastLapTime: finalLapTime,
    bestLapTime,
    personalBests,
    ...getStandings(state, racers, true),
  };
};

const getCheckpointResult = (state, nextState, index, ghostSamples) => {
  const finished = nextState.gameState === 'finished';
  const accumulatedTime = finiteNonNegativeOr(nextState.totalTime, 0);
  const absoluteCheckpointTime = finished
    ? accumulatedTime
    : addFiniteNonNegative(
        accumulatedTime,
        finiteNonNegativeOr(nextState.currentTime, 0),
        accumulatedTime
      );
  const racers = state.racers.map((racer) => racer.id === 'player'
    ? {
        ...racer,
        lap: nextState.lap,
        nextCheckpointIndex: nextState.nextCheckpointIndex,
        lastCheckpointTime: absoluteCheckpointTime,
        finished,
        totalTime: finiteNonNegativeOr(nextState.totalTime, racer.totalTime),
        currentTime: finiteNonNegativeOr(nextState.currentTime, racer.currentTime)
      }
    : racer);
  const sectorUpdate = recordSector(state, index);
  const lapCompleted = index === 0;
  const { lastLapTime } = nextState;
  const { lastLapSplits } = sectorUpdate;
  const personalBests = lapCompleted
    ? updatePersonalBest(state.personalBests, state.selectedTrackId, lastLapTime)
    : state.personalBests;
  const newRecord = lapCompleted && lastLapTime > 0
    && (!state.bestLapTime || lastLapTime < state.bestLapTime)
    && lastLapSplits?.length === 3
    && [0, 1, 2].every(i => lastLapSplits[i] > (lastLapSplits[i - 1] ?? 0));
  const lapRecords = newRecord
    ? {
        ...state.lapRecords,
        [state.selectedTrackId]: { time: lastLapTime, splits: lastLapSplits, samples: ghostSamples },
      }
    : state.lapRecords;

  return {
    ...nextState,
    ...sectorUpdate,
    lapRecords,
    personalBests,
    ...getStandings(state, racers, finished),
  };
};

const saveRaceRecords = (state, { personalBests, lapRecords = state.lapRecords }) => {
  if (lapRecords !== state.lapRecords) saveLapRecords(lapRecords);
  if (personalBests !== state.personalBests) savePersonalBests(personalBests);
};

const initialPersonalBests = loadPersonalBests();

export const useGameStore = create((set) => ({
  // The initial menu has no previous session. Apply the selected laps at race start.
  ...createRaceFields('single', DEFAULT_TRACK_ID, initialPersonalBests),
  gameState: 'menu', // 'menu', 'countdown', 'playing', 'paused', 'finished'
  raceSessionId: 0,
  maxLaps: RACE_LAPS,
  countdown: 3,
  ...loadPreferences(),
  personalBests: initialPersonalBests,
  lapRecords: loadLapRecords(),

  updateSettings: (settings) => set((state) => savePreferences(state, {
    settings: normalizeSettings({
      audio: typeof settings?.audio === 'string' ? Number(settings.audio) : settings?.audio,
      graphics: settings?.graphics,
    }, state.settings),
  })),

  setDrivingBackwards: (isBackwards) => set({ isDrivingBackwards: isBackwards === true }),

  // Touch input is kept separate from drei's keyboard state. The car combines
  // the sources at read time so releasing one device cannot cancel another.
  setTouchControl: (name, pressed) => set((state) => {
    if (!TOUCH_CONTROL_NAME_SET.has(name)) return state;
    const nextPressed = pressed === true;
    const currentControls = state.touchControls ?? createTouchControls();
    if (currentControls[name] === nextPressed) return state;
    return {
      touchControls: {
        ...currentControls,
        [name]: nextPressed
      }
    };
  }),
  releaseTouchControls: () => set((state) => (
    hasActiveTouchControl(state.touchControls)
      ? { touchControls: createTouchControls() }
      : state
  )),

  championship: null,
  startChampionship: () => set((state) => {
    if (state.gameState !== 'menu') return state;
    const trackIds = TRACK_PRESETS.map(track => track.id);
    return {
      ...createRaceReset(state, { gameMode: 'single', selectedTrackId: trackIds[0] }),
      championship: { round: 0, trackIds, results: [] },
    };
  }),
  nextChampionshipRound: () => set((state) => {
    const cup = state.championship;
    if (state.gameState !== 'finished' || !cup || cup.results.length !== cup.round + 1
      || cup.round + 1 >= cup.trackIds.length) return state;
    const round = cup.round + 1;
    return {
      ...createRaceReset(state, { gameMode: 'single', selectedTrackId: cup.trackIds[round] }),
      championship: { ...cup, round },
    };
  }),
  setGhostEnabled: (enabled) => set((state) => savePreferences(state, { ghostEnabled: enabled === true })),
  updateRaceOptions: (options) => set((state) => {
    if (state.gameState !== 'menu' || !options) return state;
    return savePreferences(state, { raceOptions: normalizeRaceOptions(options, state.raceOptions) });
  }),
  // Actions
  startGame: (mode = 'single') => set((state) => {
    if (state.gameState !== 'menu') return state;
    const safeMode = mode === 'time_trial' ? 'time_trial' : 'single';
    return { championship: null, ...createRaceReset(state, { gameMode: safeMode }) };
  }),
  restartRace: () => set((state) => ({
    championship: state.championship ? {
      ...state.championship,
      results: state.championship.results.slice(0, state.championship.round),
    } : null,
    ...createRaceReset(state),
  })),
  returnToMenu: () => set((state) => ({
    championship: null,
    ...createRaceReset(state, { gameState: 'menu' }),
  })),
  selectTrack: (trackId) => set((state) => {
    if (state.gameState !== 'menu') return state;
    const selectedTrackId = normalizeTrackId(trackId);
    return selectedTrackId === state.selectedTrackId ? state : { selectedTrackId };
  }),
  decrementCountdown: () => set((state) => {
    if (state.gameState !== 'countdown') return state;
    if (state.countdown <= 1) {
      return { countdown: 0, gameState: 'playing' };
    }
    return { countdown: state.countdown - 1 };
  }),
  pauseGame: () => set((state) => (
    state.gameState === 'playing' || state.gameState === 'countdown'
      ? { gameState: 'paused', touchControls: createTouchControls() }
      : state
  )),
  resumeGame: () => set((state) => (
    state.gameState === 'paused'
      ? { gameState: state.countdown > 0 ? 'countdown' : 'playing' }
      : state
  )),
  finishGame: () => set((state) => {
    if (state.gameState !== 'playing') return state;
    const result = getFinishResult(state);
    saveRaceRecords(state, result);
    return result;
  }),

  passCheckpoint: (index) => set((state) => {
    if (state.gameState !== 'playing') return state;
    const nextState = handleCheckpointPass(state, index);
    if (nextState === state) return state;

    // Complete every accepted lap so the recorder starts the next one at time zero,
    // even if this lap did not beat the current record.
    const ghostSamples = index === 0
      ? ghostRecorder.complete(state.raceSessionId, nextState.lastLapTime)
      : null;
    const result = getCheckpointResult(state, nextState, index, ghostSamples);
    saveRaceRecords(state, result);
    return result;
  }),

  updateRacerProgress: (
    id,
    lap,
    nextCheckpointIndex,
    lastCheckpointTime,
    finished,
    totalTime,
    currentTime,
    reportSessionId
  ) => set((state) => {
    if (state.gameState !== 'playing') return state;
    // Render-loop work from the previous race can arrive after a fast restart.
    // Callers that know their session must not be allowed to mutate the new one.
    if (reportSessionId !== undefined && reportSessionId !== state.raceSessionId) return state;
    if (!state.racers.some((racer) => racer.id === id)) return state;

    const normalizedCheckpointCount = Math.floor(state.totalCheckpoints);
    const checkpointCount = Number.isSafeInteger(normalizedCheckpointCount) && normalizedCheckpointCount > 0
      ? normalizedCheckpointCount
      : 10;
    const normalizedMaxLaps = Math.floor(state.maxLaps);
    const maxLaps = Number.isSafeInteger(normalizedMaxLaps) && normalizedMaxLaps >= 1
      ? normalizedMaxLaps
      : RACE_LAPS;
    const updatedRacers = state.racers.map(racer => {
      if (racer.id === id) {
        // Once a result is official it is immutable. A render-loop callback
        // already queued before the finish must not rewrite the result or rank.
        if (racer.finished) return racer;

        const currentLap = Number.isSafeInteger(racer.lap) && racer.lap >= 1 && racer.lap <= maxLaps
          ? racer.lap
          : 1;
        const normalizedLap = Math.floor(lap);
        if (!Number.isSafeInteger(normalizedLap)
          || normalizedLap < currentLap
          || normalizedLap > maxLaps) return racer;
        const candidateLap = normalizedLap;
        const currentCheckpoint = Number.isSafeInteger(racer.nextCheckpointIndex)
          && racer.nextCheckpointIndex >= 0
          && racer.nextCheckpointIndex < checkpointCount
          ? racer.nextCheckpointIndex
          : 1;
        const normalizedCheckpoint = Math.floor(nextCheckpointIndex);
        if (!Number.isSafeInteger(normalizedCheckpoint)
          || normalizedCheckpoint < 0
          || normalizedCheckpoint >= checkpointCount) return racer;
        const candidateCheckpoint = normalizedCheckpoint;
        const checkpointOrdinal = (checkpoint) => checkpoint === 0 ? checkpointCount : checkpoint;
        const lapAdvanced = candidateLap > currentLap;
        // Some harnesses/hydration paths provide an otherwise blank racer at
        // checkpoint zero. Let the first authoritative report establish its
        // real checkpoint; once any timing exists, progression is monotonic.
        const allowBlankCheckpointZeroRebase = currentLap === 1
          && currentCheckpoint === 0
          && finiteNonNegativeOr(racer.lastCheckpointTime, 0) === 0
          && finiteNonNegativeOr(racer.totalTime, 0) === 0
          && finiteNonNegativeOr(racer.currentTime, 0) === 0;
        const sameLapRegressed = !allowBlankCheckpointZeroRebase && !lapAdvanced
          && checkpointOrdinal(candidateCheckpoint) < checkpointOrdinal(currentCheckpoint);
        const hasFinishTime = Number.isFinite(totalTime) && totalTime >= 0;
        const acceptedTotalTime = finiteNonNegativeOr(racer.totalTime, 0);
        const acceptedCheckpointTime = finiteNonNegativeOr(racer.lastCheckpointTime, 0);
        // The player's authoritative lap/checkpoint state is advanced by
        // passCheckpoint. updateRacerProgress is only used to reconcile its
        // leaderboard entry during physical recovery, so it may legitimately
        // bridge more than one stored checkpoint after an interrupted frame.
        const isPlayerRecoveryReport = id === 'player';
        const isValidFinish = finished === true
          && hasFinishTime
          && candidateLap === maxLaps
          && candidateCheckpoint === 0
          && totalTime >= acceptedTotalTime
          && totalTime >= acceptedCheckpointTime
          && totalTime >= finiteNonNegativeOr(currentTime, 0);
        // A purported finish without a valid final time/position is rejected
        // atomically rather than partially moving the racer to the finish line.
        if (finished === true && !isValidFinish) return racer;
        if (!isPlayerRecoveryReport && !isValidFinish && (sameLapRegressed || (lapAdvanced
          && (candidateLap !== currentLap + 1 || candidateCheckpoint !== 1)))) return racer;
        const nextCurrentTime = finiteNonNegativeOr(currentTime, racer.currentTime);
        return {
          ...racer,
          lap: candidateLap,
          nextCheckpointIndex: candidateCheckpoint,
          lastCheckpointTime: Math.max(
            finiteNonNegativeOr(racer.lastCheckpointTime, 0),
            finiteNonNegativeOr(lastCheckpointTime, finiteNonNegativeOr(racer.lastCheckpointTime, 0))
          ),
          finished: isValidFinish,
          totalTime: Math.max(
            finiteNonNegativeOr(racer.totalTime, 0),
            finiteNonNegativeOr(totalTime, finiteNonNegativeOr(racer.totalTime, 0))
          ),
          // Within one lap elapsed time is monotonic. It may reset only after
          // a validated lap transition.
          currentTime: lapAdvanced
            ? nextCurrentTime
            : Math.max(finiteNonNegativeOr(racer.currentTime, 0), nextCurrentTime)
        };
      }
      return racer;
    });

    // Racer reports update official checkpoint/result data only. The player's
    // in-race HUD rank is authored by the continuous progress sampler in Car;
    // recomputing a checkpoint-only rank here would let a later AI callback in
    // the same frame overwrite a genuine on-track overtake.
    return { racers: updatedRacers };
  }),
  
  updatePosition: (newPos) => set((state) => {
    if (!Number.isInteger(newPos) || newPos < 1 || newPos > state.totalRacers) return state;
    if (state.position !== newPos) return { position: newPos };
    return state;
  }),
  
  updateTelemetry: (speed, rpm, gear) => set((state) => ({
    speed: finiteNonNegativeOr(speed, state.speed),
    rpm: finiteNonNegativeOr(rpm, state.rpm),
    gear: Number.isFinite(gear) && gear >= 1 ? Math.floor(gear) : state.gear
  })),
  // The vehicle controller used to publish time and telemetry through two
  // separate Zustand writes every frame. Keep one atomic frame report so HUD
  // subscribers and leaderboard listeners are notified only once.
  updateRaceFrame: (delta, speed, rpm, gear) => set((state) => {
    if (state.gameState !== 'playing') return state;
    const currentTime = Number.isFinite(delta) && delta > 0
      ? addFiniteNonNegative(state.currentTime, delta, state.currentTime)
      : state.currentTime;
    const nextSpeed = finiteNonNegativeOr(speed, state.speed);
    const nextRpm = finiteNonNegativeOr(rpm, state.rpm);
    const nextGear = Number.isFinite(gear) && gear >= 1 ? Math.floor(gear) : state.gear;
    if (currentTime === state.currentTime
      && nextSpeed === state.speed
      && nextRpm === state.rpm
      && nextGear === state.gear) return state;
    return { currentTime, speed: nextSpeed, rpm: nextRpm, gear: nextGear };
  }),
  incrementTime: (delta) => set((state) => {
    if (state.gameState !== 'playing' || !Number.isFinite(delta) || delta <= 0) return state;
    const currentTime = addFiniteNonNegative(state.currentTime, delta, state.currentTime);
    return currentTime === state.currentTime ? state : { currentTime };
  })
}));
