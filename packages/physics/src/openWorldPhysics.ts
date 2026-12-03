import type {
  OpenWorldRoadSegment,
  OpenWorldWeatherMode,
  VehicleControlInput,
  VehiclePhysicsState,
  VehicleSpecifications,
} from '@street-racing/shared-types';
import { clamp, damp, normalizeAngle } from './index';

export interface RoadPolylineSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  halfWidth: number;
  kind: OpenWorldRoadSegment['kind'];
  segmentId: string;
}

export interface OpenWorldSurfaceQuery {
  onRoad: boolean;
  roadY: number;
  distToRoad: number;
  lateralOffset: number;
  halfWidth: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  kind: OpenWorldRoadSegment['kind'];
  segmentId: string;
}

export interface WorldObstacleCircle {
  x: number;
  z: number;
  radius: number;
}

export interface TrafficUnitState {
  id: string;
  archetype: 'car' | 'bus' | 'truck' | 'motorcycle';
  color: string;
  segmentIndex: number;
  sampleCursor: number;
  direction: 1 | -1;
  laneOffset: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speedMs: number;
  targetSpeedMs: number;
  braking: boolean;
}

export interface PoliceUnitState {
  id: string;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  speedKmh: number;
  steerAngle: number;
  wheelSpin: number;
}

export class OpenWorldRoadNetwork {
  public readonly segments: RoadPolylineSample[][] = [];
  public readonly allSamples: RoadPolylineSample[] = [];

