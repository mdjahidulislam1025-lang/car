import React, { useState } from 'react';
import {
  BatteryCharging,
  Check,
  Clock,
  Fuel,
  History,
  MapPin,
  Navigation,
  Phone,
  Power,
  RefreshCw,
  Star,
  User,
  Wrench,
  X,
} from 'lucide-react';
import type { LifeSimulatorHudState } from '@street-racing/shared-types';

interface SmartphoneTaxiAppProps {
  life: LifeSimulatorHudState;
  walletCoins: number;
  driverLevel: number;
  driverName: string;
  onClose: () => void;
  onToggleOnline: (online: boolean) => void;
  onAcceptRequest: (tripId: string) => void;
  onRejectRequest: (tripId: string) => void;
  onCancelBooking: () => void;
  onRequestNow: () => void;
}

export const SmartphoneTaxiApp: React.FC<SmartphoneTaxiAppProps> = ({
  life,
  walletCoins,
  driverLevel,
  driverName,
  onClose,
  onToggleOnline,
  onAcceptRequest,
  onRejectRequest,
  onCancelBooking,
  onRequestNow,
}) => {
  const [tab, setTab] = useState<'dispatch' | 'history' | 'driver'>('dispatch');
  const active = life.activeBooking;

  return (
    <div className="pointer-events-auto fixed bottom-3 right-3 z-40 flex max-h-[82dvh] w-[316px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border-2 border-cyan-500/45 bg-[#090d18] text-white shadow-[0_20px_60px_rgba(0,0,0,0.85)] sm:bottom-5 sm:right-5">
      {/* Phone Top Bezel Status Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0d1425] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <Phone className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-display text-xs font-bold uppercase tracking-wider text-white">
            MetroRide Dispatch
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="font-mono-num tabular-nums text-xs font-bold text-amber-400">
            ৳ {walletCoins.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-white/15 bg-white/5 p-1 text-slate-300 hover:border-cyan-400 hover:text-white"
            title="Close Phone (T)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Online / Offline Switch */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0b101d] px-3.5 py-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Taxi Status:{' '}
          <span className={life.taxiServiceOnline ? 'text-emerald-400' : 'text-slate-500'}>
            {life.taxiServiceOnline ? 'ONLINE' : 'OFFLINE'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {life.taxiServiceOnline && !active && (
            <button
              type="button"
              onClick={onRequestNow}
              className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-950/60 px-2 py-1 text-[10px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/20"
              title="Ping New Booking"
            >
              <RefreshCw className="h-3 w-3" />
              Ping
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleOnline(!life.taxiServiceOnline)}
            className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
              life.taxiServiceOnline
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                : 'border-white/20 bg-white/5 text-slate-300'
            }`}
          >
            <Power className="h-3 w-3" />
            {life.taxiServiceOnline ? 'Go Offline' : 'Go Online'}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="grid grid-cols-3 border-b border-white/10 bg-[#0b101d] text-[10px] font-bold uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setTab('dispatch')}
          className={`flex items-center justify-center gap-1.5 py-2 ${
            tab === 'dispatch'
              ? 'border-b-2 border-emerald-400 text-emerald-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Navigation className="h-3 w-3" />
          Rides ({life.availableRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`flex items-center justify-center gap-1.5 py-2 ${
            tab === 'history'
              ? 'border-b-2 border-amber-400 text-amber-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <History className="h-3 w-3" />
          History ({life.tripHistory.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('driver')}
          className={`flex items-center justify-center gap-1.5 py-2 ${
            tab === 'driver'
              ? 'border-b-2 border-cyan-400 text-cyan-300'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <User className="h-3 w-3" />
          Status
        </button>
      </div>

      {/* Phone Body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {tab === 'dispatch' && (
          <>
            {active ? (
              <div className="rounded-xl border border-amber-400/50 bg-[#121a2e] p-3">
                <div className="flex items-center justify-between">
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {active.status.replace(/_/g, ' ')}
                  </span>
                  <span className="flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {active.passengerRating.toFixed(1)}
                  </span>
                </div>

                <div className="mt-2 text-sm font-bold text-white">
                  {active.passengerName}
                </div>

                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex items-start gap-2 text-emerald-300">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div>
                      <div className="text-[9px] uppercase text-slate-400">Pickup</div>
                      <div className="font-semibold text-white">{active.pickupName}</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 text-amber-300">
                    <Navigation className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div>
                      <div className="text-[9px] uppercase text-slate-400">Destination</div>
                      <div className="font-semibold text-white">{active.destinationName}</div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#090d18] p-2 text-xs">
                  <div>
                    <div className="text-[9px] uppercase text-slate-400">GPS Remaining</div>
                    <div className="font-mono-num tabular-nums font-bold text-cyan-300">
                      {life.routeDistanceRemainingM >= 1000
                        ? `${(life.routeDistanceRemainingM / 1000).toFixed(2)} km`
                        : `${life.routeDistanceRemainingM} m`}
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] uppercase text-slate-400">Est. Payout</div>
                    <div className="font-mono-num tabular-nums font-bold text-amber-400">
                      ৳ {active.estimatedFare} (+৳{active.tipBonus})
                    </div>
                  </div>
                </div>

                <div className="mt-2 text-[11px] font-medium text-cyan-200">
                  {life.nextTurnHint}
                </div>

                <button
                  type="button"
                  onClick={onCancelBooking}
                  className="mt-3 w-full rounded-lg border border-orange-500/45 bg-orange-950/60 py-2 text-[11px] font-bold uppercase tracking-wider text-orange-200 hover:bg-orange-500/25"
                >
                  Cancel Active Ride
                </button>
              </div>
            ) : !life.taxiServiceOnline ? (
              <div className="rounded-xl border border-white/10 bg-[#101626] p-4 text-center">
                <div className="text-xs font-semibold text-slate-300">
                  Go Online to receive passenger pickups across Metro City.
                </div>
              </div>
            ) : life.availableRequests.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#101626] p-4 text-center">
                <div className="text-xs text-slate-300">
                  Scanning Metro City taxi stands for nearby passengers...
                </div>
                <button
                  type="button"
                  onClick={onRequestNow}
                  className="mt-3 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-950 hover:bg-emerald-400"
                >
                  Find Passenger Now
                </button>
              </div>
            ) : (
              life.availableRequests.map((req) => (
                <div
                  key={req.tripId}
                  className="rounded-xl border border-emerald-400/45 bg-[#10192b] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{req.passengerName}</span>
                    <span className="flex items-center gap-1 font-mono-num text-[11px] font-bold text-amber-300">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {req.passengerRating.toFixed(1)}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-[11px]">
                    <div className="text-emerald-300">
                      <span className="text-slate-400">From:</span> {req.pickupName}
                    </div>
                    <div className="text-amber-300">
                      <span className="text-slate-400">To:</span> {req.destinationName}
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[#090d18] px-2.5 py-1.5 text-xs">
                    <span className="flex items-center gap-1 font-mono-num text-slate-300">
                      <Clock className="h-3 w-3 text-cyan-400" />
                      {(req.routeDistanceMeters / 1000).toFixed(2)} km · ~{req.etaSeconds}s
                    </span>
                    <span className="font-mono-num tabular-nums font-bold text-amber-400">
                      ৳ {req.estimatedFare}
                    </span>
                  </div>

                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => onRejectRequest(req.tripId)}
                      className="flex-1 rounded-lg border border-white/15 bg-white/5 py-2 text-[11px] font-bold uppercase text-slate-300 hover:border-orange-400 hover:text-orange-200"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => onAcceptRequest(req.tripId)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500 py-2 text-[11px] font-bold uppercase text-slate-950 hover:bg-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {tab === 'history' && (
          <>
            {life.tripHistory.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#101626] p-4 text-center text-xs text-slate-400">
                Complete your first Metro City trip to log earnings and ratings here.
              </div>
            ) : (
              life.tripHistory.map((item) => (
                <div
                  key={item.tripId}
                  className="rounded-xl border border-white/10 bg-[#101626] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{item.passengerName}</span>
                    {item.status === 'completed' ? (
                      <span className="font-mono-num tabular-nums font-bold text-amber-400">
                        +৳ {item.fareEarned + item.tipEarned}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-orange-400">
                        Cancelled
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-300">
                    {item.pickupName} → {item.destinationName}
                  </div>
                  {item.status === 'completed' && (
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                      <span>{(item.distanceMeters / 1000).toFixed(2)} km</span>
                      <span>Rating {item.rating.toFixed(1)} ★ · +{item.xpEarned} XP</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </>
        )}

        {tab === 'driver' && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-white/10 bg-[#101626] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Driver Profile
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-sm font-bold text-white">{driverName}</span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  LV.{driverLevel}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Mode: <strong className="text-cyan-300">{life.controlMode === 'on_foot' ? 'Walking (On Foot)' : 'Driving JAHID CAR'}</strong>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#101626] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Fuel className="h-3.5 w-3.5 text-amber-400" />
                  Fuel Tank ({life.fuelCapacityLiters}L)
                </span>
                <span className={`font-mono-num font-bold ${life.fuelPct < 20 ? 'text-orange-400' : 'text-emerald-400'}`}>
                  {life.fuelPct}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full ${life.fuelPct < 20 ? 'bg-orange-500' : 'bg-emerald-400'}`}
                  style={{ width: `${life.fuelPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Wrench className="h-3.5 w-3.5 text-cyan-400" />
                  Chassis Integrity
                </span>
                <span className="font-mono-num font-bold text-cyan-300">
                  {life.vehicleHealthPct}%
                </span>
              </div>

              <div className="flex items-center gap-1.5 pt-1 text-[10px] text-slate-400">
                <BatteryCharging className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                Visit Metro Central Fuel Stop or Apex Garage and press F to refuel &amp; repair.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
