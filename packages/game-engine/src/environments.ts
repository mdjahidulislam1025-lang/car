import * as THREE from 'three';
import type {
  DhakaLocationZone,
  DhakaWeatherPreset,
  GraphicsPreset,
  TrackDefinition,
} from '@street-racing/shared-types';
import { TrackSpline } from '@street-racing/physics';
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

export interface BuiltTrackEnvironment {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export interface DhakaEnvironmentOptions {
  zone?: DhakaLocationZone;
  weather?: DhakaWeatherPreset;
}

function createAsphaltTexture(
  env: TrackDefinition['environment'],
  isWetDay: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseTone =
    env === 'city_night'
      ? isWetDay
        ? '#232833'
        : '#2b303a'
      : env === 'desert_circuit'
        ? '#2c2724'
        : env === 'mountain_highway'
          ? '#1f232b'
          : '#232830';
  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, 512, 512);

  if (env === 'city_night') {
    // Longitudinal glossy wet tire-track reflections / sheen
    for (const laneCenter of [82, 196, 316, 430]) {
      const grad = ctx.createLinearGradient(laneCenter - 46, 0, laneCenter + 46, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, isWetDay ? 'rgba(186,230,253,0.08)' : 'rgba(255,255,255,0.04)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(laneCenter - 46, 0, 92, 512);
    }
  }

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (env === 'city_night') {
    // Yellow outer boulevard lines
    ctx.fillStyle = '#facc15';
    ctx.fillRect(22, 0, 7, 512);
    ctx.fillRect(483, 0, 7, 512);

    // 3 dashed white lane dividers (4 realistic lanes)
    ctx.fillStyle = '#f8fafc';
    for (const lx of [138, 256, 374]) {
      for (let y = 14; y < 512; y += 64) {
        ctx.fillRect(lx - 3, y, 6, 34);
      }
    }
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(18, 0, 10, 512);
    ctx.fillRect(484, 0, 10, 512);
    ctx.fillStyle = env === 'desert_circuit' || env === 'mountain_highway' ? '#f59e0b' : '#cbd5e1';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 36);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, env === 'city_night' ? 72 : 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      ctx.fillStyle = (x / size + y / size) % 2 === 0 ? '#f8fafc' : '#090a0d';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripedCurbTexture(
  primaryHex: string,
  secondaryHex: string,
  repeatAlong = 190,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const blockW = 32;
  for (let x = 0; x < 256; x += blockW) {
    ctx.fillStyle = (x / blockW) % 2 === 0 ? secondaryHex : primaryHex;
    ctx.fillRect(x, 0, blockW, 64);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0, 54, 256, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatAlong, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDaylightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1d4ed8');
  grad.addColorStop(0.28, '#3b82f6');
  grad.addColorStop(0.50, '#93c5fd');
  grad.addColorStop(0.58, '#e0f2fe');
  grad.addColorStop(0.72, '#94a3b8');
  grad.addColorStop(1.0, '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft sunlit cumulus clouds
  for (let i = 0; i < 48; i++) {
    const cx = (i * 89) % 1024;
    const cy = 92 + ((i * 41) % 150);
    const cw = 80 + (i % 6) * 34;
    const ch = 18 + (i % 4) * 9;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.65);
    cGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    cGrad.addColorStop(0.5, 'rgba(241, 245, 249, 0.42)');
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSunsetSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#17386b');
  skyGrad.addColorStop(0.24, '#3b6ca8');
  skyGrad.addColorStop(0.42, '#8faec9');
  skyGrad.addColorStop(0.51, '#f7b277');
  skyGrad.addColorStop(0.57, '#f59e0b');
  skyGrad.addColorStop(0.66, '#d97745');
  skyGrad.addColorStop(1.0, '#5a3d31');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const sunGlow = ctx.createRadialGradient(512, 272, 12, 512, 272, 260);
  sunGlow.addColorStop(0, 'rgba(255, 248, 220, 0.96)');
  sunGlow.addColorStop(0.22, 'rgba(254, 215, 130, 0.72)');
  sunGlow.addColorStop(0.55, 'rgba(249, 115, 22, 0.28)');
  sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 42; i++) {
    const cx = (i * 97) % 1024;
    const cy = 95 + ((i * 37) % 165);
    const cw = 90 + (i % 5) * 45;
    const ch = 12 + (i % 4) * 7;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.6);
    cGrad.addColorStop(0, cy > 195 ? 'rgba(255, 224, 178, 0.42)' : 'rgba(241, 245, 249, 0.25)');
    cGrad.addColorStop(1, 'rgba(255, 224, 178, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNightDriveSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#0b1836');
  grad.addColorStop(0.24, '#1b3b75');
  grad.addColorStop(0.46, '#3b67a8');
  grad.addColorStop(0.56, '#648ec8');
  grad.addColorStop(0.68, '#3b4f78');
  grad.addColorStop(1.0, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle evening blue-hour clouds
  for (let i = 0; i < 36; i++) {
    const cx = (i * 107) % 1024;
    const cy = 110 + ((i * 43) % 130);
    const cw = 95 + (i % 5) * 32;
    const ch = 14 + (i % 4) * 7;
    const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw * 0.65);
    cGrad.addColorStop(0, 'rgba(147, 197, 253, 0.24)');
    cGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLoveDhakaSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);

  // Glowing crimson heart
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  const hx = 96;
  const hy = 72;
  ctx.moveTo(hx, hy + 42);
  ctx.bezierCurveTo(hx - 54, hy + 6, hx - 54, hy - 36, hx - 22, hy - 36);
  ctx.bezierCurveTo(hx - 6, hy - 36, hx, hy - 20, hx, hy - 14);
  ctx.bezierCurveTo(hx, hy - 20, hx + 6, hy - 36, hx + 22, hy - 36);
  ctx.bezierCurveTo(hx + 54, hy - 36, hx + 54, hy + 6, hx, hy + 42);
  ctx.fill();

  // Crisp illuminated DHAKA lettering
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px Arial, sans-serif';
  ctx.fillText('DHAKA', 162, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDhakaMetroEmblemPillarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 3);
  }

  // Red circular crescent badge
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 220, 62, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();

  // Stylized teal/slate metro train front inside emblem
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(92, 185, 72, 68);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(100, 194, 56, 28);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(92, 232, 72, 9);

  // Subtle green track rails below icon
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(86, 274);
  ctx.lineTo(106, 254);
  ctx.moveTo(170, 274);
  ctx.lineTo(150, 254);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('Dhaka', 128, 326);
  ctx.font = '600 28px Arial, sans-serif';
  ctx.fillText('Metro Rail', 128, 362);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMetroPillarMuralTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#ebe6dc';
  ctx.fillRect(16, 110, 224, 382);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 114, 216, 374);

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 215, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.moveTo(46, 338);
  ctx.lineTo(128, 128);
  ctx.lineTo(210, 338);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#14532d';
  ctx.textAlign = 'center';
  ctx.font = 'bold 31px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText('আমার', 128, 382);
  ctx.fillText('সোনার', 128, 422);
  ctx.fillText('বাংলাদেশ', 128, 464);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOverbridgeBannerTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = '#047857';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 178, 1024, 14);

  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText(label, 512, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOverheadHighwayGantryTexture(activeZoneId?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b683e';
  ctx.fillRect(0, 0, 1024, 224);

  const panels = [
    { id: 'gulshan', bn: 'গুলশান', en: 'Gulshan', arrow: '↑' },
    { id: 'banani', bn: 'বনানী', en: 'Banani', arrow: '↑' },
    { id: 'dhanmondi', bn: 'ধানমন্ডি', en: 'Dhanmondi', arrow: '↑' },
    { id: 'motijheel', bn: 'মতিঝিল', en: 'Motijheel', arrow: '→' },
  ];

  const colW = 256;
  panels.forEach((p, idx) => {
    const x0 = idx * colW;
    const isActive = p.id === activeZoneId;

    if (isActive) {
      ctx.fillStyle = '#0f7a4a';
      ctx.fillRect(x0 + 6, 6, colW - 12, 212);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.strokeRect(x0 + 8, 8, colW - 16, 208);
    } else {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.strokeRect(x0 + 8, 8, colW - 16, 208);
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 42px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
    ctx.fillText(p.bn, x0 + 22, 92);
    ctx.font = '600 32px Arial, sans-serif';
    ctx.fillText(p.en, x0 + 22, 152);

    ctx.textAlign = 'center';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText(p.arrow, x0 + colW - 44, 128);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDreamsBillboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#f3ebd8');
  grad.addColorStop(0.62, '#e8dcc4');
  grad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 384);

  // Subtle Dhaka skyline silhouette along bottom
  ctx.fillStyle = '#334155';
  const heights = [90, 125, 78, 155, 110, 145, 195, 130, 165, 105, 140, 175, 115, 95];
  heights.forEach((h, idx) => {
    const bw = 54;
    ctx.fillRect(idx * 55, 384 - h, bw - 4, h);
  });

  // Main typography: DHAKA / The City of Dreams
  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  ctx.font = '900 94px Arial, sans-serif';
  ctx.fillText('DHAKA', 384, 136);
  ctx.font = 'italic 600 48px Georgia, serif';
  ctx.fillText('The City of Dreams', 384, 206);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 760, 376);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDhakaBuildingTexture(weather: DhakaWeatherPreset): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const isWetDay = weather === 'daylight_wet';
  const isNightDrive = weather === 'night_drive';

  ctx.fillStyle = isNightDrive ? '#1e293b' : isWetDay ? '#93c5fd' : '#cbd5e1';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 16; row < 496; row += 28) {
    ctx.fillStyle = isNightDrive ? '#0f172a' : isWetDay ? '#e2e8f0' : '#94a3b8';
    ctx.fillRect(0, row + 18, 256, 6);
    for (let col = 14; col < 242; col += 28) {
      const sunReflect = Math.random();
      ctx.fillStyle = isNightDrive
        ? sunReflect > 0.62
          ? '#fde68a'
          : sunReflect > 0.38
            ? '#7dd3fc'
            : '#0f172a'
        : isWetDay
          ? sunReflect > 0.65
            ? '#60a5fa'
            : sunReflect > 0.3
              ? '#1d4ed8'
              : '#0f172a'
          : sunReflect > 0.72
            ? '#fde68a'
            : sunReflect > 0.35
              ? '#334155'
              : '#1e3a5f';
      ctx.fillRect(col, row, 18, 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLandmarkHeaderTexture(title: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 6, 500, 100);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText(title, 256, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDhakaBusRearTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 256, 180);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 180, 256, 76);

  // Rear window
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(24, 24, 208, 66);

  // "ঢাকা পরিবহন" signage
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText('ঢাকা পরিবহন', 128, 146);

  // Yellow plate + red tail lamps
  ctx.fillStyle = '#facc15';
  ctx.fillRect(92, 198, 72, 22);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(18, 196, 30, 20);
  ctx.fillRect(208, 196, 30, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDhakaCngRearTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 140);
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 140, 256, 116);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(46, 28, 164, 52);

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText('CNG', 128, 188);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(90, 212, 76, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeometry(
  spline: TrackSpline,
  halfWidth: number,
  yOffset: number,
  innerScale = 1,
): THREE.BufferGeometry {
  const samples = spline.samples;
  const count = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const hw = halfWidth * innerScale;
    const lx = s.x - s.rx * hw;
    const lz = s.z - s.rz * hw;
    const rx = s.x + s.rx * hw;
    const rz = s.z + s.rz * hw;
    const y = s.y + yOffset;

    positions.push(lx, y, lz, rx, y, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, i / count, 1, i / count);

    if (i < count) {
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
  return geo;
}

function buildCurbOrWallGeometry(
  spline: TrackSpline,
  offsetDist: number,
  width: number,
  height: number,
  yBase: number,
): THREE.BufferGeometry {
  const samples = spline.samples;
  const count = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= count; i++) {
    const s = samples[i % count];
    const cx = s.x + s.rx * offsetDist;
    const cz = s.z + s.rz * offsetDist;
    const lx = cx - s.rx * (width * 0.5);
    const lz = cz - s.rz * (width * 0.5);
    const rx = cx + s.rx * (width * 0.5);
    const rz = cz + s.rz * (width * 0.5);
    const u = i / count;

    positions.push(
      lx, s.y + yBase, lz,
      lx, s.y + yBase + height, lz,
      rx, s.y + yBase + height, rz,
      rx, s.y + yBase, rz,
    );
    uvs.push(u, 0, u, 0.5, u, 0.5, u, 1);

    if (i < count) {
      const a = i * 4;
      const b = (i + 1) * 4;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createDhakaCngMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  rearTex: THREE.CanvasTexture,
): THREE.Group {
  const cng = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.42, metalness: 0.25 });
  const hoodMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  mats.push(greenMat, hoodMat, rearMat, tireMat);

  const bodyGeo = new THREE.BoxGeometry(1.36, 1.48, 2.38);
  const roofGeo = new THREE.BoxGeometry(1.32, 0.16, 2.02);
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(bodyGeo, roofGeo, wheelGeo);

  const body = new THREE.Mesh(bodyGeo, [
    greenMat,
    greenMat,
    hoodMat,
    hoodMat,
    greenMat,
    rearMat,
  ]);
  body.position.set(0, 0.96, 0);
  const roof = new THREE.Mesh(roofGeo, hoodMat);
  roof.position.set(0, 1.72, -0.1);

  const wFront = new THREE.Mesh(wheelGeo, tireMat);
  wFront.position.set(0, 0.24, 0.96);
  const wRearL = new THREE.Mesh(wheelGeo, tireMat);
  wRearL.position.set(-0.62, 0.24, -0.82);
  const wRearR = new THREE.Mesh(wheelGeo, tireMat);
  wRearR.position.set(0.62, 0.24, -0.82);

  cng.add(body, roof, wFront, wRearL, wRearR);
  return cng;
}

function createDhakaBusMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  rearTex: THREE.CanvasTexture,
): THREE.Group {
  const bus = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.2 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5, metalness: 0.15 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.45 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  mats.push(redMat, greenMat, rearMat, winMat, tireMat);

  const bodyGeo = new THREE.BoxGeometry(2.55, 2.58, 8.8);
  const lowerSkirtGeo = new THREE.BoxGeometry(2.57, 0.65, 8.82);
  const sideWinGeo = new THREE.BoxGeometry(2.58, 0.85, 8.1);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(bodyGeo, lowerSkirtGeo, sideWinGeo, wheelGeo);

  const body = new THREE.Mesh(bodyGeo, [
    redMat,
    redMat,
    redMat,
    greenMat,
    redMat,
    rearMat,
  ]);
  body.position.set(0, 1.72, 0);

  const skirt = new THREE.Mesh(lowerSkirtGeo, greenMat);
  skirt.position.set(0, 0.74, 0);

  const sideWins = new THREE.Mesh(sideWinGeo, winMat);
  sideWins.position.set(0, 2.22, 0.12);

  for (const [wx, wz] of [
    [-1.18, -2.8],
    [1.18, -2.8],
    [-1.18, 2.7],
    [1.18, 2.7],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.46, wz);
    bus.add(w);
  }

  bus.add(body, skirt, sideWins);
  return bus;
}

function createDhakaSedanMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const sedan = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  mats.push(whiteMat, glassMat, redMat, tireMat);

  const baseGeo = new THREE.BoxGeometry(1.85, 0.65, 4.4);
  const cabinGeo = new THREE.BoxGeometry(1.62, 0.56, 2.2);
  const tailGeo = new THREE.BoxGeometry(1.55, 0.14, 0.08);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(baseGeo, cabinGeo, tailGeo, wheelGeo);

  const base = new THREE.Mesh(baseGeo, whiteMat);
  base.position.set(0, 0.54, 0);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.08, -0.15);
  const tail = new THREE.Mesh(tailGeo, redMat);
  tail.position.set(0, 0.68, -2.21);

  for (const [wx, wz] of [
    [-0.88, 1.32],
    [0.88, 1.32],
    [-0.88, -1.32],
    [0.88, -1.32],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    sedan.add(w);
  }
  sedan.add(base, cabin, tail);
  return sedan;
}

export function buildTrackEnvironment(
  track: TrackDefinition,
  spline: TrackSpline,
  maxAnisotropy: number,
  preset: GraphicsPreset,
  dhakaOptions?: DhakaEnvironmentOptions,
): BuiltTrackEnvironment {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const updaters: Array<(t: number) => void> = [];

  const activeZone = dhakaOptions?.zone;
  const activeWeather: DhakaWeatherPreset =
    dhakaOptions?.weather ?? activeZone?.defaultWeather ?? 'daylight_wet';
  const isWetDay = activeWeather === 'daylight_wet';
  const isNightDrive = activeWeather === 'night_drive';

  // 1. Extended Ground / Terrain Plane
  const groundSize = 2200;
  const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize);
  groundGeo.rotateX(-Math.PI / 2);
  geos.push(groundGeo);

  const groundColor =
    track.environment === 'city_night'
      ? isNightDrive
        ? 0x161f29
        : isWetDay
          ? 0x24332a
          : 0x2c3430
      : track.environment === 'mountain_highway'
        ? 0x1c2b22
        : track.environment === 'desert_circuit'
          ? 0x9c5a3c
          : 0x164e63;

  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: track.environment === 'coastal_highway' ? 0.25 : 0.92,
    metalness: track.environment === 'coastal_highway' ? 0.15 : 0.02,
  });

