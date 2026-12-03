import React, { useEffect, useRef } from 'react';
import { Compass, Maximize2 } from 'lucide-react';
import {
  METRO_TAXI_STANDS,
  OPEN_WORLD_LOCATIONS,
  OPEN_WORLD_ROAD_SEGMENTS,
  TRACK_CATALOG,
} from '@street-racing/game-config';
import type {
  MinimapOrientationMode,
  MinimapSize,
  RaceTelemetrySnapshot,
} from '@street-racing/shared-types';
import {
  drawDestinationCanvasMarker,
  drawPassengerCanvasMarker,
} from './NavigationMarkers';

interface MinimapProps {
  telemetry: RaceTelemetrySnapshot;
  trackId: string;
  orientation: MinimapOrientationMode;
  size: MinimapSize;
  onToggleOrientation?: () => void;
  onOpenFullMap?: () => void;
}

const SIZE_DIMS: Record<MinimapSize, { w: number; h: number; className: string }> = {
  small: { w: 148, h: 120, className: 'w-[126px] h-[104px] sm:w-[148px] sm:h-[120px]' },
  medium: { w: 184, h: 148, className: 'w-[148px] h-[118px] sm:w-[184px] sm:h-[148px]' },
  large: { w: 220, h: 176, className: 'w-[170px] h-[136px] sm:w-[220px] sm:h-[176px]' },
};

