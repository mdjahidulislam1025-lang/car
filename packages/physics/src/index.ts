import type {
  AIDifficulty,
  TrackDefinition,
  Vec3Tuple,
  VehicleControlInput,
  VehiclePhysicsState,
  VehicleSpecifications,
} from '@street-racing/shared-types';

export interface SplineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  t: number; // 0..1
  dist: number;
}

export class TrackSpline {
  public readonly samples: SplineSample[] = [];
  public readonly totalLength: number = 0;
  public readonly roadWidth: number;
  public readonly checkpointCount: number;

  constructor(track: TrackDefinition, sampleCount = 240) {
    this.roadWidth = track.roadWidth;
    this.checkpointCount = track.checkpointCount;
    const pts = track.waypoints;
    const n = pts.length;

    const rawPoints: Vec3Tuple[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const u = (i / sampleCount) * n;
      const seg = Math.floor(u) % n;
      const localT = u - Math.floor(u);

      const p0 = pts[(seg - 1 + n) % n];
      const p1 = pts[seg];
      const p2 = pts[(seg + 1) % n];
      const p3 = pts[(seg + 2) % n];

      rawPoints.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
      });
    }

    let accumDist = 0;
    for (let i = 0; i < sampleCount; i++) {
      const curr = rawPoints[i];
      const next = rawPoints[(i + 1) % sampleCount];
      const prev = rawPoints[(i - 1 + sampleCount) % sampleCount];

      if (i > 0) {
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dz = curr.z - prev.z;
        accumDist += Math.hypot(dx, dy, dz);
      }

      const tdx = next.x - prev.x;
      const tdy = next.y - prev.y;
      const tdz = next.z - prev.z;
      const len = Math.hypot(tdx, tdy, tdz) || 1;
      const tx = tdx / len;
      const ty = tdy / len;
      const tz = tdz / len;

      // Right vector on XZ plane (tangent x up(0,1,0)) => (-tz, 0, tx) normalized
      const rLen = Math.hypot(-tz, tx) || 1;
      const rx = -tz / rLen;
      const rz = tx / rLen;

      this.samples.push({
        x: curr.x,
        y: curr.y,
        z: curr.z,
        tx,
        ty,
        tz,
        rx,
        rz,
        t: i / sampleCount,
        dist: accumDist,
      });
    }

    const last = rawPoints[sampleCount - 1];
    const first = rawPoints[0];
    this.totalLength =
      accumDist + Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);
  }

  public getSampleAtProgress(t: number): SplineSample {
    const wrapped = ((t % 1) + 1) % 1;
    const idx = Math.floor(wrapped * this.samples.length) % this.samples.length;
    return this.samples[idx];
  }

  public project(x: number, z: number, hintProgress?: number): {
    sample: SplineSample;
    index: number;
    lateralOffset: number;
    distSq: number;
  } {
    const len = this.samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintProgress !== undefined) {
      const center = Math.floor((((hintProgress % 1) + 1) % 1) * len);
      const window = 36;
      for (let offset = -window; offset <= window; offset++) {
        const idx = ((center + offset) % len + len) % len;
        const s = this.samples[idx];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback full scan if vehicle is far off-line
      if (bestDistSq > (this.roadWidth * 2.5) ** 2) {
        for (let i = 0; i < len; i++) {
          const s = this.samples[i];
          const dx = x - s.x;
          const dz = z - s.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < len; i++) {
        const s = this.samples[i];
        const dx = x - s.x;
        const dz = z - s.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const sample = this.samples[bestIdx];
    const lateralOffset = (x - sample.x) * sample.rx + (z - sample.z) * sample.rz;
    return { sample, index: bestIdx, lateralOffset, distSq: bestDistSq };
  }

  public getSpawnTransform(gridIndex: number): {
    x: number;
    y: number;
    z: number;
    heading: number;
  } {
    const row = Math.floor(gridIndex / 2);
    const col = gridIndex % 2 === 0 ? -1 : 1;
    // Start slightly behind the start/finish line (t = 0.985 wrapping back)
    const backT = 1 - (0.012 + row * 0.011);
    const sample = this.getSampleAtProgress(backT);
    const lateral = col * (this.roadWidth * 0.22);
    const heading = Math.atan2(sample.tx, sample.tz);
    return {
      x: sample.x + sample.rx * lateral,
      y: sample.y,
      z: sample.z + sample.rz * lateral,
      heading,
    };
  }
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Optional Rapier3D Rigid-Body collision layer.
 * Uses @dimforge/rapier3d-compat when initialized in the browser;
 * gracefully degrades if WASM is not yet loaded or running in headless Node tests.
 */
export class RapierCollisionBridge {
  private rapier: typeof import('@dimforge/rapier3d-compat') | null = null;
  private world: import('@dimforge/rapier3d-compat').World | null = null;
  private bodies = new Map<string, import('@dimforge/rapier3d-compat').RigidBody>();
  public ready = false;

  public async init(vehicles: VehiclePhysicsState[]): Promise<void> {
    if (this.ready) return;
    try {
      const RAPIER = await import('@dimforge/rapier3d-compat');
      await RAPIER.init();
      this.rapier = RAPIER;
      this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
      this.syncVehicleSet(vehicles);
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  public syncVehicleSet(vehicles: VehiclePhysicsState[]): void {
    if (!this.rapier || !this.world) return;
    for (const v of vehicles) {
      if (!this.bodies.has(v.id)) {
        const bodyDesc = this.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
          v.x,
          v.y + 0.65,
          v.z,
        );
        const body = this.world.createRigidBody(bodyDesc);
        const colliderDesc = this.rapier.ColliderDesc.cuboid(1.02, 0.55, 2.25);
        this.world.createCollider(colliderDesc, body);
        this.bodies.set(v.id, body);
      }
    }
  }

  public step(vehicles: VehiclePhysicsState[]): void {
    if (!this.rapier || !this.world) return;
    for (const v of vehicles) {
      const body = this.bodies.get(v.id);
      if (body) {
        body.setNextKinematicTranslation({ x: v.x, y: v.y + 0.65, z: v.z });
        const half = v.heading * 0.5;
        body.setNextKinematicRotation({
          x: 0,
          y: Math.sin(half),
          z: 0,
          w: Math.cos(half),
        });
      }
    }
    this.world.step();
  }

  public dispose(): void {
    this.bodies.clear();
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.ready = false;
  }
}

export interface StepPhysicsResult {
  barrierHit: boolean;
  hitIntensity: number;
  lapCompleted: boolean;
  newLapTimeMs: number | null;
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleControlInput,
  specs: VehicleSpecifications,
  spline: TrackSpline,
  totalLaps: number,
  raceElapsedMs: number,
  dt: number,
  options?: { freeDrive?: boolean },
): StepPhysicsResult {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const targetSteerInput = clamp(input.steering, -1, 1);

  // Forward and right unit vectors from current heading (0 = +Z, PI = -Z)
  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  const rx = fz;
  const rz = -fx;

  // Decompose current world velocity into forward and lateral components
  let vForward = state.vx * fx + state.vz * fz;
  let vLateral = state.vx * rx + state.vz * rz;

  // Effective physics capabilities from vehicle specs + upgrades
  const topSpeedMs = (specs.topSpeedKmh / 3.6) * (state.nitroActive ? 1.16 : 1.0);
  const accelFactor = 11.5 + (specs.acceleration / 100) * 16.5;
  const brakeDecel = 20 + (specs.braking / 100) * 24;
  const massFactor = 1350 / Math.max(950, specs.weightKg);
  const gripBase = 5.4 + (specs.handling / 100) * 5.2;

  // Nitro management
  const wantsNitro = input.nitro && state.nitro > 1 && throttle > 0.1;
  state.nitroActive = wantsNitro;
  if (wantsNitro) {
    state.nitro = Math.max(0, state.nitro - 22 * clampedDt);
  } else {
    const driftBonus = state.drifting ? 14 : 3.2;
    state.nitro = Math.min(specs.nitroCapacity, state.nitro + driftBonus * clampedDt);
  }

  // Longitudinal forces: drive, braking, reverse, aerodynamic drag
  let longAccel = 0;
  state.braking = false;

  if (throttle > 0.02) {
    const speedRatio = clamp(Math.abs(vForward) / topSpeedMs, 0, 1.2);
    const torqueCurve = Math.max(0.18, 1 - speedRatio * 0.72);
    const nitroBoost = state.nitroActive ? 1.48 : 1.0;
    longAccel += throttle * accelFactor * massFactor * torqueCurve * nitroBoost;
  }

  if (brake > 0.02) {
    if (vForward > 1.2) {
      longAccel -= brake * brakeDecel;
      state.braking = true;
    } else {
      // Reverse gear
      const reverseLimit = -18;
      if (vForward > reverseLimit) {
        longAccel -= brake * 12.5;
      }
      state.braking = true;
    }
  }

  if (input.handbrake) {
    longAccel -= Math.sign(vForward) * Math.min(Math.abs(vForward) * 3.5, 14);
    state.braking = true;
  }

  // Rolling resistance + quadratic aerodynamic drag
  const drag = 0.28 * vForward + 0.0018 * vForward * Math.abs(vForward);
  longAccel -= drag;

  vForward += longAccel * clampedDt;
  vForward = clamp(vForward, -22, topSpeedMs * 1.05);

  // Speed-dependent steering smoothing (prevents instant turns)
  const speedAbs = Math.abs(vForward);
  const speedSteerReduction = 1 / (1 + speedAbs * 0.024);
  const maxSteerAngle = 0.56 * speedSteerReduction + 0.14;
  const desiredSteer = targetSteerInput * maxSteerAngle;
  state.steerAngle = damp(state.steerAngle, desiredSteer, 11, clampedDt);

  // Angular yaw rate (bicycle-model approximation)
  const dirSign = vForward >= -0.4 ? 1 : -1;
  const yawAuthority = clamp(speedAbs / 5.5, 0, 1);
  const handbrakeYawBoost = input.handbrake ? 1.38 : 1.0;
  const yawRate =
    state.steerAngle * 3.45 * yawAuthority * dirSign * handbrakeYawBoost;

  state.heading += yawRate * clampedDt;

  // Re-evaluate lateral tire grip & drift slip
  const lateralGrip = input.handbrake
    ? gripBase * 0.34
    : Math.abs(state.steerAngle) > 0.26 && speedAbs > 22
      ? gripBase * 0.72
      : gripBase;

  // Lateral velocity decays according to tire grip
  vLateral *= Math.exp(-lateralGrip * clampedDt);

  const slipAngle = Math.atan2(Math.abs(vLateral), Math.max(2, Math.abs(vForward)));
  state.driftAngle = slipAngle;
  state.drifting = speedAbs > 12 && (slipAngle > 0.17 || (input.handbrake && Math.abs(vLateral) > 2.2));

  // Reconstruct world velocity from updated heading
  const nfx = Math.sin(state.heading);
  const nfz = Math.cos(state.heading);
  const nrx = nfz;
  const nrz = -nfx;

  state.vx = nfx * vForward + nrx * vLateral;
  state.vz = nfz * vForward + nrz * vLateral;

  // Integrate position
  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  // Project onto track spline for road elevation, barriers, and checkpoints
  const proj = spline.project(state.x, state.z, state.trackProgress);
  state.y = damp(state.y, proj.sample.y, 16, clampedDt);

  let barrierHit = false;
  let hitIntensity = 0;
  const halfRoad = spline.roadWidth * 0.52;

  if (Math.abs(proj.lateralOffset) > halfRoad) {
    const sign = Math.sign(proj.lateralOffset);
    const excess = Math.abs(proj.lateralOffset) - halfRoad;
    // Clamp inside barrier wall
    state.x -= proj.sample.rx * sign * excess;
    state.z -= proj.sample.rz * sign * excess;

    // Wall normal points back inward toward track center
    const wallNx = -proj.sample.rx * sign;
    const wallNz = -proj.sample.rz * sign;
    const inwardDot = state.vx * wallNx + state.vz * wallNz;

    if (inwardDot < 0) {
      hitIntensity = clamp(Math.abs(inwardDot) / 20, 0.1, 1);
      barrierHit = hitIntensity > 0.18;
      // Reflect normal component with restitution + wall scrape friction
      state.vx -= 1.35 * inwardDot * wallNx;
      state.vz -= 1.35 * inwardDot * wallNz;
      state.vx *= 0.88;
      state.vz *= 0.88;
    }
  }

  // Update telemetry outputs
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = Math.round(state.speedMs * 3.6);
  state.wheelSpin += (vForward / 0.34) * clampedDt;

  // Gearbox & RPM calculation
  if (vForward < -0.8) {
    state.gear = -1;
    state.rpm = Math.min(7800, 1200 + (Math.abs(vForward) / 22) * 5800);
  } else if (state.speedMs < 1.2 && throttle < 0.05) {
    state.gear = 0;
    state.rpm = 950;
  } else {
    const gearThresholds = [0, 48, 92, 138, 188, 245, 390];
    let gear = 1;
    for (let g = 1; g <= 6; g++) {
      if (state.speedKmh >= gearThresholds[g - 1]) gear = g;
    }
    state.gear = gear;
    const low = gearThresholds[gear - 1];
    const high = gearThresholds[gear];
    const ratio = clamp((state.speedKmh - low) / Math.max(10, high - low), 0, 1);
    state.rpm = Math.round(2400 + ratio * 5800 + (state.nitroActive ? 400 : 0));
  }

  // Suspension pitch (squat/dive) and body roll
  const targetPitch = clamp(-longAccel * 0.0022, -0.05, 0.05);
  const targetRoll = clamp(-yawRate * speedAbs * 0.0014, -0.08, 0.08);
  state.pitch = damp(state.pitch, targetPitch, 10, clampedDt);
  state.roll = damp(state.roll, targetRoll, 10, clampedDt);

  // Wrong-way detection (disabled in freeDrive / Dhaka Taxi mode so driver can turn around for passengers)
  const headingDot = nfx * proj.sample.tx + nfz * proj.sample.tz;
  state.wrongWay = options?.freeDrive ? false : state.speedKmh > 18 && headingDot < -0.35;

  // Sequential checkpoint & lap progression
  const newProgress = proj.sample.t;
  const cpCount = spline.checkpointCount;
  const cpSize = 1 / cpCount;
  const currentBucket = Math.floor(newProgress / cpSize) % cpCount;
  const expectedNextCp = (state.checkpointIndex + 1) % cpCount;

  let lapCompleted = false;
  let newLapTimeMs: number | null = null;

  if (currentBucket === expectedNextCp) {
    state.checkpointIndex = currentBucket;
    state.totalCheckpointsPassed += 1;

    // Crossing checkpoint 0 after passing the final checkpoint completes a lap
    if (currentBucket === 0 && state.totalCheckpointsPassed >= cpCount) {
      const lapDuration = raceElapsedMs - state.currentLapStartMs;
      if (lapDuration > 4000) {
        newLapTimeMs = lapDuration;
        if (state.bestLapMs === 0 || lapDuration < state.bestLapMs) {
          state.bestLapMs = lapDuration;
        }
        state.currentLapStartMs = raceElapsedMs;
        lapCompleted = true;

        if (!options?.freeDrive && state.lap >= totalLaps) {
          state.finished = true;
          state.finishTimeMs = raceElapsedMs;
        } else {
          state.lap += 1;
        }
      }
    }
  }

  state.trackProgress = newProgress;
  // Accurate race progress for live standings
  const lapFraction =
    state.checkpointIndex === 0 && newProgress > 0.85 ? newProgress - 1 : newProgress;
  state.totalProgress = state.finished
    ? totalLaps + 1 + Math.max(0, 1000000 - state.finishTimeMs) * 0.000001
    : (state.lap - 1) + Math.max(0, lapFraction);

  return {
    barrierHit,
    hitIntensity,
    lapCompleted,
    newLapTimeMs,
  };
}

/**
 * Resolve elastic car-to-car collisions with momentum transfer.
 */
export function resolveCarCollisions(
  vehicles: VehiclePhysicsState[],
): Array<{ a: string; b: string; intensity: number }> {
  const impacts: Array<{ a: string; b: string; intensity: number }> = [];
  const minDist = 2.6;

  for (let i = 0; i < vehicles.length; i++) {
    for (let j = i + 1; j < vehicles.length; j++) {
      const a = vehicles[i];
      const b = vehicles[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 0.0001 && distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        a.x -= nx * overlap * 0.5;
        a.z -= nz * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.z += nz * overlap * 0.5;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relAlongNormal = rvx * nx + rvz * nz;

        if (relAlongNormal < 0) {
          const impulse = -0.82 * relAlongNormal;
          a.vx -= impulse * nx;
          a.vz -= impulse * nz;
          b.vx += impulse * nx;
          b.vz += impulse * nz;

          const intensity = clamp(Math.abs(relAlongNormal) / 24, 0.15, 1);
          if (intensity > 0.2) {
            impacts.push({ a: a.id, b: b.id, intensity });
          }
        }
      }
    }
  }

  return impacts;
}

/**
 * AI Opponent driver with racing-line lookahead, corner braking,
 * overtaking lane offset, and traffic avoidance.
 */
export function computeAIControlInput(
  ai: VehiclePhysicsState,
  allVehicles: VehiclePhysicsState[],
  spline: TrackSpline,
  difficulty: AIDifficulty,
  aiIndex: number,
  sequence: number,
): VehicleControlInput {
  const paceByDiff: Record<AIDifficulty, number> = {
    easy: 0.72,
    normal: 0.84,
    hard: 0.94,
    expert: 1.02,
  };
  const pace = paceByDiff[difficulty];

  // Preferred lane offset plus overtaking avoidance
  let laneOffset = ((aiIndex % 3) - 1) * (spline.roadWidth * 0.18);

  for (const other of allVehicles) {
    if (other.id === ai.id) continue;
    const dx = other.x - ai.x;
    const dz = other.z - ai.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 13) {
      const fx = Math.sin(ai.heading);
      const fz = Math.cos(ai.heading);
      const forwardDist = dx * fx + dz * fz;
      if (forwardDist > 0 && forwardDist < 12) {
        const rx = fz;
        const rz = -fx;
        const side = dx * rx + dz * rz;
        laneOffset += side >= 0 ? -spline.roadWidth * 0.25 : spline.roadWidth * 0.25;
      }
    }
  }
  laneOffset = clamp(laneOffset, -spline.roadWidth * 0.34, spline.roadWidth * 0.34);

  const lookaheadT = ai.trackProgress + 0.032;
  const farLookaheadT = ai.trackProgress + 0.075;
  const targetSample = spline.getSampleAtProgress(lookaheadT);
  const farSample = spline.getSampleAtProgress(farLookaheadT);

  const targetX = targetSample.x + targetSample.rx * laneOffset;
  const targetZ = targetSample.z + targetSample.rz * laneOffset;

  const angleToTarget = Math.atan2(targetX - ai.x, targetZ - ai.z);
  let angleDiff = normalizeAngle(angleToTarget - ai.heading);

  // Corner curvature check for braking
  const cornerDot = targetSample.tx * farSample.tx + targetSample.tz * farSample.tz;
  const sharpCorner = cornerDot < 0.86;
  const steering = clamp(angleDiff * 2.1, -1, 1);

  let throttle = pace;
  let brake = 0;

  if (sharpCorner && ai.speedKmh > 135) {
    throttle = 0.25;
    brake = 0.55;
  } else if (Math.abs(angleDiff) > 0.6 && ai.speedKmh > 105) {
    throttle = 0.4;
    brake = 0.35;
  }

  const useNitro =
    difficulty !== 'easy' &&
    !sharpCorner &&
    Math.abs(angleDiff) < 0.14 &&
    ai.nitro > 45 &&
    ai.speedKmh > 90;

  return {
    sequence,
    throttle,
    brake,
    steering,
    handbrake: false,
    nitro: useNitro,
  };
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export {
  OpenWorldRoadNetwork,
  stepOpenWorldVehiclePhysics,
  createInitialTrafficPool,
  stepOpenWorldTraffic,
  stepPoliceUnits,
  type OpenWorldSurfaceQuery,
  type PoliceUnitState,
  type RoadPolylineSample,
  type TrafficUnitState,
  type WorldObstacleCircle,
} from './openWorldPhysics';

export {
  RoadGraphNavigator,
  RoadGraph,
  RoutePlanner,
  RouteTracker,
  NavigationManager,
  type RoadRouteResult,
  type RoadGraphNode,
  type RoadGraphEdge,
  type NearestRoadQueryResult,
  type PlannedRoadRoute,
  type PlanRouteOptions,
  type RouteTrackingUpdate,
  type NavigationTargetSpec,
} from './navigation';

export {
  stepCharacterPhysics,
  canEnterVehicle,
  findSafeExitTransform,
  computeVehicleDoorPosition,
  type CharacterControlInput,
  type ParkedVehicleCollider,
} from './character';


