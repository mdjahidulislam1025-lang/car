import type { CharacterState, Vec3Tuple } from '@street-racing/shared-types';
import { clamp, damp, normalizeAngle } from './index';
import type { OpenWorldRoadNetwork, WorldObstacleCircle } from './openWorldPhysics';

export interface CharacterControlInput {
  moveX: number; // -1 (left) .. +1 (right) relative to camera
  moveY: number; // -1 (back) .. +1 (forward) relative to camera
  sprint: boolean;
  cameraYaw: number;
}

export interface ParkedVehicleCollider {
  x: number;
  y: number;
  z: number;
  heading: number;
}

const CHAR_RADIUS = 0.48;
const WORLD_LIMIT = 855;

export function computeVehicleDoorPosition(
  vehicle: ParkedVehicleCollider,
  side: 'driver' | 'passenger' = 'driver',
): Vec3Tuple {
  // Vehicle local +X in Three.js Y-rotation space is (cos(h), 0, -sin(h))
  const rx = Math.cos(vehicle.heading);
  const rz = -Math.sin(vehicle.heading);
  const offset = side === 'driver' ? 1.8 : -1.8;
  return {
    x: vehicle.x + rx * offset,
    y: vehicle.y,
    z: vehicle.z + rz * offset,
  };
}

export function canEnterVehicle(
  character: Pick<CharacterState, 'x' | 'z'>,
  vehicle: ParkedVehicleCollider,
  maxDistance = 3.8,
): boolean {
  const driverDoor = computeVehicleDoorPosition(vehicle, 'driver');
  const passengerDoor = computeVehicleDoorPosition(vehicle, 'passenger');
  const dDriver = Math.hypot(character.x - driverDoor.x, character.z - driverDoor.z);
  const dPass = Math.hypot(character.x - passengerDoor.x, character.z - passengerDoor.z);
  const dCenter = Math.hypot(character.x - vehicle.x, character.z - vehicle.z);
  return Math.min(dDriver, dPass) <= maxDistance || dCenter <= maxDistance + 0.5;
}

function isPositionClear(
  x: number,
  z: number,
  obstacles: WorldObstacleCircle[],
): boolean {
  if (Math.abs(x) > WORLD_LIMIT - 2 || Math.abs(z) > WORLD_LIMIT - 2) return false;
  if (x > 733 && z < 120) return false;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const minDist = ob.radius + CHAR_RADIUS + 0.25;
    const dx = x - ob.x;
    const dz = z - ob.z;
    if (dx * dx + dz * dz < minDist * minDist) {
      return false;
    }
  }
  return true;
}

export function findSafeExitTransform(
  vehicle: ParkedVehicleCollider,
  roadNet: OpenWorldRoadNetwork,
  obstacles: WorldObstacleCircle[],
): { x: number; y: number; z: number; heading: number } {
  const rx = Math.cos(vehicle.heading);
  const rz = -Math.sin(vehicle.heading);
  const fx = Math.sin(vehicle.heading);
  const fz = Math.cos(vehicle.heading);

  const candidates: Array<{ x: number; z: number; heading: number }> = [
    // Driver side door
    { x: vehicle.x + rx * 1.9, z: vehicle.z + rz * 1.9, heading: vehicle.heading },
    // Passenger side door
    { x: vehicle.x - rx * 1.9, z: vehicle.z - rz * 1.9, heading: vehicle.heading },
    // Slightly behind driver door
    {
      x: vehicle.x + rx * 2.1 - fx * 1.4,
      z: vehicle.z + rz * 2.1 - fz * 1.4,
      heading: vehicle.heading,
    },
    // Rear of vehicle
    { x: vehicle.x - fx * 3.1, z: vehicle.z - fz * 3.1, heading: vehicle.heading },
    // Front of vehicle
    { x: vehicle.x + fx * 3.1, z: vehicle.z + fz * 3.1, heading: vehicle.heading },
    // Wider side clearance
    { x: vehicle.x + rx * 3.1, z: vehicle.z + rz * 3.1, heading: vehicle.heading },
    { x: vehicle.x - rx * 3.1, z: vehicle.z - rz * 3.1, heading: vehicle.heading },
  ];

  for (const cand of candidates) {
    if (isPositionClear(cand.x, cand.z, obstacles)) {
      const surf = roadNet.querySurface(cand.x, cand.z);
      const y = surf.distToRoad <= surf.halfWidth * 1.5 ? surf.roadY : vehicle.y;
      return { x: cand.x, y, z: cand.z, heading: cand.heading };
    }
  }

  return {
    x: vehicle.x + rx * 1.85,
    y: vehicle.y,
    z: vehicle.z + rz * 1.85,
    heading: vehicle.heading,
  };
}

