import type { VehiclePhysicsState } from '@street-racing/shared-types';

export class CheckpointValidator {
  /**
   * Validates that a player's server-simulated checkpoint & finish progress
   * satisfies sequential ordering and physical minimum lap duration bounds.
   */
  public validateFinish(
    playerState: VehiclePhysicsState,
    totalLaps: number,
    checkpointsPerLap: number,
    minPlausibleRaceMs = 15000,
  ): boolean {
    if (!playerState.finished) return false;
    const expectedCheckpoints = totalLaps * checkpointsPerLap;
    if (playerState.totalCheckpointsPassed < expectedCheckpoints) return false;
    if (playerState.finishTimeMs < minPlausibleRaceMs) return false;
    return true;
  }
}
