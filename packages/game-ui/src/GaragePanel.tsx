import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  Columns2,
  Layers,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  DEFAULT_PAINT,
  DEFAULT_UPGRADES,
  VEHICLE_CATALOG,
  computeEffectiveVehicleSpecs,
  computeTaxiFareMultiplier,
  getUpgradeCost,
} from '@street-racing/game-config';
import type {
  BodyKitStyle,
  OwnedVehicleRecord,
  RimStyle,
  SpoilerStyle,
  VehicleCategory,
  VehiclePaintConfig,
  VehicleUpgrades,
  VinylStyle,
  WindowTintStyle,
} from '@street-racing/shared-types';

interface GaragePanelProps {
  coins: number;
  playerLevel: number;
  garage: OwnedVehicleRecord[];
  previewVehicleId: string;
  onSelectPreviewVehicle: (vehicleId: string) => void;
  onEquipVehicle: (vehicleId: string) => void;
  onBuyVehicle: (vehicleId: string) => void;
  onSellVehicle?: (vehicleId: string) => void;
  onUpdatePaint: (vehicleId: string, paint: VehiclePaintConfig) => void;
  onUpgradePart: (vehicleId: string, part: keyof VehicleUpgrades) => void;
  onClose: () => void;
}

const BODY_COLORS = [
  '#0B0D12',
  '#06B6D4',
  '#F97316',
  '#E11D48',
  '#F8FAFC',
  '#FACC15',
  '#10B981',
  '#8B5CF6',
];

