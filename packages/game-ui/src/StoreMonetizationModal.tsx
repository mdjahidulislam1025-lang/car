import React, { useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  ShoppingBag,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { STORE_BUNDLES } from '@street-racing/game-config';
import type { UserProfile } from '@street-racing/shared-types';

interface StoreMonetizationModalProps {
  profile: UserProfile;
  ownedVehicleIds: string[];
  onPurchaseBundle: (bundleId: string) => void;
  onWatchRewardedAd: () => void;
  onEnterSponsoredEvent: (trackId: string) => void;
  onClose: () => void;
}

export const StoreMonetizationModal: React.FC<StoreMonetizationModalProps> = ({
  profile,
  ownedVehicleIds,
  onPurchaseBundle,
  onWatchRewardedAd,
  onEnterSponsoredEvent,
  onClose,
}) => {
  const [showSponsorBanner, setShowSponsorBanner] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080c15] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
                Apex Paddock Store & Passes
              </h2>
              <div className="text-[11px] text-slate-400">
                All gameplay modes remain free & fair · Non-intrusive paddock perks only
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-orange-500/35 bg-black/40 px-3.5 py-1.5 font-mono-num text-sm font-bold text-orange-400">
              {profile.coins.toLocaleString()} CR
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="carbon-scroll flex-1 space-y-5 overflow-y-auto p-6">
          {/* Active Pass Status */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-orange-500/35 bg-gradient-to-br from-orange-950/35 to-[#0d1320] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-400">
                  <Crown className="h-4 w-4" /> VIP Apex Membership
                </span>
                <span className="font-mono-num text-[11px] font-bold text-slate-300">
                  {profile.vipPass ? 'ACTIVE' : 'AVAILABLE'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Permanent +25% Credit payout multiplier on every race finish & podium reward.
              </p>
            </div>

            <div className="rounded-xl border border-cyan-500/35 bg-gradient-to-br from-cyan-950/35 to-[#0d1320] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                  <Sparkles className="h-4 w-4" /> Season 01 Pro Pass
                </span>
                <span className="font-mono-num text-[11px] font-bold text-slate-300">
                  {profile.seasonPass ? 'ACTIVE' : 'SEASON 01'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Unlocks 2x Seasonal Leaderboard rating points and Cyber Neon paddock styling.
              </p>
            </div>
          </div>

          {/* Bundles Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {STORE_BUNDLES.map((b) => {
              const alreadyOwned =
                (b.kind === 'vip_pass' && profile.vipPass) ||
                (b.kind === 'season_pass' && profile.seasonPass) ||
                (b.vehicleId ? ownedVehicleIds.includes(b.vehicleId) : false);
              const canAfford = profile.coins >= b.priceCoins;

              return (
                <div
                  key={b.bundleId}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/5 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                        {b.badgeText}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-orange-400">
                        {b.priceCoins.toLocaleString()} CR
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-white">
                      {b.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">{b.subtitle}</p>
                    <ul className="mt-3 space-y-1">
                      {b.perks.map((perk) => (
                        <li key={perk} className="flex items-center gap-1.5 text-[11px] text-slate-200">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled={alreadyOwned || !canAfford}
                    onClick={() => onPurchaseBundle(b.bundleId)}
                    className="mt-4 w-full rounded-lg bg-cyan-500 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {alreadyOwned
                      ? 'Already Activated'
                      : !canAfford
                        ? `Need ${b.priceCoins.toLocaleString()} CR`
                        : `Activate · ${b.priceCoins.toLocaleString()} CR`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Sponsored Event + Rewarded Paddock Ads (Clearly labeled, never during races) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-orange-500/35 bg-[#0e1422] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-400">
                  <Flame className="h-3.5 w-3.5" /> Turbo-X Dhaka Cup
                </span>
                <span className="rounded border border-orange-400/40 bg-orange-950/50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-orange-300">
                  SPONSORED
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Enter the sponsored midnight showcase sprint on Dhaka City Showdown for boosted credit payouts.
              </p>
              <button
                type="button"
                onClick={() => onEnterSponsoredEvent('city_night')}
                className="mt-3 w-full rounded-lg bg-orange-500 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-orange-400"
              >
                Race Sponsored Event
              </button>
            </div>

            <div className="rounded-xl border border-cyan-500/30 bg-[#0e1422] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                  <Tv className="h-3.5 w-3.5" /> Paddock Sponsor Video
                </span>
                <span className="rounded border border-cyan-400/40 bg-cyan-950/50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-cyan-300">
                  REWARDED
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Watch a short paddock sponsor spot to receive +350 CR. Ads are never shown mid-race.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={onWatchRewardedAd}
                  className="flex-1 rounded-lg bg-cyan-500 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400"
                >
                  Watch (+350 CR)
                </button>
                <button
                  type="button"
                  onClick={() => setShowSponsorBanner((s) => !s)}
                  className="rounded-lg border border-white/15 px-3 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/5"
                >
                  Partner Info
                </button>
              </div>
            </div>
          </div>

          {showSponsorBanner && (
            <div className="flex items-center justify-between rounded-xl border border-white/15 bg-black/50 p-4 text-xs text-slate-300">
              <div>
                <span className="font-bold text-orange-400">SPONSORED PADDOCK PARTNER · </span>
                Apex Synthetic Oil &amp; Turbo-X Energy support free multiplayer servers with optional paddock-only placements.
              </div>
              <button
                type="button"
                onClick={() => setShowSponsorBanner(false)}
                className="ml-3 rounded bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
