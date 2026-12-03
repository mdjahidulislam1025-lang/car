import type {
  NavigationRouteNodeStep,
  TurnInstructionType,
  Vec3Tuple,
} from '@street-racing/shared-types';
import { normalizeAngle } from './index';
import type { RoadGraph } from './roadGraph';
import type { PlannedRoadRoute } from './routePlanner';

export interface RouteTrackingUpdate {
  currentRouteSegmentIndex: number;
  distanceRemainingMeters: number;
  etaSeconds: number;
  nextTurnType: TurnInstructionType;
  nextTurnDistanceMeters: number;
  nextTurnText: string;
  turnKey: string;
  currentRoadName: string;
  nextRoadName: string;
  offRoute: boolean;
  distanceToRouteMeters: number;
  remainingWaypoints: Vec3Tuple[];
}

const OFF_ROUTE_THRESHOLD_METERS = 28;
const ARRIVAL_THRESHOLD_METERS = 16;

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { dist: number; t: number; projX: number; projZ: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) {
    return { dist: Math.hypot(px - ax, pz - az), t: 0, projX: ax, projZ: az };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const projX = ax + vx * t;
  const projZ = az + vz * t;
  return { dist: Math.hypot(px - projX, pz - projZ), t, projX, projZ };
}

function formatDistancePhrase(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  const rounded = Math.max(10, Math.round(meters / 10) * 10);
  return `${rounded} m`;
}

/**
 * Tracks real-time vehicle or pedestrian progress along a planned road route,
 * detects off-route deviations, computes exact remaining road distance & ETA,
 * and synthesizes upcoming turn-by-turn instructions & road names.
 */
export class RouteTracker {
  private readonly graph: RoadGraph;
  private route: PlannedRoadRoute | null = null;
  private currentSegIndex = 0;

  constructor(graph: RoadGraph) {
    this.graph = graph;
  }

  public setRoute(route: PlannedRoadRoute | null): void {
    this.route = route;
    this.currentSegIndex = 0;
  }

  public getRoute(): PlannedRoadRoute | null {
    return this.route;
  }

