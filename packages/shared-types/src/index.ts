export type VehicleCategory =
  | 'Sports Cars'
  | 'JDM & Tuners'
  | 'Supercars'
  | 'Hypercars'
  | 'Muscle Cars'
  | 'Electric'
  | 'Racing Cars';

export type VehicleBodyStyle =
  | 'sports'
  | 'muscle'
  | 'supercar'
  | 'hypercar'
  | 'racing'
  | 'jdm'
  | 'tuner'
  | 'electric';

export type LicenseStatus =
  | 'original_placeholder'
  | 'licensed_pending'
  | 'licensed_approved';

export type RimStyle = 'mesh_5' | 'split_10' | 'turbo_fan' | 'aero_blade';
export type SpoilerStyle = 'none' | 'street_lip' | 'gt_wing' | 'swan_neck';
export type BodyKitStyle = 'stock' | 'street' | 'widebody' | 'gt_aero';
export type WindowTintStyle = 'clear' | 'smoke' | 'dark_limo';
export type VinylStyle = 'racing_stripes' | 'cyber_slash' | 'checkered' | 'clean';

export interface VehicleSpecifications {
  topSpeedKmh: number;
  acceleration: number; // 0-100 rating
  handling: number; // 0-100 rating
  braking: number; // 0-100 rating
  weightKg: number;
  nitroCapacity: number; // 0-100
  powerHp: number;
}

export interface VehicleCatalogEntry {
  vehicleId: string;
  manufacturer: string;
  model: string;
  category: VehicleCategory;
  bodyStyle: VehicleBodyStyle;
  year: number;
  priceCoins: number;
  unlockLevel: number;
  specifications: VehicleSpecifications;
  assetUrl: string;
  thumbnailUrl: string;
  licenseStatus: LicenseStatus;
  licenseReference: string;
  published: boolean;
  defaultColor: string;
}

export interface VehicleUpgrades {
  engineLevel: number; // 0-5
  turboLevel?: number; // 0-5
  brakesLevel: number; // 0-5
  handlingLevel: number; // 0-5
  nitroLevel: number; // 0-5
}

export interface VehiclePaintConfig {
  bodyColor: string;
  caliperColor: string;
  rimColor: string;
  rimStyle: RimStyle;
  spoilerStyle: SpoilerStyle;
  finish: 'gloss' | 'metallic' | 'matte';
  bodyKit?: BodyKitStyle;
  neonColor?: string;
  windowTint?: WindowTintStyle;
  vinylStyle?: VinylStyle;
}

export interface OwnedVehicleRecord {
  vehicleId: string;
  owned: boolean;
  selected: boolean;
  upgrades: VehicleUpgrades;
  paint: VehiclePaintConfig;
  acquiredAt: string;
}

export type TrackEnvironment =
  | 'city_night'
  | 'mountain_highway'
  | 'desert_circuit'
  | 'coastal_highway';

export type TrackDifficulty = 'rookie' | 'pro' | 'master' | 'apex';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface TrackDefinition {
  trackId: string;
  name: string;
  subtitle: string;
  environment: TrackEnvironment;
  difficulty: TrackDifficulty;
  laps: number;
  roadWidth: number;
  waypoints: Vec3Tuple[];
  checkpointCount: number;
  lengthMeters: number;
  assetUrl: string;
  published: boolean;
  weatherLabel: string;
  skyColor: string;
  fogColor: string;
  accentColor: string;
}

export type DhakaZoneId =
  | 'gulshan'
  | 'banani'
  | 'dhanmondi'
  | 'motijheel'
  | 'uttara'
  | 'airport_road'
  | 'old_dhaka';

export type DhakaWeatherPreset = 'daylight_wet' | 'golden_sunset' | 'night_drive';

export interface DhakaLocationZone {
  zoneId: DhakaZoneId;
  name: string;
  bengaliName: string;
  districtTag: string;
  subtitle: string;
  landmarkBuildingName: string;
  overbridgeLabel: string;
  trackId: string;
  defaultWeather: DhakaWeatherPreset;
  difficulty: TrackDifficulty;
  accentColor: string;
  mapCoords: { xPct: number; yPct: number };
}