  if (track.environment === 'coastal_highway') {
    const waveUniform = { value: 0 };
    groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waveUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.y += sin(transformed.x * 0.04 + uTime * 1.4) * 0.25 + cos(transformed.z * 0.05 + uTime * 1.1) * 0.2;`,
        );
    };
    updaters.push((t) => {
      waveUniform.value = t;
    });
  }

  mats.push(groundMat);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(130, -0.35, -40);
  ground.receiveShadow = true;
  group.add(ground);

  // Sky dome for Dhaka City Showdown / Sunset / Night Drive
  if (track.environment === 'city_night') {
    const skyTex = isNightDrive
      ? createNightDriveSkyTexture()
      : isWetDay
        ? createDaylightSkyTexture()
        : createSunsetSkyTexture();
    skyTex.anisotropy = maxAnisotropy;
    texs.push(skyTex);
    const skyGeo = new THREE.SphereGeometry(950, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    geos.push(skyGeo);
    mats.push(skyMat);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.rotation.y = Math.PI * 0.5;
    group.add(skyDome);
  }

  // 2. Road Asphalt Ribbon (glossy wet reflective tarmac in daylight_wet & night_drive)
  const asphaltTex = createAsphaltTexture(track.environment, isWetDay || isNightDrive);
  asphaltTex.anisotropy = maxAnisotropy;
  texs.push(asphaltTex);

  const roadGeo = buildRibbonGeometry(spline, spline.roadWidth * 0.54, 0.03);
  geos.push(roadGeo);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness:
      track.environment === 'city_night'
        ? isNightDrive
          ? 0.34
          : isWetDay
            ? 0.24
            : 0.58
        : 0.72,
    metalness:
      track.environment === 'city_night'
        ? isNightDrive
          ? 0.18
          : isWetDay
            ? 0.24
            : 0.08
        : 0.04,
  });
  mats.push(roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 3. Outer Curbs, Guardrails & Sidewalks
  const wallOffset = spline.roadWidth * 0.56;

  if (track.environment === 'city_night') {
    const redWhiteCurbTex = createStripedCurbTexture('#dc2626', '#f8fafc', 200);
    const blackWhiteCurbTex = createStripedCurbTexture('#111827', '#f8fafc', 200);
    redWhiteCurbTex.anisotropy = maxAnisotropy;
    blackWhiteCurbTex.anisotropy = maxAnisotropy;
    texs.push(redWhiteCurbTex, blackWhiteCurbTex);

    const leftCurbMat = new THREE.MeshStandardMaterial({
      map: redWhiteCurbTex,
      roughness: 0.65,
      metalness: 0.05,
    });
    const rightCurbMat = new THREE.MeshStandardMaterial({
      map: blackWhiteCurbTex,
      roughness: 0.65,
      metalness: 0.05,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.88,
    });
    const steelRailMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      metalness: 0.82,
      roughness: 0.28,
    });
    const hedgeMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.9,
    });
    mats.push(leftCurbMat, rightCurbMat, sidewalkMat, steelRailMat, hedgeMat);

    for (const side of [-1, 1]) {
      const curbGeo = buildCurbOrWallGeometry(spline, side * (wallOffset - 0.12), 0.72, 0.36, 0.01);
      geos.push(curbGeo);
      const curb = new THREE.Mesh(curbGeo, side === -1 ? leftCurbMat : rightCurbMat);
      curb.castShadow = true;
      curb.receiveShadow = true;
      group.add(curb);

      const walkGeo = buildCurbOrWallGeometry(spline, side * (wallOffset + 2.3), 4.2, 0.24, -0.02);
      geos.push(walkGeo);
      const walk = new THREE.Mesh(walkGeo, sidewalkMat);
      walk.receiveShadow = true;
      group.add(walk);

      const topRailGeo = buildCurbOrWallGeometry(spline, side * (wallOffset + 0.18), 0.1, 0.09, 0.96);
      const midRailGeo = buildCurbOrWallGeometry(spline, side * (wallOffset + 0.18), 0.08, 0.07, 0.62);
      geos.push(topRailGeo, midRailGeo);
      group.add(
        new THREE.Mesh(topRailGeo, steelRailMat),
        new THREE.Mesh(midRailGeo, steelRailMat),
      );

      const hedgeGeo = buildCurbOrWallGeometry(spline, side * (wallOffset + 1.05), 1.05, 0.68, 0.22);
      geos.push(hedgeGeo);
      const hedge = new THREE.Mesh(hedgeGeo, hedgeMat);
      hedge.castShadow = true;
      hedge.receiveShadow = true;
      group.add(hedge);
    }

    const postCount = 240;
    const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.75, 6);
    postGeo.translate(0, 0.375, 0);
    geos.push(postGeo);
    const postInst = new THREE.InstancedMesh(postGeo, steelRailMat, postCount * 2);
    const dummyPost = new THREE.Object3D();
    let pIdx = 0;
    for (let i = 0; i < postCount; i++) {
      const s = spline.samples[i % spline.samples.length];
      for (const side of [-1, 1]) {
        dummyPost.position.set(
          s.x + s.rx * side * (wallOffset + 0.18),
          s.y + 0.32,
          s.z + s.rz * side * (wallOffset + 0.18),
        );
        dummyPost.updateMatrix();
        postInst.setMatrixAt(pIdx++, dummyPost.matrix);
      }
    }
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    group.add(postInst);

    const bloomCount = preset === 'LOW' ? 90 : 180;
    const bloomGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const bloomMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.75 });
    geos.push(bloomGeo);
    mats.push(bloomMat);
    const bloomInst = new THREE.InstancedMesh(bloomGeo, bloomMat, bloomCount);
    const bloomColor = new THREE.Color();
    for (let i = 0; i < bloomCount; i++) {
      const s = spline.samples[(i * 3) % spline.samples.length];
      const side = i % 3 === 0 ? -1 : 1;
      const jitter = ((i % 7) - 3) * 0.12;
      dummyPost.position.set(
        s.x + s.rx * side * (wallOffset + 1.0 + jitter),
        s.y + 0.92 + (i % 3) * 0.08,
        s.z + s.rz * side * (wallOffset + 1.0 + jitter),
      );
      dummyPost.scale.setScalar(0.8 + (i % 4) * 0.15);
      dummyPost.updateMatrix();
      bloomInst.setMatrixAt(i, dummyPost.matrix);
      bloomColor.setHex(i % 4 === 0 ? 0xfb7185 : 0xec4899);
      bloomInst.setColorAt(i, bloomColor);
    }
    bloomInst.instanceMatrix.needsUpdate = true;
    if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
    bloomInst.computeBoundingSphere();
    group.add(bloomInst);
  } else {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.65,
      roughness: 0.38,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(track.accentColor),
      emissive: new THREE.Color(track.accentColor),
      emissiveIntensity: 0.25,
      roughness: 0.4,
    });
    mats.push(wallMat, stripeMat);

    for (const side of [-1, 1]) {
      const wallGeo = buildCurbOrWallGeometry(spline, side * wallOffset, 0.55, 0.95, 0.02);
      geos.push(wallGeo);
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);

      const railStripeGeo = buildCurbOrWallGeometry(spline, side * (wallOffset - 0.12), 0.18, 0.14, 0.72);
      geos.push(railStripeGeo);
      const railStripe = new THREE.Mesh(railStripeGeo, stripeMat);
      group.add(railStripe);
    }
  }

  // 4. Start/Finish Line Checkered Strip & Gantry Arch
  const startSample = spline.samples[0];
  const startHeading = Math.atan2(startSample.tx, startSample.tz);
  const startGroup = new THREE.Group();
  startGroup.position.set(startSample.x, startSample.y + 0.05, startSample.z);
  startGroup.rotation.y = startHeading;

  const checkTex = createCheckeredTexture();
  texs.push(checkTex);
  const stripGeo = new THREE.PlaneGeometry(spline.roadWidth * 1.02, 4.2);
  stripGeo.rotateX(-Math.PI / 2);
  const stripMat = new THREE.MeshStandardMaterial({
    map: checkTex,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  geos.push(stripGeo);
  mats.push(stripMat);
  const stripMesh = new THREE.Mesh(stripGeo, stripMat);
  startGroup.add(stripMesh);

  if (track.environment !== 'city_night') {
    const pillarGeo = new THREE.BoxGeometry(0.9, 7.5, 0.9);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
    const bannerGeo = new THREE.BoxGeometry(spline.roadWidth + 2.4, 1.5, 1.0);
    const bannerMat = new THREE.MeshStandardMaterial({
      color: 0x090a0d,
      emissive: new THREE.Color(track.accentColor),
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });
    geos.push(pillarGeo, bannerGeo);
    mats.push(pillarMat, bannerMat);

    const halfSpan = spline.roadWidth * 0.56;
    const pLeft = new THREE.Mesh(pillarGeo, pillarMat);
    pLeft.position.set(-halfSpan, 3.75, 0);
    const pRight = new THREE.Mesh(pillarGeo, pillarMat);
    pRight.position.set(halfSpan, 3.75, 0);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(0, 7.0, 0);
    startGroup.add(pLeft, pRight, banner);
  } else {
    const beaconBaseGeo = new THREE.BoxGeometry(0.65, 2.4, 0.65);
    const beaconCapGeo = new THREE.BoxGeometry(0.75, 0.45, 0.75);
    const beaconBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 });
    const beaconLightMat = new THREE.MeshBasicMaterial({ color: 0xe11d48 });
    geos.push(beaconBaseGeo, beaconCapGeo);
    mats.push(beaconBaseMat, beaconLightMat);
    const halfSpan = spline.roadWidth * 0.58;
    for (const sx of [-halfSpan, halfSpan]) {
      const bBase = new THREE.Mesh(beaconBaseGeo, beaconBaseMat);
      bBase.position.set(sx, 1.2, 0);
      const bCap = new THREE.Mesh(beaconCapGeo, beaconLightMat);
      bCap.position.set(sx, 2.55, 0);
      startGroup.add(bBase, bCap);
    }
  }
  group.add(startGroup);

  // 5. Environment-Specific Architecture & Landmarks
  const propCount = preset === 'LOW' ? 50 : preset === 'MEDIUM' ? 90 : 130;
  const dummy = new THREE.Object3D();
  const colorHelper = new THREE.Color();

  const isInsideRoad = (px: number, pz: number): boolean => {
    const p = spline.project(px, pz);
    return Math.abs(p.lateralOffset) < spline.roadWidth * 0.85;
  };

  if (track.environment === 'city_night') {
    // === A. ELEVATED DHAKA METRO RAIL (MRT-6) VIADUCT ON RIGHT SIDE ===
    const viaductOffset = spline.roadWidth * 0.56 + 3.4;
    const viaductConcreteMat = new THREE.MeshStandardMaterial({
      color: 0xc8c3b8,
      roughness: 0.84,
      metalness: 0.04,
    });
    const viaductSteelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.72,
    });
    mats.push(viaductConcreteMat, viaductSteelMat);

    const girderGeo = buildCurbOrWallGeometry(spline, viaductOffset, 4.4, 1.45, 7.2);
    const lowerParapetGeo = buildCurbOrWallGeometry(spline, viaductOffset - 2.05, 0.35, 0.75, 8.65);
    const railFenceGeo = buildCurbOrWallGeometry(spline, viaductOffset - 2.05, 0.1, 0.65, 9.4);
    geos.push(girderGeo, lowerParapetGeo, railFenceGeo);

    const girderMesh = new THREE.Mesh(girderGeo, viaductConcreteMat);
    girderMesh.castShadow = true;
    girderMesh.receiveShadow = true;
    const parapetMesh = new THREE.Mesh(lowerParapetGeo, viaductConcreteMat);
    const fenceMesh = new THREE.Mesh(railFenceGeo, viaductSteelMat);
    group.add(girderMesh, parapetMesh, fenceMesh);

    // Alternating "Dhaka Metro Rail" emblem & National Martyrs' Memorial pillars
    const emblemTex = createDhakaMetroEmblemPillarTexture();
    const muralTex = createMetroPillarMuralTexture();
    emblemTex.anisotropy = maxAnisotropy;
    muralTex.anisotropy = maxAnisotropy;
    texs.push(emblemTex, muralTex);

    const pillarShaftGeo = new THREE.BoxGeometry(2.1, 6.2, 2.3);
    pillarShaftGeo.translate(0, 3.1, 0);
    const pillarCapGeo = new THREE.BoxGeometry(4.4, 1.15, 2.45);
    pillarCapGeo.translate(0, 6.75, 0);
    const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.76 });
    const muralMat = new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.78 });
    geos.push(pillarShaftGeo, pillarCapGeo);
    mats.push(emblemMat, muralMat);

    const viaductPillarStep = 6;
    const viaductPillarCount = Math.floor(spline.samples.length / viaductPillarStep);
    const emblemInst = new THREE.InstancedMesh(pillarShaftGeo, emblemMat, viaductPillarCount);
    const muralInst = new THREE.InstancedMesh(pillarShaftGeo, muralMat, viaductPillarCount);
    const capInst = new THREE.InstancedMesh(pillarCapGeo, viaductConcreteMat, viaductPillarCount);
    let ePlaced = 0;
    let mPlaced = 0;
    let cPlaced = 0;
    let pillarToggle = 0;
    for (let idx = 2; idx < spline.samples.length; idx += viaductPillarStep) {
      const s = spline.samples[idx];
      const px = s.x + s.rx * viaductOffset;
      const pz = s.z + s.rz * viaductOffset;
      if (isInsideRoad(px, pz)) continue;
      dummy.position.set(px, s.y - 0.1, pz);
      dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (pillarToggle % 2 === 0) {
        emblemInst.setMatrixAt(ePlaced++, dummy.matrix);
      } else {
        muralInst.setMatrixAt(mPlaced++, dummy.matrix);
      }
      capInst.setMatrixAt(cPlaced++, dummy.matrix);
      pillarToggle++;
    }
    emblemInst.count = ePlaced;
    muralInst.count = mPlaced;
    capInst.count = cPlaced;
    emblemInst.instanceMatrix.needsUpdate = true;
    muralInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    emblemInst.computeBoundingSphere();
    muralInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    group.add(emblemInst, muralInst, capInst);

    // === B. ANIMATED DHAKA METRO RAIL TRAIN (MRT-6) ===
    const metroCars: THREE.Group[] = [];
    const carBodyGeo = new THREE.BoxGeometry(2.75, 2.55, 11.4);
    const carRoofGeo = new THREE.BoxGeometry(2.35, 0.25, 10.9);
    const carStripeGreenGeo = new THREE.BoxGeometry(2.8, 0.48, 11.42);
    const carStripeRedGeo = new THREE.BoxGeometry(2.82, 0.24, 11.42);
    const carWinGeo = new THREE.BoxGeometry(2.81, 0.92, 10.6);
    const carBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.28 });
    const carGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.4 });
    const carRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const carWinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 });
    geos.push(carBodyGeo, carRoofGeo, carStripeGreenGeo, carStripeRedGeo, carWinGeo);
    mats.push(carBodyMat, carGreenMat, carRedMat, carWinMat);

    const metroCarCount = 4;
    for (let c = 0; c < metroCarCount; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(carBodyGeo, carBodyMat);
      body.position.y = 1.28;
      const roof = new THREE.Mesh(carRoofGeo, carGreenMat);
      roof.position.y = 2.66;
      const gStripe = new THREE.Mesh(carStripeGreenGeo, carGreenMat);
      gStripe.position.y = 0.56;
      const rStripe = new THREE.Mesh(carStripeRedGeo, carRedMat);
      rStripe.position.y = 0.88;
      const wins = new THREE.Mesh(carWinGeo, carWinMat);
      wins.position.y = 1.65;
      car.add(body, roof, gStripe, rStripe, wins);
      group.add(car);
      metroCars.push(car);
    }

    updaters.push((t) => {
      const headProgress = (0.045 + t * 0.016) % 1;
      for (let c = 0; c < metroCarCount; c++) {
        const p = (headProgress - c * 0.0074 + 1) % 1;
        const s = spline.getSampleAtProgress(p);
        const car = metroCars[c];
        car.position.set(
          s.x + s.rx * viaductOffset,
          s.y + 8.72,
          s.z + s.rz * viaductOffset,
        );
        car.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
      }
    });

    // === C. 4-COLUMN OVERHEAD GREEN HIGHWAY GANTRY (গুলশান · বনানী · ধানমন্ডি · মতিঝিল) ===
    const gantrySample = spline.samples[8];
    const gantryGroup = new THREE.Group();
    gantryGroup.position.set(gantrySample.x, gantrySample.y, gantrySample.z);
    gantryGroup.rotation.y = Math.atan2(-gantrySample.tx, -gantrySample.tz);

    const gantryTex = createOverheadHighwayGantryTexture(activeZone?.zoneId);
    gantryTex.anisotropy = maxAnisotropy;
    texs.push(gantryTex);

    const gantrySpan = spline.roadWidth + 2.8;
    const gantryBoardGeo = new THREE.BoxGeometry(gantrySpan - 1.2, 3.6, 0.28);
    const gantryPostGeo = new THREE.CylinderGeometry(0.18, 0.22, 8.6, 8);
    gantryPostGeo.translate(0, 4.3, 0);
    const gantryBeamGeo = new THREE.BoxGeometry(gantrySpan + 0.6, 0.32, 0.34);
    const gantryFrontMat = new THREE.MeshStandardMaterial({ map: gantryTex, roughness: 0.35 });
    const gantryBackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.45 });
    geos.push(gantryBoardGeo, gantryPostGeo, gantryBeamGeo);
    mats.push(gantryFrontMat, gantryBackMat);

    const gLeft = new THREE.Mesh(gantryPostGeo, viaductSteelMat);
    gLeft.position.set(-(wallOffset + 0.65), 0, 0);
    const gRight = new THREE.Mesh(gantryPostGeo, viaductSteelMat);
    gRight.position.set(wallOffset + 0.65, 0, 0);
    const gBeam = new THREE.Mesh(gantryBeamGeo, viaductSteelMat);
    gBeam.position.set(0, 8.2, 0);
    const gBoard = new THREE.Mesh(gantryBoardGeo, [
      gantryBackMat,
      gantryBackMat,
      gantryBackMat,
      gantryBackMat,
      gantryFrontMat,
      gantryFrontMat,
    ]);
    gBoard.position.set(0, 6.65, 0);
    gantryGroup.add(gLeft, gRight, gBeam, gBoard);
    group.add(gantryGroup);

    // === D. PEDESTRIAN FOOT-OVERBRIDGE ===
    const bridgeSample = spline.samples[18];
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bridgeSample.x, bridgeSample.y, bridgeSample.z);
    bridgeGroup.rotation.y = Math.atan2(bridgeSample.tx, bridgeSample.tz);

    const bridgeBannerTex = createOverbridgeBannerTexture(
      activeZone?.overbridgeLabel ?? 'ঢাকা, আমার ঢাকা ♥',
    );
    bridgeBannerTex.anisotropy = maxAnisotropy;
    texs.push(bridgeBannerTex);

    const bridgeSpan = spline.roadWidth + 4.8;
    const deckGeo = new THREE.BoxGeometry(bridgeSpan, 0.55, 3.2);
    const bannerPanelGeo = new THREE.BoxGeometry(bridgeSpan - 0.6, 1.45, 0.16);
    const bridgeCanopyGeo = new THREE.BoxGeometry(bridgeSpan + 0.4, 0.35, 3.6);
    const bridgeColGeo = new THREE.BoxGeometry(0.85, 6.2, 0.85);
    const stairGeo = new THREE.BoxGeometry(1.4, 0.55, 8.2);

    const bridgeBannerMat = new THREE.MeshStandardMaterial({ map: bridgeBannerTex, roughness: 0.4 });
    const bridgeGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 });
    geos.push(deckGeo, bannerPanelGeo, bridgeCanopyGeo, bridgeColGeo, stairGeo);
    mats.push(bridgeBannerMat, bridgeGreenMat);

    const deck = new THREE.Mesh(deckGeo, viaductConcreteMat);
    deck.position.set(0, 5.5, 0);
    const frontBanner = new THREE.Mesh(bannerPanelGeo, bridgeBannerMat);
    frontBanner.position.set(0, 6.55, 1.56);
    const backBanner = new THREE.Mesh(bannerPanelGeo, bridgeBannerMat);
    backBanner.position.set(0, 6.55, -1.56);
    const bridgeCanopy = new THREE.Mesh(bridgeCanopyGeo, bridgeGreenMat);
    bridgeCanopy.position.set(0, 7.65, 0);
    bridgeGroup.add(deck, frontBanner, backBanner, bridgeCanopy);

    for (const sx of [-(spline.roadWidth * 0.56 + 1.15), spline.roadWidth * 0.56 + 1.15]) {
      const col = new THREE.Mesh(bridgeColGeo, viaductConcreteMat);
      col.position.set(sx, 3.1, 0);
      const stair = new THREE.Mesh(stairGeo, viaductSteelMat);
      stair.position.set(sx, 2.75, 3.8);
      stair.rotation.x = 0.68;
      bridgeGroup.add(col, stair);
    }
    group.add(bridgeGroup);

    // === E. LEFT-SIDE "DHAKA · THE CITY OF DREAMS" BILLBOARD ===
    const dreamsSample = spline.samples[5];
    const dreamsTex = createDreamsBillboardTexture();
    dreamsTex.anisotropy = maxAnisotropy;
    texs.push(dreamsTex);
    const billboardGeo = new THREE.BoxGeometry(0.45, 5.2, 16);
    const billboardMat = new THREE.MeshStandardMaterial({ map: dreamsTex, roughness: 0.55 });
    geos.push(billboardGeo);
    mats.push(billboardMat);
    const billboard = new THREE.Mesh(billboardGeo, billboardMat);
    const bbOff = -(wallOffset + 3.6);
    billboard.position.set(
      dreamsSample.x + dreamsSample.rx * bbOff,
      dreamsSample.y + 3.1,
      dreamsSample.z + dreamsSample.rz * bbOff,
    );
    billboard.rotation.y = Math.atan2(dreamsSample.tx, dreamsSample.tz);
    group.add(billboard);

    // === E2. GLOWING "♥ DHAKA" SIDEWALK MONUMENT SIGN ===
    const loveSample = spline.samples[3];
    const loveTex = createLoveDhakaSignTexture();
    loveTex.anisotropy = maxAnisotropy;
    texs.push(loveTex);
    const lovePlinthGeo = new THREE.BoxGeometry(0.95, 0.75, 9.6);
    const loveSignGeo = new THREE.BoxGeometry(0.5, 2.5, 9.2);
    const lovePlinthMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const loveSignMat = new THREE.MeshStandardMaterial({
      map: loveTex,
      emissiveMap: loveTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: isNightDrive ? 1.4 : 0.75,
      roughness: 0.3,
    });
    geos.push(lovePlinthGeo, loveSignGeo);
    mats.push(lovePlinthMat, loveSignMat);

    const loveGroup = new THREE.Group();
    const loveOff = -(wallOffset + 2.65);
    loveGroup.position.set(
      loveSample.x + loveSample.rx * loveOff,
      loveSample.y + 0.18,
      loveSample.z + loveSample.rz * loveOff,
    );
    loveGroup.rotation.y = Math.atan2(loveSample.tx, loveSample.tz);
    const lovePlinth = new THREE.Mesh(lovePlinthGeo, lovePlinthMat);
    lovePlinth.position.y = 0.38;
    const loveSign = new THREE.Mesh(loveSignGeo, loveSignMat);
    loveSign.position.y = 2.0;
    loveGroup.add(lovePlinth, loveSign);
    group.add(loveGroup);

    // === F. HERO LANDMARK TOWER ("BRAC University" / Zone Landmark) & DHAKA TOWERS ===
    const bldgTex = createDhakaBuildingTexture(activeWeather);
    bldgTex.anisotropy = maxAnisotropy;
    const landmarkTex = createLandmarkHeaderTexture(
      activeZone?.landmarkBuildingName ?? 'BRAC University',
    );
    landmarkTex.anisotropy = maxAnisotropy;
    texs.push(bldgTex, landmarkTex);

    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    bldgGeo.translate(0, 0.5, 0);
    const bldgMat = new THREE.MeshStandardMaterial({
      map: bldgTex,
      emissiveMap: isNightDrive ? bldgTex : null,
      emissive: isNightDrive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: isNightDrive ? 0.45 : 0,
      roughness: isNightDrive ? 0.35 : isWetDay ? 0.35 : 0.62,
      metalness: isNightDrive ? 0.4 : isWetDay ? 0.35 : 0.14,
    });
    geos.push(bldgGeo);
    mats.push(bldgMat);

    const uniSample = spline.samples[13];
    const uniOff = -(wallOffset + 15.5);
    const uniTower = new THREE.Mesh(bldgGeo, bldgMat);
    uniTower.position.set(
      uniSample.x + uniSample.rx * uniOff,
      -0.35,
      uniSample.z + uniSample.rz * uniOff,
    );
    uniTower.rotation.y = Math.atan2(uniSample.tx, uniSample.tz);
    uniTower.scale.set(17, 38, 17);
    group.add(uniTower);

    const uniSignGeo = new THREE.BoxGeometry(15.2, 2.7, 0.55);
    const uniSignMat = new THREE.MeshStandardMaterial({ map: landmarkTex, roughness: 0.38 });
    geos.push(uniSignGeo);
    mats.push(uniSignMat);
    const uniSign = new THREE.Mesh(uniSignGeo, uniSignMat);
    uniSign.position.set(uniTower.position.x, 38.9, uniTower.position.z);
    uniSign.rotation.y = uniTower.rotation.y;
    group.add(uniSign);

    const inst = new THREE.InstancedMesh(bldgGeo, bldgMat, propCount);
    let placed = 0;
    for (let attempt = 0; attempt < propCount * 6 && placed < propCount; attempt++) {
      const s = spline.samples[(attempt * 7) % spline.samples.length];
      const side = attempt % 2 === 0 ? 1 : -1;
      const minClearance = side === 1 ? viaductOffset + 12 : spline.roadWidth * 0.95 + 12;
      const dist = minClearance + (attempt % 6) * 11;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      const w = 13 + (placed % 4) * 4;
      const h = 18 + ((placed * 11) % 36);
      const d = 13 + ((placed * 3) % 5) * 3;
      dummy.position.set(px, -0.35, pz);
      dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      colorHelper.setHSL(0.57 + (placed % 4) * 0.02, 0.18, 0.8 + (placed % 3) * 0.05);
      inst.setColorAt(placed, colorHelper);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);

    // === G. LUSH ROADSIDE DHAKA TREES ===
    const treeCount = preset === 'LOW' ? 56 : preset === 'MEDIUM' ? 96 : 140;
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.4, 6);
    trunkGeo.translate(0, 2.2, 0);
    const treeCanopyGeo = new THREE.DodecahedronGeometry(3.4, 1);
    treeCanopyGeo.translate(0, 6.2, 0);
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
    geos.push(trunkGeo, treeCanopyGeo);
    mats.push(treeTrunkMat, treeLeafMat);

    const treeTrunks = new THREE.InstancedMesh(trunkGeo, treeTrunkMat, treeCount);
    const treeLeaves = new THREE.InstancedMesh(treeCanopyGeo, treeLeafMat, treeCount);
    let tPlaced = 0;
    for (let attempt = 0; attempt < treeCount * 4 && tPlaced < treeCount; attempt++) {
      const s = spline.samples[(attempt * 3) % spline.samples.length];
      const side = attempt % 2 === 0 ? -1 : 1;
      const dist = side === -1 ? wallOffset + 5.2 + (attempt % 3) * 2.2 : viaductOffset + 5.0 + (attempt % 3) * 2.0;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      dummy.position.set(px, -0.25, pz);
      dummy.rotation.set(0, attempt * 0.8, 0);
      dummy.scale.setScalar(0.85 + (tPlaced % 5) * 0.12);
      dummy.updateMatrix();
      treeTrunks.setMatrixAt(tPlaced, dummy.matrix);
      treeLeaves.setMatrixAt(tPlaced, dummy.matrix);
      colorHelper.setHSL(0.32 + (tPlaced % 4) * 0.025, 0.52, 0.25 + (tPlaced % 3) * 0.05);
      treeLeaves.setColorAt(tPlaced, colorHelper);
      tPlaced++;
    }
    treeTrunks.count = tPlaced;
    treeLeaves.count = tPlaced;
    treeTrunks.instanceMatrix.needsUpdate = true;
    treeLeaves.instanceMatrix.needsUpdate = true;
    if (treeLeaves.instanceColor) treeLeaves.instanceColor.needsUpdate = true;
    treeTrunks.computeBoundingSphere();
    treeLeaves.computeBoundingSphere();
    group.add(treeTrunks, treeLeaves);

    // === H. TWIN-ARM BOULEVARD STREETLAMPS ===
    const poleCount = 44;
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 8.6, 6);
    poleGeo.translate(0, 4.3, 0);
    const armGeo = new THREE.BoxGeometry(3.1, 0.12, 0.14);
    const lampHeadGeo = new THREE.BoxGeometry(0.55, 0.14, 0.32);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.3 });
    const lampMat = new THREE.MeshBasicMaterial({ color: isWetDay ? 0xf8fafc : 0xfde68a });
    geos.push(poleGeo, armGeo, lampHeadGeo);
    mats.push(poleMat, lampMat);

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, poleCount);
    const lampInst = new THREE.InstancedMesh(lampHeadGeo, lampMat, poleCount * 2);

    for (let i = 0; i < poleCount; i++) {
      const s = spline.samples[Math.floor((i / poleCount) * spline.samples.length)];
      const side = i % 2 === 0 ? 1 : -1;
      const offset = side === 1 ? wallOffset + 1.65 : -(wallOffset + 1.65);
      const px = s.x + s.rx * offset;
      const pz = s.z + s.rz * offset;
      const yaw = Math.atan2(s.tx, s.tz);

      dummy.position.set(px, s.y, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, s.y + 8.55, pz);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      for (const armEnd of [-1.45, 1.45]) {
        dummy.position.set(px + s.rx * armEnd, s.y + 8.52, pz + s.rz * armEnd);
        dummy.updateMatrix();
        lampInst.setMatrixAt(i * 2 + (armEnd > 0 ? 1 : 0), dummy.matrix);
      }
    }
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    lampInst.computeBoundingSphere();
    group.add(poleInst, armInst, lampInst);

    // === I. SCENIC ROADSIDE GREEN CNGs, RED "ঢাকা পরিবহন" BUSES & WHITE SEDANS ===
    const cngRearTex = createDhakaCngRearTexture();
    const busRearTex = createDhakaBusRearTexture();
    cngRearTex.anisotropy = maxAnisotropy;
    busRearTex.anisotropy = maxAnisotropy;
    texs.push(cngRearTex, busRearTex);

    const cngPlacements = [
      { idx: 4, side: -1, offset: wallOffset + 2.15 },
      { idx: 20, side: -1, offset: wallOffset + 2.15 },
      { idx: 42, side: -1, offset: wallOffset + 2.15 },
    ];
    for (const cfg of cngPlacements) {
      const s = spline.samples[cfg.idx];
      const cng = createDhakaCngMesh(geos, mats, cngRearTex);
      cng.position.set(
        s.x + s.rx * cfg.side * cfg.offset,
        s.y + 0.22,
        s.z + s.rz * cfg.side * cfg.offset,
      );
      cng.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(cng);
    }

    const busPlacements = [
      { idx: 11, side: -1, offset: wallOffset + 2.45 },
      { idx: 30, side: -1, offset: wallOffset + 2.45 },
    ];
    for (const cfg of busPlacements) {
      const s = spline.samples[cfg.idx];
      const bus = createDhakaBusMesh(geos, mats, busRearTex);
      bus.position.set(
        s.x + s.rx * cfg.side * cfg.offset,
        s.y + 0.22,
        s.z + s.rz * cfg.side * cfg.offset,
      );
      bus.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(bus);
    }

    // === J. AUTHENTIC 3D DHAKA CITY ARCHITECTURAL LANDMARKS AROUND ALL ZONES ===
    const placeTrackLandmark = (
      sampleIndex: number,
      side: -1 | 1,
      lateralDist: number,
      meshGroup: THREE.Group,
      yawOffset = 0,
    ) => {
      const idx = ((sampleIndex % spline.samples.length) + spline.samples.length) % spline.samples.length;
      const s = spline.samples[idx];
      const px = s.x + s.rx * side * lateralDist;
      const pz = s.z + s.rz * side * lateralDist;
      if (isInsideRoad(px, pz)) return;
      meshGroup.position.set(px, -0.3, pz);
      meshGroup.rotation.y = Math.atan2(s.tx, s.tz) + yawOffset;
      group.add(meshGroup);
    };

    // Feature the user's selected Dhaka Zone landmark prominently near the start straightaway
    const selectedZoneId = activeZone?.zoneId ?? 'banani';
    if (selectedZoneId === 'dhanmondi') {
      placeTrackLandmark(16, -1, wallOffset + 34, buildJatiyaSangsadBhaban(geos, mats, isNightDrive), Math.PI * 0.5);
    } else if (selectedZoneId === 'gulshan') {
      placeTrackLandmark(16, -1, wallOffset + 32, buildHatirjheelArchBridge(geos, mats, 48, isNightDrive), Math.PI * 0.5);
    } else if (selectedZoneId === 'motijheel') {
      placeTrackLandmark(16, -1, wallOffset + 26, buildShaplaChattarMonument(geos, mats, isNightDrive));
    } else if (selectedZoneId === 'airport_road') {
      placeTrackLandmark(16, -1, wallOffset + 36, buildAirportTerminalAndJet(geos, mats, isNightDrive), Math.PI * 0.5);
    } else if (selectedZoneId === 'old_dhaka') {
      placeTrackLandmark(16, -1, wallOffset + 30, buildLalbaghFortHeritage(geos, mats), Math.PI * 0.5);
    } else if (selectedZoneId === 'uttara') {
      placeTrackLandmark(16, -1, wallOffset + 40, buildMirpurCricketStadium(geos, mats, isNightDrive));
    } else {
      // Banani default showcases Shaheed Minar + Martyrs Memorial plaza beyond BRAC University
      placeTrackLandmark(16, -1, wallOffset + 26, buildShaheedMinarMonument(geos, mats), Math.PI * 0.5);
    }

    // Populate the remaining real Dhaka landmarks across every district around the circuit loop
    placeTrackLandmark(45, -1, wallOffset + 38, buildAirportTerminalAndJet(geos, mats, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(76, -1, wallOffset + 34, buildHatirjheelArchBridge(geos, mats, 46, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(106, -1, wallOffset + 42, buildMirpurCricketStadium(geos, mats, isNightDrive));
    placeTrackLandmark(136, -1, wallOffset + 32, buildMartyrsMemorial(geos, mats), Math.PI * 0.5);
    placeTrackLandmark(166, -1, wallOffset + 28, buildShaplaChattarMonument(geos, mats, isNightDrive));
    placeTrackLandmark(196, -1, wallOffset + 32, buildLalbaghFortHeritage(geos, mats), Math.PI * 0.5);
    placeTrackLandmark(220, -1, wallOffset + 38, buildJatiyaSangsadBhaban(geos, mats, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(232, -1, wallOffset + 24, buildShaheedMinarMonument(geos, mats), Math.PI * 0.5);

    const sedanPlacements = [
      { idx: 6, side: 1, offset: wallOffset + 2.15 },
      { idx: 15, side: 1, offset: wallOffset + 2.15 },
    ];
    for (const cfg of sedanPlacements) {
      const s = spline.samples[cfg.idx];
      const sedan = createDhakaSedanMesh(geos, mats);
      sedan.position.set(
        s.x + s.rx * cfg.side * cfg.offset,
        s.y + 0.22,
        s.z + s.rz * cfg.side * cfg.offset,
      );
      sedan.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(sedan);
    }
  } else if (track.environment === 'mountain_highway') {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
    trunkGeo.translate(0, 1.6, 0);
    const crownGeo = new THREE.ConeGeometry(2.6, 8.5, 7);
    crownGeo.translate(0, 6.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.92 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.85 });
    geos.push(trunkGeo, crownGeo);
    mats.push(trunkMat, crownMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, propCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, propCount);
    let placed = 0;
    for (let attempt = 0; attempt < propCount * 6 && placed < propCount; attempt++) {
      const s = spline.samples[(attempt * 5) % spline.samples.length];
      const side = attempt % 2 === 0 ? 1 : -1;
      const dist = spline.roadWidth * 0.85 + 6 + (attempt % 9) * 7;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      const scale = 0.85 + (placed % 5) * 0.12;
      dummy.position.set(px, -0.35, pz);
      dummy.rotation.set(0, placed * 0.7, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      crowns.setMatrixAt(placed, dummy.matrix);
      colorHelper.setHSL(0.36 + (placed % 4) * 0.02, 0.45, 0.22 + (placed % 3) * 0.04);
      crowns.setColorAt(placed, colorHelper);
      placed++;
    }
    trunks.count = placed;
    crowns.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
  } else if (track.environment === 'desert_circuit') {
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    rockGeo.translate(0, 0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xb45335, roughness: 0.9, flatShading: true });
    geos.push(rockGeo);
    mats.push(rockMat);

    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, propCount);
    let placed = 0;
    for (let attempt = 0; attempt < propCount * 6 && placed < propCount; attempt++) {
      const s = spline.samples[(attempt * 7) % spline.samples.length];
      const side = attempt % 2 === 0 ? 1 : -1;
      const dist = spline.roadWidth * 0.9 + 10 + (attempt % 8) * 10;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      dummy.position.set(px, -0.35, pz);
      dummy.rotation.set(0, placed * 1.1, 0);
      dummy.scale.set(6 + (placed % 6) * 2.2, 6 + ((placed * 7) % 18), 6 + (placed % 5) * 2);
      dummy.updateMatrix();
      rocks.setMatrixAt(placed, dummy.matrix);
      colorHelper.setHSL(0.05 + (placed % 3) * 0.015, 0.55, 0.42 + (placed % 4) * 0.05);
      rocks.setColorAt(placed, colorHelper);
      placed++;
    }
    rocks.count = placed;
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    group.add(rocks);
  } else {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 7.5, 7);
    trunkGeo.translate(0, 3.75, 0);
    const frondGeo = new THREE.ConeGeometry(3.2, 2.2, 6);
    frondGeo.translate(0, 7.6, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.9 });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 });
    geos.push(trunkGeo, frondGeo);
    mats.push(trunkMat, frondMat);

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, propCount);
    const fronds = new THREE.InstancedMesh(frondGeo, frondMat, propCount);
    let placed = 0;
    for (let attempt = 0; attempt < propCount * 6 && placed < propCount; attempt++) {
      const s = spline.samples[(attempt * 5) % spline.samples.length];
      const side = attempt % 2 === 0 ? 1 : -1;
      const dist = spline.roadWidth * 0.8 + 5 + (attempt % 6) * 5;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      dummy.position.set(px, Math.max(-0.2, s.y - 0.3), pz);
      dummy.rotation.set(0.06, placed * 0.9, 0.05);
      dummy.scale.setScalar(0.85 + (placed % 4) * 0.12);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      fronds.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunks.count = placed;
    fronds.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    fronds.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    fronds.computeBoundingSphere();
    group.add(trunks, fronds);
  }

  return {
    group,
    update: (elapsedSec: number) => {
      for (const u of updaters) u(elapsedSec);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
