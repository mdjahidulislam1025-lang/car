import type { OpenWorldRoadSegment } from '@street-racing/shared-types';
import type { OpenWorldRoadNetwork } from './openWorldPhysics';

export interface RoadGraphEdge {
  to: number;
  distance: number;
  travelTimeSec: number;
  segmentId: string;
  roadName: string;
  kind: OpenWorldRoadSegment['kind'];
  oneWay: boolean;
}

export interface RoadGraphNode {
  id: number;
  x: number;
  y: number;
  z: number;
  segmentId: string;
  roadName: string;
  kind: OpenWorldRoadSegment['kind'];
  speedLimitMs: number;
  isIntersection: boolean;
  edges: RoadGraphEdge[];
}

export interface NearestRoadQueryResult {
  node: RoadGraphNode;
  distanceMeters: number;
}

function defaultSpeedLimitMs(kind: OpenWorldRoadSegment['kind'], overrideKmh?: number): number {
  if (overrideKmh && overrideKmh > 0) return overrideKmh / 3.6;
  switch (kind) {
    case 'highway':
      return 108 / 3.6; // 30 m/s
    case 'bridge':
      return 92 / 3.6; // 25.5 m/s
    case 'tunnel':
      return 86 / 3.6; // 23.9 m/s
    case 'mountain_pass':
      return 54 / 3.6; // 15 m/s
    case 'city_street':
    default:
      return 62 / 3.6; // 17.2 m/s
  }
}

/**
 * Spatial road graph generated from OpenWorldRoadNetwork samples + OpenWorldRoadSegment metadata.
 * Preserves road names, speed profiles, bridges, tunnels, highways, one-way flags, and intersections.
 */
export class RoadGraph {
  public readonly nodes: RoadGraphNode[] = [];
  public readonly intersections: Array<{ x: number; z: number; roadNames: string[] }> = [];
  public readonly segmentNames = new Map<string, string>();
  public readonly segmentKinds = new Map<string, OpenWorldRoadSegment['kind']>();
  public readonly maxSpeedMs: number;

  constructor(roadNet: OpenWorldRoadNetwork, segmentDefs?: OpenWorldRoadSegment[]) {
    const defById = new Map<string, OpenWorldRoadSegment>();
    if (segmentDefs) {
      for (const def of segmentDefs) {
        defById.set(def.segmentId, def);
        this.segmentNames.set(def.segmentId, def.name);
        this.segmentKinds.set(def.segmentId, def.kind);
      }
    }

    let highestSpeed = 30;

    // 1. Build sequential nodes along each road segment polyline
    for (let sIdx = 0; sIdx < roadNet.segments.length; sIdx++) {
      const poly = roadNet.segments[sIdx];
      if (!poly || poly.length === 0) continue;

      const def = defById.get(poly[0].segmentId);
      const roadName = def?.name ?? formatSegmentFallbackName(poly[0].segmentId);
      const speedMs = defaultSpeedLimitMs(poly[0].kind, def?.speedLimitKmh);
      if (speedMs > highestSpeed) highestSpeed = speedMs;
      const isOneWay = Boolean(def?.oneWay);

      if (!this.segmentNames.has(poly[0].segmentId)) {
        this.segmentNames.set(poly[0].segmentId, roadName);
        this.segmentKinds.set(poly[0].segmentId, poly[0].kind);
      }

      for (let i = 0; i < poly.length; i++) {
        const s = poly[i];
        const nodeId = this.nodes.length;
        this.nodes.push({
          id: nodeId,
          x: s.x,
          y: s.y,
          z: s.z,
          segmentId: s.segmentId,
          roadName,
          kind: s.kind,
          speedLimitMs: speedMs,
          isIntersection: false,
          edges: [],
        });

        if (i > 0) {
          const prevId = nodeId - 1;
          const prev = this.nodes[prevId];
          const d = Math.hypot(s.x - prev.x, s.z - prev.z);
          if (d > 0.05) {
            const travelTime = d / speedMs;
            prev.edges.push({
              to: nodeId,
              distance: d,
              travelTimeSec: travelTime,
              segmentId: s.segmentId,
              roadName,
              kind: s.kind,
              oneWay: isOneWay,
            });
            if (!isOneWay) {
              this.nodes[nodeId].edges.push({
                to: prevId,
                distance: d,
                travelTimeSec: travelTime,
                segmentId: s.segmentId,
                roadName,
                kind: s.kind,
                oneWay: false,
              });
            }
          }
        }
      }
    }

    this.maxSpeedMs = highestSpeed;

    // 2. Link crossing/connecting segments at matching elevation to form real intersections
    const connectRadius = 21;
    const connectRadiusSq = connectRadius * connectRadius;
    const intersectionBuckets = new Map<string, { x: number; z: number; roads: Set<string> }>();

    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < this.nodes.length; j++) {
        const b = this.nodes[j];
        if (a.segmentId === b.segmentId) continue;
        if (Math.abs(a.y - b.y) > 2.5) continue;

        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq <= connectRadiusSq) {
          const d = Math.max(0.5, Math.sqrt(dSq));
          // Slight turn transfer penalty (0.6s) keeps planner from oscillating between overlapping roads
          const avgSpeed = Math.max(10, (a.speedLimitMs + b.speedLimitMs) * 0.5);
          a.edges.push({
            to: b.id,
            distance: d,
            travelTimeSec: d / avgSpeed + 0.6,
            segmentId: b.segmentId,
            roadName: b.roadName,
            kind: b.kind,
            oneWay: false,
          });
          b.edges.push({
            to: a.id,
            distance: d,
            travelTimeSec: d / avgSpeed + 0.6,
            segmentId: a.segmentId,
            roadName: a.roadName,
            kind: a.kind,
            oneWay: false,
          });
          a.isIntersection = true;
          b.isIntersection = true;

          const bucketKey = `${Math.round(a.x / 28) * 28}_${Math.round(a.z / 28) * 28}`;
          let bucket = intersectionBuckets.get(bucketKey);
          if (!bucket) {
            bucket = { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5, roads: new Set<string>() };
            intersectionBuckets.set(bucketKey, bucket);
          }
          bucket.roads.add(a.roadName);
          bucket.roads.add(b.roadName);
        }
      }
    }

    for (const bucket of intersectionBuckets.values()) {
      this.intersections.push({
        x: bucket.x,
        z: bucket.z,
        roadNames: Array.from(bucket.roads),
      });
    }
  }

  public getNode(nodeId: number): RoadGraphNode | undefined {
    return this.nodes[nodeId];
  }

  public findNearestNodeId(x: number, z: number): number {
    let bestId = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      const dx = x - n.x;
      const dz = z - n.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = i;
      }
    }
    return bestId;
  }

  public findNearestRoad(x: number, z: number): NearestRoadQueryResult | null {
    if (this.nodes.length === 0) return null;
    const id = this.findNearestNodeId(x, z);
    const node = this.nodes[id];
    return {
      node,
      distanceMeters: Math.hypot(x - node.x, z - node.z),
    };
  }
}

function formatSegmentFallbackName(segmentId: string): string {
  return segmentId
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
