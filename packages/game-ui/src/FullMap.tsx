import React, { useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Maximize,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  METRO_TAXI_STANDS,
  OPEN_WORLD_CITIES,
  OPEN_WORLD_LOCATIONS,
  OPEN_WORLD_ROAD_SEGMENTS,
} from '@street-racing/game-config';
import type {
  NavigationRouteMode,
  NavigationTelemetryState,
  OpenWorldCityId,
  TaxiBookingRequest,
  Vec3Tuple,
} from '@street-racing/shared-types';

const WORLD_MIN = -780;
const WORLD_MAX = 780;
const SVG_SIZE = 640;

export function worldToMapSvg(wx: number, wz: number): [number, number] {
  const pad = 34;
  const span = WORLD_MAX - WORLD_MIN;
  const sx = pad + ((wx - WORLD_MIN) / span) * (SVG_SIZE - pad * 2);
  const sy = pad + ((wz - WORLD_MIN) / span) * (SVG_SIZE - pad * 2);
  return [sx, sy];
}

export type MapFilterCategory = 'all' | 'services' | 'taxi' | 'events';

interface FullMapProps {
  inSession: boolean;
  playerX?: number;
  playerZ?: number;
  playerHeading?: number;
  activeWaypointId: string | null;
  selectedLocId: string;
  selectedCityId: OpenWorldCityId;
  activeBooking?: TaxiBookingRequest | null;
  navigation?: NavigationTelemetryState | null;
  navigationRoutePoints?: Vec3Tuple[];
  routeMode?: NavigationRouteMode;
  onChangeRouteMode?: (mode: NavigationRouteMode) => void;
  onSelectLocation: (locId: string, cityId: OpenWorldCityId) => void;
  onSelectCity: (cityId: OpenWorldCityId) => void;
}

