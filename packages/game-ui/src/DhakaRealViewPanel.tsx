/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, Eye, Globe, Loader2, MapPin, RotateCcw } from 'lucide-react';
import { DHAKA_LANDMARK_PINS } from '@street-racing/game-config';

export type RealViewMode = 'satellite' | 'street_view';

interface ResolvedPlaceInfo {
  id: string;
  label: string;
  bengaliLabel: string;
  lat: number;
  lng: number;
  formattedAddress: string;
  displayName: string;
}

const DHAKA_TEXT_QUERIES: Record<string, string> = {
  hsia: 'Hazrat Shahjalal International Airport Terminal, Dhaka, Bangladesh',
  uttara: 'Uttara Sector 7, Dhaka, Bangladesh',
  mirpur: 'Sher-e-Bangla National Cricket Stadium, Mirpur, Dhaka, Bangladesh',
  memorial: 'National Martyrs Memorial, Savar, Dhaka, Bangladesh',
  gulshan: 'Gulshan 2 Circle, Dhaka, Bangladesh',
  banani: 'Banani Kamal Ataturk Avenue, Dhaka, Bangladesh',
  dhanmondi: 'Dhanmondi Lake Road 8, Dhaka, Bangladesh',
  motijheel: 'Shapla Chattar, Motijheel, Dhaka, Bangladesh',
  mohakhali: 'Mohakhali Flyover, Dhaka, Bangladesh',
  parliament: 'Jatiya Sangsad Bhaban, National Parliament House, Dhaka, Bangladesh',
  shahbag: 'Shahbag intersection, Dhaka, Bangladesh',
  lalbagh: 'Lalbagh Fort, Old Dhaka, Bangladesh',
  old_dhaka: 'Sadarghat Buriganga Riverfront, Old Dhaka, Bangladesh',
  airport_road: 'Airport Road Kurmitola, Dhaka, Bangladesh',
};

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '').toUpperCase();
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OVERQUOTA') ||
    msg.includes('QUOTA') ||
    msg.includes('429')
  );
}

const MapCameraFollower: React.FC<{
  target: { lat: number; lng: number } | null;
  zoom: number;
}> = ({ target, zoom }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target);
    map.setZoom(zoom);
  }, [map, target, zoom]);

  return null;
};

interface InnerRealViewProps {
  mode: RealViewMode;
  activeId: string;
  activeLabel: string;
  activeBengaliLabel: string;
  onSelectPinId?: (pinId: string) => void;
  onSwitchMode: (mode: RealViewMode) => void;
}