export function stepCharacterPhysics(
  state: CharacterState,
  input: CharacterControlInput,
  roadNet: OpenWorldRoadNetwork,
  obstacles: WorldObstacleCircle[],
  parkedVehicle: ParkedVehicleCollider | null,
  dt: number,
): void {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const rawMag = Math.hypot(input.moveX, input.moveY);
  const normX = rawMag > 1 ? input.moveX / rawMag : input.moveX;
  const normY = rawMag > 1 ? input.moveY / rawMag : input.moveY;
  const inputMag = Math.min(1, rawMag);

  // Camera basis in Three.js (+Y up, character looks toward +sin(heading), +cos(heading))
  const fx = Math.sin(input.cameraYaw);
  const fz = Math.cos(input.cameraYaw);
  const rx = -fz;
  const rz = fx;

  const worldDirX = normY * fx + normX * rx;
  const worldDirZ = normY * fz + normX * rz;
  const worldDirLen = Math.hypot(worldDirX, worldDirZ);

  const maxSpeed = input.sprint ? 8.4 : 4.6;
  const targetSpeed = inputMag > 0.06 ? maxSpeed * inputMag : 0;

  state.speedMs = damp(state.speedMs, targetSpeed, inputMag > 0.06 ? 12 : 16, clampedDt);

  if (worldDirLen > 0.05) {
    const targetHeading = Math.atan2(worldDirX, worldDirZ);
    const delta = normalizeAngle(targetHeading - state.heading);
    state.heading = normalizeAngle(state.heading + delta * Math.min(1, clampedDt * 12));
  }

  const moveStep = state.speedMs * clampedDt;
  if (worldDirLen > 0.05 && moveStep > 0.0001) {
    const ux = worldDirX / worldDirLen;
    const uz = worldDirZ / worldDirLen;
    state.x += ux * moveStep;
    state.z += uz * moveStep;
  } else if (state.speedMs > 0.05) {
    state.x += Math.sin(state.heading) * moveStep;
    state.z += Math.cos(state.heading) * moveStep;
  }

  // World perimeter & Ocean City East shoreline guard
  state.x = clamp(state.x, -WORLD_LIMIT, WORLD_LIMIT);
  state.z = clamp(state.z, -WORLD_LIMIT, WORLD_LIMIT);
  if (state.x > 733 && state.z < 120) {
    state.x = 733;
  }

  // Building / prop circle collision push-out
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const minDist = ob.radius + CHAR_RADIUS;
    const dx = state.x - ob.x;
    const dz = state.z - ob.z;
    const dSq = dx * dx + dz * dz;
    if (dSq > 0.00001 && dSq < minDist * minDist) {
      const d = Math.sqrt(dSq);
      const push = minDist - d;
      state.x += (dx / d) * push;
      state.z += (dz / d) * push;
    }
  }

  // Parked vehicle 2-circle body collider so player doesn't walk inside car mesh
  if (parkedVehicle) {
    const vfx = Math.sin(parkedVehicle.heading);
    const vfz = Math.cos(parkedVehicle.heading);
    const bodyRadius = 1.08 + CHAR_RADIUS;
    for (const offset of [-1.05, 1.05]) {
      const cx = parkedVehicle.x + vfx * offset;
      const cz = parkedVehicle.z + vfz * offset;
      const dx = state.x - cx;
      const dz = state.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0.00001 && dSq < bodyRadius * bodyRadius) {
        const d = Math.sqrt(dSq);
        const push = bodyRadius - d;
        state.x += (dx / d) * push;
        state.z += (dz / d) * push;
      }
    }
  }

  // Ground / road / bridge / sidewalk elevation tracking
  const surf = roadNet.querySurface(state.x, state.z);
  const targetY =
    surf.distToRoad <= surf.halfWidth * 1.45
      ? surf.roadY
      : surf.roadY * clamp(1 - (surf.distToRoad - surf.halfWidth * 1.45) / 30, 0, 1);
  state.y = damp(state.y, targetY, 16, clampedDt);

  if (state.speedMs > 5.7) {
    state.motionState = 'run';
  } else if (state.speedMs > 0.35) {
    state.motionState = 'walk';
  } else {
    state.motionState = 'idle';
  }
}