  constructor(roadDefs: OpenWorldRoadSegment[]) {
    for (const def of roadDefs) {
      const pts = def.points;
      if (pts.length < 2) continue;

      const poly: RoadPolylineSample[] = [];
      const stepsPerSpan = 10;
      const raw: Array<{ x: number; y: number; z: number }> = [];

      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const stepCount = i === pts.length - 2 ? stepsPerSpan + 1 : stepsPerSpan;
        for (let s = 0; s < stepCount; s++) {
          const t = s / stepsPerSpan;
          raw.push({
            x: catmull(p0.x, p1.x, p2.x, p3.x, t),
            y: catmull(p0.y, p1.y, p2.y, p3.y, t),
            z: catmull(p0.z, p1.z, p2.z, p3.z, t),
          });
        }
      }

      for (let i = 0; i < raw.length; i++) {
        const prev = raw[Math.max(0, i - 1)];
        const next = raw[Math.min(raw.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dz = next.z - prev.z;
        const len = Math.hypot(dx, dz) || 1;
        const tx = dx / len;
        const tz = dz / len;
        const rx = -tz;
        const rz = tx;

        const sample: RoadPolylineSample = {
          x: raw[i].x,
          y: raw[i].y,
          z: raw[i].z,
          tx,
          tz,
          rx,
          rz,
          halfWidth: def.roadWidth * 0.5,
          kind: def.kind,
          segmentId: def.segmentId,
        };
        poly.push(sample);
        this.allSamples.push(sample);
      }
      this.segments.push(poly);
    }
  }

  public querySurface(x: number, z: number): OpenWorldSurfaceQuery {
    let best = this.allSamples[0];
    let bestDistSq = Infinity;

    for (let i = 0; i < this.allSamples.length; i++) {
      const s = this.allSamples[i];
      const dx = x - s.x;
      const dz = z - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = s;
      }
    }

    const dist = Math.sqrt(bestDistSq);
    const lateralOffset = (x - best.x) * best.rx + (z - best.z) * best.rz;
    const onRoad = dist <= best.halfWidth * 1.18;

    return {
      onRoad,
      roadY: best.y,
      distToRoad: dist,
      lateralOffset,
      halfWidth: best.halfWidth,
      tx: best.tx,
      tz: best.tz,
      rx: best.rx,
      rz: best.rz,
      kind: best.kind,
      segmentId: best.segmentId,
    };
  }
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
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

export function stepOpenWorldVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleControlInput,
  specs: VehicleSpecifications,
  roadNet: OpenWorldRoadNetwork,
  weather: OpenWorldWeatherMode,
  obstacles: WorldObstacleCircle[],
  dt: number,
  options?: { fuelPct?: number },
): { barrierHit: boolean; hitIntensity: number; surface: OpenWorldSurfaceQuery } {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const hasFuel = options?.fuelPct === undefined || options.fuelPct > 0.05;
  const throttle = hasFuel ? clamp(input.throttle, 0, 1) : 0;
  const brake = clamp(input.brake, 0, 1);
  const targetSteerInput = clamp(input.steering, -1, 1);

  const fx = Math.sin(state.heading);
  const fz = Math.cos(state.heading);
  const rx = fz;
  const rz = -fx;

  let vForward = state.vx * fx + state.vz * fz;
  let vLateral = state.vx * rx + state.vz * rz;

  const surface = roadNet.querySurface(state.x, state.z);
  const weatherGripMult = weather === 'rain' ? 0.78 : weather === 'fog' ? 0.94 : 1.0;
  const surfaceGripMult = surface.onRoad ? 1.0 : 0.74;
  const offroadDragBonus = surface.onRoad ? 0 : 0.35;

  const topSpeedMs = (specs.topSpeedKmh / 3.6) * (state.nitroActive ? 1.16 : 1.0);
  const accelFactor = 11.8 + (specs.acceleration / 100) * 16.8;
  const brakeDecel = 20 + (specs.braking / 100) * 24;
  const massFactor = 1350 / Math.max(950, specs.weightKg);
  const gripBase = (5.4 + (specs.handling / 100) * 5.2) * weatherGripMult * surfaceGripMult;

  const wantsNitro = hasFuel && input.nitro && state.nitro > 1 && throttle > 0.1;
  state.nitroActive = wantsNitro;
  if (wantsNitro) {
    state.nitro = Math.max(0, state.nitro - 20 * clampedDt);
  } else {
    const driftBonus = state.drifting ? 15 : 4.2;
    state.nitro = Math.min(specs.nitroCapacity, state.nitro + driftBonus * clampedDt);
  }

  let longAccel = 0;
  state.braking = false;

  if (throttle > 0.02) {
    const speedRatio = clamp(Math.abs(vForward) / topSpeedMs, 0, 1.2);
    const torqueCurve = Math.max(0.2, 1 - speedRatio * 0.72);
    const nitroBoost = state.nitroActive ? 1.48 : 1.0;
    longAccel += throttle * accelFactor * massFactor * torqueCurve * nitroBoost;
  }

  if (brake > 0.02) {
    if (vForward > 1.2) {
      longAccel -= brake * brakeDecel;
      state.braking = true;
    } else {
      if (vForward > -20) {
        longAccel -= brake * 12.8;
      }
      state.braking = true;
    }
  }

  if (input.handbrake) {
    longAccel -= Math.sign(vForward) * Math.min(Math.abs(vForward) * 3.5, 14);
    state.braking = true;
  }

  const drag =
    (0.26 + offroadDragBonus) * vForward + 0.0017 * vForward * Math.abs(vForward);
  longAccel -= drag;

  vForward += longAccel * clampedDt;
  vForward = clamp(vForward, -22, topSpeedMs * 1.05);

  const speedAbs = Math.abs(vForward);
  const speedSteerReduction = 1 / (1 + speedAbs * 0.024);
  const maxSteerAngle = 0.56 * speedSteerReduction + 0.14;
  const desiredSteer = targetSteerInput * maxSteerAngle;
  state.steerAngle = damp(state.steerAngle, desiredSteer, 11, clampedDt);

  const dirSign = vForward >= -0.4 ? 1 : -1;
  const yawAuthority = clamp(speedAbs / 5.2, 0, 1);
  const handbrakeYawBoost = input.handbrake ? 1.38 : 1.0;
  const yawRate = state.steerAngle * 3.45 * yawAuthority * dirSign * handbrakeYawBoost;

  state.heading += yawRate * clampedDt;

  const lateralGrip = input.handbrake
    ? gripBase * 0.34
    : Math.abs(state.steerAngle) > 0.26 && speedAbs > 22
      ? gripBase * 0.72
      : gripBase;

  vLateral *= Math.exp(-lateralGrip * clampedDt);

  const slipAngle = Math.atan2(Math.abs(vLateral), Math.max(2, Math.abs(vForward)));
  state.driftAngle = slipAngle;
  state.drifting =
    speedAbs > 12 && (slipAngle > 0.17 || (input.handbrake && Math.abs(vLateral) > 2.2));

  const nfx = Math.sin(state.heading);
  const nfz = Math.cos(state.heading);
  const nrx = nfz;
  const nrz = -nfx;

  state.vx = nfx * vForward + nrx * vLateral;
  state.vz = nfz * vForward + nrz * vLateral;

  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  // Height tracking: follow bridge/mountain elevation when on or near road, otherwise blend to terrain
  const targetY =
    surface.distToRoad <= surface.halfWidth * 1.5
      ? surface.roadY
      : surface.roadY * clamp(1 - (surface.distToRoad - surface.halfWidth * 1.5) / 35, 0, 1);
  state.y = damp(state.y, targetY, 14, clampedDt);

  let barrierHit = false;
  let hitIntensity = 0;

  // Bridge guardrail containment so player cannot drive off high elevated bridges
  if (surface.kind === 'bridge' && surface.roadY > 1.8 && Math.abs(surface.lateralOffset) > surface.halfWidth * 0.94) {
    const sign = Math.sign(surface.lateralOffset);
    const excess = Math.abs(surface.lateralOffset) - surface.halfWidth * 0.94;
    state.x -= surface.rx * sign * excess;
    state.z -= surface.rz * sign * excess;
    const wnX = -surface.rx * sign;
    const wnZ = -surface.rz * sign;
    const dot = state.vx * wnX + state.vz * wnZ;
    if (dot < 0) {
      hitIntensity = clamp(Math.abs(dot) / 20, 0.12, 1);
      barrierHit = hitIntensity > 0.16;
      state.vx -= 1.3 * dot * wnX;
      state.vz -= 1.3 * dot * wnZ;
      state.vx *= 0.86;
      state.vz *= 0.86;
    }
  }

  // World perimeter & Ocean City East coastline barrier
  const worldLimit = 860;
  if (Math.abs(state.x) > worldLimit) {
    const s = Math.sign(state.x);
    state.x = s * worldLimit;
    if (state.vx * s > 0) {
      hitIntensity = Math.max(hitIntensity, clamp(Math.abs(state.vx) / 22, 0.15, 1));
      barrierHit = true;
      state.vx *= -0.45;
    }
  }
  if (Math.abs(state.z) > worldLimit) {
    const s = Math.sign(state.z);
    state.z = s * worldLimit;
    if (state.vz * s > 0) {
      hitIntensity = Math.max(hitIntensity, clamp(Math.abs(state.vz) / 22, 0.15, 1));
      barrierHit = true;
      state.vz *= -0.45;
    }
  }
  // Ocean shoreline guardrail east of Ocean City Beachfront
  if (state.x > 735 && state.z < 120) {
    state.x = 735;
    if (state.vx > 0) {
      hitIntensity = Math.max(hitIntensity, clamp(state.vx / 22, 0.15, 1));
      barrierHit = true;
      state.vx *= -0.45;
    }
  }

  // Solid obstacle / landmark colliders
  const carRadius = 1.45;
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const dx = state.x - ob.x;
    const dz = state.z - ob.z;
    const minDist = ob.radius + carRadius;
    const dSq = dx * dx + dz * dz;
    if (dSq > 0.0001 && dSq < minDist * minDist) {
      const d = Math.sqrt(dSq);
      const nx = dx / d;
      const nz = dz / d;
      const push = minDist - d;
      state.x += nx * push;
      state.z += nz * push;
      const dot = state.vx * nx + state.vz * nz;
      if (dot < 0) {
        hitIntensity = Math.max(hitIntensity, clamp(Math.abs(dot) / 20, 0.18, 1));
        barrierHit = true;
        state.vx -= 1.35 * dot * nx;
        state.vz -= 1.35 * dot * nz;
        state.vx *= 0.8;
        state.vz *= 0.8;
      }
    }
  }

  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = Math.round(state.speedMs * 3.6);
  state.wheelSpin += (vForward / 0.34) * clampedDt;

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

  const targetPitch = clamp(-longAccel * 0.0022, -0.05, 0.05);
  const targetRoll = clamp(-yawRate * speedAbs * 0.0014, -0.08, 0.08);
  state.pitch = damp(state.pitch, targetPitch, 10, clampedDt);
  state.roll = damp(state.roll, targetRoll, 10, clampedDt);
  state.wrongWay = false;

  return { barrierHit, hitIntensity, surface };
}

