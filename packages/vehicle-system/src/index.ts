import * as THREE from 'three';
import type {
  RimStyle,
  SpoilerStyle,
  TireStyle,
  VehicleBodyStyle,
  VehiclePaintConfig,
  VinylStyle,
} from '@street-racing/shared-types';
import { buildVehicleRearDesign } from './rearDesign';

export interface VehicleLightingInput {
  headlightsOn: boolean;
  braking: boolean;
  reversing: boolean;
  leftSignalOn: boolean;
  rightSignalOn: boolean;
  nightOrRain?: boolean;
}

export interface ProceduralVehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Group[];
  headLightMaterial: THREE.MeshStandardMaterial;
  tailLightMaterial: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  reverseLightMaterial: THREE.MeshStandardMaterial;
  leftSignalMaterial: THREE.MeshStandardMaterial;
  rightSignalMaterial: THREE.MeshStandardMaterial;
  plateLightMaterial?: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  underGlowMesh: THREE.Mesh | null;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  caliperMaterial: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshStandardMaterial;
  spoilerGroup: THREE.Group;
  taxiSignMaterial?: THREE.MeshStandardMaterial;
  setLightingState: (state: VehicleLightingInput) => void;
  dispose: () => void;
}

let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedNeonGlowTex: THREE.CanvasTexture | null = null;
let cachedTireTreadTex: THREE.CanvasTexture | null = null;
let cachedHexGrilleTex: THREE.CanvasTexture | null = null;
let cachedCarbonTex: THREE.CanvasTexture | null = null;
let cachedSunstripTex: THREE.CanvasTexture | null = null;
let cachedTaxiSunstripTex: THREE.CanvasTexture | null = null;
let cachedPlateTex: THREE.CanvasTexture | null = null;
let cachedTaxiPlateTex: THREE.CanvasTexture | null = null;
let cachedRearPlateTex: THREE.CanvasTexture | null = null;
let cachedTaxiRoofTex: THREE.CanvasTexture | null = null;
const cachedHoodLiveryMap = new Map<string, THREE.CanvasTexture>();
const cachedSideLiveryMap = new Map<string, THREE.CanvasTexture>();
const cachedTaxiDoorMap = new Map<string, THREE.CanvasTexture>();

function getNeonGlowTexture(): THREE.CanvasTexture {
  if (cachedNeonGlowTex) return cachedNeonGlowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedNeonGlowTex = tex;
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 26, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.92)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedContactShadowTex = tex;
  return tex;
}

function getTireTreadTexture(): THREE.CanvasTexture {
  if (cachedTireTreadTex) return cachedTireTreadTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14151a';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#070709';
  ctx.lineWidth = 4;
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 8);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTireTreadTex = tex;
  return tex;
}

function getHexGrilleTexture(): THREE.CanvasTexture {
  if (cachedHexGrilleTex) return cachedHexGrilleTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#272a34';
  ctx.lineWidth = 2.2;
  const r = 8;
  const dx = r * 1.732;
  const dy = r * 1.5;
  for (let row = -1; row < 12; row++) {
    for (let col = -1; col < 10; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
      const cy = row * dy;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i + Math.PI / 6;
        const px = cx + r * 0.92 * Math.cos(ang);
        const py = cy + r * 0.92 * Math.sin(ang);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHexGrilleTex = tex;
  return tex;
}

function getCarbonWeaveTexture(): THREE.CanvasTexture {
  if (cachedCarbonTex) return cachedCarbonTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#1d2029' : '#0b0c10';
      ctx.fillRect(x, y, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedCarbonTex = tex;
  return tex;
}

function getWindshieldSunstripTexture(): THREE.CanvasTexture {
  if (cachedSunstripTex) return cachedSunstripTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 86, 512, 10);

  ctx.save();
  ctx.font = 'italic 900 44px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('STREET', 252, 46);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ef4444';
  ctx.fillText(' RACING', 254, 46);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSunstripTex = tex;
  return tex;
}

function getFrontPlateTexture(): THREE.CanvasTexture {
  if (cachedPlateTex) return cachedPlateTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.font = 'italic 900 30px "Arial Black", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RACING', 24, 34);

  // Red & white checkered accent badge on plate
  const sx = 178;
  const sy = 18;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(sx + c * 14, sy + r * 14, 14, 14);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPlateTex = tex;
  return tex;
}

function getRearDhakaPlateTexture(): THREE.CanvasTexture {
  if (cachedRearPlateTex) return cachedRearPlateTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);

  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DHAKA-01', 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRearPlateTex = tex;
  return tex;
}

function getTaxiSunstripTexture(): THREE.CanvasTexture {
  if (cachedTaxiSunstripTex) return cachedTaxiSunstripTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 86, 512, 10);
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('DHAKA CITY CAB  ·  JAHID CAR', 256, 46);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTaxiSunstripTex = tex;
  return tex;
}

function getTaxiPlateTexture(): THREE.CanvasTexture {
  if (cachedTaxiPlateTex) return cachedTaxiPlateTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#047857';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillStyle = '#065f46';
  ctx.textAlign = 'center';
  ctx.fillText('DHAKA METRO', 128, 22);
  ctx.font = 'bold 26px monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('TA-11-2026', 128, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTaxiPlateTex = tex;
  return tex;
}

function getTaxiRoofSignTexture(): THREE.CanvasTexture {
  if (cachedTaxiRoofTex) return cachedTaxiRoofTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.font = '900 44px "Arial Black", sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI', 128, 38);
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillStyle = '#047857';
  ctx.fillText('JAHID CAR · ৳ METER', 128, 74);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTaxiRoofTex = tex;
  return tex;
}

