import React from 'react';
import { CheckCircle2, RefreshCw } from 'lucide-react';
import type {
  LifeSimulatorHudState,
  NavigationTelemetryState,
} from '@street-racing/shared-types';
import {
  DestinationMarker,
  PassengerMarker,
  TurnArrowIcon,
} from './NavigationMarkers';

interface TurnInstructionPanelProps {
  life: LifeSimulatorHudState;
  onConfirmPickup?: () => void;
  onConfirmDropoff?: () => void;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.max(0, Math.round(meters))} m`;
}

function formatEta(seconds: number): string {
  if (seconds <= 0) return 'Now';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.ceil(seconds / 60);
  return `${mins} min`;
}

export const TurnInstructionPanel: React.FC<TurnInstructionPanelProps> = ({
  life,
  onConfirmPickup,
  onConfirmDropoff,
}) => {
  const nav: NavigationTelemetryState | undefined = life.navigation;
  const booking = life.activeBooking;

  if (!booking && (!nav || nav.targetType === 'none')) {
    return (
      <div className="w-[210px] rounded-xl border border-white/15 bg-[#070b14]/92 px-3 py-2 text-xs shadow-xl sm:w-[244px]">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
          <span>GPS Navigator</span>
          <span className="truncate text-cyan-300">
            {nav?.currentRoadName ?? 'Metro Road'}
          </span>
        </div>
        <div className="mt-0.5 text-[11px] font-medium text-slate-300">
          {life.availableRequests.length > 0
            ? `${life.availableRequests.length} passenger request(s) — Press T`
            : 'Open Phone (T) or Map (M) to set route'}
        </div>
      </div>
    );
  }

  const isPickupPhase =
    booking &&
    (booking.status === 'ACCEPTED' ||
      booking.status === 'DRIVING_TO_PICKUP' ||
      booking.status === 'ARRIVED_AT_PICKUP');
  const isDropoffPhase =
    booking &&
    (booking.status === 'PASSENGER_ONBOARD' ||
      booking.status === 'DRIVING_TO_DESTINATION');

  const arrivedPickup = Boolean(nav?.canConfirmPickup || life.canConfirmPickup);
  const arrivedDropoff = Boolean(nav?.canConfirmDropoff || life.canConfirmDropoff);
  const distM = nav?.distanceRemainingMeters ?? life.routeDistanceRemainingM;
  const etaSec = nav?.etaSeconds ?? Math.max(5, Math.round(distM / 14));
  const turnText = nav?.nextTurnText ?? life.nextTurnHint;
  const turnType = nav?.nextTurnType ?? 'straight';

  const borderClass = arrivedPickup
    ? 'border-emerald-400'
    : arrivedDropoff
      ? 'border-amber-400'
      : isDropoffPhase
        ? 'border-amber-400/60'
        : isPickupPhase
          ? 'border-emerald-400/60'
          : 'border-cyan-400/55';

  const headingLabel = isPickupPhase
    ? 'PASSENGER PICKUP'
    : isDropoffPhase
      ? 'DESTINATION'
      : 'GPS WAYPOINT';

  return (
    <div
      className={`pointer-events-auto w-[216px] rounded-xl border bg-[#070b14]/94 px-3 py-2 shadow-2xl sm:w-[258px] ${borderClass}`}
    >
      {/* Header Row: Mode + Arrived / Recalculating Badge */}
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] font-bold uppercase tracking-widest ${
            isDropoffPhase
              ? 'text-amber-300'
              : isPickupPhase
                ? 'text-emerald-300'
                : 'text-cyan-300'
          }`}
        >
          {headingLabel}
        </span>

        {arrivedPickup || arrivedDropoff ? (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-950">
            <CheckCircle2 className="h-3 w-3" />
            Arrived
          </span>
        ) : nav?.recalculating || nav?.offRoute ? (
          <span className="inline-flex items-center gap-1 rounded bg-orange-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-orange-300">
            <RefreshCw className="h-2.5 w-2.5 animate-spin" />
            Rerouting
          </span>
        ) : booking ? (
          <span className="font-mono-num text-[10px] text-slate-400">
            #{booking.tripId.slice(-4)}
          </span>
        ) : null}
      </div>

      {/* Passenger / Target Name + Marker */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <div className="min-w-0 truncate text-xs font-bold text-white">
          {booking
            ? isPickupPhase
              ? booking.passengerName
              : booking.destinationName
            : nav?.targetLabel}
        </div>
        {isPickupPhase && <PassengerMarker label={booking.pickupName} compact />}
        {isDropoffPhase && <DestinationMarker compact />}
      </div>

      {/* Distance Remaining & Dynamic ETA */}
      <div className="mt-1 flex items-baseline justify-between gap-2 border-b border-white/10 pb-1.5 font-mono-num tabular-nums text-[11px]">
        <span className="text-slate-300">
          Dist:{' '}
          <strong className="text-white">{formatDistance(distM)}</strong>
        </span>
        <span className="text-slate-300">
          ETA:{' '}
          <strong className="text-cyan-300">{formatEta(etaSec)}</strong>
        </span>
      </div>

      {/* Turn-by-Turn Row */}
      <div className="mt-1.5 flex items-center gap-2">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
            arrivedPickup || arrivedDropoff
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
              : isDropoffPhase
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
          }`}
        >
          <TurnArrowIcon type={turnType} className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold leading-tight text-white">
            {turnText}
          </div>
          <div className="mt-0.5 truncate text-[10px] text-slate-400">
            {nav?.currentRoadName}
            {nav?.nextRoadName && nav.nextRoadName !== nav.currentRoadName
              ? ` → ${nav.nextRoadName}`
              : ''}
          </div>
        </div>
      </div>

      {/* Interactive Pickup / Dropoff Trigger when inside arrival radius */}
      {arrivedPickup && onConfirmPickup && (
        <button
          type="button"
          onClick={onConfirmPickup}
          className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-bold uppercase tracking-wider text-slate-950 shadow-lg hover:bg-emerald-400"
        >
          <span>[G] Pick Up {booking?.passengerName.split(' ')[0]}</span>
        </button>
      )}
      {arrivedDropoff && onConfirmDropoff && (
        <button
          type="button"
          onClick={onConfirmDropoff}
          className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-bold uppercase tracking-wider text-slate-950 shadow-lg hover:bg-amber-300"
        >
          <span>[G] Complete Dropoff (+৳{booking?.estimatedFare})</span>
        </button>
      )}
    </div>
  );
};
