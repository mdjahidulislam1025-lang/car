import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  CAREER_CHALLENGES,
  DEFAULT_PAINT,
  DEFAULT_UPGRADES,
  DHAKA_ZONES,
  OPEN_WORLD_CITIES,
  OPEN_WORLD_LOCATIONS,
  OPEN_WORLD_ROAD_SEGMENTS,
  TRACK_CATALOG,
  VEHICLE_CATALOG,
  computeEffectiveVehicleSpecs,
} from '@street-racing/game-config';
import {
  OpenWorldRoadNetwork,
  RapierCollisionBridge,
  TrackSpline,
  clamp,
  computeAIControlInput,
  createInitialTrafficPool,
  damp,
  normalizeAngle,
  resolveCarCollisions,
  stepOpenWorldTraffic,
  stepOpenWorldVehiclePhysics,
  stepPoliceUnits,
  stepVehiclePhysics,
  type PoliceUnitState,
  type TrafficUnitState,
} from '@street-racing/physics';
import type {
  AIDifficulty,
  CameraViewMode,
  DhakaWeatherPreset,
  DhakaZoneId,
  GhostSample,
  GraphicsPreset,
  MultiplayerCarSnapshot,
  OpenWorldCityId,
  OpenWorldLocation,
  OpenWorldWeatherMode,
  RaceMode,
  RaceTelemetrySnapshot,
  TrackDefinition,
  VehicleCatalogEntry,
  VehicleControlInput,
  VehiclePaintConfig,
  VehiclePhysicsState,
  VehicleUpgrades,
} from '@street-racing/shared-types';
import {
  createProceduralVehicle,
  type ProceduralVehicleRig,
} from '@street-racing/vehicle-system';
import { RacingAudioEngine } from './audio';
import { buildTrackEnvironment, type BuiltTrackEnvironment } from './environments';
import {
  buildOpenWorldEnvironment,
  type OpenWorldEnvironmentHandle,
} from './openWorld';

export { preloadTrackAssets } from './assetManifest';

export interface StartRaceOptions {
  mode: RaceMode;
  trackId: string;
  playerVehicleId: string;
  playerPaint: VehiclePaintConfig;
  playerUpgrades: VehicleUpgrades;
  playerName: string;
  aiDifficulty: AIDifficulty;
  opponentsCount: number;
  laps?: number;
  bestGhost?: GhostSample[];
  multiplayerRoomPlayers?: Array<{
    uid: string;
    username: string;
    vehicleId: string;
    paintColor: string;
  }>;
  localUid?: string;
  dhakaZoneId?: DhakaZoneId;
  dhakaWeather?: DhakaWeatherPreset;
}

export interface StartOpenWorldOptions {
  playerVehicleId: string;
  playerPaint: VehiclePaintConfig;
  playerUpgrades: VehicleUpgrades;
  playerName: string;
  localUid?: string;
  startCityId?: OpenWorldCityId;
  weather?: OpenWorldWeatherMode;
  autoTimeCycle?: boolean;
  initialWantedLevel?: number;
  mode?: RaceMode;
}

export interface EngineCallbacks {
  onTelemetry: (snapshot: RaceTelemetrySnapshot) => void;
  onRaceFinish: (payload: {
    standings: RaceTelemetrySnapshot['standings'];
    bestLapMs: number;
    ghostSamples: GhostSample[];
  }) => void;
  onPauseToggle: () => void;
  onCameraModeChange?: (mode: CameraViewMode) => void;
  onMultiplayerInput?: (input: VehicleControlInput) => void;
  onOpenWorldMapToggle?: () => void;
  onOpenWorldDiscovery?: (loc: OpenWorldLocation, bonusCredits: number) => void;
}

// Pre-allocated scratch math helpers (Zero GC inside render loop)
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _dummyColor = new THREE.Color();

export function detectIsSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function getRecommendedGraphicsPreset(): GraphicsPreset {
  if (detectIsSoftwareGl()) return 'LOW';
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (mem <= 2 || cores <= 2) return 'LOW';
  if (mem <= 4 || cores <= 4) return 'MEDIUM';
  return 'HIGH';
}