function getTaxiDoorLiveryTexture(
  baseHex: string,
  mirrorText = false,
): THREE.CanvasTexture {
  const key = `${baseHex}_${mirrorText ? 'L' : 'R'}`;
  const existing = cachedTaxiDoorMap.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle classic Dhaka Taxi checkered belt stripe along lower door edge
  for (let col = 0; col < 32; col++) {
    ctx.fillStyle = col % 2 === 0 ? '#111827' : '#f8fafc';
    ctx.fillRect(col * 32, 198, 32, 20);
    ctx.fillStyle = col % 2 === 0 ? '#f8fafc' : '#111827';
    ctx.fillRect(col * 32, 218, 32, 20);
  }

  ctx.save();
  if (mirrorText) {
    ctx.translate(1024, 0);
    ctx.scale(-1, 1);
  }
  const darkText =
    baseHex.toLowerCase() === '#facc15' ||
    baseHex.toLowerCase() === '#f8fafc';
  ctx.fillStyle = darkText ? '#0f172a' : '#f8fafc';
  ctx.font = '900 48px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JAHID CAR', 512, 92);

  ctx.fillStyle = darkText ? '#047857' : '#fbbf24';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('DHAKA CITY TAXI  ·  ৳ METERED CAB', 512, 138);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTaxiDoorMap.set(key, tex);
  return tex;
}

function getHoodLiveryTexture(
  baseHex: string,
  accentHex: string,
  vinylStyle: VinylStyle = 'cyber_slash',
): THREE.CanvasTexture {
  const key = `${baseHex}_${accentHex}_${vinylStyle}`;
  const existing = cachedHoodLiveryMap.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base metallic coat
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle hood vent recess shadow in center
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.moveTo(190, 140);
  ctx.lineTo(322, 140);
  ctx.lineTo(300, 265);
  ctx.lineTo(212, 265);
  ctx.closePath();
  ctx.fill();

  // Dynamic racing red & white diagonal stripes sweeping across hood
  ctx.save();
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(110, 512);
  ctx.lineTo(170, 512);
  ctx.lineTo(295, 0);
  ctx.lineTo(252, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(196, 512);
  ctx.lineTo(240, 512);
  ctx.lineTo(356, 0);
  ctx.lineTo(322, 0);
  ctx.closePath();
  ctx.fill();

  // Checkered racing pattern blended over diagonal stripe
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row + col) % 2 === 0) {
        const cx = 258 + col * 24 - row * 12;
        const cy = 120 + row * 28;
        ctx.fillStyle = col % 2 === 0 ? '#f8fafc' : accentHex;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 22, cy - 6);
        ctx.lineTo(cx + 14, cy + 20);
        ctx.lineTo(cx - 8, cy + 26);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Gloss red front hood edge accent
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 492, 512, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedHoodLiveryMap.set(key, tex);
  return tex;
}

