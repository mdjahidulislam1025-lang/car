export type VehicleCategory =
  | 'Sports Cars'
  | 'JDM & Tuners'
  | 'Supercars'
  | 'Hypercars'
  | 'Muscle Cars'
  | 'Electric'
  | 'Racing Cars';

export type VehicleBodyStyle =
  | 'sedan'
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
export type TaillightStyle =
  | 'signature_led'
  | 'smoked'
  | 'clear_euro'
  | 'sequential_amber'
  | 'gt_ring';
export type ExhaustStyle = 'dual' | 'quad' | 'titanium_burn' | 'center_gt';
export type TireStyle = 'street_sport' | 'semi_slick' | 'whitewall_tour';
export type ShowcaseAnglePreset =
  | 'three_quarter'
  | 'rear'
  | 'front'
  | 'side'
  | 'interior';
export type TurnSignalState = 'off' | 'left' | 'right' | 'hazard';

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
  finish: 'gloss' | 'metallic' | 'matte' | 'pearl' | 'satin';
  bodyKit?: BodyKitStyle;
  neonColor?: string;
  windowTint?: WindowTintStyle;
  vinylStyle?: VinylStyle;
  taillightStyle?: TaillightStyle;
  exhaustStyle?: ExhaustStyle;
  tireStyle?: TireStyle;
  weatherWear?: number; // 0-100 subtle road dust/weathering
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
  | 'taxi'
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

export interface DhakaTaxiStop {
  stopId: string;
  name: string;
  bengaliName: string;
  zoneId: DhakaZoneId;
  sampleIndex: number;
  side: -1 | 1;
  baseFareTaka: number;
}

export interface TaxiTripSummary {
  pickupStopName: string;
  dropoffStopName: string;
  fareTaka: number;
  tipTaka: number;
  totalTaka: number;
  tripTimeMs: number;
  vehicleId: string;
}

export interface TaxiTelemetryState {
  phase: 'to_pickup' | 'on_trip' | 'trip_complete';
  pickupStopName: string;
  pickupBengaliName: string;
  dropoffStopName: string;
  dropoffBengaliName: string;
  targetX: number;
  targetZ: number;
  distanceMeters: number;
  headingDeltaRad: number;
  currentFareTaka: number;
  baseFareTaka: number;
  tipTaka: number;
  boardingProgress: number; // 0..1
  tripsCompleted: number;
  shiftEarningsTaka: number;
  fareMultiplier: number;
  lastTripSummary?: TaxiTripSummary | null;
}

export type OpenWorldCityId =
  | 'metro_city'
  | 'ocean_city'
  | 'mountain_city'
  | 'industrial_city';

export type OpenWorldWeatherMode =
  | 'clear'
  | 'sunrise'
  | 'cloudy'
  | 'sunset'
  | 'night'
  | 'rain'
  | 'fog';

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
  speedLimitKmh?: number;
  oneWay?: boolean;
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

export type ControlTargetMode = 'on_foot' | 'driving';

export type CharacterMotionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'entering'
  | 'exiting';

export interface CharacterState {
  x: number;
  y: number;
  z: number;
  heading: number;
  speedMs: number;
  motionState: CharacterMotionState;
  outfitColor: string;
}

export interface MetroTaxiStand {
  standId: string;
  name: string;
  district: string;
  x: number;
  z: number;
  curbX: number;
  curbZ: number;
  heading: number;
  roadSegmentId: string;
  baseFare: number;
}

export type TaxiBookingStatus =
  | 'IDLE'
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'DRIVING_TO_PICKUP'
  | 'ARRIVED_AT_PICKUP'
  | 'PASSENGER_ONBOARD'
  | 'DRIVING_TO_DESTINATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface TaxiBookingRequest {
  tripId: string;
  passengerName: string;
  passengerRating: number;
  pickupStandId: string;
  pickupName: string;
  destinationStandId: string;
  destinationName: string;
  pickupX: number;
  pickupZ: number;
  pickupCurbX: number;
  pickupCurbZ: number;
  destinationX: number;
  destinationZ: number;
  destinationCurbX: number;
  destinationCurbZ: number;
  routeDistanceMeters: number;
  estimatedFare: number;
  baseFare: number;
  tipBonus: number;
  etaSeconds: number;
  createdAtMs: number;
  expiresAtMs: number;
  status: TaxiBookingStatus;
  routeWaypoints: Vec3Tuple[];
}

export interface TaxiTripRecord {
  tripId: string;
  passengerName: string;
  pickupName: string;
  destinationName: string;
  distanceMeters: number;
  fareEarned: number;
  tipEarned: number;
  xpEarned: number;
  rating: number;
  completedAt: string;
  vehicleId: string;
  status: 'completed' | 'cancelled';
}

export type NavigationJobState =
  | 'NO_ACTIVE_JOB'
  | 'BOOKING_ACCEPTED'
  | 'NAVIGATING_TO_PICKUP'
  | 'ARRIVED_AT_PICKUP'
  | 'PASSENGER_ONBOARD'
  | 'NAVIGATING_TO_DESTINATION'
  | 'ARRIVED_AT_DESTINATION'
  | 'TRIP_COMPLETED'
  | 'TRIP_CANCELLED';

