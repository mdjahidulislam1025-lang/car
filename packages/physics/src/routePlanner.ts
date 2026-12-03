import type {
  NavigationRouteMode,
  NavigationRouteNodeStep,
  Vec3Tuple,
} from '@street-racing/shared-types';
import type { RoadGraph, RoadGraphNode } from './roadGraph';

export interface PlannedRoadRoute {
  waypoints: Vec3Tuple[];
  steps: NavigationRouteNodeStep[];
  totalDistanceMeters: number;
  estimatedTimeSeconds: number;
  mode: NavigationRouteMode;
  algorithm: 'astar' | 'dijkstra';
}

export interface PlanRouteOptions {
  mode?: NavigationRouteMode;
  algorithm?: 'astar' | 'dijkstra';
}

/**
 * A* and Dijkstra road-network pathfinder operating over RoadGraph.
 * Supports both 'shortest' (minimum meters) and 'fastest' (minimum travel time using road speeds).
 */
export class RoutePlanner {
  private readonly graph: RoadGraph;

  constructor(graph: RoadGraph) {
    this.graph = graph;
  }

  public planRoute(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    options?: PlanRouteOptions,
  ): PlannedRoadRoute {
    const mode: NavigationRouteMode = options?.mode ?? 'fastest';
    const algorithm: 'astar' | 'dijkstra' = options?.algorithm ?? 'astar';
    const nodes = this.graph.nodes;
    const directDist = Math.hypot(toX - fromX, toZ - fromZ);

    if (nodes.length === 0 || directDist < 18) {
      const startRoad = this.graph.findNearestRoad(fromX, fromZ)?.node;
      const endRoad = this.graph.findNearestRoad(toX, toZ)?.node;
      const startName = startRoad?.roadName ?? 'City Street';
      const endName = endRoad?.roadName ?? startName;
      return {
        waypoints: [
          { x: fromX, y: startRoad?.y ?? 0, z: fromZ },
          { x: toX, y: endRoad?.y ?? 0, z: toZ },
        ],
        steps: [
          {
            nodeId: startRoad?.id ?? 0,
            x: fromX,
            y: startRoad?.y ?? 0,
            z: fromZ,
            segmentId: startRoad?.segmentId ?? 'local',
            roadName: startName,
            roadKind: startRoad?.kind ?? 'city_street',
          },
          {
            nodeId: endRoad?.id ?? 0,
            x: toX,
            y: endRoad?.y ?? 0,
            z: toZ,
            segmentId: endRoad?.segmentId ?? 'local',
            roadName: endName,
            roadKind: endRoad?.kind ?? 'city_street',
          },
        ],
        totalDistanceMeters: Math.round(directDist),
        estimatedTimeSeconds: Math.max(2, Math.round(directDist / 14)),
        mode,
        algorithm,
      };
    }

    const startId = this.graph.findNearestNodeId(fromX, fromZ);
    const goalId = this.graph.findNearestNodeId(toX, toZ);
    const goalNode = nodes[goalId];
    const nCount = nodes.length;

    const gScore = new Float64Array(nCount);
    const fScore = new Float64Array(nCount);
    const distAccum = new Float64Array(nCount);
    const timeAccum = new Float64Array(nCount);
    const prev = new Int32Array(nCount);
    const closed = new Uint8Array(nCount);
    const openSet = new Uint8Array(nCount);

    gScore.fill(Infinity);
    fScore.fill(Infinity);
    distAccum.fill(Infinity);
    timeAccum.fill(Infinity);
    prev.fill(-1);

    gScore[startId] = 0;
    distAccum[startId] = 0;
    timeAccum[startId] = 0;
    fScore[startId] =
      algorithm === 'astar'
        ? this.heuristicCost(nodes[startId], goalNode, mode)
        : 0;
    openSet[startId] = 1;

    for (let iter = 0; iter < nCount; iter++) {
      let current = -1;
      let bestF = Infinity;

      for (let i = 0; i < nCount; i++) {
        if (openSet[i] && !closed[i] && fScore[i] < bestF) {
          bestF = fScore[i];
          current = i;
        }
      }

      if (current === -1 || current === goalId) break;
      openSet[current] = 0;
      closed[current] = 1;

      const edges = nodes[current].edges;
      for (let e = 0; e < edges.length; e++) {
        const edge = edges[e];
        if (closed[edge.to]) continue;

        const edgeWeight = mode === 'shortest' ? edge.distance : edge.travelTimeSec;
        const tentativeG = gScore[current] + edgeWeight;

        if (tentativeG < gScore[edge.to]) {
          prev[edge.to] = current;
          gScore[edge.to] = tentativeG;
          distAccum[edge.to] = distAccum[current] + edge.distance;
          timeAccum[edge.to] = timeAccum[current] + edge.travelTimeSec;
          const h =
            algorithm === 'astar'
              ? this.heuristicCost(nodes[edge.to], goalNode, mode)
              : 0;
          fScore[edge.to] = tentativeG + h;
          openSet[edge.to] = 1;
        }
      }
    }

    const nodePath: RoadGraphNode[] = [];
    if (prev[goalId] !== -1 || startId === goalId) {
      let cur = goalId;
      while (cur !== -1) {
        nodePath.push(nodes[cur]);
        if (cur === startId) break;
        cur = prev[cur];
      }
      nodePath.reverse();
    }

    const firstNode = nodePath[0] ?? nodes[startId];
    const lastNode = nodePath[nodePath.length - 1] ?? nodes[goalId];

    const steps: NavigationRouteNodeStep[] = [
      {
        nodeId: firstNode.id,
        x: fromX,
        y: firstNode.y,
        z: fromZ,
        segmentId: firstNode.segmentId,
        roadName: firstNode.roadName,
        roadKind: firstNode.kind,
      },
    ];

    for (let i = 0; i < nodePath.length; i++) {
      const node = nodePath[i];
      const lastStep = steps[steps.length - 1];
      if (Math.hypot(node.x - lastStep.x, node.z - lastStep.z) > 3) {
        steps.push({
          nodeId: node.id,
          x: node.x,
          y: node.y,
          z: node.z,
          segmentId: node.segmentId,
          roadName: node.roadName,
          roadKind: node.kind,
        });
      }
    }

    const finalPrev = steps[steps.length - 1];
    if (Math.hypot(toX - finalPrev.x, toZ - finalPrev.z) > 2) {
      steps.push({
        nodeId: lastNode.id,
        x: toX,
        y: lastNode.y,
        z: toZ,
        segmentId: lastNode.segmentId,
        roadName: lastNode.roadName,
        roadKind: lastNode.kind,
      });
    }

    const waypoints: Vec3Tuple[] = steps.map((s) => ({ x: s.x, y: s.y, z: s.z }));

    let totalDistance = 0;
    let totalTimeSec = 0;
    for (let i = 1; i < steps.length; i++) {
      const segDist = Math.hypot(steps[i].x - steps[i - 1].x, steps[i].z - steps[i - 1].z);
      totalDistance += segDist;
      const spd =
        steps[i].roadKind === 'highway'
          ? 28
          : steps[i].roadKind === 'bridge' || steps[i].roadKind === 'tunnel'
            ? 23
            : 15.5;
      totalTimeSec += segDist / spd;
    }

    return {
      waypoints,
      steps,
      totalDistanceMeters: Math.round(totalDistance),
      estimatedTimeSeconds: Math.max(3, Math.round(totalTimeSec)),
      mode,
      algorithm,
    };
  }

  private heuristicCost(
    node: RoadGraphNode,
    goal: RoadGraphNode,
    mode: NavigationRouteMode,
  ): number {
    const dist = Math.hypot(goal.x - node.x, goal.z - node.z);
    if (mode === 'shortest') return dist;
    return dist / Math.max(1, this.graph.maxSpeedMs);
  }
}