export class StreetRacingEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private graphicsPreset: GraphicsPreset;
  private audio = new RacingAudioEngine();

  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private elapsedSec = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  // Scene lighting
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private studioLights: THREE.RectAreaLight[] = [];

  // Mode: 'showcase' | 'race'
  private sceneMode: 'showcase' | 'race' = 'showcase';
  private showcaseGroup = new THREE.Group();
  private showcaseRig: ProceduralVehicleRig | null = null;
  private showcaseYaw = 0.58;
  private showcaseTargetYaw = 0.58;
  private showcasePitch = 0.14;
  private showcaseTargetPitch = 0.14;
  private showcaseDist = 5.4;
  private showcaseInteractive = false;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Race state
  private raceGroup = new THREE.Group();
  private trackEnv: BuiltTrackEnvironment | null = null;
  private trackDef: TrackDefinition = TRACK_CATALOG[0];
  private spline: TrackSpline | null = null;
  private rapierBridge = new RapierCollisionBridge();
  private raceMode: RaceMode = 'quick_race';
  private raceStatus: RaceTelemetrySnapshot['status'] = 'idle';
  private totalLaps = 3;
  private countdownSec = 3;
  private lastCountdownBeep = 4;
  private raceElapsedMs = 0;
  private physicsAccumulator = 0;
  private inputSeq = 0;
  private telemetryTimer = 0;
  private aiDifficulty: AIDifficulty = 'normal';

  private vehicles: VehiclePhysicsState[] = [];
  private vehicleRigs = new Map<string, ProceduralVehicleRig>();
  private remoteTargets = new Map<string, MultiplayerCarSnapshot>();
  private localPlayerId = 'player';
  private playerUpgrades: VehicleUpgrades = { ...DEFAULT_UPGRADES };

  // Open World 4-City State
  private openWorldEnv: OpenWorldEnvironmentHandle | null = null;
  private openWorldRoadNet: OpenWorldRoadNetwork | null = null;
  private openWorldTraffic: TrafficUnitState[] = [];
  private openWorldPolice: PoliceUnitState[] = [];
  private openWorldWeather: OpenWorldWeatherMode = 'clear';
  private openWorldAutoTime = false;
  private openWorldTimeAccum = 0;
  private openWorldWaypointId: string | null = 'loc_bridge_trap';
  private openWorldLoadedZones = 8;
  private openWorldWantedLevel = 0;
  private openWorldEscapeSec = 0;
  private openWorldPoliceDist = 999;
  private openWorldVehicleHealth = 100;
  private openWorldDriftScore = 0;
  private openWorldBestTrapKmh = 0;
  private openWorldTrapCooldown = 0;
  private openWorldDiscoveredIds = new Set<string>();
  private openWorldNearbyLoc: OpenWorldLocation | null = null;
  private playerHeadlight: THREE.PointLight | null = null;
  private playerSpotLight: THREE.SpotLight | null = null;
  private headlightsOn = true;
  private raceVehicleHealth = 100;
  private raceDriftScore = 0;
  private lightningTimer = 6.5;
  private lightningFlashIntensity = 0;
  private lastPlayerGear = 0;

  // Ghost recording & playback (Time Trial)
  private ghostPlayback: GhostSample[] = [];
  private ghostRig: ProceduralVehicleRig | null = null;
  private currentLapGhost: GhostSample[] = [];
  private bestLapGhost: GhostSample[] = [];
  private ghostSampleAccum = 0;

  // Particle Pool (Tire Smoke & Drift Sparks)
  private readonly particleCount = 160;
  private particleGeo: THREE.BufferGeometry;
  private particlePositions: Float32Array;
  private particleVel: Float32Array;
  private particleLife: Float32Array;
  private particleCursor = 0;
  private particlePoints: THREE.Points;

  // Camera & Controls
  private cameraMode: CameraViewMode = 'chase';
  private cameraShake = 0;
  private steeringSensitivity = 1.0;
  private heldKeys = new Set<string>();
  private touchControls = {
    throttle: 0,
    brake: 0,
    steering: 0,
    handbrake: false,
    nitro: false,
  };
  private tiltSteeringEnabled = false;
  private tiltSteerInput = 0;
  private tiltRollNorm = 0;
  private tiltPitchNorm = 0;
  private tiltZeroRollDeg = 0;
  private tiltZeroPitchDeg: number | null = null;
  private latestRawRollDeg = 0;
  private latestRawPitchDeg = 0;
  private motionBounce = 0;
  private motionBounceVel = 0;
  private lastAccelMag = 9.81;
  private hasOrientationEvent = false;
  private motionListenersBound = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialPreset?: GraphicsPreset) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectIsSoftwareGl();
    this.graphicsPreset = initialPreset ?? getRecommendedGraphicsPreset();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#090a0d');
    this.scene.fog = new THREE.FogExp2('#090a0d', 0.018);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 1850);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.graphicsPreset !== 'LOW',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyQualityToRenderer();

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Mandatory studio environment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1e0, 2.2);
    this.keyLight.position.set(28, 45, 22);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -45;
    this.keyLight.shadow.camera.right = 45;
    this.keyLight.shadow.camera.top = 45;
    this.keyLight.shadow.camera.bottom = -45;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 140;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x06b6d4, 1.05);
    this.rimLight.position.set(-20, 12, -25);
    this.scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox1 = new THREE.RectAreaLight(0xffffff, 3.2, 8, 2.4);
      softbox1.position.set(0, 4.5, 4);
      softbox1.lookAt(0, 0.5, 0);
      const softbox2 = new THREE.RectAreaLight(0x38bdf8, 2.0, 7, 2);
      softbox2.position.set(-4.5, 3.2, -3.5);
      softbox2.lookAt(0, 0.5, 0);
      this.studioLights.push(softbox1, softbox2);
      this.showcaseGroup.add(softbox1, softbox2);
    }

    // Build Showcase Showroom Pedestal
    this.buildShowcaseStage();
    this.scene.add(this.showcaseGroup);
    this.scene.add(this.raceGroup);
    this.raceGroup.visible = false;

    // Pooled Smoke/Spark Particle System
    this.particleGeo = new THREE.BufferGeometry();
    this.particlePositions = new Float32Array(this.particleCount * 3);
    this.particleVel = new Float32Array(this.particleCount * 3);
    this.particleLife = new Float32Array(this.particleCount);
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3),
    );
    const particleMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.72,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, particleMat);
    this.particlePoints.frustumCulled = false;
    this.raceGroup.add(this.particlePoints);

    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimeMs = performance.now();
    this.startLoop();
  }

  private buildShowcaseStage(): void {
    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Wet midnight asphalt surface + puddle specular roughness map
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 512;
    roadCanvas.height = 512;
    const rCtx = roadCanvas.getContext('2d')!;
    rCtx.fillStyle = '#090b10';
    rCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3200; i++) {
      const shade = 8 + Math.floor(Math.random() * 18);
      rCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
      rCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const roadTex = new THREE.CanvasTexture(roadCanvas);
    roadTex.wrapS = THREE.RepeatWrapping;
    roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(16, 16);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    roadTex.anisotropy = anisotropy;

    const wetCanvas = document.createElement('canvas');
    wetCanvas.width = 256;
    wetCanvas.height = 256;
    const wCtx = wetCanvas.getContext('2d')!;
    wCtx.fillStyle = '#4a4a4a';
    wCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 18; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const rad = 22 + Math.random() * 44;
      const g = wCtx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, '#0a0a0a');
      g.addColorStop(1, 'rgba(74,74,74,0)');
      wCtx.fillStyle = g;
      wCtx.beginPath();
      wCtx.arc(x, y, rad, 0, Math.PI * 2);
      wCtx.fill();
    }
    const wetMap = new THREE.CanvasTexture(wetCanvas);
    wetMap.wrapS = THREE.RepeatWrapping;
    wetMap.wrapT = THREE.RepeatWrapping;
    wetMap.repeat.set(12, 12);

    const floorGeo = new THREE.CircleGeometry(56, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughnessMap: wetMap,
      roughness: 0.24,
      metalness: 0.58,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.showcaseGroup.add(floor);

    // Subtle icy-blue & crimson wet asphalt reflection pools around showcase car
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const gCtx = glowCanvas.getContext('2d')!;
    const blueGrad = gCtx.createRadialGradient(128, 128, 4, 128, 128, 124);
    blueGrad.addColorStop(0, 'rgba(147, 197, 253, 0.34)');
    blueGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
    blueGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    gCtx.fillStyle = blueGrad;
    gCtx.fillRect(0, 0, 256, 256);
    const blueGlowTex = new THREE.CanvasTexture(glowCanvas);
    blueGlowTex.colorSpace = THREE.SRGBColorSpace;

    const headPoolGeo = new THREE.PlaneGeometry(3.6, 5.2);
    headPoolGeo.rotateX(-Math.PI / 2);
    const headPoolMat = new THREE.MeshBasicMaterial({
      map: blueGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const headPool = new THREE.Mesh(headPoolGeo, headPoolMat);
    headPool.position.set(0, 0.025, 3.3);
    this.showcaseGroup.add(headPool);

    // Turntable electric cyan & orange rings
    const ringGeo = new THREE.RingGeometry(3.15, 3.30, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.015;
    this.showcaseGroup.add(ring);

    const outerRingGeo = new THREE.RingGeometry(4.35, 4.39, 64);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.position.y = 0.015;
    this.showcaseGroup.add(outerRing);

    // Distant Trackside "STREET RACING" Billboard & "RACE · DRIVE · WIN" Gantry
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 192;
    const bCtx = bannerCanvas.getContext('2d')!;
    bCtx.fillStyle = '#090b10';
    bCtx.fillRect(0, 0, 512, 192);
    bCtx.strokeStyle = '#334155';
    bCtx.lineWidth = 6;
    bCtx.strokeRect(4, 4, 504, 184);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 4; c++) {
        bCtx.fillStyle = (r + c) % 2 === 0 ? '#e2e8f0' : '#111827';
        bCtx.fillRect(390 + c * 28, 12 + r * 28, 26, 26);
      }
    }
    bCtx.font = 'italic 900 58px "Arial Black", sans-serif';
    bCtx.fillStyle = '#f8fafc';
    bCtx.fillText('STREET', 26, 78);
    bCtx.fillStyle = '#ef4444';
    bCtx.fillText('RACING', 44, 148);
    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    bannerTex.anisotropy = anisotropy;

    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 }),
    );
    boardMesh.position.set(-10.5, 2.5, -14.5);
    boardMesh.rotation.y = 0.35;
    this.showcaseGroup.add(boardMesh);

    const gantryCanvas = document.createElement('canvas');
    gantryCanvas.width = 512;
    gantryCanvas.height = 96;
    const gaCtx = gantryCanvas.getContext('2d')!;
    gaCtx.fillStyle = '#0b0d12';
    gaCtx.fillRect(0, 0, 512, 96);
    gaCtx.font = 'bold 34px Arial, sans-serif';
    gaCtx.fillStyle = '#f8fafc';
    gaCtx.textAlign = 'center';
    gaCtx.textBaseline = 'middle';
    gaCtx.fillText('RACE  •  DRIVE  •  WIN', 256, 48);
    const gantryTex = new THREE.CanvasTexture(gantryCanvas);
    gantryTex.colorSpace = THREE.SRGBColorSpace;

    const gantryTrussMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.8,
      roughness: 0.35,
    });
    const postGeo = new THREE.BoxGeometry(0.35, 6.2, 0.35);
    const pLeft = new THREE.Mesh(postGeo, gantryTrussMat);
    pLeft.position.set(6, 3.1, -18);
    const pRight = new THREE.Mesh(postGeo, gantryTrussMat);
    pRight.position.set(16, 3.1, -18);
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 1.35, 0.3),
      new THREE.MeshStandardMaterial({ map: gantryTex, roughness: 0.35 }),
    );
    header.position.set(11, 5.6, -18);
    this.showcaseGroup.add(pLeft, pRight, header);

    // Distant Illuminated Midnight City Towers (InstancedMesh)
    const towerCount = 28;
    const towerGeo = new THREE.BoxGeometry(1, 1, 1);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.48,
      roughness: 0.5,
      metalness: 0.4,
    });
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < towerCount; i++) {
      const ang = (i / towerCount) * Math.PI * 2;
      const dist = 34 + (i % 4) * 5;
      const h = 10 + (i % 5) * 4.5;
      const w = 2.6 + (i % 3) * 1.1;
      dummy.position.set(Math.cos(ang) * dist, h / 2, Math.sin(ang) * dist);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.computeBoundingSphere();
    this.showcaseGroup.add(towers);
  }

  private applyQualityToRenderer(): void {
    const dprCap =
      this.isSoftwareGl || this.graphicsPreset === 'LOW'
        ? 1.0
        : this.graphicsPreset === 'MEDIUM'
          ? 1.4
          : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dprCap);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.graphicsPreset !== 'LOW';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    this.applyQualityToRenderer();
  }

  public setAudioMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setCameraMode(mode: CameraViewMode): void {
    this.cameraMode = mode;
    this.callbacks.onCameraModeChange?.(mode);
  }

  public cycleCameraMode(): CameraViewMode {
    const order: CameraViewMode[] = ['chase', 'cockpit', 'far', 'hood', 'bumper'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.callbacks.onCameraModeChange?.(this.cameraMode);
    return this.cameraMode;
  }

  public setSteeringSensitivity(val: number): void {
    this.steeringSensitivity = clamp(val, 0.5, 2.0);
  }

  public setTouchControls(controls: Partial<typeof this.touchControls>): void {
    Object.assign(this.touchControls, controls);
  }

  public setTiltSteeringEnabled(enabled: boolean): void {
    this.tiltSteeringEnabled = enabled;
    if (!enabled) {
      this.tiltSteerInput = 0;
    }
  }

  public calibrateTiltZero(): void {
    this.tiltZeroRollDeg = clamp(this.latestRawRollDeg, -25, 25);
    this.tiltZeroPitchDeg = this.latestRawPitchDeg;
    this.tiltSteerInput = 0;
  }

  public async requestDeviceMotionPermission(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    let granted = true;
    try {
      const OrientationCtor = window.DeviceOrientationEvent as
        | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
        | undefined;
      if (OrientationCtor && typeof OrientationCtor.requestPermission === 'function') {
        const res = await OrientationCtor.requestPermission();
        if (res !== 'granted') granted = false;
      }
      const MotionCtor = window.DeviceMotionEvent as
        | (typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
        | undefined;
      if (MotionCtor && typeof MotionCtor.requestPermission === 'function') {
        const res = await MotionCtor.requestPermission();
        if (res !== 'granted') granted = false;
      }
    } catch {
      // Browsers without requestPermission or non-gesture calls continue with standard listeners
    }
    if (granted && !this.motionListenersBound) {
      this.attachMotionListeners();
    }
    return granted;
  }

  public showShowcase(
    vehicle: VehicleCatalogEntry,
    paint: VehiclePaintConfig,
    interactiveGarage: boolean,
  ): void {
    this.sceneMode = 'showcase';
    this.raceStatus = 'idle';
    this.showcaseInteractive = interactiveGarage;
    this.showcaseDist = interactiveGarage ? 5.2 : 5.5;
    this.showcaseGroup.visible = true;
    this.raceGroup.visible = false;

    this.scene.background = new THREE.Color('#070b16');
    this.scene.fog = new THREE.FogExp2('#080d1a', 0.017);
    this.hemiLight.color.setHex(0x60a5fa);
    this.hemiLight.groundColor.setHex(0x090b10);
    this.hemiLight.intensity = 1.05;
    this.keyLight.color.setHex(0xfff5e6);
    this.keyLight.position.set(8, 12, 8);
    this.keyLight.target.position.set(0, 0.5, 0);
    this.rimLight.intensity = 1.45;

    this.audio.updateDriveTelemetry({
      active: false,
      rpm: 900,
      drifting: false,
      nitroActive: false,
      speedKmh: 0,
    });

    if (this.showcaseRig) {
      this.showcaseGroup.remove(this.showcaseRig.root);
      this.showcaseRig.dispose();
    }

    this.showcaseRig = createProceduralVehicle({
      bodyStyle: vehicle.bodyStyle,
      paint,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.showcaseGroup.add(this.showcaseRig.root);
  }

  public startRace(options: StartRaceOptions): void {
    this.audio.unlockAndStart();
    this.clearRaceScene();

    this.sceneMode = 'race';
    this.showcaseGroup.visible = false;
    this.raceGroup.visible = true;
    this.raceMode = options.mode;
    this.aiDifficulty = options.aiDifficulty;
    this.playerUpgrades = options.playerUpgrades;
    this.localPlayerId = options.localUid ?? 'player';
    this.raceVehicleHealth = 100;
    this.raceDriftScore = 0;
    this.lastPlayerGear = 0;
    this.lightningFlashIntensity = 0;

    this.trackDef =
      TRACK_CATALOG.find((t) => t.trackId === options.trackId) ?? TRACK_CATALOG[0];
    this.totalLaps =
      options.mode === 'drag' ? 1 : options.laps ?? this.trackDef.laps;
    this.spline = new TrackSpline(this.trackDef);

    // Track headlights setup
    this.playerHeadlight = new THREE.PointLight(0xe0f2fe, 0, 52, 1.4);
    this.playerSpotLight = new THREE.SpotLight(0xe0f2fe, 0, 75, Math.PI / 5, 0.45, 1.3);
    this.raceGroup.add(this.playerHeadlight, this.playerSpotLight, this.playerSpotLight.target);

    const dhakaZone =
      DHAKA_ZONES.find((z) => z.zoneId === options.dhakaZoneId) ?? DHAKA_ZONES[0];
    const dhakaWeather: DhakaWeatherPreset =
      options.dhakaWeather ?? dhakaZone.defaultWeather;
    const isWetDay = dhakaWeather === 'daylight_wet';
    const isNightDrive = dhakaWeather === 'night_drive';

    // Environment Lighting & Horizon Fog
    if (this.trackDef.environment === 'city_night') {
      this.scene.background = new THREE.Color(
        isWetDay ? '#5BA2E6' : isNightDrive ? '#26447D' : '#E5945A',
      );
      this.scene.fog = new THREE.FogExp2(
        isWetDay ? '#98C7F0' : isNightDrive ? '#2D4C84' : '#D68557',
        isWetDay ? 0.0014 : isNightDrive ? 0.0024 : 0.0021,
      );
      if (isWetDay) {
        this.hemiLight.color.setHex(0xdbeafe);
        this.hemiLight.groundColor.setHex(0x475569);
        this.hemiLight.intensity = 1.25;
        this.keyLight.color.setHex(0xfffbeb);
        this.keyLight.intensity = 2.65;
        this.keyLight.position.set(40, 62, -65);
        this.rimLight.color.setHex(0x38bdf8);
        this.rimLight.intensity = 0.85;
      } else if (isNightDrive) {
        this.hemiLight.color.setHex(0x60a5fa);
        this.hemiLight.groundColor.setHex(0x1e293b);
        this.hemiLight.intensity = 0.88;
        this.keyLight.color.setHex(0xfde68a);
        this.keyLight.intensity = 1.55;
        this.keyLight.position.set(-18, 34, -85);
        this.rimLight.color.setHex(0x3b82f6);
        this.rimLight.intensity = 1.1;
      } else {
        this.hemiLight.color.setHex(0x93c5fd);
        this.hemiLight.groundColor.setHex(0x475569);
        this.hemiLight.intensity = 1.1;
        this.keyLight.color.setHex(0xffc988);
        this.keyLight.intensity = 2.45;
        this.keyLight.position.set(-25, 24, -110);
        this.rimLight.color.setHex(0xf97316);
        this.rimLight.intensity = 0.95;
      }
    } else if (this.trackDef.environment === 'desert_circuit') {
      this.scene.background = new THREE.Color(this.trackDef.skyColor);
      this.scene.fog = new THREE.FogExp2(this.trackDef.fogColor, 0.0038);
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x7c2d12);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.setHex(0xfff7ed);
      this.keyLight.intensity = 2.4;
    } else {
      this.scene.background = new THREE.Color(this.trackDef.skyColor);
      this.scene.fog = new THREE.FogExp2(this.trackDef.fogColor, 0.0038);
      this.hemiLight.color.setHex(0x93c5fd);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.2;
    }

    this.trackEnv = buildTrackEnvironment(
      this.trackDef,
      this.spline,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.graphicsPreset,
      this.trackDef.environment === 'city_night'
        ? { zone: dhakaZone, weather: dhakaWeather }
        : undefined,
    );
    this.raceGroup.add(this.trackEnv.group);

    // Spawn player + opponents
    this.vehicles = [];
    this.remoteTargets.clear();

    if (options.mode === 'multiplayer' || options.mode === 'private_room') {
      const mpPlayers = options.multiplayerRoomPlayers ?? [];
      mpPlayers.forEach((p, idx) => {
        const isLocal = p.uid === this.localPlayerId;
        const cat =
          VEHICLE_CATALOG.find((v) => v.vehicleId === p.vehicleId) ?? VEHICLE_CATALOG[0];
        const spawn = this.spline!.getSpawnTransform(idx);
        const state = this.createInitialVehicleState({
          id: p.uid,
          label: p.username,
          vehicleId: cat.vehicleId,
          paintColor: isLocal ? options.playerPaint.bodyColor : p.paintColor,
          rimStyle: isLocal ? options.playerPaint.rimStyle : 'split_10',
          spoilerStyle: isLocal ? options.playerPaint.spoilerStyle : 'gt_wing',
          isPlayer: isLocal,
          isAI: false,
          spawn,
        });
        this.vehicles.push(state);
        this.spawnVehicleRig(state, isLocal ? options.playerPaint : { ...DEFAULT_PAINT, bodyColor: p.paintColor });
      });
    } else {
      // Player car on grid
      const effectiveOpponents =
        options.mode === 'time_trial'
          ? 0
          : options.mode === 'drag'
            ? 1
            : options.opponentsCount;
      const totalRacers = 1 + effectiveOpponents;
      for (let i = 0; i < totalRacers; i++) {
        const isPlayer = i === totalRacers - 1; // Player starts near back for exciting overtakes
        const spawn = this.spline.getSpawnTransform(i);
        if (isPlayer) {
          const cat =
            VEHICLE_CATALOG.find((v) => v.vehicleId === options.playerVehicleId) ??
            VEHICLE_CATALOG[0];
          const state = this.createInitialVehicleState({
            id: this.localPlayerId,
            label: options.playerName,
            vehicleId: cat.vehicleId,
            paintColor: options.playerPaint.bodyColor,
            rimStyle: options.playerPaint.rimStyle,
            spoilerStyle: options.playerPaint.spoilerStyle,
            isPlayer: true,
            isAI: false,
            spawn,
          });
          this.vehicles.push(state);
          this.spawnVehicleRig(state, options.playerPaint);
        } else {
          const aiCat = VEHICLE_CATALOG[(i + 1) % VEHICLE_CATALOG.length];
          const aiColors = ['#38BDF8', '#F59E0B', '#10B981', '#A855F7', '#F97316'];
          const aiNames = ['K. Takahashi', 'M. Vance', 'S. Lindqvist', 'R. Morales', 'D. Sato'];
          const color = aiColors[i % aiColors.length];
          const state = this.createInitialVehicleState({
            id: `ai_${i}`,
            label: aiNames[i % aiNames.length],
            vehicleId: aiCat.vehicleId,
            paintColor: color,
            rimStyle: 'mesh_5',
            spoilerStyle: 'gt_wing',
            isPlayer: false,
            isAI: true,
            spawn,
          });
          this.vehicles.push(state);
          this.spawnVehicleRig(state, { ...DEFAULT_PAINT, bodyColor: color });
        }
      }
    }

    // Time Trial Ghost Car
    this.ghostPlayback = options.bestGhost ?? [];
    this.bestLapGhost = options.bestGhost ?? [];
    this.currentLapGhost = [];
    this.ghostSampleAccum = 0;

    if (options.mode === 'time_trial' && this.ghostPlayback.length > 0) {
      const cat =
        VEHICLE_CATALOG.find((v) => v.vehicleId === options.playerVehicleId) ??
        VEHICLE_CATALOG[0];
      this.ghostRig = createProceduralVehicle({
        bodyStyle: cat.bodyStyle,
        paint: options.playerPaint,
        ghost: true,
        isSoftwareGl: this.isSoftwareGl,
      });
      this.raceGroup.add(this.ghostRig.root);
    }

    void this.rapierBridge.init(this.vehicles);

    this.raceElapsedMs = 0;
    this.countdownSec = options.mode === 'multiplayer' || options.mode === 'private_room' ? 0 : 3.2;
    this.lastCountdownBeep = 4;
    this.raceStatus = this.countdownSec > 0 ? 'countdown' : 'racing';

    // Snap camera behind player immediately
    const player = this.vehicles.find((v) => v.isPlayer);
    if (player) {
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      this.camera.position.set(player.x - fx * 7, player.y + 3.2, player.z - fz * 7);
      this.camera.lookAt(player.x + fx * 6, player.y + 1.0, player.z + fz * 6);
    }

    this.emitTelemetry();
  }

  public startOpenWorld(options: StartOpenWorldOptions): void {
    this.audio.unlockAndStart();
    this.clearRaceScene();

    this.sceneMode = 'race';
    this.showcaseGroup.visible = false;
    this.raceGroup.visible = true;
    this.raceMode = options.mode ?? 'open_world';
    this.playerUpgrades = options.playerUpgrades;
    this.localPlayerId = options.localUid ?? 'player';
    this.spline = null;

    this.openWorldWeather = options.weather ?? 'clear';
    this.openWorldAutoTime = Boolean(options.autoTimeCycle);
    this.openWorldTimeAccum = 0;
    this.openWorldWantedLevel = options.initialWantedLevel ?? 0;
    this.openWorldEscapeSec = 0;
    this.openWorldPoliceDist = 999;
    this.openWorldVehicleHealth = 100;
    this.openWorldDriftScore = 0;
    this.openWorldBestTrapKmh = 0;
    this.openWorldTrapCooldown = 0;
    this.openWorldNearbyLoc = null;
    this.openWorldWaypointId = 'loc_bridge_trap';
    this.headlightsOn = this.openWorldWeather !== 'clear';
    this.lastPlayerGear = 0;
    this.lightningFlashIntensity = 0;

    this.openWorldRoadNet = new OpenWorldRoadNetwork(OPEN_WORLD_ROAD_SEGMENTS);
    this.openWorldEnv = buildOpenWorldEnvironment(
      this.openWorldRoadNet,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.graphicsPreset,
    );
    this.raceGroup.add(this.openWorldEnv.group);

    // Reusable zero-GC headlight fill for night/rain/fog
    this.playerHeadlight = new THREE.PointLight(0xe0f2fe, 0, 52, 1.4);
    this.playerSpotLight = new THREE.SpotLight(0xe0f2fe, 0, 82, Math.PI / 5, 0.42, 1.25);
    this.raceGroup.add(this.playerHeadlight, this.playerSpotLight, this.playerSpotLight.target);

    this.openWorldTraffic = createInitialTrafficPool(this.openWorldRoadNet, 18);
    this.openWorldPolice = [
      {
        id: 'police_1',
        active: false,
        x: -360,
        y: 0,
        z: -450,
        vx: 0,
        vz: 0,
        heading: Math.PI * 0.5,
        speedKmh: 0,
        steerAngle: 0,
        wheelSpin: 0,
      },
      {
        id: 'police_2',
        active: false,
        x: -540,
        y: 0,
        z: -450,
        vx: 0,
        vz: 0,
        heading: Math.PI * 0.5,
        speedKmh: 0,
        steerAngle: 0,
        wheelSpin: 0,
      },
    ];

    const startCity =
      OPEN_WORLD_CITIES.find((c) => c.cityId === options.startCityId) ??
      OPEN_WORLD_CITIES[0];

    const spawnByCity: Record<OpenWorldCityId, { x: number; y: number; z: number; heading: number }> = {
      metro_city: { x: -565, y: 0, z: -450, heading: Math.PI * 0.5 },
      ocean_city: { x: 470, y: 0, z: -450, heading: 0 },
      mountain_city: { x: -450, y: 0, z: 280, heading: Math.PI * 0.5 },
      industrial_city: { x: 350, y: 0, z: 450, heading: Math.PI * 0.5 },
    };
    const spawn = spawnByCity[startCity.cityId];

    this.vehicles = [];
    this.remoteTargets.clear();

    const cat =
      VEHICLE_CATALOG.find((v) => v.vehicleId === options.playerVehicleId) ??
      VEHICLE_CATALOG[0];
    const playerState = this.createInitialVehicleState({
      id: this.localPlayerId,
      label: options.playerName,
      vehicleId: cat.vehicleId,
      paintColor: options.playerPaint.bodyColor,
      rimStyle: options.playerPaint.rimStyle,
      spoilerStyle: options.playerPaint.spoilerStyle,
      isPlayer: true,
      isAI: false,
      spawn,
    });
    this.vehicles.push(playerState);
    this.spawnVehicleRig(playerState, options.playerPaint);

    this.applyOpenWorldLighting();
    if (options.initialWantedLevel && options.initialWantedLevel > 0) {
      this.activatePolicePursuit(options.initialWantedLevel);
    }

    this.raceElapsedMs = 0;
    this.countdownSec = 0;
    this.raceStatus = 'racing';

    const fx = Math.sin(playerState.heading);
    const fz = Math.cos(playerState.heading);
    this.camera.position.set(
      playerState.x - fx * 7,
      playerState.y + 3.2,
      playerState.z - fz * 7,
    );
    this.camera.lookAt(
      playerState.x + fx * 6,
      playerState.y + 1.0,
      playerState.z + fz * 6,
    );

    this.emitTelemetry();
  }

  private applyOpenWorldLighting(): void {
    if (!this.openWorldEnv) return;
    this.openWorldEnv.applyWeather(this.openWorldWeather);

    if (this.openWorldWeather === 'night') {
      this.scene.background = new THREE.Color('#091326');
      this.scene.fog = new THREE.FogExp2('#0d1b36', 0.0022);
      this.hemiLight.color.setHex(0x60a5fa);
      this.hemiLight.groundColor.setHex(0x0f172a);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 0.95;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.9;
      if (this.playerHeadlight) this.playerHeadlight.intensity = 5.5;
    } else if (this.openWorldWeather === 'sunset') {
      this.scene.background = new THREE.Color('#e08b58');
      this.scene.fog = new THREE.FogExp2('#d97d54', 0.0018);
      this.hemiLight.color.setHex(0xfdba74);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 1.05;
      this.keyLight.color.setHex(0xffedd5);
      this.keyLight.intensity = 2.45;
      this.rimLight.color.setHex(0xf97316);
      this.rimLight.intensity = 1.05;
      if (this.playerHeadlight) this.playerHeadlight.intensity = 1.5;
    } else if (this.openWorldWeather === 'rain') {
      this.scene.background = new THREE.Color('#273449');
      this.scene.fog = new THREE.FogExp2('#334155', 0.0028);
      this.hemiLight.color.setHex(0x94a3b8);
      this.hemiLight.groundColor.setHex(0x1e293b);
      this.hemiLight.intensity = 0.9;
      this.keyLight.color.setHex(0xcbd5e1);
      this.keyLight.intensity = 1.35;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.85;
      if (this.playerHeadlight) this.playerHeadlight.intensity = 3.8;
    } else if (this.openWorldWeather === 'fog') {
      this.scene.background = new THREE.Color('#64748b');
      this.scene.fog = new THREE.FogExp2('#64748b', 0.0048);
      this.hemiLight.color.setHex(0xe2e8f0);
      this.hemiLight.groundColor.setHex(0x475569);
      this.hemiLight.intensity = 1.1;
      this.keyLight.color.setHex(0xf8fafc);
      this.keyLight.intensity = 1.45;
      this.rimLight.color.setHex(0x94a3b8);
      this.rimLight.intensity = 0.65;
      if (this.playerHeadlight) this.playerHeadlight.intensity = 2.8;
    } else {
      // Clear daylight
      this.scene.background = new THREE.Color('#5da9e9');
      this.scene.fog = new THREE.FogExp2('#8cc4f0', 0.0012);
      this.hemiLight.color.setHex(0xe0f2fe);
      this.hemiLight.groundColor.setHex(0x334155);
      this.hemiLight.intensity = 1.25;
      this.keyLight.color.setHex(0xfffbeb);
      this.keyLight.intensity = 2.55;
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 0.75;
    }
    if (this.playerHeadlight) {
      const baseBeam =
        this.openWorldWeather === 'night'
          ? 5.5
          : this.openWorldWeather === 'rain'
            ? 3.8
            : this.openWorldWeather === 'fog'
              ? 2.8
              : this.openWorldWeather === 'sunset'
                ? 1.5
                : 1.2;
      this.playerHeadlight.intensity = this.headlightsOn ? baseBeam : 0;
    }
    if (this.playerSpotLight) {
      this.playerSpotLight.intensity = this.headlightsOn ? 8.5 : 0;
    }
  }

  public toggleHeadlights(): boolean {
    this.headlightsOn = !this.headlightsOn;
    if (this.raceMode === 'open_world' || this.raceMode === 'police_chase') {
      this.applyOpenWorldLighting();
    } else {
      if (this.playerHeadlight) this.playerHeadlight.intensity = this.headlightsOn ? 2.6 : 0;
      if (this.playerSpotLight) this.playerSpotLight.intensity = this.headlightsOn ? 7.0 : 0;
    }
    this.emitTelemetry();
    return this.headlightsOn;
  }

  public setOpenWorldWeather(weather: OpenWorldWeatherMode): void {
    this.openWorldWeather = weather;
    this.applyOpenWorldLighting();
    this.emitTelemetry();
  }

  public cycleOpenWorldWeather(): OpenWorldWeatherMode {
    const order: OpenWorldWeatherMode[] = ['clear', 'sunset', 'night', 'rain', 'fog'];
    const idx = order.indexOf(this.openWorldWeather);
    this.openWorldWeather = order[(idx + 1) % order.length];
    this.applyOpenWorldLighting();
    this.emitTelemetry();
    return this.openWorldWeather;
  }

  public setOpenWorldAutoTime(enabled: boolean): void {
    this.openWorldAutoTime = enabled;
    this.emitTelemetry();
  }

  public setOpenWorldWaypoint(locId: string | null): void {
    this.openWorldWaypointId = locId;
    this.emitTelemetry();
  }

  public teleportOpenWorld(x: number, z: number, heading = 0): void {
    const player = this.vehicles.find((v) => v.isPlayer);
    if (!player || (this.raceMode !== 'open_world' && this.raceMode !== 'police_chase')) return;
    const surf = this.openWorldRoadNet?.querySurface(x, z);
    player.x = x;
    player.z = z;
    player.y = surf && surf.distToRoad < 24 ? surf.roadY : 0;
    player.vx = 0;
    player.vz = 0;
    player.speedMs = 0;
    player.speedKmh = 0;
    player.heading = heading;
    const fx = Math.sin(heading);
    const fz = Math.cos(heading);
    this.camera.position.set(player.x - fx * 7, player.y + 3.2, player.z - fz * 7);
    this.camera.lookAt(player.x + fx * 6, player.y + 1.0, player.z + fz * 6);
    this.emitTelemetry();
  }

  public togglePolicePursuit(): void {
    if (this.raceMode !== 'open_world' && this.raceMode !== 'police_chase') return;
    if (this.openWorldWantedLevel > 0) {
      this.openWorldWantedLevel = 0;
      this.openWorldEscapeSec = 0;
      this.openWorldPolice.forEach((p) => {
        p.active = false;
      });
    } else {
      this.activatePolicePursuit(1);
    }
    this.emitTelemetry();
  }

  private activatePolicePursuit(level: number): void {
    const player = this.vehicles.find((v) => v.isPlayer);
    if (!player) return;
    this.openWorldWantedLevel = clamp(level, 1, 3);
    this.openWorldEscapeSec = 0;
    this.openWorldPolice.forEach((p, idx) => {
      if (!p.active) {
        const backHeading = player.heading + Math.PI + (idx === 0 ? -0.3 : 0.3);
        p.x = player.x + Math.sin(backHeading) * (75 + idx * 25);
        p.z = player.z + Math.cos(backHeading) * (75 + idx * 25);
        p.y = player.y;
        p.heading = player.heading;
        p.vx = Math.sin(p.heading) * 28;
        p.vz = Math.cos(p.heading) * 28;
        p.active = true;
      }
    });
  }

  public repairOpenWorldVehicle(): void {
    if (this.raceMode !== 'open_world' && this.raceMode !== 'police_chase') return;
    this.openWorldVehicleHealth = 100;
    const player = this.vehicles.find((v) => v.isPlayer);
    if (player) {
      player.nitro = 100;
    }
    this.emitTelemetry();
  }

  public getOpenWorldWeather(): OpenWorldWeatherMode {
    return this.openWorldWeather;
  }

  public applyMultiplayerSnapshot(snapshot: {
    elapsedMs: number;
    cars: MultiplayerCarSnapshot[];
  }): void {
    if (this.sceneMode !== 'race') return;
    this.raceElapsedMs = snapshot.elapsedMs;
    for (const car of snapshot.cars) {
      this.remoteTargets.set(car.uid, car);
      const existing = this.vehicles.find((v) => v.id === car.uid);
      if (existing) {
        if (!existing.isPlayer) {
          existing.lap = car.lap;
          existing.checkpointIndex = car.checkpointIndex;
          existing.totalProgress = car.totalProgress;
          existing.finished = car.finished;
          existing.finishTimeMs = car.finishTimeMs ?? 0;
          existing.braking = car.braking;
          existing.nitroActive = car.nitroActive;
          existing.drifting = car.drifting;
          existing.speedKmh = car.speedKmh;
        } else {
          // Server-authoritative checkpoint/lap confirmation for local player
          existing.lap = Math.max(existing.lap, car.lap);
          if (car.finished && !existing.finished) {
            existing.finished = true;
            existing.finishTimeMs = car.finishTimeMs ?? snapshot.elapsedMs;
          }
        }
      }
    }
  }

  public setPaused(paused: boolean): void {
    if (this.sceneMode !== 'race') return;
    if (this.raceStatus === 'finished') return;
    this.raceStatus = paused ? 'paused' : this.countdownSec > 0 ? 'countdown' : 'racing';
    if (paused) {
      this.audio.updateDriveTelemetry({
        active: false,
        rpm: 900,
        drifting: false,
        nitroActive: false,
        speedKmh: 0,
      });
    }
    this.emitTelemetry();
  }

  private createInitialVehicleState(params: {
    id: string;
    label: string;
    vehicleId: string;
    paintColor: string;
    rimStyle: VehiclePaintConfig['rimStyle'];
    spoilerStyle: VehiclePaintConfig['spoilerStyle'];
    isPlayer: boolean;
    isAI: boolean;
    spawn: { x: number; y: number; z: number; heading: number };
  }): VehiclePhysicsState {
    return {
      id: params.id,
      label: params.label,
      vehicleId: params.vehicleId,
      paintColor: params.paintColor,
      rimStyle: params.rimStyle,
      spoilerStyle: params.spoilerStyle,
      isPlayer: params.isPlayer,
      isAI: params.isAI,
      x: params.spawn.x,
      y: params.spawn.y,
      z: params.spawn.z,
      heading: params.spawn.heading,
      vx: 0,
      vz: 0,
      speedMs: 0,
      speedKmh: 0,
      rpm: 950,
      gear: 0,
      steerAngle: 0,
      wheelSpin: 0,
      nitro: 100,
      nitroActive: false,
      drifting: false,
      driftAngle: 0,
      braking: false,
      pitch: 0,
      roll: 0,
      lap: 1,
      checkpointIndex: 0,
      totalCheckpointsPassed: 0,
      trackProgress: 0,
      totalProgress: 0,
      finished: false,
      finishTimeMs: 0,
      bestLapMs: 0,
      currentLapStartMs: 0,
      wrongWay: false,
    };
  }

  private spawnVehicleRig(state: VehiclePhysicsState, paint: VehiclePaintConfig): void {
    const cat =
      VEHICLE_CATALOG.find((v) => v.vehicleId === state.vehicleId) ?? VEHICLE_CATALOG[0];
    const rig = createProceduralVehicle({
      bodyStyle: cat.bodyStyle,
      paint,
      isSoftwareGl: this.isSoftwareGl,
    });
    rig.root.position.set(state.x, state.y, state.z);
    rig.root.rotation.y = state.heading;
    this.raceGroup.add(rig.root);
    this.vehicleRigs.set(state.id, rig);
  }

  private clearRaceScene(): void {
    for (const rig of this.vehicleRigs.values()) {
      this.raceGroup.remove(rig.root);
      rig.dispose();
    }
    this.vehicleRigs.clear();

    if (this.ghostRig) {
      this.raceGroup.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }

    if (this.trackEnv) {
      this.raceGroup.remove(this.trackEnv.group);
      this.trackEnv.dispose();
      this.trackEnv = null;
    }
    if (this.openWorldEnv) {
      this.raceGroup.remove(this.openWorldEnv.group);
      this.openWorldEnv.dispose();
      this.openWorldEnv = null;
    }
    if (this.playerHeadlight) {
      this.raceGroup.remove(this.playerHeadlight);
      this.playerHeadlight = null;
    }
    if (this.playerSpotLight) {
      this.raceGroup.remove(this.playerSpotLight.target);
      this.raceGroup.remove(this.playerSpotLight);
      this.playerSpotLight = null;
    }
    this.openWorldRoadNet = null;
    this.openWorldTraffic = [];
    this.openWorldPolice = [];
    this.vehicles = [];
    this.rapierBridge.dispose();
  }

  private readPlayerInput(): VehicleControlInput {
    let throttle = this.touchControls.throttle;
    let brake = this.touchControls.brake;
    let steering = this.touchControls.steering;
    let handbrake = this.touchControls.handbrake;
    let nitro = this.touchControls.nitro;

    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) throttle = 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) brake = 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) steering += 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) steering -= 1;
    if (this.heldKeys.has('Space')) handbrake = true;
    if (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) nitro = true;

    // Gamepad support (standard mapping)
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gamepads[0];
    if (gp) {
      if (gp.buttons[7]?.value > 0.1) throttle = Math.max(throttle, gp.buttons[7].value);
      if (gp.buttons[6]?.value > 0.1) brake = Math.max(brake, gp.buttons[6].value);
      if (Math.abs(gp.axes[0] ?? 0) > 0.12) steering = -(gp.axes[0] ?? 0);
      if (gp.buttons[0]?.pressed) handbrake = true;
      if (gp.buttons[1]?.pressed || gp.buttons[2]?.pressed) nitro = true;
    }

    if (this.tiltSteeringEnabled && Math.abs(steering) < 0.01) {
      steering = this.tiltSteerInput;
    }

    return {
      sequence: ++this.inputSeq,
      throttle: clamp(throttle, 0, 1),
      brake: clamp(brake, 0, 1),
      steering: clamp(steering * this.steeringSensitivity, -1, 1),
      handbrake,
      nitro,
      timestampMs: Date.now(),
    };
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.elapsedSec += dt;

      // FPS tracker
      this.fpsAccum += rawDt;
      this.fpsFrames += 1;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsAccum = 0;
        this.fpsFrames = 0;
      }

      if (this.sceneMode === 'showcase') {
        this.updateShowcase(dt);
      } else {
        this.updateRace(dt);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMotionSpring(dt: number): void {
    const stiffness = 110;
    const damping = 11;
    const accel = -stiffness * this.motionBounce - damping * this.motionBounceVel;
    this.motionBounceVel += accel * dt;
    this.motionBounce = clamp(this.motionBounce + this.motionBounceVel * dt, -0.35, 0.35);
  }

  private updateShowcase(dt: number): void {
    this.updateMotionSpring(dt);
    if (!this.showcaseInteractive) {
      this.showcaseTargetYaw += dt * 0.14;
    }
    this.showcaseYaw = damp(this.showcaseYaw, this.showcaseTargetYaw, 8, dt);
    this.showcasePitch = damp(this.showcasePitch, this.showcaseTargetPitch, 8, dt);

    const motionYaw = this.showcaseYaw + this.tiltRollNorm * 0.16;
    const motionPitch = clamp(this.showcasePitch + this.tiltPitchNorm * 0.08, 0.06, 0.72);

    const cx = Math.sin(motionYaw) * Math.cos(motionPitch) * this.showcaseDist;
    const cy = Math.sin(motionPitch) * this.showcaseDist + 0.62;
    const cz = Math.cos(motionYaw) * Math.cos(motionPitch) * this.showcaseDist;

    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 0.58, 0);

    if (this.showcaseRig) {
      this.showcaseRig.chassisGroup.rotation.z = damp(
        this.showcaseRig.chassisGroup.rotation.z,
        -this.tiltRollNorm * 0.11,
        10,
        dt,
      );
      this.showcaseRig.chassisGroup.rotation.x = damp(
        this.showcaseRig.chassisGroup.rotation.x,
        this.tiltPitchNorm * 0.07,
        10,
        dt,
      );
      this.showcaseRig.chassisGroup.position.y = this.motionBounce * 0.09;
      for (const pivot of this.showcaseRig.frontWheelPivots) {
        pivot.rotation.y = damp(pivot.rotation.y, -this.tiltRollNorm * 0.44, 12, dt);
      }
    }
  }

  private updateRace(dt: number): void {
    if (this.trackEnv) {
      this.trackEnv.update(this.elapsedSec);
    }

    if (this.raceStatus === 'paused') {
      return;
    }

    if (this.raceStatus === 'countdown') {
      this.countdownSec -= dt;
      const ceilVal = Math.ceil(this.countdownSec);
      if (ceilVal < this.lastCountdownBeep && ceilVal >= 1) {
        this.lastCountdownBeep = ceilVal;
        this.audio.playCountdownTone(false);
      }
      if (this.countdownSec <= 0) {
        this.countdownSec = 0;
        this.raceStatus = 'racing';
        this.audio.playCountdownTone(true);
      }
      this.updateCameraFollow(dt);
      this.telemetryTimer += dt;
      if (this.telemetryTimer >= 0.05) {
        this.telemetryTimer = 0;
        this.emitTelemetry();
      }
      return;
    }

    const isFreeRoamMode =
      (this.raceMode === 'open_world' || this.raceMode === 'police_chase') &&
      Boolean(this.openWorldRoadNet && this.openWorldEnv);

    if (this.raceStatus === 'racing' && isFreeRoamMode && this.openWorldRoadNet && this.openWorldEnv) {
      const fixedStep = 1 / 60;
      this.physicsAccumulator += dt;
      const playerInput = this.readPlayerInput();
      const player = this.vehicles.find((v) => v.isPlayer);

      // Thunderstorm lightning pulse during rain weather
      if (this.openWorldWeather === 'rain') {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 5.5 + Math.random() * 8.5;
          this.lightningFlashIntensity = 1.0;
        }
      }
      if (this.lightningFlashIntensity > 0) {
        this.lightningFlashIntensity = Math.max(0, this.lightningFlashIntensity - dt * 4.5);
        this.hemiLight.intensity = 0.9 + this.lightningFlashIntensity * 2.4;
      }

      // Auto day/night weather progression when enabled
      if (this.openWorldAutoTime) {
        this.openWorldTimeAccum += dt;
        if (this.openWorldTimeAccum >= 45) {
          this.openWorldTimeAccum = 0;
          const cycle: OpenWorldWeatherMode[] = ['clear', 'sunset', 'night', 'rain'];
          const next = cycle[(cycle.indexOf(this.openWorldWeather) + 1) % cycle.length];
          this.setOpenWorldWeather(next);
        }
      }

      if (this.openWorldTrapCooldown > 0) {
        this.openWorldTrapCooldown = Math.max(0, this.openWorldTrapCooldown - dt);
      }

      while (this.physicsAccumulator >= fixedStep) {
        this.physicsAccumulator -= fixedStep;
        this.raceElapsedMs += fixedStep * 1000;

        if (player) {
          const cat =
            VEHICLE_CATALOG.find((c) => c.vehicleId === player.vehicleId) ?? VEHICLE_CATALOG[0];
          const specs = computeEffectiveVehicleSpecs(cat.specifications, this.playerUpgrades);
          const res = stepOpenWorldVehiclePhysics(
            player,
            playerInput,
            specs,
            this.openWorldRoadNet,
            this.openWorldWeather,
            this.openWorldEnv.obstacles,
            fixedStep,
          );

          if (res.barrierHit) {
            this.cameraShake = Math.max(this.cameraShake, res.hitIntensity * 0.45);
            this.audio.playImpact(res.hitIntensity);
            this.openWorldVehicleHealth = Math.max(
              15,
              this.openWorldVehicleHealth - res.hitIntensity * 6,
            );
          }

          stepOpenWorldTraffic(
            this.openWorldTraffic,
            this.openWorldRoadNet,
            player,
            this.raceElapsedMs / 1000,
            fixedStep,
          );

          if (this.openWorldWantedLevel > 0) {
            this.openWorldPoliceDist = stepPoliceUnits(
              this.openWorldPolice,
              player,
              this.openWorldRoadNet,
              fixedStep,
            );
            if (this.openWorldPoliceDist > 240) {
              this.openWorldEscapeSec += fixedStep;
              if (this.openWorldEscapeSec >= 8) {
                this.openWorldWantedLevel = 0;
                this.openWorldEscapeSec = 0;
                this.openWorldPolice.forEach((p) => {
                  p.active = false;
                });
              }
            } else {
              this.openWorldEscapeSec = Math.max(0, this.openWorldEscapeSec - fixedStep * 0.5);
            }
          }
        }
      }

      if (player) {
        // Check discoverable activities & beacons
        let nearestLoc: OpenWorldLocation | null = null;
        let nearestDist = Infinity;
        for (const loc of OPEN_WORLD_LOCATIONS) {
          const d = Math.hypot(player.x - loc.x, player.z - loc.z);
          if (d <= loc.radius && d < nearestDist) {
            nearestDist = d;
            nearestLoc = loc;
          }
        }
        this.openWorldNearbyLoc = nearestLoc;

        if (nearestLoc) {
          if (nearestLoc.type === 'speed_trap' && this.openWorldTrapCooldown <= 0 && player.speedKmh > 120) {
            this.openWorldTrapCooldown = 8;
            if (player.speedKmh > this.openWorldBestTrapKmh) {
              this.openWorldBestTrapKmh = player.speedKmh;
            }
            if (player.speedKmh >= 165) {
              this.activatePolicePursuit(player.speedKmh >= 225 ? 2 : 1);
            }
          } else if (nearestLoc.type === 'drift_zone' && player.drifting && player.speedKmh > 35) {
            this.openWorldDriftScore += Math.round(player.speedKmh * dt * 1.4);
          } else if (nearestLoc.type === 'viewpoint' && !this.openWorldDiscoveredIds.has(nearestLoc.id)) {
            this.openWorldDiscoveredIds.add(nearestLoc.id);
            this.callbacks.onOpenWorldDiscovery?.(nearestLoc, 200);
          }
        }

        // Update streamed zones, traffic meshes, police interceptors & rain
        this.openWorldLoadedZones = this.openWorldEnv.update(
          player.x,
          player.z,
          this.elapsedSec,
          dt,
          this.openWorldWeather,
          this.openWorldTraffic,
          this.openWorldPolice,
          this.openWorldWaypointId,
        );

        if (this.playerHeadlight) {
          const fx = Math.sin(player.heading);
          const fz = Math.cos(player.heading);
          this.playerHeadlight.position.set(player.x + fx * 8, player.y + 2.2, player.z + fz * 8);
          if (this.playerSpotLight) {
            this.playerSpotLight.position.set(player.x + fx * 2.2, player.y + 0.85, player.z + fz * 2.2);
            this.playerSpotLight.target.position.set(player.x + fx * 24, player.y + 0.2, player.z + fz * 24);
          }
        }
      }
    } else if (this.raceStatus === 'racing' && this.spline) {
      const fixedStep = 1 / 60;
      this.physicsAccumulator += dt;
      const playerInput = this.readPlayerInput();

      if (
        (this.raceMode === 'multiplayer' || this.raceMode === 'private_room') &&
        this.callbacks.onMultiplayerInput
      ) {
        this.callbacks.onMultiplayerInput(playerInput);
      }

      while (this.physicsAccumulator >= fixedStep) {
        this.physicsAccumulator -= fixedStep;
        this.raceElapsedMs += fixedStep * 1000;

        for (let i = 0; i < this.vehicles.length; i++) {
          const v = this.vehicles[i];
          const cat =
            VEHICLE_CATALOG.find((c) => c.vehicleId === v.vehicleId) ?? VEHICLE_CATALOG[0];

          if (v.isPlayer) {
            const specs = computeEffectiveVehicleSpecs(cat.specifications, this.playerUpgrades);
            const res = stepVehiclePhysics(
              v,
              playerInput,
              specs,
              this.spline,
              this.totalLaps,
              this.raceElapsedMs,
              fixedStep,
            );

            if (res.barrierHit) {
              this.cameraShake = Math.max(this.cameraShake, res.hitIntensity * 0.45);
              this.audio.playImpact(res.hitIntensity);
              this.raceVehicleHealth = Math.max(20, this.raceVehicleHealth - res.hitIntensity * 5.5);
            }
            if (v.drifting && v.speedKmh > 30) {
              this.raceDriftScore += Math.round(v.speedKmh * fixedStep * 1.35);
            }

            if (this.raceMode === 'time_trial') {
              this.ghostSampleAccum += fixedStep;
              if (this.ghostSampleAccum >= 0.1) {
                this.ghostSampleAccum = 0;
                this.currentLapGhost.push({
                  timeMs: this.raceElapsedMs - v.currentLapStartMs,
                  x: v.x,
                  y: v.y,
                  z: v.z,
                  heading: v.heading,
                });
              }
              if (res.lapCompleted) {
                if (res.newLapTimeMs && v.bestLapMs === res.newLapTimeMs) {
                  this.bestLapGhost = [...this.currentLapGhost];
                  this.ghostPlayback = this.bestLapGhost;
                }
                this.currentLapGhost = [];
              }
            }

            if (v.finished && this.raceStatus === 'racing') {
              this.finishRace();
            }
          } else if (v.isAI) {
            const aiInput = computeAIControlInput(
              v,
              this.vehicles,
              this.spline,
              this.aiDifficulty,
              i,
              this.inputSeq,
            );
            stepVehiclePhysics(
              v,
              aiInput,
              cat.specifications,
              this.spline,
              this.totalLaps,
              this.raceElapsedMs,
              fixedStep,
            );
          } else {
            // Remote multiplayer car interpolation toward authoritative snapshot
            const target = this.remoteTargets.get(v.id);
            if (target) {
              v.x = damp(v.x, target.x, 12, fixedStep);
              v.y = damp(v.y, target.y, 12, fixedStep);
              v.z = damp(v.z, target.z, 12, fixedStep);
              v.heading = damp(v.heading, target.heading, 12, fixedStep);
              v.steerAngle = damp(v.steerAngle, target.steerAngle, 12, fixedStep);
              v.wheelSpin += (target.speedKmh / 3.6 / 0.34) * fixedStep;
            }
          }
        }

        const impacts = resolveCarCollisions(this.vehicles);
        for (const imp of impacts) {
          if (imp.a === this.localPlayerId || imp.b === this.localPlayerId) {
            this.cameraShake = Math.max(this.cameraShake, imp.intensity * 0.55);
            this.audio.playImpact(imp.intensity);
            this.raceVehicleHealth = Math.max(20, this.raceVehicleHealth - imp.intensity * 6);
          }
        }

        this.rapierBridge.step(this.vehicles);
      }
    }

    // Sync 3D visual rigs, wheels, brake lights, nitro flames, and particles
    this.syncVehicleRigs(dt);
    this.updateParticles(dt);
    this.updateGhostPlayback();
    this.updateCameraFollow(dt);

    const player = this.vehicles.find((v) => v.isPlayer);
    if (player) {
      // Keep shadow light centered around player for crisp shadows
      this.keyLight.position.set(player.x + 28, player.y + 42, player.z + 22);
      this.keyLight.target.position.set(player.x, player.y, player.z);

      if (this.playerHeadlight && this.raceMode !== 'open_world' && this.raceMode !== 'police_chase') {
        const fx = Math.sin(player.heading);
        const fz = Math.cos(player.heading);
        this.playerHeadlight.position.set(player.x + fx * 8, player.y + 2.1, player.z + fz * 8);
        this.playerHeadlight.intensity = this.headlightsOn ? 2.4 : 0;
        if (this.playerSpotLight) {
          this.playerSpotLight.position.set(player.x + fx * 2.2, player.y + 0.85, player.z + fz * 2.2);
          this.playerSpotLight.target.position.set(player.x + fx * 24, player.y + 0.2, player.z + fz * 24);
          this.playerSpotLight.intensity = this.headlightsOn ? 6.8 : 0;
        }
      }

      if (this.raceStatus === 'racing' && player.gear > this.lastPlayerGear && player.gear > 1) {
        this.audio.playGearShift();
      }
      this.lastPlayerGear = player.gear;

      this.audio.updateDriveTelemetry({
        active: this.raceStatus === 'racing',
        rpm: player.rpm,
        drifting: player.drifting,
        nitroActive: player.nitroActive,
        speedKmh: player.speedKmh,
      });
    }

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.05) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }
  }

  private finishRace(): void {
    this.raceStatus = 'finished';
    // Assign finish times to unfinished AI for complete standings
    for (const v of this.vehicles) {
      if (!v.finished) {
        const remainingFrac = Math.max(0.05, this.totalLaps - v.totalProgress);
        v.finishTimeMs = Math.round(
          this.raceElapsedMs + remainingFrac * 22000,
        );
      }
    }
    this.audio.updateDriveTelemetry({
      active: false,
      rpm: 900,
      drifting: false,
      nitroActive: false,
      speedKmh: 0,
    });
    const standings = this.computeStandings();
    const player = this.vehicles.find((v) => v.isPlayer);
    this.emitTelemetry();
    this.callbacks.onRaceFinish({
      standings,
      bestLapMs: player?.bestLapMs ?? 0,
      ghostSamples: this.bestLapGhost,
    });
  }

  private syncVehicleRigs(dt: number): void {
    this.updateMotionSpring(dt);
    for (const v of this.vehicles) {
      const rig = this.vehicleRigs.get(v.id);
      if (!rig) continue;

      rig.root.visible = !(v.isPlayer && this.cameraMode === 'cockpit');
      rig.root.position.set(v.x, v.y, v.z);
      rig.root.rotation.y = v.heading;
      rig.chassisGroup.rotation.x = v.pitch + (v.isPlayer ? this.tiltPitchNorm * 0.02 : 0);
      rig.chassisGroup.rotation.z = v.roll + (v.isPlayer ? -this.tiltRollNorm * 0.032 : 0);
      rig.chassisGroup.position.y = v.isPlayer ? this.motionBounce * 0.06 : 0;

      for (const pivot of rig.frontWheelPivots) {
        pivot.rotation.y = v.steerAngle;
      }
      for (const wheel of rig.wheelMeshes) {
        wheel.rotation.x = v.wheelSpin;
      }

      rig.tailLightMaterial.emissiveIntensity = v.braking ? 4.2 : 1.3;
      if (v.isPlayer) {
        rig.headLightMaterial.emissiveIntensity = this.headlightsOn ? 3.8 : 0.35;
      }

      for (const flame of rig.nitroFlames) {
        flame.visible = v.nitroActive;
        if (v.nitroActive) {
          const pulse = 0.85 + Math.sin(this.elapsedSec * 45) * 0.25;
          flame.scale.set(1, 1, pulse);
        }
      }

      // Emit tire smoke during drift
      if (v.drifting && v.speedKmh > 30 && Math.random() < 0.75) {
        const fx = Math.sin(v.heading);
        const fz = Math.cos(v.heading);
        const rx = fz;
        const rz = -fx;
        for (const side of [-0.9, 0.9]) {
          this.spawnParticle(
            v.x - fx * 1.4 + rx * side,
            v.y + 0.22,
            v.z - fz * 1.4 + rz * side,
            (Math.random() - 0.5) * 1.2,
            0.8 + Math.random() * 0.8,
            (Math.random() - 0.5) * 1.2,
          );
        }
      }
    }
    void dt;
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
  ): void {
    const idx = this.particleCursor;
    this.particleCursor = (this.particleCursor + 1) % this.particleCount;
    this.particlePositions[idx * 3] = x;
    this.particlePositions[idx * 3 + 1] = y;
    this.particlePositions[idx * 3 + 2] = z;
    this.particleVel[idx * 3] = vx;
    this.particleVel[idx * 3 + 1] = vy;
    this.particleVel[idx * 3 + 2] = vz;
    this.particleLife[idx] = 0.55;
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particleCount; i++) {
      if (this.particleLife[i] > 0) {
        this.particleLife[i] -= dt;
        this.particlePositions[i * 3] += this.particleVel[i * 3] * dt;
        this.particlePositions[i * 3 + 1] += this.particleVel[i * 3 + 1] * dt;
        this.particlePositions[i * 3 + 2] += this.particleVel[i * 3 + 2] * dt;
        if (this.particleLife[i] <= 0) {
          this.particlePositions[i * 3 + 1] = -999;
        }
        dirty = true;
      }
    }
    if (dirty) {
      (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private updateGhostPlayback(): void {
    if (!this.ghostRig || this.ghostPlayback.length < 2) return;
    const player = this.vehicles.find((v) => v.isPlayer);
    if (!player) return;
    const lapTime = this.raceElapsedMs - player.currentLapStartMs;

    let sample = this.ghostPlayback[0];
    for (let i = 0; i < this.ghostPlayback.length; i++) {
      if (this.ghostPlayback[i].timeMs <= lapTime) {
        sample = this.ghostPlayback[i];
      } else {
        break;
      }
    }
    this.ghostRig.root.position.set(sample.x, sample.y, sample.z);
    this.ghostRig.root.rotation.y = sample.heading;
  }

  private updateCameraFollow(dt: number): void {
    const player = this.vehicles.find((v) => v.isPlayer);
    if (!player) return;

    const fx = Math.sin(player.heading);
    const fz = Math.cos(player.heading);

    // Dynamic speed-reactive FOV
    const targetFov =
      this.cameraMode === 'cockpit'
        ? 64 + clamp(player.speedKmh / 320, 0, 1) * 10 + (player.nitroActive ? 5 : 0)
        : 58 + clamp(player.speedKmh / 320, 0, 1) * 14 + (player.nitroActive ? 6 : 0);
    this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'cockpit') {
      const rx = -fz;
      const rz = fx;
      _camTargetPos.set(
        player.x + fx * 0.68 + rx * 0.12,
        player.y + 1.48,
        player.z + fz * 0.68 + rz * 0.12,
      );
      _camLookAt.set(
        player.x + fx * 32 + rx * 0.12,
        player.y + 0.96 - player.pitch * 3.5,
        player.z + fz * 32 + rz * 0.12,
      );
      this.camera.position.copy(_camTargetPos);
      this.camera.lookAt(_camLookAt);
      return;
    }

    if (this.cameraMode === 'hood') {
      _camTargetPos.set(player.x + fx * 0.45, player.y + 1.38, player.z + fz * 0.45);
      _camLookAt.set(player.x + fx * 18, player.y + 1.1, player.z + fz * 18);
      this.camera.position.copy(_camTargetPos);
      this.camera.lookAt(_camLookAt);
      return;
    }

    if (this.cameraMode === 'bumper') {
      _camTargetPos.set(player.x + fx * 2.1, player.y + 0.65, player.z + fz * 2.1);
      _camLookAt.set(player.x + fx * 22, player.y + 0.65, player.z + fz * 22);
      this.camera.position.copy(_camTargetPos);
      this.camera.lookAt(_camLookAt);
      return;
    }

    const dist = this.cameraMode === 'far' ? 9.4 : 6.8;
    const height = this.cameraMode === 'far' ? 3.8 : 2.65;

    _camTargetPos.set(player.x - fx * dist, player.y + height, player.z - fz * dist);
    this.camera.position.x = damp(this.camera.position.x, _camTargetPos.x, 8.5, dt);
    this.camera.position.y = damp(this.camera.position.y, _camTargetPos.y, 7.5, dt);
    this.camera.position.z = damp(this.camera.position.z, _camTargetPos.z, 8.5, dt);

    if ((this.raceMode === 'open_world' || this.raceMode === 'police_chase') && this.openWorldRoadNet) {
      const camSurf = this.openWorldRoadNet.querySurface(
        this.camera.position.x,
        this.camera.position.z,
      );
      const minCamY =
        (camSurf.distToRoad < camSurf.halfWidth * 1.4 ? camSurf.roadY : 0) + 0.75;
      if (this.camera.position.y < minCamY) {
        this.camera.position.y = minCamY;
      }
    }

    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
      this.cameraShake = damp(this.cameraShake, 0, 12, dt);
    }

    _camLookAt.set(player.x + fx * 6.5, player.y + 1.05, player.z + fz * 6.5);
    this.camera.lookAt(_camLookAt);
  }

  private computeStandings(): RaceTelemetrySnapshot['standings'] {
    const sorted = [...this.vehicles].sort((a, b) => b.totalProgress - a.totalProgress);
    return sorted.map((v, idx) => ({
      id: v.id,
      label: v.label,
      vehicleId: v.vehicleId,
      isPlayer: v.isPlayer,
      position: idx + 1,
      finishTimeMs: v.finishTimeMs,
      bestLapMs: v.bestLapMs,
      lap: v.lap,
      finished: v.finished,
    }));
  }

  private emitTelemetry(): void {
    const standings = this.computeStandings();
    const player = this.vehicles.find((v) => v.isPlayer);
    const playerStanding = standings.find((s) => s.isPlayer);

    let openWorldSnapshot = undefined;
    const isFreeRoamMode = this.raceMode === 'open_world' || this.raceMode === 'police_chase';
    if (isFreeRoamMode && player) {
      let currentCity = OPEN_WORLD_CITIES[0];
      let bestCityDist = Infinity;
      for (const c of OPEN_WORLD_CITIES) {
        const d = Math.hypot(player.x - c.centerX, player.z - c.centerZ);
        if (d < bestCityDist) {
          bestCityDist = d;
          currentCity = c;
        }
      }

      const wpLoc = this.openWorldWaypointId
        ? OPEN_WORLD_LOCATIONS.find((l) => l.id === this.openWorldWaypointId) ?? null
        : null;
      let wpDist = 0;
      let wpDelta = 0;
      if (wpLoc) {
        const dx = wpLoc.x - player.x;
        const dz = wpLoc.z - player.z;
        wpDist = Math.round(Math.hypot(dx, dz));
        const bearing = Math.atan2(dx, dz);
        wpDelta = normalizeAngle(bearing - player.heading);
      }

      openWorldSnapshot = {
        currentCityId: currentCity.cityId,
        currentCityName: currentCity.name,
        loadedZoneCount: this.openWorldLoadedZones,
        activeWaypointId: wpLoc?.id ?? null,
        activeWaypointLabel: wpLoc?.name ?? null,
        waypointDistanceMeters: wpDist,
        waypointHeadingDeltaRad: wpDelta,
        weather: this.openWorldWeather,
        autoTimeCycle: this.openWorldAutoTime,
        policeWantedLevel: this.openWorldWantedLevel,
        policeEscapeProgress:
          this.openWorldWantedLevel > 0 ? Math.min(100, Math.round((this.openWorldEscapeSec / 8) * 100)) : 0,
        policeDistanceMeters: Math.round(this.openWorldPoliceDist),
        vehicleHealthPct: Math.round(this.openWorldVehicleHealth),
        driftScore: this.openWorldDriftScore,
        bestTrapSpeedKmh: this.openWorldBestTrapKmh,
        nearbyLocation: this.openWorldNearbyLoc,
      };
    }

    this.callbacks.onTelemetry({
      status: this.raceStatus,
      countdownValue: Math.max(0, Math.ceil(this.countdownSec)),
      elapsedMs: Math.round(this.raceElapsedMs),
      currentLapMs: player ? Math.max(0, Math.round(this.raceElapsedMs - player.currentLapStartMs)) : 0,
      bestLapMs: player ? Math.round(player.bestLapMs) : 0,
      position: playerStanding?.position ?? 1,
      totalRacers: this.vehicles.length || 1,
      lap: player?.lap ?? 1,
      totalLaps: this.totalLaps,
      speedKmh: player?.speedKmh ?? 0,
      rpm: player?.rpm ?? 950,
      gear: player?.gear ?? 0,
      nitro: Math.round(player?.nitro ?? 100),
      drifting: player?.drifting ?? false,
      wrongWay: player?.wrongWay ?? false,
      fps: this.currentFps,
      mode: this.raceMode,
      checkpoint: (player?.checkpointIndex ?? 0) + 1,
      totalCheckpoints: this.spline?.checkpointCount ?? 8,
      vehicleHealthPct: Math.round(
        isFreeRoamMode ? this.openWorldVehicleHealth : this.raceVehicleHealth,
      ),
      headlightsOn: this.headlightsOn,
      driftScore: isFreeRoamMode ? this.openWorldDriftScore : this.raceDriftScore,
      lightningActive: this.lightningFlashIntensity > 0.25,
      steerAngle: player?.steerAngle ?? 0,
      playerX: player?.x ?? 0,
      playerZ: player?.z ?? 0,
      playerHeading: player?.heading ?? 0,
      trackProgress: player?.trackProgress ?? 0,
      openWorld: openWorldSnapshot,
      racerDots: this.vehicles.map((v) => {
        const s = standings.find((st) => st.id === v.id);
        return {
          id: v.id,
          label: v.label,
          x: v.x,
          z: v.z,
          isPlayer: v.isPlayer,
          position: s?.position ?? 1,
          color: v.paintColor,
        };
      }),
      standings,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.heldKeys.add(e.code);
    if (e.code === 'Escape' && this.sceneMode === 'race') {
      this.callbacks.onPauseToggle();
    }
    if (e.code === 'KeyC' && this.sceneMode === 'race') {
      this.cycleCameraMode();
    }
    if (e.code === 'KeyL' && this.sceneMode === 'race') {
      this.toggleHeadlights();
    }
    if (
      e.code === 'KeyM' &&
      this.sceneMode === 'race' &&
      (this.raceMode === 'open_world' || this.raceMode === 'police_chase')
    ) {
      this.callbacks.onOpenWorldMapToggle?.();
    }
    if (
      e.code === 'KeyP' &&
      this.sceneMode === 'race' &&
      (this.raceMode === 'open_world' || this.raceMode === 'police_chase')
    ) {
      this.togglePolicePursuit();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
  };

  private resizeTimer = 0;

  private onResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private getScreenAngle(): number {
    if (typeof window === 'undefined') return 0;
    const scrAngle = window.screen?.orientation?.angle;
    if (typeof scrAngle === 'number') return scrAngle;
    const legacy = (window as Window & { orientation?: number }).orientation;
    return typeof legacy === 'number' ? legacy : 0;
  }

  private applyTiltAngle(rollDeg: number, pitchDeg: number): void {
    this.latestRawRollDeg = rollDeg;
    this.latestRawPitchDeg = pitchDeg;
    if (this.tiltZeroPitchDeg === null) {
      this.tiltZeroPitchDeg = pitchDeg;
    }

    const relRoll = rollDeg - this.tiltZeroRollDeg;
    const relPitch = clamp(pitchDeg - this.tiltZeroPitchDeg, -35, 35);

    const absRoll = Math.abs(relRoll);
    const deadzone = 3.0;
    const maxAngle = 28.0;
    const steerMag = absRoll <= deadzone ? 0 : clamp((absRoll - deadzone) / (maxAngle - deadzone), 0, 1);
    const targetSteer = -Math.sign(relRoll) * Math.pow(steerMag, 1.15);

    this.tiltSteerInput = this.tiltSteerInput * 0.68 + targetSteer * 0.32;
    this.tiltRollNorm = this.tiltRollNorm * 0.72 + clamp(relRoll / 25, -1, 1) * 0.28;
    this.tiltPitchNorm = this.tiltPitchNorm * 0.75 + clamp(relPitch / 30, -1, 1) * 0.25;
  }

  private onDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma === null && e.beta === null) return;
    this.hasOrientationEvent = true;

    const gamma = e.gamma ?? 0;
    const beta = e.beta ?? 45;
    const angle = ((this.getScreenAngle() % 360) + 360) % 360;

    let rollDeg = gamma;
    let pitchDeg = beta;
    if (angle === 90) {
      rollDeg = beta;
      pitchDeg = -gamma;
    } else if (angle === 270) {
      rollDeg = -beta;
      pitchDeg = gamma;
    } else if (angle === 180) {
      rollDeg = -gamma;
      pitchDeg = -beta;
    }

    this.applyTiltAngle(rollDeg, pitchDeg);
  };

  private onDeviceMotion = (e: DeviceMotionEvent) => {
    const gAcc = e.accelerationIncludingGravity;
    if (gAcc && gAcc.x !== null && gAcc.y !== null) {
      const x = gAcc.x ?? 0;
      const y = gAcc.y ?? 0;
      const z = gAcc.z ?? 9.81;
      const mag = Math.hypot(x, y, z);
      const jerk = Math.abs(mag - this.lastAccelMag);
      this.lastAccelMag = mag;

      if (jerk > 2.4) {
        this.motionBounceVel += clamp((jerk - 2.4) * 0.38, 0, 1.35);
        if (this.sceneMode === 'race') {
          this.cameraShake = Math.max(this.cameraShake, clamp((jerk - 2.4) * 0.035, 0, 0.14));
        }
      }

      if (!this.hasOrientationEvent) {
        const angle = ((this.getScreenAngle() % 360) + 360) % 360;
        let latG = -x;
        let pitchG = y;
        if (angle === 90) {
          latG = y;
          pitchG = x;
        } else if (angle === 270) {
          latG = -y;
          pitchG = -x;
        } else if (angle === 180) {
          latG = x;
          pitchG = -y;
        }
        const approxRollDeg = clamp((latG / 9.81) * 48, -45, 45);
        const approxPitchDeg = clamp((pitchG / 9.81) * 48, -45, 45);
        this.applyTiltAngle(approxRollDeg, approxPitchDeg);
      }
    }
  };

  private onOrientationChange = () => {
    this.tiltZeroPitchDeg = null;
    this.onResize();
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.onResize(), 120);
  };

  private onTouchUnlock = () => {
    this.audio.unlockAndStart();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.audio.unlockAndStart();
    if (this.sceneMode !== 'showcase' || !this.showcaseInteractive) return;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging || this.sceneMode !== 'showcase') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.showcaseTargetYaw -= dx * 0.008;
    this.showcaseTargetPitch = clamp(this.showcaseTargetPitch + dy * 0.005, 0.08, 0.65);
  };

  private onPointerUp = () => {
    this.isDragging = false;
  };

  private attachMotionListeners(): void {
    if (this.motionListenersBound) return;
    this.motionListenersBound = true;
    window.addEventListener('deviceorientation', this.onDeviceOrientation);
    window.addEventListener('devicemotion', this.onDeviceMotion);
  }

  private bindEvents(): void {
    this.renderer.domElement.style.touchAction = 'none';
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onOrientationChange);
    window.addEventListener('touchstart', this.onTouchUnlock, { passive: true });
    this.attachMotionListeners();
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.clearTimeout(this.resizeTimer);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    window.removeEventListener('touchstart', this.onTouchUnlock);
    window.removeEventListener('deviceorientation', this.onDeviceOrientation);
    window.removeEventListener('devicemotion', this.onDeviceMotion);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.clearRaceScene();
    if (this.showcaseRig) {
      this.showcaseRig.dispose();
    }
    this.particleGeo.dispose();
    (this.particlePoints.material as THREE.Material).dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    void _dummyColor;
  }
}

export { CAREER_CHALLENGES };