function getSideLiveryTexture(
  baseHex: string,
  accentHex: string,
  mirrorText = false,
  vinylStyle: VinylStyle = 'cyber_slash',
): THREE.CanvasTexture {
  const key = `${baseHex}_${accentHex}_${vinylStyle}_${mirrorText ? 'L' : 'R'}`;
  const existing = cachedSideLiveryMap.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 256);

  // Diagonal racing red & white slashes from front fender back to rear haunch
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(260, 125);
  ctx.lineTo(310, 145);
  ctx.lineTo(40, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Rear red wedge & checkered fade
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(560, 256);
  ctx.lineTo(1024, 30);
  ctx.lineTo(1024, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(670, 130);
  ctx.lineTo(940, 22);
  ctx.lineTo(960, 42);
  ctx.lineTo(710, 145);
  ctx.closePath();
  ctx.fill();

  // Checkered fender graphic
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      if ((row + col) % 2 === 0) {
        const cx = 815 + col * 32 - row * 14;
        const cy = 62 + row * 34;
        ctx.fillStyle = col < 3 ? '#f8fafc' : '#090a0d';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 26, cy - 8);
        ctx.lineTo(cx + 18, cy + 22);
        ctx.lineTo(cx - 8, cy + 30);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Door typography: "RACING / SPEED BEYOND LIMITS"
  ctx.save();
  if (mirrorText) {
    ctx.translate(1024, 0);
    ctx.scale(-1, 1);
  }
  ctx.font = 'italic 900 60px "Arial Black", Impact, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.fillText('RACING', 495, 136);

  ctx.font = 'italic 800 22px Arial, sans-serif';
  ctx.fillStyle = accentHex;
  ctx.fillText('SPEED BEYOND LIMITS', 495, 174);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSideLiveryMap.set(key, tex);
  return tex;
}

function createChassisProfileShape(style: VehicleBodyStyle): THREE.Shape {
  const s = new THREE.Shape();
  // Side silhouette in X (length: -2.28 rear to +2.34 front) and Y (height from ground)
  if (style === 'sedan') {
    // Realistic 4-door Dhaka street sedan / cab proportions (roomy cabin, normal ride height)
    s.moveTo(-2.18, 0.28);
    s.lineTo(2.20, 0.28);
    s.lineTo(2.25, 0.64);
    s.lineTo(1.98, 0.84);
    s.lineTo(0.84, 0.94);
    s.lineTo(0.34, 1.40);
    s.lineTo(-0.84, 1.40);
    s.lineTo(-1.54, 0.98);
    s.lineTo(-2.16, 0.94);
    s.lineTo(-2.22, 0.50);
    s.closePath();
  } else if (style === 'muscle') {
    s.moveTo(-2.22, 0.28);
    s.lineTo(2.22, 0.28);
    s.lineTo(2.26, 0.68);
    s.lineTo(2.05, 0.84);
    s.lineTo(0.85, 0.90);
    s.lineTo(0.28, 1.30);
    s.lineTo(-0.88, 1.30);
    s.lineTo(-1.55, 0.94);
    s.lineTo(-2.18, 0.90);
    s.lineTo(-2.25, 0.55);
    s.closePath();
  } else if (style === 'hypercar' || style === 'racing') {
    s.moveTo(-2.30, 0.22);
    s.lineTo(2.34, 0.20);
    s.lineTo(2.38, 0.44);
    s.lineTo(1.70, 0.74);
    s.lineTo(0.65, 0.85);
    s.lineTo(0.05, 1.14);
    s.lineTo(-0.92, 1.14);
    s.lineTo(-1.82, 0.82);
    s.lineTo(-2.28, 0.78);
    s.lineTo(-2.32, 0.42);
    s.closePath();
  } else if (style === 'supercar') {
    // Low-slung midnight street racing supercar wedge silhouette
    s.moveTo(-2.26, 0.22);
    s.lineTo(2.30, 0.20);
    s.lineTo(2.36, 0.46);
    s.lineTo(1.98, 0.64);
    s.lineTo(1.38, 0.78);
    s.lineTo(0.64, 0.86);
    s.lineTo(0.06, 1.18);
    s.lineTo(-0.84, 1.18);
    s.lineTo(-1.74, 0.86);
    s.lineTo(-2.24, 0.82);
    s.lineTo(-2.28, 0.44);
    s.closePath();
  } else if (style === 'jdm' || style === 'tuner') {
    // Sharp Japanese street tuner coupe with aggressive hood & fastback deck
    s.moveTo(-2.22, 0.24);
    s.lineTo(2.24, 0.23);
    s.lineTo(2.28, 0.56);
    s.lineTo(1.88, 0.78);
    s.lineTo(0.84, 0.88);
    s.lineTo(0.22, 1.25);
    s.lineTo(-0.78, 1.25);
    s.lineTo(-1.58, 0.90);
    s.lineTo(-2.18, 0.88);
    s.lineTo(-2.24, 0.46);
    s.closePath();
  } else if (style === 'electric') {
    // Sleek cab-forward aerodynamic electric hypercar silhouette
    s.moveTo(-2.26, 0.21);
    s.lineTo(2.32, 0.19);
    s.lineTo(2.38, 0.48);
    s.lineTo(1.62, 0.78);
    s.lineTo(0.45, 0.94);
    s.lineTo(-0.15, 1.16);
    s.lineTo(-1.12, 1.13);
    s.lineTo(-1.95, 0.82);
    s.lineTo(-2.26, 0.74);
    s.lineTo(-2.30, 0.40);
    s.closePath();
  } else {
    // sports coupe
    s.moveTo(-2.20, 0.26);
    s.lineTo(2.22, 0.26);
    s.lineTo(2.26, 0.56);
    s.lineTo(1.75, 0.80);
    s.lineTo(0.74, 0.88);
    s.lineTo(0.18, 1.24);
    s.lineTo(-0.82, 1.24);
    s.lineTo(-1.55, 0.90);
    s.lineTo(-2.16, 0.84);
    s.lineTo(-2.22, 0.46);
    s.closePath();
  }
  return s;
}

function buildSpoilerMesh(
  style: SpoilerStyle,
  carbonMat: THREE.Material,
  accentMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  if (style === 'none') return group;

  if (style === 'street_lip') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.07, 0.18), accentMat);
    lip.position.set(0, 0.88, -2.16);
    lip.rotation.x = -0.18;
    lip.castShadow = true;
    group.add(lip);
  } else if (style === 'gt_wing') {
    const pylonGeo = new THREE.BoxGeometry(0.045, 0.34, 0.18);
    const leftPylon = new THREE.Mesh(pylonGeo, carbonMat);
    leftPylon.position.set(-0.58, 0.99, -2.08);
    const rightPylon = new THREE.Mesh(pylonGeo, carbonMat);
    rightPylon.position.set(0.58, 0.99, -2.08);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.045, 0.32), carbonMat);
    blade.position.set(0, 1.17, -2.14);
    blade.rotation.x = 0.10;
    blade.castShadow = true;

    const endplateGeo = new THREE.BoxGeometry(0.035, 0.20, 0.36);
    const leftEnd = new THREE.Mesh(endplateGeo, accentMat);
    leftEnd.position.set(-1.02, 1.15, -2.14);
    const rightEnd = new THREE.Mesh(endplateGeo, accentMat);
    rightEnd.position.set(1.02, 1.15, -2.14);

    group.add(leftPylon, rightPylon, blade, leftEnd, rightEnd);
  } else {
    // Tall swan-neck GT carbon wing with red endplates
    const pylonGeo = new THREE.BoxGeometry(0.045, 0.42, 0.16);
    const leftPylon = new THREE.Mesh(pylonGeo, carbonMat);
    leftPylon.position.set(-0.48, 1.07, -2.10);
    leftPylon.rotation.x = 0.20;
    const rightPylon = new THREE.Mesh(pylonGeo, carbonMat);
    rightPylon.position.set(0.48, 1.07, -2.10);
    rightPylon.rotation.x = 0.20;

    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.048, 0.36), carbonMat);
    blade.position.set(0, 1.25, -2.18);
    blade.rotation.x = 0.12;
    blade.castShadow = true;

    const endplateGeo = new THREE.BoxGeometry(0.04, 0.26, 0.42);
    const leftEnd = new THREE.Mesh(endplateGeo, accentMat);
    leftEnd.position.set(-1.07, 1.22, -2.18);
    leftEnd.rotation.x = 0.08;
    const rightEnd = new THREE.Mesh(endplateGeo, accentMat);
    rightEnd.position.set(1.07, 1.22, -2.18);
    rightEnd.rotation.x = 0.08;

    group.add(leftPylon, rightPylon, blade, leftEnd, rightEnd);
  }
  return group;
}