export type NavigationRouteMode = 'fastest' | 'shortest';
export type MinimapOrientationMode = 'rotating' | 'north_up';
export type MinimapSize = 'small' | 'medium' | 'large';

export type TurnInstructionType =
  | 'left'
  | 'right'
  | 'slight_left'
  | 'slight_right'
  | 'straight'
  | 'exit'
  | 'highway'
  | 'bridge'
  | 'tunnel'
  | 'uturn'
  | 'destination_ahead'
  | 'arrived';

export interface NavigationRouteNodeStep {
  nodeId: number;
  x: number;
  y: number;
  z: number;
  segmentId: string;
  roadName: string;
  roadKind: OpenWorldRoadSegment['kind'];
}

export interface NavigationTelemetryState {
  jobState: NavigationJobState;
  routeMode: NavigationRouteMode;
  targetType: 'none' | 'pickup' | 'destination' | 'waypoint';
  targetLabel: string;
  passengerName: string | null;
  bookingId: string | null;
  targetX: number | null;
  targetZ: number | null;
  pickupX: number | null;
  pickupZ: number | null;
  destinationX: number | null;
  destinationZ: number | null;
  waypoints: Vec3Tuple[];
  distanceRemainingMeters: number;
  etaSeconds: number;
  nextTurnType: TurnInstructionType;
  nextTurnDistanceMeters: number;
  nextTurnText: string;
  turnKey: string;
  currentRoadName: string;
  nextRoadName: string;
  currentRouteSegmentIndex: number;
  offRoute: boolean;
  recalculating: boolean;
  recalculationCount: number;
  canConfirmPickup: boolean;
  canConfirmDropoff: boolean;
  pickupDistanceMeters: number;
  dropoffDistanceMeters: number;
}

export interface LifeSimulatorHudState {
  controlMode: ControlTargetMode;
  character: CharacterState;
  nearVehicle: boolean;
  canExitVehicle: boolean;
  vehicleX: number;
  vehicleZ: number;
  fuelPct: number;
  fuelCapacityLiters: number;
  vehicleHealthPct: number;
  nearFuelStation: boolean;
  nearGarage: boolean;
  taxiServiceOnline: boolean;
  activeBooking: TaxiBookingRequest | null;
  availableRequests: TaxiBookingRequest[];
  tripHistory: TaxiTripRecord[];
  navigationRoutePoints: Vec3Tuple[];
  nextTurnHint: string;
  routeDistanceRemainingM: number;
  passengerStatusText: string;
  passengerBoardingPct: number;
  passengerX: number | null;
  passengerZ: number | null;
  canConfirmPickup?: boolean;
  canConfirmDropoff?: boolean;
  navigation?: NavigationTelemetryState;
}

export interface SaveGameSnapshot {
  version: 1;
  savedAt: string;
  controlMode: ControlTargetMode;
  character: {
    x: number;
    y: number;
    z: number;
    heading: number;
    outfitColor: string;
  };
  vehicle: {
    x: number;
    y: number;
    z: number;
    heading: number;
    vehicleId: string;
  };
  fuelPct: number;
  vehicleHealthPct: number;
  activeCityId: OpenWorldCityId;
  weather: OpenWorldWeatherMode;
  taxiServiceOnline: boolean;
  tripHistory: TaxiTripRecord[];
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
  life?: LifeSimulatorHudState;
}

export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type GraphicsPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';
export type ControlScheme = 'standard' | 'left_handed';
export type CameraViewMode = 'chase' | 'cockpit' | 'rear' | 'far' | 'hood' | 'bumper';

export interface GameSettings {
  graphicsPreset: GraphicsPreset;
  autoQualityScaling?: boolean;
  controlScheme: ControlScheme;
  steeringSensitivity: number; // 0.5 - 2.0
  audioMuted: boolean;
  showTouchControls: boolean;
  tiltSteering: boolean;
  cameraMode: CameraViewMode;
  minimapMode: MinimapOrientationMode;
  minimapSize: MinimapSize;
  voiceGuidanceEnabled: boolean;
  voiceGuidanceVolume: number; // 0.0 - 1.0
  routePreference: NavigationRouteMode;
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
  source: 'race_reward' | 'career_reward' | 'ad_reward' | 'daily_reward' | 'garage_purchase' | 'garage_upgrade' | 'taxi_fare';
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
  turnSignal?: TurnSignalState;
  reversing?: boolean;
  braking?: boolean;
  autoQualityActive?: boolean;
  effectiveGraphicsPreset?: GraphicsPreset;
  driftScore?: number;
  lightningActive?: boolean;
  steerAngle?: number;
  playerX?: number;
  playerZ?: number;
  playerHeading?: number;
  trackProgress?: number;
  openWorld?: OpenWorldHudState;
  taxi?: TaxiTelemetryState;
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
