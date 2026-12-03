import type {
  NavigationJobState,
  NavigationRouteMode,
  NavigationTelemetryState,
} from '@street-racing/shared-types';
import type { RoadGraph } from './roadGraph';
import { RoutePlanner, type PlannedRoadRoute } from './routePlanner';
import { RouteTracker } from './routeTracker';

export interface NavigationTargetSpec {
  jobState: NavigationJobState;
  targetType: 'none' | 'pickup' | 'destination' | 'waypoint';
  targetLabel: string;
  passengerName?: string | null;
  bookingId?: string | null;
  targetX: number | null;
  targetZ: number | null;
  pickupX?: number | null;
  pickupZ?: number | null;
  destinationX?: number | null;
  destinationZ?: number | null;
  canConfirmPickup?: boolean;
  canConfirmDropoff?: boolean;
}

/**
 * Coordinates RoadGraph, RoutePlanner (A* / Dijkstra), and RouteTracker
 * to deliver smooth, throttled real-time GPS state & off-route recalculation.
 */
export class NavigationManager {
  public readonly graph: RoadGraph;
  public readonly planner: RoutePlanner;
  public readonly tracker: RouteTracker;

  private routeMode: NavigationRouteMode = 'fastest';
  private activeTarget: NavigationTargetSpec = {
    jobState: 'NO_ACTIVE_JOB',
    targetType: 'none',
    targetLabel: 'Free Roam',
    targetX: null,
    targetZ: null,
  };

  private recalcCooldownSec = 0;
  private recalculationCount = 0;
  private isRecalculating = false;
  private lastRouteTargetKey = '';
  private lastPlannedRoute: PlannedRoadRoute | null = null;
  private lastTelemetry: NavigationTelemetryState;

  constructor(graph: RoadGraph, routeMode: NavigationRouteMode = 'fastest') {
    this.graph = graph;
    this.planner = new RoutePlanner(graph);
    this.tracker = new RouteTracker(graph);
    this.routeMode = routeMode;
    this.lastTelemetry = this.buildIdleTelemetry();
  }

  public setRouteMode(mode: NavigationRouteMode): void {
    if (this.routeMode === mode) return;
    this.routeMode = mode;
    // Force immediate recompute on next update
    this.lastRouteTargetKey = '';
    this.recalcCooldownSec = 0;
  }

  public getRouteMode(): NavigationRouteMode {
    return this.routeMode;
  }

  public setTarget(spec: NavigationTargetSpec, posX: number, posZ: number): void {
    const nextKey = `${spec.targetType}:${spec.bookingId ?? ''}:${spec.targetX ?? ''}:${spec.targetZ ?? ''}:${this.routeMode}`;
    const targetChanged = nextKey !== this.lastRouteTargetKey;
    this.activeTarget = spec;

    if (spec.targetX === null || spec.targetZ === null || spec.targetType === 'none') {
      this.tracker.setRoute(null);
      this.lastPlannedRoute = null;
      this.lastRouteTargetKey = '';
      this.isRecalculating = false;
      this.lastTelemetry = this.buildIdleTelemetry(spec.jobState);
      return;
    }

    if (targetChanged) {
      this.lastRouteTargetKey = nextKey;
      this.recomputeRoute(posX, posZ, spec.targetX, spec.targetZ);
      this.recalcCooldownSec = 0.25;
    }
  }

  public forceRecalculate(posX: number, posZ: number): void {
    if (this.activeTarget.targetX === null || this.activeTarget.targetZ === null) return;
    this.recalculationCount += 1;
    this.isRecalculating = true;
    this.recomputeRoute(posX, posZ, this.activeTarget.targetX, this.activeTarget.targetZ);
    this.recalcCooldownSec = 0.25;
  }

