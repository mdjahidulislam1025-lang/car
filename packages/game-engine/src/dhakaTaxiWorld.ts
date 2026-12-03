import * as THREE from 'three';
import { TrackSpline, clamp } from '@street-racing/physics';
import type { VehiclePhysicsState } from '@street-racing/shared-types';

export interface DhakaTrafficUnit {
  id: string;
  kind: 'cng' | 'bus' | 'sedan';
  progress: number;
  speedNorm: number; // progress units per second
  lateralOffset: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  mesh: THREE.Group;
  bumpCooldown: number;
}

export interface DhakaTaxiSceneHandle {
  group: THREE.Group;
  pickupGroup: THREE.Group;
  dropoffGroup: THREE.Group;
  wavingArm: THREE.Group;
  pickupRing: THREE.Mesh;
  dropoffRing: THREE.Mesh;
  trafficUnits: DhakaTrafficUnit[];
  setPickupPosition: (x: number, y: number, z: number, heading: number) => void;
  setDropoffPosition: (x: number, y: number, z: number) => void;
  update: (
    elapsedSec: number,
    dt: number,
    phase: 'to_pickup' | 'on_trip' | 'trip_complete',
    player: VehiclePhysicsState | undefined,
  ) => { trafficHitIntensity: number };
  dispose: () => void;
}

function buildCompactCng(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.42, metalness: 0.25 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  mats.push(greenMat, roofMat, glassMat, tireMat, tailMat, headMat);

  const bodyGeo = new THREE.BoxGeometry(1.36, 0.92, 2.35);
  const canopyGeo = new THREE.BoxGeometry(1.32, 0.72, 1.92);
  const glassGeo = new THREE.BoxGeometry(1.22, 0.42, 0.12);
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const lampGeo = new THREE.BoxGeometry(0.22, 0.12, 0.08);
  geos.push(bodyGeo, canopyGeo, glassGeo, wheelGeo, lampGeo);

  const body = new THREE.Mesh(bodyGeo, greenMat);
  body.position.y = 0.62;
  const canopy = new THREE.Mesh(canopyGeo, roofMat);
  canopy.position.set(0, 1.42, -0.08);
  const frontGlass = new THREE.Mesh(glassGeo, glassMat);
  frontGlass.position.set(0, 1.32, 0.96);

  const fWheel = new THREE.Mesh(wheelGeo, tireMat);
  fWheel.position.set(0, 0.24, 0.92);
  const rlWheel = new THREE.Mesh(wheelGeo, tireMat);
  rlWheel.position.set(-0.62, 0.24, -0.82);
  const rrWheel = new THREE.Mesh(wheelGeo, tireMat);
  rrWheel.position.set(0.62, 0.24, -0.82);

  const hl = new THREE.Mesh(lampGeo, headMat);
  hl.position.set(0, 0.68, 1.2);
  const tlL = new THREE.Mesh(lampGeo, tailMat);
  tlL.position.set(-0.46, 0.66, -1.2);
  const tlR = new THREE.Mesh(lampGeo, tailMat);
  tlR.position.set(0.46, 0.66, -1.2);

  g.add(body, canopy, frontGlass, fWheel, rlWheel, rrWheel, hl, tlL, tlR);
  return g;
}

function buildCompactDhakaBus(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.22 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  mats.push(redMat, stripeMat, winMat, tireMat, tailMat, headMat);

  const bodyGeo = new THREE.BoxGeometry(2.38, 2.35, 7.6);
  const stripeGeo = new THREE.BoxGeometry(2.42, 0.34, 7.64);
  const winGeo = new THREE.BoxGeometry(2.43, 0.78, 6.7);
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.28, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const lampGeo = new THREE.BoxGeometry(0.38, 0.18, 0.10);
  geos.push(bodyGeo, stripeGeo, winGeo, wheelGeo, lampGeo);

  const body = new THREE.Mesh(bodyGeo, redMat);
  body.position.y = 1.48;
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.y = 1.12;
  const winBand = new THREE.Mesh(winGeo, winMat);
  winBand.position.y = 1.96;

  for (const wx of [-1.08, 1.08]) {
    for (const wz of [-2.4, 2.4]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.44, wz);
      g.add(w);
    }
  }
  for (const lx of [-0.8, 0.8]) {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(lx, 0.72, 3.82);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(lx, 0.88, -3.82);
    g.add(hl, tl);
  }
  g.add(body, stripe, winBand);
  return g;
}