  public track(
    posX: number,
    posZ: number,
    headingRad: number,
    speedMs: number,
  ): RouteTrackingUpdate {
    const nearestRoad = this.graph.findNearestRoad(posX, posZ)?.node;
    const fallbackRoadName = nearestRoad?.roadName ?? 'Metro Road';

    if (!this.route || this.route.steps.length < 2) {
      return {
        currentRouteSegmentIndex: 0,
        distanceRemainingMeters: 0,
        etaSeconds: 0,
        nextTurnType: 'straight',
        nextTurnDistanceMeters: 0,
        nextTurnText: 'Ready for GPS dispatch',
        turnKey: 'idle',
        currentRoadName: fallbackRoadName,
        nextRoadName: fallbackRoadName,
        offRoute: false,
        distanceToRouteMeters: 0,
        remainingWaypoints: [],
      };
    }

    const steps = this.route.steps;
    const goal = steps[steps.length - 1];

    // 1. Find closest polyline segment on active route
    let bestSegIdx = 0;
    let bestProj = { dist: Infinity, t: 0, projX: posX, projZ: posZ };

    for (let i = 0; i < steps.length - 1; i++) {
      const a = steps[i];
      const b = steps[i + 1];
      const res = pointToSegmentDist(posX, posZ, a.x, a.z, b.x, b.z);
      if (res.dist < bestProj.dist) {
        bestProj = res;
        bestSegIdx = i;
      }
    }

    this.currentSegIndex = bestSegIdx;
    const offRoute = bestProj.dist > OFF_ROUTE_THRESHOLD_METERS;

    // 2. Compute exact remaining distance along active route polyline from projected position
    const segEnd = steps[bestSegIdx + 1];
    let distanceRemaining = Math.hypot(segEnd.x - bestProj.projX, segEnd.z - bestProj.projZ);
    const segmentLengths: number[] = [];
    for (let i = bestSegIdx + 1; i < steps.length - 1; i++) {
      const d = Math.hypot(steps[i + 1].x - steps[i].x, steps[i + 1].z - steps[i].z);
      segmentLengths.push(d);
      distanceRemaining += d;
    }

    const directToGoal = Math.hypot(goal.x - posX, goal.z - posZ);
    const distMeters = Math.round(Math.min(distanceRemaining, Math.max(directToGoal, distanceRemaining)));

    // Build remaining waypoints starting from player's current position for smooth map drawing
    const remainingWaypoints: Vec3Tuple[] = [{ x: posX, y: steps[bestSegIdx].y, z: posZ }];
    for (let i = bestSegIdx + 1; i < steps.length; i++) {
      remainingWaypoints.push({ x: steps[i].x, y: steps[i].y, z: steps[i].z });
    }

    // Current & next road name
    const currentStep = steps[bestSegIdx];
    const currentRoadName = offRoute
      ? fallbackRoadName
      : currentStep.roadName || fallbackRoadName;

    let nextRoadName = goal.roadName || currentRoadName;
    for (let i = bestSegIdx + 1; i < steps.length; i++) {
      if (steps[i].roadName && steps[i].roadName !== currentRoadName) {
        nextRoadName = steps[i].roadName;
        break;
      }
    }

    // Dynamic ETA: blend current driving speed with expected urban pace (min 12.5 m/s ~ 45 km/h)
    const effectiveSpeedMs = Math.max(12.5, Math.min(34, speedMs > 3 ? speedMs * 0.65 + 14 * 0.35 : 15));
    const etaSeconds =
      distMeters <= ARRIVAL_THRESHOLD_METERS
        ? 0
        : Math.max(2, Math.round(distMeters / effectiveSpeedMs));

    // 3. Determine immediate heading alignment & next major turn/road event
    const lookTarget = steps[bestSegIdx + 1];
    const immediateBearing = Math.atan2(lookTarget.x - posX, lookTarget.z - posZ);
    const headingDelta = normalizeAngle(immediateBearing - headingRad);

    if (directToGoal <= ARRIVAL_THRESHOLD_METERS) {
      return {
        currentRouteSegmentIndex: bestSegIdx,
        distanceRemainingMeters: Math.round(directToGoal),
        etaSeconds: 0,
        nextTurnType: 'arrived',
        nextTurnDistanceMeters: Math.round(directToGoal),
        nextTurnText: 'You have arrived',
        turnKey: `arrived_${goal.nodeId}`,
        currentRoadName,
        nextRoadName: goal.roadName,
        offRoute: false,
        distanceToRouteMeters: bestProj.dist,
        remainingWaypoints,
      };
    }

    if (distMeters <= 60) {
      return {
        currentRouteSegmentIndex: bestSegIdx,
        distanceRemainingMeters: distMeters,
        etaSeconds,
        nextTurnType: 'destination_ahead',
        nextTurnDistanceMeters: distMeters,
        nextTurnText: `Destination ahead in ${formatDistancePhrase(distMeters)}`,
        turnKey: `dest_ahead_${goal.nodeId}`,
        currentRoadName,
        nextRoadName: goal.roadName,
        offRoute,
        distanceToRouteMeters: bestProj.dist,
        remainingWaypoints,
      };
    }

    // Check if player needs a U-turn right now on the road
    if (!offRoute && Math.abs(headingDelta) > 2.25 && speedMs < 18) {
      return {
        currentRouteSegmentIndex: bestSegIdx,
        distanceRemainingMeters: distMeters,
        etaSeconds,
        nextTurnType: 'uturn',
        nextTurnDistanceMeters: 0,
        nextTurnText: `Make a U-turn onto ${currentRoadName}`,
        turnKey: `uturn_${currentStep.segmentId}`,
        currentRoadName,
        nextRoadName,
        offRoute,
        distanceToRouteMeters: bestProj.dist,
        remainingWaypoints,
      };
    }

    // Scan ahead from bestSegIdx + 1 to find the next meaningful bend or road-kind change
    const nextEvent = this.findNextTurnEvent(
      steps,
      bestSegIdx,
      bestProj.projX,
      bestProj.projZ,
    );

    if (nextEvent) {
      return {
        currentRouteSegmentIndex: bestSegIdx,
        distanceRemainingMeters: distMeters,
        etaSeconds,
        nextTurnType: nextEvent.type,
        nextTurnDistanceMeters: nextEvent.distanceMeters,
        nextTurnText: nextEvent.text,
        turnKey: nextEvent.turnKey,
        currentRoadName,
        nextRoadName: nextEvent.roadName || nextRoadName,
        offRoute,
        distanceToRouteMeters: bestProj.dist,
        remainingWaypoints,
      };
    }

    return {
      currentRouteSegmentIndex: bestSegIdx,
      distanceRemainingMeters: distMeters,
      etaSeconds,
      nextTurnType: 'straight',
      nextTurnDistanceMeters: distMeters,
      nextTurnText: `Continue straight for ${formatDistancePhrase(distMeters)}`,
      turnKey: `straight_${currentStep.segmentId}_${Math.floor(distMeters / 120)}`,
      currentRoadName,
      nextRoadName,
      offRoute,
      distanceToRouteMeters: bestProj.dist,
      remainingWaypoints,
    };
  }

