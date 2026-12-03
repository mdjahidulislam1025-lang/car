import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  Car,
  ChevronRight,
  Compass,
  Flag,
  Gift,
  Globe,
  MapPin,
  Play,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Trophy,
  Tv,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import {
  CAREER_CHALLENGES,
  DAILY_REWARD_LADDER,
  DEFAULT_GAME_CONFIG,
  DEFAULT_PAINT,
  DEFAULT_UPGRADES,
  DHAKA_ZONES,
  MISSIONS_CATALOG,
  STORE_BUNDLES,
  TRACK_CATALOG,
  VEHICLE_CATALOG,
  computeLevelState,
  computeTaxiFareMultiplier,
  getUpgradeCost,
} from '@street-racing/game-config';
import {
  StreetRacingEngine,
  type TaxiLifeCompletionEvent,
  getRecommendedGraphicsPreset,
  preloadTrackAssets,
} from '@street-racing/game-engine';
import {
  DhakaMapModal,
  EventsLeaderboardModal,
  GaragePanel,
  MultiplayerModal,
  OpenWorldMapModal,
  ProfileSettingsModal,
  RaceResultModal,
  RacingHud,
  SinglePlayerModal,
  SmartphoneTaxiApp,
  StoreMonetizationModal,
} from '@street-racing/game-ui';
import type {
  AIDifficulty,
  AdPrepareResponse,
  CameraViewMode,
  DailyRewardState,
  DhakaWeatherPreset,
  DhakaZoneId,
  GameSettings,
  GhostSample,
  LeaderboardEntry,
  OpenWorldCityId,
  OpenWorldWeatherMode,
  OwnedVehicleRecord,
  RaceMode,
  RaceResultEntry,
  RaceRoom,
  RaceTelemetrySnapshot,
  SaveGameSnapshot,
  TaxiTripSummary,
  UserProfile,
  VehiclePaintConfig,
  VehicleUpgrades,
} from '@street-racing/shared-types';
import { adsService } from './services/ads';
import {
  auth,
  fetchLeaderboardFirestore,
  fetchRaceHistoryFirestore,
  loadOrCreatePlayerProfile,
  recordRaceResultFirestore,
  recordRewardClaimFirestore,
  saveVehicleInFirestore,
  sellVehicleInFirestore,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmailPassword,
  syncBoundedProgressionFirestore,
  updateDailyRewardFirestore,
  updatePlayerProfileFirestore,
} from './services/firebase';
import {
  MultiplayerClient,
  type SocketConnectionStatus,
} from './services/multiplayerClient';

type ScreenState =
  | 'menu'
  | 'garage'
  | 'store'
  | 'single_player'
  | 'dhaka_map'
  | 'open_world_map'
  | 'career'
  | 'time_trial'
  | 'multiplayer'
  | 'events'
  | 'leaderboard'
  | 'profile'
  | 'settings'
  | 'loading'
  | 'racing'
  | 'results';

interface ActiveRaceConfig {
  mode: RaceMode;
  trackId: string;
  aiDifficulty: AIDifficulty;
  opponents: number;
  laps: number;
  careerChallengeId?: string;
  dhakaZoneId?: DhakaZoneId;
  dhakaWeather?: DhakaWeatherPreset;
}

interface LastSavedSession {
  kind: 'race' | 'open_world';
  label: string;
  raceConfig?: ActiveRaceConfig;
  openWorldCityId?: OpenWorldCityId;
  openWorldWeather?: OpenWorldWeatherMode;
}

interface PendingResultSummary {
  standings: RaceTelemetrySnapshot['standings'];
  coinsAwarded: number;
  xpAwarded: number;
  unlockedVehicleId?: string;
  bonusClaimed: boolean;
}

const STORAGE_SETTINGS_KEY = 'sr_settings_v1';
const STORAGE_GUEST_ID_KEY = 'sr_guest_uid_v1';
const STORAGE_GUEST_PROFILE_KEY = 'sr_guest_profile_v1';
const STORAGE_GUEST_GARAGE_KEY = 'sr_guest_garage_v1';
const STORAGE_GHOSTS_KEY = 'sr_ghosts_v1';
const STORAGE_LAST_SESSION_KEY = 'sr_last_session_v1';
const STORAGE_METRO_SAVE_KEY = 'sr_metro_life_save_v1';

function loadMetroSave(): SaveGameSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_METRO_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveGameSnapshot;
    return parsed && parsed.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

function loadLastSavedSession(): LastSavedSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_LAST_SESSION_KEY);
    return raw ? (JSON.parse(raw) as LastSavedSession) : null;
  } catch {
    return null;
  }
}