export function createInitialTrafficPool(
  roadNet: OpenWorldRoadNetwork,
  count: number,
): TrafficUnitState[] {
  const archetypes: TrafficUnitState['archetype'][] = [
    'car',
    'car',
    'bus',
    'truck',
    'motorcycle',
  ];
  const colors = ['#f8fafc', '#38bdf8', '#f59e0b', '#10b981', '#dc2626', '#94a3b8'];
  const pool: TrafficUnitState[] = [];
  const segCount = Math.max(1, roadNet.segments.length);

  for (let i = 0; i < count; i++) {
    const segIdx = i % segCount;
    const seg = roadNet.segments[segIdx];
    const cursor = Math.floor(((i * 7) % Math.max(1, seg.length - 1)));
    const s = seg[cursor];
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const arch = archetypes[i % archetypes.length];
    const laneOffset = dir * (s.halfWidth * 0.45);
    const baseSpeed = arch === 'bus' || arch === 'truck' ? 11.5 : arch === 'motorcycle' ? 17.5 : 14.5;

    pool.push({
      id: `traffic_${i}`,
      archetype: arch,
      color: colors[i % colors.length],
      segmentIndex: segIdx,
      sampleCursor: cursor,
      direction: dir,
      laneOffset,
      x: s.x + s.rx * laneOffset,
      y: s.y,
      z: s.z + s.rz * laneOffset,
      heading: Math.atan2(s.tx * dir, s.tz * dir),
      speedMs: baseSpeed,
      targetSpeedMs: baseSpeed,
      braking: false,
    });
  }
  return pool;
}

