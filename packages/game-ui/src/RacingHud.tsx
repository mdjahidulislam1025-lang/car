import React from 'react';
import {
  Camera,
  CloudLightning,
  CloudSun,
  DoorOpen,
  Fuel,
  Gauge,
  Lightbulb,
  Map as MapIcon,
  Navigation,
  Pause,
  Phone,
  Play,
  RotateCcw,
  Siren,
  Wrench,
} from 'lucide-react';
import { DHAKA_ZONES } from '@street-racing/game-config';
import type {
  CameraViewMode,
  ControlScheme,
  DhakaZoneId,
  MinimapOrientationMode,
  MinimapSize,
  RaceTelemetrySnapshot,
} from '@street-racing/shared-types';
import { CockpitOverlay } from './CockpitOverlay';
import { Minimap } from './Minimap';
import { TurnInstructionPanel } from './TurnInstructionPanel';

interface RacingHudProps {
  telemetry: RaceTelemetrySnapshot;
  trackId: string;
  dhakaZoneId?: DhakaZoneId;
  walletCoins?: number;
  phoneOpen?: boolean;
  cameraMode: CameraViewMode;
  showTouchControls: boolean;
  tiltSteering?: boolean;
  controlScheme: ControlScheme;
  minimapMode?: MinimapOrientationMode;
  minimapSize?: MinimapSize;
  onToggleMinimapMode?: () => void;
  onConfirmPickup?: () => void;
  onConfirmDropoff?: () => void;
  onPause: () => void;
  onCycleCamera: () => void;
  onSetCameraMode?: (mode: CameraViewMode) => void;
  onToggleHeadlights?: () => void;
  onToggleTouchControls?: () => void;
  onToggleTiltSteering?: () => void;
  onCalibrateTilt?: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onOpenWorldMap?: () => void;
  onCycleWeather?: () => void;
  onTogglePolice?: () => void;
  onRepairAtStation?: () => void;
  onLaunchActivityRace?: (trackId: string) => void;
  onOpenGarage?: () => void;
  onTogglePhone?: () => void;
  onToggleEnterExitVehicle?: () => void;
  onInteractWorld?: () => void;
  onCharacterTouchInput?: (patch: {
    moveX?: number;
    moveY?: number;
    sprint?: boolean;
  }) => void;
  onTouchInput: (patch: {
    throttle?: number;
    brake?: number;
    steering?: number;
    handbrake?: boolean;
    nitro?: boolean;
  }) => void;
}

