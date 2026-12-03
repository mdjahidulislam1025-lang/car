import * as THREE from 'three';
import type {
  GraphicsPreset,
  OpenWorldLocation,
  OpenWorldWeatherMode,
} from '@street-racing/shared-types';
import {
  OPEN_WORLD_CITIES,
  OPEN_WORLD_LOCATIONS,
} from '@street-racing/game-config';
import type {
  OpenWorldRoadNetwork,
  PoliceUnitState,
  RoadPolylineSample,
  TrafficUnitState,
  WorldObstacleCircle,
} from '@street-racing/physics';
import {
  buildAirportTerminalAndJet,
  buildHatirjheelArchBridge,
  buildJatiyaSangsadBhaban,
  buildLalbaghFortHeritage,
  buildMartyrsMemorial,
  buildMirpurCricketStadium,
  buildShaheedMinarMonument,
  buildShaplaChattarMonument,
} from './dhakaLandmarks';

interface StreamableZone {
  id: string;
  centerX: number;
  centerZ: number;
  detailGroup: THREE.Group;
  lodGroup: THREE.Group;
  isDetailLoaded: boolean;
}

export interface OpenWorldEnvironmentHandle {
  group: THREE.Group;
  obstacles: WorldObstacleCircle[];
  applyWeather: (weather: OpenWorldWeatherMode) => void;
  update: (
    px: number,
    pz: number,
    elapsedSec: number,
    dt: number,
    weather: OpenWorldWeatherMode,
    traffic: TrafficUnitState[],
    police: PoliceUnitState[],
    activeWaypointId: string | null,
  ) => number;
  dispose: () => void;
}

