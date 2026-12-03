import React, { useMemo, useState } from 'react';
import { Compass, Eye, Flag, Globe, MapPin, Moon, Navigation, Play, Sun, Sunset, X } from 'lucide-react';
import { DHAKA_LANDMARK_PINS, DHAKA_ZONES } from '@street-racing/game-config';
import type {
  AIDifficulty,
  DhakaLocationZone,
  DhakaMapPin,
  DhakaWeatherPreset,
  DhakaZoneId,
  RaceMode,
} from '@street-racing/shared-types';
import { DhakaRealViewPanel, type RealViewMode } from './DhakaRealViewPanel';

type DhakaViewTab = 'racing_map' | RealViewMode;

interface DhakaMapModalProps {
  initialZoneId?: DhakaZoneId;
  initialViewMode?: DhakaViewTab;
  bestLapByTrack: Record<string, number>;
  onStartLocationRace: (params: {
    mode: RaceMode;
    trackId: string;
    aiDifficulty: AIDifficulty;
    opponents: number;
    laps: number;
    dhakaZoneId: DhakaZoneId;
    dhakaWeather: DhakaWeatherPreset;
  }) => void;
  onClose: () => void;
}

export const DhakaMapModal: React.FC<DhakaMapModalProps> = ({
  initialZoneId = 'banani',
  initialViewMode = 'racing_map',
  onStartLocationRace,
  onClose,
}) => {
  const [selectedZoneId, setSelectedZoneId] = useState<DhakaZoneId>(initialZoneId);
  const [selectedPinId, setSelectedPinId] = useState<string>(initialZoneId);
  const [viewMode, setViewMode] = useState<DhakaViewTab>(initialViewMode);
  const [weather, setWeather] = useState<DhakaWeatherPreset>(
    () =>
      DHAKA_ZONES.find((z) => z.zoneId === initialZoneId)?.defaultWeather ??
      'daylight_wet',
  );
  const [difficulty, setDifficulty] = useState<AIDifficulty>('normal');
  const [opponents, setOpponents] = useState(3);
  const [laps, setLaps] = useState(3);
  const [mapImageError, setMapImageError] = useState(false);
  const [weatherPreviewError, setWeatherPreviewError] = useState(false);

  const weatherMeta = useMemo(() => {
    if (weather === 'golden_sunset') {
      return {
        src: '/assets/aistudio/Dhaka_Sunset_Metro_Drive_88ef6334.png',
        title: 'Golden Sunset · Overbridge & Boulevard Glow',
        caption: 'Warm golden-hour haze, amber streetlamps & Metro viaduct shadow relief',
      };
    }
    if (weather === 'night_drive') {
      return {
        src: '/assets/aistudio/Night_Drive_Through_Dhaka_in_a_Sports_Car_2e7903de.png',
        title: 'Night Drive · ♥ DHAKA & Illuminated Skyline',
        caption: 'Midnight reflections, illuminated high-rises & commuter traffic headlights',
      };
    }
    return {
      src: '/assets/aistudio/Dhaka_Street_Racing_Showdown_51f14788.png',
      title: 'Daylight Wet · Glossy Tarmac & MRT-6 Corridor',
      caption: 'Wet asphalt mirror sheen, glass towers, CNG & Dhaka Paribahan convoy',
    };
  }, [weather]);

  const selectedZone: DhakaLocationZone = useMemo(
    () => DHAKA_ZONES.find((z) => z.zoneId === selectedZoneId) ?? DHAKA_ZONES[0],
    [selectedZoneId],
  );

  const selectedPin: DhakaMapPin | undefined = useMemo(
    () => DHAKA_LANDMARK_PINS.find((p) => p.pinId === selectedPinId),
    [selectedPinId],
  );

  const handleSelectZone = (zone: DhakaLocationZone) => {
    setSelectedZoneId(zone.zoneId);
    setSelectedPinId(zone.zoneId);
    setWeather(zone.defaultWeather);
    setWeatherPreviewError(false);
  };

  const handleSelectPin = (pin: DhakaMapPin) => {
    setSelectedPinId(pin.pinId);
    setSelectedZoneId(pin.zoneId);
    const matched = DHAKA_ZONES.find((z) => z.zoneId === pin.zoneId);
    if (matched) {
      setWeather(matched.defaultWeather);
      setWeatherPreviewError(false);
    }
  };

  const handleSelectPinById = (pinId: string) => {
    const pin = DHAKA_LANDMARK_PINS.find((p) => p.pinId === pinId);
    if (pin) {
      handleSelectPin(pin);
      return;
    }
    const zone = DHAKA_ZONES.find((z) => z.zoneId === pinId);
    if (zone) {
      handleSelectZone(zone);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 p-3 sm:p-5">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c0f17] shadow-2xl">
        {/* Clean 3-Zone Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 shrink-0 text-emerald-400" />
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white whitespace-nowrap sm:text-xl">
              Dhaka City Taxi Map &amp; Real View
            </h2>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setViewMode('racing_map')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'racing_map'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Taxi Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('satellite')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'satellite'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Real Satellite</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('street_view')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'street_view'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>360° Street View</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dhaka City Map"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="carbon-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
            {/* Left Column: Racing Map OR Real Google Satellite / Street View + 7 Major Zones */}
            <div className="space-y-4">
              {viewMode === 'racing_map' ? (
                <div className="relative aspect-[16/9] min-h-[340px] w-full overflow-hidden rounded-xl border border-white/15 bg-[#121722]">
                  {!mapImageError ? (
                    <img
                      src="/assets/aistudio/Dhaka_City_Open-World_Racing_Map_9369d2a1.png"
                      alt="Dhaka City Open-World Racing Map showing Uttara, Gulshan, Banani, Dhanmondi, Motijheel, Old Dhaka, Airport Road, and iconic landmarks"
                      referrerPolicy="no-referrer"
                      onError={() => setMapImageError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0f172a] via-[#131c2e] to-[#0b101b] p-6 text-center">
                      <Navigation className="h-10 w-10 text-rose-500" />
                      <div className="mt-2 font-display text-lg font-bold text-white">
                        Dhaka City Corridor Network
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        Choose a landmark pin or zone below to deploy
                      </div>
                    </div>
                  )}

                  {/* Subtle Contrast Scrim around outer edge */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25" />

                  {/* Interactive Location Pins Overlaid on Dhaka Map */}
                  {DHAKA_LANDMARK_PINS.map((pin) => {
                    const isActive =
                      selectedPinId === pin.pinId ||
                      (selectedPinId === selectedZoneId && pin.pinId === selectedZoneId);
                    return (
                      <button
                        key={pin.pinId}
                        type="button"
                        onClick={() => handleSelectPin(pin)}
                        style={{
                          left: `${pin.mapCoords.xPct}%`,
                          top: `${pin.mapCoords.yPct}%`,
                        }}
                        className={`group absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap ${
                          isActive
                            ? 'z-20 scale-105 border-amber-300 bg-rose-600 text-white shadow-xl'
                            : 'z-10 border-white/25 bg-[#0b0e16]/90 text-slate-100 hover:z-20 hover:scale-105 hover:border-rose-400'
                        }`}
                      >
                        <MapPin
                          className={`h-3 w-3 shrink-0 ${
                            isActive ? 'text-amber-200' : 'text-rose-400'
                          }`}
                        />
                        <span>{pin.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="aspect-[16/9] min-h-[360px] w-full">
                  <DhakaRealViewPanel
                    mode={viewMode}
                    activeId={selectedPin?.pinId ?? selectedZone.zoneId}
                    activeLabel={selectedPin?.label ?? selectedZone.name}
                    activeBengaliLabel={selectedPin?.bengaliLabel ?? selectedZone.bengaliName}
                    onSelectPinId={handleSelectPinById}
                    onSwitchMode={(next) => setViewMode(next)}
                  />
                </div>
              )}

              {/* 7 Major Zones Direct Selector */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-300">7 Major Dhaka Zones</span>
                  <span className="tabular-nums">7 / 7 Active Corridors</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
                  {DHAKA_ZONES.map((zone) => {
                    const active = zone.zoneId === selectedZoneId;
                    return (
                      <button
                        key={zone.zoneId}
                        type="button"
                        onClick={() => handleSelectZone(zone)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-rose-500 bg-rose-950/35 text-white'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30 hover:text-white'
                        }`}
                      >
                        <div className="truncate text-xs font-bold whitespace-nowrap">
                          {zone.name}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-400">
                          {zone.bengaliName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Selected Location Dispatch & Race Setup */}
            <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#121622] p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-rose-400">
                  <span className="font-semibold">Selected Location</span>
                  <span className="tabular-nums text-slate-400">
                    {selectedZone.difficulty} · 1,620m Loop
                  </span>
                </div>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  {selectedZone.name} ({selectedZone.bengaliName})
                </h3>
                {selectedPin && selectedPin.pinId !== selectedZone.zoneId && (
                  <div className="mt-1 text-xs font-medium text-amber-300">
                    Landmark Start · {selectedPin.label} ({selectedPin.bengaliLabel})
                  </div>
                )}
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {selectedZone.subtitle}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Featured Tower: {selectedZone.landmarkBuildingName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Metro Line MRT-6</span>
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Sky & Road Surface Selector + Live Visual Preview */}
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-300">
                  Atmosphere & Road Surface
                </div>
                <div className="relative mb-2.5 aspect-[16/7] w-full overflow-hidden rounded-lg border border-white/10 bg-[#0b0e16]">
                  {!weatherPreviewError ? (
                    <img
                      src={weatherMeta.src}
                      alt={weatherMeta.title}
                      referrerPolicy="no-referrer"
                      onError={() => setWeatherPreviewError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a]" />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                  <div className="absolute inset-x-3 bottom-2">
                    <div className="text-xs font-bold text-white">{weatherMeta.title}</div>
                    <div className="truncate text-[11px] text-slate-300">{weatherMeta.caption}</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWeather('daylight_wet');
                      setWeatherPreviewError(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      weather === 'daylight_wet'
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-white/10 bg-black/30 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>Daylight Wet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWeather('golden_sunset');
                      setWeatherPreviewError(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      weather === 'golden_sunset'
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-black/30 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Sunset className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>Golden Sunset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWeather('night_drive');
                      setWeatherPreviewError(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      weather === 'night_drive'
                        ? 'border-indigo-400 bg-indigo-500/25 text-white'
                        : 'border-white/10 bg-black/30 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                    <span>Night Drive</span>
                  </button>
                </div>
              </div>

              {/* Primary Dhaka Taxi Dispatch CTA */}
              <button
                type="button"
                onClick={() =>
                  onStartLocationRace({
                    mode: 'taxi',
                    trackId: selectedZone.trackId,
                    aiDifficulty: 'normal',
                    opponents: 0,
                    laps: 1,
                    dhakaZoneId: selectedZone.zoneId,
                    dhakaWeather: weather,
                  })
                }
                className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-slate-950 shadow-lg transition-colors hover:bg-emerald-400 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current shrink-0" />
                <span>Start Dhaka Taxi in {selectedZone.name} · Earn ৳</span>
              </button>

              {/* Optional AI Sprint Mode */}
              <details className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-slate-300 hover:text-white">
                  Optional: Circuit Sprint Setup ({opponents} AI · {laps} Laps)
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                      Opponent Skill
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['easy', 'normal', 'hard', 'expert'] as AIDifficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDifficulty(d)}
                          className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                            difficulty === d
                              ? 'bg-rose-600 text-white'
                              : 'bg-black/35 text-slate-300 hover:bg-black/55'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-300">
                        <span>AI Cars</span>
                        <span className="font-mono-num tabular-nums font-bold text-white">
                          {opponents}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={opponents}
                        onChange={(e) => setOpponents(Number(e.target.value))}
                        className="w-full accent-rose-500"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs text-slate-300">
                        <span>Laps</span>
                        <span className="font-mono-num tabular-nums font-bold text-white">
                          {laps}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={laps}
                        onChange={(e) => setLaps(Number(e.target.value))}
                        className="w-full accent-rose-500"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onStartLocationRace({
                        mode: 'quick_race',
                        trackId: selectedZone.trackId,
                        aiDifficulty: difficulty,
                        opponents,
                        laps,
                        dhakaZoneId: selectedZone.zoneId,
                        dhakaWeather: weather,
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-rose-200 hover:bg-rose-600 hover:text-white whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                    <span>Launch Sprint Instead</span>
                  </button>
                </div>
              </details>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <Flag className="h-3.5 w-3.5 text-emerald-400" />
                <span>Pick up Dhaka passengers, collect ৳ fares &amp; share roads with CNGs &amp; buses</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