export function stepOpenWorldTraffic(
  pool: TrafficUnitState[],
  roadNet: OpenWorldRoadNetwork,
  player: VehiclePhysicsState,
  elapsedSec: number,
  dt: number,
): void {
  // Periodic red light cycle in Metro City downtown (-450, -450)
  const metroSignalRed = Math.floor(elapsedSec / 9) % 2 === 1;

  for (let i = 0; i < pool.length; i++) {
    const unit = pool[i];
    const seg = roadNet.segments[unit.segmentIndex];
    if (!seg || seg.length < 2) continue;

    // Check distance to player or Metro traffic light to yield smoothly
    const dxP = player.x - unit.x;
    const dzP = player.z - unit.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    const ufx = Math.sin(unit.heading);
    const ufz = Math.cos(unit.heading);
    const forwardPlayerDot = dxP * ufx + dzP * ufz;

    let desired = unit.targetSpeedMs;
    unit.braking = false;

    if (distToPlayer < 22 && forwardPlayerDot > 0) {
      desired = 0;
      unit.braking = true;
    } else if (
      metroSignalRed &&
      unit.x < -380 &&
      unit.x > -520 &&
      unit.z < -380 &&
      unit.z > -520 &&
      Math.hypot(unit.x + 450, unit.z + 450) < 42
    ) {
      desired = 0;
      unit.braking = true;
    }

    unit.speedMs = damp(unit.speedMs, desired, desired === 0 ? 5.5 : 2.8, dt);

    const sample = seg[unit.sampleCursor];
    const nextIdx = unit.sampleCursor + unit.direction;
    if (nextIdx >= seg.length || nextIdx < 0) {
      unit.direction = unit.direction === 1 ? -1 : 1;
      unit.laneOffset = unit.direction * (sample.halfWidth * 0.45);
      unit.sampleCursor = clamp(unit.sampleCursor + unit.direction, 0, seg.length - 1);
    } else {
      const targetSample = seg[nextIdx];
      const tx = targetSample.x + targetSample.rx * unit.laneOffset;
      const tz = targetSample.z + targetSample.rz * unit.laneOffset;
      const dx = tx - unit.x;
      const dz = tz - unit.z;
      const d = Math.hypot(dx, dz);

      if (d < 4.5) {
        unit.sampleCursor = nextIdx;
      } else {
        const move = Math.min(d, unit.speedMs * dt);
        unit.x += (dx / d) * move;
        unit.z += (dz / d) * move;
        unit.y = damp(unit.y, targetSample.y, 10, dt);
        const targetHeading = Math.atan2(dx, dz);
        const deltaH = normalizeAngle(targetHeading - unit.heading);
        unit.heading += deltaH * Math.min(1, dt * 6.5);
      }
    }

    // Simple gentle push away if player bumps traffic
    if (distToPlayer < 3.2 && distToPlayer > 0.05) {
      const nx = dxP / distToPlayer;
      const nz = dzP / distToPlayer;
      const overlap = 3.2 - distToPlayer;
      player.x += nx * overlap * 0.65;
      player.z += nz * overlap * 0.65;
      player.vx *= 0.82;
      player.vz *= 0.82;
    }
  }
}

