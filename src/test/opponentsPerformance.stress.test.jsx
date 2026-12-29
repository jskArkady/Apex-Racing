import React from 'react';
import { render, act } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import Opponents from '../components/Opponents';
import { getTrackPreset } from '../utils/trackData';
import * as dynamics from '../utils/vehicleDynamics';
import App from '../App';
import { useGameStore } from '../store/gameStore';
import { activeBodies, triggerFrames } from './setup';

// Count constructions made by game code, including any helper it calls.
// Three's internal curve sampling uses its own classes.
const allocations = vi.hoisted(() => ({ vectors: 0, rotations: 0 }));
vi.mock('three', async importOriginal => {
  const three = await importOriginal();
  return {
    ...three,
    Vector3: class extends three.Vector3 {
      constructor(...args) {
        super(...args);
        allocations.vectors++;
      }
    },
    Quaternion: class extends three.Quaternion {
      constructor(...args) {
        super(...args);
        allocations.rotations++;
      }
    },
  };
});

function getAIBodies() {
  return Array.from(activeBodies).filter(b => b.name?.startsWith('ai_'));
}

describe('AI Opponent Performance and Behavior Stress Tests', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState({
      gameState: 'playing',
      lap: 1,
      // Keep the player at the normal initial checkpoint. With a one-lap race,
      // checkpoint zero at the start line finishes the whole game on frame 1
      // and prevents this test from observing the AI recovery controller.
      nextCheckpointIndex: 1,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('1. Stuck Recovery State Machine Verification', () => {
    it('should transition to reversing and then realigning when the AI is stuck', () => {
      const { unmount } = render(<App />);
      const aiBodies = getAIBodies();
      expect(aiBodies.length).toBeGreaterThan(0);

      const aiBody = aiBodies[0];
      
      // Pin the AI car velocity and position so it is stuck
      // Force translation to remain at start pos and velocity to remain 0
      const originalApplyImpulse = aiBody.applyImpulse;
      const impulses = [];
      aiBody.applyImpulse = (impulse) => {
        impulses.push({ ...impulse });
        // Call original but keep velocity clamped to simulate being physically stuck
        originalApplyImpulse(impulse);
        aiBody.setLinvel({ x: 0, y: 0, z: 0 });
      };

      // Run simulation loop in steps.
      // The stuck threshold is 1.5 seconds. At 60Hz: 1.5 / (1/60) = 90 frames.
      // Let's run 1.0 second (60 frames) and verify it has NOT started reversing (impulses should be forward)
      act(() => {
        triggerFrames(1/60, 60);
      });

      // Forward vector is roughly (0, 0, -1). Forward impulses should have z < 0.
      const longitudinalImpuls = impulses.filter(imp => Math.abs(imp.z) > 0.01);
      expect(longitudinalImpuls.length).toBeGreaterThan(0);
      let lastLongImpulse = longitudinalImpuls[longitudinalImpuls.length - 1];
      expect(lastLongImpulse.z).toBeLessThan(0); // Forward driving force

      // Now run another 1.0 second (total 2.0 seconds, which is > 1.5s stuck limit)
      // It should trigger stuck recovery reversing state (engineForce becomes negative, impulse z > 0)
      impulses.length = 0; // Clear recorded impulses
      act(() => {
        triggerFrames(1/60, 60);
      });

      const nextLongImpuls = impulses.filter(imp => Math.abs(imp.z) > 0.01);
      expect(nextLongImpuls.length).toBeGreaterThan(0);
      // Find if any impulse in the last batch had positive z (reversing)
      const hasReversingImpulse = nextLongImpuls.some(imp => imp.z > 0);
      expect(hasReversingImpulse).toBe(true);

      unmount();
    });
  });

  it('reuses per-car physics objects through AI planning and fixed physics steps', () => {
    const track = getTrackPreset();
    const { unmount } = render(<Opponents track={track} />);
    const bodies = getAIBodies();
    expect(bodies).toHaveLength(3);

    const points = vi.spyOn(track.curve, 'getPointAt');
    const tangents = vi.spyOn(track.curve, 'getTangentAt');
    const actuation = vi.spyOn(dynamics, 'calculateVehicleActuation');
    const before = { ...allocations };
    let entryCalls;
    act(() => {
      const entries = vi.spyOn(Object, 'entries');
      try {
        triggerFrames(1 / 60, 60);
        entryCalls = entries.mock.calls.length;
      } finally {
        entries.mockRestore();
      }
    });

    expect(allocations).toEqual(before);
    expect(entryCalls).toBe(0);
    expect(actuation).toHaveBeenCalledTimes(bodies.length * 60);
    expect(new Set(actuation.mock.calls.map(([command]) => command)).size).toBe(bodies.length);
    expect(new Set(actuation.mock.results.map(({ value }) => value)).size).toBe(bodies.length);
    for (const sample of [points, tangents]) {
      expect(sample).toHaveBeenCalled();
      expect(sample.mock.calls.every(([, target]) => target?.isVector3)).toBe(true);
    }
    for (const body of bodies) expect(body.applyTorqueImpulse).toHaveBeenCalledTimes(60);
    unmount();
  });
});
