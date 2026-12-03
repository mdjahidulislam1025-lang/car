import * as THREE from 'three';
import type {
  BodyKitStyle,
  ExhaustStyle,
  TaillightStyle,
  VehicleBodyStyle,
} from '@street-racing/shared-types';

let cachedRearDefrosterTex: THREE.CanvasTexture | null = null;
const cachedWeatherWearMap = new Map<number, THREE.CanvasTexture>();

export function getRearDefrosterTexture(): THREE.CanvasTexture {
  if (cachedRearDefrosterTex) return cachedRearDefrosterTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 1.5;
  for (let y = 18; y <= 110; y += 12) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(244, y);
    ctx.stroke();
  }
  // Vertical bus bars
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(14, 114);
  ctx.moveTo(242, 14);
  ctx.lineTo(242, 114);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRearDefrosterTex = tex;
  return tex;
}

export function getWeatherWearTexture(wearPct: number): THREE.CanvasTexture {
  const bucket = Math.min(100, Math.max(0, Math.round(wearPct / 25) * 25));
  const existing = cachedWeatherWearMap.get(bucket);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  if (bucket > 0) {
    const alphaScale = (bucket / 100) * 0.48;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(68, 60, 52, 0)');
    grad.addColorStop(0.55, `rgba(68, 60, 52, ${alphaScale * 0.45})`);
    grad.addColorStop(1, `rgba(54, 47, 40, ${alphaScale})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    const specks = Math.round((bucket / 100) * 260);
    for (let i = 0; i < specks; i++) {
      const sx = (i * 73 + 17) % 256;
      const sy = 56 + ((i * 41 + 9) % 70);
      const r = 0.8 + (i % 3) * 0.6;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(120, 110, 96, ${alphaScale * 0.9})`
          : `rgba(42, 37, 32, ${alphaScale * 0.85})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedWeatherWearMap.set(bucket, tex);
  return tex;
}

export interface RearBuildOptions {
  chassisGroup: THREE.Group;
  bodyStyle: VehicleBodyStyle;
  bodyKit: BodyKitStyle;
  taillightStyle: TaillightStyle;
  exhaustStyle: ExhaustStyle;
  weatherWear: number;
  isTaxi: boolean;
  ghost: boolean;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  carbonMat: THREE.MeshStandardMaterial;
  grilleMat: THREE.MeshStandardMaterial;
  goldEmblemMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  exhaustMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshPhysicalMaterial;
  tailLightMaterial: THREE.MeshStandardMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  reverseLightMaterial: THREE.MeshStandardMaterial;
  leftSignalMaterial: THREE.MeshStandardMaterial;
  rightSignalMaterial: THREE.MeshStandardMaterial;
  rearPlateTexture: THREE.CanvasTexture;
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
}

export function buildVehicleRearDesign(opts: RearBuildOptions): {
  plateLightMaterial?: THREE.MeshStandardMaterial;
} {
  const {
    chassisGroup,
    bodyStyle,
    bodyKit,
    taillightStyle,
    exhaustStyle,
    weatherWear,
    isTaxi,
    ghost,
    carbonMat,
    grilleMat,
    goldEmblemMat,
    exhaustMat,
    accentMat,
    tailLightMaterial,
    brakeLightMaterial,
    reverseLightMaterial,
    leftSignalMaterial,
    rightSignalMaterial,
    rearPlateTexture,
    disposableGeos,
    disposableMats,
  } = opts;

  const isLowBody =
    bodyStyle === 'supercar' ||
    bodyStyle === 'hypercar' ||
    bodyStyle === 'racing' ||
    bodyStyle === 'electric';
  const rearZ =
    bodyStyle === 'hypercar' || bodyStyle === 'racing'
      ? -2.33
      : bodyStyle === 'supercar' || bodyStyle === 'electric'
        ? -2.29
        : -2.26;
  const tailY =
    bodyStyle === 'sedan'
      ? 0.78
      : bodyStyle === 'muscle'
        ? 0.76
        : isLowBody
          ? 0.70
          : 0.74;

  // Tail housing frame tint based on TaillightStyle
  const bezelHex =
    taillightStyle === 'clear_euro'
      ? 0xcbd5e1
      : taillightStyle === 'smoked'
        ? 0x05070c
        : 0x0b0f17;
  const bezelMat = new THREE.MeshStandardMaterial({
    color: bezelHex,
    metalness: taillightStyle === 'clear_euro' ? 0.72 : 0.45,
    roughness: taillightStyle === 'clear_euro' ? 0.14 : 0.24,
    transparent: ghost,
    opacity: ghost ? 0.35 : 1.0,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: new THREE.Color('#7F1D1D'),
    emissiveIntensity: 0.38,
    roughness: 0.18,
    metalness: 0.3,
  });
  const boreMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.92,
    metalness: 0.15,
  });
  const tiBurnMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    metalness: 0.94,
    roughness: 0.16,
    emissive: new THREE.Color('#1D4ED8'),
    emissiveIntensity: 0.28,
  });
  const sensorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.4,
  });
  disposableMats.push(bezelMat, reflectorMat, boreMat, tiBurnMat, sensorMat);

  // 1. Sloped Rear Windshield + Defroster Grid + High-Mount 3rd Brake Light (CHMSL)
  if (!ghost) {
    const rearGlassH = bodyStyle === 'sedan' ? 0.62 : 0.56;
    const rearGlassY = bodyStyle === 'sedan' ? 1.18 : isLowBody ? 1.01 : 1.09;
    const rearGlassZ = bodyStyle === 'sedan' ? -1.18 : -1.24;
    const rearGlassTilt = bodyStyle === 'sedan' ? 0.84 : 1.06;

    const defrosterMat = new THREE.MeshPhysicalMaterial({
      map: getRearDefrosterTexture(),
      color: 0x090d16,
      transparent: true,
      opacity: 0.66,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    disposableMats.push(defrosterMat);

    const rearGlassGeo = new THREE.PlaneGeometry(1.32, rearGlassH);
    disposableGeos.push(rearGlassGeo);
    const rearGlass = new THREE.Mesh(rearGlassGeo, defrosterMat);
    rearGlass.position.set(0, rearGlassY, rearGlassZ);
    rearGlass.rotation.x = rearGlassTilt;
    chassisGroup.add(rearGlass);

    // 3rd High-Mount Center Brake Light (CHMSL)
    const chmslHousingGeo = new THREE.BoxGeometry(0.42, 0.032, 0.06);
    const chmslLensGeo = new THREE.BoxGeometry(0.36, 0.020, 0.04);
    disposableGeos.push(chmslHousingGeo, chmslLensGeo);
    const chmslY = bodyStyle === 'sedan' ? 1.38 : isLowBody ? 1.12 : 1.23;
    const chmslZ = bodyStyle === 'sedan' ? -0.94 : -0.98;
    const chmslHousing = new THREE.Mesh(chmslHousingGeo, bezelMat);
    chmslHousing.position.set(0, chmslY, chmslZ);
    const chmslLens = new THREE.Mesh(chmslLensGeo, brakeLightMaterial);
    chmslLens.position.set(0, chmslY, chmslZ - 0.02);
    chassisGroup.add(chmslHousing, chmslLens);
  }

  // 2. Sculpted Trunk Seam Trim & Boot Garnish + Emblem
  const trunkLipGeo = new THREE.BoxGeometry(1.48, 0.022, 0.04);
  const rearBadgeGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.03, 16);
  rearBadgeGeo.rotateX(Math.PI / 2);
  disposableGeos.push(trunkLipGeo, rearBadgeGeo);

  const trunkTrim = new THREE.Mesh(trunkLipGeo, bodyStyle === 'sedan' ? exhaustMat : carbonMat);
  trunkTrim.position.set(0, tailY + 0.11, rearZ - 0.02);
  chassisGroup.add(trunkTrim);

  const rearBadge = new THREE.Mesh(rearBadgeGeo, goldEmblemMat);
  rearBadge.position.set(0, tailY + 0.03, rearZ - 0.04);
  chassisGroup.add(rearBadge);

  // 3. Class-Specific Sculpted Taillight Assemblies (Housing + Signature LED + Brake + Reverse + Amber Signals)
  const bezelGeo = new THREE.BoxGeometry(0.68, 0.135, 0.075);
  const fullBarBezelGeo = new THREE.BoxGeometry(1.86, 0.125, 0.07);
  const ledMainGeo = new THREE.BoxGeometry(0.60, 0.036, 0.045);
  const ledDropGeo = new THREE.BoxGeometry(0.048, 0.095, 0.045);
  const brakeCoreGeo = new THREE.BoxGeometry(0.28, 0.045, 0.045);
  const reverseLensGeo = new THREE.BoxGeometry(0.18, 0.032, 0.045);
  const signalBarGeo = new THREE.BoxGeometry(0.19, 0.028, 0.045);
  const ringHaloGeo = new THREE.TorusGeometry(0.054, 0.013, 8, 18);
  const ringCoreGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.03, 14);
  ringCoreGeo.rotateX(Math.PI / 2);
  const hexMeshGeo = new THREE.BoxGeometry(1.76, 0.24, 0.06);

  disposableGeos.push(
    bezelGeo,
    fullBarBezelGeo,
    ledMainGeo,
    ledDropGeo,
    brakeCoreGeo,
    reverseLensGeo,
    signalBarGeo,
    ringHaloGeo,
    ringCoreGeo,
    hexMeshGeo,
  );

  // Center rear taillight style override or class signature
  const useGtRings =
    taillightStyle === 'gt_ring' ||
    ((bodyStyle === 'jdm' || bodyStyle === 'tuner') && taillightStyle === 'signature_led');

  if (bodyStyle === 'supercar' || bodyStyle === 'hypercar' || bodyStyle === 'racing') {
    // Full-width perforated hex rear fascia + twin razor blades + center F1 brake triangle
    const rearGrille = new THREE.Mesh(hexMeshGeo, grilleMat);
    rearGrille.position.set(0, tailY - 0.04, rearZ - 0.02);
    chassisGroup.add(rearGrille);
  }

  for (const side of [-1, 1] as const) {
    const sx = side * 0.61;
    const signalMat = side > 0 ? leftSignalMaterial : rightSignalMaterial;

    // Dark recessed taillight housing pocket
    const housing = new THREE.Mesh(bezelGeo, bezelMat);
    housing.position.set(sx, tailY, rearZ - 0.02);
    housing.rotation.y = side * -0.06;
    chassisGroup.add(housing);

    if (useGtRings) {
      // Iconic twin circular halo LED rings + inner glowing brake discs
      for (const ox of [-0.14, 0.06]) {
        const rx = sx + side * ox;
        const halo = new THREE.Mesh(ringHaloGeo, tailLightMaterial);
        halo.position.set(rx, tailY + 0.01, rearZ - 0.062);
        const core = new THREE.Mesh(ringCoreGeo, brakeLightMaterial);
        core.position.set(rx, tailY + 0.01, rearZ - 0.056);
        chassisGroup.add(halo, core);
      }
      const sig = new THREE.Mesh(signalBarGeo, signalMat);
      sig.position.set(sx + side * 0.21, tailY - 0.036, rearZ - 0.062);
      const rev = new THREE.Mesh(reverseLensGeo, reverseLightMaterial);
      rev.position.set(sx - side * 0.16, tailY - 0.036, rearZ - 0.062);
      chassisGroup.add(sig, rev);
    } else if (bodyStyle === 'muscle') {
      // Signature Tri-Bar vertical muscle car LED blades
      for (const barIdx of [-1, 0, 1]) {
        const bx = sx + barIdx * 0.13;
        const vBar = new THREE.Mesh(ledDropGeo, tailLightMaterial);
        vBar.scale.set(1.15, 1.15, 1.0);
        vBar.position.set(bx, tailY + 0.008, rearZ - 0.06);
        const vBrake = new THREE.Mesh(ledDropGeo, brakeLightMaterial);
        vBrake.scale.set(0.65, 0.72, 1.1);
        vBrake.position.set(bx, tailY + 0.008, rearZ - 0.064);
        chassisGroup.add(vBar, vBrake);
      }
      const sig = new THREE.Mesh(signalBarGeo, signalMat);
      sig.position.set(sx + side * 0.21, tailY - 0.052, rearZ - 0.06);
      const rev = new THREE.Mesh(reverseLensGeo, reverseLightMaterial);
      rev.position.set(sx - side * 0.16, tailY - 0.052, rearZ - 0.06);
      chassisGroup.add(sig, rev);
    } else if (bodyStyle === 'electric') {
      // Sleek cyber full-width LED signature blade + segmented corner fangs
      const fang = new THREE.Mesh(ledMainGeo, tailLightMaterial);
      fang.position.set(sx, tailY + 0.025, rearZ - 0.06);
      const brk = new THREE.Mesh(brakeCoreGeo, brakeLightMaterial);
      brk.position.set(sx + side * 0.08, tailY - 0.012, rearZ - 0.062);
      const sig = new THREE.Mesh(signalBarGeo, signalMat);
      sig.position.set(sx + side * 0.20, tailY - 0.042, rearZ - 0.062);
      const rev = new THREE.Mesh(reverseLensGeo, reverseLightMaterial);
      rev.position.set(sx - side * 0.15, tailY - 0.042, rearZ - 0.062);
      chassisGroup.add(fang, brk, sig, rev);
    } else if (bodyStyle === 'supercar' || bodyStyle === 'hypercar' || bodyStyle === 'racing') {
      // Aggressive twin-tier chevron / aerodynamic winglet LEDs
      const upperBlade = new THREE.Mesh(ledMainGeo, tailLightMaterial);
      upperBlade.position.set(sx, tailY + 0.028, rearZ - 0.06);
      upperBlade.rotation.z = side * 0.08;
      const lowerBrake = new THREE.Mesh(brakeCoreGeo, brakeLightMaterial);
      lowerBrake.position.set(sx, tailY - 0.014, rearZ - 0.062);
      const sig = new THREE.Mesh(signalBarGeo, signalMat);
      sig.position.set(sx + side * 0.20, tailY - 0.044, rearZ - 0.062);
      const rev = new THREE.Mesh(reverseLensGeo, reverseLightMaterial);
      rev.position.set(sx - side * 0.16, tailY - 0.044, rearZ - 0.062);
      chassisGroup.add(upperBlade, lowerBrake, sig, rev);
    } else {
      // Benchmark Modern Sedan (JAHID CAR) & Sports Coupe: C-bracket wrap-around LED blade + inner trunk strip
      const topBlade = new THREE.Mesh(ledMainGeo, tailLightMaterial);
      topBlade.position.set(sx, tailY + 0.034, rearZ - 0.058);
      const outerC = new THREE.Mesh(ledDropGeo, tailLightMaterial);
      outerC.position.set(sx + side * 0.275, tailY, rearZ - 0.058);
      const brakeBar = new THREE.Mesh(brakeCoreGeo, brakeLightMaterial);
      brakeBar.position.set(sx + side * 0.06, tailY - 0.004, rearZ - 0.061);
      const sigBar = new THREE.Mesh(signalBarGeo, signalMat);
      sigBar.position.set(sx + side * 0.16, tailY - 0.044, rearZ - 0.062);
      const revLens = new THREE.Mesh(reverseLensGeo, reverseLightMaterial);
      revLens.position.set(sx - side * 0.17, tailY - 0.044, rearZ - 0.062);
      chassisGroup.add(topBlade, outerC, brakeBar, sigBar, revLens);
    }
  }

  // Center connecting lightbar for Sedan (benchmark sleek strip) & Electric
  if (bodyStyle === 'sedan' || bodyStyle === 'electric' || bodyStyle === 'supercar') {
    const centerStripGeo = new THREE.BoxGeometry(0.64, 0.022, 0.032);
    disposableGeos.push(centerStripGeo);
    const centerStrip = new THREE.Mesh(
      centerStripGeo,
      bodyStyle === 'electric' ? brakeLightMaterial : tailLightMaterial,
    );
    centerStrip.position.set(0, tailY + (bodyStyle === 'sedan' ? 0.034 : 0.024), rearZ - 0.056);
    chassisGroup.add(centerStrip);
  }

  // 4. Recessed License Plate Pocket + Illuminated Plate Lamp + Crisp Plate Mesh
  let plateLightMaterial: THREE.MeshStandardMaterial | undefined;
  if (!ghost) {
    const pocketGeo = new THREE.BoxGeometry(0.62, 0.18, 0.04);
    const rearPlateGeo = new THREE.BoxGeometry(0.54, 0.135, 0.025);
    const plateLampGeo = new THREE.BoxGeometry(0.28, 0.018, 0.03);
    disposableGeos.push(pocketGeo, rearPlateGeo, plateLampGeo);

    const plateY = isLowBody ? 0.44 : 0.50;
    const pocket = new THREE.Mesh(pocketGeo, bezelMat);
    pocket.position.set(0, plateY, rearZ - 0.035);

    const rearPlateMat = new THREE.MeshStandardMaterial({
      map: rearPlateTexture,
      roughness: 0.22,
      metalness: 0.10,
    });
    plateLightMaterial = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: new THREE.Color('#FEF9C3'),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    disposableMats.push(rearPlateMat, plateLightMaterial);

    const rearPlate = new THREE.Mesh(rearPlateGeo, rearPlateMat);
    rearPlate.position.set(0, plateY - 0.005, rearZ - 0.055);
    const plateLamp = new THREE.Mesh(plateLampGeo, plateLightMaterial);
    plateLamp.position.set(0, plateY + 0.075, rearZ - 0.052);
    chassisGroup.add(pocket, rearPlate, plateLamp);
  }

  // 5. Rear Bumper Valance + 4 Parking Sensors + Side Reflectors + Weathering Wear Film
  const bumperShelfGeo = new THREE.BoxGeometry(1.94, 0.13, 0.12);
  const reflectorGeo = new THREE.BoxGeometry(0.24, 0.026, 0.035);
  const sensorGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10);
  sensorGeo.rotateX(Math.PI / 2);
  disposableGeos.push(bumperShelfGeo, reflectorGeo, sensorGeo);

  const bumperShelf = new THREE.Mesh(bumperShelfGeo, carbonMat);
  bumperShelf.position.set(0, 0.34, rearZ + 0.01);
  chassisGroup.add(bumperShelf);

  for (const sx of [-0.74, 0.74]) {
    const reflector = new THREE.Mesh(reflectorGeo, reflectorMat);
    reflector.position.set(sx, 0.40, rearZ - 0.045);
    chassisGroup.add(reflector);
  }

  for (const px of [-0.66, -0.26, 0.26, 0.66]) {
    const sensor = new THREE.Mesh(sensorGeo, sensorMat);
    sensor.position.set(px, 0.47, rearZ - 0.045);
    chassisGroup.add(sensor);
  }

  // Optional subtle dust/dirt wear overlay across lower rear bumper & side rockers
  if (!ghost && weatherWear > 4) {
    const wearMat = new THREE.MeshStandardMaterial({
      map: getWeatherWearTexture(weatherWear),
      transparent: true,
      roughness: 0.94,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    disposableMats.push(wearMat);
    const rearWearGeo = new THREE.PlaneGeometry(1.88, 0.36);
    const sideWearGeo = new THREE.PlaneGeometry(3.8, 0.26);
    disposableGeos.push(rearWearGeo, sideWearGeo);

    const rearWear = new THREE.Mesh(rearWearGeo, wearMat);
    rearWear.position.set(0, 0.40, rearZ - 0.062);
    rearWear.rotation.y = Math.PI;
    chassisGroup.add(rearWear);

    for (const side of [-1, 1] as const) {
      const sideWear = new THREE.Mesh(sideWearGeo, wearMat);
      sideWear.position.set(side * 0.995, 0.35, -0.04);
      sideWear.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      chassisGroup.add(sideWear);
    }
  }

  // 6. Sculpted Rear Diffuser + Vertical Aero Fins + Configurable Exhaust Tips
  const diffuserDepth = bodyKit === 'gt_aero' ? 0.40 : bodyKit === 'widebody' ? 0.34 : 0.26;
  const diffuserGeo = new THREE.BoxGeometry(1.82, 0.16, diffuserDepth);
  const finCount = bodyKit === 'gt_aero' || isLowBody ? 6 : bodyKit === 'stock' ? 3 : 4;
  const finGeo = new THREE.BoxGeometry(0.026, 0.15, diffuserDepth + 0.04);
  disposableGeos.push(diffuserGeo, finGeo);

  const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
  diffuser.position.set(0, 0.25, rearZ + 0.10);
  chassisGroup.add(diffuser);

  for (let i = 0; i < finCount; i++) {
    const t = finCount === 1 ? 0.5 : i / (finCount - 1);
    const fx = -0.34 + t * 0.68;
    const fin = new THREE.Mesh(finGeo, bodyKit === 'gt_aero' ? accentMat : carbonMat);
    fin.position.set(fx, 0.24, rearZ + 0.08);
    chassisGroup.add(fin);
  }

  if (bodyStyle === 'supercar' || bodyStyle === 'hypercar' || bodyStyle === 'racing') {
    // Center F1-style diffuser rain/brake lamp
    const f1Geo = new THREE.BoxGeometry(0.11, 0.08, 0.04);
    disposableGeos.push(f1Geo);
    const f1Lamp = new THREE.Mesh(f1Geo, brakeLightMaterial);
    f1Lamp.position.set(0, 0.25, rearZ - 0.04);
    chassisGroup.add(f1Lamp);
  }

  if (bodyStyle !== 'electric') {
    const tipMat = exhaustStyle === 'titanium_burn' ? tiBurnMat : exhaustMat;
    const outerPipeGeo = new THREE.CylinderGeometry(0.056, 0.060, 0.20, 16);
    outerPipeGeo.rotateX(Math.PI / 2);
    const innerBoreGeo = new THREE.CylinderGeometry(0.043, 0.043, 0.21, 14);
    innerBoreGeo.rotateX(Math.PI / 2);
    const rimRingGeo = new THREE.TorusGeometry(0.053, 0.008, 8, 18);
    disposableGeos.push(outerPipeGeo, innerBoreGeo, rimRingGeo);

    const pipePositions =
      exhaustStyle === 'center_gt'
        ? [-0.11, 0.11]
        : exhaustStyle === 'dual'
          ? [-0.56, 0.56]
          : [-0.60, -0.44, 0.44, 0.60];

    for (const ex of pipePositions) {
      const pipe = new THREE.Mesh(outerPipeGeo, tipMat);
      pipe.position.set(ex, 0.26, rearZ - 0.01);
      const bore = new THREE.Mesh(innerBoreGeo, boreMat);
      bore.position.set(ex, 0.26, rearZ - 0.014);
      const ring = new THREE.Mesh(rimRingGeo, exhaustStyle === 'titanium_burn' ? tiBurnMat : exhaustMat);
      ring.position.set(ex, 0.26, rearZ - 0.11);
      chassisGroup.add(pipe, bore, ring);
    }
  } else {
    // Sleek EV cyan diffuser lightbar & aero tray
    const evBarGeo = new THREE.BoxGeometry(1.36, 0.032, 0.05);
    disposableGeos.push(evBarGeo);
    const evMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color('#06B6D4'),
      emissiveIntensity: 1.8,
      roughness: 0.18,
    });
    disposableMats.push(evMat);
    const evBar = new THREE.Mesh(evBarGeo, evMat);
    evBar.position.set(0, 0.29, rearZ - 0.05);
    chassisGroup.add(evBar);
  }

  return { plateLightMaterial };
}
