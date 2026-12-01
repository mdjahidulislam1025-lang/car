import { TRACK_CATALOG, VEHICLE_CATALOG } from '@street-racing/game-config';
import {
  TrackSpline,
  resolveCarCollisions,
  stepVehiclePhysics,
} from '@street-racing/physics';
import type {
  MultiplayerCarSnapshot,
  RaceRoom,
  RaceStateBroadcast,
  VehicleControlInput,
  VehiclePhysicsState,
} from '@street-racing/shared-types';
import { CheckpointValidator } from './CheckpointValidator';

export class RaceSimulation {
  public readonly roomId: string;
  public readonly trackId: string;
  private spline: TrackSpline;
  private totalLaps: number;
  private cars = new Map<string, VehiclePhysicsState>();
  private latestInputs = new Map<string, VehicleControlInput>();
  private checkpointValidator = new CheckpointValidator();
  private elapsedMs = 0;
  private finished = false;

  constructor(room: RaceRoom) {
    this.roomId = room.roomId;
    this.trackId = room.trackId;
    const track =
      TRACK_CATALOG.find((t) => t.trackId === room.trackId) ?? TRACK_CATALOG[0];
    this.totalLaps = track.laps;
    this.spline = new TrackSpline(track);

    room.players.forEach((player, idx) => {
      const spawn = this.spline.getSpawnTransform(idx);
      const state: VehiclePhysicsState = {
        id: player.uid,
        label: player.username,
        vehicleId: player.vehicleId,
        paintColor: player.paintColor,
        rimStyle: 'split_10',
        spoilerStyle: 'gt_wing',
        isPlayer: false,
        isAI: false,
        x: spawn.x,
        y: spawn.y,
        z: spawn.z,
        heading: spawn.heading,
        vx: 0,
        vz: 0,
        speedMs: 0,
        speedKmh: 0,
        rpm: 950,
        gear: 0,
        steerAngle: 0,
        wheelSpin: 0,
        nitro: 100,
        nitroActive: false,
        drifting: false,
        driftAngle: 0,
        braking: false,
        pitch: 0,
        roll: 0,
        lap: 1,
        checkpointIndex: 0,
        totalCheckpointsPassed: 0,
        trackProgress: 0,
        totalProgress: 0,
        finished: false,
        finishTimeMs: 0,
        bestLapMs: 0,
        currentLapStartMs: 0,
        wrongWay: false,
      };
      this.cars.set(player.uid, state);
      this.latestInputs.set(player.uid, {
        sequence: 0,
        throttle: 0,
        brake: 0,
        steering: 0,
        handbrake: false,
        nitro: false,
      });
    });
  }

  public setPlayerInput(uid: string, input: VehicleControlInput): void {
    if (this.cars.has(uid)) {
      this.latestInputs.set(uid, input);
    }
  }

  public step(dtSec: number): {
    broadcast: RaceStateBroadcast;
    allFinished: boolean;
  } {
    this.elapsedMs += dtSec * 1000;
    const allCars = Array.from(this.cars.values());

    for (const car of allCars) {
      if (car.finished) continue;
      const cat =
        VEHICLE_CATALOG.find((v) => v.vehicleId === car.vehicleId) ?? VEHICLE_CATALOG[0];
      const input = this.latestInputs.get(car.id) ?? {
        sequence: 0,
        throttle: 0,
        brake: 0,
        steering: 0,
        handbrake: false,
        nitro: false,
      };
      stepVehiclePhysics(
        car,
        input,
        cat.specifications,
        this.spline,
        this.totalLaps,
        this.elapsedMs,
        dtSec,
      );
      if (car.finished) {
        this.checkpointValidator.validateFinish(
          car,
          this.totalLaps,
          this.spline.checkpointCount,
        );
      }
    }

    resolveCarCollisions(allCars);

    const sorted = [...allCars].sort((a, b) => b.totalProgress - a.totalProgress);
    const snapshots: MultiplayerCarSnapshot[] = sorted.map((c, idx) => ({
      uid: c.id,
      username: c.label,
      vehicleId: c.vehicleId,
      paintColor: c.paintColor,
      x: Number(c.x.toFixed(2)),
      y: Number(c.y.toFixed(2)),
      z: Number(c.z.toFixed(2)),
      heading: Number(c.heading.toFixed(4)),
      speedKmh: c.speedKmh,
      steerAngle: Number(c.steerAngle.toFixed(3)),
      nitroActive: c.nitroActive,
      braking: c.braking,
      drifting: c.drifting,
      lap: c.lap,
      checkpointIndex: c.checkpointIndex,
      totalProgress: Number(c.totalProgress.toFixed(4)),
      position: idx + 1,
      finished: c.finished,
      finishTimeMs: c.finishTimeMs || undefined,
    }));

    const anyFinished = sorted.some((c) => c.finished);
    const allFinished = sorted.every((c) => c.finished);
    // End race 12s after first finisher or immediately when all finish
    const firstFinishTime = sorted.find((c) => c.finished)?.finishTimeMs ?? 0;
    const timedOutAfterLeader =
      anyFinished && firstFinishTime > 0 && this.elapsedMs - firstFinishTime > 12_000;

    if ((allFinished || timedOutAfterLeader) && !this.finished) {
      this.finished = true;
      for (const c of sorted) {
        if (!c.finished) {
          c.finished = true;
          c.finishTimeMs = Math.round(
            this.elapsedMs + Math.max(0.1, this.totalLaps - c.totalProgress) * 18000,
          );
        }
      }
    }

    return {
      broadcast: {
        roomId: this.roomId,
        serverTimeMs: Date.now(),
        elapsedMs: Math.round(this.elapsedMs),
        cars: snapshots,
      },
      allFinished: this.finished,
    };
  }

  public getFinalStandings() {
    const sorted = Array.from(this.cars.values()).sort(
      (a, b) => b.totalProgress - a.totalProgress,
    );
    return sorted.map((c, idx) => ({
      uid: c.id,
      username: c.label,
      vehicleId: c.vehicleId,
      position: idx + 1,
      finishTimeMs: c.finishTimeMs || Math.round(this.elapsedMs),
    }));
  }
}