export interface DhakaMapPin {
  pinId: string;
  label: string;
  bengaliLabel: string;
  zoneId: DhakaZoneId;
  category: 'zone' | 'landmark' | 'stadium' | 'airport';
  mapCoords: { xPct: number; yPct: number };
}

export type RaceMode =
  | 'quick_race'
  | 'street_race'
  | 'circuit'
  | 'drag'
  | 'drift'
  | 'highway'
  | 'police_chase'
  | 'career'
  | 'time_trial'
  | 'open_world'
  | 'multiplayer'
  | 'private_room';

export type OpenWorldCityId =
  | 'metro_city'
  | 'ocean_city'
  | 'mountain_city'
  | 'industrial_city';

export type OpenWorldWeatherMode = 'clear' | 'sunset' | 'night' | 'rain' | 'fog';

export type OpenWorldActivityType =
  | 'street_race'
  | 'drift_zone'
  | 'speed_trap'
  | 'garage'
  | 'fuel_station'
  | 'viewpoint';

export interface OpenWorldCityInfo {
  cityId: OpenWorldCityId;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  accentColor: string;
  landmarks: string[];
}

export interface OpenWorldRoadSegment {
  segmentId: string;
  name: string;
  points: Vec3Tuple[];
  roadWidth: number;
  kind: 'city_street' | 'highway' | 'bridge' | 'tunnel' | 'mountain_pass';
  zoneId: string;
}

export interface OpenWorldLocation {
  id: string;
  name: string;
  cityId: OpenWorldCityId;
  type: OpenWorldActivityType;
  x: number;
  z: number;
  radius: number;
  description: string;
  trackId?: string;
  accentColor: string;
}

export interface OpenWorldHudState {
  currentCityId: OpenWorldCityId;
  currentCityName: string;
  loadedZoneCount: number;
  activeWaypointId: string | null;
  activeWaypointLabel: string | null;
  waypointDistanceMeters: number;
  waypointHeadingDeltaRad: number;
  weather: OpenWorldWeatherMode;
  autoTimeCycle: boolean;
  policeWantedLevel: number; // 0..3
  policeEscapeProgress: number; // 0..100
  policeDistanceMeters: number;
  vehicleHealthPct: number; // 0..100
  driftScore: number;
  bestTrapSpeedKmh: number;
  nearbyLocation: OpenWorldLocation | null;
}

