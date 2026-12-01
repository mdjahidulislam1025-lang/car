import React, { useMemo, useState } from 'react';
import {
  CloudFog,
  CloudRain,
  Compass,
  Eye,
  Flame,
  Fuel,
  Gauge,
  MapPin,
  Moon,
  Navigation,
  Play,
  Sun,
  Sunset,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  OPEN_WORLD_CITIES,
  OPEN_WORLD_LOCATIONS,
  OPEN_WORLD_ROAD_SEGMENTS,
} from '@street-racing/game-config';
import type {
  OpenWorldActivityType,
  OpenWorldCityId,
  OpenWorldLocation,
  OpenWorldWeatherMode,
} from '@street-racing/shared-types';

interface OpenWorldMapModalProps {
  inSession: boolean;
  playerX?: number;
  playerZ?: number;
  playerHeading?: number;
  activeWaypointId: string | null;
  weather: OpenWorldWeatherMode;
  autoTimeCycle: boolean;
  onSelectWeather: (weather: OpenWorldWeatherMode) => void;
  onToggleAutoTime: (enabled: boolean) => void;
  onSetWaypoint: (locId: string | null) => void;
  onFastTravel: (x: number, z: number, cityId: OpenWorldCityId) => void;
  onLaunchOpenWorld?: (params: {
    startCityId: OpenWorldCityId;
    weather: OpenWorldWeatherMode;
    autoTimeCycle: boolean;
  }) => void;
  onLaunchActivityRace?: (trackId: string) => void;
  onOpenDhakaRealView?: () => void;
  onClose: () => void;
}

const WORLD_MIN = -780;
const WORLD_MAX = 780;
const SVG_SIZE = 640;

function worldToSvg(wx: number, wz: number): [number, number] {
  const pad = 34;
  const span = WORLD_MAX - WORLD_MIN;
  const sx = pad + ((wx - WORLD_MIN) / span) * (SVG_SIZE - pad * 2);
  const sy = pad + ((wz - WORLD_MIN) / span) * (SVG_SIZE - pad * 2);
  return [sx, sy];
}

const ACTIVITY_LABELS: Record<OpenWorldActivityType, string> = {
  street_race: 'Street Race',
  garage: 'Garage & Repair',
  fuel_station: 'Fuel & Nitro',
  drift_zone: 'Drift Zone',
  speed_trap: 'Speed Trap',
  viewpoint: 'Scenic Viewpoint',
};

function ActivityIcon({
  type,
  className,
}: {
  type: OpenWorldActivityType;
  className?: string;
}) {
  switch (type) {
    case 'street_race':
      return <Zap className={className} />;
    case 'garage':
      return <Wrench className={className} />;
    case 'fuel_station':
      return <Fuel className={className} />;
    case 'drift_zone':
      return <Flame className={className} />;
    case 'speed_trap':
      return <Gauge className={className} />;
    case 'viewpoint':
      return <Eye className={className} />;
  }
}

