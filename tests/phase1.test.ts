import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  METRO_TAXI_STANDS,
  OPEN_WORLD_ROAD_SEGMENTS,
  VEHICLE_CATALOG,
} from '../packages/game-config/src';
import {
  OpenWorldRoadNetwork,
  RoadGraphNavigator,
  canEnterVehicle,
  computeVehicleDoorPosition,
  findSafeExitTransform,
  stepCharacterPhysics,
  stepOpenWorldVehiclePhysics,
} from '../packages/physics/src';
import { TaxiLifeManager, type TaxiLifeCompletionEvent } from '../packages/game-engine/src/taxiLifeManager';
import { createApiRouter } from '../backend/api/router';
import type { CharacterState, VehiclePhysicsState } from '../packages/shared-types/src';

function createZeroVehicleState(x: number, z: number, heading = 0): VehiclePhysicsState {
  return {
    id: 'player_taxi',
    label: 'JAHID CAR',
    vehicleId: 'sr_apex_gt',
    paintColor: '#FACC15',
    rimStyle: 'mesh_5',
    spoilerStyle: 'none',
    isPlayer: true,
    isAI: false,
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    heading,
    speedMs: 0,
    speedKmh: 0,
    steerAngle: 0,
    rpm: 950,
    gear: 0,
    nitro: 70,
    nitroActive: false,
    drifting: false,
    driftAngle: 0,
    braking: false,
    pitch: 0,
    roll: 0,
    wheelSpin: 0,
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
}

async function runPhase1Tests() {
  const roadNet = new OpenWorldRoadNetwork(OPEN_WORLD_ROAD_SEGMENTS);
  const navigator = new RoadGraphNavigator(roadNet, OPEN_WORLD_ROAD_SEGMENTS);

  // 1. RoadGraphNavigator weighted shortest path across Metro City
  const startStand = METRO_TAXI_STANDS[0];
  const endStand = METRO_TAXI_STANDS[5];
  const route = navigator.findRoute(startStand.x, startStand.z, endStand.x, endStand.z, 0);
  assert.ok(route.waypoints.length > 2, 'Expected multi-waypoint road-following route');
  assert.ok(route.totalDistanceMeters > 150, 'Expected realistic road distance between stands');
  assert.ok(route.nextTurnHint.length > 3, 'Expected actionable GPS turn hint');

  // 2. Character walking, sprinting, obstacle collision, door proximity, and safe exit
  const charState: CharacterState = {
    x: -545,
    y: 0,
    z: -440,
    heading: 0,
    speedMs: 0,
    motionState: 'idle',
    outfitColor: '#2563EB',
  };

  for (let i = 0; i < 40; i++) {
    stepCharacterPhysics(
      charState,
      { moveX: 0, moveY: 1, sprint: false, cameraYaw: 0 },
      roadNet,
      [],
      null,
      1 / 60,
    );
  }
  assert.equal(charState.motionState, 'walk');
  assert.ok(charState.z > -440, 'Walking forward along yaw=0 should advance +Z');
  const walkSpeed = charState.speedMs;

  for (let i = 0; i < 45; i++) {
    stepCharacterPhysics(
      charState,
      { moveX: 0, moveY: 1, sprint: true, cameraYaw: 0 },
      roadNet,
      [],
      null,
      1 / 60,
    );
  }
  assert.equal(charState.motionState, 'run');
  assert.ok(charState.speedMs > walkSpeed + 1.5, 'Sprinting must move faster than walking');

  // Building push-out collision
  const obstacleChar: CharacterState = {
    x: -500,
    y: 0,
    z: -500,
    heading: 0,
    speedMs: 0,
    motionState: 'idle',
    outfitColor: '#2563EB',
  };
  const testObstacle = [{ x: -500, z: -498, radius: 3 }];
  for (let i = 0; i < 50; i++) {
    stepCharacterPhysics(
      obstacleChar,
      { moveX: 0, moveY: 1, sprint: true, cameraYaw: 0 },
      roadNet,
      testObstacle,
      null,
      1 / 60,
    );
  }
  const distToOb = Math.hypot(obstacleChar.x - testObstacle[0].x, obstacleChar.z - testObstacle[0].z);
  assert.ok(distToOb >= 3.45, `Character clipped inside building obstacle: dist=${distToOb}`);

  // Door proximity & Safe Exit when driver door is blocked by building
  const parkedCar = { x: -545, y: 0, z: -445, heading: Math.PI * 0.5 };
  const driverDoor = computeVehicleDoorPosition(parkedCar, 'driver');
  assert.equal(canEnterVehicle({ x: driverDoor.x, z: driverDoor.z }, parkedCar), true);
  assert.equal(canEnterVehicle({ x: driverDoor.x + 12, z: driverDoor.z + 12 }, parkedCar), false);

  const blockingWall = [{ x: driverDoor.x, z: driverDoor.z, radius: 1.5 }];
  const safeExit = findSafeExitTransform(parkedCar, roadNet, blockingWall);
  const exitDistToWall = Math.hypot(safeExit.x - blockingWall[0].x, safeExit.z - blockingWall[0].z);
  assert.ok(
    exitDistToWall >= blockingWall[0].radius + 0.48,
    'Safe exit must choose alternate door/side instead of spawning inside blocked obstacle',
  );

  // 3. Vehicle Physics + Fuel cutoff check
  const taxiSpecs = VEHICLE_CATALOG[0].specifications;
  const fueledCar = createZeroVehicleState(-565, -443, Math.PI * 0.5);
  const emptyCar = createZeroVehicleState(-565, -443, Math.PI * 0.5);

  for (let i = 0; i < 90; i++) {
    stepOpenWorldVehiclePhysics(
      fueledCar,
      { throttle: 1, brake: 0, steering: 0, handbrake: false, nitro: false, sequence: i + 1 },
      taxiSpecs,
      roadNet,
      'clear',
      [],
      1 / 60,
      { fuelPct: 80 },
    );
    stepOpenWorldVehiclePhysics(
      emptyCar,
      { throttle: 1, brake: 0, steering: 0, handbrake: false, nitro: false, sequence: i + 1 },
      taxiSpecs,
      roadNet,
      'clear',
      [],
      1 / 60,
      { fuelPct: 0 },
    );
  }
  assert.ok(fueledCar.speedKmh > 30, 'Fueled taxi should accelerate cleanly');
  assert.equal(emptyCar.speedKmh, 0, 'Empty fuel tank must cut engine throttle acceleration');

  // 4. TaxiLifeManager complete lifecycle + cancel + expiry
  let completedEvt: TaxiLifeCompletionEvent | null = null;
  const manager = new TaxiLifeManager({
    navigator,
    taxiServiceOnline: true,
    onTripCompleted: (evt) => {
      completedEvt = evt;
    },
  });

  const req1 = manager.generateBookingNow(startStand.x, startStand.z);
  assert.ok(req1, 'Should dispatch a valid taxi booking');
  assert.equal(req1.status, 'REQUESTED');

  const accepted = manager.acceptRequest(req1.tripId, startStand.x, startStand.z, 0);
  assert.equal(accepted, true);
  let snap = manager.getSnapshot();
  assert.equal(snap.activeBooking?.status, 'DRIVING_TO_PICKUP');
  assert.equal(snap.passengerNpc.visible, true);

  // Simulate arriving slow at pickup curb -> ARRIVED_AT_PICKUP -> confirmPickup -> NPC boards
  manager.update(1 / 60, {
    vehicleX: req1.pickupX,
    vehicleY: 0,
    vehicleZ: req1.pickupZ,
    vehicleHeading: 0,
    vehicleSpeedKmh: 0,
    vehicleId: 'sr_apex_gt',
    controlMode: 'driving',
  });
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking?.status, 'ARRIVED_AT_PICKUP');
  assert.equal(snap.canConfirmPickup, true);
  assert.equal(manager.confirmPickup(req1.pickupX, req1.pickupZ).ok, true);

  for (let i = 0; i < 85; i++) {
    manager.update(1 / 60, {
      vehicleX: req1.pickupX,
      vehicleY: 0,
      vehicleZ: req1.pickupZ,
      vehicleHeading: 0,
      vehicleSpeedKmh: 0,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking?.status, 'DRIVING_TO_DESTINATION');
  assert.equal(snap.passengerNpc.visible, false, 'Passenger NPC hides inside car once boarded');

  // Simulate arriving slow at dropoff -> confirmDropoff -> unloading + completion
  manager.update(1 / 60, {
    vehicleX: req1.destinationX,
    vehicleY: 0,
    vehicleZ: req1.destinationZ,
    vehicleHeading: 0,
    vehicleSpeedKmh: 0,
    vehicleId: 'sr_apex_gt',
    controlMode: 'driving',
  });
  snap = manager.getSnapshot();
  assert.equal(snap.canConfirmDropoff, true);
  assert.equal(manager.confirmDropoff(req1.destinationX, req1.destinationZ).ok, true);

  for (let i = 0; i < 75; i++) {
    manager.update(1 / 60, {
      vehicleX: req1.destinationX,
      vehicleY: 0,
      vehicleZ: req1.destinationZ,
      vehicleHeading: 0,
      vehicleSpeedKmh: 0,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }
  assert.ok(completedEvt !== null, 'Completion callback should fire upon unloading at destination');
  assert.equal((completedEvt as TaxiLifeCompletionEvent).tripId, req1.tripId);
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking, null);
  assert.equal(snap.tripHistory.length, 1);
  assert.equal(snap.tripHistory[0].status, 'completed');

  // Cancel lifecycle
  const reqCancel = manager.generateBookingNow(startStand.x, startStand.z);
  assert.ok(reqCancel);
  manager.acceptRequest(reqCancel.tripId, startStand.x, startStand.z, 0);
  manager.cancelActiveBooking();
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking, null);
  assert.equal(snap.tripHistory[0].status, 'cancelled');

  // Expiry lifecycle (>35s idle)
  const expireMgr = new TaxiLifeManager({ navigator, taxiServiceOnline: true });
  const expReq = expireMgr.generateBookingNow(startStand.x, startStand.z);
  assert.ok(expReq);
  // Step 40s in 1s chunks
  for (let s = 0; s < 40; s++) {
    expireMgr.update(1.0, {
      vehicleX: startStand.x,
      vehicleY: 0,
      vehicleZ: startStand.z,
      vehicleHeading: 0,
      vehicleSpeedKmh: 0,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }
  assert.equal(expReq.status, 'EXPIRED', 'Unaccepted request should expire after 35s');

  // 5. Backend /v1/taxi/complete endpoint + duplicate replay guard
  const app = express();
  app.use(express.json());
  app.use('/v1', createApiRouter());
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
  const baseUrl = `http://127.0.0.1:${addr.port}/v1`;

  try {
    const guestHeaders = {
      'Content-Type': 'application/json',
      'x-guest-uid': 'guest_phase1_taxi_tester',
      'Idempotency-Key': 'idemp_trip_001',
    };

    const payload = {
      tripId: 'trip_phase1_verify_001',
      vehicleId: 'sr_apex_gt',
      distanceMeters: 640,
      rating: 4.9,
      pickupName: startStand.name,
      destinationName: endStand.name,
    };

    const res1 = await fetch(`${baseUrl}/taxi/complete`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify(payload),
    });
    assert.equal(res1.status, 200);
    const json1 = (await res1.json()) as {
      completed: boolean;
      coinsAwarded: number;
      xpAwarded: number;
      rewardSignature: string;
      totalCoins: number;
    };
    assert.equal(json1.completed, true);
    assert.ok(json1.coinsAwarded > 200);
    assert.ok(json1.xpAwarded > 80);
    assert.ok(json1.rewardSignature.length > 16);

    // Same Idempotency-Key returns cached 200 without double crediting
    const resCached = await fetch(`${baseUrl}/taxi/complete`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify(payload),
    });
    assert.equal(resCached.status, 200);
    const jsonCached = (await resCached.json()) as { totalCoins: number };
    assert.equal(jsonCached.totalCoins, json1.totalCoins);

    // Different Idempotency-Key replaying same tripId must return 409 DUPLICATE_TRIP_REWARD
    const resReplay = await fetch(`${baseUrl}/taxi/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-guest-uid': 'guest_phase1_taxi_tester',
        'Idempotency-Key': 'idemp_trip_001_replay_attempt',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(resReplay.status, 409);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  console.log('ALL PHASE 1 OPEN-WORLD & TAXI MVP TESTS PASSED');
}

runPhase1Tests().catch((err) => {
  console.error('Phase 1 test suite failed:', err);
  process.exit(1);
});