function buildWheelAssembly(
  rimStyle: RimStyle,
  tireStyle: TireStyle,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  caliperMat: THREE.Material,
  rotorMat: THREE.Material,
  redLipMat: THREE.Material,
  sidewallMat: THREE.Material,
  isLeft: boolean,
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Wide low-profile tire (radius 0.35, width 0.31)
  const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.31, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Subtle tire sidewall stripe (semi_slick yellow/crimson shoulder or whitewall_tour)
  if (tireStyle !== 'street_sport') {
    const stripeGeo = new THREE.TorusGeometry(0.305, 0.012, 8, 28);
    stripeGeo.rotateY(Math.PI / 2);
    const stripe = new THREE.Mesh(stripeGeo, sidewallMat);
    stripe.position.x = isLeft ? 0.156 : -0.156;
    wheelGroup.add(stripe);
  }

  // Inner forged barrel
  const barrelGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.315, 24);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, rimMat);
  wheelGroup.add(barrel);

  // Slotted metallic brake rotor disc inside wheel
  const rotorGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.035, 20);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = isLeft ? 0.04 : -0.04;
  wheelGroup.add(rotor);

  // Outer rim-lip pinstripe ring
  const lipRingGeo = new THREE.TorusGeometry(0.258, 0.011, 8, 28);
  lipRingGeo.rotateY(Math.PI / 2);
  const lipRing = new THREE.Mesh(lipRingGeo, redLipMat);
  lipRing.position.x = isLeft ? 0.158 : -0.158;
  wheelGroup.add(lipRing);

  // Forged Rim Spokes
  const spokeCount =
    rimStyle === 'mesh_5' ? 5 : rimStyle === 'split_10' ? 10 : rimStyle === 'turbo_fan' ? 12 : 6;
  const spokeWidth = rimStyle === 'aero_blade' ? 0.052 : 0.022;
  const spokeGeo = new THREE.BoxGeometry(0.025, 0.46, spokeWidth);
  const outerOffset = isLeft ? 0.145 : -0.145;

  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.position.x = outerOffset;
    const angle = (i / spokeCount) * Math.PI * 2 + (rimStyle === 'split_10' && i % 2 === 0 ? 0.12 : 0);
    spoke.rotation.x = angle;
    wheelGroup.add(spoke);
  }

  // Center lock lug cap
  const capGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.325, 14);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, caliperMat);
  wheelGroup.add(cap);

  return wheelGroup;
}