export const FullMap: React.FC<FullMapProps> = ({
  inSession,
  playerX = -450,
  playerZ = -450,
  playerHeading = 0,
  activeWaypointId,
  selectedLocId,
  selectedCityId,
  activeBooking = null,
  navigation = null,
  navigationRoutePoints = [],
  routeMode = 'fastest',
  onChangeRouteMode,
  onSelectLocation,
  onSelectCity,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [filter, setFilter] = useState<MapFilterCategory>('all');
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const [pxSvg, pySvg] = worldToMapSvg(playerX, playerZ);
  const playerDeg = (playerHeading * 180) / Math.PI;

  const routePts = useMemo(() => {
    if (navigation?.waypoints && navigation.waypoints.length >= 2) {
      return navigation.waypoints;
    }
    return navigationRoutePoints;
  }, [navigation?.waypoints, navigationRoutePoints]);

  const activeRouteSvg = useMemo(
    () =>
      routePts
        .map((p) => {
          const [sx, sy] = worldToMapSvg(p.x, p.z);
          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
        })
        .join(' '),
    [routePts],
  );

  const visibleLocations = useMemo(() => {
    if (filter === 'all') return OPEN_WORLD_LOCATIONS;
    if (filter === 'services') {
      return OPEN_WORLD_LOCATIONS.filter(
        (l) => l.type === 'fuel_station' || l.type === 'garage',
      );
    }
    if (filter === 'events') {
      return OPEN_WORLD_LOCATIONS.filter(
        (l) =>
          l.type === 'street_race' ||
          l.type === 'drift_zone' ||
          l.type === 'speed_trap' ||
          l.type === 'viewpoint',
      );
    }
    return [];
  }, [filter]);

  const isPickupPhase =
    activeBooking &&
    (activeBooking.status === 'ACCEPTED' ||
      activeBooking.status === 'DRIVING_TO_PICKUP' ||
      activeBooking.status === 'ARRIVED_AT_PICKUP');

  const isDropoffPhase =
    activeBooking &&
    (activeBooking.status === 'PASSENGER_ONBOARD' ||
      activeBooking.status === 'DRIVING_TO_DESTINATION');

  const clampPan = (nx: number, ny: number, z: number) => {
    const maxPan = ((z - 1) * SVG_SIZE) * 0.55 + 140;
    return {
      x: Math.max(-maxPan, Math.min(maxPan, nx)),
      y: Math.max(-maxPan, Math.min(maxPan, ny)),
    };
  };

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2))));
      setPan((p) => clampPan(p.x, p.y, next));
      return next;
    });
  };

  const centerOnPlayer = () => {
    const targetZoom = Math.max(zoom, 1.85);
    setZoom(targetZoom);
    const offsetX = (SVG_SIZE * 0.5 - pxSvg) * targetZoom * 0.48;
    const offsetY = (SVG_SIZE * 0.5 - pySvg) * targetZoom * 0.48;
    setPan(clampPan(offsetX, offsetY, targetZoom));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="space-y-3">
      {/* Interactive Toolbar: Filters + Route Mode + Zoom/Pan Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['all', 'All'],
              ['services', 'Fuel & Garage'],
              ['taxi', 'Taxi Stands'],
              ['events', 'Races & POIs'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                filter === id
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {onChangeRouteMode && (
            <div className="flex overflow-hidden rounded-lg border border-white/15 bg-black/40 text-[10px] font-bold uppercase">
              {(['fastest', 'shortest'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeRouteMode(mode)}
                  className={`px-2 py-1 ${
                    routeMode === mode
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => adjustZoom(-0.35)}
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:border-cyan-400"
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono-num min-w-[36px] text-center text-[11px] font-bold text-slate-300">
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => adjustZoom(0.35)}
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:border-cyan-400"
            title="Zoom In"
            aria-label="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          {inSession && (
            <button
              type="button"
              onClick={centerOnPlayer}
              className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-cyan-300 hover:border-cyan-400"
              title="Center on Player"
              aria-label="Center on Player"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={resetView}
            className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:border-cyan-400"
            title="Reset Map View"
            aria-label="Reset Map View"
          >
            <Maximize className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Pannable / Zoomable SVG City Map */}
      <div
        className="relative cursor-grab overflow-hidden rounded-xl border border-white/15 bg-[#070a11] active:cursor-grabbing select-none touch-none"
        onWheel={(e) => {
          e.preventDefault();
          adjustZoom(e.deltaY < 0 ? 0.25 : -0.25);
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('[data-map-pin]')) return;
          dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origPanX: pan.x,
            origPanY: pan.y,
          };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.startX;
          const dy = e.clientY - dragRef.current.startY;
          setPan(clampPan(dragRef.current.origPanX + dx, dragRef.current.origPanY + dy, zoom));
        }}
        onPointerUp={(e) => {
          dragRef.current.active = false;
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // ignore
          }
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <svg
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="block aspect-square max-h-[500px] w-full"
        >
          <g
            transform={`translate(${SVG_SIZE * 0.5 + pan.x}, ${SVG_SIZE * 0.5 + pan.y}) scale(${zoom}) translate(${-SVG_SIZE * 0.5}, ${-SVG_SIZE * 0.5})`}
          >
            {/* 4 Biome Quadrants */}
            <rect x="0" y="0" width="320" height="320" fill="#111827" />
            <rect x="320" y="0" width="320" height="320" fill="#0c263d" />
            <rect x="0" y="320" width="320" height="320" fill="#0f291e" />
            <rect x="320" y="320" width="320" height="320" fill="#271c12" />

            {/* Ocean Bay East Coast */}
            <path
              d="M 555 0 L 640 0 L 640 310 L 580 280 Q 595 160 555 0 Z"
              fill="#0369a1"
              opacity="0.55"
            />

            {/* Grid Lines */}
            {[160, 320, 480].map((g) => (
              <React.Fragment key={g}>
                <line
                  x1={g}
                  y1={0}
                  x2={g}
                  y2={SVG_SIZE}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="4 6"
                />
                <line
                  x1={0}
                  y1={g}
                  x2={SVG_SIZE}
                  y2={g}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="4 6"
                />
              </React.Fragment>
            ))}

            {/* Connected Road Segments + Road Names */}
            {OPEN_WORLD_ROAD_SEGMENTS.map((seg) => {
              const pts = seg.points
                .map((p) => {
                  const [sx, sy] = worldToMapSvg(p.x, p.z);
                  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                })
                .join(' ');
              const strokeColor =
                seg.kind === 'bridge'
                  ? '#38bdf8'
                  : seg.kind === 'tunnel'
                    ? '#a855f7'
                    : seg.kind === 'highway'
                      ? '#fbbf24'
                      : seg.kind === 'mountain_pass'
                        ? '#34d399'
                        : '#94a3b8';

              const midPt = seg.points[Math.floor(seg.points.length / 2)];
              const [mx, my] = worldToMapSvg(midPt.x, midPt.z);

              return (
                <g key={seg.segmentId}>
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#020617"
                    strokeWidth={seg.kind === 'highway' ? 10 : 8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={pts}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={seg.kind === 'highway' ? 4.5 : 3.2}
                    strokeDasharray={seg.kind === 'tunnel' ? '7 4' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {zoom >= 1.35 && (
                    <text
                      x={mx}
                      y={my - 5}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize={7.5 / Math.sqrt(zoom)}
                      fontWeight="600"
                      style={{ paintOrder: 'stroke', stroke: '#020617', strokeWidth: 2 }}
                    >
                      {seg.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Road-Graph Active GPS Route Polyline */}
            {activeRouteSvg && (
              <g>
                <polyline
                  points={activeRouteSvg}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity="0.45"
                  strokeWidth={7 / Math.sqrt(zoom)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={activeRouteSvg}
                  fill="none"
                  stroke={
                    isDropoffPhase
                      ? '#f59e0b'
                      : isPickupPhase
                        ? '#10b981'
                        : '#38bdf8'
                  }
                  strokeWidth={4.2 / Math.sqrt(zoom)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* City Region Labels */}
            {OPEN_WORLD_CITIES.map((city) => {
              const [cx, cy] = worldToMapSvg(city.centerX, city.centerZ);
              const isSel = selectedCityId === city.cityId;
              return (
                <g
                  key={city.cityId}
                  data-map-pin="true"
                  onClick={() => onSelectCity(city.cityId)}
                  className="cursor-pointer"
                >
                  <rect
                    x={cx - 54}
                    y={cy - 12}
                    width="108"
                    height="22"
                    rx="6"
                    fill={isSel ? city.accentColor : 'rgba(9, 13, 22, 0.86)'}
                    stroke={city.accentColor}
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx}
                    y={cy + 3}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="10.5"
                    fontWeight="bold"
                  >
                    {city.name.toUpperCase()}
                  </text>
                </g>
              );
            })}

            {/* Metro City Taxi Stands */}
            {(filter === 'all' || filter === 'taxi') &&
              METRO_TAXI_STANDS.map((stand) => {
                const [tx, ty] = worldToMapSvg(stand.x, stand.z);
                return (
                  <g key={stand.standId}>
                    <rect
                      x={tx - 4}
                      y={ty - 4}
                      width="8"
                      height="8"
                      rx="2"
                      fill="#facc15"
                      stroke="#090d16"
                      strokeWidth="1.2"
                    />
                    {zoom >= 1.5 && (
                      <text
                        x={tx}
                        y={ty + 12}
                        textAnchor="middle"
                        fill="#fef08a"
                        fontSize={7 / Math.sqrt(zoom)}
                        fontWeight="bold"
                      >
                        {stand.name}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Discoverable Activity & Service Pins */}
            {visibleLocations.map((loc) => {
              const [lx, ly] = worldToMapSvg(loc.x, loc.z);
              const isSelected = selectedLocId === loc.id;
              const isWaypoint = activeWaypointId === loc.id;
              return (
                <g
                  key={loc.id}
                  data-map-pin="true"
                  onClick={() => onSelectLocation(loc.id, loc.cityId)}
                  className="cursor-pointer"
                >
                  {isWaypoint && (
                    <circle
                      cx={lx}
                      cy={ly}
                      r="13"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.2"
                    />
                  )}
                  <circle
                    cx={lx}
                    cy={ly}
                    r={isSelected ? 8.5 : 6.5}
                    fill={loc.accentColor}
                    stroke="#ffffff"
                    strokeWidth={isSelected ? 2.4 : 1.4}
                  />
                  {zoom >= 1.4 && (
                    <text
                      x={lx}
                      y={ly - 10}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize={7.5 / Math.sqrt(zoom)}
                      fontWeight="600"
                    >
                      {loc.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Active Taxi Booking Passenger & Destination Markers */}
            {activeBooking && isPickupPhase && (
              <g>
                {(() => {
                  const [px, py] = worldToMapSvg(
                    activeBooking.pickupX,
                    activeBooking.pickupZ,
                  );
                  return (
                    <>
                      <circle
                        cx={px}
                        cy={py}
                        r="14"
                        fill="rgba(16, 185, 129, 0.25)"
                        stroke="#34d399"
                        strokeWidth="2"
                      />
                      <circle
                        cx={px}
                        cy={py}
                        r="6.5"
                        fill="#10b981"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                      />
                      <text
                        x={px}
                        y={py - 16}
                        textAnchor="middle"
                        fill="#a7f3d0"
                        fontSize="10"
                        fontWeight="bold"
                      >
                        PICKUP: {activeBooking.passengerName.split(' ')[0]}
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {activeBooking && (
              <g>
                {(() => {
                  const [dx, dy] = worldToMapSvg(
                    activeBooking.destinationX,
                    activeBooking.destinationZ,
                  );
                  return (
                    <>
                      <circle
                        cx={dx}
                        cy={dy}
                        r={isDropoffPhase ? 14 : 9}
                        fill="rgba(245, 158, 11, 0.24)"
                        stroke="#fbbf24"
                        strokeWidth={isDropoffPhase ? '2' : '1.4'}
                      />
                      <polygon
                        points={`${dx},${dy - 7} ${dx + 7},${dy} ${dx},${dy + 7} ${dx - 7},${dy}`}
                        fill="#f59e0b"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                      <text
                        x={dx}
                        y={dy - 14}
                        textAnchor="middle"
                        fill="#fde68a"
                        fontSize="9.5"
                        fontWeight="bold"
                      >
                        DEST: {activeBooking.destinationName}
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {/* Player Live Heading Marker */}
            {inSession && (
              <g transform={`translate(${pxSvg}, ${pySvg}) rotate(${-playerDeg + 180})`}>
                <polygon
                  points="0,-12 9,9 0,4 -9,9"
                  fill="#06b6d4"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            )}
          </g>

          {/* Compass North Badge */}
          <g transform="translate(612, 26)">
            <circle cx="0" cy="0" r="14" fill="rgba(7,10,18,0.88)" stroke="#f43f5e" strokeWidth="1.5" />
            <text x="0" y="4" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="bold">
              N
            </text>
          </g>
        </svg>

        {/* Road Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d111a] px-4 py-2 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#94a3b8]" /> Street
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#fbbf24]" /> Highway
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#38bdf8]" /> Bridge
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#a855f7]" /> Tunnel
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#10b981]" /> Pickup
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3.5 rounded bg-[#f59e0b]" /> Dropoff
          </span>
        </div>
      </div>
    </div>
  );
};