export function formatRaceTime(ms: number): string {
  if (!ms || ms <= 0) return '00:00.00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export const RacingHud: React.FC<RacingHudProps> = ({
  telemetry,
  trackId,
  dhakaZoneId,
  walletCoins,
  phoneOpen = false,
  cameraMode,
  showTouchControls,
  tiltSteering = false,
  controlScheme,
  minimapMode = 'rotating',
  minimapSize = 'medium',
  onToggleMinimapMode,
  onConfirmPickup,
  onConfirmDropoff,
  onPause,
  onCycleCamera,
  onSetCameraMode,
  onToggleHeadlights,
  onToggleTouchControls,
  onToggleTiltSteering,
  onCalibrateTilt,
  onRestart,
  onExitToMenu,
  onOpenWorldMap,
  onCycleWeather,
  onTogglePolice,
  onRepairAtStation,
  onLaunchActivityRace,
  onOpenGarage,
  onTogglePhone,
  onToggleEnterExitVehicle,
  onInteractWorld,
  onCharacterTouchInput,
  onTouchInput,
}) => {
  const ow = telemetry.openWorld;
  const life = ow?.life;
  const isOnFoot = life?.controlMode === 'on_foot';
  const isCockpit = cameraMode === 'cockpit' && !isOnFoot;
  const taxi = telemetry.taxi;
  const activeZone = dhakaZoneId
    ? DHAKA_ZONES.find((z) => z.zoneId === dhakaZoneId)
    : undefined;

  const rpmRatio = Math.min(1, telemetry.rpm / 8500);
  const speedRatio = Math.min(1, telemetry.speedKmh / 360);
  const gearLabel =
    telemetry.gear === 0 ? 'N' : telemetry.gear === -1 ? 'R' : String(telemetry.gear);
  const posSuffix =
    telemetry.position === 1
      ? 'ST'
      : telemetry.position === 2
        ? 'ND'
        : telemetry.position === 3
          ? 'RD'
          : 'TH';

  const healthPct = telemetry.vehicleHealthPct ?? ow?.vehicleHealthPct ?? 100;
  const headlightsOn = telemetry.headlightsOn ?? true;
  const leftHanded = controlScheme === 'left_handed';

  const holdButtonProps = (
    onStart: () => void,
    onEnd: () => void,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
      onStart();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
      onEnd();
    },
    onPointerCancel: () => onEnd(),
    onLostPointerCapture: () => onEnd(),
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => e.preventDefault(),
  });

  return (
    <>
      {isCockpit && (
        <CockpitOverlay
          telemetry={telemetry}
          trackId={trackId}
          dhakaZoneId={dhakaZoneId}
        />
      )}

      {telemetry.lightningActive && (
        <div className="pointer-events-none fixed inset-0 z-10 bg-cyan-100/20" />
      )}

      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 pt-[max(0.6rem,env(safe-area-inset-top))] pb-[max(0.6rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-5">
        {/* TOP BAR */}
        <div className="flex items-start justify-between gap-2 sm:gap-3">
          {ow ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-lg border border-cyan-500/30 bg-[#070a12]/90 px-3 py-1.5 sm:px-3.5 sm:py-2">
                <div className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
                  <span>{isOnFoot ? 'On Foot' : telemetry.mode === 'police_chase' ? 'Pursuit' : 'Driving'}</span>
                  <span className="text-slate-400">{ow.loadedZoneCount}/8 Zones</span>
                </div>
                <div className="font-display text-base font-bold leading-tight text-white sm:text-lg">
                  {ow.currentCityName}
                </div>
              </div>

              <div className="rounded-lg border border-amber-400/35 bg-[#070a12]/90 px-3 py-1.5 sm:px-3.5 sm:py-2">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Wallet · Fuel
                </div>
                <div className="flex items-center gap-2.5 font-mono-num tabular-nums text-xs font-bold sm:text-sm">
                  <span className="text-amber-400">৳ {(walletCoins ?? 0).toLocaleString()}</span>
                  {life && (
                    <span className={life.fuelPct < 20 ? 'text-orange-400' : 'text-emerald-400'}>
                      FUEL {life.fuelPct}%
                    </span>
                  )}
                </div>
                <div className="hidden font-mono-num text-[10px] text-slate-400 sm:block">
                  HP {healthPct}% · {telemetry.fps} FPS
                </div>
              </div>
            </div>
          ) : taxi ? (
            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`rounded-lg border bg-[#070a12]/92 px-3.5 py-2 ${
                  taxi.phase === 'on_trip'
                    ? 'border-amber-400/55'
                    : taxi.phase === 'trip_complete'
                      ? 'border-cyan-400/55'
                      : 'border-emerald-400/55'
                }`}
              >
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
                  <Navigation
                    className={`h-3 w-3 shrink-0 ${
                      taxi.phase === 'on_trip' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                    style={{
                      transform: `rotate(${Math.round((taxi.headingDeltaRad * 180) / Math.PI)}deg)`,
                    }}
                  />
                  <span
                    className={
                      taxi.phase === 'on_trip'
                        ? 'text-amber-300'
                        : taxi.phase === 'trip_complete'
                          ? 'text-cyan-300'
                          : 'text-emerald-300'
                    }
                  >
                    {taxi.phase === 'on_trip'
                      ? 'Passenger Onboard · Dropoff'
                      : taxi.phase === 'trip_complete'
                        ? 'Trip Completed'
                        : 'Pick Up Passenger'}
                  </span>
                  <span className="font-mono-num tabular-nums text-slate-300">
                    {taxi.distanceMeters} m
                  </span>
                </div>
                <div className="mt-0.5 font-display text-sm font-bold leading-tight text-white sm:text-base">
                  {taxi.phase === 'on_trip' ? taxi.dropoffStopName : taxi.pickupStopName}
                </div>
                <div className="text-[11px] text-slate-300">
                  {taxi.phase === 'on_trip' ? taxi.dropoffBengaliName : taxi.pickupBengaliName}
                  {taxi.phase === 'to_pickup' && (
                    <span className="ml-2 text-emerald-300">
                      → {taxi.dropoffStopName}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-amber-400/35 bg-[#070a12]/92 px-3.5 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-300">
                  Fare Meter
                </div>
                <div className="font-mono-num tabular-nums text-xl font-bold leading-tight text-amber-400 sm:text-2xl">
                  ৳ {taxi.currentFareTaka.toLocaleString()}
                </div>
                <div className="font-mono-num tabular-nums text-[10px] text-emerald-300">
                  Tip +৳ {taxi.tipTaka} · {taxi.fareMultiplier.toFixed(2)}x
                </div>
              </div>

              <div className="hidden rounded-lg border border-white/15 bg-[#070a12]/92 px-3.5 py-2 sm:block">
                <div className="flex items-center justify-between gap-3 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  <span>{activeZone ? `${activeZone.name} · ${activeZone.bengaliName}` : 'Dhaka Taxi'}</span>
                  <span>{telemetry.fps} FPS</span>
                </div>
                <div className="font-mono-num tabular-nums text-base font-bold leading-tight text-white">
                  Shift ৳ {taxi.shiftEarningsTaka.toLocaleString()}
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-slate-300">
                  Trips: {taxi.tripsCompleted} · Slow near stop to board
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-lg border border-cyan-500/30 bg-[#070a12]/90 px-3.5 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Position
                </div>
                <div className="font-display font-mono-num text-2xl font-bold leading-none text-white sm:text-3xl">
                  <span className="text-cyan-400">{telemetry.position}</span>
                  <span className="text-sm text-slate-300">{posSuffix}</span>
                  <span className="ml-1 text-sm text-slate-500">/ {telemetry.totalRacers}</span>
                </div>
              </div>

              <div className="rounded-lg border border-white/15 bg-[#070a12]/90 px-3.5 py-2">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Lap · CP
                </div>
                <div className="font-display font-mono-num text-2xl font-bold leading-none text-white sm:text-3xl">
                  {telemetry.lap}
                  <span className="text-sm text-slate-500">/{telemetry.totalLaps}</span>
                  <span className="ml-2 text-xs text-cyan-400">
                    CP {telemetry.checkpoint ?? 1}/{telemetry.totalCheckpoints ?? 10}
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-white/15 bg-[#070a12]/90 px-3.5 py-2">
                <div className="flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  <span>{activeZone ? `${activeZone.name} · ${activeZone.bengaliName}` : 'Race Time'}</span>
                  <span className="text-slate-500">{telemetry.fps} FPS</span>
                </div>
                <div className="font-mono-num text-lg font-bold leading-tight text-white sm:text-xl">
                  {formatRaceTime(telemetry.elapsedMs)}
                </div>
                <div className="flex items-center gap-3 font-mono-num text-[11px] text-slate-400">
                  <span>Best: {telemetry.bestLapMs > 0 ? formatRaceTime(telemetry.bestLapMs) : '--:--.--'}</span>
                  <span className={healthPct < 50 ? 'text-orange-400' : 'text-emerald-400'}>
                    HP {healthPct}%
                  </span>
                </div>
              </div>

              {(telemetry.mode === 'drift' || (telemetry.driftScore ?? 0) > 0) && (
                <div className="hidden rounded-lg border border-orange-500/40 bg-[#070a12]/90 px-3.5 py-2 sm:block">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-orange-400">
                    Drift Score
                  </div>
                  <div className="font-mono-num text-xl font-bold text-white">
                    {(telemetry.driftScore ?? 0).toLocaleString()} PTS
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Right Action Controls */}
          <div className="flex items-start gap-2">
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {ow && onTogglePhone && (
                  <button
                    type="button"
                    onClick={onTogglePhone}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                      phoneOpen
                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                        : life && life.availableRequests.length > 0
                          ? 'border-emerald-400/70 bg-emerald-950/90 text-emerald-200 hover:border-emerald-300'
                          : 'border-white/20 bg-[#070a12]/90 text-slate-200 hover:border-cyan-400'
                    }`}
                    title="Open Smartphone Taxi App (T)"
                  >
                    <Phone className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Phone{life && life.availableRequests.length > 0 ? ` (${life.availableRequests.length})` : ''}
                    </span>
                  </button>
                )}

                {ow && onOpenWorldMap && (
                  <button
                    type="button"
                    onClick={onOpenWorldMap}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/85 px-2.5 text-xs font-bold uppercase tracking-wider text-emerald-200 hover:border-emerald-300 whitespace-nowrap"
                    title="Open 4-City World Map (M)"
                  >
                    <MapIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>Map (M)</span>
                  </button>
                )}

                {ow && onCycleWeather && (
                  <button
                    type="button"
                    onClick={onCycleWeather}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#070a12]/90 px-2.5 text-xs font-semibold uppercase text-slate-200 hover:border-cyan-400 whitespace-nowrap"
                    title="Cycle Weather & Time of Day"
                  >
                    {ow.weather === 'rain' ? (
                      <CloudLightning className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                    ) : (
                      <CloudSun className="h-3.5 w-3.5 shrink-0 text-orange-300" />
                    )}
                    <span className="hidden sm:inline">{ow.weather}</span>
                  </button>
                )}

                {ow && onTogglePolice && (
                  <button
                    type="button"
                    onClick={onTogglePolice}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                      ow.policeWantedLevel > 0
                        ? 'border-orange-400 bg-orange-600/90 text-white'
                        : 'border-white/20 bg-[#070a12]/90 text-slate-200 hover:border-orange-400'
                    }`}
                    title="Toggle Police Pursuit (P)"
                  >
                    <Siren className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Patrol</span>
                  </button>
                )}

                {taxi && onOpenGarage && (
                  <button
                    type="button"
                    onClick={onOpenGarage}
                    className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-950/75 px-2.5 text-xs font-bold uppercase tracking-wider text-amber-200 hover:border-amber-300 whitespace-nowrap"
                    title="Upgrade JAHID CAR in Garage"
                  >
                    <Wrench className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Upgrade Car</span>
                  </button>
                )}

                {onToggleHeadlights && (
                  <button
                    type="button"
                    onClick={onToggleHeadlights}
                    className={`flex h-10 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                      headlightsOn
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-white/20 bg-[#070a12]/90 text-slate-400 hover:border-cyan-400'
                    }`}
                    title="Toggle Headlights (L)"
                  >
                    <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden md:inline">Lights</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onSetCameraMode
                      ? onSetCameraMode(isCockpit ? 'chase' : 'cockpit')
                      : onCycleCamera()
                  }
                  className={`flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap sm:h-10 sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    isCockpit
                      ? 'border-cyan-400 bg-cyan-500 text-slate-950 shadow-lg'
                      : 'border-white/20 bg-[#070a12]/90 text-slate-200 hover:border-cyan-400'
                  }`}
                  title="Toggle First-Person Driver Cockpit View"
                >
                  <Gauge className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xs:inline sm:inline">
                    {isCockpit ? 'Exit Driver' : 'Driver View'}
                  </span>
                  <span className="xs:hidden sm:hidden">
                    {isCockpit ? 'Exit' : 'Driver'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="flex h-10 items-center justify-center gap-1 rounded-lg border border-white/20 bg-[#070a12]/90 px-2.5 text-xs font-semibold uppercase text-slate-200 hover:border-cyan-400 whitespace-nowrap"
                  title="Cycle Camera (C)"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{cameraMode}</span>
                </button>

                <button
                  type="button"
                  onClick={onPause}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-[#070a12]/90 text-white hover:border-cyan-400 hover:text-cyan-300"
                  title="Pause (ESC)"
                >
                  <Pause className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* CENTER TRANSIENT BANNERS */}
        <div className="flex flex-col items-center justify-center gap-2">
          {telemetry.status === 'countdown' && (
            <div className="rounded-2xl border border-cyan-400/50 bg-[#070a12]/95 px-10 py-5 text-center shadow-2xl">
              <div className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-400">
                Starting Grid
              </div>
              <div className="font-display font-mono-num text-6xl font-bold text-white sm:text-7xl">
                {telemetry.countdownValue > 0 ? telemetry.countdownValue : 'GO!'}
              </div>
            </div>
          )}

          {ow && ow.policeWantedLevel > 0 && (
            <div className="rounded-xl border border-orange-500 bg-orange-950/90 px-5 py-2.5 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-2 font-display text-sm font-bold uppercase tracking-widest text-white">
                <Siren className="h-4 w-4 text-orange-400" />
                <span>Police Pursuit · Wanted {'★'.repeat(ow.policeWantedLevel)}</span>
              </div>
              <div className="mt-1 flex items-center justify-center gap-3 text-[11px] text-slate-200">
                <span>Nearest Patrol: {ow.policeDistanceMeters} m</span>
                <span>Escape (&gt;240m): {ow.policeEscapeProgress}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-52 overflow-hidden rounded-full bg-black/50">
                <div
                  className="h-full bg-cyan-400 transition-all duration-150"
                  style={{ width: `${ow.policeEscapeProgress}%` }}
                />
              </div>
            </div>
          )}

          {ow && life && life.passengerBoardingPct > 0 && (
            <div className="rounded-xl border border-emerald-400/60 bg-[#070a12]/95 px-5 py-2.5 text-center shadow-2xl">
              <div className="font-display text-xs font-bold uppercase tracking-widest text-emerald-300">
                {life.passengerStatusText}
              </div>
              <div className="mt-1.5 h-2 w-52 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${life.passengerBoardingPct}%` }}
                />
              </div>
            </div>
          )}

          {ow && life && onToggleEnterExitVehicle && (
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              {isOnFoot && life.nearVehicle && (
                <button
                  type="button"
                  onClick={onToggleEnterExitVehicle}
                  className="flex items-center gap-2 rounded-xl border border-amber-400/75 bg-amber-500 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-950 shadow-xl hover:bg-amber-400 whitespace-nowrap"
                >
                  <DoorOpen className="h-4 w-4 shrink-0" />
                  [E] Enter JAHID CAR
                </button>
              )}
              {!isOnFoot && life.canExitVehicle && (
                <button
                  type="button"
                  onClick={onToggleEnterExitVehicle}
                  className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#070a12]/92 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-amber-400 whitespace-nowrap"
                >
                  <DoorOpen className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  [E] Exit Taxi
                </button>
              )}
              {!isOnFoot && life.fuelPct <= 1 && onInteractWorld && (
                <button
                  type="button"
                  onClick={onInteractWorld}
                  className="flex items-center gap-1.5 rounded-xl border border-orange-400 bg-orange-600 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-xl hover:bg-orange-500 whitespace-nowrap"
                >
                  <Fuel className="h-4 w-4 shrink-0" />
                  [F] Emergency Fuel Delivery (+35%)
                </button>
              )}
            </div>
          )}

          {ow?.nearbyLocation && (
            <div className="pointer-events-auto flex flex-col items-center gap-1.5 rounded-xl border border-white/20 bg-[#070a12]/95 px-5 py-3 text-center shadow-2xl">
              <div
                className="text-[10px] font-bold uppercase tracking-widest"
                style={{ color: ow.nearbyLocation.accentColor }}
              >
                {ow.nearbyLocation.type.replace('_', ' ')}
              </div>
              <div className="font-display text-base font-bold text-white">
                {ow.nearbyLocation.name}
              </div>
              {(ow.nearbyLocation.type === 'garage' ||
                ow.nearbyLocation.type === 'fuel_station') &&
                (onInteractWorld || onRepairAtStation) && (
                  <button
                    type="button"
                    onClick={onInteractWorld ?? onRepairAtStation}
                    className="mt-1 flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-500"
                  >
                    <Fuel className="h-3.5 w-3.5" />
                    [F] Refuel 100% &amp; Repair
                  </button>
                )}
              {ow.nearbyLocation.type === 'street_race' &&
                ow.nearbyLocation.trackId &&
                onLaunchActivityRace && (
                  <button
                    type="button"
                    onClick={() => onLaunchActivityRace(ow.nearbyLocation!.trackId!)}
                    className="mt-1 flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Street Race
                  </button>
                )}
            </div>
          )}

          {taxi && taxi.boardingProgress > 0 && taxi.phase !== 'trip_complete' && (
            <div className="rounded-xl border border-emerald-400/60 bg-[#070a12]/95 px-6 py-3 text-center shadow-2xl">
              <div className="font-display text-xs font-bold uppercase tracking-widest text-emerald-300">
                {taxi.phase === 'to_pickup' ? 'Passenger Boarding...' : 'Passenger Exiting...'}
              </div>
              <div className="mt-2 h-2 w-52 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-75 ${
                    taxi.phase === 'to_pickup' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.round(taxi.boardingProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {taxi && taxi.phase === 'trip_complete' && taxi.lastTripSummary && (
            <div className="rounded-2xl border border-amber-400/60 bg-[#070a12]/95 px-7 py-4 text-center shadow-2xl">
              <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                Fare Collected · Trip #{taxi.tripsCompleted}
              </div>
              <div className="mt-1 font-display font-mono-num tabular-nums text-3xl font-bold text-amber-400">
                +৳ {taxi.lastTripSummary.totalTaka.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-300">
                {taxi.lastTripSummary.pickupStopName} → {taxi.lastTripSummary.dropoffStopName}
              </div>
              <div className="mt-1 font-mono-num tabular-nums text-[11px] text-slate-400">
                Fare ৳ {taxi.lastTripSummary.fareTaka} + Safe Tip ৳ {taxi.lastTripSummary.tipTaka}
              </div>
            </div>
          )}

          {!taxi && telemetry.wrongWay && telemetry.status === 'racing' && (
            <div className="rounded-lg border border-orange-500 bg-orange-950/95 px-5 py-2 font-display text-lg font-bold uppercase tracking-widest text-orange-300">
              Wrong Way — Turn Around
            </div>
          )}

          {!taxi && telemetry.drifting && telemetry.status === 'racing' && (
            <div className="rounded border border-cyan-400/60 bg-[#070a12]/90 px-3 py-1 font-display text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
              Drift +Nitro
            </div>
          )}
        </div>

        {/* MOBILE COMPACT TELEMETRY BAR (shown above touch pedals on narrow screens) */}
        {showTouchControls && !isCockpit && (
          <div className="mx-auto mb-1 flex items-center gap-3 rounded-xl border border-cyan-500/30 bg-[#070a12]/90 px-3.5 py-1.5 md:hidden">
            <span className="font-display font-mono-num text-xl font-bold text-white">
              {telemetry.speedKmh}{' '}
              <span className="text-[10px] font-normal text-slate-400">KM/H</span>
            </span>
            <span className="rounded border border-orange-500/45 bg-orange-950/40 px-2 py-0.5 font-display text-xs font-bold text-orange-400">
              {gearLabel}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase text-cyan-400">NOS</span>
              <div className="h-2 w-12 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-cyan-400"
                  style={{ width: `${telemetry.nitro}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM ROW: GTA-Style Bottom-Left Minimap + Adaptive Controls + Telemetry */}
        {isOnFoot ? (
          <div className="flex items-end justify-between gap-2 sm:gap-3">
            <div
              className={`flex flex-col items-start gap-1.5 ${
                leftHanded && showTouchControls ? 'order-3 items-end' : 'order-1 items-start'
              }`}
            >
              {!leftHanded && (
                <div className="flex flex-col items-start gap-1.5">
                  {life && (
                    <TurnInstructionPanel
                      life={life}
                      onConfirmPickup={onConfirmPickup}
                      onConfirmDropoff={onConfirmDropoff}
                    />
                  )}
                  <Minimap
                    telemetry={telemetry}
                    trackId={trackId}
                    orientation={minimapMode}
                    size={minimapSize}
                    onToggleOrientation={onToggleMinimapMode}
                    onOpenFullMap={onOpenWorldMap}
                  />
                </div>
              )}

              {showTouchControls && onCharacterTouchInput ? (
                <div className="pointer-events-auto flex touch-none select-none flex-col items-center gap-1">
                  <button
                    type="button"
                    {...holdButtonProps(
                      () => onCharacterTouchInput({ moveY: 1 }),
                      () => onCharacterTouchInput({ moveY: 0 }),
                    )}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-[#070a12]/88 font-display text-lg font-bold text-white active:bg-cyan-500/40"
                    aria-label="Walk Forward"
                  >
                    ▲
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      {...holdButtonProps(
                        () => onCharacterTouchInput({ moveX: -1 }),
                        () => onCharacterTouchInput({ moveX: 0 }),
                      )}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-[#070a12]/88 font-display text-lg font-bold text-white active:bg-cyan-500/40"
                      aria-label="Walk Left"
                    >
                      ◀
                    </button>
                    <button
                      type="button"
                      {...holdButtonProps(
                        () => onCharacterTouchInput({ moveY: -1 }),
                        () => onCharacterTouchInput({ moveY: 0 }),
                      )}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-[#070a12]/88 font-display text-lg font-bold text-white active:bg-cyan-500/40"
                      aria-label="Walk Back"
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      {...holdButtonProps(
                        () => onCharacterTouchInput({ moveX: 1 }),
                        () => onCharacterTouchInput({ moveX: 0 }),
                      )}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/30 bg-[#070a12]/88 font-display text-lg font-bold text-white active:bg-cyan-500/40"
                      aria-label="Walk Right"
                    >
                      ▶
                    </button>
                  </div>
                </div>
              ) : (
                <div className="hidden rounded-lg border border-white/10 bg-[#070a12]/88 px-3 py-1.5 text-[11px] font-medium tracking-wider text-slate-300 md:block">
                  WASD Walk · Shift Sprint · E Enter Car · G Pickup · T Phone · M Map
                </div>
              )}
            </div>

            <div className="order-2 hidden items-center gap-3 rounded-xl border border-emerald-400/35 bg-[#070a12]/90 px-4 py-2.5 text-xs sm:flex">
              <span className="font-display font-bold uppercase tracking-wider text-emerald-300">
                On Foot
              </span>
              <span className="text-slate-300">
                {life?.nearVehicle
                  ? 'Standing beside JAHID CAR — Press E to Drive'
                  : 'Walk to JAHID CAR (yellow icon on minimap)'}
              </span>
            </div>

            {showTouchControls && onCharacterTouchInput && (
              <div
                className={`pointer-events-auto flex touch-none select-none flex-col items-end gap-1.5 ${
                  leftHanded ? 'order-1 items-start' : 'order-3 items-end'
                }`}
              >
                {leftHanded && (
                  <div className="flex flex-col items-start gap-1.5">
                    {life && (
                      <TurnInstructionPanel
                        life={life}
                        onConfirmPickup={onConfirmPickup}
                        onConfirmDropoff={onConfirmDropoff}
                      />
                    )}
                    <Minimap
                      telemetry={telemetry}
                      trackId={trackId}
                      orientation={minimapMode}
                      size={minimapSize}
                      onToggleOrientation={onToggleMinimapMode}
                      onOpenFullMap={onOpenWorldMap}
                    />
                  </div>
                )}
                <button
                  type="button"
                  {...holdButtonProps(
                    () => onCharacterTouchInput({ sprint: true }),
                    () => onCharacterTouchInput({ sprint: false }),
                  )}
                  className="flex h-16 w-20 items-center justify-center rounded-2xl border border-cyan-400/55 bg-cyan-950/88 text-xs font-bold uppercase tracking-wider text-cyan-200 active:bg-cyan-500 active:text-slate-950"
                >
                  SPRINT
                </button>
              </div>
            )}
          </div>
        ) : (
        <div className="flex items-end justify-between gap-2 sm:gap-3">
          {/* Bottom-Left Column: Turn Panel + Minimap + Steering/Key Legend */}
          <div
            className={`flex flex-col gap-1.5 ${
              leftHanded && showTouchControls ? 'order-3 items-end' : 'order-1 items-start'
            }`}
          >
            {!isCockpit && !(leftHanded && showTouchControls) && (
              <div className="flex flex-col items-start gap-1.5">
                {ow && life && (
                  <TurnInstructionPanel
                    life={life}
                    onConfirmPickup={onConfirmPickup}
                    onConfirmDropoff={onConfirmDropoff}
                  />
                )}
                <Minimap
                  telemetry={telemetry}
                  trackId={trackId}
                  orientation={minimapMode}
                  size={minimapSize}
                  onToggleOrientation={onToggleMinimapMode}
                  onOpenFullMap={onOpenWorldMap}
                />
              </div>
            )}

            {showTouchControls ? (
              <div className="pointer-events-auto flex touch-none select-none flex-col gap-1.5">
                {tiltSteering && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-[#070a12]/88 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                    <span>Tilt</span>
                    <div className="relative h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="absolute top-0 h-full w-2.5 -translate-x-1/2 rounded-full bg-cyan-400 transition-all duration-75"
                        style={{
                          left: `${Math.max(10, Math.min(90, 50 - ((telemetry.steerAngle ?? 0) / 0.56) * 40))}%`,
                        }}
                      />
                    </div>
                    {onCalibrateTilt && (
                      <button
                        type="button"
                        onClick={onCalibrateTilt}
                        className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] text-white hover:bg-cyan-500 hover:text-slate-950"
                      >
                        Zero
                      </button>
                    )}
                  </div>
                )}
                <div className="flex items-end gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    {...holdButtonProps(
                      () => onTouchInput({ steering: 1 }),
                      () => onTouchInput({ steering: 0 }),
                    )}
                    className="flex h-16 w-16 touch-none select-none items-center justify-center rounded-2xl border border-white/30 bg-[#070a12]/85 font-display text-2xl font-bold text-white active:scale-95 active:border-cyan-400 active:bg-cyan-500/40 sm:h-18 sm:w-18"
                    aria-label="Steer Left"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    {...holdButtonProps(
                      () => onTouchInput({ steering: -1 }),
                      () => onTouchInput({ steering: 0 }),
                    )}
                    className="flex h-16 w-16 touch-none select-none items-center justify-center rounded-2xl border border-white/30 bg-[#070a12]/85 font-display text-2xl font-bold text-white active:scale-95 active:border-cyan-400 active:bg-cyan-500/40 sm:h-18 sm:w-18"
                    aria-label="Steer Right"
                  >
                    ▶
                  </button>
                </div>
              </div>
            ) : !isCockpit ? (
              <div className="hidden rounded-lg border border-white/10 bg-[#070a12]/85 px-3 py-1.5 text-[11px] font-medium tracking-wider text-slate-400 md:block">
                {ow
                  ? 'WASD Drive · Space Drift · E Exit · G Pickup · F Refuel · T Phone · M Map'
                  : taxi
                    ? 'WASD Drive · Space Brake · H Horn · L Lights · C Camera · Esc Pause'
                    : 'WASD Drive · Space Handbrake · Shift Nitro · L Lights · C Camera · Esc Pause'}
              </div>
            ) : (
              <div />
            )}
          </div>

          {!isCockpit && (
            <div
              className={`items-end gap-3 rounded-xl border border-cyan-500/25 bg-[#070a12]/92 px-4 py-3 ${
                showTouchControls ? 'hidden md:flex' : 'flex'
              } ${leftHanded && showTouchControls ? 'order-2' : 'order-2'}`}
            >
              {/* Nitro Gauge */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-[9px] font-bold uppercase tracking-widest text-cyan-400">
                  NOS
                </span>
                <div className="h-20 w-2.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="w-full rounded-full bg-cyan-400 transition-all duration-75"
                    style={{
                      height: `${telemetry.nitro}%`,
                      marginTop: `${100 - telemetry.nitro}%`,
                    }}
                  />
                </div>
                <span className="font-mono-num text-[10px] text-slate-300">
                  {telemetry.nitro}%
                </span>
              </div>

              {/* SVG Arc Speedometer + Digital Readout */}
              <div className="relative flex h-24 w-36 flex-col items-center justify-center">
                <svg viewBox="0 0 140 90" className="h-full w-full">
                  <path
                    d="M 16 78 A 56 56 0 1 1 124 78"
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 16 78 A 56 56 0 1 1 124 78"
                    fill="none"
                    stroke={rpmRatio > 0.85 ? '#f97316' : '#06b6d4'}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray="248"
                    strokeDashoffset={248 - 248 * speedRatio}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-end pb-1">
                  <div className="font-display font-mono-num text-3xl font-bold leading-none text-white">
                    {telemetry.speedKmh}
                  </div>
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                    KM/H
                  </div>
                </div>
              </div>

              {/* Gear & RPM */}
              <div className="flex flex-col items-end justify-between self-stretch py-0.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-orange-500/50 bg-orange-950/40 font-display text-xl font-bold text-orange-400">
                  {gearLabel}
                </div>
                <div className="text-right">
                  <div className="font-mono-num text-[11px] font-bold text-slate-200">
                    {telemetry.rpm}
                  </div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500">RPM</div>
                </div>
              </div>
            </div>
          )}

          {showTouchControls && (
            <div
              className={`pointer-events-auto flex touch-none select-none items-end gap-1.5 sm:gap-2 ${
                leftHanded ? 'order-1' : 'order-3'
              }`}
            >
              {!isCockpit && leftHanded && (
                <div className="mr-1 flex flex-col items-start gap-1.5">
                  {ow && life && (
                    <TurnInstructionPanel
                      life={life}
                      onConfirmPickup={onConfirmPickup}
                      onConfirmDropoff={onConfirmDropoff}
                    />
                  )}
                  <Minimap
                    telemetry={telemetry}
                    trackId={trackId}
                    orientation={minimapMode}
                    size={minimapSize}
                    onToggleOrientation={onToggleMinimapMode}
                    onOpenFullMap={onOpenWorldMap}
                  />
                </div>
              )}
              <div className="flex flex-col gap-1.5 sm:gap-2">
                <button
                  type="button"
                  {...holdButtonProps(
                    () => onTouchInput({ nitro: true }),
                    () => onTouchInput({ nitro: false }),
                  )}
                  className="flex h-11 w-14 touch-none select-none items-center justify-center rounded-xl border border-cyan-400/55 bg-cyan-950/90 text-[11px] font-bold uppercase tracking-wider text-cyan-300 active:scale-95 active:bg-cyan-500 active:text-slate-950 sm:w-16 sm:text-xs"
                >
                  NOS
                </button>
                <button
                  type="button"
                  {...holdButtonProps(
                    () => onTouchInput({ handbrake: true }),
                    () => onTouchInput({ handbrake: false }),
                  )}
                  className="flex h-11 w-14 touch-none select-none items-center justify-center rounded-xl border border-orange-400/45 bg-orange-950/85 text-[10px] font-bold uppercase tracking-wider text-orange-300 active:scale-95 active:bg-orange-500 active:text-slate-950 sm:w-16 sm:text-[11px]"
                >
                  DRIFT
                </button>
              </div>
              <button
                type="button"
                {...holdButtonProps(
                  () => onTouchInput({ brake: 1 }),
                  () => onTouchInput({ brake: 0 }),
                )}
                className="flex h-20 w-13 touch-none select-none items-center justify-center rounded-2xl border border-orange-500/55 bg-orange-950/85 text-xs font-bold uppercase text-orange-300 active:scale-95 active:bg-orange-500 active:text-slate-950 sm:h-22 sm:w-15"
              >
                BRK
              </button>
              <button
                type="button"
                {...holdButtonProps(
                  () => onTouchInput({ throttle: 1 }),
                  () => onTouchInput({ throttle: 0 }),
                )}
                className="flex h-24 w-16 touch-none select-none items-center justify-center rounded-2xl border border-emerald-400/65 bg-emerald-950/85 text-xs font-bold uppercase text-emerald-300 active:scale-95 active:bg-emerald-600 active:text-white sm:h-26 sm:w-18"
              >
                GAS
              </button>
            </div>
          )}
        </div>
        )}

        {/* PAUSE MODAL */}
        {telemetry.status === 'paused' && (
          <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-2xl border border-cyan-500/30 bg-[#0b0f19] p-6 shadow-2xl">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-white">
                {ow ? 'Free Roam Paused' : taxi ? 'Dhaka Taxi Paused' : 'Race Paused'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {ow
                  ? 'Explore all 4 cities or jump to another district via the World Map.'
                  : taxi
                    ? `Trips completed: ${taxi.tripsCompleted} · Shift Earned: ৳ ${taxi.shiftEarningsTaka.toLocaleString()}`
                    : 'Take a breather or adjust your racing line.'}
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onPause}
                  className="w-full rounded-xl bg-cyan-500 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
                >
                  Resume Driving
                </button>
                {onOpenGarage && (
                  <button
                    type="button"
                    onClick={onOpenGarage}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                  >
                    <Wrench className="h-4 w-4 shrink-0" />
                    Upgrade Car in Garage (৳)
                  </button>
                )}
                {onToggleTouchControls && (
                  <button
                    type="button"
                    onClick={onToggleTouchControls}
                    className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-[#121826] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:border-cyan-400/50"
                  >
                    <span>On-Screen Touch Pedals</span>
                    <span className={showTouchControls ? 'text-emerald-400' : 'text-slate-400'}>
                      {showTouchControls ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}
                {onToggleTiltSteering && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleTiltSteering}
                      className="flex flex-1 items-center justify-between rounded-xl border border-white/15 bg-[#121826] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:border-cyan-400/50"
                    >
                      <span>Tilt Steering (Gyro)</span>
                      <span className={tiltSteering ? 'text-emerald-400' : 'text-slate-400'}>
                        {tiltSteering ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    {tiltSteering && onCalibrateTilt && (
                      <button
                        type="button"
                        onClick={onCalibrateTilt}
                        className="rounded-xl border border-cyan-500/40 bg-cyan-950/50 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/20"
                      >
                        Center
                      </button>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onRestart}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#121826] py-3 text-sm font-semibold text-white hover:border-cyan-400/50 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  {ow ? 'Reset to Metro Hub' : taxi ? 'Restart Taxi Shift' : 'Restart Circuit'}
                </button>
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="w-full rounded-xl border border-white/10 bg-transparent py-3 text-sm font-semibold text-slate-300 hover:bg-white/5 whitespace-nowrap"
                >
                  Return to Main Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
