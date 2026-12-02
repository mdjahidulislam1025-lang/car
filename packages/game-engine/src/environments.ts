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
        ? '#1d222c'
        : '#272c36'
      : env === 'desert_circuit'
        ? '#2c2724'
        : env === 'mountain_highway'
          ? '#1f232b'
          : '#232830';
  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, 512, 512);

  if (env === 'city_night') {
    // Longitudinal glossy wet tire-track reflections & puddle sheen bands
    for (const laneCenter of [82, 196, 316, 430]) {
      const grad = ctx.createLinearGradient(laneCenter - 48, 0, laneCenter + 48, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, isWetDay ? 'rgba(186,230,253,0.11)' : 'rgba(255,255,255,0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(laneCenter - 48, 0, 96, 512);
    }
    // Subtle dark tarmac patches & rainwater dampness
    for (let p = 0; p < 16; p++) {
      const px = (p * 79 + 34) % 512;
      const py = (p * 113 + 22) % 512;
      const pGrad = ctx.createRadialGradient(px, py, 4, px, py, 34);
      pGrad.addColorStop(0, isWetDay ? 'rgba(15,23,42,0.34)' : 'rgba(15,23,42,0.18)');
      pGrad.addColorStop(1, 'rgba(15,23,42,0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px - 36, py - 36, 72, 72);
    }
  }

  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  if (env === 'city_night') {
    // Yellow outer boulevard edge stripes
    ctx.fillStyle = '#facc15';
    ctx.fillRect(20, 0, 8, 512);
    ctx.fillRect(484, 0, 8, 512);

    // 3 crisp dashed white lane dividers (4 Dhaka boulevard lanes)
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

function createAsphaltRoughnessMap(isWet: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base asphalt roughness (brighter = rougher matte grain; darker = glossy wet mirror)
  ctx.fillStyle = isWet ? '#6e6e6e' : '#b2b2b2';
  ctx.fillRect(0, 0, 512, 512);

  // Glossy tire-track & standing rainwater puddle streaks
  for (const laneCenter of [82, 196, 316, 430]) {
    const grad = ctx.createLinearGradient(laneCenter - 46, 0, laneCenter + 46, 0);
    grad.addColorStop(0, 'rgba(20,20,20,0)');
    grad.addColorStop(0.5, isWet ? 'rgba(18,18,18,0.85)' : 'rgba(70,70,70,0.45)');
    grad.addColorStop(1, 'rgba(20,20,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(laneCenter - 46, 0, 92, 512);
  }

  for (let p = 0; p < 22; p++) {
    const px = (p * 97 + 41) % 512;
    const py = (p * 139 + 19) % 512;
    const r = 20 + (p % 5) * 10;
    const pGrad = ctx.createRadialGradient(px, py, 2, px, py, r);
    pGrad.addColorStop(0, isWet ? 'rgba(12,12,12,0.92)' : 'rgba(65,65,65,0.4)');
    pGrad.addColorStop(1, 'rgba(12,12,12,0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 72);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createAsphaltBumpMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5500; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 110);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function createSidewalkPaverTexture(): THREE.CanvasTexture {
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
      const shade = 92 + ((row * 7 + col * 11) % 24);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
      ctx.fillRect(col * tileW + offset + 1, row * tileH + 1, tileW - 2, tileH - 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(170, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createZebraCrosswalkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  for (let x = 20; x < 492; x += 48) {
    ctx.fillRect(x, 10, 26, 108);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConcreteGirderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c8c3b8';
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 3, 2);
  }
  // Precast viaduct segment seams & weathering streaks
  ctx.fillStyle = 'rgba(30, 41, 59, 0.24)';
  for (let x = 0; x < 512; x += 128) {
    ctx.fillRect(x, 0, 4, 256);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.fillRect(0, 210, 512, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 1);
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

function createDhakaBuildingFacadeSet(
  weather: DhakaWeatherPreset,
  style: 'glass_curtain' | 'balcony_commercial' | 'terracotta_civic',
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 1024;
  const ctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 1024;
  const rCtx = roughCanvas.getContext('2d')!;

  const isWetDay = weather === 'daylight_wet';
  const isNightDrive = weather === 'night_drive';

  // Concrete / cladding background & high matte roughness
  ctx.fillStyle =
    style === 'glass_curtain'
      ? isNightDrive
        ? '#17253b'
        : isWetDay
          ? '#6485a8'
          : '#7d8fa3'
      : style === 'terracotta_civic'
        ? isNightDrive
          ? '#3b2421'
          : '#a85a43'
        : isNightDrive
          ? '#242c3b'
          : '#d6d3cb';
  ctx.fillRect(0, 0, 512, 1024);

  rCtx.fillStyle = style === 'glass_curtain' ? '#585858' : '#d2d2d2';
  rCtx.fillRect(0, 0, 512, 1024);

  // Upper facade floor grid (y = 0..880)
  const rowStep = style === 'glass_curtain' ? 42 : 48;
  for (let row = 18; row < 860; row += rowStep) {
    // Structural spandrel slab / balcony ledge
    ctx.fillStyle =
      style === 'glass_curtain'
        ? isNightDrive
          ? '#0f172a'
          : '#cbd5e1'
        : style === 'terracotta_civic'
          ? '#7c2d12'
          : '#94a3b8';
    ctx.fillRect(0, row + rowStep - 12, 512, 9);

    if (style === 'balcony_commercial') {
      // Dark underside shadow beneath balcony slab
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(0, row + rowStep - 16, 512, 4);
    }

    const colStep = style === 'glass_curtain' ? 48 : 56;
    for (let col = 16; col < 492; col += colStep) {
      const seed = Math.random();
      let winColor: string;
      if (isNightDrive) {
        winColor =
          seed > 0.62
            ? '#fde68a'
            : seed > 0.38
              ? '#7dd3fc'
              : seed > 0.22
                ? '#f59e0b'
                : '#0f172a';
      } else if (isWetDay) {
        winColor =
          style === 'glass_curtain'
            ? seed > 0.55
              ? '#93c5fd'
              : seed > 0.22
                ? '#3b82f6'
                : '#1e3a8a'
            : seed > 0.62
              ? '#bae6fd'
              : seed > 0.3
                ? '#334155'
                : '#1e293b';
      } else {
        winColor =
          seed > 0.72
            ? '#fcd34d'
            : seed > 0.36
              ? '#38bdf8'
              : '#1e293b';
      }

      const wW = style === 'glass_curtain' ? 38 : 38;
      const wH = style === 'glass_curtain' ? 28 : 26;
      ctx.fillStyle = winColor;
      ctx.fillRect(col, row, wW, wH);

      // Window reflection diagonal highlight
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(col + 3, row + 3, wW * 0.38, wH - 6);

      // Glossy low-roughness mask inside glass window bays
      rCtx.fillStyle = '#181818';
      rCtx.fillRect(col, row, wW, wH);
    }
  }

  // Ground-Floor Illuminated Dhaka Shopfront / Canopy Band (y = 880..1024)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 880, 512, 144);
  const awnings = [
    { x: 16, w: 148, bg: '#059669', title: 'বই ও স্টেশনারি' },
    { x: 180, w: 152, bg: '#dc2626', title: 'DHAKA MART' },
    { x: 348, w: 148, bg: '#0284c7', title: 'কফি হাউস' },
  ];
  for (const aw of awnings) {
    ctx.fillStyle = aw.bg;
    ctx.fillRect(aw.x, 892, aw.w, 34);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(aw.title, aw.x + aw.w * 0.5, 909);

    ctx.fillStyle = isNightDrive ? '#fde68a' : '#7dd3fc';
    ctx.fillRect(aw.x + 8, 934, aw.w - 16, 78);
    rCtx.fillStyle = '#141414';
    rCtx.fillRect(aw.x + 8, 934, aw.w - 16, 78);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  return { map, roughnessMap };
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
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 92);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Arial, sans-serif';
  ctx.fillText(title, 256, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVerticalPoleSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b683e';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 496);

  const items = [
    { y: 98, bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'Dhaka University', arrow: '↑' },
    { y: 262, bn: 'মতিঝিল', en: 'Motijheel', arrow: '↗' },
    { y: 422, bn: 'গুলশান', en: 'Gulshan', arrow: '←' },
  ];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (i > 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(18, it.y - 82, 220, 4);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 26px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
    ctx.fillText(it.bn, 22, it.y - 20);
    ctx.font = '600 20px Arial, sans-serif';
    ctx.fillStyle = '#dcfce7';
    ctx.fillText(it.en, 22, it.y + 18);

    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'right';
    ctx.font = 'bold 46px Arial, sans-serif';
    ctx.fillText(it.arrow, 236, it.y + 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMetroTrainSideTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 86, 512, 26);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 74, 512, 12);

  // Sleek tinted passenger windows & sliding doors
  for (let x = 24; x < 480; x += 78) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, 22, 42, 42);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 48, 18, 22, 92);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 51, 24, 16, 40);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMetroStationFasciaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 114, 1024, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText('ঢাকা মেট্রো রেল  ·  MRT LINE-6', 512, 60);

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
  ctx.fillRect(0, 0, 256, 176);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 176, 256, 80);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(24, 22, 208, 66);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText('ঢাকা পরিবহন', 128, 134);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('মিরপুর ১০ → মতিঝিল', 128, 162);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(90, 200, 76, 22);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(16, 198, 34, 20);
  ctx.fillRect(206, 198, 34, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDhakaBusSideTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 132);
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 132, 512, 60);

  for (let x = 22; x < 480; x += 62) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, 22, 50, 56);
    ctx.fillStyle = 'rgba(186,230,253,0.22)';
    ctx.fillRect(x + 4, 26, 18, 48);
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('ঢাকা মেট্রো পরিবহন', 256, 114);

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
  ctx.fillRect(0, 0, 256, 136);
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 136, 256, 120);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(46, 28, 164, 52);

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText('CNG', 128, 178);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(72, 198, 112, 34);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 17px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('ঢাকা মেট্রো-থ', 128, 220);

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
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.36, metalness: 0.28 });
  const hoodMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.84 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88 });
  mats.push(greenMat, hoodMat, rearMat, glassMat, chromeMat, headMat, tailMat, tireMat);

  const lowerCowlingGeo = new THREE.BoxGeometry(1.38, 0.72, 2.42);
  const noseCowlGeo = new THREE.BoxGeometry(0.92, 0.68, 0.52);
  const rearCabGeo = new THREE.BoxGeometry(1.36, 0.86, 1.52);
  const canopyGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.98, 10, 1, false, 0, Math.PI);
  canopyGeo.rotateZ(Math.PI / 2);
  canopyGeo.rotateY(Math.PI / 2);
  const windshieldGeo = new THREE.BoxGeometry(1.16, 0.64, 0.08);
  const mudguardGeo = new THREE.BoxGeometry(0.32, 0.2, 0.56);
  const lampGeo = new THREE.BoxGeometry(0.22, 0.14, 0.08);
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(
    lowerCowlingGeo,
    noseCowlGeo,
    rearCabGeo,
    canopyGeo,
    windshieldGeo,
    mudguardGeo,
    lampGeo,
    wheelGeo,
  );

  const lower = new THREE.Mesh(lowerCowlingGeo, [greenMat, greenMat, greenMat, greenMat, greenMat, rearMat]);
  lower.position.set(0, 0.6, 0);
  const nose = new THREE.Mesh(noseCowlGeo, greenMat);
  nose.position.set(0, 0.64, 1.18);
  const cab = new THREE.Mesh(rearCabGeo, [hoodMat, hoodMat, hoodMat, hoodMat, hoodMat, rearMat]);
  cab.position.set(0, 1.32, -0.45);
  const canopy = new THREE.Mesh(canopyGeo, hoodMat);
  canopy.scale.set(1.02, 0.42, 1.0);
  canopy.position.set(0, 1.72, -0.05);
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 1.34, 0.84);
  windshield.rotation.x = -0.24;
  const mudguard = new THREE.Mesh(mudguardGeo, greenMat);
  mudguard.position.set(0, 0.44, 1.02);
  const headlight = new THREE.Mesh(lampGeo, headMat);
  headlight.position.set(0, 0.66, 1.45);
  const bumper = new THREE.Mesh(lampGeo, chromeMat);
  bumper.scale.set(5.4, 0.9, 1.2);
  bumper.position.set(0, 0.36, 1.44);

  for (const sx of [-0.52, 0.52]) {
    const tail = new THREE.Mesh(lampGeo, tailMat);
    tail.position.set(sx, 0.6, -1.23);
    cng.add(tail);
  }

  const wFront = new THREE.Mesh(wheelGeo, tireMat);
  wFront.position.set(0, 0.24, 1.02);
  const wRearL = new THREE.Mesh(wheelGeo, tireMat);
  wRearL.position.set(-0.62, 0.24, -0.84);
  const wRearR = new THREE.Mesh(wheelGeo, tireMat);
  wRearR.position.set(0.62, 0.24, -0.84);

  cng.add(lower, nose, cab, canopy, windshield, mudguard, headlight, bumper, wFront, wRearL, wRearR);
  return cng;
}

function createDhakaBusMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  rearTex: THREE.CanvasTexture,
  sideTex: THREE.CanvasTexture,
): THREE.Group {
  const bus = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.22 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.16 });
  const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.4 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.45 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.78 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const ledHeaderMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  mats.push(redMat, greenMat, sideMat, rearMat, winMat, acMat, headMat, tailMat, ledHeaderMat, tireMat);

  const bodyGeo = new THREE.BoxGeometry(2.58, 2.58, 9.0);
  const lowerSkirtGeo = new THREE.BoxGeometry(2.61, 0.68, 9.04);
  const windshieldGeo = new THREE.BoxGeometry(2.36, 1.05, 0.14);
  const ledStripGeo = new THREE.BoxGeometry(1.75, 0.24, 0.1);
  const acPodGeo = new THREE.BoxGeometry(1.65, 0.34, 2.1);
  const lampGeo = new THREE.BoxGeometry(0.36, 0.2, 0.1);
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(bodyGeo, lowerSkirtGeo, windshieldGeo, ledStripGeo, acPodGeo, lampGeo, wheelGeo);

  const body = new THREE.Mesh(bodyGeo, [
    sideMat,
    sideMat,
    redMat,
    greenMat,
    redMat,
    rearMat,
  ]);
  body.position.set(0, 1.72, 0);

  const skirt = new THREE.Mesh(lowerSkirtGeo, greenMat);
  skirt.position.set(0, 0.74, 0);

  const frontWin = new THREE.Mesh(windshieldGeo, winMat);
  frontWin.position.set(0, 2.18, 4.52);
  const routeLed = new THREE.Mesh(ledStripGeo, ledHeaderMat);
  routeLed.position.set(0, 2.86, 4.53);

  for (const az of [-1.8, 1.6]) {
    const ac = new THREE.Mesh(acPodGeo, acMat);
    ac.position.set(0, 3.18, az);
    bus.add(ac);
  }
  for (const lx of [-0.92, 0.92]) {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(lx, 0.82, 4.53);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(lx, 0.86, -4.53);
    bus.add(hl, tl);
  }

  for (const [wx, wz] of [
    [-1.18, -2.85],
    [1.18, -2.85],
    [-1.18, 2.75],
    [1.18, 2.75],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.46, wz);
    bus.add(w);
  }

  bus.add(body, skirt, frontWin, routeLed);
  return bus;
}

function createDhakaMotoMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  accentHex = 0xdc2626,
): THREE.Group {
  const moto = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.32, metalness: 0.45 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.5 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.1, metalness: 0.9 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  mats.push(bodyMat, frameMat, jacketMat, helmetMat, visorMat, headMat, tailMat);

  const wheelGeo = new THREE.TorusGeometry(0.28, 0.075, 8, 16);
  wheelGeo.rotateY(Math.PI / 2);
  const chassisGeo = new THREE.BoxGeometry(0.38, 0.36, 1.35);
  const tankGeo = new THREE.BoxGeometry(0.42, 0.28, 0.62);
  const forkGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6);
  const riderTorsoGeo = new THREE.BoxGeometry(0.46, 0.62, 0.32);
  const helmetGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const lampGeo = new THREE.BoxGeometry(0.16, 0.12, 0.08);
  geos.push(wheelGeo, chassisGeo, tankGeo, forkGeo, riderTorsoGeo, helmetGeo, lampGeo);

  const wFront = new THREE.Mesh(wheelGeo, frameMat);
  wFront.position.set(0, 0.32, 0.72);
  const wRear = new THREE.Mesh(wheelGeo, frameMat);
  wRear.position.set(0, 0.32, -0.72);
  const chassis = new THREE.Mesh(chassisGeo, frameMat);
  chassis.position.set(0, 0.58, 0);
  const tank = new THREE.Mesh(tankGeo, bodyMat);
  tank.position.set(0, 0.84, 0.16);
  const fork = new THREE.Mesh(forkGeo, frameMat);
  fork.position.set(0, 0.66, 0.62);
  fork.rotation.x = -0.35;
  const torso = new THREE.Mesh(riderTorsoGeo, jacketMat);
  torso.position.set(0, 1.18, -0.05);
  torso.rotation.x = 0.25;
  const helmet = new THREE.Mesh(helmetGeo, helmetMat);
  helmet.position.set(0, 1.62, 0.08);
  const visor = new THREE.Mesh(lampGeo, visorMat);
  visor.scale.set(1.2, 0.9, 1);
  visor.position.set(0, 1.62, 0.24);
  const headlight = new THREE.Mesh(lampGeo, headMat);
  headlight.position.set(0, 0.88, 0.78);
  const taillight = new THREE.Mesh(lampGeo, tailMat);
  taillight.position.set(0, 0.76, -0.84);

  moto.add(wFront, wRear, chassis, tank, fork, torso, helmet, visor, headlight, taillight);
  return moto;
}