  public update(
    dt: number,
    posX: number,
    posZ: number,
    headingRad: number,
    speedMs: number,
  ): NavigationTelemetryState {
    if (
      this.activeTarget.targetX === null ||
      this.activeTarget.targetZ === null ||
      this.activeTarget.targetType === 'none'
    ) {
      const road = this.graph.findNearestRoad(posX, posZ)?.node.roadName ?? 'Metro Road';
      this.lastTelemetry = {
        ...this.buildIdleTelemetry(this.activeTarget.jobState),
        currentRoadName: road,
        nextRoadName: road,
      };
      return this.lastTelemetry;
    }

    this.recalcCooldownSec = Math.max(0, this.recalcCooldownSec - dt);

    if (!this.lastPlannedRoute) {
      this.recomputeRoute(posX, posZ, this.activeTarget.targetX, this.activeTarget.targetZ);
    }

    let tracked = this.tracker.track(posX, posZ, headingRad, speedMs);

    // Trigger immediate automatic recalculation when player leaves the suggested road (>28m)
    if (tracked.offRoute && this.recalcCooldownSec <= 0) {
      this.recalculationCount += 1;
      this.isRecalculating = true;
      this.recomputeRoute(posX, posZ, this.activeTarget.targetX, this.activeTarget.targetZ);
      this.recalcCooldownSec = 0.35; // throttled to keep driving silky smooth
      tracked = this.tracker.track(posX, posZ, headingRad, speedMs);
    } else if (this.recalcCooldownSec <= 0.15) {
      this.isRecalculating = false;
    }

    const pickupDist =
      this.activeTarget.pickupX !== null &&
      this.activeTarget.pickupX !== undefined &&
      this.activeTarget.pickupZ !== null &&
      this.activeTarget.pickupZ !== undefined
        ? Math.round(Math.hypot(this.activeTarget.pickupX - posX, this.activeTarget.pickupZ - posZ))
        : 0;

    const dropoffDist =
      this.activeTarget.destinationX !== null &&
      this.activeTarget.destinationX !== undefined &&
      this.activeTarget.destinationZ !== null &&
      this.activeTarget.destinationZ !== undefined
        ? Math.round(
            Math.hypot(this.activeTarget.destinationX - posX, this.activeTarget.destinationZ - posZ),
          )
        : 0;

    const arrivedPickup = this.activeTarget.jobState === 'ARRIVED_AT_PICKUP';
    const arrivedDest = this.activeTarget.jobState === 'ARRIVED_AT_DESTINATION';

    this.lastTelemetry = {
      jobState: this.activeTarget.jobState,
      routeMode: this.routeMode,
      targetType: this.activeTarget.targetType,
      targetLabel: this.activeTarget.targetLabel,
      passengerName: this.activeTarget.passengerName ?? null,
      bookingId: this.activeTarget.bookingId ?? null,
      targetX: this.activeTarget.targetX,
      targetZ: this.activeTarget.targetZ,
      pickupX: this.activeTarget.pickupX ?? null,
      pickupZ: this.activeTarget.pickupZ ?? null,
      destinationX: this.activeTarget.destinationX ?? null,
      destinationZ: this.activeTarget.destinationZ ?? null,
      waypoints: tracked.remainingWaypoints,
      distanceRemainingMeters:
        arrivedPickup || arrivedDest ? 0 : tracked.distanceRemainingMeters,
      etaSeconds: arrivedPickup || arrivedDest ? 0 : tracked.etaSeconds,
      nextTurnType:
        arrivedPickup || arrivedDest ? 'arrived' : tracked.nextTurnType,
      nextTurnDistanceMeters:
        arrivedPickup || arrivedDest ? 0 : tracked.nextTurnDistanceMeters,
      nextTurnText: arrivedPickup
        ? 'Arrived at pickup point — Pick up passenger'
        : arrivedDest
          ? 'You have arrived — Complete dropoff'
          : tracked.nextTurnText,
      turnKey: arrivedPickup
        ? `arrived_pickup_${this.activeTarget.bookingId ?? 'job'}`
        : arrivedDest
          ? `arrived_dest_${this.activeTarget.bookingId ?? 'job'}`
          : tracked.turnKey,
      currentRoadName: tracked.currentRoadName,
      nextRoadName: tracked.nextRoadName,
      currentRouteSegmentIndex: tracked.currentRouteSegmentIndex,
      offRoute: tracked.offRoute,
      recalculating: this.isRecalculating,
      recalculationCount: this.recalculationCount,
      canConfirmPickup: Boolean(this.activeTarget.canConfirmPickup),
      canConfirmDropoff: Boolean(this.activeTarget.canConfirmDropoff),
      pickupDistanceMeters: pickupDist,
      dropoffDistanceMeters: dropoffDist,
    };

    return this.lastTelemetry;
  }

  public getTelemetry(): NavigationTelemetryState {
    return this.lastTelemetry;
  }

  public getPlannedRoute(): PlannedRoadRoute | null {
    return this.lastPlannedRoute;
  }

  private recomputeRoute(fromX: number, fromZ: number, toX: number, toZ: number): void {
    const planned = this.planner.planRoute(fromX, fromZ, toX, toZ, {
      mode: this.routeMode,
      algorithm: 'astar',
    });
    this.lastPlannedRoute = planned;
    this.tracker.setRoute(planned);
  }

  private buildIdleTelemetry(jobState: NavigationJobState = 'NO_ACTIVE_JOB'): NavigationTelemetryState {
    return {
      jobState,
      routeMode: this.routeMode,
      targetType: 'none',
      targetLabel: 'Free Roam',
      passengerName: null,
      bookingId: null,
      targetX: null,
      targetZ: null,
      pickupX: null,
      pickupZ: null,
      destinationX: null,
      destinationZ: null,
      waypoints: [],
      distanceRemainingMeters: 0,
      etaSeconds: 0,
      nextTurnType: 'straight',
      nextTurnDistanceMeters: 0,
      nextTurnText: 'Accept a booking or set a map waypoint',
      turnKey: 'idle',
      currentRoadName: 'Metro Road',
      nextRoadName: 'Metro Road',
      currentRouteSegmentIndex: 0,
      offRoute: false,
      recalculating: false,
      recalculationCount: this.recalculationCount,
      canConfirmPickup: false,
      canConfirmDropoff: false,
      pickupDistanceMeters: 0,
      dropoffDistanceMeters: 0,
    };
  }
}