function getOrCreateGuestUid(): string {
  const existing = localStorage.getItem(STORAGE_GUEST_ID_KEY);
  if (existing && /^guest_[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
    return existing;
  }
  const created = `guest_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  localStorage.setItem(STORAGE_GUEST_ID_KEY, created);
  return created;
}

function loadGuestProfile(guestUid: string): UserProfile {
  const fallback: UserProfile = {
    uid: guestUid,
    username: 'JahidDriver',
    displayName: 'JahidDriver',
    photoURL: '',
    email: '',
    level: 1,
    xp: 0,
    coins: 500,
    totalRaces: 0,
    totalWins: 0,
    bestLapByTrack: {},
    completedCareerIds: [],
    isGuest: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(STORAGE_GUEST_PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return { ...fallback, ...parsed, uid: guestUid, isGuest: true };
  } catch {
    return fallback;
  }
}

function loadGuestGarage(): OwnedVehicleRecord[] {
  const fallback: OwnedVehicleRecord[] = [
    {
      vehicleId: 'sr_apex_gt',
      owned: true,
      selected: true,
      upgrades: { ...DEFAULT_UPGRADES },
      paint: { ...DEFAULT_PAINT, bodyColor: VEHICLE_CATALOG[0].defaultColor },
      acquiredAt: new Date().toISOString(),
    },
  ];
  try {
    const raw = localStorage.getItem(STORAGE_GUEST_GARAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as OwnedVehicleRecord[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function loadInitialSettings(): GameSettings {
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches));
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        graphicsPreset: getRecommendedGraphicsPreset(),
        controlScheme: 'standard',
        steeringSensitivity: 1.0,
        audioMuted: false,
        showTouchControls: isTouchDevice,
        tiltSteering: isTouchDevice,
        cameraMode: 'chase',
        minimapMode: 'rotating',
        minimapSize: 'medium',
        voiceGuidanceEnabled: true,
        voiceGuidanceVolume: 0.8,
        routePreference: 'fastest',
        ...parsed,
      };
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    graphicsPreset: getRecommendedGraphicsPreset(),
    controlScheme: 'standard',
    steeringSensitivity: 1.0,
    audioMuted: false,
    showTouchControls: isTouchDevice,
    tiltSteering: isTouchDevice,
    cameraMode: 'chase',
    minimapMode: 'rotating',
    minimapSize: 'medium',
    voiceGuidanceEnabled: true,
    voiceGuidanceVolume: 0.8,
    routePreference: 'fastest',
  };
}

function loadSavedGhosts(): Record<string, GhostSample[]> {
  try {
    const raw = localStorage.getItem(STORAGE_GHOSTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GhostSample[]>) : {};
  } catch {
    return {};
  }
}

const EMPTY_TELEMETRY: RaceTelemetrySnapshot = {
  status: 'idle',
  countdownValue: 3,
  elapsedMs: 0,
  currentLapMs: 0,
  bestLapMs: 0,
  position: 1,
  totalRacers: 1,
  lap: 1,
  totalLaps: 3,
  speedKmh: 0,
  rpm: 950,
  gear: 0,
  nitro: 100,
  drifting: false,
  wrongWay: false,
  fps: 60,
  racerDots: [],
  standings: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StreetRacingEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [guestUid] = useState<string>(() => getOrCreateGuestUid());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [screen, setScreen] = useState<ScreenState>('menu');
  const [settings, setSettings] = useState<GameSettings>(() => loadInitialSettings());
  const [cameraMode, setCameraMode] = useState<CameraViewMode>(settings.cameraMode);

  const [profile, setProfile] = useState<UserProfile>(() => loadGuestProfile(guestUid));

  const [garage, setGarage] = useState<OwnedVehicleRecord[]>(() => loadGuestGarage());

  const [previewVehicleId, setPreviewVehicleId] = useState<string>('sr_apex_gt');
  const [dailyReward, setDailyReward] = useState<DailyRewardState | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [raceHistory, setRaceHistory] = useState<RaceResultEntry[]>([]);
  const [ghostsByTrack, setGhostsByTrack] = useState<Record<string, GhostSample[]>>(() =>
    loadSavedGhosts(),
  );

  // Race & Loading state
  const [loadingProgress, setLoadingProgress] = useState({ pct: 0, label: 'Preparing circuit...' });
  const [telemetry, setTelemetry] = useState<RaceTelemetrySnapshot>(EMPTY_TELEMETRY);
  const [activeRaceConfig, setActiveRaceConfig] = useState<ActiveRaceConfig>({
    mode: 'quick_race',
    trackId: 'city_night',
    aiDifficulty: 'normal',
    opponents: 3,
    laps: 3,
  });
  const [raceResult, setRaceResult] = useState<PendingResultSummary | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [metroSave, setMetroSave] = useState<SaveGameSnapshot | null>(() => loadMetroSave());
  const [lastSession, setLastSession] = useState<LastSavedSession | null>(() =>
    loadLastSavedSession(),
  );

  // Multiplayer state
  const [mpStatus, setMpStatus] = useState<SocketConnectionStatus>('disconnected');
  const [mpRoom, setMpRoom] = useState<RaceRoom | null>(null);
  const [mpSearchingTrack, setMpSearchingTrack] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  // Web Rewarded Ad Modal state
  const [activeAdSession, setActiveAdSession] = useState<AdPrepareResponse | null>(null);
  const [adCountdownSec, setAdCountdownSec] = useState<number>(0);
  const [adClaimOrigin, setAdClaimOrigin] = useState<'events' | 'result'>('events');

  // Four-City Open World state
  const [openWorldWeather, setOpenWorldWeather] = useState<OpenWorldWeatherMode>('clear');
  const [openWorldAutoTime, setOpenWorldAutoTime] = useState(false);
  const [openWorldWaypointId, setOpenWorldWaypointId] = useState<string | null>('loc_bridge_trap');
  const [showInGameWorldMap, setShowInGameWorldMap] = useState(false);
  const [dhakaMapInitialView, setDhakaMapInitialView] = useState<'racing_map' | 'satellite' | 'street_view'>('racing_map');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Keep latest values accessible inside engine & socket callbacks without stale closures
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const garageRef = useRef(garage);
  garageRef.current = garage;
  const activeRaceRef = useRef(activeRaceConfig);
  activeRaceRef.current = activeRaceConfig;
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const mpRoomRef = useRef(mpRoom);
  mpRoomRef.current = mpRoom;

  const selectedVehicleRecord = useMemo(
    () => garage.find((v) => v.selected) ?? garage[0],
    [garage],
  );
  const selectedCatalogCar = useMemo(
    () =>
      VEHICLE_CATALOG.find((v) => v.vehicleId === selectedVehicleRecord?.vehicleId) ??
      VEHICLE_CATALOG[0],
    [selectedVehicleRecord],
  );

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const getApiAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const user = firebaseUserRef.current;
    if (user) {
      try {
        const token = await user.getIdToken();
        return { Authorization: `Bearer ${token}` };
      } catch {
        // fallback to guest header if token fetch fails
      }
    }
    return { 'x-guest-uid': guestUid };
  }, [guestUid]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
      if (firebaseUserRef.current) {
        const fsEntries = await fetchLeaderboardFirestore(20);
        if (fsEntries.length > 0) {
          setLeaderboard(fsEntries);
          return;
        }
      }
      const res = await fetch(`${apiBase}/v1/leaderboard?limit=20`);
      if (res.ok) {
        const data = (await res.json()) as { entries: LeaderboardEntry[] };
        setLeaderboard(data.entries ?? []);
      }
    } catch {
      // ignore non-fatal leaderboard refresh errors
    }
  }, []);

  // Persist guest profile & garage locally across reloads
  useEffect(() => {
    if (firebaseUser) return;
    try {
      localStorage.setItem(STORAGE_GUEST_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore storage quota errors
    }
  }, [firebaseUser, profile]);

  useEffect(() => {
    if (firebaseUser) return;
    try {
      localStorage.setItem(STORAGE_GUEST_GARAGE_KEY, JSON.stringify(garage));
    } catch {
      // ignore storage quota errors
    }
  }, [firebaseUser, garage]);

  // Hydrate user profile from backend (Guest) or Firestore (Verified Firebase User)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (user) {
        try {
          if (user.emailVerified) {
            const loaded = await loadOrCreatePlayerProfile(user);
            setProfile(loaded.profile);
            setGarage(loaded.garage);
            setDailyReward(loaded.dailyReward);
            const selected = loaded.garage.find((v) => v.selected) ?? loaded.garage[0];
            if (selected) setPreviewVehicleId(selected.vehicleId);
            const history = await fetchRaceHistoryFirestore(user.uid, 12);
            setRaceHistory(history);
          } else {
            // Unverified email sign-in falls back to REST profile while warning user
            const headers = { Authorization: `Bearer ${await user.getIdToken()}` };
            const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
            const [meRes, garageRes] = await Promise.all([
              fetch(`${apiBase}/v1/me`, { headers }),
              fetch(`${apiBase}/v1/garage`, { headers }),
            ]);
            if (meRes.ok) setProfile((await meRes.json()) as UserProfile);
            if (garageRes.ok) {
              const g = (await garageRes.json()) as { vehicles: OwnedVehicleRecord[] };
              if (g.vehicles.length > 0) setGarage(g.vehicles);
            }
          }
        } catch (err) {
          setAuthError(
            err instanceof Error
              ? err.message
              : 'Could not sync Cloud Firestore profile.',
          );
        }
      } else {
        // Hydrate Guest profile via REST API unless local guest progression already exists
        try {
          const localGuest = loadGuestProfile(guestUid);
          const localGarage = loadGuestGarage();
          const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
          const headers = { 'x-guest-uid': guestUid };
          const [meRes, garageRes, histRes] = await Promise.all([
            fetch(`${apiBase}/v1/me`, { headers }),
            fetch(`${apiBase}/v1/garage`, { headers }),
            fetch(`${apiBase}/v1/races/history`, { headers }),
          ]);
          if (meRes.ok) {
            const remoteP = (await meRes.json()) as UserProfile;
            setProfile(remoteP.xp > localGuest.xp ? remoteP : localGuest);
          }
          if (garageRes.ok) {
            const g = (await garageRes.json()) as { vehicles: OwnedVehicleRecord[] };
            const chosen =
              localGarage.length >= g.vehicles.length && localGuest.xp >= 0
                ? localGarage
                : g.vehicles;
            if (chosen.length > 0) {
              setGarage(chosen);
              const sel = chosen.find((v) => v.selected) ?? chosen[0];
              setPreviewVehicleId(sel.vehicleId);
            }
          }
          if (histRes.ok) {
            const h = (await histRes.json()) as { races: RaceResultEntry[] };
            setRaceHistory(h.races ?? []);
          }
        } catch {
          // Offline fallback keeps local guest profile/garage active
        }
      }
      void refreshLeaderboard();
    });

    return () => unsub();
  }, [guestUid, refreshLeaderboard]);

  const handleRaceFinish = useCallback(
    async (payload: {
      standings: RaceTelemetrySnapshot['standings'];
      bestLapMs: number;
      ghostSamples: GhostSample[];
    }) => {
      const cfg = activeRaceRef.current;
      const curProfile = profileRef.current;
      const curGarage = garageRef.current;
      const selectedCar = curGarage.find((v) => v.selected) ?? curGarage[0];
      const playerStanding = payload.standings.find((s) => s.isPlayer) ?? payload.standings[0];
      const raceId = `race_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      // Save Time Trial Ghost locally per circuit if improved
      if (cfg.mode === 'time_trial' && payload.ghostSamples.length > 2) {
        setGhostsByTrack((prev) => {
          const next = { ...prev, [cfg.trackId]: payload.ghostSamples };
          try {
            localStorage.setItem(STORAGE_GHOSTS_KEY, JSON.stringify(next));
          } catch {
            // ignore storage quota errors
          }
          return next;
        });
      }

      let coinsAwarded = Math.max(120, 620 - ((playerStanding?.position ?? 1) - 1) * 110);
      let xpAwarded = Math.max(80, 360 - ((playerStanding?.position ?? 1) - 1) * 55);
      let unlockedVehicleId: string | undefined;

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        const res = await fetch(`${apiBase}/v1/races/validate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            raceId,
            trackId: cfg.trackId,
            vehicleId: selectedCar.vehicleId,
            mode: cfg.mode,
            position: playerStanding?.position ?? 1,
            totalRacers: payload.standings.length || 1,
            finishTimeMs: Math.max(8000, Math.round(playerStanding?.finishTimeMs || 15000)),
            bestLapMs: Math.max(0, Math.round(payload.bestLapMs || 0)),
            checkpoints: cfg.laps * 10,
            careerChallengeId: cfg.careerChallengeId,
          }),
        });
        if (res.ok) {
          const validated = (await res.json()) as {
            coinsAwarded: number;
            xpAwarded: number;
            unlockedVehicleId?: string;
          };
          coinsAwarded = validated.coinsAwarded;
          xpAwarded = validated.xpAwarded;
          unlockedVehicleId = validated.unlockedVehicleId;
        }
      } catch {
        // Keep bounded reward fallback if offline
      }

      const nextXp = curProfile.xp + xpAwarded;
      const nextLevel = computeLevelState(nextXp).level;
      const nextBestLapByTrack = { ...(curProfile.bestLapByTrack ?? {}) };
      if (
        payload.bestLapMs > 0 &&
        (!nextBestLapByTrack[cfg.trackId] ||
          payload.bestLapMs < nextBestLapByTrack[cfg.trackId])
      ) {
        nextBestLapByTrack[cfg.trackId] = Math.round(payload.bestLapMs);
      }

      const nextCompletedCareer = [...(curProfile.completedCareerIds ?? [])];
      if (
        cfg.mode === 'career' &&
        cfg.careerChallengeId &&
        !nextCompletedCareer.includes(cfg.careerChallengeId)
      ) {
        const challenge = CAREER_CHALLENGES.find(
          (c) => c.challengeId === cfg.careerChallengeId,
        );
        if (challenge && (playerStanding?.position ?? 99) <= challenge.targetPosition) {
          nextCompletedCareer.push(cfg.careerChallengeId);
        }
      }

      const updatedProfile: UserProfile = {
        ...curProfile,
        coins: curProfile.coins + coinsAwarded,
        xp: nextXp,
        level: nextLevel,
        totalRaces: curProfile.totalRaces + 1,
        totalWins:
          curProfile.totalWins +
          ((playerStanding?.position ?? 1) === 1 && payload.standings.length > 1 ? 1 : 0),
        bestLapByTrack: nextBestLapByTrack,
        completedCareerIds: nextCompletedCareer,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updatedProfile);

      const newHistoryRow: RaceResultEntry = {
        raceId,
        uid: updatedProfile.uid,
        username: updatedProfile.username,
        vehicleId: selectedCar.vehicleId,
        trackId: cfg.trackId,
        mode: cfg.mode,
        position: playerStanding?.position ?? 1,
        finishTimeMs: Math.round(playerStanding?.finishTimeMs || 0),
        bestLapMs: Math.round(payload.bestLapMs || 0),
        checkpoints: cfg.laps * 10,
        xpAwarded,
        coinsAwarded,
        createdAt: new Date().toISOString(),
      };
      setRaceHistory((prev) => [newHistoryRow, ...prev].slice(0, 15));

      // Unlock vehicle if career challenge awarded one
      if (unlockedVehicleId && !curGarage.some((v) => v.vehicleId === unlockedVehicleId)) {
        const cat = VEHICLE_CATALOG.find((v) => v.vehicleId === unlockedVehicleId);
        if (cat) {
          const unlockedRecord: OwnedVehicleRecord = {
            vehicleId: cat.vehicleId,
            owned: true,
            selected: false,
            upgrades: { ...DEFAULT_UPGRADES },
            paint: { ...DEFAULT_PAINT, bodyColor: cat.defaultColor },
            acquiredAt: new Date().toISOString(),
          };
          setGarage((prev) => [...prev, unlockedRecord]);
          const fbUser = firebaseUserRef.current;
          if (fbUser?.emailVerified) {
            void saveVehicleInFirestore(fbUser.uid, unlockedRecord, true);
          }
        }
      }

      // Persist verified Firebase user race result + leaderboard to Firestore
      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        try {
          await recordRaceResultFirestore({
            raceId,
            roomId: mpRoomRef.current?.roomId ?? 'single_player',
            uid: fbUser.uid,
            username: updatedProfile.username,
            vehicleId: selectedCar.vehicleId,
            trackId: cfg.trackId,
            mode: cfg.mode,
            playerCount: payload.standings.length || 1,
            position: playerStanding?.position ?? 1,
            finishTimeMs: Math.max(1000, Math.round(playerStanding?.finishTimeMs || 15000)),
            bestLapMs: Math.max(0, Math.round(payload.bestLapMs || 0)),
            checkpoints: cfg.laps * 10,
            xpAwarded,
            coinsAwarded,
            updatedProfile,
          });
        } catch {
          // Non-fatal if user is offline or rate-limited
        }
      }

      setRaceResult({
        standings: payload.standings,
        coinsAwarded,
        xpAwarded,
        unlockedVehicleId,
        bonusClaimed: false,
      });
      setScreen('results');
      void refreshLeaderboard();
    },
    [getApiAuthHeaders, refreshLeaderboard],
  );

  const handleTaxiTripComplete = useCallback(
    async (summary: TaxiTripSummary) => {
      const curProfile = profileRef.current;
      const tripId = `taxi_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let coinsAwarded = Math.min(4800, Math.max(80, summary.totalTaka));
      let xpAwarded = Math.min(600, Math.max(60, Math.round(coinsAwarded * 0.45)));

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        const res = await fetch(`${apiBase}/v1/races/validate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            raceId: tripId,
            trackId: activeRaceRef.current.trackId,
            vehicleId: summary.vehicleId,
            mode: 'taxi',
            position: 1,
            totalRacers: 1,
            finishTimeMs: Math.max(1000, Math.round(summary.tripTimeMs || 10000)),
            bestLapMs: 0,
            checkpoints: 1,
            taxiFareCoins: summary.totalTaka,
          }),
        });
        if (res.ok) {
          const validated = (await res.json()) as {
            coinsAwarded: number;
            xpAwarded: number;
          };
          coinsAwarded = validated.coinsAwarded;
          xpAwarded = validated.xpAwarded;
        }
      } catch {
        // Offline fallback keeps bounded fare calculation
      }

      const nextXp = curProfile.xp + xpAwarded;
      const updatedProfile: UserProfile = {
        ...curProfile,
        coins: curProfile.coins + coinsAwarded,
        xp: nextXp,
        level: computeLevelState(nextXp).level,
        totalRaces: curProfile.totalRaces + 1,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updatedProfile);

      const newHistoryRow: RaceResultEntry = {
        raceId: tripId,
        uid: updatedProfile.uid,
        username: updatedProfile.username,
        vehicleId: summary.vehicleId,
        trackId: activeRaceRef.current.trackId,
        mode: 'taxi',
        position: 1,
        finishTimeMs: Math.max(1000, Math.round(summary.tripTimeMs)),
        bestLapMs: 0,
        checkpoints: 1,
        xpAwarded,
        coinsAwarded,
        createdAt: new Date().toISOString(),
      };
      setRaceHistory((prev) => [newHistoryRow, ...prev].slice(0, 15));

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        try {
          await recordRaceResultFirestore({
            raceId: tripId,
            roomId: 'dhaka_taxi',
            uid: fbUser.uid,
            username: updatedProfile.username,
            vehicleId: summary.vehicleId,
            trackId: activeRaceRef.current.trackId,
            mode: 'taxi',
            playerCount: 1,
            position: 1,
            finishTimeMs: Math.max(1000, Math.round(summary.tripTimeMs || 10000)),
            bestLapMs: 0,
            checkpoints: 1,
            xpAwarded,
            coinsAwarded,
            updatedProfile,
          });
        } catch {
          // Non-fatal offline/quota fallback
        }
      }

      showToast(
        `Fare Collected: +৳ ${coinsAwarded.toLocaleString()} · Wallet: ৳ ${updatedProfile.coins.toLocaleString()}`,
      );
    },
    [getApiAuthHeaders, showToast],
  );

  const handleTaxiTripCompleteRef = useRef(handleTaxiTripComplete);
  handleTaxiTripCompleteRef.current = handleTaxiTripComplete;

  const saveCurrentMetroWorld = useCallback(() => {
    const snap = engineRef.current?.exportSaveSnapshot();
    if (!snap) return;
    setMetroSave(snap);
    try {
      localStorage.setItem(STORAGE_METRO_SAVE_KEY, JSON.stringify(snap));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const handleOpenWorldTaxiTripComplete = useCallback(
    async (evt: TaxiLifeCompletionEvent) => {
      const curProfile = profileRef.current;
      let coinsAwarded = Math.min(4800, evt.fareEarned + evt.tipEarned);
      let xpAwarded = Math.min(800, evt.xpEarned);

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        const res = await fetch(`${apiBase}/v1/taxi/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': evt.tripId,
            ...headers,
          },
          body: JSON.stringify({
            tripId: evt.tripId,
            vehicleId: evt.vehicleId,
            distanceMeters: Math.max(50, Math.round(evt.distanceMeters)),
            rating: evt.rating,
            pickupName: evt.pickupName,
            destinationName: evt.destinationName,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            coinsAwarded: number;
            xpAwarded: number;
          };
          coinsAwarded = data.coinsAwarded;
          xpAwarded = data.xpAwarded;
        }
      } catch {
        // Offline fallback preserves bounded payout
      }

      const nextXp = curProfile.xp + xpAwarded;
      const updatedProfile: UserProfile = {
        ...curProfile,
        coins: curProfile.coins + coinsAwarded,
        xp: nextXp,
        level: computeLevelState(nextXp).level,
        totalRaces: curProfile.totalRaces + 1,
        updatedAt: new Date().toISOString(),
      };
      setProfile(updatedProfile);
      saveCurrentMetroWorld();

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        void syncBoundedProgressionFirestore(fbUser.uid, updatedProfile);
      }

      showToast(
        `Trip Completed (${evt.rating.toFixed(1)}★): +৳ ${coinsAwarded.toLocaleString()} · +${xpAwarded} XP`,
      );
    },
    [getApiAuthHeaders, saveCurrentMetroWorld, showToast],
  );

  const handleOpenWorldTaxiRef = useRef(handleOpenWorldTaxiTripComplete);
  handleOpenWorldTaxiRef.current = handleOpenWorldTaxiTripComplete;

  // Periodic local auto-save during Open-World Life sessions
  useEffect(() => {
    if (
      screen !== 'racing' ||
      (activeRaceConfig.mode !== 'open_world' && activeRaceConfig.mode !== 'police_chase')
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      saveCurrentMetroWorld();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [activeRaceConfig.mode, saveCurrentMetroWorld, screen]);

  // Mount Three.js + Rapier engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new StreetRacingEngine(
      mount,
      {
        onTelemetry: (snap) => setTelemetry(snap),
        onRaceFinish: (payload) => {
          void handleRaceFinish(payload);
        },
        onPauseToggle: () => {
          setTelemetry((prev) => {
            const nextPaused = prev.status !== 'paused';
            engine.setPaused(nextPaused);
            if (nextPaused) {
              const snap = engine.exportSaveSnapshot();
              if (snap) {
                setMetroSave(snap);
                try {
                  localStorage.setItem(STORAGE_METRO_SAVE_KEY, JSON.stringify(snap));
                } catch {
                  // ignore quota errors
                }
              }
            }
            return { ...prev, status: nextPaused ? 'paused' : 'racing' };
          });
        },
        onCameraModeChange: (mode) => setCameraMode(mode),
        onMultiplayerInput: (input) => {
          mpClientRef.current?.sendVehicleInput(input);
        },
        onOpenWorldMapToggle: () => {
          setShowInGameWorldMap((prev) => {
            const next = !prev;
            engine.setPaused(next);
            return next;
          });
        },
        onOpenWorldDiscovery: (loc, bonus) => {
          setProfile((prev) => ({ ...prev, coins: prev.coins + bonus }));
          showToast(`Discovered ${loc.name}! +৳ ${bonus}`);
        },
        onTaxiTripComplete: (summary) => {
          void handleTaxiTripCompleteRef.current(summary);
        },
        onOpenWorldTaxiTripComplete: (evt) => {
          void handleOpenWorldTaxiRef.current(evt);
        },
        onLifeInteractionToast: (msg) => showToast(msg),
        onPhoneToggle: () => setPhoneOpen((prev) => !prev),
      },
      settings.graphicsPreset,
    );

    engine.setAudioMuted(settings.audioMuted);
    engine.setSteeringSensitivity(settings.steeringSensitivity);
    engine.setTiltSteeringEnabled(settings.tiltSteering);
    engine.setCameraMode(settings.cameraMode);
    engine.setNavigationSettings({
      routeMode: settings.routePreference ?? 'fastest',
      voiceEnabled: settings.voiceGuidanceEnabled ?? true,
      voiceVolume: settings.voiceGuidanceVolume ?? 0.8,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally mounted once for WebGL context continuity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync Showcase car whenever preview car / paint / garage screen changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (screen === 'racing' || screen === 'loading' || screen === 'results') return;

    const car =
      VEHICLE_CATALOG.find((v) => v.vehicleId === previewVehicleId) ?? selectedCatalogCar;
    const owned = garage.find((g) => g.vehicleId === car.vehicleId);
    const paint = owned?.paint ?? { ...DEFAULT_PAINT, bodyColor: car.defaultColor };
    engine.showShowcase(car, paint, screen === 'garage');
  }, [garage, previewVehicleId, screen, selectedCatalogCar]);

  // Apply Settings updates to engine & localStorage
  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      const engine = engineRef.current;
      if (engine) {
        if (patch.graphicsPreset) engine.setGraphicsPreset(patch.graphicsPreset);
        if (patch.audioMuted !== undefined) engine.setAudioMuted(patch.audioMuted);
        if (patch.steeringSensitivity !== undefined) {
          engine.setSteeringSensitivity(patch.steeringSensitivity);
        }
        if (patch.tiltSteering !== undefined) {
          engine.setTiltSteeringEnabled(patch.tiltSteering);
          if (patch.tiltSteering) {
            void engine.requestDeviceMotionPermission();
          }
        }
        if (patch.cameraMode) {
          engine.setCameraMode(patch.cameraMode);
          setCameraMode(patch.cameraMode);
        }
        if (
          patch.routePreference !== undefined ||
          patch.voiceGuidanceEnabled !== undefined ||
          patch.voiceGuidanceVolume !== undefined
        ) {
          engine.setNavigationSettings({
            routeMode: next.routePreference ?? 'fastest',
            voiceEnabled: next.voiceGuidanceEnabled ?? true,
            voiceVolume: next.voiceGuidanceVolume ?? 0.8,
          });
        }
      }
      return next;
    });
  }, []);

  // Launch Single Player / Location / Career / Time Trial race with progressive asset preload
  const launchRace = useCallback(
    async (params: {
      mode: RaceMode;
      trackId: string;
      aiDifficulty: AIDifficulty;
      opponents: number;
      laps: number;
      careerChallengeId?: string;
      dhakaZoneId?: DhakaZoneId;
      dhakaWeather?: DhakaWeatherPreset;
    }) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (settings.tiltSteering) {
        void engine.requestDeviceMotionPermission();
      }

      setActiveRaceConfig(params);
      setRaceResult(null);
      setScreen('loading');
      setLoadingProgress({ pct: 10, label: 'Loading circuit geometry & shaders...' });

      const trackMeta = TRACK_CATALOG.find((t) => t.trackId === params.trackId);
      const saved: LastSavedSession = {
        kind: 'race',
        label: trackMeta ? `${trackMeta.name}` : params.trackId,
        raceConfig: params,
      };
      setLastSession(saved);
      try {
        localStorage.setItem(STORAGE_LAST_SESSION_KEY, JSON.stringify(saved));
      } catch {
        // ignore storage quota errors
      }

      await preloadTrackAssets(params.trackId, (pct, label) => {
        setLoadingProgress({ pct, label });
      });

      const carRecord = selectedVehicleRecord;
      engine.startRace({
        mode: params.mode,
        trackId: params.trackId,
        playerVehicleId: carRecord.vehicleId,
        playerPaint: carRecord.paint,
        playerUpgrades: carRecord.upgrades,
        playerName: profileRef.current.username,
        aiDifficulty: params.aiDifficulty,
        opponentsCount: params.opponents,
        laps: params.laps,
        bestGhost:
          params.mode === 'time_trial' ? ghostsByTrack[params.trackId] ?? [] : undefined,
        localUid: profileRef.current.uid,
        dhakaZoneId: params.dhakaZoneId,
        dhakaWeather: params.dhakaWeather,
      });
      setScreen('racing');
    },
    [ghostsByTrack, selectedVehicleRecord, settings.tiltSteering],
  );

  // Instant Seamless 4-City Open World Free Roam / Life Simulator / Police Chase Launch
  const launchOpenWorld = useCallback(
    (params?: {
      startCityId?: OpenWorldCityId;
      weather?: OpenWorldWeatherMode;
      autoTimeCycle?: boolean;
      mode?: RaceMode;
      initialWantedLevel?: number;
      startOnFoot?: boolean;
      restoredSave?: SaveGameSnapshot | null;
      resetSave?: boolean;
    }) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (settings.tiltSteering) {
        void engine.requestDeviceMotionPermission();
      }
      const carRecord =
        garageRef.current.find((v) => v.selected) ?? garageRef.current[0];
      const weather = params?.restoredSave?.weather ?? params?.weather ?? openWorldWeather;
      const autoCycle = params?.autoTimeCycle ?? openWorldAutoTime;
      const startCityId =
        params?.restoredSave?.activeCityId ?? params?.startCityId ?? 'metro_city';
      const worldMode: RaceMode = params?.mode ?? 'open_world';
      setOpenWorldWeather(weather);
      setOpenWorldAutoTime(autoCycle);
      setShowInGameWorldMap(false);
      setPhoneOpen(false);
      if (params?.resetSave) {
        setMetroSave(null);
        try {
          localStorage.removeItem(STORAGE_METRO_SAVE_KEY);
        } catch {
          // ignore
        }
      }
      setActiveRaceConfig({
        mode: worldMode,
        trackId: 'city_night',
        aiDifficulty: 'normal',
        opponents: 0,
        laps: 1,
      });

      const saved: LastSavedSession = {
        kind: 'open_world',
        label: worldMode === 'police_chase' ? 'Police Pursuit' : 'Metro City Life & Taxi',
        openWorldCityId: startCityId,
        openWorldWeather: weather,
      };
      setLastSession(saved);
      try {
        localStorage.setItem(STORAGE_LAST_SESSION_KEY, JSON.stringify(saved));
      } catch {
        // ignore storage quota errors
      }

      engine.startOpenWorld({
        playerVehicleId: carRecord.vehicleId,
        playerPaint: carRecord.paint,
        playerUpgrades: carRecord.upgrades,
        playerName: profileRef.current.username,
        localUid: profileRef.current.uid,
        startCityId,
        weather,
        autoTimeCycle: autoCycle,
        mode: worldMode,
        initialWantedLevel: params?.initialWantedLevel,
        startOnFoot: params?.startOnFoot,
        restoredSave: params?.resetSave ? null : params?.restoredSave,
      });
      engine.setNavigationSettings({
        routeMode: settings.routePreference ?? 'fastest',
        voiceEnabled: settings.voiceGuidanceEnabled ?? true,
        voiceVolume: settings.voiceGuidanceVolume ?? 0.8,
      });
      setScreen('racing');
    },
    [
      openWorldAutoTime,
      openWorldWeather,
      settings.routePreference,
      settings.tiltSteering,
      settings.voiceGuidanceEnabled,
      settings.voiceGuidanceVolume,
    ],
  );

  // Initialize / Connect Multiplayer Socket.IO client when entering Multiplayer screen
  const ensureMultiplayerConnected = useCallback(async () => {
    if (!mpClientRef.current) {
      mpClientRef.current = new MultiplayerClient({
        onStatusChange: (status) => setMpStatus(status),
        onRoomUpdated: (room) => {
          setMpRoom(room);
          if (room) setMpSearchingTrack(null);
        },
        onCountdown: () => {
          setMpError(null);
        },
        onRaceStarted: async (_roomId, trackId) => {
          const room = mpRoomRef.current;
          const engine = engineRef.current;
          if (!room || !engine) return;

          setActiveRaceConfig({
            mode: room.isPrivate ? 'private_room' : 'multiplayer',
            trackId,
            aiDifficulty: 'normal',
            opponents: Math.max(0, room.players.length - 1),
            laps: 3,
          });
          setScreen('loading');
          await preloadTrackAssets(trackId, (pct, label) => {
            setLoadingProgress({ pct, label });
          });

          const carRecord =
            garageRef.current.find((v) => v.selected) ?? garageRef.current[0];
          engine.startRace({
            mode: room.isPrivate ? 'private_room' : 'multiplayer',
            trackId,
            playerVehicleId: carRecord.vehicleId,
            playerPaint: carRecord.paint,
            playerUpgrades: carRecord.upgrades,
            playerName: profileRef.current.username,
            aiDifficulty: 'normal',
            opponentsCount: 0,
            laps: 3,
            multiplayerRoomPlayers: room.players.map((p) => ({
              uid: p.uid,
              username: p.username,
              vehicleId: p.vehicleId,
              paintColor: p.paintColor,
            })),
            localUid: profileRef.current.uid,
          });
          setScreen('racing');
        },
        onRaceState: (state) => {
          engineRef.current?.applyMultiplayerSnapshot({
            elapsedMs: state.elapsedMs,
            cars: state.cars,
          });
        },
        onRaceFinished: (res) => {
          const myRes = res.results.find((r) => r.uid === profileRef.current.uid);
          const standings = res.results.map((r) => ({
            id: r.uid,
            label: r.username,
            vehicleId: r.vehicleId,
            isPlayer: r.uid === profileRef.current.uid,
            position: r.position,
            finishTimeMs: r.finishTimeMs,
            bestLapMs: 0,
            lap: 3,
            finished: true,
          }));
          if (myRes) {
            setProfile((prev) => ({
              ...prev,
              coins: prev.coins + myRes.coinsAwarded,
              xp: prev.xp + myRes.xpAwarded,
              level: computeLevelState(prev.xp + myRes.xpAwarded).level,
              totalRaces: prev.totalRaces + 1,
              totalWins: prev.totalWins + (myRes.position === 1 ? 1 : 0),
            }));
          }
          setRaceResult({
            standings,
            coinsAwarded: myRes?.coinsAwarded ?? 150,
            xpAwarded: myRes?.xpAwarded ?? 100,
            bonusClaimed: false,
          });
          setScreen('results');
        },
        onError: (msg) => setMpError(msg),
      });
    }

    const fbUser = firebaseUserRef.current;
    const idToken = fbUser ? await fbUser.getIdToken() : undefined;
    await mpClientRef.current.connectAndAuthenticate({
      idToken,
      guestUid: fbUser ? undefined : guestUid,
      username: profileRef.current.username,
    });
  }, [guestUid]);

  const openMultiplayerPaddock = useCallback(() => {
    setMpError(null);
    setScreen('multiplayer');
    void ensureMultiplayerConnected();
  }, [ensureMultiplayerConnected]);

  // Garage actions
  const handleEquipVehicle = useCallback(
    async (vehicleId: string) => {
      const prevGarage = garageRef.current;
      const nextGarage = prevGarage.map((v) => ({
        ...v,
        selected: v.vehicleId === vehicleId,
      }));
      setGarage(nextGarage);
      setPreviewVehicleId(vehicleId);

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        await fetch(`${apiBase}/v1/garage/select`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ vehicleId }),
        });
      } catch {
        // ignore offline REST sync error
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        for (const car of nextGarage) {
          void saveVehicleInFirestore(fbUser.uid, car, false);
        }
      }
      showToast('Active vehicle updated');
    },
    [getApiAuthHeaders, showToast],
  );

  const handleBuyVehicle = useCallback(
    async (vehicleId: string) => {
      const cat = VEHICLE_CATALOG.find((v) => v.vehicleId === vehicleId);
      if (!cat) return;
      if (profile.coins < cat.priceCoins || profile.level < cat.unlockLevel) {
        showToast('Insufficient credits or driver level');
        return;
      }

      const newRecord: OwnedVehicleRecord = {
        vehicleId: cat.vehicleId,
        owned: true,
        selected: true,
        upgrades: { ...DEFAULT_UPGRADES },
        paint: { ...DEFAULT_PAINT, bodyColor: cat.defaultColor },
        acquiredAt: new Date().toISOString(),
      };
      const updatedProfile: UserProfile = {
        ...profile,
        coins: profile.coins - cat.priceCoins,
      };
      const prevGarage = garageRef.current;
      const nextGarage = [
        ...prevGarage.map((v) => ({ ...v, selected: false })),
        newRecord,
      ];

      setProfile(updatedProfile);
      setGarage(nextGarage);
      setPreviewVehicleId(cat.vehicleId);

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        await fetch(`${apiBase}/v1/garage/buy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ vehicleId }),
        });
      } catch {
        // ignore offline REST error
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        await saveVehicleInFirestore(fbUser.uid, newRecord, true);
        for (const old of prevGarage) {
          if (old.selected) {
            void saveVehicleInFirestore(fbUser.uid, { ...old, selected: false }, false);
          }
        }
        await syncBoundedProgressionFirestore(fbUser.uid, updatedProfile);
      }
      showToast(
        `Unlocked ${
          cat.manufacturer === cat.model ? cat.model : `${cat.manufacturer} ${cat.model}`
        }!`,
      );
    },
    [getApiAuthHeaders, profile, showToast],
  );

  const handleUpdatePaint = useCallback(
    (vehicleId: string, paint: VehiclePaintConfig) => {
      setGarage((prev) => {
        const next = prev.map((v) => (v.vehicleId === vehicleId ? { ...v, paint } : v));
        const target = next.find((v) => v.vehicleId === vehicleId);
        const fbUser = firebaseUserRef.current;
        if (target && fbUser?.emailVerified) {
          void saveVehicleInFirestore(fbUser.uid, target, false);
        }
        return next;
      });
    },
    [],
  );

  const handleUpgradePart = useCallback(
    async (vehicleId: string, part: keyof VehicleUpgrades) => {
      const target = garageRef.current.find((v) => v.vehicleId === vehicleId);
      if (!target) return;
      const currentLvl = target.upgrades[part] ?? 0;
      if (currentLvl >= 5) return;
      const cost = getUpgradeCost(currentLvl);
      if (profile.coins < cost) {
        showToast(`Need ${cost} CR for upgrade`);
        return;
      }

      const updatedVehicle: OwnedVehicleRecord = {
        ...target,
        upgrades: { ...target.upgrades, [part]: currentLvl + 1 },
      };
      const updatedProfile: UserProfile = {
        ...profile,
        coins: profile.coins - cost,
      };
      setProfile(updatedProfile);
      setGarage((prev) =>
        prev.map((v) => (v.vehicleId === vehicleId ? updatedVehicle : v)),
      );

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        await fetch(`${apiBase}/v1/garage/upgrade`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ vehicleId, part }),
        });
      } catch {
        // ignore offline REST error
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        await saveVehicleInFirestore(fbUser.uid, updatedVehicle, false);
        await syncBoundedProgressionFirestore(fbUser.uid, updatedProfile);
      }
      showToast('Performance upgrade installed');
    },
    [getApiAuthHeaders, profile, showToast],
  );

  const handleSellVehicle = useCallback(
    async (vehicleId: string) => {
      if (vehicleId === 'sr_apex_gt') {
        showToast('Starter vehicle cannot be sold');
        return;
      }
      const curGarage = garageRef.current;
      if (curGarage.length <= 1) {
        showToast('Keep at least one racing machine in your garage');
        return;
      }
      const cat = VEHICLE_CATALOG.find((v) => v.vehicleId === vehicleId);
      const target = curGarage.find((v) => v.vehicleId === vehicleId);
      if (!cat || !target) return;

      const refund = Math.max(150, Math.round(cat.priceCoins * 0.6));
      const remaining = curGarage.filter((v) => v.vehicleId !== vehicleId);
      const nextFallbackId =
        remaining.find((v) => v.selected)?.vehicleId ?? remaining[0].vehicleId;
      const nextGarage = remaining.map((v) => ({
        ...v,
        selected: v.vehicleId === nextFallbackId,
      }));
      const updatedProfile: UserProfile = {
        ...profileRef.current,
        coins: profileRef.current.coins + refund,
      };

      setGarage(nextGarage);
      setPreviewVehicleId(nextFallbackId);
      setProfile(updatedProfile);

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        await fetch(`${apiBase}/v1/garage/sell`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ vehicleId }),
        });
      } catch {
        // ignore offline REST error
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        await sellVehicleInFirestore(fbUser.uid, vehicleId);
        const equipped = nextGarage.find((v) => v.selected);
        if (equipped) {
          void saveVehicleInFirestore(fbUser.uid, equipped, false);
        }
        await syncBoundedProgressionFirestore(fbUser.uid, updatedProfile);
      }
      showToast(`Sold ${cat.model} for +${refund} CR`);
    },
    [getApiAuthHeaders, showToast],
  );

  const handlePurchaseBundle = useCallback(
    async (bundleId: string) => {
      const bundle = STORE_BUNDLES.find((b) => b.bundleId === bundleId);
      if (!bundle) return;
      const curProfile = profileRef.current;
      if (curProfile.coins < bundle.priceCoins) {
        showToast(`Need ${bundle.priceCoins} CR for ${bundle.title}`);
        return;
      }

      let nextCoins = curProfile.coins - bundle.priceCoins + (bundle.bonusCoins ?? 0);
      const nextProfile: UserProfile = {
        ...curProfile,
        coins: nextCoins,
        vipPass: curProfile.vipPass || bundle.kind === 'vip_pass',
        seasonPass: curProfile.seasonPass || bundle.kind === 'season_pass',
      };

      let unlockedRecord: OwnedVehicleRecord | null = null;
      if (bundle.vehicleId && !garageRef.current.some((v) => v.vehicleId === bundle.vehicleId)) {
        const cat = VEHICLE_CATALOG.find((v) => v.vehicleId === bundle.vehicleId);
        if (cat) {
          unlockedRecord = {
            vehicleId: cat.vehicleId,
            owned: true,
            selected: false,
            upgrades: { ...DEFAULT_UPGRADES },
            paint: { ...DEFAULT_PAINT, bodyColor: cat.defaultColor },
            acquiredAt: new Date().toISOString(),
          };
          setGarage((prev) => [...prev, unlockedRecord!]);
        }
      }

      setProfile(nextProfile);

      try {
        const headers = await getApiAuthHeaders();
        const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
        const res = await fetch(`${apiBase}/v1/store/purchase`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({ bundleId }),
        });
        if (res.ok) {
          const data = (await res.json()) as { coins: number };
          nextCoins = data.coins;
        }
      } catch {
        // offline fallback keeps local bounded state
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        if (unlockedRecord) {
          await saveVehicleInFirestore(fbUser.uid, unlockedRecord, true);
        }
        await syncBoundedProgressionFirestore(fbUser.uid, { ...nextProfile, coins: nextCoins });
      }
      showToast(`${bundle.title} Activated!`);
    },
    [getApiAuthHeaders, showToast],
  );

  const handleClaimMission = useCallback(
    async (missionId: string) => {
      const mission = MISSIONS_CATALOG.find((m) => m.missionId === missionId);
      if (!mission) return;
      const curProfile = profileRef.current;
      const claimed = curProfile.claimedMissionIds ?? [];
      if (claimed.includes(missionId)) return;

      const currentVal =
        mission.metric === 'races'
          ? curProfile.totalRaces
          : mission.metric === 'wins'
            ? curProfile.totalWins
            : mission.metric === 'vehicles'
              ? garageRef.current.length
              : curProfile.level;
      if (currentVal < mission.targetValue) return;

      const nextXp = curProfile.xp + mission.rewardXp;
      const updatedProfile: UserProfile = {
        ...curProfile,
        coins: curProfile.coins + mission.rewardCoins,
        xp: nextXp,
        level: computeLevelState(nextXp).level,
        claimedMissionIds: [...claimed, missionId],
      };
      setProfile(updatedProfile);

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        await syncBoundedProgressionFirestore(fbUser.uid, updatedProfile);
      }
      showToast(`Mission Reward: +${mission.rewardCoins} CR & +${mission.rewardXp} XP`);
    },
    [showToast],
  );

  // Rewarded Ad Flow (Native Capacitor AdMob on Android, safe Sponsor Spot Modal on Web)
  const completeRewardedAdClaim = useCallback(
    async (
      session: AdPrepareResponse,
      transactionId: string,
      origin: 'events' | 'result',
    ) => {
      const headers = await getApiAuthHeaders();
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
      const res = await fetch(`${apiBase}/v1/rewards/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': transactionId,
          ...headers,
        },
        body: JSON.stringify({
          rewardType: 'ad_bonus',
          sessionId: session.sessionId,
          nonce: session.nonce,
          transactionId,
        }),
      });
      if (!res.ok) {
        showToast('Reward claim could not be verified');
        return;
      }
      const data = (await res.json()) as { coinsAwarded: number };
      const updatedProfile: UserProfile = {
        ...profileRef.current,
        coins: profileRef.current.coins + data.coinsAwarded,
      };
      setProfile(updatedProfile);

      if (origin === 'result') {
        setRaceResult((prev) =>
          prev
            ? {
                ...prev,
                coinsAwarded: prev.coinsAwarded + data.coinsAwarded,
                bonusClaimed: true,
              }
            : prev,
        );
      }

      const fbUser = firebaseUserRef.current;
      if (fbUser?.emailVerified) {
        void recordRewardClaimFirestore({
          uid: fbUser.uid,
          claimId: transactionId,
          rewardType: 'ad_bonus',
          amountCoins: data.coinsAwarded,
          nonce: session.nonce,
          source: 'ad_reward',
          updatedProfile,
        });
      }
      showToast(`+${data.coinsAwarded} Sponsor Credits Awarded!`);
    },
    [getApiAuthHeaders, showToast],
  );

  const startRewardedAdFlow = useCallback(
    async (origin: 'events' | 'result') => {
      if (screen === 'racing') return; // Never show ads during active race
      const headers = await getApiAuthHeaders();
      const session = await adsService.prepareRewardedSession(headers);
      if (!session) {
        showToast('Daily sponsor ad cap reached — keep racing!');
        return;
      }

      if (adsService.isAndroidNative()) {
        const nativeRes = await adsService.showNativeAndroidRewarded(session);
        if (nativeRes?.completed) {
          await completeRewardedAdClaim(session, nativeRes.transactionId, origin);
        } else {
          showToast(nativeRes?.error || 'Ad unavailable right now');
        }
        return;
      }

      // Web Sponsor Ad Preview Modal (5s timer)
      setAdClaimOrigin(origin);
      setActiveAdSession(session);
      setAdCountdownSec(5);
    },
    [completeRewardedAdClaim, getApiAuthHeaders, screen, showToast],
  );

  useEffect(() => {
    if (!activeAdSession || adCountdownSec <= 0) return;
    const timer = window.setTimeout(() => {
      setAdCountdownSec((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [activeAdSession, adCountdownSec]);

  // Daily Check-in Reward
  const handleClaimDailyReward = useCallback(async () => {
    const today = new Date().toISOString().slice(0, 10);
    if (dailyReward?.lastClaimDate === today) return;

    const streak = (dailyReward?.currentStreak ?? 0) + 1;
    const rewardAmount = DAILY_REWARD_LADDER[(streak - 1) % DAILY_REWARD_LADDER.length];
    const txId = `daily_${profile.uid}_${today}`;

    try {
      const headers = await getApiAuthHeaders();
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
      await fetch(`${apiBase}/v1/rewards/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': txId,
          ...headers,
        },
        body: JSON.stringify({
          rewardType: 'daily',
          transactionId: txId,
        }),
      });
    } catch {
      // ignore offline error
    }

    const updatedProfile: UserProfile = {
      ...profile,
      coins: profile.coins + rewardAmount,
    };
    setProfile(updatedProfile);
    setDailyReward({
      uid: profile.uid,
      lastClaimDate: today,
      currentStreak: streak,
      updatedAt: new Date().toISOString(),
    });

    const fbUser = firebaseUserRef.current;
    if (fbUser?.emailVerified) {
      await updateDailyRewardFirestore(fbUser.uid, today, streak);
      await recordRewardClaimFirestore({
        uid: fbUser.uid,
        claimId: txId,
        rewardType: 'daily',
        amountCoins: rewardAmount,
        source: 'daily_reward',
        updatedProfile,
      });
    }
    showToast(`Day ${streak} Bonus Claimed: +${rewardAmount} CR!`);
  }, [dailyReward, getApiAuthHeaders, profile, showToast]);

  const levelState = computeLevelState(profile.xp);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#070a12] text-white select-none">
      {/* Persistent Three.js + Rapier WebGL Viewport */}
      <div ref={canvasMountRef} className="fixed inset-0 h-dvh w-screen" />

      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Toast Feedback Banner */}
      {toastMessage && (
        <div className="pointer-events-none fixed left-1/2 top-5 z-50 -translate-x-1/2 rounded-xl border border-cyan-500/50 bg-[#080c15] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-2xl">
          {toastMessage}
        </div>
      )}

      {/* MAIN MENU OVERLAY (Over Live 3D Dhaka City Taxi Showcase) */}
      {screen === 'menu' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:p-6">
          {/* Top Bar: Brand Identity + Live Driver Status */}
          <div className="pointer-events-auto flex flex-wrap items-start justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/35 bg-[#080c15]/95 px-3.5 py-2 shadow-2xl sm:gap-3.5 sm:px-5 sm:py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 font-display text-xs font-black tracking-tight text-slate-950 sm:h-10 sm:w-10">
                TAXI
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-[0.1em] text-white sm:text-3xl sm:tracking-[0.12em]">
                  JAHID <span className="text-amber-400">CAR</span>
                </div>
                <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-emerald-400 sm:text-[10px] sm:tracking-[0.22em]">
                  Dhaka City Taxi · Pick Up &amp; Earn ৳
                </div>
              </div>
            </div>

            {/* Player Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('profile')}
                className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-[#080c15]/95 px-3 py-2 text-left hover:border-emerald-500/60 sm:gap-3 sm:px-4 sm:py-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 sm:h-9 sm:w-9">
                  <UserIcon className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white sm:gap-2">
                    <span className="max-w-[90px] truncate sm:max-w-none">{profile.username}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase text-emerald-300">
                      LV.{levelState.level}
                    </span>
                    {profile.vipPass && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        VIP
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800 sm:w-20">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-amber-400"
                        style={{ width: `${levelState.progressPercent}%` }}
                      />
                    </div>
                    <span className="font-mono-num tabular-nums text-[10px] text-slate-400">
                      {profile.xp.toLocaleString()} XP
                    </span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('garage')}
                className="rounded-xl border border-emerald-500/45 bg-[#080c15]/95 px-3 py-1.5 text-left hover:border-emerald-400 sm:px-4 sm:py-2"
              >
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-300">
                  Taxi Wallet · Upgrade
                </div>
                <div className="font-mono-num tabular-nums text-sm font-bold text-amber-400 sm:text-base">
                  ৳ {profile.coins.toLocaleString()}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('garage')}
                className="hidden items-center gap-2.5 rounded-xl border border-white/15 bg-[#080c15]/95 px-4 py-2 text-left hover:border-emerald-500/60 md:flex"
              >
                <Car className="h-4 w-4 text-amber-400" />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
                    Active Taxi
                  </div>
                  <div className="text-xs font-bold text-white">
                    {selectedCatalogCar.manufacturer === selectedCatalogCar.model
                      ? selectedCatalogCar.model
                      : `${selectedCatalogCar.manufacturer} ${selectedCatalogCar.model}`}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('settings')}
                className="rounded-xl border border-white/15 bg-[#080c15]/95 p-2.5 text-slate-300 hover:border-emerald-500/60 hover:text-white sm:p-3"
                title="Settings & Controls"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center-Right Taxi Upgrade & Fare Multiplier Card */}
          <div className="pointer-events-auto my-auto hidden flex-col items-end justify-center sm:flex">
            <button
              type="button"
              onClick={() => setScreen('garage')}
              className="max-w-xs rounded-2xl border border-emerald-500/40 bg-[#080c15]/95 p-4 text-left shadow-2xl transition hover:border-emerald-400"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                <span>Dhaka Taxi Upgrades</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 font-display text-lg font-bold text-white">
                Fare Multiplier ×{computeTaxiFareMultiplier(selectedVehicleRecord.upgrades, selectedCatalogCar).toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-slate-300">
                Earn ৳ picking up passengers in Dhaka, then upgrade Engine, Turbo &amp; Suspension in Garage.
              </div>
            </button>
          </div>

          {/* Bottom Command Deck */}
          <div className="pointer-events-auto flex max-h-[42dvh] flex-col gap-2 overflow-y-auto carbon-scroll rounded-2xl border border-emerald-500/25 bg-[#080c15]/95 p-2.5 shadow-2xl sm:max-h-none sm:gap-2.5 sm:overflow-visible sm:p-3.5">
            <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-2.5">
              {/* Primary Action Row */}
              <div className="flex items-center gap-2 overflow-x-auto carbon-scroll-x pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                <button
                  type="button"
                  onClick={() =>
                    launchOpenWorld({
                      startCityId: 'metro_city',
                      restoredSave: metroSave,
                      startOnFoot: true,
                    })
                  }
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 shadow-lg hover:from-cyan-300 hover:to-emerald-300 whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {metroSave ? 'Continue Metro City' : 'Play Metro City · Life & Taxi'}
                </button>

                {metroSave && (
                  <button
                    type="button"
                    onClick={() =>
                      launchOpenWorld({
                        startCityId: 'metro_city',
                        startOnFoot: true,
                        resetSave: true,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3.5 py-3 text-xs font-bold uppercase tracking-wider text-slate-200 hover:border-cyan-400 whitespace-nowrap"
                    title="Start fresh in Metro City"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-cyan-400" />
                    New Game
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void launchRace({
                      mode: 'taxi',
                      trackId: 'city_night',
                      aiDifficulty: 'normal',
                      opponents: 0,
                      laps: 1,
                      dhakaZoneId: 'banani',
                      dhakaWeather: 'daylight_wet',
                    })
                  }
                  className="flex items-center gap-2 rounded-xl border border-emerald-400/55 bg-emerald-500/20 px-4 py-3 font-display text-xs font-bold uppercase tracking-wider text-emerald-200 hover:bg-emerald-500/30 whitespace-nowrap"
                >
                  <Compass className="h-4 w-4 text-emerald-400" />
                  Dhaka City Taxi
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDhakaMapInitialView('racing_map');
                    setScreen('dhaka_map');
                  }}
                  className="flex items-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-950/40 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:border-emerald-400 whitespace-nowrap"
                >
                  <MapPin className="h-4 w-4 text-emerald-400" />
                  Dhaka Map
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('garage')}
                  className="flex items-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-3 text-xs font-bold uppercase tracking-wider text-amber-300 hover:bg-amber-500/25 whitespace-nowrap"
                >
                  <Wrench className="h-4 w-4 text-amber-400" />
                  Upgrade Car ({garage.length}/{VEHICLE_CATALOG.length})
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('open_world_map')}
                  className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Globe className="h-4 w-4 text-cyan-400" />
                  World Map
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('store')}
                  className="flex items-center gap-2 rounded-xl border border-orange-500/40 bg-orange-500/15 px-4 py-3 text-xs font-bold uppercase tracking-wider text-orange-300 hover:bg-orange-500/25 whitespace-nowrap"
                >
                  <ShoppingBag className="h-4 w-4 text-orange-400" />
                  Store &amp; Bonus
                </button>
              </div>

              {/* Secondary Mode & Paddock Row */}
              <div className="flex items-center gap-2 overflow-x-auto carbon-scroll-x pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {lastSession && (
                  <button
                    type="button"
                    onClick={() => {
                      if (lastSession.kind === 'open_world') {
                        launchOpenWorld({
                          startCityId: lastSession.openWorldCityId ?? 'metro_city',
                          weather: lastSession.openWorldWeather ?? 'clear',
                        });
                      } else if (lastSession.raceConfig) {
                        void launchRace(lastSession.raceConfig);
                      }
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Resume · {lastSession.label}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setScreen('single_player')}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Flag className="h-3.5 w-3.5 text-cyan-400" />
                  More Modes
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('career')}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Award className="h-3.5 w-3.5 text-orange-400" />
                  Career
                </button>

                <button
                  type="button"
                  onClick={openMultiplayerPaddock}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Globe className="h-3.5 w-3.5 text-cyan-400" />
                  Multiplayer
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('events')}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Gift className="h-3.5 w-3.5 text-orange-400" />
                  Daily Bonus
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void refreshLeaderboard();
                    setScreen('leaderboard');
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Trophy className="h-3.5 w-3.5 text-orange-400" />
                  Leaderboard
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('profile')}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500/60 whitespace-nowrap"
                >
                  <Shield className="h-3.5 w-3.5 text-emerald-400" />
                  Profile
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewVehicleId(selectedVehicleRecord.vehicleId);
                    engineRef.current?.showShowcase(
                      selectedCatalogCar,
                      selectedVehicleRecord.paint,
                      false,
                    );
                    showToast('Showcase camera reset');
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-transparent px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400 hover:bg-white/5 hover:text-white whitespace-nowrap"
                  title="Reset 3D Showcase Camera"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset View
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D INTERACTIVE GARAGE */}
      {screen === 'garage' && (
        <GaragePanel
          coins={profile.coins}
          playerLevel={levelState.level}
          garage={garage}
          previewVehicleId={previewVehicleId}
          onSelectPreviewVehicle={setPreviewVehicleId}
          onEquipVehicle={(id) => void handleEquipVehicle(id)}
          onBuyVehicle={(id) => void handleBuyVehicle(id)}
          onSellVehicle={(id) => void handleSellVehicle(id)}
          onUpdatePaint={handleUpdatePaint}
          onUpgradePart={(id, part) => void handleUpgradePart(id, part)}
          onClose={() => {
            setPreviewVehicleId(selectedVehicleRecord.vehicleId);
            setScreen('menu');
          }}
        />
      )}

      {/* STORE & VIP PASS MODAL */}
      {screen === 'store' && (
        <StoreMonetizationModal
          profile={profile}
          ownedVehicleIds={garage.map((v) => v.vehicleId)}
          onPurchaseBundle={(bundleId) => void handlePurchaseBundle(bundleId)}
          onWatchRewardedAd={() => void startRewardedAdFlow('events')}
          onEnterSponsoredEvent={(trackId) =>
            void launchRace({
              mode: 'street_race',
              trackId,
              aiDifficulty: 'normal',
              opponents: 4,
              laps: 3,
            })
          }
          onClose={() => setScreen('menu')}
        />
      )}

      {/* SINGLE PLAYER / CAREER / TIME TRIAL MODAL */}
      {(screen === 'single_player' || screen === 'career' || screen === 'time_trial') && (
        <SinglePlayerModal
          initialTab={
            screen === 'career'
              ? 'career'
              : screen === 'time_trial'
                ? 'time_trial'
                : 'quick_race'
          }
          playerLevel={levelState.level}
          completedCareerIds={profile.completedCareerIds ?? []}
          bestLapByTrack={profile.bestLapByTrack ?? {}}
          onOpenDhakaMap={() => setScreen('dhaka_map')}
          onStartFreeRoam={() => launchOpenWorld({ startCityId: 'metro_city' })}
          onStartPoliceChase={() =>
            launchOpenWorld({
              startCityId: 'metro_city',
              weather: 'night',
              mode: 'police_chase',
              initialWantedLevel: 2,
            })
          }
          onStartRace={(params) => void launchRace(params)}
          onClose={() => setScreen('menu')}
        />
      )}

      {/* DHAKA CITY OPEN-WORLD LOCATION RACING MAP */}
      {screen === 'dhaka_map' && (
        <DhakaMapModal
          initialZoneId={activeRaceConfig.dhakaZoneId ?? 'banani'}
          initialViewMode={dhakaMapInitialView}
          bestLapByTrack={profile.bestLapByTrack ?? {}}
          onStartLocationRace={(params) => void launchRace(params)}
          onClose={() => setScreen('menu')}
        />
      )}

      {/* FOUR-CITY CONNECTED OPEN WORLD MAP */}
      {(screen === 'open_world_map' || (screen === 'racing' && showInGameWorldMap)) && (
        <OpenWorldMapModal
          inSession={screen === 'racing' && (activeRaceConfig.mode === 'open_world' || activeRaceConfig.mode === 'police_chase')}
          playerX={telemetry.playerX}
          playerZ={telemetry.playerZ}
          playerHeading={telemetry.playerHeading}
          activeWaypointId={
            telemetry.openWorld?.activeWaypointId ?? openWorldWaypointId
          }
          activeBooking={telemetry.openWorld?.life?.activeBooking ?? null}
          navigation={telemetry.openWorld?.life?.navigation ?? null}
          navigationRoutePoints={
            telemetry.openWorld?.life?.navigationRoutePoints ?? []
          }
          routeMode={settings.routePreference ?? 'fastest'}
          onChangeRouteMode={(mode) =>
            handleUpdateSettings({ routePreference: mode })
          }
          weather={telemetry.openWorld?.weather ?? openWorldWeather}
          autoTimeCycle={telemetry.openWorld?.autoTimeCycle ?? openWorldAutoTime}
          onSelectWeather={(w) => {
            setOpenWorldWeather(w);
            engineRef.current?.setOpenWorldWeather(w);
          }}
          onToggleAutoTime={(enabled) => {
            setOpenWorldAutoTime(enabled);
            engineRef.current?.setOpenWorldAutoTime(enabled);
          }}
          onSetWaypoint={(locId) => {
            setOpenWorldWaypointId(locId);
            engineRef.current?.setOpenWorldWaypoint(locId);
          }}
          onFastTravel={(x, z) => {
            engineRef.current?.teleportOpenWorld(x, z);
            setShowInGameWorldMap(false);
            engineRef.current?.setPaused(false);
            showToast('Fast traveled');
          }}
          onLaunchOpenWorld={(opts) => launchOpenWorld(opts)}
          onLaunchActivityRace={(trackId) => {
            setShowInGameWorldMap(false);
            void launchRace({
              mode: 'street_race',
              trackId,
              aiDifficulty: 'normal',
              opponents: 4,
              laps: 3,
            });
          }}
          onOpenDhakaRealView={() => {
            setShowInGameWorldMap(false);
            engineRef.current?.setPaused(false);
            setDhakaMapInitialView('street_view');
            setScreen('dhaka_map');
          }}
          onClose={() => {
            if (screen === 'racing') {
              setShowInGameWorldMap(false);
              engineRef.current?.setPaused(false);
            } else {
              setScreen('menu');
            }
          }}
        />
      )}

      {/* MULTIPLAYER PADDOCK MODAL */}
      {screen === 'multiplayer' && (
        <MultiplayerModal
          connectionStatus={mpStatus}
          currentRoom={mpRoom}
          localUid={profile.uid}
          playerLevel={levelState.level}
          searchingTrack={mpSearchingTrack}
          errorMsg={mpError}
          onQuickMatch={(trackId) => {
            setMpError(null);
            setMpSearchingTrack(trackId);
            mpClientRef.current?.joinMatchmaking(
              trackId,
              selectedVehicleRecord.vehicleId,
              selectedVehicleRecord.paint.bodyColor,
            );
          }}
          onCancelMatchmaking={() => {
            mpClientRef.current?.leaveMatchmaking();
            setMpSearchingTrack(null);
          }}
          onCreatePrivateRoom={async (trackId) => {
            setMpError(null);
            const res = await mpClientRef.current?.createRoom({
              trackId,
              vehicleId: selectedVehicleRecord.vehicleId,
              paintColor: selectedVehicleRecord.paint.bodyColor,
              isPrivate: true,
            });
            if (res && !res.ok) setMpError(res.error || 'Could not create room');
            if (res?.room) setMpRoom(res.room);
          }}
          onJoinRoomCode={async (code) => {
            setMpError(null);
            const res = await mpClientRef.current?.joinRoom({
              roomCode: code,
              vehicleId: selectedVehicleRecord.vehicleId,
              paintColor: selectedVehicleRecord.paint.bodyColor,
            });
            if (res && !res.ok) setMpError(res.error || 'Room not found');
            if (res?.room) setMpRoom(res.room);
          }}
          onJoinTournament={(trackId, entryCoins, title) => {
            if (profile.coins < entryCoins) {
              showToast(`Need ${entryCoins} CR entry fee for ${title}`);
              return;
            }
            if (entryCoins > 0) {
              setProfile((prev) => ({ ...prev, coins: prev.coins - entryCoins }));
            }
            showToast(`Entered ${title} · Matching racers...`);
            setMpError(null);
            setMpSearchingTrack(trackId);
            mpClientRef.current?.joinMatchmaking(
              trackId,
              selectedVehicleRecord.vehicleId,
              selectedVehicleRecord.paint.bodyColor,
            );
          }}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onStartRace={() => mpClientRef.current?.startRoomRace()}
          onLeaveRoom={() => {
            mpClientRef.current?.leaveRoom();
            setMpRoom(null);
          }}
          onClose={() => {
            mpClientRef.current?.leaveMatchmaking();
            setMpSearchingTrack(null);
            setScreen('menu');
          }}
        />
      )}

      {/* EVENTS, MISSIONS & LEADERBOARD MODAL */}
      {(screen === 'events' || screen === 'leaderboard') && (
        <EventsLeaderboardModal
          initialTab={screen === 'leaderboard' ? 'leaderboard' : 'events'}
          profile={profile}
          ownedCount={garage.length}
          dailyReward={dailyReward}
          leaderboard={leaderboard}
          onClaimDaily={() => void handleClaimDailyReward()}
          onClaimMission={(missionId) => void handleClaimMission(missionId)}
          onWatchRewardedAd={() => void startRewardedAdFlow('events')}
          onPlayEventTrack={(trackId) =>
            void launchRace({
              mode: 'street_race',
              trackId,
              aiDifficulty: 'normal',
              opponents: 4,
              laps: 3,
            })
          }
          onClose={() => setScreen('menu')}
        />
      )}

      {/* PROFILE & SETTINGS MODAL */}
      {(screen === 'profile' || screen === 'settings') && (
        <ProfileSettingsModal
          initialTab={screen === 'settings' ? 'settings' : 'profile'}
          profile={profile}
          isGuest={!firebaseUser}
          raceHistory={raceHistory}
          settings={settings}
          authError={authError}
          onGoogleSignIn={async () => {
            setAuthError(null);
            try {
              await signInWithGooglePopup();
              showToast('Signed in with Google');
            } catch (err) {
              setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
            }
          }}
          onEmailSignIn={async (email, pass) => {
            setAuthError(null);
            try {
              await signInWithEmailPassword(email, pass);
              showToast('Signed in');
            } catch (err) {
              setAuthError(err instanceof Error ? err.message : 'Email Sign-In failed');
            }
          }}
          onEmailSignUp={async (email, pass, username) => {
            setAuthError(null);
            try {
              await signUpWithEmailPassword(email, pass, username);
              showToast('Account created');
            } catch (err) {
              setAuthError(err instanceof Error ? err.message : 'Sign-Up failed');
            }
          }}
          onSignOut={async () => {
            await signOutFirebase();
            setMpRoom(null);
            showToast('Signed out to Guest Driver');
          }}
          onUpdateUsername={async (name) => {
            const clean = name.trim().slice(0, 20);
            if (clean.length < 2) return;
            setProfile((prev) => ({ ...prev, username: clean, displayName: clean }));
            const fbUser = firebaseUserRef.current;
            if (fbUser?.emailVerified) {
              await updatePlayerProfileFirestore(fbUser.uid, {
                username: clean,
                displayName: clean,
              });
            }
            const headers = await getApiAuthHeaders();
            const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || '';
            void fetch(`${apiBase}/v1/me/profile`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', ...headers },
              body: JSON.stringify({ username: clean, displayName: clean }),
            });
            showToast('Driver callsign updated');
          }}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setScreen('menu')}
        />
      )}

      {/* PROGRESSIVE ASSET LOADING SCREEN */}
      {screen === 'loading' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070a12] p-6">
          <div className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#0b101d] p-7 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.28em] text-cyan-400">
              Preparing Grid
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {activeRaceConfig.dhakaZoneId
                ? `${DHAKA_ZONES.find((z) => z.zoneId === activeRaceConfig.dhakaZoneId)?.name ?? 'Dhaka'} · ${TRACK_CATALOG.find((t) => t.trackId === activeRaceConfig.trackId)?.name}`
                : TRACK_CATALOG.find((t) => t.trackId === activeRaceConfig.trackId)?.name}
            </h2>
            <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-orange-500 transition-all duration-150"
                style={{ width: `${loadingProgress.pct}%` }}
              />
            </div>
            <div className="mt-2.5 flex justify-between text-xs text-slate-400">
              <span>{loadingProgress.label}</span>
              <span className="font-mono-num font-bold text-white">
                {loadingProgress.pct}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE RACING / METRO LIFE HUD */}
      {screen === 'racing' && (
        <>
          <RacingHud
            telemetry={telemetry}
            trackId={activeRaceConfig.trackId}
            dhakaZoneId={activeRaceConfig.dhakaZoneId}
            walletCoins={profile.coins}
            phoneOpen={phoneOpen}
            cameraMode={cameraMode}
            showTouchControls={settings.showTouchControls}
            tiltSteering={settings.tiltSteering}
            controlScheme={settings.controlScheme}
            minimapMode={settings.minimapMode ?? 'rotating'}
            minimapSize={settings.minimapSize ?? 'medium'}
            onToggleMinimapMode={() =>
              handleUpdateSettings({
                minimapMode:
                  settings.minimapMode === 'north_up' ? 'rotating' : 'north_up',
              })
            }
            onConfirmPickup={() => engineRef.current?.confirmTaxiPickup()}
            onConfirmDropoff={() => engineRef.current?.confirmTaxiDropoff()}
            onPause={() => {
              const nextPaused = telemetry.status !== 'paused';
              if (nextPaused) saveCurrentMetroWorld();
              engineRef.current?.setPaused(nextPaused);
            }}
            onCycleCamera={() => {
              const next = engineRef.current?.cycleCameraMode();
              if (next) setCameraMode(next);
            }}
            onSetCameraMode={(mode) => {
              engineRef.current?.setCameraMode(mode);
              setCameraMode(mode);
            }}
            onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
            onToggleTouchControls={() =>
              handleUpdateSettings({ showTouchControls: !settings.showTouchControls })
            }
            onToggleTiltSteering={() => {
              const nextVal = !settings.tiltSteering;
              handleUpdateSettings({ tiltSteering: nextVal });
              showToast(nextVal ? 'Tilt Steering Enabled' : 'Tilt Steering Disabled');
            }}
            onCalibrateTilt={() => {
              engineRef.current?.calibrateTiltZero();
              showToast('Tilt Steering Centered');
            }}
            onRestart={() =>
              activeRaceConfig.mode === 'open_world' || activeRaceConfig.mode === 'police_chase'
                ? launchOpenWorld({
                    mode: activeRaceConfig.mode,
                    initialWantedLevel: activeRaceConfig.mode === 'police_chase' ? 2 : 0,
                    startOnFoot: true,
                    resetSave: true,
                  })
                : void launchRace(activeRaceConfig)
            }
            onExitToMenu={() => {
              saveCurrentMetroWorld();
              setShowInGameWorldMap(false);
              setPhoneOpen(false);
              if (mpRoomRef.current) {
                mpClientRef.current?.leaveRoom();
                setMpRoom(null);
              }
              setScreen('menu');
            }}
            onOpenWorldMap={() => {
              engineRef.current?.setPaused(true);
              setShowInGameWorldMap(true);
            }}
            onCycleWeather={() => {
              const next = engineRef.current?.cycleOpenWorldWeather();
              if (next) {
                setOpenWorldWeather(next);
                showToast(`Weather: ${next.toUpperCase()}`);
              }
            }}
            onTogglePolice={() => engineRef.current?.togglePolicePursuit()}
            onRepairAtStation={() => {
              engineRef.current?.repairOpenWorldVehicle();
              showToast('Vehicle repaired & Refueled!');
            }}
            onLaunchActivityRace={(trackId) =>
              void launchRace({
                mode: 'street_race',
                trackId,
                aiDifficulty: 'normal',
                opponents: 4,
                laps: 3,
              })
            }
            onOpenGarage={() => {
              saveCurrentMetroWorld();
              setShowInGameWorldMap(false);
              setPhoneOpen(false);
              setPreviewVehicleId(selectedVehicleRecord.vehicleId);
              setScreen('garage');
            }}
            onTogglePhone={() => setPhoneOpen((p) => !p)}
            onToggleEnterExitVehicle={() => engineRef.current?.toggleEnterExitVehicle()}
            onInteractWorld={() => engineRef.current?.interactWithWorld()}
            onCharacterTouchInput={(patch) => engineRef.current?.setCharacterTouchInput(patch)}
            onTouchInput={(patch) => engineRef.current?.setTouchControls(patch)}
          />

          {phoneOpen && telemetry.openWorld?.life && (
            <SmartphoneTaxiApp
              life={telemetry.openWorld.life}
              walletCoins={profile.coins}
              driverLevel={levelState.level}
              driverName={profile.username}
              onClose={() => setPhoneOpen(false)}
              onToggleOnline={(online) => engineRef.current?.setTaxiServiceOnline(online)}
              onAcceptRequest={(tripId) => {
                const ok = engineRef.current?.acceptTaxiBooking(tripId);
                if (ok) {
                  setPhoneOpen(false);
                  showToast('Booking Accepted — Follow green GPS route to pickup!');
                }
              }}
              onRejectRequest={(tripId) => engineRef.current?.rejectTaxiBooking(tripId)}
              onCancelBooking={() => {
                engineRef.current?.cancelTaxiBooking();
                showToast('Active ride cancelled');
              }}
              onRequestNow={() => engineRef.current?.requestTaxiBookingNow()}
            />
          )}
        </>
      )}

      {/* RACE FINISH MODAL */}
      {screen === 'results' && raceResult && (
        <RaceResultModal
          standings={raceResult.standings}
          coinsAwarded={raceResult.coinsAwarded}
          xpAwarded={raceResult.xpAwarded}
          unlockedVehicleId={raceResult.unlockedVehicleId}
          bonusClaimed={raceResult.bonusClaimed}
          onClaimAdBonus={() => void startRewardedAdFlow('result')}
          onRaceAgain={() => {
            if (mpRoomRef.current) {
              setRaceResult(null);
              setScreen('multiplayer');
            } else {
              void launchRace(activeRaceConfig);
            }
          }}
          onOpenGarage={() => {
            setRaceResult(null);
            setScreen('garage');
          }}
          onReturnMenu={() => {
            if (mpRoomRef.current) {
              mpClientRef.current?.leaveRoom();
              setMpRoom(null);
            }
            setRaceResult(null);
            setScreen('menu');
          }}
        />
      )}

      {/* WEB SPONSOR REWARDED AD OVERLAY (Never shown during racing) */}
      {activeAdSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="w-full max-w-md rounded-2xl border border-cyan-500/40 bg-[#080c15] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400">
              <Tv className="h-6 w-6" />
            </div>
            <div className="mt-3 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              Sponsored Partner Showcase
            </div>
            <h3 className="mt-1 font-display text-xl font-bold text-white">
              Rewarded Video Bonus
            </h3>
            <p className="mt-2 text-xs text-slate-300">
              Verified Session Nonce:{' '}
              <span className="font-mono-num text-slate-400">
                {activeAdSession.nonce.slice(0, 12)}...
              </span>
            </p>
            <div className="mt-5 rounded-xl border border-white/10 bg-black/40 p-5">
              <div className="text-xs text-slate-400">
                {adCountdownSec > 0
                  ? 'Viewing sponsor partner presentation...'
                  : 'Sponsor spot completed — ready to claim verified reward!'}
              </div>
              <div className="mt-2 font-mono-num text-3xl font-bold text-orange-400">
                {adCountdownSec > 0 ? `${adCountdownSec}s` : '+350 CR READY'}
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setActiveAdSession(null)}
                className="flex-1 rounded-xl border border-white/15 py-2.5 text-xs font-bold uppercase text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={adCountdownSec > 0}
                onClick={async () => {
                  const session = activeAdSession;
                  setActiveAdSession(null);
                  const txId = `webad_${session.sessionId}_${Date.now()}`;
                  await completeRewardedAdClaim(session, txId, adClaimOrigin);
                }}
                className="flex-1 rounded-xl bg-cyan-500 py-2.5 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500"
              >
                {adCountdownSec > 0 ? `Wait ${adCountdownSec}s` : 'Claim +350 CR'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