function createDhakaSedanMesh(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  paintHex = 0xf8fafc,
): THREE.Group {
  const sedan = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughness: 0.18,
    metalness: 0.42,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  mats.push(bodyMat, glassMat, headMat, redMat, tireMat);

  const baseGeo = new THREE.BoxGeometry(1.86, 0.66, 4.46);
  const cabinGeo = new THREE.BoxGeometry(1.62, 0.56, 2.25);
  const roofGeo = new THREE.BoxGeometry(1.56, 0.1, 1.85);
  const lampGeo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
  const tailGeo = new THREE.BoxGeometry(1.58, 0.14, 0.08);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  geos.push(baseGeo, cabinGeo, roofGeo, lampGeo, tailGeo, wheelGeo);

  const base = new THREE.Mesh(baseGeo, bodyMat);
  base.position.set(0, 0.54, 0);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.08, -0.14);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0, 1.38, -0.18);
  const tail = new THREE.Mesh(tailGeo, redMat);
  tail.position.set(0, 0.68, -2.24);

  for (const hx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(hx, 0.64, 2.24);
    sedan.add(hl);
  }

  for (const [wx, wz] of [
    [-0.88, 1.34],
    [0.88, 1.34],
    [-0.88, -1.34],
    [0.88, -1.34],
  ]) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    sedan.add(w);
  }
  sedan.add(base, cabin, roof, tail);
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

  // 2. Road Asphalt Ribbon (glossy wet reflective tarmac with PBR roughnessMap & bumpMap)
  const asphaltTex = createAsphaltTexture(track.environment, isWetDay || isNightDrive);
  asphaltTex.anisotropy = maxAnisotropy;
  texs.push(asphaltTex);

  const roadGeo = buildRibbonGeometry(spline, spline.roadWidth * 0.54, 0.03);
  geos.push(roadGeo);

  let roadMat: THREE.Material;
  if (track.environment === 'city_night') {
    const roadRoughMap = createAsphaltRoughnessMap(isWetDay || isNightDrive);
    const roadBumpMap = createAsphaltBumpMap();
    roadRoughMap.anisotropy = maxAnisotropy;
    roadBumpMap.anisotropy = maxAnisotropy;
    texs.push(roadRoughMap, roadBumpMap);

    roadMat = new THREE.MeshPhysicalMaterial({
      map: asphaltTex,
      roughnessMap: roadRoughMap,
      bumpMap: roadBumpMap,
      bumpScale: 0.035,
      roughness: isNightDrive ? 0.52 : isWetDay ? 0.42 : 0.78,
      metalness: isNightDrive ? 0.16 : isWetDay ? 0.22 : 0.06,
      clearcoat: isWetDay ? 0.72 : isNightDrive ? 0.52 : 0.14,
      clearcoatRoughness: isWetDay ? 0.18 : 0.34,
    });
  } else {
    roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.72,
      metalness: 0.04,
    });
  }
  mats.push(roadMat);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 3. Outer Curbs, Guardrails & Sidewalks
  const wallOffset = spline.roadWidth * 0.56;

  if (track.environment === 'city_night') {
    const redWhiteCurbTex = createStripedCurbTexture('#dc2626', '#f8fafc', 200);
    const blackWhiteCurbTex = createStripedCurbTexture('#111827', '#f8fafc', 200);
    const paverTex = createSidewalkPaverTexture();
    redWhiteCurbTex.anisotropy = maxAnisotropy;
    blackWhiteCurbTex.anisotropy = maxAnisotropy;
    paverTex.anisotropy = maxAnisotropy;
    texs.push(redWhiteCurbTex, blackWhiteCurbTex, paverTex);

    const leftCurbMat = new THREE.MeshStandardMaterial({
      map: redWhiteCurbTex,
      roughness: 0.62,
      metalness: 0.05,
    });
    const rightCurbMat = new THREE.MeshStandardMaterial({
      map: blackWhiteCurbTex,
      roughness: 0.62,
      metalness: 0.05,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.84,
      metalness: 0.04,
    });
    const steelRailMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      metalness: 0.84,
      roughness: 0.26,
    });
    const hedgeMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.9,
    });
    mats.push(leftCurbMat, rightCurbMat, sidewalkMat, steelRailMat, hedgeMat);

    // Crisp Dhaka pedestrian zebra crosswalks near Start, Gantry, and Overbridge
    const zebraTex = createZebraCrosswalkTexture();
    zebraTex.anisotropy = maxAnisotropy;
    texs.push(zebraTex);
    const zebraGeo = new THREE.PlaneGeometry(spline.roadWidth * 1.02, 3.6);
    zebraGeo.rotateX(-Math.PI / 2);
    const zebraMat = new THREE.MeshStandardMaterial({
      map: zebraTex,
      transparent: true,
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    geos.push(zebraGeo);
    mats.push(zebraMat);
    for (const zIdx of [2, 16, 48]) {
      const zs = spline.samples[zIdx % spline.samples.length];
      const zebra = new THREE.Mesh(zebraGeo, zebraMat);
      zebra.position.set(zs.x, zs.y + 0.05, zs.z);
      zebra.rotation.y = Math.atan2(zs.tx, zs.tz);
      group.add(zebra);
    }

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
    const girderTex = createConcreteGirderTexture();
    girderTex.anisotropy = maxAnisotropy;
    texs.push(girderTex);

    const viaductConcreteMat = new THREE.MeshStandardMaterial({
      map: girderTex,
      roughness: 0.82,
      metalness: 0.05,
    });
    const viaductSteelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.76,
    });
    mats.push(viaductConcreteMat, viaductSteelMat);

    const girderGeo = buildCurbOrWallGeometry(spline, viaductOffset, 4.5, 1.48, 7.2);
    const lowerParapetGeo = buildCurbOrWallGeometry(spline, viaductOffset - 2.1, 0.36, 0.78, 8.68);
    const railFenceGeo = buildCurbOrWallGeometry(spline, viaductOffset - 2.1, 0.1, 0.65, 9.46);
    const trackRailGeo = buildCurbOrWallGeometry(spline, viaductOffset - 0.7, 0.14, 0.14, 8.75);
    const trackRailGeo2 = buildCurbOrWallGeometry(spline, viaductOffset + 0.7, 0.14, 0.14, 8.75);
    geos.push(girderGeo, lowerParapetGeo, railFenceGeo, trackRailGeo, trackRailGeo2);

    const girderMesh = new THREE.Mesh(girderGeo, viaductConcreteMat);
    girderMesh.castShadow = true;
    girderMesh.receiveShadow = true;
    const parapetMesh = new THREE.Mesh(lowerParapetGeo, viaductConcreteMat);
    const fenceMesh = new THREE.Mesh(railFenceGeo, viaductSteelMat);
    const railL = new THREE.Mesh(trackRailGeo, viaductSteelMat);
    const railR = new THREE.Mesh(trackRailGeo2, viaductSteelMat);
    group.add(girderMesh, parapetMesh, fenceMesh, railL, railR);

    // Alternating "Dhaka Metro Rail" emblem & National Martyrs' Memorial pillars
    const emblemTex = createDhakaMetroEmblemPillarTexture();
    const muralTex = createMetroPillarMuralTexture();
    emblemTex.anisotropy = maxAnisotropy;
    muralTex.anisotropy = maxAnisotropy;
    texs.push(emblemTex, muralTex);

    const pillarShaftGeo = new THREE.BoxGeometry(2.15, 6.2, 2.35);
    pillarShaftGeo.translate(0, 3.1, 0);
    const pillarCapGeo = new THREE.BoxGeometry(4.55, 1.18, 2.55);
    pillarCapGeo.translate(0, 6.75, 0);
    const catenaryMastGeo = new THREE.BoxGeometry(0.16, 3.8, 0.16);
    const catenaryArmGeo = new THREE.BoxGeometry(2.8, 0.14, 0.14);
    const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTex, roughness: 0.74 });
    const muralMat = new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.76 });
    geos.push(pillarShaftGeo, pillarCapGeo, catenaryMastGeo, catenaryArmGeo);
    mats.push(emblemMat, muralMat);

    const viaductPillarStep = 6;
    const viaductPillarCount = Math.floor(spline.samples.length / viaductPillarStep);
    const emblemInst = new THREE.InstancedMesh(pillarShaftGeo, emblemMat, viaductPillarCount);
    const muralInst = new THREE.InstancedMesh(pillarShaftGeo, muralMat, viaductPillarCount);
    const capInst = new THREE.InstancedMesh(pillarCapGeo, viaductConcreteMat, viaductPillarCount);
    const mastInst = new THREE.InstancedMesh(catenaryMastGeo, viaductSteelMat, viaductPillarCount);
    const catenaryArmInst = new THREE.InstancedMesh(catenaryArmGeo, viaductSteelMat, viaductPillarCount);
    let ePlaced = 0;
    let mPlaced = 0;
    let cPlaced = 0;
    let pillarToggle = 0;
    for (let idx = 2; idx < spline.samples.length; idx += viaductPillarStep) {
      const s = spline.samples[idx];
      const px = s.x + s.rx * viaductOffset;
      const pz = s.z + s.rz * viaductOffset;
      if (isInsideRoad(px, pz)) continue;
      const yaw = Math.atan2(s.tx, s.tz);
      dummy.position.set(px, s.y - 0.1, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      if (pillarToggle % 2 === 0) {
        emblemInst.setMatrixAt(ePlaced++, dummy.matrix);
      } else {
        muralInst.setMatrixAt(mPlaced++, dummy.matrix);
      }
      capInst.setMatrixAt(cPlaced, dummy.matrix);

      // Overhead catenary gantry mast perched on viaduct outer edge
      dummy.position.set(px + s.rx * 2.0, s.y + 10.6, pz + s.rz * 2.0);
      dummy.updateMatrix();
      mastInst.setMatrixAt(cPlaced, dummy.matrix);
      dummy.position.set(px + s.rx * 0.7, s.y + 12.45, pz + s.rz * 0.7);
      dummy.updateMatrix();
      catenaryArmInst.setMatrixAt(cPlaced, dummy.matrix);
      cPlaced++;
      pillarToggle++;
    }
    emblemInst.count = ePlaced;
    muralInst.count = mPlaced;
    capInst.count = cPlaced;
    mastInst.count = cPlaced;
    catenaryArmInst.count = cPlaced;
    emblemInst.instanceMatrix.needsUpdate = true;
    muralInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    mastInst.instanceMatrix.needsUpdate = true;
    catenaryArmInst.instanceMatrix.needsUpdate = true;
    emblemInst.computeBoundingSphere();
    muralInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    mastInst.computeBoundingSphere();
    catenaryArmInst.computeBoundingSphere();
    group.add(emblemInst, muralInst, capInst, mastInst, catenaryArmInst);

    // === A2. ELEVATED MRT-6 STATION CANOPY (Farmgate / Banani Corridor Station) ===
    const stationSample = spline.samples[22];
    const stationGroup = new THREE.Group();
    stationGroup.position.set(
      stationSample.x + stationSample.rx * viaductOffset,
      stationSample.y + 8.6,
      stationSample.z + stationSample.rz * viaductOffset,
    );
    stationGroup.rotation.y = Math.atan2(stationSample.tx, stationSample.tz);

    const fasciaTex = createMetroStationFasciaTexture();
    fasciaTex.anisotropy = maxAnisotropy;
    texs.push(fasciaTex);
    const stationRoofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.4 });
    const stationGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      emissive: new THREE.Color(isNightDrive ? 0x38bdf8 : 0x0284c7),
      emissiveIntensity: isNightDrive ? 0.55 : 0.16,
      roughness: 0.14,
      metalness: 0.82,
      clearcoat: 0.85,
    });
    const fasciaMat = new THREE.MeshStandardMaterial({
      map: fasciaTex,
      emissiveMap: isNightDrive ? fasciaTex : null,
      emissive: isNightDrive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: isNightDrive ? 0.45 : 0,
      roughness: 0.35,
    });
    mats.push(stationRoofMat, stationGlassMat, fasciaMat);

    const stPlatformGeo = new THREE.BoxGeometry(7.2, 0.6, 32);
    const stRoofGeo = new THREE.BoxGeometry(8.4, 0.55, 34);
    const stFasciaGeo = new THREE.BoxGeometry(0.32, 1.35, 33.4);
    const stRibGeo = new THREE.BoxGeometry(8.8, 0.45, 0.55);
    const stColGeo = new THREE.BoxGeometry(0.38, 4.6, 0.38);
    const stScreenGeo = new THREE.BoxGeometry(0.18, 2.2, 31.2);
    geos.push(stPlatformGeo, stRoofGeo, stFasciaGeo, stRibGeo, stColGeo, stScreenGeo);

    const stPlatform = new THREE.Mesh(stPlatformGeo, viaductConcreteMat);
    const stRoof = new THREE.Mesh(stRoofGeo, stationRoofMat);
    stRoof.position.y = 4.9;
    const stFascia = new THREE.Mesh(stFasciaGeo, fasciaMat);
    stFascia.position.set(-4.15, 4.4, 0);
    const stScreen = new THREE.Mesh(stScreenGeo, stationGlassMat);
    stScreen.position.set(-3.1, 1.5, 0);
    stationGroup.add(stPlatform, stRoof, stFascia, stScreen);

    for (const rz of [-14, -7, 0, 7, 14]) {
      const rib = new THREE.Mesh(stRibGeo, viaductSteelMat);
      rib.position.set(0, 5.25, rz);
      stationGroup.add(rib);
      for (const rx of [-3.4, 3.4]) {
        const col = new THREE.Mesh(stColGeo, viaductSteelMat);
        col.position.set(rx, 2.5, rz);
        stationGroup.add(col);
      }
    }
    group.add(stationGroup);

    // === B. ANIMATED DHAKA METRO RAIL TRAIN (MRT-6) WITH SLOPED NOSE CABS & BOGIES ===
    const metroSideTex = createMetroTrainSideTexture();
    metroSideTex.anisotropy = maxAnisotropy;
    texs.push(metroSideTex);

    const metroCars: THREE.Group[] = [];
    const carBodyGeo = new THREE.BoxGeometry(2.75, 2.55, 11.4);
    const carNoseGeo = new THREE.CylinderGeometry(0.95, 1.35, 2.3, 4);
    carNoseGeo.rotateY(Math.PI / 4);
    carNoseGeo.rotateX(Math.PI / 2);
    const carRoofGeo = new THREE.BoxGeometry(2.35, 0.28, 10.9);
    const carBogieGeo = new THREE.BoxGeometry(2.2, 0.45, 2.4);
    const carLampGeo = new THREE.BoxGeometry(0.55, 0.24, 0.14);

    const carEndMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.68, roughness: 0.26 });
    const carSideMat = new THREE.MeshStandardMaterial({
      map: metroSideTex,
      emissiveMap: isNightDrive ? metroSideTex : null,
      emissive: isNightDrive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: isNightDrive ? 0.35 : 0,
      metalness: 0.52,
      roughness: 0.24,
    });
    const carGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.38 });
    const carRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    const carBogieMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const carHeadMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const carTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    geos.push(carBodyGeo, carNoseGeo, carRoofGeo, carBogieGeo, carLampGeo);
    mats.push(carEndMat, carSideMat, carGreenMat, carRedMat, carBogieMat, carHeadMat, carTailMat);

    const metroCarCount = 4;
    for (let c = 0; c < metroCarCount; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(carBodyGeo, [
        carSideMat,
        carSideMat,
        carEndMat,
        carBogieMat,
        carEndMat,
        carEndMat,
      ]);
      body.position.y = 1.42;
      const roof = new THREE.Mesh(carRoofGeo, carGreenMat);
      roof.position.y = 2.82;

      for (const bz of [-3.6, 3.6]) {
        const bogie = new THREE.Mesh(carBogieGeo, carBogieMat);
        bogie.position.set(0, 0.22, bz);
        car.add(bogie);
      }

      if (c === 0) {
        const nose = new THREE.Mesh(carNoseGeo, carEndMat);
        nose.scale.set(1.25, 1.0, 1.0);
        nose.position.set(0, 1.38, 6.75);
        car.add(nose);
        for (const hx of [-0.65, 0.65]) {
          const hl = new THREE.Mesh(carLampGeo, carHeadMat);
          hl.position.set(hx, 0.85, 7.82);
          car.add(hl);
        }
      } else if (c === metroCarCount - 1) {
        const tailNose = new THREE.Mesh(carNoseGeo, carRedMat);
        tailNose.scale.set(1.25, 1.0, 1.0);
        tailNose.rotation.y = Math.PI;
        tailNose.position.set(0, 1.38, -6.75);
        car.add(tailNose);
        for (const tx of [-0.65, 0.65]) {
          const tl = new THREE.Mesh(carLampGeo, carTailMat);
          tl.position.set(tx, 0.85, -7.82);
          car.add(tl);
        }
      }

      car.add(body, roof);
      group.add(car);
      metroCars.push(car);
    }

    updaters.push((t) => {
      const headProgress = (0.045 + t * 0.016) % 1;
      for (let c = 0; c < metroCarCount; c++) {
        const p = (headProgress - c * 0.0076 + 1) % 1;
        const s = spline.getSampleAtProgress(p);
        const car = metroCars[c];
        car.position.set(
          s.x + s.rx * viaductOffset,
          s.y + 8.74,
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

    // === E2. SCULPTED 3D GLOWING "♥ DHAKA" SIDEWALK MONUMENT + STRIPED DIRECTIONAL POLE SIGN ===
    const loveSample = spline.samples[3];
    const loveTex = createLoveDhakaSignTexture();
    loveTex.anisotropy = maxAnisotropy;
    texs.push(loveTex);
    const lovePlinthGeo = new THREE.BoxGeometry(1.15, 0.78, 9.8);
    const loveSignGeo = new THREE.BoxGeometry(0.54, 2.55, 9.2);
    const loveHeartGeo = new THREE.BoxGeometry(0.75, 1.35, 1.35);
    const lovePlinthMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
    const loveSignMat = new THREE.MeshStandardMaterial({
      map: loveTex,
      emissiveMap: loveTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: isNightDrive ? 1.55 : 0.85,
      roughness: 0.28,
    });
    const loveHeartMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    geos.push(lovePlinthGeo, loveSignGeo, loveHeartGeo);
    mats.push(lovePlinthMat, loveSignMat, loveHeartMat);

    const loveGroup = new THREE.Group();
    const loveOff = -(wallOffset + 2.65);
    loveGroup.position.set(
      loveSample.x + loveSample.rx * loveOff,
      loveSample.y + 0.18,
      loveSample.z + loveSample.rz * loveOff,
    );
    loveGroup.rotation.y = Math.atan2(loveSample.tx, loveSample.tz);
    const lovePlinth = new THREE.Mesh(lovePlinthGeo, lovePlinthMat);
    lovePlinth.position.y = 0.39;
    const loveSign = new THREE.Mesh(loveSignGeo, loveSignMat);
    loveSign.position.y = 2.05;
    const loveHeartRelief = new THREE.Mesh(loveHeartGeo, loveHeartMat);
    loveHeartRelief.position.set(0.18, 2.05, 2.85);
    loveHeartRelief.rotation.x = Math.PI / 4;
    loveGroup.add(lovePlinth, loveSign, loveHeartRelief);
    group.add(loveGroup);

    // Striped Black/White Pole Directional Sign ("ঢাকা বিশ্ববিদ্যালয় / মতিঝিল / গুলশান")
    const dirPoleSample = spline.samples[6];
    const dirSignTex = createVerticalPoleSignTexture();
    dirSignTex.anisotropy = maxAnisotropy;
    texs.push(dirSignTex);
    const dirPoleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.2, 10);
    const dirBoardGeo = new THREE.BoxGeometry(0.24, 3.8, 2.1);
    const dirSignMat = new THREE.MeshStandardMaterial({ map: dirSignTex, roughness: 0.35 });
    const stripedPoleTex = createStripedCurbTexture('#111827', '#f8fafc', 6);
    texs.push(stripedPoleTex);
    const stripedPoleMat = new THREE.MeshStandardMaterial({ map: stripedPoleTex, roughness: 0.5 });
    geos.push(dirPoleGeo, dirBoardGeo);
    mats.push(dirSignMat, stripedPoleMat);

    const dirGroup = new THREE.Group();
    const dirOff = wallOffset + 2.2;
    dirGroup.position.set(
      dirPoleSample.x + dirPoleSample.rx * dirOff,
      dirPoleSample.y + 0.2,
      dirPoleSample.z + dirPoleSample.rz * dirOff,
    );
    dirGroup.rotation.y = Math.atan2(dirPoleSample.tx, dirPoleSample.tz);
    const dirPole = new THREE.Mesh(dirPoleGeo, stripedPoleMat);
    dirPole.position.y = 3.1;
    const dirBoard = new THREE.Mesh(dirBoardGeo, dirSignMat);
    dirBoard.position.set(0, 4.6, 0);
    dirBoard.rotation.y = Math.PI * 0.5;
    dirGroup.add(dirPole, dirBoard);
    group.add(dirGroup);

    // === F. HERO LANDMARK TOWER ("BRAC University" / Zone Landmark) & MULTI-STYLE DHAKA TOWERS ===
    const glassSet = createDhakaBuildingFacadeSet(activeWeather, 'glass_curtain');
    const balconySet = createDhakaBuildingFacadeSet(activeWeather, 'balcony_commercial');
    const terracottaSet = createDhakaBuildingFacadeSet(activeWeather, 'terracotta_civic');
    glassSet.map.anisotropy = maxAnisotropy;
    balconySet.map.anisotropy = maxAnisotropy;
    terracottaSet.map.anisotropy = maxAnisotropy;
    const landmarkTex = createLandmarkHeaderTexture(
      activeZone?.landmarkBuildingName ?? 'BRAC University',
    );
    landmarkTex.anisotropy = maxAnisotropy;
    texs.push(
      glassSet.map,
      glassSet.roughnessMap,
      balconySet.map,
      balconySet.roughnessMap,
      terracottaSet.map,
      terracottaSet.roughnessMap,
      landmarkTex,
    );

    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    bldgGeo.translate(0, 0.5, 0);
    const rooftopCapGeo = new THREE.BoxGeometry(0.62, 1, 0.62);
    rooftopCapGeo.translate(0, 0.5, 0);
    geos.push(bldgGeo, rooftopCapGeo);

    const makeFacadeMat = (set: { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }, isGlass: boolean) =>
      new THREE.MeshStandardMaterial({
        map: set.map,
        roughnessMap: set.roughnessMap,
        emissiveMap: isNightDrive ? set.map : null,
        emissive: isNightDrive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
        emissiveIntensity: isNightDrive ? (isGlass ? 0.42 : 0.55) : 0,
        roughness: isGlass ? 0.55 : 0.86,
        metalness: isGlass ? (isNightDrive ? 0.58 : 0.48) : 0.14,
      });

    const glassBldgMat = makeFacadeMat(glassSet, true);
    const balconyBldgMat = makeFacadeMat(balconySet, false);
    const terracottaBldgMat = makeFacadeMat(terracottaSet, false);
    const rooftopMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.35 });
    mats.push(glassBldgMat, balconyBldgMat, terracottaBldgMat, rooftopMat);

    // Multi-part Composite Hero Landmark Tower (Podium + Glass Shaft + Setback Crown + Header + Beacon)
    const uniSample = spline.samples[13];
    const uniOff = -(wallOffset + 15.5);
    const uniX = uniSample.x + uniSample.rx * uniOff;
    const uniZ = uniSample.z + uniSample.rz * uniOff;
    const uniYaw = Math.atan2(uniSample.tx, uniSample.tz);

    const uniPodium = new THREE.Mesh(bldgGeo, rooftopMat);
    uniPodium.position.set(uniX, -0.35, uniZ);
    uniPodium.rotation.y = uniYaw;
    uniPodium.scale.set(21, 5.5, 21);

    const uniTower = new THREE.Mesh(bldgGeo, glassBldgMat);
    uniTower.position.set(uniX, 5.15, uniZ);
    uniTower.rotation.y = uniYaw;
    uniTower.scale.set(17.5, 34, 17.5);

    const uniCrown = new THREE.Mesh(bldgGeo, rooftopMat);
    uniCrown.position.set(uniX, 39.15, uniZ);
    uniCrown.rotation.y = uniYaw;
    uniCrown.scale.set(11.5, 4.2, 11.5);

    const uniSignGeo = new THREE.BoxGeometry(15.8, 2.8, 15.8);
    const uniSignMat = new THREE.MeshStandardMaterial({
      map: landmarkTex,
      emissiveMap: isNightDrive ? landmarkTex : null,
      emissive: isNightDrive ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveIntensity: isNightDrive ? 0.55 : 0,
      roughness: 0.35,
    });
    geos.push(uniSignGeo);
    mats.push(uniSignMat);
    const uniSign = new THREE.Mesh(uniSignGeo, [
      uniSignMat,
      uniSignMat,
      rooftopMat,
      rooftopMat,
      uniSignMat,
      uniSignMat,
    ]);
    uniSign.position.set(uniX, 40.6, uniZ);
    uniSign.rotation.y = uniYaw;
    group.add(uniPodium, uniTower, uniCrown, uniSign);

    // Distribute skyline across 3 realistic Dhaka facade styles + rooftop penthouses
    const perStyleCap = Math.ceil(propCount / 3);
    const styleInsts = [
      new THREE.InstancedMesh(bldgGeo, glassBldgMat, perStyleCap),
      new THREE.InstancedMesh(bldgGeo, balconyBldgMat, perStyleCap),
      new THREE.InstancedMesh(bldgGeo, terracottaBldgMat, perStyleCap),
    ];
    const crownInst = new THREE.InstancedMesh(rooftopCapGeo, rooftopMat, propCount);
    const styleCounts = [0, 0, 0];
    let crownPlaced = 0;

    for (let attempt = 0; attempt < propCount * 6 && crownPlaced < propCount; attempt++) {
      const s = spline.samples[(attempt * 7) % spline.samples.length];
      const side = attempt % 2 === 0 ? 1 : -1;
      const minClearance = side === 1 ? viaductOffset + 12 : spline.roadWidth * 0.95 + 12;
      const dist = minClearance + (attempt % 6) * 11;
      const px = s.x + s.rx * side * dist;
      const pz = s.z + s.rz * side * dist;
      if (isInsideRoad(px, pz)) continue;

      const styleIdx = crownPlaced % 3;
      const sCount = styleCounts[styleIdx];
      if (sCount >= perStyleCap) continue;

      const w = 13 + (crownPlaced % 4) * 4;
      const h = 19 + ((crownPlaced * 11) % 38);
      const d = 13 + ((crownPlaced * 3) % 5) * 3;
      const yaw = Math.atan2(s.tx, s.tz);
      dummy.position.set(px, -0.35, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      styleInsts[styleIdx].setMatrixAt(sCount, dummy.matrix);
      colorHelper.setHSL(0.56 + (crownPlaced % 4) * 0.02, 0.1, 0.88 + (crownPlaced % 3) * 0.04);
      styleInsts[styleIdx].setColorAt(sCount, colorHelper);
      styleCounts[styleIdx]++;

      dummy.position.set(px, h - 0.35, pz);
      dummy.scale.set(w, 2.8 + (crownPlaced % 3) * 1.4, d);
      dummy.updateMatrix();
      crownInst.setMatrixAt(crownPlaced, dummy.matrix);
      crownPlaced++;
    }
    styleInsts.forEach((instMesh, i) => {
      instMesh.count = styleCounts[i];
      instMesh.instanceMatrix.needsUpdate = true;
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
      instMesh.computeBoundingSphere();
      group.add(instMesh);
    });
    crownInst.count = crownPlaced;
    crownInst.instanceMatrix.needsUpdate = true;
    crownInst.computeBoundingSphere();
    group.add(crownInst);

    // === G. LUSH 2-TIER ROADSIDE DHAKA TREES ===
    const treeCount = preset === 'LOW' ? 56 : preset === 'MEDIUM' ? 96 : 140;
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 4.4, 6);
    trunkGeo.translate(0, 2.2, 0);
    const treeLowerGeo = new THREE.DodecahedronGeometry(3.2, 1);
    treeLowerGeo.translate(0, 5.5, 0);
    const treeUpperGeo = new THREE.DodecahedronGeometry(2.35, 1);
    treeUpperGeo.translate(0.55, 7.6, -0.35);
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.92 });
    const treeLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82 });
    const treeCrownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.78 });
    geos.push(trunkGeo, treeLowerGeo, treeUpperGeo);
    mats.push(treeTrunkMat, treeLeafMat, treeCrownMat);

    const treeTrunks = new THREE.InstancedMesh(trunkGeo, treeTrunkMat, treeCount);
    const treeLowers = new THREE.InstancedMesh(treeLowerGeo, treeLeafMat, treeCount);
    const treeUppers = new THREE.InstancedMesh(treeUpperGeo, treeCrownMat, treeCount);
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
      treeLowers.setMatrixAt(tPlaced, dummy.matrix);
      treeUppers.setMatrixAt(tPlaced, dummy.matrix);
      colorHelper.setHSL(0.32 + (tPlaced % 4) * 0.025, 0.52, 0.25 + (tPlaced % 3) * 0.05);
      treeLowers.setColorAt(tPlaced, colorHelper);
      tPlaced++;
    }
    treeTrunks.count = tPlaced;
    treeLowers.count = tPlaced;
    treeUppers.count = tPlaced;
    treeTrunks.instanceMatrix.needsUpdate = true;
    treeLowers.instanceMatrix.needsUpdate = true;
    treeUppers.instanceMatrix.needsUpdate = true;
    if (treeLowers.instanceColor) treeLowers.instanceColor.needsUpdate = true;
    treeTrunks.computeBoundingSphere();
    treeLowers.computeBoundingSphere();
    treeUppers.computeBoundingSphere();
    group.add(treeTrunks, treeLowers, treeUppers);

    // === H. TWIN-ARM BOULEVARD STREETLAMPS WITH STRIPED PLINTHS & WARM GLOW CONES ===
    const poleCount = 44;
    const plinthGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.35, 8);
    plinthGeo.translate(0, 0.675, 0);
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 8.6, 6);
    poleGeo.translate(0, 4.3, 0);
    const armGeo = new THREE.BoxGeometry(3.2, 0.12, 0.14);
    const lampHeadGeo = new THREE.BoxGeometry(0.62, 0.14, 0.34);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.28 });
    const lampMat = new THREE.MeshBasicMaterial({ color: isWetDay ? 0xf8fafc : 0xfde68a });
    geos.push(plinthGeo, poleGeo, armGeo, lampHeadGeo);
    mats.push(poleMat, lampMat);

    const plinthInst = new THREE.InstancedMesh(plinthGeo, stripedPoleMat, poleCount);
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
      plinthInst.setMatrixAt(i, dummy.matrix);
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, s.y + 8.55, pz);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      for (const armEnd of [-1.48, 1.48]) {
        dummy.position.set(px + s.rx * armEnd, s.y + 8.52, pz + s.rz * armEnd);
        dummy.updateMatrix();
        lampInst.setMatrixAt(i * 2 + (armEnd > 0 ? 1 : 0), dummy.matrix);
      }
    }
    plinthInst.instanceMatrix.needsUpdate = true;
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
    plinthInst.computeBoundingSphere();
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    lampInst.computeBoundingSphere();
    group.add(plinthInst, poleInst, armInst, lampInst);

    if (!isWetDay) {
      const glowConeGeo = new THREE.ConeGeometry(2.8, 7.6, 8, 1, true);
      glowConeGeo.translate(0, -3.8, 0);
      const glowConeMat = new THREE.MeshBasicMaterial({
        color: isNightDrive ? 0xfbbf24 : 0xf59e0b,
        transparent: true,
        opacity: isNightDrive ? 0.1 : 0.06,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      geos.push(glowConeGeo);
      mats.push(glowConeMat);
      const glowInst = new THREE.InstancedMesh(glowConeGeo, glowConeMat, poleCount);
      for (let i = 0; i < poleCount; i++) {
        const s = spline.samples[Math.floor((i / poleCount) * spline.samples.length)];
        const side = i % 2 === 0 ? 1 : -1;
        const offset = side === 1 ? wallOffset + 1.65 : -(wallOffset + 1.65);
        dummy.position.set(s.x + s.rx * offset, s.y + 8.45, s.z + s.rz * offset);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        glowInst.setMatrixAt(i, dummy.matrix);
      }
      glowInst.instanceMatrix.needsUpdate = true;
      glowInst.computeBoundingSphere();
      group.add(glowInst);
    }

    // === I. SCENIC GREEN CNGs, RED "ঢাকা পরিবহন" BUSES, MOTORCYCLES & WHITE SEDANS ===
    const cngRearTex = createDhakaCngRearTexture();
    const busRearTex = createDhakaBusRearTexture();
    const busSideTex = createDhakaBusSideTexture();
    cngRearTex.anisotropy = maxAnisotropy;
    busRearTex.anisotropy = maxAnisotropy;
    busSideTex.anisotropy = maxAnisotropy;
    texs.push(cngRearTex, busRearTex, busSideTex);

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
      const bus = createDhakaBusMesh(geos, mats, busRearTex, busSideTex);
      bus.position.set(
        s.x + s.rx * cfg.side * cfg.offset,
        s.y + 0.22,
        s.z + s.rz * cfg.side * cfg.offset,
      );
      bus.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(bus);
    }

    // Commuter Motorcycles & Riders parked/cruising along Dhaka boulevard shoulders
    const motoColors = [0xdc2626, 0x0284c7, 0x059669, 0x1e293b];
    for (let m = 0; m < 4; m++) {
      const s = spline.samples[(5 + m * 9) % spline.samples.length];
      const side = m % 2 === 0 ? 1 : -1;
      const moto = createDhakaMotoMesh(geos, mats, motoColors[m]);
      const off = wallOffset + 1.85;
      moto.position.set(s.x + s.rx * side * off, s.y + 0.22, s.z + s.rz * side * off);
      moto.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(moto);
    }

    // Subtle moving outer-shoulder commuter convoy (outside racing tarmac so zero interference)
    const liveBus = createDhakaBusMesh(geos, mats, busRearTex, busSideTex);
    const liveCng = createDhakaCngMesh(geos, mats, cngRearTex);
    const liveMoto = createDhakaMotoMesh(geos, mats, 0xdc2626);
    group.add(liveBus, liveCng, liveMoto);
    updaters.push((t) => {
      const busSample = spline.getSampleAtProgress((0.02 + t * 0.008) % 1);
      liveBus.position.set(
        busSample.x - busSample.rx * (wallOffset + 2.55),
        busSample.y + 0.22,
        busSample.z - busSample.rz * (wallOffset + 2.55),
      );
      liveBus.rotation.y = Math.atan2(busSample.tx, busSample.tz);

      const cngSample = spline.getSampleAtProgress((0.065 + t * 0.011) % 1);
      liveCng.position.set(
        cngSample.x + cngSample.rx * (wallOffset + 2.05),
        cngSample.y + 0.22,
        cngSample.z + cngSample.rz * (wallOffset + 2.05),
      );
      liveCng.rotation.y = Math.atan2(cngSample.tx, cngSample.tz);

      const motoSample = spline.getSampleAtProgress((0.085 + t * 0.014) % 1);
      liveMoto.position.set(
        motoSample.x - motoSample.rx * (wallOffset + 1.95),
        motoSample.y + 0.22,
        motoSample.z - motoSample.rz * (wallOffset + 1.95),
      );
      liveMoto.rotation.y = Math.atan2(motoSample.tx, motoSample.tz);
    });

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
      placeTrackLandmark(16, -1, wallOffset + 26, buildShaheedMinarMonument(geos, mats), Math.PI * 0.5);
    }

    placeTrackLandmark(45, -1, wallOffset + 38, buildAirportTerminalAndJet(geos, mats, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(76, -1, wallOffset + 34, buildHatirjheelArchBridge(geos, mats, 46, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(106, -1, wallOffset + 42, buildMirpurCricketStadium(geos, mats, isNightDrive));
    placeTrackLandmark(136, -1, wallOffset + 32, buildMartyrsMemorial(geos, mats), Math.PI * 0.5);
    placeTrackLandmark(166, -1, wallOffset + 28, buildShaplaChattarMonument(geos, mats, isNightDrive));
    placeTrackLandmark(196, -1, wallOffset + 32, buildLalbaghFortHeritage(geos, mats), Math.PI * 0.5);
    placeTrackLandmark(220, -1, wallOffset + 38, buildJatiyaSangsadBhaban(geos, mats, isNightDrive), Math.PI * 0.5);
    placeTrackLandmark(232, -1, wallOffset + 24, buildShaheedMinarMonument(geos, mats), Math.PI * 0.5);

    const sedanPlacements = [
      { idx: 6, side: 1, offset: wallOffset + 2.15, color: 0xf8fafc },
      { idx: 15, side: 1, offset: wallOffset + 2.15, color: 0xcbd5e1 },
    ];
    for (const cfg of sedanPlacements) {
      const s = spline.samples[cfg.idx];
      const sedan = createDhakaSedanMesh(geos, mats, cfg.color);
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
