import assert from 'node:assert/strict';
import {
  METRO_TAXI_STANDS,
  OPEN_WORLD_ROAD_SEGMENTS,
} from '../packages/game-config/src';
import {
  OpenWorldRoadNetwork,
  RoadGraph,
  RoadGraphNavigator,
  RoutePlanner,
  RouteTracker,
} from '../packages/physics/src';
import {
  PICKUP_INTERACT_RADIUS_M,
  TaxiLifeManager,
  type TaxiLifeCompletionEvent,
} from '../packages/game-engine/src/taxiLifeManager';
import {
  NavigationVoiceManager,
  formatSpokenPhrase,
} from '../packages/game-engine/src/navigationVoice';
import type { NavigationTelemetryState } from '../packages/shared-types/src';

function runNavigationTests() {
  const roadNet = new OpenWorldRoadNetwork(OPEN_WORLD_ROAD_SEGMENTS);
  const graph = new RoadGraph(roadNet, OPEN_WORLD_ROAD_SEGMENTS);
  const planner = new RoutePlanner(graph);
  const tracker = new RouteTracker(graph);
  const navigator = new RoadGraphNavigator(roadNet, OPEN_WORLD_ROAD_SEGMENTS);

  // Verify graph connectivity across Metro City & cross-city highways
  assert.ok(graph.nodes.length >= 40, 'RoadGraph should contain interconnected nodes');
  const startStand = METRO_TAXI_STANDS[0]; // Metro Downtown Plaza
  const distantStand = METRO_TAXI_STANDS[4];

  // ------------------------------------------------------------------
  // Test 6a: Shortest vs Fastest road-graph pathfinding (A* and Dijkstra)
  // ------------------------------------------------------------------
  const astarFast = planner.planRoute(
    startStand.x,
    startStand.z,
    distantStand.x,
    distantStand.z,
    { mode: 'fastest', algorithm: 'astar' },
  );
  const dijkstraFast = planner.planRoute(
    startStand.x,
    startStand.z,
    distantStand.x,
    distantStand.z,
    { mode: 'fastest', algorithm: 'dijkstra' },
  );
  const astarShort = planner.planRoute(
    startStand.x,
    startStand.z,
    distantStand.x,
    distantStand.z,
    { mode: 'shortest', algorithm: 'astar' },
  );
  const intercityOcean = planner.planRoute(
    startStand.x,
    startStand.z,
    450,
    -450,
    { mode: 'fastest', algorithm: 'astar' },
  );

  assert.ok(astarFast.waypoints.length >= 3, 'Route must follow actual road waypoints');
  assert.ok(astarFast.totalDistanceMeters > 150, 'Metro City stand route distance should exceed 150m');
  assert.ok(intercityOcean.totalDistanceMeters > 800, 'Metro -> Ocean route distance should exceed 800m');
  assert.ok(
    Math.abs(astarFast.totalDistanceMeters - dijkstraFast.totalDistanceMeters) < 5,
    'A* and Dijkstra must converge on matching optimal route cost',
  );
  assert.ok(
    astarShort.totalDistanceMeters <= astarFast.totalDistanceMeters + 1,
    'Shortest route distance must be <= fastest route distance',
  );

  // ------------------------------------------------------------------
  // Test 1: Accept booking -> verify pickup marker, distance, direction, ETA
  // ------------------------------------------------------------------
  let completedEvt: TaxiLifeCompletionEvent | null = null;
  const manager = new TaxiLifeManager({
    navigator,
    taxiServiceOnline: true,
    routeMode: 'fastest',
    onTripCompleted: (evt) => {
      completedEvt = evt;
    },
  });

  // Start vehicle at Metro North Gate while booking pickup is nearby
  const originStand = METRO_TAXI_STANDS[3]; // (-450, -610)
  const req = manager.generateBookingNow(startStand.x, startStand.z);
  assert.ok(req, 'Should generate a valid booking request');

  const accepted = manager.acceptRequest(req.tripId, originStand.x, originStand.z, 0);
  assert.equal(accepted, true, 'Booking should be accepted');

  // Force pickup far enough from origin if random chose same stand
  if (Math.hypot(originStand.x - req.pickupX, originStand.z - req.pickupZ) < 60) {
    manager.update(0.05, {
      vehicleX: METRO_TAXI_STANDS[1].x,
      vehicleY: 0,
      vehicleZ: METRO_TAXI_STANDS[1].z,
      vehicleHeading: 0,
      vehicleSpeedKmh: 36,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }

  let snap = manager.getSnapshot();
  assert.equal(snap.navigation.jobState, 'NAVIGATING_TO_PICKUP');
  assert.equal(snap.navigation.targetType, 'pickup');
  assert.equal(snap.navigation.passengerName, req.passengerName);
  assert.ok(snap.navigation.waypoints.length >= 2, 'Active GPS route must expose waypoints');
  assert.ok(snap.navigation.distanceRemainingMeters > 0, 'Distance remaining must be positive');
  assert.ok(snap.navigation.etaSeconds >= 1, 'Dynamic ETA must be calculated');
  assert.ok(snap.navigation.nextTurnText.length > 3, 'Turn instruction text must be populated');
  assert.ok(snap.navigation.currentRoadName.length > 0, 'Current road name must be detected');

  // ------------------------------------------------------------------
  // Test 2: Off-route recalculation when taking wrong turn (>28m off route)
  // ------------------------------------------------------------------
  const initialRecalcCount = snap.navigation.recalculationCount;
  // Move player off the active corridor onto an orthogonal/distant point (>35m away)
  const wrongTurnX = req.pickupX + 185;
  const wrongTurnZ = req.pickupZ + 175;
  manager.update(0.4, {
    vehicleX: wrongTurnX,
    vehicleY: 0,
    vehicleZ: wrongTurnZ,
    vehicleHeading: Math.PI * 0.5,
    vehicleSpeedKmh: 50,
    vehicleId: 'sr_apex_gt',
    controlMode: 'driving',
  });
  snap = manager.getSnapshot();
  assert.ok(
    snap.navigation.recalculationCount > initialRecalcCount,
    'Driving off-route (>28m) must trigger automatic route recalculation',
  );
  assert.ok(
    snap.navigation.waypoints.length >= 2,
    'Recalculated route must return a valid polyline to target',
  );

  // Also verify RouteTracker unit turn classification directly
  const sampleRoute = planner.planRoute(-450, -610, -310, -450, {
    mode: 'fastest',
    algorithm: 'astar',
  });
  tracker.setRoute(sampleRoute);
  const tracked = tracker.track(-450, -560, 0, 14);
  assert.equal(tracked.offRoute, false);
  assert.ok(tracked.distanceRemainingMeters > 100);
  assert.ok(tracked.turnKey.length > 0);

  // ------------------------------------------------------------------
  // Test 3: Strict Pickup radius & manual confirmation guard
  // ------------------------------------------------------------------
  const farConfirm = manager.confirmPickup(req.pickupX + 45, req.pickupZ);
  assert.equal(farConfirm.ok, false, 'Pickup must fail when vehicle is outside 16m radius');
  assert.ok(farConfirm.reason?.includes(`${PICKUP_INTERACT_RADIUS_M} m`));

  // Drive into pickup zone (within 16m, slow speed)
  manager.update(0.25, {
    vehicleX: req.pickupX + 3,
    vehicleY: 0,
    vehicleZ: req.pickupZ - 2,
    vehicleHeading: 0,
    vehicleSpeedKmh: 4,
    vehicleId: 'sr_apex_gt',
    controlMode: 'driving',
  });
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking?.status, 'ARRIVED_AT_PICKUP');
  assert.equal(snap.navigation.jobState, 'ARRIVED_AT_PICKUP');
  assert.equal(snap.canConfirmPickup, true, 'HUD must allow pickup interaction inside zone');

  const pickupConfirm = manager.confirmPickup(req.pickupX + 3, req.pickupZ - 2);
  assert.equal(pickupConfirm.ok, true, 'Confirm pickup inside 16m must succeed');

  // Step through passenger walk-to-door boarding (1.2s)
  for (let i = 0; i < 80; i++) {
    manager.update(1 / 60, {
      vehicleX: req.pickupX + 3,
      vehicleY: 0,
      vehicleZ: req.pickupZ - 2,
      vehicleHeading: 0,
      vehicleSpeedKmh: 0,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }

  // ------------------------------------------------------------------
  // Test 4: Target switch from Pickup -> Destination upon boarding
  // ------------------------------------------------------------------
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking?.status, 'DRIVING_TO_DESTINATION');
  assert.equal(snap.navigation.targetType, 'destination');
  assert.equal(snap.navigation.targetLabel, req.destinationName);
  assert.equal(snap.canConfirmPickup, false);
  assert.equal(snap.passengerNpc.visible, false, 'Passenger marker clears on board');
  assert.ok(snap.navigation.waypoints.length >= 2, 'New route to destination must be calculated');

  // ------------------------------------------------------------------
  // Test 5: Destination arrival, dropoff guard & completion
  // ------------------------------------------------------------------
  const earlyDropoff = manager.confirmDropoff(req.pickupX, req.pickupZ);
  assert.equal(earlyDropoff.ok, false, 'Dropoff outside destination radius must be rejected');

  manager.update(0.25, {
    vehicleX: req.destinationX - 2,
    vehicleY: 0,
    vehicleZ: req.destinationZ + 2,
    vehicleHeading: 0,
    vehicleSpeedKmh: 3,
    vehicleId: 'sr_apex_gt',
    controlMode: 'driving',
  });
  snap = manager.getSnapshot();
  assert.equal(snap.navigation.jobState, 'ARRIVED_AT_DESTINATION');
  assert.equal(snap.canConfirmDropoff, true);

  assert.equal(manager.confirmDropoff(req.destinationX - 2, req.destinationZ + 2).ok, true);
  for (let i = 0; i < 70; i++) {
    manager.update(1 / 60, {
      vehicleX: req.destinationX - 2,
      vehicleY: 0,
      vehicleZ: req.destinationZ + 2,
      vehicleHeading: 0,
      vehicleSpeedKmh: 0,
      vehicleId: 'sr_apex_gt',
      controlMode: 'driving',
    });
  }
  assert.ok(completedEvt !== null, 'Trip must complete after unloading at destination');
  snap = manager.getSnapshot();
  assert.equal(snap.activeBooking, null);
  assert.equal(snap.navigation.jobState, 'NO_ACTIVE_JOB');
  assert.equal(snap.tripHistory.length, 1);

  // ------------------------------------------------------------------
  // Test 6b: Voice deduplication & phrase formatting
  // ------------------------------------------------------------------
  const voice = new NavigationVoiceManager({ enabled: true, volume: 0.75 });
  const navSample: NavigationTelemetryState = {
    jobState: 'NAVIGATING_TO_PICKUP',
    routeMode: 'fastest',
    targetType: 'pickup',
    targetLabel: 'Civic Plaza',
    passengerName: 'Alex',
    bookingId: 'trip_voice_test',
    targetX: -450,
    targetZ: -450,
    pickupX: -450,
    pickupZ: -450,
    destinationX: -310,
    destinationZ: -450,
    waypoints: [],
    distanceRemainingMeters: 210,
    etaSeconds: 18,
    nextTurnType: 'right',
    nextTurnDistanceMeters: 120,
    nextTurnText: 'Turn right in 120 m onto Crescent Ave',
    turnKey: 'right:Crescent Ave:0',
    currentRoadName: 'Civic Ring West',
    nextRoadName: 'Crescent Ave',
    currentRouteSegmentIndex: 0,
    offRoute: false,
    recalculating: false,
    recalculationCount: 0,
    canConfirmPickup: false,
    canConfirmDropoff: false,
    pickupDistanceMeters: 210,
    dropoffDistanceMeters: 0,
  };

  const firstSpoken = voice.maybeAnnounce(navSample);
  assert.equal(firstSpoken, 'Turn right in 120 meters onto Crescent Ave');
  const dupSpoken = voice.maybeAnnounce(navSample);
  assert.equal(dupSpoken, null, 'Same turnKey must not trigger duplicate voice instructions');
  assert.equal(formatSpokenPhrase('Arrive in 1.2 km'), 'Arrive in 1.2 kilometers');

  console.log('ALL REAL-TIME GPS NAVIGATION TESTS PASSED');
}

runNavigationTests();