function buildCompactSedan(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  colorHex: number,
): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  mats.push(bodyMat, glassMat, tireMat, headMat, tailMat);

  const lowerGeo = new THREE.BoxGeometry(1.82, 0.62, 4.1);
  const cabinGeo = new THREE.BoxGeometry(1.52, 0.48, 2.05);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const lampGeo = new THREE.BoxGeometry(0.36, 0.12, 0.08);
  geos.push(lowerGeo, cabinGeo, wheelGeo, lampGeo);

  const lower = new THREE.Mesh(lowerGeo, bodyMat);
  lower.position.y = 0.56;
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.06, -0.15);

  for (const wx of [-0.84, 0.84]) {
    for (const wz of [-1.28, 1.28]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.32, wz);
      g.add(w);
    }
  }
  for (const lx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(lampGeo, headMat);
    hl.position.set(lx, 0.62, 2.07);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(lx, 0.66, -2.07);
    g.add(hl, tl);
  }
  g.add(lower, cabin);
  return g;
}

export function createDhakaTaxiScene(spline: TrackSpline): DhakaTaxiSceneHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // 1. Animated 3D Waiting Passenger + Pickup Beacon Ring
  const pickupGroup = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd99b72, roughness: 0.7 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.7 });
  mats.push(ringMat, beamMat, shirtMat, pantMat, skinMat, bagMat);

  const ringGeo = new THREE.RingGeometry(3.2, 4.1, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(1.1, 2.6, 18, 20, 1, true);
  beamGeo.translate(0, 9, 0);
  const legGeo = new THREE.BoxGeometry(0.18, 0.78, 0.2);
  const torsoGeo = new THREE.BoxGeometry(0.46, 0.62, 0.26);
  const headGeo = new THREE.SphereGeometry(0.18, 12, 12);
  const armGeo = new THREE.BoxGeometry(0.14, 0.56, 0.14);
  const bagGeo = new THREE.BoxGeometry(0.28, 0.44, 0.48);
  geos.push(ringGeo, beamGeo, legGeo, torsoGeo, headGeo, armGeo, bagGeo);

  const pickupRing = new THREE.Mesh(ringGeo, ringMat);
  pickupRing.position.y = 0.08;
  const pickupBeam = new THREE.Mesh(beamGeo, beamMat);

  const passengerMesh = new THREE.Group();
  passengerMesh.position.set(-2.4, 0, 0);

  const legL = new THREE.Mesh(legGeo, pantMat);
  legL.position.set(-0.12, 0.39, 0);
  const legR = new THREE.Mesh(legGeo, pantMat);
  legR.position.set(0.12, 0.39, 0);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 1.09, 0);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.62, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.32, 1.06, 0);

  const wavingArm = new THREE.Group();
  wavingArm.position.set(0.31, 1.34, 0);
  const waveArmMesh = new THREE.Mesh(armGeo, shirtMat);
  waveArmMesh.position.set(0, 0.22, 0);
  wavingArm.add(waveArmMesh);

  const suitcase = new THREE.Mesh(bagGeo, bagMat);
  suitcase.position.set(-0.55, 0.22, 0.1);

  passengerMesh.add(legL, legR, torso, head, leftArm, wavingArm, suitcase);
  pickupGroup.add(pickupRing, pickupBeam, passengerMesh);
  group.add(pickupGroup);

  // 2. Dropoff Target Beacon Group
  const dropoffGroup = new THREE.Group();
  const dropRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });
  const dropBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  mats.push(dropRingMat, dropBeamMat);

  const dropRingGeo = new THREE.RingGeometry(3.6, 4.7, 36);
  dropRingGeo.rotateX(-Math.PI / 2);
  const dropBeamGeo = new THREE.CylinderGeometry(1.4, 3.0, 22, 20, 1, true);
  dropBeamGeo.translate(0, 11, 0);
  geos.push(dropRingGeo, dropBeamGeo);

  const dropoffRing = new THREE.Mesh(dropRingGeo, dropRingMat);
  dropoffRing.position.y = 0.08;
  const dropBeam = new THREE.Mesh(dropBeamGeo, dropBeamMat);
  dropoffGroup.add(dropoffRing, dropBeam);
  dropoffGroup.visible = false;
  group.add(dropoffGroup);

  // 3. Live Dhaka Street Traffic Pool (6 gentle vehicles sharing outer lanes)
  const trafficSpecs: Array<{
    kind: DhakaTrafficUnit['kind'];
    progress: number;
    speedNorm: number;
    lateralOffset: number;
    color?: number;
  }> = [
    { kind: 'cng', progress: 0.08, speedNorm: 0.0085, lateralOffset: spline.roadWidth * 0.31 },
    { kind: 'sedan', progress: 0.23, speedNorm: 0.0115, lateralOffset: -spline.roadWidth * 0.28, color: 0xf8fafc },
    { kind: 'bus', progress: 0.41, speedNorm: 0.0075, lateralOffset: spline.roadWidth * 0.34 },
    { kind: 'cng', progress: 0.58, speedNorm: 0.0082, lateralOffset: -spline.roadWidth * 0.31 },
    { kind: 'sedan', progress: 0.74, speedNorm: 0.011, lateralOffset: spline.roadWidth * 0.28, color: 0x94a3b8 },
    { kind: 'sedan', progress: 0.89, speedNorm: 0.0105, lateralOffset: -spline.roadWidth * 0.26, color: 0x0284c7 },
  ];

  const trafficUnits: DhakaTrafficUnit[] = trafficSpecs.map((spec, idx) => {
    const mesh =
      spec.kind === 'cng'
        ? buildCompactCng(geos, mats)
        : spec.kind === 'bus'
          ? buildCompactDhakaBus(geos, mats)
          : buildCompactSedan(geos, mats, spec.color ?? 0xf8fafc);
    const s = spline.getSampleAtProgress(spec.progress);
    const x = s.x + s.rx * spec.lateralOffset;
    const z = s.z + s.rz * spec.lateralOffset;
    const heading = Math.atan2(s.tx, s.tz);
    mesh.position.set(x, s.y, z);
    mesh.rotation.y = heading;
    group.add(mesh);
    return {
      id: `dhaka_traffic_${idx}`,
      kind: spec.kind,
      progress: spec.progress,
      speedNorm: spec.speedNorm,
      lateralOffset: spec.lateralOffset,
      x,
      y: s.y,
      z,
      heading,
      mesh,
      bumpCooldown: 0,
    };
  });

  return {
    group,
    pickupGroup,
    dropoffGroup,
    wavingArm,
    pickupRing,
    dropoffRing,
    trafficUnits,
    setPickupPosition: (x, y, z, heading) => {
      pickupGroup.position.set(x, y, z);
      pickupGroup.rotation.y = heading;
    },
    setDropoffPosition: (x, y, z) => {
      dropoffGroup.position.set(x, y, z);
    },
    update: (elapsedSec, dt, phase, player) => {
      let trafficHitIntensity = 0;

      pickupGroup.visible = phase === 'to_pickup';
      dropoffGroup.visible = phase === 'on_trip';

      if (phase === 'to_pickup') {
        wavingArm.rotation.z = -0.35 + Math.sin(elapsedSec * 7.5) * 0.45;
        const pulse = 1 + Math.sin(elapsedSec * 4.5) * 0.08;
        pickupRing.scale.set(pulse, pulse, 1);
      } else if (phase === 'on_trip') {
        const pulse = 1 + Math.sin(elapsedSec * 5.0) * 0.09;
        dropoffRing.scale.set(pulse, pulse, 1);
      }

      for (const unit of trafficUnits) {
        if (unit.bumpCooldown > 0) {
          unit.bumpCooldown = Math.max(0, unit.bumpCooldown - dt);
        }

        // Slow down briefly if player is directly in front of this traffic vehicle
        let paceScale = 1;
        if (player) {
          const dx = player.x - unit.x;
          const dz = player.z - unit.z;
          const dist = Math.hypot(dx, dz);
          const forwardDot = dx * Math.sin(unit.heading) + dz * Math.cos(unit.heading);
          if (dist < 14 && forwardDot > 0) {
            paceScale = 0.25;
          }
        }

        unit.progress = (unit.progress + unit.speedNorm * paceScale * dt) % 1;
        const s = spline.getSampleAtProgress(unit.progress);
        unit.x = s.x + s.rx * unit.lateralOffset;
        unit.y = s.y;
        unit.z = s.z + s.rz * unit.lateralOffset;
        unit.heading = Math.atan2(s.tx, s.tz);

        unit.mesh.position.set(unit.x, unit.y, unit.z);
        unit.mesh.rotation.y = unit.heading;

        // Gentle player-traffic collision deflection
        if (player) {
          const minSep = unit.kind === 'bus' ? 3.5 : 2.6;
          const dx = player.x - unit.x;
          const dz = player.z - unit.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.01 && dist < minSep) {
            const nx = dx / dist;
            const nz = dz / dist;
            const push = minSep - dist + 0.12;
            player.x += nx * push;
            player.z += nz * push;
            const relDot = player.vx * nx + player.vz * nz;
            if (relDot < 0) {
              player.vx -= 1.3 * relDot * nx;
              player.vz -= 1.3 * relDot * nz;
              player.vx *= 0.78;
              player.vz *= 0.78;
            }
            if (unit.bumpCooldown <= 0) {
              unit.bumpCooldown = 0.8;
              trafficHitIntensity = Math.max(
                trafficHitIntensity,
                clamp(player.speedKmh / 90, 0.22, 0.9),
              );
            }
          }
        }
      }

      return { trafficHitIntensity };
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