const NEON_COLORS = [
  { hex: '#06B6D4', label: 'Cyan' },
  { hex: '#F97316', label: 'Orange' },
  { hex: '#A855F7', label: 'Violet' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#E11D48', label: 'Crimson' },
  { hex: 'none', label: 'Off' },
];

const CATEGORIES: Array<'ALL' | VehicleCategory> = [
  'ALL',
  'Sports Cars',
  'JDM & Tuners',
  'Muscle Cars',
  'Supercars',
  'Racing Cars',
  'Electric',
  'Hypercars',
];

export const GaragePanel: React.FC<GaragePanelProps> = ({
  coins,
  playerLevel,
  garage,
  previewVehicleId,
  onSelectPreviewVehicle,
  onEquipVehicle,
  onBuyVehicle,
  onSellVehicle,
  onUpdatePaint,
  onUpgradePart,
  onClose,
}) => {
  const [tab, setTab] = useState<'collection' | 'paint' | 'body' | 'tuning'>('collection');
  const [category, setCategory] = useState<'ALL' | VehicleCategory>('ALL');
  const [showCompare, setShowCompare] = useState(false);

  const catalogCar =
    VEHICLE_CATALOG.find((v) => v.vehicleId === previewVehicleId) ?? VEHICLE_CATALOG[0];
  const ownedRecord = garage.find((g) => g.vehicleId === catalogCar.vehicleId);
  const paint: VehiclePaintConfig = {
    ...DEFAULT_PAINT,
    bodyColor: catalogCar.defaultColor,
    ...(ownedRecord?.paint ?? {}),
  };
  const upgrades: VehicleUpgrades = {
    ...DEFAULT_UPGRADES,
    ...(ownedRecord?.upgrades ?? {}),
  };
  const effectiveSpecs = computeEffectiveVehicleSpecs(catalogCar.specifications, upgrades);
  const fareMultiplier = computeTaxiFareMultiplier(upgrades, catalogCar);
  const fareBonusPct = Math.round((fareMultiplier - 1) * 100);

  // Active equipped car for side-by-side comparison
  const activeOwned = garage.find((g) => g.selected) ?? garage[0];
  const activeCatalogCar =
    VEHICLE_CATALOG.find((v) => v.vehicleId === activeOwned?.vehicleId) ?? VEHICLE_CATALOG[0];
  const activeSpecs = computeEffectiveVehicleSpecs(
    activeCatalogCar.specifications,
    activeOwned?.upgrades ?? DEFAULT_UPGRADES,
  );

  const filteredCatalog =
    category === 'ALL'
      ? VEHICLE_CATALOG
      : VEHICLE_CATALOG.filter((v) => v.category === category);

  const canAfford = coins >= catalogCar.priceCoins;
  const meetsLevel = playerLevel >= catalogCar.unlockLevel;
  const canSell =
    Boolean(ownedRecord) &&
    catalogCar.vehicleId !== 'sr_apex_gt' &&
    garage.length > 1 &&
    Boolean(onSellVehicle);
  const sellRefund = Math.round(catalogCar.priceCoins * 0.6);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-6">
      {/* Top Bar */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#090d16]/95 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-400 whitespace-nowrap"
          >
            <ChevronLeft className="h-4 w-4" />
            Main Menu
          </button>
          <div className="rounded-lg border border-cyan-500/25 bg-[#090d16]/95 px-3.5 py-2">
            <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
              {catalogCar.manufacturer === catalogCar.model
                ? catalogCar.model
                : `${catalogCar.manufacturer} ${catalogCar.model}`}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span className="text-cyan-300">{catalogCar.category}</span>
              <span>·</span>
              <span className="flex items-center gap-1 text-emerald-400">
                <ShieldCheck className="h-3 w-3" />
                Original Studio Chassis
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {catalogCar.vehicleId !== activeCatalogCar.vehicleId && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                showCompare
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/15 bg-[#090d16]/95 text-slate-300 hover:border-cyan-400'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Compare
            </button>
          )}
          <div className="hidden rounded-lg border border-white/10 bg-[#090d16]/90 px-3 py-2 text-xs text-slate-300 lg:block">
            Drag car to rotate 360°
          </div>
          <div className="rounded-lg border border-emerald-500/45 bg-[#090d16]/95 px-4 py-2 font-mono-num tabular-nums text-sm font-bold text-emerald-400 whitespace-nowrap">
            ৳ {coins.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Optional Side-by-Side Comparison Card */}
      {showCompare && catalogCar.vehicleId !== activeCatalogCar.vehicleId && (
        <div className="pointer-events-auto ml-auto w-full max-w-sm rounded-2xl border border-cyan-500/35 bg-[#080c15]/95 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 text-xs font-bold uppercase tracking-wider">
            <span className="text-cyan-400">{catalogCar.model}</span>
            <span className="text-slate-500">VS</span>
            <span className="text-orange-400">{activeCatalogCar.model} (Active)</span>
          </div>
          <div className="mt-2.5 space-y-2 text-[11px]">
            {(
              [
                ['Top Speed', `${effectiveSpecs.topSpeedKmh}`, `${activeSpecs.topSpeedKmh}`, effectiveSpecs.topSpeedKmh - activeSpecs.topSpeedKmh, 'km/h'],
                ['Power', `${effectiveSpecs.powerHp}`, `${activeSpecs.powerHp}`, effectiveSpecs.powerHp - activeSpecs.powerHp, 'HP'],
                ['Acceleration', `${effectiveSpecs.acceleration}`, `${activeSpecs.acceleration}`, effectiveSpecs.acceleration - activeSpecs.acceleration, ''],
                ['Handling', `${effectiveSpecs.handling}`, `${activeSpecs.handling}`, effectiveSpecs.handling - activeSpecs.handling, ''],
                ['Braking', `${effectiveSpecs.braking}`, `${activeSpecs.braking}`, effectiveSpecs.braking - activeSpecs.braking, ''],
              ] as const
            ).map(([label, aVal, bVal, delta, unit]) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-slate-400">{label}</span>
                <div className="flex items-center gap-3 font-mono-num">
                  <span className="font-bold text-white">
                    {aVal} {unit}
                  </span>
                  <span
                    className={`w-12 text-right font-bold ${
                      delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-orange-400' : 'text-slate-500'
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </span>
                  <span className="text-slate-400">
                    {bVal} {unit}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Compact AAA Garage Dock */}
      <div className="pointer-events-auto carbon-scroll mx-auto max-h-[52dvh] w-full max-w-6xl overflow-y-auto rounded-2xl border border-white/15 bg-[#080c15]/95 p-3 shadow-2xl sm:max-h-none sm:p-4">
        {/* Spec Bar + Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab('collection')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                tab === 'collection'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Collection ({VEHICLE_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('paint')}
              disabled={!ownedRecord}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider disabled:opacity-40 whitespace-nowrap ${
                tab === 'paint'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              Paint & Vinyl
            </button>
            <button
              type="button"
              onClick={() => setTab('body')}
              disabled={!ownedRecord}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider disabled:opacity-40 whitespace-nowrap ${
                tab === 'body'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Body & Neon
            </button>
            <button
              type="button"
              onClick={() => setTab('tuning')}
              disabled={!ownedRecord}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider disabled:opacity-40 whitespace-nowrap ${
                tab === 'tuning'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              Upgrades
            </button>
          </div>

          {/* Live Effective Specs */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-400">TOP </span>
              <span className="font-mono-num font-bold text-white">
                {effectiveSpecs.topSpeedKmh} km/h
              </span>
            </div>
            <div>
              <span className="text-slate-400">PWR </span>
              <span className="font-mono-num font-bold text-white">
                {effectiveSpecs.powerHp} HP
              </span>
            </div>
            <div>
              <span className="text-slate-400">ACC </span>
              <span className="font-mono-num font-bold text-orange-400">
                {effectiveSpecs.acceleration}
              </span>
            </div>
            <div>
              <span className="text-slate-400">HDL </span>
              <span className="font-mono-num font-bold text-cyan-400">
                {effectiveSpecs.handling}
              </span>
            </div>
            <div>
              <span className="text-slate-400">WT </span>
              <span className="font-mono-num font-bold text-slate-200">
                {effectiveSpecs.weightKg} kg
              </span>
            </div>
            <div>
              <span className="text-slate-400">TAXI FARE </span>
              <span className="font-mono-num tabular-nums font-bold text-emerald-400">
                +{fareBonusPct}% (×{fareMultiplier.toFixed(2)})
              </span>
            </div>
          </div>

          {/* Primary Equip / Buy / Sell Action */}
          <div className="flex items-center gap-2">
            {canSell && (
              <button
                type="button"
                onClick={() => onSellVehicle?.(catalogCar.vehicleId)}
                className="flex items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-950/30 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300 hover:bg-orange-500/20 whitespace-nowrap"
                title="Sell vehicle for 60% Taka refund"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Sell +৳ {sellRefund.toLocaleString()}
              </button>
            )}
            {ownedRecord ? (
              ownedRecord.selected ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400 whitespace-nowrap">
                  <Check className="h-3.5 w-3.5" /> Active Car
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onEquipVehicle(catalogCar.vehicleId)}
                  className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
                >
                  Select Car
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={!canAfford || !meetsLevel}
                onClick={() => onBuyVehicle(catalogCar.vehicleId)}
                className="flex items-center gap-1.5 rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap"
              >
                {!meetsLevel ? (
                  <>
                    <Lock className="h-3.5 w-3.5" /> Req Lv.{catalogCar.unlockLevel}
                  </>
                ) : (
                  <>Buy · ৳ {catalogCar.priceCoins.toLocaleString()}</>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Collection */}
        {tab === 'collection' && (
          <div className="mt-3 space-y-2.5">
            <div className="carbon-scroll-x flex gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                    category === cat
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="carbon-scroll-x flex gap-2.5 overflow-x-auto pb-1">
              {filteredCatalog.map((car) => {
                const owned = garage.find((g) => g.vehicleId === car.vehicleId);
                const isPreview = car.vehicleId === previewVehicleId;
                return (
                  <button
                    key={car.vehicleId}
                    type="button"
                    onClick={() => onSelectPreviewVehicle(car.vehicleId)}
                    className={`min-w-[192px] rounded-xl border p-3 text-left transition ${
                      isPreview
                        ? 'border-cyan-400 bg-cyan-950/35'
                        : 'border-white/10 bg-white/5 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {car.manufacturer === car.model
                          ? `Custom Spec · ${car.year}`
                          : car.manufacturer}
                      </span>
                      {owned?.selected ? (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">
                          ACTIVE
                        </span>
                      ) : owned ? (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-slate-200">
                          OWNED
                        </span>
                      ) : (
                        <span className="font-mono-num tabular-nums text-[10px] font-bold text-emerald-400">
                          ৳ {car.priceCoins.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-display text-sm font-bold text-white">
                      {car.model}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{car.specifications.topSpeedKmh} km/h</span>
                      <span>{car.specifications.powerHp} HP</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Paint & Vinyl */}
        {tab === 'paint' && ownedRecord && (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Body Paint Swatches
              </div>
              <div className="flex flex-wrap gap-2">
                {BODY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, bodyColor: hex })
                    }
                    className={`h-7 w-7 rounded-full border-2 ${
                      paint.bodyColor === hex ? 'scale-110 border-cyan-400' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Paint Coat Finish
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['metallic', 'gloss', 'matte'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, finish: f })
                    }
                    className={`rounded px-2.5 py-1.5 text-[11px] font-semibold uppercase ${
                      paint.finish === f
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Vinyl & Livery Wrap
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['cyber_slash', 'Cyber Slash'],
                    ['racing_stripes', 'Apex Orange'],
                    ['checkered', 'GP Checkered'],
                    ['clean', 'Clean Solid'],
                  ] as Array<[VinylStyle, string]>
                ).map(([vStyle, label]) => (
                  <button
                    key={vStyle}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, vinylStyle: vStyle })
                    }
                    className={`rounded px-2 py-1.5 text-[11px] font-semibold ${
                      (paint.vinylStyle ?? 'cyber_slash') === vStyle
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Body Kits, Spoilers, Rims, Neon Underglow & Window Tint */}
        {tab === 'body' && ownedRecord && (
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Body Kit Package
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['stock', 'Factory'],
                    ['street', 'Street Aero'],
                    ['widebody', 'Widebody'],
                    ['gt_aero', 'GT3 Track'],
                  ] as Array<[BodyKitStyle, string]>
                ).map(([kit, label]) => (
                  <button
                    key={kit}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, bodyKit: kit })
                    }
                    className={`rounded px-2 py-1.5 text-[11px] font-semibold ${
                      (paint.bodyKit ?? 'street') === kit
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Rear Wing / Spoiler
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['none', 'Clean Deck'],
                    ['street_lip', 'Street Lip'],
                    ['gt_wing', 'GT Carbon'],
                    ['swan_neck', 'Swan Neck'],
                  ] as Array<[SpoilerStyle, string]>
                ).map(([sp, label]) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, spoilerStyle: sp })
                    }
                    className={`rounded px-2 py-1.5 text-[11px] font-semibold ${
                      paint.spoilerStyle === sp
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Forged Rims & Calipers
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['mesh_5', '5-Spoke'],
                    ['split_10', 'Split-10'],
                    ['turbo_fan', 'Turbo Fan'],
                    ['aero_blade', 'Aero Blade'],
                  ] as Array<[RimStyle, string]>
                ).map(([style, label]) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, rimStyle: style })
                    }
                    className={`rounded px-2 py-1 text-[11px] font-semibold ${
                      paint.rimStyle === style
                        ? 'bg-white text-black'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-[10px] uppercase text-slate-400">Calipers:</span>
                {['#F97316', '#06B6D4', '#FACC15', '#E11D48'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, caliperColor: c })
                    }
                    className={`h-4 w-4 rounded-full border ${
                      paint.caliperColor === c ? 'border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Neon Underglow & Tint
              </div>
              <div className="flex flex-wrap gap-1.5">
                {NEON_COLORS.map((n) => (
                  <button
                    key={n.hex}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, neonColor: n.hex })
                    }
                    className={`rounded border px-2 py-1 text-[10px] font-bold ${
                      (paint.neonColor ?? '#06B6D4') === n.hex
                        ? 'border-cyan-400 bg-cyan-950/60 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300'
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-1.5">
                {(
                  [
                    ['clear', 'Clear'],
                    ['smoke', 'Smoke'],
                    ['dark_limo', 'Limo'],
                  ] as Array<[WindowTintStyle, string]>
                ).map(([t, label]) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      onUpdatePaint(catalogCar.vehicleId, { ...paint, windowTint: t })
                    }
                    className={`flex-1 rounded py-1 text-[10px] font-semibold uppercase ${
                      (paint.windowTint ?? 'smoke') === t
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: 5-Component Performance Tuning */}
        {tab === 'tuning' && ownedRecord && (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-3.5 py-2 text-xs text-slate-200">
              <span>
                Upgrade <strong className="text-white">{catalogCar.model}</strong> with earned Taka to boost driving feel and earn{' '}
                <strong className="text-emerald-400">+6% higher Taxi Fare</strong> per level.
              </span>
              <span className="font-mono-num tabular-nums font-bold text-emerald-400">
                Current Multiplier: ×{fareMultiplier.toFixed(2)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {(
              [
                ['engineLevel', 'Engine & ECU', '+8 km/h · +6% ৳ Fare'],
                ['turboLevel', 'Twin Turbo', '+5 km/h · +6% ৳ Fare'],
                ['brakesLevel', 'Street Brakes', '+3 Braking · +6% ৳ Fare'],
                ['handlingLevel', 'Comfort Suspension', '+3 Grip · +6% ৳ Fare'],
                ['nitroLevel', 'High-Flow Fuel', '+6 Boost · +6% ৳ Fare'],
              ] as Array<[keyof VehicleUpgrades, string, string]>
            ).map(([part, title, effect]) => {
              const lvl = upgrades[part] ?? 0;
              const maxed = lvl >= 5;
              const cost = getUpgradeCost(lvl);
              return (
                <div
                  key={part}
                  className="rounded-xl border border-white/10 bg-white/5 p-3"
                >
                  <div className="text-xs font-bold text-white">{title}</div>
                  <div className="text-[10px] text-slate-400">{effect}</div>
                  <div className="mt-2 flex gap-1">
                    {[1, 2, 3, 4, 5].map((pip) => (
                      <div
                        key={pip}
                        className={`h-1.5 flex-1 rounded-full ${
                          pip <= lvl ? 'bg-emerald-400' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={maxed || coins < cost}
                    onClick={() => onUpgradePart(catalogCar.vehicleId, part)}
                    className="mt-2.5 w-full rounded-lg bg-emerald-500 py-1.5 font-mono-num tabular-nums text-[11px] font-bold uppercase text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap"
                  >
                    {maxed ? 'MAXED' : `Upgrade · ৳ ${cost}`}
                  </button>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
