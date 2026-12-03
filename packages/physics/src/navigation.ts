import type {
  NavigationRouteMode,
  OpenWorldRoadSegment,
  TurnInstructionType,
  Vec3Tuple,
} from '@street-racing/shared-types';
import type { OpenWorldRoadNetwork } from './openWorldPhysics';
import { RoadGraph } from './roadGraph';
import { RoutePlanner } from './routePlanner';
import { RouteTracker } from './routeTracker';

export interface RoadRouteResult {
  waypoints: Vec3Tuple[];
  totalDistanceMeters: number;
  estimatedTimeSeconds: number;
  nextTurnHint: string;
  nextTurnType: TurnInstructionType;
  nextTurnDistanceMeters: number;
  currentRoadName: string;
  nextRoadName: string;
  turnKey: string;
}

/**
 * Compatibility wrapper & convenience facade backed by RoadGraph, RoutePlanner, and RouteTracker.
 */
export class RoadGraphNavigator {
  public readonly graph: RoadGraph;
  public readonly planner: RoutePlanner;
  public readonly tracker: RouteTracker;

  constructor(roadNet: OpenWorldRoadNetwork, segments?: OpenWorldRoadSegment[]) {
    this.graph = new RoadGraph(roadNet, segments);
    this.planner = new RoutePlanner(this.graph);
    this.tracker = new RouteTracker(this.graph);
  }

  public findNearestNodeId(x: number, z: number): number {
    return this.graph.findNearestNodeId(x, z);
  }

  public findRoute(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    currentHeading = 0,
    mode: NavigationRouteMode = 'fastest',
  ): RoadRouteResult {
    const planned = this.planner.planRoute(fromX, fromZ, toX, toZ, {
      mode,
      algorithm: 'astar',
    });
    this.tracker.setRoute(planned);
    const tracked = this.tracker.track(fromX, fromZ, currentHeading, 14);
    return {
      waypoints: planned.waypoints,
      totalDistanceMeters: planned.totalDistanceMeters,
      estimatedTimeSeconds: planned.estimatedTimeSeconds,
      nextTurnHint: tracked.nextTurnText,
      nextTurnType: tracked.nextTurnType,
      nextTurnDistanceMeters: tracked.nextTurnDistanceMeters,
      currentRoadName: tracked.currentRoadName,
      nextRoadName: tracked.nextRoadName,
      turnKey: tracked.turnKey,
    };
  }
}

export { RoadGraph, type RoadGraphNode, type RoadGraphEdge, type NearestRoadQueryResult } from './roadGraph';
export { RoutePlanner, type PlannedRoadRoute, type PlanRouteOptions } from './routePlanner';
export { RouteTracker, type RouteTrackingUpdate } from './routeTracker';
export { NavigationManager, type NavigationTargetSpec } from './navigationManager';