export function createProceduralVehicle(options: {
  bodyStyle: VehicleBodyStyle;
  paint: VehiclePaintConfig;
  ghost?: boolean;
  isSoftwareGl?: boolean;
  variant?: 'racing' | 'taxi' | 'street';
}): ProceduralVehicleRig {
  const { bodyStyle, paint, ghost = false, isSoftwareGl = false, variant } = options;
  const isTaxi = variant === 'taxi';
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const bodyKit = isTaxi ? 'stock' : (paint.bodyKit ?? 'street');
  const vinylStyle = paint.vinylStyle ?? 'cyber_slash';
  const windowTint = paint.windowTint ?? 'smoke';
  const taillightStyle = paint.taillightStyle ?? 'signature_led';
  const exhaustStyle = paint.exhaustStyle ?? 'dual';
  const tireStyle = paint.tireStyle ?? 'street_sport';
  const weatherWear = paint.weatherWear ?? 10;
  const neonColor = isTaxi ? 'none' : (paint.neonColor ?? '#06B6D4');
  const effectiveSpoilerStyle: SpoilerStyle = isTaxi ? 'none' : paint.spoilerStyle;

  const isDarkBody =
    paint.bodyColor.toLowerCase() === '#0b0d12' ||
    paint.bodyColor.toLowerCase() === '#090a0d';
  const liveryAccentHex =
    vinylStyle === 'cyber_slash'
      ? '#06B6D4'
      : vinylStyle === 'racing_stripes'
        ? '#F97316'
        : isDarkBody
          ? '#E11D48'
          : '#06B6D4';

  const finishMetalness =
    paint.finish === 'matte'
      ? 0.24
      : paint.finish === 'satin'
        ? 0.72
        : paint.finish === 'pearl'
          ? 0.65
          : paint.finish === 'gloss'
            ? 0.42
            : 0.85;
  const finishRoughness =
    paint.finish === 'matte'
      ? 0.58
      : paint.finish === 'satin'
        ? 0.34
        : paint.finish === 'gloss'
          ? 0.10
          : 0.13;
  const finishClearcoat =
    paint.finish === 'matte' ? 0.08 : paint.finish === 'satin' ? 0.38 : 1.0;

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(ghost ? '#22D3EE' : paint.bodyColor),
    metalness: finishMetalness,
    roughness: finishRoughness,
    clearcoat: finishClearcoat,
    clearcoatRoughness: paint.finish === 'satin' ? 0.24 : 0.05,
    iridescence: paint.finish === 'pearl' && !ghost ? 0.55 : 0,
    iridescenceIOR: 1.35,
    transparent: ghost,
    opacity: ghost ? 0.42 : 1.0,
    depthWrite: !ghost,
  });

  const accentRedMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(ghost ? '#22D3EE' : liveryAccentHex),
    metalness: 0.65,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1.0,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: ghost ? 0x0e7490 : 0xffffff,
    map: ghost ? null : getCarbonWeaveTexture(),
    roughness: 0.42,
    metalness: 0.35,
    transparent: ghost,
    opacity: ghost ? 0.35 : 1.0,
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getHexGrilleTexture(),
    roughness: 0.55,
    metalness: 0.6,
    transparent: ghost,
    opacity: ghost ? 0.35 : 1.0,
  });

  const goldEmblemMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.96,
    roughness: 0.16,
    emissive: new THREE.Color('#713F12'),
    emissiveIntensity: 0.35,
  });

  const tintOpacity =
    ghost ? 0.28 : windowTint === 'clear' ? 0.44 : windowTint === 'dark_limo' ? 0.94 : isSoftwareGl ? 0.72 : 0.76;

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: ghost ? 0x67e8f9 : 0x070a12,
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: tintOpacity,
  });

  const rimMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(ghost ? '#67E8F9' : paint.rimColor),
    metalness: 0.92,
    roughness: 0.16,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1.0,
  });

  const caliperMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(ghost ? '#22D3EE' : paint.caliperColor),
    metalness: 0.45,
    roughness: 0.3,
    transparent: ghost,
    opacity: ghost ? 0.45 : 1.0,
  });

  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.92,
    roughness: 0.28,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: ghost ? 0x164e63 : 0x1b1c22,
    map: ghost ? null : getTireTreadTexture(),
    roughness: 0.88,
    metalness: 0.05,
    transparent: ghost,
    opacity: ghost ? 0.35 : 1.0,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: new THREE.Color(ghost ? '#22D3EE' : '#BAE6FD'),
    emissiveIntensity: ghost ? 0.8 : 3.6,
    roughness: 0.1,
  });

  const tailColorHex =
    taillightStyle === 'smoked'
      ? 0x7f1d1d
      : taillightStyle === 'clear_euro'
        ? 0xfca5a5
        : 0xff1e38;
  const tailLightMaterial = new THREE.MeshStandardMaterial({
    color: tailColorHex,
    emissive: new THREE.Color(taillightStyle === 'smoked' ? '#DC2626' : '#FF1E38'),
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });

  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: taillightStyle === 'clear_euro' ? 0xf87171 : 0xff2238,
    emissive: new THREE.Color('#FF0F2B'),
    emissiveIntensity: 0.9,
    roughness: 0.14,
  });

  const reverseLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: new THREE.Color('#F8FAFC'),
    emissiveIntensity: 0.12,
    roughness: 0.12,
  });

  const leftSignalMaterial = new THREE.MeshStandardMaterial({
    color: taillightStyle === 'smoked' ? 0x92400e : 0xf59e0b,
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });

  const rightSignalMaterial = new THREE.MeshStandardMaterial({
    color: taillightStyle === 'smoked' ? 0x92400e : 0xf59e0b,
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });

  const sidewallMat = new THREE.MeshStandardMaterial({
    color: tireStyle === 'whitewall_tour' ? 0xf1f5f9 : 0xf59e0b,
    roughness: 0.45,
    metalness: 0.08,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.96,
    roughness: 0.18,
  });

  disposableMats.push(
    bodyMaterial,
    accentRedMat,
    carbonMat,
    grilleMat,
    goldEmblemMat,
    glassMat,
    rimMaterial,
    caliperMaterial,
    rotorMat,
    tireMat,
    headLightMat,
    tailLightMaterial,
    brakeLightMaterial,
    reverseLightMaterial,
    leftSignalMaterial,
    rightSignalMaterial,
    sidewallMat,
    exhaustMat,
  );

  // 1. Primary sculpted supercar fuselage
  const bodyShape = createChassisProfileShape(bodyStyle);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    steps: 1,
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.10,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.88);
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.computeVertexNormals();
  disposableGeos.push(bodyGeo);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = !ghost;
  bodyMesh.receiveShadow = !ghost;
  chassisGroup.add(bodyMesh);

  // 2. Widebody Front & Rear Fender Flares + Side Intake Scoops
  const flareWidth = bodyKit === 'widebody' || bodyKit === 'gt_aero' ? 0.22 : bodyKit === 'street' ? 0.15 : 0.08;
  const flareGeo = new THREE.BoxGeometry(flareWidth, 0.38, 0.96);
  disposableGeos.push(flareGeo);
  for (const fx of [-0.94, 0.94]) {
    for (const fz of [1.40, -1.36]) {
      const flare = new THREE.Mesh(flareGeo, bodyMaterial);
      flare.position.set(fx, 0.47, fz);
      flare.castShadow = !ghost;
      chassisGroup.add(flare);
    }
  }

  // Deep recessed side air-intake vents behind the doors (sports/supercars only, skip on street sedan)
  if (bodyStyle !== 'sedan') {
    const sideIntakeGeo = new THREE.BoxGeometry(0.08, 0.34, 0.72);
    disposableGeos.push(sideIntakeGeo);
    for (const sx of [-0.95, 0.95]) {
      const scoop = new THREE.Mesh(sideIntakeGeo, carbonMat);
      scoop.position.set(sx, 0.56, -0.78);
      chassisGroup.add(scoop);
    }
  }

  // 3. Door & Hood Livery Overlays (Dhaka Taxi cab markings vs Racing vinyl)
  if (!ghost && isTaxi) {
    const sideLeftMat = new THREE.MeshPhysicalMaterial({
      map: getTaxiDoorLiveryTexture(paint.bodyColor, false),
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const sideRightMat = new THREE.MeshPhysicalMaterial({
      map: getTaxiDoorLiveryTexture(paint.bodyColor, true),
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    disposableMats.push(sideLeftMat, sideRightMat);
    const sideDecalGeo = new THREE.PlaneGeometry(2.34, 0.48);
    disposableGeos.push(sideDecalGeo);

    const leftDoor = new THREE.Mesh(sideDecalGeo, sideLeftMat);
    leftDoor.position.set(0.99, 0.60, -0.06);
    leftDoor.rotation.y = Math.PI / 2;

    const rightDoor = new THREE.Mesh(sideDecalGeo, sideRightMat);
    rightDoor.position.set(-0.99, 0.60, -0.06);
    rightDoor.rotation.y = -Math.PI / 2;
    chassisGroup.add(leftDoor, rightDoor);
  } else if (!ghost && vinylStyle !== 'clean') {
    const hoodMat = new THREE.MeshPhysicalMaterial({
      map: getHoodLiveryTexture(paint.bodyColor, liveryAccentHex, vinylStyle),
      metalness: 0.72,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    disposableMats.push(hoodMat);
    const hoodDecalGeo = new THREE.PlaneGeometry(1.54, 1.18);
    hoodDecalGeo.rotateX(-Math.PI / 2);
    disposableGeos.push(hoodDecalGeo);
    const hoodDecal = new THREE.Mesh(hoodDecalGeo, hoodMat);
    hoodDecal.position.set(0, 0.855, 1.46);
    hoodDecal.rotation.x = 0.225;
    chassisGroup.add(hoodDecal);

    const sideLeftMat = new THREE.MeshPhysicalMaterial({
      map: getSideLiveryTexture(paint.bodyColor, liveryAccentHex, false, vinylStyle),
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const sideRightMat = new THREE.MeshPhysicalMaterial({
      map: getSideLiveryTexture(paint.bodyColor, liveryAccentHex, true, vinylStyle),
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    disposableMats.push(sideLeftMat, sideRightMat);

    const sideDecalGeo = new THREE.PlaneGeometry(2.36, 0.44);
    disposableGeos.push(sideDecalGeo);

    const leftDoor = new THREE.Mesh(sideDecalGeo, sideLeftMat);
    leftDoor.position.set(0.99, 0.56, -0.05);
    leftDoor.rotation.y = Math.PI / 2;

    const rightDoor = new THREE.Mesh(sideDecalGeo, sideRightMat);
    rightDoor.position.set(-0.99, 0.56, -0.05);
    rightDoor.rotation.y = -Math.PI / 2;

    chassisGroup.add(leftDoor, rightDoor);
  }

  // 4. Aerodynamic Cockpit Canopy + Visible Interior (Racing Seats, Steering Wheel, Console)
  if (!ghost) {
    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.75,
      metalness: 0.25,
    });
    const seatGeo = new THREE.BoxGeometry(0.38, 0.44, 0.36);
    const dashGeo = new THREE.BoxGeometry(1.18, 0.18, 0.28);
    const wheelRingGeo = new THREE.TorusGeometry(0.11, 0.018, 8, 18);
    disposableMats.push(interiorMat);
    disposableGeos.push(seatGeo, dashGeo, wheelRingGeo);

    for (const sx of [-0.34, 0.34]) {
      const seat = new THREE.Mesh(seatGeo, interiorMat);
      seat.position.set(sx, 0.94, -0.35);
      seat.rotation.x = -0.18;
      chassisGroup.add(seat);
    }
    const dashMesh = new THREE.Mesh(dashGeo, interiorMat);
    dashMesh.position.set(0, 0.93, 0.30);
    chassisGroup.add(dashMesh);

    const steeringWheel = new THREE.Mesh(wheelRingGeo, carbonMat);
    steeringWheel.position.set(0.32, 0.99, 0.15);
    steeringWheel.rotation.x = -0.35;
    chassisGroup.add(steeringWheel);
  }

  const cabinHeight = bodyStyle === 'sedan' ? 0.44 : 0.34;
  const cabinGeo = new THREE.BoxGeometry(1.42, cabinHeight, 1.76);
  disposableGeos.push(cabinGeo);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.set(
    0,
    bodyStyle === 'sedan' ? 1.18 : bodyStyle === 'muscle' ? 1.16 : 1.06,
    -0.22,
  );
  chassisGroup.add(cabinMesh);

  let taxiSignMaterial: THREE.MeshStandardMaterial | undefined;
  if (!ghost && isTaxi) {
    const roofBaseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.5,
    });
    taxiSignMaterial = new THREE.MeshStandardMaterial({
      map: getTaxiRoofSignTexture(),
      emissiveMap: getTaxiRoofSignTexture(),
      emissive: new THREE.Color('#10B981'),
      emissiveIntensity: 1.45,
      roughness: 0.25,
    });
    disposableMats.push(roofBaseMat, taxiSignMaterial);

    const roofBaseGeo = new THREE.BoxGeometry(0.68, 0.05, 0.26);
    const taxiDomeGeo = new THREE.BoxGeometry(0.62, 0.19, 0.22);
    disposableGeos.push(roofBaseGeo, taxiDomeGeo);

    const roofY = bodyStyle === 'sedan' ? 1.43 : 1.24;
    const roofBase = new THREE.Mesh(roofBaseGeo, roofBaseMat);
    roofBase.position.set(0, roofY, -0.18);
    const taxiDome = new THREE.Mesh(taxiDomeGeo, taxiSignMaterial);
    taxiDome.position.set(0, roofY + 0.11, -0.18);
    chassisGroup.add(roofBase, taxiDome);
  }

  if (!ghost) {
    const sunstripMat = new THREE.MeshStandardMaterial({
      map: isTaxi ? getTaxiSunstripTexture() : getWindshieldSunstripTexture(),
      roughness: 0.18,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    disposableMats.push(sunstripMat);
    const sunGeo = new THREE.PlaneGeometry(1.34, 0.18);
    disposableGeos.push(sunGeo);
    const sunstrip = new THREE.Mesh(sunGeo, sunstripMat);
    sunstrip.position.set(0, bodyStyle === 'sedan' ? 1.32 : 1.18, 0.54);
    sunstrip.rotation.x = -0.78;
    chassisGroup.add(sunstrip);
  }

  // 5. Carbon Front Aero Splitter + Racing Chin Lip + Corner Canards (BodyKit aware)
  if (bodyKit !== 'stock') {
    const splitterDepth = bodyKit === 'gt_aero' ? 0.62 : 0.48;
    const splitterGeo = new THREE.BoxGeometry(2.12, 0.055, splitterDepth);
    disposableGeos.push(splitterGeo);
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.21, 2.26 + (bodyKit === 'gt_aero' ? 0.06 : 0));
    splitter.castShadow = !ghost;
    chassisGroup.add(splitter);

    const lipTrimGeo = new THREE.BoxGeometry(2.14, 0.025, splitterDepth + 0.02);
    disposableGeos.push(lipTrimGeo);
    const lipTrim = new THREE.Mesh(lipTrimGeo, accentRedMat);
    lipTrim.position.set(0, 0.19, 2.27 + (bodyKit === 'gt_aero' ? 0.06 : 0));
    chassisGroup.add(lipTrim);

    if (bodyKit === 'widebody' || bodyKit === 'gt_aero') {
      const canardGeo = new THREE.BoxGeometry(0.16, 0.18, 0.26);
      disposableGeos.push(canardGeo);
      for (const cx of [-1.04, 1.04]) {
        const canard = new THREE.Mesh(canardGeo, carbonMat);
        canard.position.set(cx, 0.30, 2.16);
        chassisGroup.add(canard);
      }
    }
  }

  // 6. Hexagonal Mesh Grille + Twin Lower Air Intakes + Gold Crown Emblem + Front Plate
  const grilleGeo = new THREE.BoxGeometry(1.06, 0.22, 0.12);
  disposableGeos.push(grilleGeo);
  const grille = new THREE.Mesh(grilleGeo, grilleMat);
  grille.position.set(0, 0.40, 2.40);
  chassisGroup.add(grille);

  // Twin side lower air dams with crimson intake blades
  const intakeGeo = new THREE.BoxGeometry(0.42, 0.20, 0.12);
  const intakeBladeGeo = new THREE.BoxGeometry(0.44, 0.035, 0.14);
  disposableGeos.push(intakeGeo, intakeBladeGeo);
  for (const ix of [-0.74, 0.74]) {
    const dam = new THREE.Mesh(intakeGeo, grilleMat);
    dam.position.set(ix, 0.36, 2.36);
    dam.rotation.y = ix > 0 ? 0.16 : -0.16;
    const blade = new THREE.Mesh(intakeBladeGeo, accentRedMat);
    blade.position.set(ix, 0.44, 2.38);
    blade.rotation.y = ix > 0 ? 0.16 : -0.16;
    chassisGroup.add(dam, blade);
  }

  // 3D Metallic Gold Crown Grille Emblem
  if (!ghost) {
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.44, 2.47);
    const crownBaseGeo = new THREE.BoxGeometry(0.14, 0.04, 0.025);
    const crownSpikeGeo = new THREE.ConeGeometry(0.024, 0.075, 4);
    disposableGeos.push(crownBaseGeo, crownSpikeGeo);
    const crownBase = new THREE.Mesh(crownBaseGeo, goldEmblemMat);
    crownGroup.add(crownBase);
    for (const px of [-0.048, 0, 0.048]) {
      const spike = new THREE.Mesh(crownSpikeGeo, goldEmblemMat);
      spike.position.set(px, 0.045, 0);
      crownGroup.add(spike);
    }
    chassisGroup.add(crownGroup);

    // Front License Plate (Dhaka Metro plate in Taxi mode)
    const plateMat = new THREE.MeshStandardMaterial({
      map: isTaxi ? getTaxiPlateTexture() : getFrontPlateTexture(),
      roughness: 0.25,
      metalness: 0.3,
    });
    disposableMats.push(plateMat);
    const plateGeo = new THREE.BoxGeometry(0.46, 0.11, 0.025);
    disposableGeos.push(plateGeo);
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0.31, 2.47);
    chassisGroup.add(plate);
  }

  // 7. Side Skirts & Mirrors
  const skirtGeo = new THREE.BoxGeometry(0.16, 0.09, 2.28);
  const skirtTrimGeo = new THREE.BoxGeometry(0.17, 0.025, 2.28);
  disposableGeos.push(skirtGeo, skirtTrimGeo);
  for (const sx of [-0.99, 0.99]) {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(sx, 0.23, 0.02);
    chassisGroup.add(skirt);
    if (!isTaxi) {
      const trim = new THREE.Mesh(skirtTrimGeo, accentRedMat);
      trim.position.set(sx, 0.19, 0.02);
      chassisGroup.add(trim);
    }
  }

  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.075, 0.13);
  disposableGeos.push(mirrorGeo);
  const mirrorMat = isTaxi ? bodyMaterial : accentRedMat;
  const leftMirror = new THREE.Mesh(mirrorGeo, mirrorMat);
  leftMirror.position.set(1.02, 0.92, 0.58);
  const rightMirror = new THREE.Mesh(mirrorGeo, mirrorMat);
  rightMirror.position.set(-1.02, 0.92, 0.58);
  chassisGroup.add(leftMirror, rightMirror);

  // 8. Dual-Element Icy-Blue LED Headlights & Rear Tail Light Bar
  const headMainGeo = new THREE.BoxGeometry(0.44, 0.055, 0.14);
  const headSubGeo = new THREE.BoxGeometry(0.28, 0.035, 0.12);
  disposableGeos.push(headMainGeo, headSubGeo);

  const hlLeftMain = new THREE.Mesh(headMainGeo, headLightMat);
  hlLeftMain.position.set(0.68, 0.64, 2.33);
  hlLeftMain.rotation.y = 0.22;
  hlLeftMain.rotation.z = -0.10;

  const hlLeftSub = new THREE.Mesh(headSubGeo, headLightMat);
  hlLeftSub.position.set(0.74, 0.57, 2.31);
  hlLeftSub.rotation.y = 0.24;

  const hlRightMain = new THREE.Mesh(headMainGeo, headLightMat);
  hlRightMain.position.set(-0.68, 0.64, 2.33);
  hlRightMain.rotation.y = -0.22;
  hlRightMain.rotation.z = 0.10;

  const hlRightSub = new THREE.Mesh(headSubGeo, headLightMat);
  hlRightSub.position.set(-0.74, 0.57, 2.31);
  hlRightSub.rotation.y = -0.24;

  chassisGroup.add(hlLeftMain, hlLeftSub, hlRightMain, hlRightSub);

  // 8b & 9. Class-Specific Modern Rear Design (Taillights, Brake/Reverse/Signals, Sloped Glass, Plate, Diffuser, Exhausts)
  const rearPlateTexture = isTaxi ? getTaxiPlateTexture() : getRearDhakaPlateTexture();
  const { plateLightMaterial } = buildVehicleRearDesign({
    chassisGroup,
    bodyStyle,
    bodyKit,
    taillightStyle,
    exhaustStyle,
    weatherWear,
    isTaxi,
    ghost,
    bodyMaterial,
    carbonMat,
    grilleMat,
    goldEmblemMat,
    glassMat,
    exhaustMat,
    accentMat: accentRedMat,
    tailLightMaterial,
    brakeLightMaterial,
    reverseLightMaterial,
    leftSignalMaterial,
    rightSignalMaterial,
    rearPlateTexture,
    disposableGeos,
    disposableMats,
  });

  // 10. Rear Wing (hidden on Dhaka Taxi variant for clean street car appearance)
  const spoilerGroup = buildSpoilerMesh(effectiveSpoilerStyle, carbonMat, accentRedMat);
  chassisGroup.add(spoilerGroup);

  // 11. Nitro Exhaust Flame Cones
  const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 10);
  flameGeo.rotateX(-Math.PI / 2);
  disposableGeos.push(flameGeo);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposableMats.push(flameMat);

  const nitroFlames: THREE.Mesh[] = [];
  for (const fx of [-0.48, 0.48]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(fx, 0.28, -2.72);
    flame.visible = false;
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  // 12. Four Deep-Dish Forged Wheel Assemblies + Non-spinning Red Brake Calipers
  const wheelCoords = [
    { x: 0.93, y: 0.35, z: 1.42, front: true, left: true },
    { x: -0.93, y: 0.35, z: 1.42, front: true, left: false },
    { x: 0.95, y: 0.35, z: -1.38, front: false, left: true },
    { x: -0.95, y: 0.35, z: -1.38, front: false, left: false },
  ];

  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Group[] = [];
  const caliperGeo = new THREE.BoxGeometry(0.08, 0.17, 0.10);
  const wheelArchGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.34, 16, 1, false, 0, Math.PI);
  wheelArchGeo.rotateZ(Math.PI / 2);
  const strutGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.28, 8);
  const springCoilGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.16, 10);
  const wishboneGeo = new THREE.BoxGeometry(0.28, 0.032, 0.08);
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.92, side: THREE.DoubleSide });
  disposableMats.push(linerMat);
  disposableGeos.push(caliperGeo, wheelArchGeo, strutGeo, springCoilGeo, wishboneGeo);

  for (const wc of wheelCoords) {
    // Inner dark wheel-well liner + visible suspension coilover damper & wishbone arm
    const archLiner = new THREE.Mesh(wheelArchGeo, linerMat);
    archLiner.position.set(wc.x * 0.88, wc.y + 0.05, wc.z);
    chassisGroup.add(archLiner);

    if (!ghost) {
      const strut = new THREE.Mesh(strutGeo, rotorMat);
      strut.position.set(wc.x * 0.76, wc.y + 0.14, wc.z);
      strut.rotation.z = wc.left ? 0.14 : -0.14;
      const spring = new THREE.Mesh(springCoilGeo, accentRedMat);
      spring.position.set(wc.x * 0.76, wc.y + 0.13, wc.z);
      spring.rotation.z = wc.left ? 0.14 : -0.14;
      const wishbone = new THREE.Mesh(wishboneGeo, carbonMat);
      wishbone.position.set(wc.x * 0.68, wc.y - 0.03, wc.z);
      chassisGroup.add(strut, spring, wishbone);
    }

    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wc.y, wc.z);

    const wheel = buildWheelAssembly(
      paint.rimStyle,
      tireStyle,
      tireMat,
      rimMaterial,
      caliperMaterial,
      rotorMat,
      accentRedMat,
      sidewallMat,
      wc.left,
    );
    pivot.add(wheel);

    // Fixed brake caliper inside wheel hub (rotates with steering pivot, does not spin with tire)
    const caliper = new THREE.Mesh(caliperGeo, caliperMaterial);
    caliper.position.set(wc.left ? 0.08 : -0.08, 0.02, wc.front ? -0.14 : 0.14);
    pivot.add(caliper);

    root.add(pivot);
    wheelMeshes.push(wheel);
    if (wc.front) frontWheelPivots.push(pivot);
  }

  // 13. Grounded Soft Radial Contact Shadow Plane & Optional Neon Underglow
  let underGlowMesh: THREE.Mesh | null = null;
  if (!ghost) {
    const shadowPlaneGeo = new THREE.PlaneGeometry(2.9, 5.4);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    disposableGeos.push(shadowPlaneGeo);
    disposableMats.push(shadowPlaneMat);
    const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    contactShadow.position.set(0, 0.02, 0);
    root.add(contactShadow);

    if (neonColor && neonColor !== 'none') {
      const glowGeo = new THREE.PlaneGeometry(3.2, 5.6);
      glowGeo.rotateX(-Math.PI / 2);
      const glowMat = new THREE.MeshBasicMaterial({
        map: getNeonGlowTexture(),
        color: new THREE.Color(neonColor),
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      disposableGeos.push(glowGeo);
      disposableMats.push(glowMat);
      underGlowMesh = new THREE.Mesh(glowGeo, glowMat);
      underGlowMesh.position.set(0, 0.035, 0);
      root.add(underGlowMesh);
    }
  }

  const setLightingState = ({
    headlightsOn,
    braking,
    reversing,
    leftSignalOn,
    rightSignalOn,
    nightOrRain = false,
  }: VehicleLightingInput) => {
    const nightBoost = nightOrRain ? 1.35 : 1.0;
    headLightMat.emissiveIntensity = headlightsOn ? 4.4 * nightBoost : 0.35;
    tailLightMaterial.emissiveIntensity = (headlightsOn || nightOrRain ? 1.85 : 1.25) * nightBoost;
    brakeLightMaterial.emissiveIntensity = braking
      ? 5.2 * nightBoost
      : headlightsOn || nightOrRain
        ? 0.95
        : 0.35;
    reverseLightMaterial.emissiveIntensity = reversing ? 3.8 * nightBoost : 0.08;
    leftSignalMaterial.emissiveIntensity = leftSignalOn ? 4.5 * nightBoost : 0.08;
    rightSignalMaterial.emissiveIntensity = rightSignalOn ? 4.5 * nightBoost : 0.08;
    if (plateLightMaterial) {
      plateLightMaterial.emissiveIntensity = headlightsOn || nightOrRain ? 1.5 : 0.4;
    }
  };

  return {
    root,
    chassisGroup,
    frontWheelPivots,
    wheelMeshes,
    headLightMaterial: headLightMat,
    tailLightMaterial,
    brakeLightMaterial,
    reverseLightMaterial,
    leftSignalMaterial,
    rightSignalMaterial,
    plateLightMaterial,
    nitroFlames,
    underGlowMesh,
    bodyMaterial,
    caliperMaterial,
    rimMaterial,
    spoilerGroup,
    taxiSignMaterial,
    setLightingState,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