export const Minimap: React.FC<MinimapProps> = ({
  telemetry,
  trackId,
  orientation,
  size,
  onToggleOrientation,
  onOpenFullMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dims = SIZE_DIMS[size] ?? SIZE_DIMS.medium;
  const ow = telemetry.openWorld;
  const life = ow?.life;
  const nav = life?.navigation;
  const taxi = telemetry.taxi;
  const isOnFoot = life?.controlMode === 'on_foot';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Dark tactical GPS map surface
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    if (ow) {
      const px = telemetry.playerX ?? 0;
      const pz = telemetry.playerZ ?? 0;
      const heading = telemetry.playerHeading ?? 0;
      const rotating = orientation === 'rotating';
      const range = size === 'small' ? 235 : size === 'large' ? 320 : 275;
      const scale = Math.min(w, h) / (range * 2);
      const cx = w * 0.5;
      const cy = rotating ? h * 0.63 : h * 0.5;

      const sinH = Math.sin(heading);
      const cosH = Math.cos(heading);

      const project = (wx: number, wz: number): [number, number] => {
        const dx = wx - px;
        const dz = wz - pz;
        if (!rotating) {
          // North-Up: -Z is UP (-Y), +X is RIGHT (+X)
          return [cx + dx * scale, cy + dz * scale];
        }
        // Heading-Up: forward (sinH, cosH) -> UP (-Y), right (-cosH, sinH) -> RIGHT (+X)
        const forward = dx * sinH + dz * cosH;
        const right = -dx * cosH + dz * sinH;
        return [cx + right * scale, cy - forward * scale];
      };

      // Subtle map grid in North-Up or rotated world orientation
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const gridStep = 100;
      const gx0 = Math.floor((px - range * 1.4) / gridStep) * gridStep;
      const gx1 = px + range * 1.4;
      const gz0 = Math.floor((pz - range * 1.4) / gridStep) * gridStep;
      const gz1 = pz + range * 1.4;
      for (let gx = gx0; gx <= gx1; gx += gridStep) {
        const [x1, y1] = project(gx, gz0);
        const [x2, y2] = project(gx, gz1);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      for (let gz = gz0; gz <= gz1; gz += gridStep) {
        const [x1, y1] = project(gx0, gz);
        const [x2, y2] = project(gx1, gz);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // 1. Road network + intersections
      for (const seg of OPEN_WORLD_ROAD_SEGMENTS) {
        ctx.beginPath();
        seg.points.forEach((p, idx) => {
          const [sx, sy] = project(p.x, p.z);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.lineWidth = 7.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle =
          seg.kind === 'bridge'
            ? '#38bdf8'
            : seg.kind === 'tunnel'
              ? '#a855f7'
              : seg.kind === 'highway'
                ? '#fbbf24'
                : seg.kind === 'mountain_pass'
                  ? '#34d399'
                  : '#64748b';
        ctx.lineWidth = seg.kind === 'highway' ? 4 : 3;
        ctx.stroke();
      }

      // 2. Active Road-Graph GPS Route Polyline
      const routePts = nav?.waypoints?.length ? nav.waypoints : life?.navigationRoutePoints ?? [];
      if (routePts.length >= 2) {
        const isDest =
          nav?.targetType === 'destination' ||
          life?.activeBooking?.status === 'PASSENGER_ONBOARD' ||
          life?.activeBooking?.status === 'DRIVING_TO_DESTINATION';
        const routeColor =
          nav?.targetType === 'waypoint'
            ? '#38bdf8'
            : isDest
              ? '#f59e0b'
              : '#10b981';

        ctx.beginPath();
        routePts.forEach((pt, idx) => {
          const [sx, sy] = project(pt.x, pt.z);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.lineWidth = 6.5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = routeColor;
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // 3. Nearby Fuel Stations, Garages, Landmarks & Taxi Stands
      for (const loc of OPEN_WORLD_LOCATIONS) {
        const [lx, ly] = project(loc.x, loc.z);
        if (lx < -14 || lx > w + 14 || ly < -14 || ly > h + 14) continue;
        const isWp = loc.id === ow.activeWaypointId;
        const isService = loc.type === 'fuel_station' || loc.type === 'garage';

        ctx.beginPath();
        ctx.arc(lx, ly, isWp ? 4.8 : isService ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = isWp ? '#38bdf8' : loc.accentColor;
        ctx.fill();
        if (isService || isWp) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      for (const stand of METRO_TAXI_STANDS) {
        const [sx, sy] = project(stand.x, stand.z);
        if (sx < -10 || sx > w + 10 || sy < -10 || sy > h + 10) continue;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }

      // 4. Parked taxi indicator when walking on foot
      if (life && life.controlMode === 'on_foot') {
        const [vx, vy] = project(life.vehicleX, life.vehicleZ);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(vx - 4, vy - 4, 8, 8);
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(vx - 4, vy - 4, 8, 8);
      }

      // 5. Passenger & Destination markers
      const booking = life?.activeBooking;
      if (booking) {
        const isPickupStage =
          booking.status === 'ACCEPTED' ||
          booking.status === 'DRIVING_TO_PICKUP' ||
          booking.status === 'ARRIVED_AT_PICKUP';

        if (isPickupStage) {
          const [pxScreen, pyScreen] = project(booking.pickupX, booking.pickupZ);
          drawPassengerCanvasMarker(
            ctx,
            pxScreen,
            pyScreen,
            booking.status === 'ARRIVED_AT_PICKUP',
            booking.passengerName.split(' ')[0],
          );
        } else {
          const [dxScreen, dyScreen] = project(booking.destinationX, booking.destinationZ);
          drawDestinationCanvasMarker(
            ctx,
            dxScreen,
            dyScreen,
            Boolean(nav?.canConfirmDropoff),
          );
        }
      } else if (ow.activeWaypointId) {
        const wpLoc = OPEN_WORLD_LOCATIONS.find((l) => l.id === ow.activeWaypointId);
        if (wpLoc) {
          const [wx, wy] = project(wpLoc.x, wpLoc.z);
          drawDestinationCanvasMarker(ctx, wx, wy, false);
        }
      }

      // 6. North Compass Needle Indicator
      const northX = rotating ? cx - Math.sin(heading) * (Math.min(w, h) * 0.42) : cx;
      const northY = rotating ? cy * 0.8 + Math.cos(heading) * (Math.min(w, h) * 0.36) : 11;
      const clampedNx = Math.max(12, Math.min(w - 12, northX));
      const clampedNy = Math.max(11, Math.min(h - 11, northY));
      ctx.fillStyle = 'rgba(7, 10, 18, 0.88)';
      ctx.beginPath();
      ctx.arc(clampedNx, clampedNy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', clampedNx, clampedNy + 0.5);

      // 7. Player Vehicle / Character Arrow
      ctx.save();
      ctx.translate(cx, cy);
      if (!rotating) {
        ctx.rotate(Math.PI - heading);
      }
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 7);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fillStyle = isOnFoot ? '#fbbf24' : '#06b6d4';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Track Circuit & Dhaka Classic Mode Minimap
    const track = TRACK_CATALOG.find((t) => t.trackId === trackId) ?? TRACK_CATALOG[0];
    const pts = track.waypoints;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const pad = 16;
    const scale = Math.min(
      (w - pad * 2) / Math.max(1, maxX - minX),
      (h - pad * 2) / Math.max(1, maxZ - minZ),
    );
    const mapX = (x: number) => pad + (x - minX) * scale;
    const mapY = (z: number) => pad + (z - minZ) * scale;

    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(mapX(p.x), mapY(p.z));
      else ctx.lineTo(mapX(p.x), mapY(p.z));
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();

    for (const dot of telemetry.racerDots) {
      ctx.beginPath();
      ctx.arc(mapX(dot.x), mapY(dot.z), dot.isPlayer ? 5.5 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = dot.isPlayer ? '#06b6d4' : dot.color || '#f97316';
      ctx.fill();
      if (dot.isPlayer) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    if (taxi && taxi.phase !== 'trip_complete') {
      if (taxi.phase === 'on_trip') {
        drawDestinationCanvasMarker(ctx, mapX(taxi.targetX), mapY(taxi.targetZ), false);
      } else {
        drawPassengerCanvasMarker(ctx, mapX(taxi.targetX), mapY(taxi.targetZ), false);
      }
    }
  }, [
    isOnFoot,
    life,
    nav,
    orientation,
    ow,
    size,
    taxi,
    telemetry.playerHeading,
    telemetry.playerX,
    telemetry.playerZ,
    telemetry.racerDots,
    trackId,
  ]);

  return (
    <div className="pointer-events-auto relative overflow-hidden rounded-xl border-2 border-cyan-500/45 bg-[#070b14] shadow-[0_12px_32px_rgba(0,0,0,0.8)]">
      <canvas
        ref={canvasRef}
        width={dims.w}
        height={dims.h}
        className={`block ${dims.className}`}
      />

      {ow && (
        <div className="flex items-center justify-between gap-1 border-t border-white/10 bg-[#0b111e] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-300">
          {onToggleOrientation ? (
            <button
              type="button"
              onClick={onToggleOrientation}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-cyan-300 hover:bg-white/10"
              title="Switch Minimap Mode (Heading-Up / North-Up)"
            >
              <Compass className="h-3 w-3 shrink-0" />
              <span>{orientation === 'rotating' ? 'Rotate' : 'North-Up'}</span>
            </button>
          ) : (
            <span>{orientation === 'rotating' ? 'Rotate' : 'North-Up'}</span>
          )}
          {onOpenFullMap && (
            <button
              type="button"
              onClick={onOpenFullMap}
              className="flex items-center gap-1 rounded bg-white/5 px-1.5 py-0.5 text-emerald-300 hover:bg-emerald-500/20"
              title="Open Large City Map (M)"
            >
              <Maximize2 className="h-2.5 w-2.5 shrink-0" />
              <span>Map</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