export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH';
export type ControlScheme = 'standard' | 'left_handed';
export type CameraViewMode = 'chase' | 'cockpit' | 'far' | 'hood' | 'bumper';

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  controlScheme: ControlScheme;
  steeringSensitivity: number; // 0.5 - 2.0
  audioMuted: boolean;
  showTouchControls: boolean;
  tiltSteering: boolean;
  cameraMode: CameraViewMode;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  photoURL: string;
  email: string;
  level: number;
  xp: number;
  coins: number;
  totalRaces: number;
  totalWins: number;
  bestLapByTrack?: Record<string, number>;
  completedCareerIds?: string[];
  vipPass?: boolean;
  seasonPass?: boolean;
  claimedMissionIds?: string[];
  isGuest?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MissionDefinition {
  missionId: string;
  title: string;
  description: string;
  category: 'daily' | 'weekly' | 'career';
  metric: 'races' | 'wins' | 'vehicles' | 'level' | 'drift_total';
  targetValue: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface TournamentDefinition {
  tournamentId: string;
  title: string;
  subtitle: string;
  trackId: string;
  entryCoins: number;
  prizePoolCoins: number;
  requiredLevel: number;
  scheduleLabel: string;
  sponsoredBy?: string;
}

export interface StoreBundleDefinition {
  bundleId: string;
  title: string;
  subtitle: string;
  kind: 'vip_pass' | 'season_pass' | 'car_bundle' | 'cosmetic_pack';
  priceCoins: number;
  bonusCoins?: number;
  vehicleId?: string;
  badgeText: string;
  perks: string[];
}

export interface CareerChallenge {
  challengeId: string;
  tier: number;
  title: string;
  description: string;
  trackId: string;
  aiDifficulty: AIDifficulty;
  opponents: number;
  laps: number;
  targetPosition: number;
  rewardCoins: number;
  rewardXp: number;
  unlockVehicleId?: string;
  requiredLevel: number;
}

export interface RaceRecord {
  raceId: string;
  roomId: string;
  trackId: string;
  mode: RaceMode;
  playerCount: number;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  startedAt: string;
  finishedAt?: string;
}

export interface RaceResultEntry {
  raceId: string;
  uid: string;
  username: string;
  vehicleId: string;
  trackId: string;
  mode: RaceMode;
  position: number;
  finishTimeMs: number;
  bestLapMs: number;
  checkpoints: number;
  xpAwarded: number;
  coinsAwarded: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  rating: number;
  wins: number;
  bestLapMs: number;
  vehicleId: string;
  updatedAt: string;
}

export interface TransactionRecord {
  transactionId: string;
  uid: string;
  type: 'credit' | 'debit';
  amount: number;
  source: 'race_reward' | 'career_reward' | 'ad_reward' | 'daily_reward' | 'garage_purchase' | 'garage_upgrade';
  referenceId: string;
  createdAt: string;
}

export interface RewardClaimRecord {
  claimId: string;
  uid: string;
  rewardType: 'race' | 'daily' | 'ad_bonus' | 'career' | 'achievement';
  amountCoins: number;
  amountXp: number;
  status: 'pending' | 'claimed';
  nonce?: string;
  createdAt: string;
}

export interface AchievementDefinition {
  achievementId: string;
  title: string;
  description: string;
  rewardCoins: number;
  rewardXp: number;
  targetValue: number;
  metric: 'races' | 'wins' | 'vehicles' | 'level';
}

export interface PlayerAchievement {
  achievementId: string;
  unlocked: boolean;
  progress: number;
  unlockedAt?: string;
}

export interface DailyRewardState {
  uid: string;
  lastClaimDate: string; // YYYY-MM-DD
  currentStreak: number;
  updatedAt: string;
}

export interface GameConfig {
  version: string;
  maintenanceMode: boolean;
  adsEnabled: boolean;
  minimumClientVersion: string;
  currentEventTitle: string;
  currentEventTrackId: string;
  currentEventBonusMultiplier: number;
}

// ==========================================
// Vehicle Physics & Telemetry Types
// ==========================================

export interface VehicleControlInput {
  sequence: number;
  throttle: number; // 0..1
  brake: number; // 0..1
  steering: number; // -1..1
  handbrake: boolean;
  nitro: boolean;
  timestampMs?: number;
}

export interface VehiclePhysicsState {
  id: string;
  label: string;
  vehicleId: string;
  paintColor: string;
  rimStyle: RimStyle;
  spoilerStyle: SpoilerStyle;
  isPlayer: boolean;
  isAI: boolean;
  x: number;
  y: number;
  z: number;
  heading: number; // radians
  vx: number;
  vz: number;
  speedMs: number;
  speedKmh: number;
  rpm: number;
  gear: number; // 0 = N, -1 = R, 1..6
  steerAngle: number;
  wheelSpin: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  drifting: boolean;
  driftAngle: number;
  braking: boolean;
  pitch: number; // suspension squat/dive
  roll: number; // suspension body roll
  lap: number; // 1..totalLaps
  checkpointIndex: number;
  totalCheckpointsPassed: number;
  trackProgress: number; // 0..1 along current lap
  totalProgress: number; // (lap - 1) + trackProgress
  finished: boolean;
  finishTimeMs: number;
  bestLapMs: number;
  currentLapStartMs: number;
  wrongWay: boolean;
}

export interface GhostSample {
  timeMs: number;
  x: number;
  y: number;
  z: number;
  heading: number;
}

export interface RaceTelemetrySnapshot {
  status: 'idle' | 'countdown' | 'racing' | 'paused' | 'finished';
  countdownValue: number;
  elapsedMs: number;
  currentLapMs: number;
  bestLapMs: number;
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  drifting: boolean;
  wrongWay: boolean;
  fps: number;
  mode?: RaceMode;
  checkpoint?: number;
  totalCheckpoints?: number;
  vehicleHealthPct?: number;
  headlightsOn?: boolean;
  driftScore?: number;
  lightningActive?: boolean;
  steerAngle?: number;
  playerX?: number;
  playerZ?: number;
  playerHeading?: number;
  trackProgress?: number;
  openWorld?: OpenWorldHudState;
  racerDots: Array<{
    id: string;
    label: string;
    x: number;
    z: number;
    isPlayer: boolean;
    position: number;
    color: string;
  }>;
  standings: Array<{
    id: string;
    label: string;
    vehicleId: string;
    isPlayer: boolean;
    position: number;
    finishTimeMs: number;
    bestLapMs: number;
    lap: number;
    finished: boolean;
  }>;
}

// ==========================================
// Real-Time Multiplayer Socket.IO Contracts
// ==========================================

export type RoomStatus = 'waiting' | 'countdown' | 'racing' | 'finished';

export interface RacePlayer {
  uid: string;
  username: string;
  socketId: string;
  vehicleId: string;
  paintColor: string;
  ready: boolean;
  connected: boolean;
  checkpointIndex: number;
  lap: number;
  progress: number;
  finishTimeMs?: number;
  bestLapMs?: number;
  position?: number;
}

export interface RaceRoom {
  roomId: string;
  roomCode: string;
  trackId: string;
  hostUid: string;
  isPrivate: boolean;
  status: RoomStatus;
  maxPlayers: number;
  players: RacePlayer[];
  createdAt: number;
  startTime?: number;
  countdownRemaining?: number;
}

export interface MultiplayerCarSnapshot {
  uid: string;
  username: string;
  vehicleId: string;
  paintColor: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  speedKmh: number;
  steerAngle: number;
  nitroActive: boolean;
  braking: boolean;
  drifting: boolean;
  lap: number;
  checkpointIndex: number;
  totalProgress: number;
  position: number;
  finished: boolean;
  finishTimeMs?: number;
}

export interface RaceStateBroadcast {
  roomId: string;
  serverTimeMs: number;
  elapsedMs: number;
  cars: MultiplayerCarSnapshot[];
}

export interface RaceFinishedBroadcast {
  roomId: string;
  trackId: string;
  results: Array<{
    uid: string;
    username: string;
    vehicleId: string;
    position: number;
    finishTimeMs: number;
    xpAwarded: number;
    coinsAwarded: number;
    rewardSignature: string;
  }>;
}

export interface ClientToServerEvents {
  'player:authenticate': (
    payload: { idToken?: string; guestUid?: string; username?: string },
    ack?: (res: { ok: boolean; uid?: string; error?: string }) => void,
  ) => void;
  'matchmaking:join': (payload: {
    trackId: string;
    vehicleId: string;
    paintColor?: string;
    region?: string;
  }) => void;
  'matchmaking:leave': () => void;
  'room:create': (
    payload: {
      trackId: string;
      vehicleId: string;
      paintColor?: string;
      maxPlayers?: number;
      isPrivate?: boolean;
    },
    ack?: (res: { ok: boolean; room?: RaceRoom; error?: string }) => void,
  ) => void;
  'room:join': (
    payload: { roomCode: string; vehicleId: string; paintColor?: string },
    ack?: (res: { ok: boolean; room?: RaceRoom; error?: string }) => void,
  ) => void;
  'room:leave': () => void;
  'room:ready': (payload: { ready: boolean }) => void;
  'room:start': () => void;
  'vehicle:input': (payload: VehicleControlInput) => void;
}

export interface ServerToClientEvents {
  'player:authenticated': (payload: { uid: string; username: string }) => void;
  'matchmaking:searching': (payload: { trackId: string; queuePosition: number }) => void;
  'matchmaking:found': (payload: { room: RaceRoom }) => void;
  'room:updated': (payload: { room: RaceRoom }) => void;
  'room:ready': (payload: { room: RaceRoom }) => void;
  'race:countdown': (payload: { roomId: string; seconds: number; trackId: string }) => void;
  'race:started': (payload: { roomId: string; startTimeMs: number; trackId: string }) => void;
  'race:state': (payload: RaceStateBroadcast) => void;
  'race:finished': (payload: RaceFinishedBroadcast) => void;
  'room:error': (payload: { code: string; message: string }) => void;
}

export interface AdPrepareResponse {
  sessionId: string;
  nonce: string;
  provider: 'admob_android' | 'web_adsense_adapter';
  placement: 'rewarded' | 'interstitial';
  rewardCoins: number;
  expiresAtMs: number;
}