export function stepPoliceUnits(
  units: PoliceUnitState[],
  player: VehiclePhysicsState,
  roadNet: OpenWorldRoadNetwork,
  dt: number,
): number {
  let closestDist = Infinity;

  for (let i = 0; i < units.length; i++) {
    const p = units[i];
    if (!p.active) continue;

    // Aim slightly left/right of player to box in
    const flankSide = i === 0 ? -2.2 : 2.2;
    const pRx = Math.cos(player.heading);
    const pRz = -Math.sin(player.heading);
    const goalX = player.x + pRx * flankSide;
    const goalZ = player.z + pRz * flankSide;

    const dx = goalX - p.x;
    const dz = goalZ - p.z;
    const dist = Math.hypot(player.x - p.x, player.z - p.z);
    if (dist < closestDist) closestDist = dist;

    // Reposition closer off-screen if > 420m away during active pursuit
    if (dist > 420) {
      const backAngle = player.heading + (i === 0 ? Math.PI : 0.25);
      p.x = player.x + Math.sin(backAngle) * 145;
      p.z = player.z + Math.cos(backAngle) * 145;
      p.heading = player.heading;
    }

    const desiredHeading = Math.atan2(dx, dz);
    const diff = normalizeAngle(desiredHeading - p.heading);
    p.steerAngle = clamp(diff * 1.4, -0.55, 0.55);
    p.heading += p.steerAngle * 3.1 * dt;

    const chaseSpeedMs = Math.min(62, Math.max(28, player.speedMs + 9));
    const curSpeed = Math.hypot(p.vx, p.vz);
    const nextSpeed = damp(curSpeed, chaseSpeedMs, 2.2, dt);

    p.vx = Math.sin(p.heading) * nextSpeed;
    p.vz = Math.cos(p.heading) * nextSpeed;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.speedKmh = Math.round(nextSpeed * 3.6);
    p.wheelSpin += (nextSpeed / 0.34) * dt;

    const surf = roadNet.querySurface(p.x, p.z);
    const targetY = surf.distToRoad <= surf.halfWidth * 1.6 ? surf.roadY : 0;
    p.y = damp(p.y, targetY, 12, dt);

    // Light pursuit ram bump
    if (dist < 2.9 && dist > 0.05) {
      const nx = (player.x - p.x) / dist;
      const nz = (player.z - p.z) / dist;
      const overlap = 2.9 - dist;
      player.x += nx * overlap * 0.5;
      player.z += nz * overlap * 0.5;
      p.x -= nx * overlap * 0.5;
      p.z -= nz * overlap * 0.5;
      player.vx += nx * 4.5;
      player.vz += nz * 4.5;
    }
  }

  return closestDist;
}