const DhakaRealViewInner: React.FC<InnerRealViewProps> = ({
  mode,
  activeId,
  activeLabel,
  activeBengaliLabel,
  onSelectPinId,
  onSwitchMode,
}) => {
  const placesLib = useMapsLibrary('places');
  const streetViewLib = useMapsLibrary('streetView');

  const [resolvedCache, setResolvedCache] = useState<Record<string, ResolvedPlaceInfo>>({});
  const [mapType, setMapType] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const [svStatus, setSvStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [svLocationDesc, setSvLocationDesc] = useState<string>('');
  const [svHeading, setSvHeading] = useState<number>(0);

  const panoContainerRef = useRef<HTMLDivElement | null>(null);
  const panoInstanceRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const resolvedCacheRef = useRef(resolvedCache);
  resolvedCacheRef.current = resolvedCache;

  const activeQuery = useMemo(
    () =>
      DHAKA_TEXT_QUERIES[activeId] ??
      `${activeLabel}, Dhaka, Bangladesh`,
    [activeId, activeLabel],
  );

  const activePlace = resolvedCache[activeId] ?? null;

  // Resolve real Dhaka place coordinates via Places API (New) only when requested
  useEffect(() => {
    if (!placesLib) return;
    if (resolvedCacheRef.current[activeId]) {
      setPlaceError(null);
      return;
    }

    let cancelled = false;
    setLoadingPlace(true);
    setPlaceError(null);

    const resolvePlace = async () => {
      try {
        const { Place } = placesLib;
        const { places } = await Place.searchByText({
          textQuery: activeQuery,
          fields: ['displayName', 'location', 'formattedAddress'],
          maxResultCount: 1,
          language: 'en',
          region: 'BD',
        });

        if (cancelled) return;

        const first = places?.[0];
        const loc = first?.location;
        if (!first || !loc) {
          setPlaceError(`Could not locate "${activeLabel}" via Google Places.`);
          setLoadingPlace(false);
          return;
        }

        const entry: ResolvedPlaceInfo = {
          id: activeId,
          label: activeLabel,
          bengaliLabel: activeBengaliLabel,
          lat: loc.lat(),
          lng: loc.lng(),
          formattedAddress: first.formattedAddress ?? `${activeLabel}, Dhaka, Bangladesh`,
          displayName: first.displayName ?? activeLabel,
        };

        setResolvedCache((prev) => ({ ...prev, [activeId]: entry }));
        setLoadingPlace(false);
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setPlaceError(
          err instanceof Error
            ? err.message
            : 'Unable to load Google Places data for this Dhaka location.',
        );
        setLoadingPlace(false);
      }
    };

    void resolvePlace();
    return () => {
      cancelled = true;
    };
  }, [activeBengaliLabel, activeId, activeLabel, activeQuery, placesLib]);

  // Mount & update 360 Street View Panorama when Street View mode is active
  useEffect(() => {
    if (mode !== 'street_view') return;
    if (!streetViewLib || !activePlace || !panoContainerRef.current) return;

    let cancelled = false;
    setSvStatus('loading');

    const loadPanorama = async () => {
      try {
        const svService = new streetViewLib.StreetViewService();
        const targetLatLng = { lat: activePlace.lat, lng: activePlace.lng };

        let panoResult: google.maps.StreetViewResponse | null = null;
        try {
          panoResult = await svService.getPanorama({
            location: targetLatLng,
            radius: 350,
            preference: google.maps.StreetViewPreference.NEAREST,
            source: google.maps.StreetViewSource.OUTDOOR,
          });
        } catch (firstErr) {
          if (isQuotaError(firstErr)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            throw firstErr;
          }
          // Retry wider outdoor/default radius for large complexes like Parliament/Airport
          try {
            panoResult = await svService.getPanorama({
              location: targetLatLng,
              radius: 1400,
              preference: google.maps.StreetViewPreference.NEAREST,
              source: google.maps.StreetViewSource.DEFAULT,
            });
          } catch (secondErr) {
            if (isQuotaError(secondErr)) {
              window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
              throw secondErr;
            }
            panoResult = null;
          }
        }

        if (cancelled || !panoContainerRef.current) return;

        const panoId = panoResult?.data?.location?.pano;
        if (!panoId) {
          setSvStatus('unavailable');
          return;
        }

        if (!panoInstanceRef.current) {
          panoInstanceRef.current = new streetViewLib.StreetViewPanorama(
            panoContainerRef.current,
            {
              pano: panoId,
              pov: { heading: 0, pitch: 4 },
              zoom: 1,
              visible: true,
              addressControl: true,
              linksControl: true,
              panControl: true,
              zoomControl: true,
              enableCloseButton: false,
              fullscreenControl: false,
              motionTracking: false,
              motionTrackingControl: false,
            },
          );
          panoInstanceRef.current.addListener('pov_changed', () => {
            const pov = panoInstanceRef.current?.getPov();
            if (pov) {
              setSvHeading(Math.round(((pov.heading % 360) + 360) % 360));
            }
          });
        } else {
          panoInstanceRef.current.setPano(panoId);
          panoInstanceRef.current.setPov({ heading: 0, pitch: 4 });
          panoInstanceRef.current.setVisible(true);
        }

        setSvLocationDesc(
          panoResult?.data?.location?.description ?? activePlace.formattedAddress,
        );
        setSvStatus('ready');
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSvStatus('unavailable');
      }
    };

    void loadPanorama();
    return () => {
      cancelled = true;
    };
  }, [activePlace, mode, streetViewLib]);

  // Clean up Street View DOM listeners if modal unmounts
  useEffect(() => {
    return () => {
      if (panoInstanceRef.current) {
        panoInstanceRef.current.setVisible(false);
        panoInstanceRef.current = null;
      }
    };
  }, []);

  const cachedMarkers = useMemo(
    () => Object.values(resolvedCache),
    [resolvedCache],
  );

  const centerObj = useMemo(
    () => (activePlace ? { lat: activePlace.lat, lng: activePlace.lng } : null),
    [activePlace],
  );

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-white/15 bg-[#0b101b]">
      {/* Real Google Satellite / Roadmap View */}
      <div
        className={`h-full w-full ${
          mode === 'satellite' && centerObj ? 'block' : 'hidden'
        }`}
      >
        {centerObj && (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={centerObj}
            defaultZoom={16}
            mapTypeId={mapType}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="h-full w-full"
          >
            <MapCameraFollower target={centerObj} zoom={16} />
            {cachedMarkers.map((item) => {
              const isSelected = item.id === activeId;
              return (
                <AdvancedMarker
                  key={item.id}
                  position={{ lat: item.lat, lng: item.lng }}
                  title={`${item.displayName} (${item.bengaliLabel})`}
                  onClick={() => onSelectPinId?.(item.id)}
                >
                  <Pin
                    background={isSelected ? '#e11d48' : '#0f172a'}
                    borderColor={isSelected ? '#fde047' : '#38bdf8'}
                    glyphColor="#ffffff"
                    scale={isSelected ? 1.25 : 0.95}
                  />
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
        )}
      </div>

      {/* Real 360 Google Street View Panorama Container */}
      <div
        className={`relative h-full w-full ${
          mode === 'street_view' ? 'block' : 'hidden'
        }`}
      >
        <div ref={panoContainerRef} className="h-full w-full" />
        {mode === 'street_view' && svStatus === 'unavailable' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b101b]/92 p-6 text-center">
            <Compass className="h-9 w-9 text-amber-400" />
            <div className="mt-2 font-display text-base font-bold text-white">
              360° Street View not captured inside this site
            </div>
            <p className="mt-1 max-w-sm text-xs text-slate-300">
              Switch to Real Satellite View for high-resolution aerial imagery of {activeLabel}, or pick another Dhaka road landmark.
            </p>
            <button
              type="button"
              onClick={() => onSwitchMode('satellite')}
              className="mt-4 flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
            >
              <Globe className="h-3.5 w-3.5" />
              Open Real Satellite View
            </button>
          </div>
        )}
      </div>

      {/* Loading / Resolving Indicator */}
      {(loadingPlace || (mode === 'street_view' && svStatus === 'loading') || (!centerObj && !placeError)) && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#090d16]/75 backdrop-blur-xs">
          <Loader2 className="h-7 w-7 animate-spin text-rose-500" />
          <div className="mt-2 text-xs font-semibold text-white">
            Loading Real View · {activeLabel} ({activeBengaliLabel})
          </div>
        </div>
      )}

      {/* Error State if Places lookup failed */}
      {placeError && !loadingPlace && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b101b]/95 p-6 text-center">
          <MapPin className="h-8 w-8 text-rose-400" />
          <div className="mt-2 text-sm font-bold text-white">{placeError}</div>
          <div className="mt-1 text-xs text-slate-400">
            Select another Dhaka zone pin or switch back to the 3D Racing Map.
          </div>
        </div>
      )}

      {/* Top Overlay Controls Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-[#090d16]/88 px-3 py-1.5 text-xs text-white shadow-lg backdrop-blur-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-rose-400" />
          <div className="min-w-0">
            <div className="truncate font-bold">
              {activePlace?.displayName ?? activeLabel} · {activeBengaliLabel}
            </div>
            <div className="truncate text-[10px] text-slate-300">
              {mode === 'street_view' && svLocationDesc
                ? `${svLocationDesc} · Heading ${svHeading}°`
                : activePlace?.formattedAddress ?? 'Dhaka, Bangladesh'}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {mode === 'satellite' ? (
            <>
              <button
                type="button"
                onClick={() => setMapType((t) => (t === 'hybrid' ? 'roadmap' : 'hybrid'))}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#090d16]/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:border-sky-400"
              >
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                {mapType === 'hybrid' ? 'Street Labels' : 'Satellite Hybrid'}
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode('street_view')}
                className="flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-600/90 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500"
              >
                <Eye className="h-3.5 w-3.5" />
                Enter 360° Street View
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                panoInstanceRef.current?.setPov({ heading: 0, pitch: 4 });
              }}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#090d16]/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:border-sky-400"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              Reset View
            </button>
          )}
        </div>
      </div>

      {/* Quick Landmark Strip for hopping between real Dhaka landmarks while inside Real View */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10">
        <div className="carbon-scroll pointer-events-auto flex gap-1.5 overflow-x-auto rounded-xl border border-white/15 bg-[#090d16]/88 p-1.5 backdrop-blur-xs">
          {DHAKA_LANDMARK_PINS.map((pin) => {
            const active = pin.pinId === activeId;
            return (
              <button
                key={pin.pinId}
                type="button"
                onClick={() => onSelectPinId?.(pin.pinId)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-rose-600 text-white'
                    : 'bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'
                }`}
              >
                {pin.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface DhakaRealViewPanelProps {
  mode: RealViewMode;
  activeId: string;
  activeLabel: string;
  activeBengaliLabel: string;
  onSelectPinId?: (pinId: string) => void;
  onSwitchMode: (mode: RealViewMode) => void;
}

export const DhakaRealViewPanel: React.FC<DhakaRealViewPanelProps> = (props) => {
  const apiKey = (
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? ''
  ).trim();

  if (!apiKey) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-white/15 bg-[#0e1420] p-6 text-center">
        <Globe className="h-9 w-9 text-sky-400" />
        <div className="mt-2 font-display text-base font-bold text-white">
          Google Maps API Key Not Configured
        </div>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Real Satellite and 360° Street View require VITE_GOOGLE_MAPS_API_KEY in the runtime environment.
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="BD"
      libraries={['places', 'streetView', 'marker']}
    >
      <DhakaRealViewInner {...props} />
    </APIProvider>
  );
};
