import React, { useMemo, useState } from 'react';
import {
  Cloud,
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
  Sunrise,
  Sunset,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  OPEN_WORLD_CITIES,
  OPEN_WORLD_LOCATIONS,
} from '@street-racing/game-config';
import type {
  NavigationRouteMode,
  NavigationTelemetryState,
  OpenWorldActivityType,
  OpenWorldCityId,
  OpenWorldLocation,
  OpenWorldWeatherMode,
  TaxiBookingRequest,
  Vec3Tuple,
} from '@street-racing/shared-types';
import { FullMap } from './FullMap';

interface OpenWorldMapModalProps {
  inSession: boolean;
  playerX?: number;
  playerZ?: number;
  playerHeading?: number;
  activeWaypointId: string | null;
  activeBooking?: TaxiBookingRequest | null;
  navigation?: NavigationTelemetryState | null;
  navigationRoutePoints?: Vec3Tuple[];
  routeMode?: NavigationRouteMode;
  onChangeRouteMode?: (mode: NavigationRouteMode) => void;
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
  activeBooking = null,
  navigation = null,
  navigationRoutePoints = [],
  routeMode = 'fastest',
  onChangeRouteMode,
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
                Connected Four-City Open World GPS Map
              </h2>
              <p className="text-xs text-slate-400">
                Metro City · Ocean City · Mountain City · Industrial City — drag to pan, scroll or tap +/- to zoom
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
            {/* Left: Interactive Zoomable/Pannable Road Network Map */}
            <div className="space-y-4">
              <FullMap
                inSession={inSession}
                playerX={playerX}
                playerZ={playerZ}
                playerHeading={playerHeading}
                activeWaypointId={activeWaypointId}
                selectedLocId={selectedLocId}
                selectedCityId={selectedCityId}
                activeBooking={activeBooking}
                navigation={navigation}
                navigationRoutePoints={navigationRoutePoints}
                routeMode={routeMode}
                onChangeRouteMode={onChangeRouteMode}
                onSelectLocation={(locId, cityId) => {
                  setSelectedLocId(locId);
                  setSelectedCityId(cityId);
                }}
                onSelectCity={(cityId) => setSelectedCityId(cityId)}
              />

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