export const OpenWorldMapModal: React.FC<OpenWorldMapModalProps> = ({
  inSession,
  playerX = -450,
  playerZ = -450,
  playerHeading = 0,
  activeWaypointId,
  weather,
  autoTimeCycle,
  onSelectWeather,
  onToggleAutoTime,
  onSetWaypoint,
  onFastTravel,
  onLaunchOpenWorld,
  onLaunchActivityRace,
  onOpenDhakaRealView,
  onClose,
}) => {
  const [selectedLocId, setSelectedLocId] = useState<string>(
    activeWaypointId ?? OPEN_WORLD_LOCATIONS[0].id,
  );
  const [selectedCityId, setSelectedCityId] = useState<OpenWorldCityId>('metro_city');

  const selectedLoc: OpenWorldLocation = useMemo(
    () =>
      OPEN_WORLD_LOCATIONS.find((l) => l.id === selectedLocId) ?? OPEN_WORLD_LOCATIONS[0],
    [selectedLocId],
  );

  const selectedCity = useMemo(
    () =>
      OPEN_WORLD_CITIES.find((c) => c.cityId === selectedCityId) ?? OPEN_WORLD_CITIES[0],
    [selectedCityId],
  );

  const [pxSvg, pySvg] = worldToSvg(playerX, playerZ);
  const activeWp = activeWaypointId
    ? OPEN_WORLD_LOCATIONS.find((l) => l.id === activeWaypointId) ?? null
    : null;
  const wpSvg = activeWp ? worldToSvg(activeWp.x, activeWp.z) : null;
  const playerDeg = (playerHeading * 180) / Math.PI;

  const distToSelected = Math.round(
    Math.hypot(selectedLoc.x - playerX, selectedLoc.z - playerZ),
  );

  const weatherOptions: Array<{
    id: OpenWorldWeatherMode;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'clear', label: 'Clear', icon: <Sun className="h-3.5 w-3.5 text-amber-300" /> },
    { id: 'sunset', label: 'Sunset', icon: <Sunset className="h-3.5 w-3.5 text-orange-400" /> },
    { id: 'night', label: 'Night', icon: <Moon className="h-3.5 w-3.5 text-sky-300" /> },
    { id: 'rain', label: 'Rain', icon: <CloudRain className="h-3.5 w-3.5 text-cyan-300" /> },
    { id: 'fog', label: 'Fog', icon: <CloudFog className="h-3.5 w-3.5 text-slate-300" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-3 sm:p-5">
      <div className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0b0e16] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 shrink-0 text-rose-500" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white sm:text-xl">
                Connected Four-City Open World Map
              </h2>
              <p className="text-xs text-slate-400">
                Metro City · Ocean City · Mountain City · Industrial City — seamless highways, bridges & tunnels
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Open World Map"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="carbon-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
            {/* Left: Interactive SVG Road Network Map */}
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#070a11]">
                <svg
                  viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                  className="block aspect-square max-h-[520px] w-full"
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

                  {/* Subtle Grid Lines */}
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

                  {/* Connected Road Segments */}
                  {OPEN_WORLD_ROAD_SEGMENTS.map((seg) => {
                    const pts = seg.points
                      .map((p) => {
                        const [sx, sy] = worldToSvg(p.x, p.z);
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
                      </g>
                    );
                  })}

                  {/* Active GPS Route Line */}
                  {inSession && wpSvg && (
                    <line
                      x1={pxSvg}
                      y1={pySvg}
                      x2={wpSvg[0]}
                      y2={wpSvg[1]}
                      stroke="#f43f5e"
                      strokeWidth="2.5"
                      strokeDasharray="6 4"
                    />
                  )}

                  {/* City Region Labels */}
                  {OPEN_WORLD_CITIES.map((city) => {
                    const [cx, cy] = worldToSvg(city.centerX, city.centerZ);
                    const isSel = selectedCityId === city.cityId;
                    return (
                      <g
                        key={city.cityId}
                        onClick={() => setSelectedCityId(city.cityId)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={cx - 56}
                          y={cy - 13}
                          width="112"
                          height="24"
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
                          fontSize="11"
                          fontWeight="bold"
                        >
                          {city.name.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}

                  {/* Discoverable Activity Pins */}
                  {OPEN_WORLD_LOCATIONS.map((loc) => {
                    const [lx, ly] = worldToSvg(loc.x, loc.z);
                    const isSelected = selectedLocId === loc.id;
                    const isWaypoint = activeWaypointId === loc.id;
                    return (
                      <g
                        key={loc.id}
                        onClick={() => {
                          setSelectedLocId(loc.id);
                          setSelectedCityId(loc.cityId);
                        }}
                        className="cursor-pointer"
                      >
                        {isWaypoint && (
                          <circle
                            cx={lx}
                            cy={ly}
                            r="13"
                            fill="none"
                            stroke="#f43f5e"
                            strokeWidth="2"
                          />
                        )}
                        <circle
                          cx={lx}
                          cy={ly}
                          r={isSelected ? 9 : 7}
                          fill={loc.accentColor}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 2.4 : 1.5}
                        />
                      </g>
                    );
                  })}

                  {/* Player Live Heading Marker */}
                  {inSession && (
                    <g transform={`translate(${pxSvg}, ${pySvg}) rotate(${-playerDeg + 180})`}>
                      <polygon
                        points="0,-12 9,9 0,4 -9,9"
                        fill="#e11d48"
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </svg>

                {/* Road Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0d111a] px-4 py-2.5 text-[11px] text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded bg-[#94a3b8]" /> City Street
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded bg-[#fbbf24]" /> Highway
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded bg-[#38bdf8]" /> Ocean Bridge
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded bg-[#a855f7]" /> Rock Tunnel
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded bg-[#34d399]" /> Mountain Pass
                  </span>
                </div>
              </div>

              {/* 4 Connected Cities Quick Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {OPEN_WORLD_CITIES.map((c) => {
                  const active = c.cityId === selectedCityId;
                  return (
                    <button
                      key={c.cityId}
                      type="button"
                      onClick={() => {
                        setSelectedCityId(c.cityId);
                        const firstLoc = OPEN_WORLD_LOCATIONS.find(
                          (l) => l.cityId === c.cityId,
                        );
                        if (firstLoc) setSelectedLocId(firstLoc.id);
                      }}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-rose-500 bg-rose-950/35 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: c.accentColor }}
                        />
                        <span className="truncate">{c.name}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-slate-400">
                        {c.landmarks[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected Activity / City Dispatch + Weather & Actions */}
            <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#121622] p-5">
              {/* Selected City Overview */}
              <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Selected District
                  </div>
                  {selectedCityId === 'metro_city' && onOpenDhakaRealView && (
                    <button
                      type="button"
                      onClick={onOpenDhakaRealView}
                      className="flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      <Eye className="h-3 w-3" />
                      Dhaka Real View
                    </button>
                  )}
                </div>
                <div className="mt-0.5 font-display text-lg font-bold text-white">
                  {selectedCity.name}
                </div>
                <p className="mt-1 text-xs text-slate-300">{selectedCity.subtitle}</p>
              </div>

              {/* Selected Activity Pin Details */}
              <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span
                    className="flex items-center gap-1.5 uppercase tracking-wider"
                    style={{ color: selectedLoc.accentColor }}
                  >
                    <ActivityIcon type={selectedLoc.type} className="h-3.5 w-3.5" />
                    {ACTIVITY_LABELS[selectedLoc.type]}
                  </span>
                  {inSession && (
                    <span className="font-mono-num text-slate-400">
                      {distToSelected >= 1000
                        ? `${(distToSelected / 1000).toFixed(2)} km`
                        : `${distToSelected} m`}
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-xl font-bold text-white">
                  {selectedLoc.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {selectedLoc.description}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSetWaypoint(activeWaypointId === selectedLoc.id ? null : selectedLoc.id)
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                      activeWaypointId === selectedLoc.id
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-white/15 bg-white/5 text-white hover:border-sky-400'
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {activeWaypointId === selectedLoc.id ? 'Clear GPS' : 'Set GPS'}
                  </button>

                  {inSession && (
                    <button
                      type="button"
                      onClick={() => {
                        onFastTravel(selectedLoc.x, selectedLoc.z, selectedLoc.cityId);
                        onClose();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-600/80 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-sky-500"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Fast Travel
                    </button>
                  )}
                </div>

                {selectedLoc.trackId && onLaunchActivityRace && (
                  <button
                    type="button"
                    onClick={() => {
                      onLaunchActivityRace(selectedLoc.trackId!);
                      onClose();
                    }}
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-rose-500"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Street Race Event
                  </button>
                )}
              </div>

              {/* Weather & Time-of-Day Selector */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Weather & Time of Day
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAutoTime(!autoTimeCycle)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      autoTimeCycle
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/10 bg-black/30 text-slate-400'
                    }`}
                  >
                    Auto Cycle: {autoTimeCycle ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {weatherOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectWeather(opt.id)}
                      className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[11px] font-semibold transition-colors ${
                        weather === opt.id
                          ? 'border-sky-400 bg-sky-500/20 text-white'
                          : 'border-white/10 bg-black/35 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Activity Quick Directory */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-300">
                  World Locations ({OPEN_WORLD_LOCATIONS.length})
                </div>
                <div className="carbon-scroll max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {OPEN_WORLD_LOCATIONS.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => {
                        setSelectedLocId(loc.id);
                        setSelectedCityId(loc.cityId);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-1.5 text-left text-xs ${
                        selectedLocId === loc.id
                          ? 'border-rose-500/60 bg-rose-950/30 text-white'
                          : 'border-white/5 bg-black/25 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate font-medium">
                        <ActivityIcon type={loc.type} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{loc.name}</span>
                      </span>
                      <span className="ml-2 shrink-0 text-[10px] uppercase text-slate-400">
                        {loc.cityId.replace('_city', '')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Primary Action CTA */}
              {!inSession && onLaunchOpenWorld ? (
                <button
                  type="button"
                  onClick={() =>
                    onLaunchOpenWorld({
                      startCityId: selectedCityId,
                      weather,
                      autoTimeCycle,
                    })
                  }
                  className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-lg hover:bg-rose-500"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Drive Open World ({selectedCity.name})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 font-display text-sm font-bold uppercase tracking-wider text-white hover:bg-rose-500"
                >
                  Return to Cockpit
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