  private findNextTurnEvent(
    steps: NavigationRouteNodeStep[],
    startSegIdx: number,
    projX: number,
    projZ: number,
  ): {
    type: TurnInstructionType;
    distanceMeters: number;
    text: string;
    turnKey: string;
    roadName: string;
  } | null {
    // Accumulate distance up to node (i + 1)
    let accumDist = Math.hypot(
      steps[startSegIdx + 1].x - projX,
      steps[startSegIdx + 1].z - projZ,
    );

    for (let i = startSegIdx + 1; i < steps.length - 1; i++) {
      const prevNode = steps[i - 1];
      const pivotNode = steps[i];
      const nextNode = steps[i + 1];

      // 1. Check road infrastructure transitions (bridge, tunnel, highway, exit)
      if (pivotNode.roadKind !== nextNode.roadKind) {
        const dRound = Math.round(accumDist);
        if (nextNode.roadKind === 'bridge') {
          return {
            type: 'bridge',
            distanceMeters: dRound,
            text:
              dRound <= 35
                ? `Take the bridge (${nextNode.roadName})`
                : `Take the bridge in ${formatDistancePhrase(dRound)}`,
            turnKey: `bridge_${nextNode.segmentId}`,
            roadName: nextNode.roadName,
          };
        }
        if (nextNode.roadKind === 'tunnel') {
          return {
            type: 'tunnel',
            distanceMeters: dRound,
            text:
              dRound <= 35
                ? `Enter the tunnel (${nextNode.roadName})`
                : `Enter the tunnel in ${formatDistancePhrase(dRound)}`,
            turnKey: `tunnel_${nextNode.segmentId}`,
            roadName: nextNode.roadName,
          };
        }
        if (nextNode.roadKind === 'highway') {
          return {
            type: 'highway',
            distanceMeters: dRound,
            text:
              dRound <= 35
                ? `Enter the highway (${nextNode.roadName})`
                : `Enter the highway in ${formatDistancePhrase(dRound)}`,
            turnKey: `highway_${nextNode.segmentId}`,
            roadName: nextNode.roadName,
          };
        }
        if (pivotNode.roadKind === 'highway' && nextNode.roadKind === 'city_street') {
          return {
            type: 'exit',
            distanceMeters: dRound,
            text:
              dRound <= 35
                ? `Take the exit onto ${nextNode.roadName}`
                : `Take the next exit in ${formatDistancePhrase(dRound)}`,
            turnKey: `exit_${nextNode.segmentId}`,
            roadName: nextNode.roadName,
          };
        }
      }

      // 2. Check directional turn angle across (prev -> pivot -> next)
      const inBearing = Math.atan2(pivotNode.x - prevNode.x, pivotNode.z - prevNode.z);
      const outBearing = Math.atan2(nextNode.x - pivotNode.x, nextNode.z - pivotNode.z);
      const turnAngle = normalizeAngle(outBearing - inBearing);
      const absAngle = Math.abs(turnAngle);

      if (absAngle > 0.42) {
        const dRound = Math.round(accumDist);
        const turnType: TurnInstructionType =
          turnAngle > 0
            ? absAngle > 0.72
              ? 'left'
              : 'slight_left'
            : absAngle > 0.72
              ? 'right'
              : 'slight_right';

        const dirLabel =
          turnType === 'left'
            ? 'Turn left'
            : turnType === 'slight_left'
              ? 'Keep left'
              : turnType === 'right'
                ? 'Turn right'
                : 'Keep right';

        const roadClause =
          nextNode.roadName && nextNode.roadName !== pivotNode.roadName
            ? ` onto ${nextNode.roadName}`
            : '';

        const text =
          dRound <= 25
            ? `${dirLabel}${roadClause}`
            : `${dirLabel} in ${formatDistancePhrase(dRound)}`;

        return {
          type: turnType,
          distanceMeters: dRound,
          text,
          turnKey: `${turnType}_${pivotNode.nodeId}_${nextNode.segmentId}`,
          roadName: nextNode.roadName,
        };
      }

      accumDist += Math.hypot(nextNode.x - pivotNode.x, nextNode.z - pivotNode.z);
    }

    return null;
  }
}