function createSkyTexture(
  mode: 'day' | 'sunrise' | 'cloudy' | 'sunset' | 'night',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (mode === 'day') {
    grad.addColorStop(0.0, '#1d4ed8');
    grad.addColorStop(0.28, '#3b82f6');
    grad.addColorStop(0.49, '#93c5fd');
    grad.addColorStop(0.57, '#e0f2fe');
    grad.addColorStop(0.72, '#94a3b8');
    grad.addColorStop(1.0, '#334155');
  } else if (mode === 'sunrise') {
    grad.addColorStop(0.0, '#1e3a8a');
    grad.addColorStop(0.24, '#38bdf8');
    grad.addColorStop(0.44, '#fbcfe8');
    grad.addColorStop(0.54, '#fde047');
    grad.addColorStop(0.64, '#fb923c');
    grad.addColorStop(1.0, '#334155');
  } else if (mode === 'cloudy') {
    grad.addColorStop(0.0, '#334155');
    grad.addColorStop(0.30, '#475569');
    grad.addColorStop(0.50, '#94a3b8');
    grad.addColorStop(0.62, '#cbd5e1');
    grad.addColorStop(0.78, '#64748b');
    grad.addColorStop(1.0, '#1e293b');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#17386b');
    grad.addColorStop(0.24, '#3b6ca8');
    grad.addColorStop(0.42, '#8faec9');
    grad.addColorStop(0.51, '#f7b277');
    grad.addColorStop(0.58, '#f59e0b');
    grad.addColorStop(0.68, '#d97745');
    grad.addColorStop(1.0, '#3b2924');
  } else {
    grad.addColorStop(0.0, '#070e24');
    grad.addColorStop(0.24, '#162d5e');
    grad.addColorStop(0.46, '#2e5194');
    grad.addColorStop(0.56, '#4b73b5');
    grad.addColorStop(0.68, '#28395e');
    grad.addColorStop(1.0, '#0b101b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (mode === 'sunset' || mode === 'sunrise') {
    const sunX = mode === 'sunrise' ? 280 : 760;
    const sunGlow = ctx.createRadialGradient(sunX, 268, 12, sunX, 268, 250);
    sunGlow.addColorStop(0, 'rgba(255, 250, 230, 0.96)');
    sunGlow.addColorStop(0.22, 'rgba(254, 215, 130, 0.72)');
    sunGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.25)');
    sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, 1024, 512);
  }

  const cloudCount = mode === 'cloudy' ? 76 : 42;
  for (let i = 0; i < cloudCount; i++) {
    const cx = (i * 97) % 1024;
    const cy = 78 + ((i * 39) % 168);
    const cw = 84 + (i % 6) * 34;
    const ch = 14 + (i % 4) * 9;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.65);
    if (mode === 'day' || mode === 'cloudy') {
      cGrad.addColorStop(0, mode === 'cloudy' ? 'rgba(226,232,240,0.72)' : 'rgba(255,255,255,0.82)');
      cGrad.addColorStop(1, 'rgba(255,255,255,0)');
    } else if (mode === 'sunset' || mode === 'sunrise') {
      cGrad.addColorStop(0, 'rgba(255,224,178,0.45)');
      cGrad.addColorStop(1, 'rgba(255,224,178,0)');
    } else {
      cGrad.addColorStop(0, 'rgba(147,197,253,0.2)');
      cGrad.addColorStop(1, 'rgba(147,197,253,0)');
    }
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOpenWorldAsphaltTex(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#20252f';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wet tire-track glossy sheen bands in all 4 lanes
  for (const laneCenter of [84, 196, 316, 428]) {
    const grad = ctx.createLinearGradient(laneCenter - 44, 0, laneCenter + 44, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(186,230,253,0.065)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(laneCenter - 44, 0, 88, 512);
  }

  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Outer yellow lines & 3 crisp white lane dividers (4 driving lanes)
  ctx.fillStyle = '#facc15';
  ctx.fillRect(18, 0, 7, 512);
  ctx.fillRect(487, 0, 7, 512);
  ctx.fillStyle = '#f8fafc';
  for (const lx of [138, 256, 374]) {
    for (let y = 14; y < 512; y += 64) {
      ctx.fillRect(lx - 3, y, 6, 34);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createOpenWorldAsphaltRoughnessMap(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 512, 512);

  for (const laneCenter of [84, 196, 316, 428]) {
    const grad = ctx.createLinearGradient(laneCenter - 44, 0, laneCenter + 44, 0);
    grad.addColorStop(0, 'rgba(20,20,20,0)');
    grad.addColorStop(0.5, 'rgba(18,18,18,0.8)');
    grad.addColorStop(1, 'rgba(20,20,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(laneCenter - 44, 0, 88, 512);
  }
  for (let p = 0; p < 18; p++) {
    const px = (p * 91 + 29) % 512;
    const py = (p * 131 + 17) % 512;
    const r = 18 + (p % 5) * 9;
    const pGrad = ctx.createRadialGradient(px, py, 2, px, py, r);
    pGrad.addColorStop(0, 'rgba(12,12,12,0.88)');
    pGrad.addColorStop(1, 'rgba(12,12,12,0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createOpenWorldAsphaltBumpMap(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createCurbTex(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#f8fafc' : '#111827';
    ctx.fillRect(x, 0, 32, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSidewalkPaverTex(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 256, 256);
  const tileW = 32;
  const tileH = 16;
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * (tileW / 2);
    for (let col = -1; col < 9; col++) {
      const shade = 90 + ((row * 7 + col * 11) % 24);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
      ctx.fillRect(col * tileW + offset + 1, row * tileH + 1, tileW - 2, tileH - 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createWindowFacadeSet(
  anisotropy: number,
  style: 'glass' | 'warm' | 'hotel',
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 1024;
  const rCtx = rCanvas.getContext('2d')!;

  ctx.fillStyle = style === 'glass' ? '#132238' : style === 'hotel' ? '#1e293b' : '#262f3d';
  ctx.fillRect(0, 0, 512, 1024);
  rCtx.fillStyle = style === 'glass' ? '#5c5c5c' : '#c8c8c8';
  rCtx.fillRect(0, 0, 512, 1024);

  for (let row = 18; row < 880; row += 44) {
    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, row + 32, 512, 8);
    for (let col = 16; col < 490; col += 48) {
      const r = Math.random();
      if (style === 'glass') {
        ctx.fillStyle = r > 0.62 ? '#bae6fd' : r > 0.34 ? '#38bdf8' : '#0f1c30';
      } else if (style === 'hotel') {
        ctx.fillStyle = r > 0.55 ? '#fde68a' : r > 0.25 ? '#93c5fd' : '#0f172a';
      } else {
        ctx.fillStyle = r > 0.6 ? '#fef08a' : r > 0.35 ? '#7dd3fc' : '#111827';
      }
      ctx.fillRect(col, row, 36, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(col + 3, row + 3, 14, 20);
      rCtx.fillStyle = '#141414';
      rCtx.fillRect(col, row, 36, 26);
    }
  }

  // Ground-floor glowing street-level shopfronts
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 888, 512, 136);
  for (const [sx, bg] of [
    [16, '#059669'],
    [182, '#dc2626'],
    [348, '#0284c7'],
  ] as const) {
    ctx.fillStyle = bg;
    ctx.fillRect(sx, 898, 148, 30);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(sx + 8, 936, 132, 76);
    rCtx.fillStyle = '#141414';
    rCtx.fillRect(sx + 8, 936, 132, 76);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = anisotropy;
  return { map, roughnessMap };
}

function createSkySignTex(label: string, bg: string, fg: string, sub?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = sub ? 'bold 36px Arial, sans-serif' : 'bold 46px Arial, sans-serif';
  ctx.fillText(label, 256, sub ? 46 : 66);
  if (sub) {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText(sub, 256, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHighwayGantryTex(
  leftLabel: string,
  midLabel: string,
  rightLabel: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 1012, 180);

  const panels = [
    { x: 170, label: leftLabel, arrow: '↑' },
    { x: 512, label: midLabel, arrow: '↑' },
    { x: 854, label: rightLabel, arrow: '→' },
  ];
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    if (i > 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(i * 341 - 2, 16, 4, 160);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 38px Arial, sans-serif';
    ctx.fillText(p.label, p.x, 76);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.fillText(p.arrow, p.x, 140);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRoadMeshFromSamples(
  samples: RoadPolylineSample[],
  geos: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const count = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumU = 0;
  for (let i = 0; i < count; i++) {
    const s = samples[i];
    if (i > 0) {
      const p = samples[i - 1];
      accumU += Math.hypot(s.x - p.x, s.z - p.z) * 0.04;
    }
    const hw = s.halfWidth;
    const lx = s.x - s.rx * hw;
    const lz = s.z - s.rz * hw;
    const rx = s.x + s.rx * hw;
    const rz = s.z + s.rz * hw;
    const y = s.y + 0.05;

    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, accumU, 1, accumU);

    if (i < count - 1) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geos.push(geo);
  return geo;
}

function buildSidewalkAndCurbMesh(
  samples: RoadPolylineSample[],
  side: -1 | 1,
  innerOffset: number,
  outerOffset: number,
  heightOffset: number,
  geos: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumU = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (i > 0) {
      const p = samples[i - 1];
      accumU += Math.hypot(s.x - p.x, s.z - p.z) * 0.14;
    }
    const d1 = (s.halfWidth + innerOffset) * side;
    const d2 = (s.halfWidth + outerOffset) * side;
    const x1 = s.x + s.rx * d1;
    const z1 = s.z + s.rz * d1;
    const x2 = s.x + s.rx * d2;
    const z2 = s.z + s.rz * d2;
    const y = s.y + heightOffset;

    if (side === 1) {
      positions.push(x1, y, z1, x2, y, z2);
    } else {
      positions.push(x2, y, z2, x1, y, z1);
    }
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(accumU, 0, accumU, 1);

    if (i < samples.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geos.push(geo);
  return geo;
}

function buildBridgeDeckMesh(
  samples: RoadPolylineSample[],
  geos: THREE.BufferGeometry[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const hw = s.halfWidth + 1.4;
    const lx = s.x - s.rx * hw;
    const lz = s.z - s.rz * hw;
    const rx = s.x + s.rx * hw;
    const rz = s.z + s.rz * hw;
    const y = s.y - 0.55;
    positions.push(lx, y, lz, rx, y, rz);
    uvs.push(0, i / samples.length, 1, i / samples.length);
    if (i < samples.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geos.push(geo);
  return geo;
}

export function buildOpenWorldEnvironment(
  roadNet: OpenWorldRoadNetwork,
  maxAnisotropy: number,
  preset: GraphicsPreset,
): OpenWorldEnvironmentHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const obstacles: WorldObstacleCircle[] = [];
  const zones: StreamableZone[] = [];

  // 0. Dynamic Sky Dome (Clear Day / Sunrise / Cloudy / Golden Sunset / Midnight)
  const skyDayTex = createSkyTexture('day');
  const skySunriseTex = createSkyTexture('sunrise');
  const skyCloudyTex = createSkyTexture('cloudy');
  const skySunsetTex = createSkyTexture('sunset');
  const skyNightTex = createSkyTexture('night');
  texs.push(skyDayTex, skySunriseTex, skyCloudyTex, skySunsetTex, skyNightTex);

  const skyGeo = new THREE.SphereGeometry(1200, 32, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyDayTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  geos.push(skyGeo);
  mats.push(skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 1. Continuous Ground Terrain, Desert Biome & Reflective Ocean Bay
  const terrainGeo = new THREE.PlaneGeometry(2400, 2400);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b24,
    roughness: 0.94,
    metalness: 0.04,
  });
  geos.push(terrainGeo);
  mats.push(terrainMat);
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.position.y = -0.35;
  terrain.receiveShadow = true;
  group.add(terrain);

  // Urban concrete plaza under Metro City (-450, -450)
  const metroPadGeo = new THREE.PlaneGeometry(470, 470);
  metroPadGeo.rotateX(-Math.PI / 2);
  const metroPadMat = new THREE.MeshStandardMaterial({
    color: 0x1f2633,
    roughness: 0.72,
    metalness: 0.14,
  });
  geos.push(metroPadGeo);
  mats.push(metroPadMat);
  const metroPad = new THREE.Mesh(metroPadGeo, metroPadMat);
  metroPad.position.set(-450, -0.26, -450);
  metroPad.receiveShadow = true;
  group.add(metroPad);

  // Desert Biome ground pad (Industrial SE quadrant)
  const desertGeo = new THREE.PlaneGeometry(920, 920);
  desertGeo.rotateX(-Math.PI / 2);
  const desertMat = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.95 });
  geos.push(desertGeo);
  mats.push(desertMat);
  const desertPad = new THREE.Mesh(desertGeo, desertMat);
  desertPad.position.set(460, -0.3, 460);
  desertPad.receiveShadow = true;
  group.add(desertPad);

  // Ocean Bay & Beachfront (North-East & North-Center water)
  const oceanGeo = new THREE.PlaneGeometry(1180, 980);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.12,
    metalness: 0.55,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  });
  const sandGeo = new THREE.PlaneGeometry(190, 760);
  sandGeo.rotateX(-Math.PI / 2);
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.9 });
  geos.push(oceanGeo, sandGeo);
  mats.push(oceanMat, sandMat);

  const oceanWater = new THREE.Mesh(oceanGeo, oceanMat);
  oceanWater.position.set(520, -0.18, -460);
  const beachSand = new THREE.Mesh(sandGeo, sandMat);
  beachSand.position.set(695, -0.22, -450);
  group.add(oceanWater, beachSand);

  // 2. Continuous Always-Visible Road Asphalt + Striped Curbs + Concrete Paver Sidewalks
  const asphaltTex = createOpenWorldAsphaltTex(maxAnisotropy);
  const asphaltRoughTex = createOpenWorldAsphaltRoughnessMap(maxAnisotropy);
  const asphaltBumpTex = createOpenWorldAsphaltBumpMap(maxAnisotropy);
  const curbTex = createCurbTex(maxAnisotropy);
  const paverTex = createSidewalkPaverTex(maxAnisotropy);
  texs.push(asphaltTex, asphaltRoughTex, asphaltBumpTex, curbTex, paverTex);

  const roadMat = new THREE.MeshPhysicalMaterial({
    map: asphaltTex,
    roughnessMap: asphaltRoughTex,
    bumpMap: asphaltBumpTex,
    bumpScale: 0.03,
    roughness: 0.52,
    metalness: 0.24,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: paverTex,
    roughness: 0.84,
    metalness: 0.05,
  });
  const bridgeDeckMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.72,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  mats.push(roadMat, curbMat, sidewalkMat, bridgeDeckMat);

  for (const poly of roadNet.segments) {
    const roadGeo = buildRoadMeshFromSamples(poly, geos);
    const mesh = new THREE.Mesh(roadGeo, roadMat);
    mesh.receiveShadow = true;
    group.add(mesh);

    // Striped roadside curbs
    const curbL = buildSidewalkAndCurbMesh(poly, -1, 0, 0.75, 0.08, geos);
    const curbR = buildSidewalkAndCurbMesh(poly, 1, 0, 0.75, 0.08, geos);
    group.add(new THREE.Mesh(curbL, curbMat), new THREE.Mesh(curbR, curbMat));

    if (poly[0]?.kind === 'city_street') {
      const swL = buildSidewalkAndCurbMesh(poly, -1, 0.75, 3.6, 0.07, geos);
      const swR = buildSidewalkAndCurbMesh(poly, 1, 0.75, 3.6, 0.07, geos);
      group.add(new THREE.Mesh(swL, sidewalkMat), new THREE.Mesh(swR, sidewalkMat));
    }

    if (poly[0]?.kind === 'bridge') {
      const deckGeo = buildBridgeDeckMesh(poly, geos);
      group.add(new THREE.Mesh(deckGeo, bridgeDeckMat));
    }
  }

  // Shared materials for streamed city zones
  const glassSet = createWindowFacadeSet(maxAnisotropy, 'glass');
  const warmSet = createWindowFacadeSet(maxAnisotropy, 'warm');
  const hotelSet = createWindowFacadeSet(maxAnisotropy, 'hotel');
  texs.push(
    glassSet.map,
    glassSet.roughnessMap,
    warmSet.map,
    warmSet.roughnessMap,
    hotelSet.map,
    hotelSet.roughnessMap,
  );

  const glassTowerMat = new THREE.MeshPhysicalMaterial({
    map: glassSet.map,
    roughnessMap: glassSet.roughnessMap,
    emissiveMap: glassSet.map,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.25,
    roughness: 0.48,
    metalness: 0.62,
    clearcoat: 0.85,
  });
  const warmTowerMat = new THREE.MeshStandardMaterial({
    map: warmSet.map,
    roughnessMap: warmSet.roughnessMap,
    emissiveMap: warmSet.map,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.22,
    roughness: 0.72,
    metalness: 0.32,
  });
  const hotelTowerMat = new THREE.MeshStandardMaterial({
    map: hotelSet.map,
    roughnessMap: hotelSet.roughnessMap,
    emissiveMap: hotelSet.map,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.28,
    roughness: 0.68,
    metalness: 0.38,
  });
  const lodBlockMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.8,
    roughness: 0.28,
  });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.38 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.84 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.76 });
  const streetLampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const signalRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const signalAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const signalGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const crosswalkMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shelterCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    roughness: 0.35,
    metalness: 0.45,
  });
  mats.push(
    glassTowerMat,
    warmTowerMat,
    hotelTowerMat,
    lodBlockMat,
    concreteMat,
    steelMat,
    redAccentMat,
    rustMat,
    treeTrunkMat,
    pineLeafMat,
    palmLeafMat,
    streetLampBulbMat,
    signalRedMat,
    signalAmberMat,
    signalGreenMat,
    crosswalkMat,
    shelterCanopyMat,
  );

  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.2, 6);
  poleGeo.translate(0, 4.1, 0);
  const bulbGeo = new THREE.BoxGeometry(0.7, 0.2, 0.44);
  geos.push(unitBoxGeo, poleGeo, bulbGeo);

  const createZone = (id: string, centerX: number, centerZ: number): StreamableZone => {
    const detailGroup = new THREE.Group();
    const lodGroup = new THREE.Group();
    group.add(detailGroup, lodGroup);
    const z: StreamableZone = {
      id,
      centerX,
      centerZ,
      detailGroup,
      lodGroup,
      isDetailLoaded: true,
    };
    zones.push(z);
    return z;
  };

  // === ZONE 1: METRO CITY (-450, -450) — AAA Showcase Metropolitan District ===
  let metroRedLightMesh: THREE.Mesh | null = null;
  let metroAmberLightMesh: THREE.Mesh | null = null;
  let metroGreenLightMesh: THREE.Mesh | null = null;
  {
    const z = createZone('metro_city', -450, -450);
    const bldgSpots: Array<[number, number, number, number, number, 'glass' | 'warm' | 'hotel']> = [
      [-540, -535, 34, 78, 34, 'glass'],
      [-370, -540, 32, 96, 32, 'hotel'],
      [-535, -365, 36, 58, 36, 'warm'],
      [-365, -365, 38, 108, 38, 'glass'],
      [-580, -490, 24, 52, 24, 'warm'],
      [-320, -490, 26, 66, 26, 'glass'],
      [-510, -585, 28, 48, 28, 'hotel'],
      [-390, -320, 28, 56, 28, 'warm'],
      [-405, -500, 20, 44, 20, 'glass'],
      [-495, -400, 22, 62, 22, 'hotel'],
      [-335, -410, 24, 72, 24, 'glass'],
      [-560, -410, 22, 46, 22, 'warm'],
    ];

    for (const [bx, bz, bw, bh, bd, kind] of bldgSpots) {
      const mat =
        kind === 'glass' ? glassTowerMat : kind === 'hotel' ? hotelTowerMat : warmTowerMat;
      const m = new THREE.Mesh(unitBoxGeo, mat);
      m.position.set(bx, -0.25, bz);
      m.scale.set(bw, bh, bd);
      m.castShadow = preset === 'HIGH' || preset === 'ULTRA';
      z.detailGroup.add(m);

      // Rooftop architectural crown tier + aviation beacon cap
      const crown = new THREE.Mesh(unitBoxGeo, steelMat);
      crown.position.set(bx, bh - 0.25, bz);
      crown.scale.set(bw * 0.65, 4.5, bd * 0.65);
      z.detailGroup.add(crown);

      const lod = new THREE.Mesh(unitBoxGeo, lodBlockMat);
      lod.position.set(bx, -0.25, bz);
      lod.scale.set(bw, bh * 0.9, bd);
      z.lodGroup.add(lod);

      obstacles.push({ x: bx, z: bz, radius: Math.max(bw, bd) * 0.54 });
    }

    // Shopping Mall Plaza (Grand Atrium) & Authentic Dhaka City Landmarks
    const mallBody = new THREE.Mesh(unitBoxGeo, hotelTowerMat);
    mallBody.position.set(-555, -0.25, -580);
    mallBody.scale.set(56, 22, 34);
    const mallNeon = new THREE.Mesh(unitBoxGeo, redAccentMat);
    mallNeon.position.set(-555, 21.8, -563);
    mallNeon.scale.set(46, 1.4, 0.8);
    z.detailGroup.add(mallBody, mallNeon);

    // 1. Sher-e-Bangla National Cricket Stadium (Mirpur) + Runway
    const cricketStadium = buildMirpurCricketStadium(geos, mats, false);
    cricketStadium.position.set(-555, -0.2, -210);
    const runwayGeo = new THREE.PlaneGeometry(180, 26);
    runwayGeo.rotateX(-Math.PI / 2);
    geos.push(runwayGeo);
    const runway = new THREE.Mesh(runwayGeo, steelMat);
    runway.position.set(-450, 0.02, -685);
    z.detailGroup.add(cricketStadium, runway);
    obstacles.push({ x: -555, z: -210, radius: 33 });

    // 2. HSIA Airport Terminal 3, ATC Tower & Passenger Jet
    const airport = buildAirportTerminalAndJet(geos, mats, false);
    airport.position.set(-450, -0.2, -722);
    z.detailGroup.add(airport);
    obstacles.push({ x: -450, z: -726, radius: 22 });

    // 3. Jatiya Sangsad Bhaban (Bangladesh National Parliament + Crescent Lake)
    const parliament = buildJatiyaSangsadBhaban(geos, mats, false);
    parliament.position.set(-686, -0.2, -450);
    parliament.rotation.y = Math.PI * 0.5;
    z.detailGroup.add(parliament);
    obstacles.push({ x: -686, z: -450, radius: 22 });

    // 4. Hatirjheel Curved Rainbow Arch Bridge spanning canal
    const hatirjheel = buildHatirjheelArchBridge(geos, mats, 48, false);
    hatirjheel.position.set(-224, -0.2, -370);
    hatirjheel.rotation.y = Math.PI * 0.5;
    z.detailGroup.add(hatirjheel);

    // 5. Motijheel Shapla Chattar Monument Plaza
    const shapla = buildShaplaChattarMonument(geos, mats, false);
    shapla.position.set(-365, -0.2, -315);
    z.detailGroup.add(shapla);
    obstacles.push({ x: -365, z: -315, radius: 12 });

    // 6. National Martyrs' Memorial (জাতীয় স্মৃতিসৌধ)
    const memorial = buildMartyrsMemorial(geos, mats);
    memorial.position.set(-508, -0.2, -522);
    z.detailGroup.add(memorial);

    // 7. Old Dhaka Lalbagh Fort Mughal Heritage Gate & Shaheed Minar
    const lalbagh = buildLalbaghFortHeritage(geos, mats);
    lalbagh.position.set(-372, -0.2, -218);
    z.detailGroup.add(lalbagh);
    obstacles.push({ x: -372, z: -218, radius: 16 });

    const shaheed = buildShaheedMinarMonument(geos, mats);
    shaheed.position.set(-668, -0.2, -342);
    shaheed.rotation.y = Math.PI * 0.5;
    z.detailGroup.add(shaheed);

    // Elevated Metro Rail Viaduct, MRT-6 Station Canopy & 4-Car Train at Metro Downtown Central
    const railDeck = new THREE.Mesh(unitBoxGeo, concreteMat);
    railDeck.position.set(-450, 8.8, -424);
    railDeck.scale.set(340, 1.8, 5.2);
    z.detailGroup.add(railDeck);

    const owStationRoof = new THREE.Mesh(unitBoxGeo, concreteMat);
    owStationRoof.position.set(-450, 13.8, -424);
    owStationRoof.scale.set(36, 0.6, 8.6);
    const owStationBannerTex = createSkySignTex('DHAKA METRO RAIL', '#064e3b', '#f8fafc', 'MRT LINE-6 · FARMGATE');
    texs.push(owStationBannerTex);
    const owStationBannerMat = new THREE.MeshBasicMaterial({ map: owStationBannerTex });
    mats.push(owStationBannerMat);
    const owStationFascia = new THREE.Mesh(unitBoxGeo, owStationBannerMat);
    owStationFascia.position.set(-450, 12.6, -428.5);
    owStationFascia.scale.set(34, 1.4, 0.35);
    z.detailGroup.add(owStationRoof, owStationFascia);

    // Parked 3-car MRT-6 Metro train inside the elevated station
    const owMetroBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.6 });
    const owMetroGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 });
    mats.push(owMetroBodyMat, owMetroGreenMat);
    for (let mc = -1; mc <= 1; mc++) {
      const mBody = new THREE.Mesh(unitBoxGeo, owMetroBodyMat);
      mBody.position.set(-450 + mc * 13.5, 10.6, -424);
      mBody.scale.set(12.2, 2.5, 2.8);
      const mStripe = new THREE.Mesh(unitBoxGeo, owMetroGreenMat);
      mStripe.position.set(-450 + mc * 13.5, 11.1, -424);
      mStripe.scale.set(12.24, 0.55, 2.84);
      z.detailGroup.add(mBody, mStripe);
    }

    for (let px = -590; px <= -310; px += 56) {
      const pier = new THREE.Mesh(unitBoxGeo, concreteMat);
      pier.position.set(px, -0.25, -424);
      pier.scale.set(2.4, 9.2, 2.4);
      const pierCap = new THREE.Mesh(unitBoxGeo, concreteMat);
      pierCap.position.set(px, 7.8, -424);
      pierCap.scale.set(2.6, 1.2, 5.4);
      z.detailGroup.add(pier, pierCap);
    }

    // Overhead Highway Direction Gantries (matching reference green signage)
    const gantryTex = createHighwayGantryTex('AIRPORT  ↑', 'OCEAN BRIDGE', 'STADIUM');
    texs.push(gantryTex);
    const gantrySignMat = new THREE.MeshBasicMaterial({ map: gantryTex });
    mats.push(gantrySignMat);

    for (const gx of [-380, -510]) {
      const postL = new THREE.Mesh(unitBoxGeo, steelMat);
      postL.position.set(gx, 0, -461);
      postL.scale.set(0.6, 8.2, 0.6);
      const postR = new THREE.Mesh(unitBoxGeo, steelMat);
      postR.position.set(gx, 0, -439);
      postR.scale.set(0.6, 8.2, 0.6);
      const beam = new THREE.Mesh(unitBoxGeo, steelMat);
      beam.position.set(gx, 7.8, -450);
      beam.scale.set(0.5, 0.6, 22);
      const board = new THREE.Mesh(unitBoxGeo, gantrySignMat);
      board.position.set(gx, 5.8, -450);
      board.scale.set(0.45, 2.8, 17.5);
      z.detailGroup.add(postL, postR, beam, board);
    }

    // Live 3-Phase Traffic Signal Gantry at Metro Downtown Center (-450, -450)
    const sigPole = new THREE.Mesh(unitBoxGeo, steelMat);
    sigPole.position.set(-438, 0, -462);
    sigPole.scale.set(0.45, 7.2, 0.45);
    const sigBox = new THREE.Mesh(unitBoxGeo, steelMat);
    sigBox.position.set(-441, 5.2, -461.5);
    sigBox.scale.set(1.8, 3.1, 0.9);
    const bulbLightGeo = new THREE.SphereGeometry(0.35, 10, 10);
    geos.push(bulbLightGeo);
    metroRedLightMesh = new THREE.Mesh(bulbLightGeo, signalRedMat);
    metroRedLightMesh.position.set(-441, 7.45, -460.9);
    metroAmberLightMesh = new THREE.Mesh(bulbLightGeo, signalAmberMat);
    metroAmberLightMesh.position.set(-441, 6.6, -460.9);
    metroGreenLightMesh = new THREE.Mesh(bulbLightGeo, signalGreenMat);
    metroGreenLightMesh.position.set(-441, 5.75, -460.9);
    z.detailGroup.add(sigPole, sigBox, metroRedLightMesh, metroAmberLightMesh, metroGreenLightMesh);

    // Zebra Pedestrian Crosswalks & Bus/Taxi Shelters at Metro Downtown intersections
    const cwStripeGeo = new THREE.PlaneGeometry(0.65, 3.4);
    cwStripeGeo.rotateX(-Math.PI / 2);
    geos.push(cwStripeGeo);
    const cwCenters: Array<[number, number, number]> = [
      [-436, -450, 0],
      [-464, -450, 0],
      [-450, -436, Math.PI * 0.5],
      [-450, -464, Math.PI * 0.5],
    ];
    const cwTotal = cwCenters.length * 8;
    const cwInst = new THREE.InstancedMesh(cwStripeGeo, crosswalkMat, cwTotal);
    const cwDummy = new THREE.Object3D();
    let cwIdx = 0;
    for (const [cx, cz, rotY] of cwCenters) {
      for (let s = 0; s < 8; s++) {
        const offset = -5.6 + s * 1.6;
        cwDummy.position.set(
          cx + (rotY === 0 ? 0 : offset),
          0.075,
          cz + (rotY === 0 ? offset : 0),
        );
        cwDummy.rotation.set(0, rotY, 0);
        cwDummy.updateMatrix();
        cwInst.setMatrixAt(cwIdx++, cwDummy.matrix);
      }
    }
    cwInst.computeBoundingSphere();
    z.detailGroup.add(cwInst);

    // Bus Stop & Taxi Stand Shelters along main Metro City avenues
    const standBannerTex = createSkySignTex('TAXI & BUS STOP', '#065f46', '#fde047', 'PICKUP ZONE');
    texs.push(standBannerTex);
    const standBannerMat = new THREE.MeshBasicMaterial({ map: standBannerTex });
    mats.push(standBannerMat);
    for (const [sx, sz, rotY] of [
      [-418, -464, 0],
      [-482, -436, Math.PI],
      [-544, -464, 0],
      [-355, -436, Math.PI],
    ] as const) {
      const canopy = new THREE.Mesh(unitBoxGeo, shelterCanopyMat);
      canopy.position.set(sx, 2.7, sz);
      canopy.rotation.y = rotY;
      canopy.scale.set(7.4, 0.28, 2.4);
      const backWall = new THREE.Mesh(unitBoxGeo, steelMat);
      backWall.position.set(sx, 0.1, sz + (rotY === 0 ? -0.95 : 0.95));
      backWall.scale.set(7.0, 2.6, 0.22);
      const sign = new THREE.Mesh(unitBoxGeo, standBannerMat);
      sign.position.set(sx, 3.05, sz);
      sign.rotation.y = rotY;
      sign.scale.set(5.4, 0.9, 0.26);
      z.detailGroup.add(canopy, backWall, sign);
    }

    // Streetlights along both Metro Downtown axes
    const lampCount = 24;
    const poles = new THREE.InstancedMesh(poleGeo, steelMat, lampCount);
    const bulbs = new THREE.InstancedMesh(bulbGeo, streetLampBulbMat, lampCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < lampCount; i++) {
      const lx = -600 + (i % 12) * 30;
      const lz = i < 12 ? -462 : -438;
      d.position.set(lx, 0, lz);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      poles.setMatrixAt(i, d.matrix);
      d.position.set(lx, 8.2, lz);
      d.updateMatrix();
      bulbs.setMatrixAt(i, d.matrix);
    }
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    z.detailGroup.add(poles, bulbs);

    // Urban Boulevard Trees along Metro sidewalks
    const uTreeCount = preset === 'LOW' ? 16 : 28;
    const uTrunk = new THREE.CylinderGeometry(0.18, 0.28, 3.4, 6);
    uTrunk.translate(0, 1.7, 0);
    const uCrown = new THREE.SphereGeometry(2.1, 8, 6);
    uCrown.translate(0, 4.4, 0);
    geos.push(uTrunk, uCrown);
    const uTrunks = new THREE.InstancedMesh(uTrunk, treeTrunkMat, uTreeCount);
    const uCrowns = new THREE.InstancedMesh(uCrown, palmLeafMat, uTreeCount);
    for (let i = 0; i < uTreeCount; i++) {
      const lx = -605 + (i % 14) * 24;
      const lz = i < 14 ? -464.5 : -435.5;
      d.position.set(lx, 0, lz);
      d.rotation.set(0, i * 0.5, 0);
      d.scale.setScalar(0.9 + (i % 3) * 0.15);
      d.updateMatrix();
      uTrunks.setMatrixAt(i, d.matrix);
      uCrowns.setMatrixAt(i, d.matrix);
    }
    uTrunks.computeBoundingSphere();
    uCrowns.computeBoundingSphere();
    z.detailGroup.add(uTrunks, uCrowns);

    // Glowing "STREET RACING · METRO CENTER" & "♥ METRO" Illuminated Landmark Signs
    const metroSignTex = createSkySignTex('STREET RACING', '#090d16', '#e11d48', 'METRO CITY CENTER');
    const heartSignTex = createSkySignTex('♥ METRO CITY', '#0f172a', '#f43f5e');
    texs.push(metroSignTex, heartSignTex);
    const signGeo = new THREE.BoxGeometry(24, 5.8, 0.8);
    const metroSignMat = new THREE.MeshBasicMaterial({ map: metroSignTex });
    const heartSignMat = new THREE.MeshBasicMaterial({ map: heartSignTex });
    geos.push(signGeo);
    mats.push(metroSignMat, heartSignMat);

    const metroSign = new THREE.Mesh(signGeo, metroSignMat);
    metroSign.position.set(-280, 10.2, -520);
    metroSign.rotation.y = Math.PI * 0.5;
    const heartSign = new THREE.Mesh(signGeo, heartSignMat);
    heartSign.position.set(-398, 4.5, -464);
    z.detailGroup.add(metroSign, heartSign);
  }

  // === ZONE 2: OCEAN CITY (465, -450) ===
  {
    const z = createZone('ocean_city', 465, -450);
    const resortSpots: Array<[number, number, number, number, number]> = [
      [355, -545, 28, 44, 28],
      [560, -545, 30, 52, 26],
      [365, -365, 28, 38, 28],
      [565, -365, 32, 34, 30],
    ];
    for (const [bx, bz, bw, bh, bd] of resortSpots) {
      const m = new THREE.Mesh(unitBoxGeo, hotelTowerMat);
      m.position.set(bx, -0.3, bz);
      m.scale.set(bw, bh, bd);
      z.detailGroup.add(m);
      const lod = new THREE.Mesh(unitBoxGeo, lodBlockMat);
      lod.position.set(bx, -0.3, bz);
      lod.scale.set(bw, bh, bd);
      z.lodGroup.add(lod);
      obstacles.push({ x: bx, z: bz, radius: Math.max(bw, bd) * 0.55 });
    }

    // Palm Trees along Ocean Beachfront
    const palmCount = 28;
    const pTrunk = new THREE.CylinderGeometry(0.22, 0.36, 7.5, 6);
    pTrunk.translate(0, 3.75, 0);
    const pCrown = new THREE.ConeGeometry(3.1, 2.2, 6);
    pCrown.translate(0, 7.6, 0);
    geos.push(pTrunk, pCrown);
    const pTrunks = new THREE.InstancedMesh(pTrunk, treeTrunkMat, palmCount);
    const pCrowns = new THREE.InstancedMesh(pCrown, palmLeafMat, palmCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < palmCount; i++) {
      d.position.set(668 + (i % 3) * 14, -0.2, -620 + i * 14);
      d.rotation.set(0.08, i * 0.6, 0.04);
      d.scale.setScalar(0.9 + (i % 3) * 0.12);
      d.updateMatrix();
      pTrunks.setMatrixAt(i, d.matrix);
      pCrowns.setMatrixAt(i, d.matrix);
    }
    pTrunks.computeBoundingSphere();
    pCrowns.computeBoundingSphere();
    z.detailGroup.add(pTrunks, pCrowns);

    // Harbor Port Cranes & Waterfront Pier
    for (const pz of [-340, -395]) {
      const craneTower = new THREE.Mesh(unitBoxGeo, redAccentMat);
      craneTower.position.set(615, -0.2, pz);
      craneTower.scale.set(4, 24, 4);
      const craneBoom = new THREE.Mesh(unitBoxGeo, redAccentMat);
      craneBoom.position.set(632, 22, pz);
      craneBoom.scale.set(34, 2.4, 2.4);
      z.detailGroup.add(craneTower, craneBoom);
    }
  }

  // === ZONE 3: MOUNTAIN CITY (-450, 450) ===
  {
    const z = createZone('mountain_city', -450, 450);
    const peakGeo = new THREE.ConeGeometry(42, 72, 6);
    peakGeo.translate(0, 36, 0);
    const peakMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.92,
      flatShading: true,
    });
    const waterFallMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    geos.push(peakGeo);
    mats.push(peakMat, waterFallMat);

    const peaks: Array<[number, number, number]> = [
      [-555, 360, 1.15],
      [-345, 355, 0.95],
      [-575, 540, 1.25],
      [-340, 545, 1.05],
      [-455, 700, 1.35],
    ];
    for (const [px, pz, sc] of peaks) {
      const pk = new THREE.Mesh(peakGeo, peakMat);
      pk.position.set(px, -0.5, pz);
      pk.scale.setScalar(sc);
      z.detailGroup.add(pk);
      const lodPk = new THREE.Mesh(peakGeo, peakMat);
      lodPk.position.set(px, -0.5, pz);
      lodPk.scale.setScalar(sc);
      z.lodGroup.add(lodPk);
      obstacles.push({ x: px, z: pz, radius: 28 * sc });
    }

    // Cascade Waterfall Curtain near (-435, 445)
    const wfGeo = new THREE.BoxGeometry(14, 34, 2.5);
    geos.push(wfGeo);
    const wf = new THREE.Mesh(wfGeo, waterFallMat);
    wf.position.set(-400, 17, 455);
    z.detailGroup.add(wf);

    // Alpine Pine Forest
    const treeCount = preset === 'LOW' ? 36 : 64;
    const tTrunk = new THREE.CylinderGeometry(0.28, 0.4, 3.2, 6);
    tTrunk.translate(0, 1.6, 0);
    const tCrown = new THREE.ConeGeometry(2.8, 9.2, 6);
    tCrown.translate(0, 6.2, 0);
    geos.push(tTrunk, tCrown);
    const tTrunks = new THREE.InstancedMesh(tTrunk, treeTrunkMat, treeCount);
    const tCrowns = new THREE.InstancedMesh(tCrown, pineLeafMat, treeCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const tx = -690 + (i % 8) * 62 + ((i * 13) % 19);
      const tz = 240 + Math.floor(i / 8) * 55 + ((i * 7) % 15);
      d.position.set(tx, -0.3, tz);
      d.rotation.set(0, i * 0.7, 0);
      d.scale.setScalar(0.85 + (i % 4) * 0.14);
      d.updateMatrix();
      tTrunks.setMatrixAt(i, d.matrix);
      tCrowns.setMatrixAt(i, d.matrix);
    }
    tTrunks.computeBoundingSphere();
    tCrowns.computeBoundingSphere();
    z.detailGroup.add(tTrunks, tCrowns);
  }

  // === ZONE 4: INDUSTRIAL CITY (465, 450) ===
  {
    const z = createZone('industrial_city', 465, 450);
    const stackGeo = new THREE.CylinderGeometry(2.2, 3.2, 38, 10);
    stackGeo.translate(0, 19, 0);
    geos.push(stackGeo);

    const factories: Array<[number, number, number, number, number]> = [
      [355, 365, 42, 18, 28],
      [560, 365, 48, 22, 32],
      [360, 540, 44, 16, 30],
      [560, 540, 46, 20, 32],
    ];
    for (const [fx, fz, fw, fh, fd] of factories) {
      const hall = new THREE.Mesh(unitBoxGeo, concreteMat);
      hall.position.set(fx, -0.3, fz);
      hall.scale.set(fw, fh, fd);
      const stack = new THREE.Mesh(stackGeo, rustMat);
      stack.position.set(fx + fw * 0.35, -0.3, fz);
      z.detailGroup.add(hall, stack);

      const lod = new THREE.Mesh(unitBoxGeo, lodBlockMat);
      lod.position.set(fx, -0.3, fz);
      lod.scale.set(fw, fh, fd);
      z.lodGroup.add(lod);

      obstacles.push({ x: fx, z: fz, radius: Math.max(fw, fd) * 0.52 });
    }

    // Shipping Container Terminal stacks
    const containerColors = [0xdc2626, 0x0284c7, 0xf59e0b, 0x059669];
    const contMats = containerColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }),
    );
    mats.push(...contMats);
    for (let i = 0; i < 16; i++) {
      const cMesh = new THREE.Mesh(unitBoxGeo, contMats[i % contMats.length]);
      cMesh.position.set(
        610 + (i % 2) * 16,
        -0.25 + (i % 3) * 3.2,
        330 + Math.floor(i / 2) * 24,
      );
      cMesh.scale.set(12, 3.1, 4.5);
      z.detailGroup.add(cMesh);
    }
  }

  // === ZONE 5: OCEAN SUSPENSION BRIDGE (0, -520) ===
  {
    const z = createZone('conn_metro_ocean', 0, -520);
    const towerGeo = new THREE.BoxGeometry(2.6, 46, 2.6);
    const crossGeo = new THREE.BoxGeometry(22, 2.2, 2.2);
    const cableGeo = new THREE.CylinderGeometry(0.12, 0.12, 74, 6);
    geos.push(towerGeo, crossGeo, cableGeo);

    for (const tx of [-90, 90]) {
      for (const side of [-10, 10]) {
        const leg = new THREE.Mesh(towerGeo, redAccentMat);
        leg.position.set(tx, 22, -520 + side);
        z.detailGroup.add(leg);
        const lodLeg = new THREE.Mesh(towerGeo, redAccentMat);
        lodLeg.position.set(tx, 22, -520 + side);
        z.lodGroup.add(lodLeg);

        for (const dir of [-1, 1]) {
          const cable = new THREE.Mesh(cableGeo, steelMat);
          cable.position.set(tx + dir * 28, 24, -520 + side);
          cable.rotation.z = dir * 0.85;
          z.detailGroup.add(cable);
        }
      }
      const cross = new THREE.Mesh(crossGeo, redAccentMat);
      cross.position.set(tx, 38, -520);
      cross.rotation.y = Math.PI * 0.5;
      z.detailGroup.add(cross);
    }
  }

  // === ZONE 6: WEST ALPINE ROCK TUNNEL (-520, 0) ===
  {
    const z = createZone('conn_metro_mountain', -520, 0);
    const tunnelRoofGeo = new THREE.BoxGeometry(24, 3.5, 130);
    const tunnelWallGeo = new THREE.BoxGeometry(4, 11, 130);
    const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });
    geos.push(tunnelRoofGeo, tunnelWallGeo);
    mats.push(tunnelMat);

    const roof = new THREE.Mesh(tunnelRoofGeo, tunnelMat);
    roof.position.set(-520, 10.5, 0);
    const wallL = new THREE.Mesh(tunnelWallGeo, tunnelMat);
    wallL.position.set(-532, 5.2, 0);
    const wallR = new THREE.Mesh(tunnelWallGeo, tunnelMat);
    wallR.position.set(-508, 5.2, 0);
    z.detailGroup.add(roof, wallL, wallR);

    for (let tz = -50; tz <= 50; tz += 25) {
      const ceilingLight = new THREE.Mesh(bulbGeo, streetLampBulbMat);
      ceilingLight.position.set(-520, 8.6, tz);
      ceilingLight.scale.set(4, 1, 2);
      z.detailGroup.add(ceilingLight);
    }
    obstacles.push({ x: -533, z: 0, radius: 5 }, { x: -507, z: 0, radius: 5 });
  }

  // === ZONE 7 & 8: EAST HARBOR CAUSEWAY & SOUTH DESERT HIGHWAY ===
  {
    const zEast = createZone('conn_ocean_industrial', 520, 0);
    const pylonGeo = new THREE.BoxGeometry(3, 18, 3);
    geos.push(pylonGeo);
    for (const pz of [-60, 0, 60]) {
      const py = new THREE.Mesh(pylonGeo, concreteMat);
      py.position.set(520, -2, pz);
      zEast.detailGroup.add(py);
    }

    const zSouth = createZone('conn_mountain_industrial', 0, 520);
    const archGeo = new THREE.BoxGeometry(4, 14, 24);
    geos.push(archGeo);
    const signArch = new THREE.Mesh(archGeo, steelMat);
    signArch.position.set(0, 7, 520);
    zSouth.detailGroup.add(signArch);
  }

  // 3. Discoverable Activity Beacons across all 4 cities
  const beaconMeshes: Array<{ loc: OpenWorldLocation; ring: THREE.Mesh; pillar: THREE.Mesh }> = [];
  const ringGeo = new THREE.RingGeometry(4.2, 5.4, 28);
  ringGeo.rotateX(-Math.PI / 2);
  const pillarGeo = new THREE.CylinderGeometry(0.45, 0.45, 18, 12);
  pillarGeo.translate(0, 9, 0);
  geos.push(ringGeo, pillarGeo);

  for (const loc of OPEN_WORLD_LOCATIONS) {
    const color = new THREE.Color(loc.accentColor);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const pillarMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.25,
    });
    mats.push(ringMat, pillarMat);

    const ring = new THREE.Mesh(ringGeo, ringMat);
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    const surf = roadNet.querySurface(loc.x, loc.z);
    const yBase = surf.distToRoad < 24 ? surf.roadY : 0;
    ring.position.set(loc.x, yBase + 0.14, loc.z);
    pillar.position.set(loc.x, yBase, loc.z);
    group.add(ring, pillar);
    beaconMeshes.push({ loc, ring, pillar });
  }

  // 4. Pooled AI Traffic Meshes (cars, green CNGs, Dhaka Paribahan buses, trucks, motorcycles + riders)
  const trafficMeshes = new Map<string, THREE.Group>();
  const carBodyGeo = new THREE.BoxGeometry(1.88, 0.68, 4.35);
  const carRoofGeo = new THREE.BoxGeometry(1.52, 0.12, 1.85);
  const busBodyGeo = new THREE.BoxGeometry(2.5, 2.38, 8.6);
  const busSkirtGeo = new THREE.BoxGeometry(2.54, 0.62, 8.64);
  const busAcGeo = new THREE.BoxGeometry(1.5, 0.3, 2.0);
  const truckCabGeo = new THREE.BoxGeometry(2.35, 2.1, 2.5);
  const truckBedGeo = new THREE.BoxGeometry(2.4, 2.2, 5.6);
  const motoChassisGeo = new THREE.BoxGeometry(0.42, 0.42, 1.55);
  const motoWheelGeo = new THREE.TorusGeometry(0.28, 0.08, 6, 12);
  motoWheelGeo.rotateY(Math.PI / 2);
  const riderGeo = new THREE.BoxGeometry(0.44, 0.64, 0.32);
  const helmetGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const cngLowerGeo = new THREE.BoxGeometry(1.36, 0.72, 2.4);
  const cngCabGeo = new THREE.BoxGeometry(1.34, 0.84, 1.55);
  const cabinGeo = new THREE.BoxGeometry(1.58, 0.54, 2.15);
  const lampGeo = new THREE.BoxGeometry(0.36, 0.14, 0.08);
  const tailGeo = new THREE.BoxGeometry(1.48, 0.14, 0.1);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(
    carBodyGeo,
    carRoofGeo,
    busBodyGeo,
    busSkirtGeo,
    busAcGeo,
    truckCabGeo,
    truckBedGeo,
    motoChassisGeo,
    motoWheelGeo,
    riderGeo,
    helmetGeo,
    cngLowerGeo,
    cngCabGeo,
    cabinGeo,
    lampGeo,
    tailGeo,
    wheelGeo,
  );

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.14,
    metalness: 0.82,
  });
  const headBasicMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailBasicMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  const dhakaBusGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
  const cngGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.38, metalness: 0.22 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  mats.push(glassMat, headBasicMat, tailBasicMat, tireMat, dhakaBusGreenMat, cngGreenMat, helmetMat);

  let carSpawnSeq = 0;
  const getOrCreateTrafficGroup = (unit: TrafficUnitState): THREE.Group => {
    const existing = trafficMeshes.get(unit.id);
    if (existing) return existing;

    const g = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(unit.color),
      roughness: 0.32,
      metalness: 0.3,
    });
    mats.push(paintMat);

    const plateBasicMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    mats.push(plateBasicMat);
    const podLampGeo = new THREE.BoxGeometry(0.42, 0.12, 0.08);
    const plateSmallGeo = new THREE.BoxGeometry(0.48, 0.13, 0.04);
    geos.push(podLampGeo, plateSmallGeo);

    if (unit.archetype === 'bus') {
      const b = new THREE.Mesh(busBodyGeo, paintMat);
      b.position.y = 1.68;
      const skirt = new THREE.Mesh(busSkirtGeo, dhakaBusGreenMat);
      skirt.position.y = 0.72;
      const win = new THREE.Mesh(cabinGeo, glassMat);
      win.scale.set(1.6, 1.5, 3.6);
      win.position.set(0, 2.08, 0.1);
      const ac = new THREE.Mesh(busAcGeo, concreteMat);
      ac.position.set(0, 3.0, 0);
      for (const sx of [-0.92, 0.92]) {
        const hl = new THREE.Mesh(podLampGeo, headBasicMat);
        hl.position.set(sx, 0.82, 4.32);
        const tl = new THREE.Mesh(podLampGeo, tailBasicMat);
        tl.position.set(sx, 0.88, -4.32);
        g.add(hl, tl);
      }
      const plate = new THREE.Mesh(plateSmallGeo, plateBasicMat);
      plate.position.set(0, 0.62, -4.34);
      g.add(b, skirt, win, ac, plate);
    } else if (unit.archetype === 'truck') {
      const cab = new THREE.Mesh(truckCabGeo, paintMat);
      cab.position.set(0, 1.35, 2.6);
      const cabWin = new THREE.Mesh(cabinGeo, glassMat);
      cabWin.scale.set(1.3, 1.1, 0.6);
      cabWin.position.set(0, 1.8, 3.35);
      const bed = new THREE.Mesh(truckBedGeo, concreteMat);
      bed.position.set(0, 1.4, -1.6);
      for (const sx of [-0.88, 0.88]) {
        const hl = new THREE.Mesh(podLampGeo, headBasicMat);
        hl.position.set(sx, 0.72, 3.87);
        const tl = new THREE.Mesh(podLampGeo, tailBasicMat);
        tl.position.set(sx, 0.72, -4.42);
        g.add(hl, tl);
      }
      g.add(cab, cabWin, bed);
    } else if (unit.archetype === 'motorcycle') {
      const m = new THREE.Mesh(motoChassisGeo, paintMat);
      m.position.y = 0.62;
      const wf = new THREE.Mesh(motoWheelGeo, tireMat);
      wf.position.set(0, 0.3, 0.68);
      const wr = new THREE.Mesh(motoWheelGeo, tireMat);
      wr.position.set(0, 0.3, -0.68);
      const rider = new THREE.Mesh(riderGeo, tireMat);
      rider.position.set(0, 1.12, -0.05);
      rider.rotation.x = 0.2;
      const helm = new THREE.Mesh(helmetGeo, helmetMat);
      helm.position.set(0, 1.56, 0.06);
      const hl = new THREE.Mesh(lampGeo, headBasicMat);
      hl.scale.set(0.45, 0.9, 1);
      hl.position.set(0, 0.86, 0.78);
      const tl = new THREE.Mesh(lampGeo, tailBasicMat);
      tl.scale.set(0.45, 0.8, 1);
      tl.position.set(0, 0.74, -0.8);
      g.add(m, wf, wr, rider, helm, hl, tl);
    } else if (carSpawnSeq++ % 4 === 0) {
      // Iconic Dhaka Green CNG Auto-Rickshaw variant
      const lower = new THREE.Mesh(cngLowerGeo, cngGreenMat);
      lower.position.y = 0.6;
      const cab = new THREE.Mesh(cngCabGeo, tireMat);
      cab.position.set(0, 1.32, -0.4);
      const ws = new THREE.Mesh(lampGeo, glassMat);
      ws.scale.set(3.2, 4.2, 1);
      ws.position.set(0, 1.34, 0.75);
      const hl = new THREE.Mesh(lampGeo, headBasicMat);
      hl.scale.set(0.65, 1, 1);
      hl.position.set(0, 0.64, 1.24);
      for (const sx of [-0.46, 0.46]) {
        const tl = new THREE.Mesh(podLampGeo, tailBasicMat);
        tl.scale.set(0.65, 0.9, 1);
        tl.position.set(sx, 0.62, -1.24);
        g.add(tl);
      }
      g.add(lower, cab, ws, hl);
    } else {
      const b = new THREE.Mesh(carBodyGeo, paintMat);
      b.position.y = 0.56;
      const c = new THREE.Mesh(cabinGeo, glassMat);
      c.position.set(0, 1.1, -0.15);
      const r = new THREE.Mesh(carRoofGeo, paintMat);
      r.position.set(0, 1.38, -0.18);
      for (const sx of [-0.66, 0.66]) {
        const hl = new THREE.Mesh(podLampGeo, headBasicMat);
        hl.position.set(sx, 0.62, 2.2);
        const tl = new THREE.Mesh(podLampGeo, tailBasicMat);
        tl.position.set(sx, 0.70, -2.2);
        g.add(hl, tl);
      }
      const rearPlate = new THREE.Mesh(plateSmallGeo, plateBasicMat);
      rearPlate.position.set(0, 0.48, -2.2);
      g.add(b, c, r, rearPlate);
      for (const [wx, wz] of [
        [-0.86, 1.3],
        [0.86, 1.3],
        [-0.86, -1.3],
        [0.86, -1.3],
      ]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      }
    }

    group.add(g);
    trafficMeshes.set(unit.id, g);
    return g;
  };

  // 5. Police Interceptor Meshes (2 pursuit vehicles with alternating red/blue lightbars)
  const policeGroups: Array<{
    root: THREE.Group;
    redBar: THREE.Mesh;
    blueBar: THREE.Mesh;
  }> = [];
  const polWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.4,
  });
  const polBlackMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.28,
    metalness: 0.5,
  });
  const barRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const barBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const barGeo = new THREE.BoxGeometry(0.55, 0.16, 0.28);
  geos.push(barGeo);
  mats.push(polWhiteMat, polBlackMat, barRedMat, barBlueMat);

  for (let i = 0; i < 2; i++) {
    const root = new THREE.Group();
    const hull = new THREE.Mesh(carBodyGeo, polBlackMat);
    hull.position.y = 0.58;
    const doors = new THREE.Mesh(cabinGeo, polWhiteMat);
    doors.position.set(0, 1.12, -0.15);
    const redBar = new THREE.Mesh(barGeo, barRedMat);
    redBar.position.set(-0.34, 1.48, -0.1);
    const blueBar = new THREE.Mesh(barGeo, barBlueMat);
    blueBar.position.set(0.34, 1.48, -0.1);
    root.add(hull, doors, redBar, blueBar);
    root.visible = false;
    group.add(root);
    policeGroups.push({ root, redBar, blueBar });
  }

  // 6. Lightweight Rain Particle Pool (zero-GC)
  const rainCount = preset === 'LOW' ? 220 : 480;
  const rainGeo = new THREE.BufferGeometry();
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 28;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xbae6fd,
    size: 0.28,
    transparent: true,
    opacity: 0.65,
  });
  geos.push(rainGeo);
  mats.push(rainMat);
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  group.add(rainPoints);

  const applyWeather = (weather: OpenWorldWeatherMode) => {
    const isNight = weather === 'night';
    const isRain = weather === 'rain';
    const isSunset = weather === 'sunset';
    const isSunrise = weather === 'sunrise';
    const isCloudy = weather === 'cloudy' || weather === 'fog';

    skyMat.map =
      isNight || isRain
        ? skyNightTex
        : isSunset
          ? skySunsetTex
          : isSunrise
            ? skySunriseTex
            : isCloudy
              ? skyCloudyTex
              : skyDayTex;
    skyMat.needsUpdate = true;

    roadMat.roughness = isRain ? 0.09 : isNight ? 0.22 : isCloudy ? 0.42 : 0.34;
    roadMat.metalness = isRain ? 0.52 : isNight ? 0.38 : 0.26;
    roadMat.clearcoat = isRain ? 1.0 : isNight ? 0.72 : 0.52;
    roadMat.clearcoatRoughness = isRain ? 0.05 : 0.22;

    const emInt = isNight ? 0.9 : isSunset ? 0.44 : isRain ? 0.56 : isSunrise ? 0.3 : 0.18;
    glassTowerMat.emissiveIntensity = emInt;
    warmTowerMat.emissiveIntensity = emInt;
    hotelTowerMat.emissiveIntensity = emInt * 1.1;

    rainPoints.visible = isRain;
  };

  let streamTimer = 1.0;
  let lastLoadedCount = zones.length;

  const update = (
    px: number,
    pz: number,
    elapsedSec: number,
    dt: number,
    weather: OpenWorldWeatherMode,
    traffic: TrafficUnitState[],
    police: PoliceUnitState[],
    activeWaypointId: string | null,
  ): number => {
    skyDome.position.set(px, 0, pz);

    // Sync Metro City 3-phase traffic light lamps (Green 8s -> Amber 2s -> Red 8s)
    const cycleSec = elapsedSec % 18;
    if (metroRedLightMesh && metroAmberLightMesh && metroGreenLightMesh) {
      metroGreenLightMesh.visible = cycleSec < 8;
      metroAmberLightMesh.visible = cycleSec >= 8 && cycleSec < 10;
      metroRedLightMesh.visible = cycleSec >= 10;
    }

    // Zone Streaming every 0.25s
    streamTimer += dt;
    if (streamTimer >= 0.25) {
      streamTimer = 0;
      let loaded = 0;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const dist = Math.hypot(px - z.centerX, pz - z.centerZ);
        if (z.isDetailLoaded && dist > 1020) {
          z.isDetailLoaded = false;
          z.detailGroup.visible = false;
          z.lodGroup.visible = true;
        } else if (!z.isDetailLoaded && dist < 880) {
          z.isDetailLoaded = true;
          z.detailGroup.visible = true;
          z.lodGroup.visible = false;
        }
        if (z.isDetailLoaded) loaded++;
      }
      lastLoadedCount = loaded;
    }

    // Animate activity beacons
    for (let i = 0; i < beaconMeshes.length; i++) {
      const b = beaconMeshes[i];
      const isWp = b.loc.id === activeWaypointId;
      const scale = isWp ? 1.2 + Math.sin(elapsedSec * 4) * 0.15 : 1.0;
      b.ring.scale.setScalar(scale);
      b.pillar.visible = isWp || Math.hypot(px - b.loc.x, pz - b.loc.z) < 360;
    }

    // Sync Traffic positions
    for (let i = 0; i < traffic.length; i++) {
      const t = traffic[i];
      const g = getOrCreateTrafficGroup(t);
      const dist = Math.hypot(px - t.x, pz - t.z);
      g.visible = dist < 420;
      if (g.visible) {
        g.position.set(t.x, t.y, t.z);
        g.rotation.y = t.heading;
      }
    }

    // Sync Police interceptors & flashing lightbars
    const flash = Math.floor(elapsedSec * 10) % 2 === 0;
    for (let i = 0; i < police.length; i++) {
      const p = police[i];
      const pg = policeGroups[i];
      if (!pg) continue;
      pg.root.visible = p.active;
      if (p.active) {
        pg.root.position.set(p.x, p.y, p.z);
        pg.root.rotation.y = p.heading;
        pg.redBar.visible = flash;
        pg.blueBar.visible = !flash;
      }
    }

    // Rain particle drop update
    if (weather === 'rain') {
      rainPoints.position.set(px, 0, pz);
      for (let i = 0; i < rainCount; i++) {
        rainPositions[i * 3 + 1] -= 34 * dt;
        if (rainPositions[i * 3 + 1] < 0) {
          rainPositions[i * 3 + 1] = 26;
        }
      }
      (rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    void OPEN_WORLD_CITIES;
    return lastLoadedCount;
  };

  return {
    group,
    obstacles,
    applyWeather,
    update,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
