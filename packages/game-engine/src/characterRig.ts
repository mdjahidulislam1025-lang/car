import * as THREE from 'three';
import type { CharacterMotionState } from '@street-racing/shared-types';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  animate: (
    motionState: CharacterMotionState,
    speedMs: number,
    elapsedSec: number,
    options?: { waving?: boolean },
  ) => void;
  dispose: () => void;
}

export function createCharacterRig(options?: {
  shirtColor?: string;
  pantsColor?: string;
  capColor?: string;
  skinColor?: string;
  isPassenger?: boolean;
}): CharacterRig {
  const shirtHex = options?.shirtColor ?? '#f59e0b';
  const pantsHex = options?.pantsColor ?? '#1e293b';
  const capHex = options?.capColor ?? (options?.isPassenger ? '#0f766e' : '#0f172a');
  const skinHex = options?.skinColor ?? '#d99b72';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65, metalness: 0.08 }),
  );
  const vestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: options?.isPassenger ? '#38bdf8' : '#111827',
      roughness: 0.55,
      metalness: 0.15,
    }),
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.78, metalness: 0.05 }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.7, metalness: 0.02 }),
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55, metalness: 0.1 }),
  );
  const capMat = trackMat(
    new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.5, metalness: 0.12 }),
  );
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.25, metalness: 0.6 }),
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Ground contact shadow
  const shadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.42, 16)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Pelvis & Torso
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.24)), pantsMat);
  pelvis.position.y = 0.84;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.52, 0.27)), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Jacket / Vest Accent
  const vest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.29)), vestMat);
  vest.position.y = 1.19;
  bodyGroup.add(vest);

  // Head + Cap + Sunglasses (character faces +Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.27, 0.26)), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const glasses = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.04)), visorMat);
  glasses.position.set(0, 0.03, 0.13);
  headGroup.add(glasses);

  const capCrown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.28)), capMat);
  capCrown.position.set(0, 0.14, 0);
  headGroup.add(capCrown);

  const capBrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.03, 0.14)), capMat);
  capBrim.position.set(0, 0.1, 0.16);
  headGroup.add(capBrim);

  // Arms
  const createArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.31, 1.38, 0);

    const upper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.38, 0.14)), shirtMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    pivot.add(upper);

    const hand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.11)), skinMat);
    hand.position.y = -0.42;
    pivot.add(hand);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftArmPivot = createArm(1);
  const rightArmPivot = createArm(-1);

  // Legs
  const createLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, 0.78, 0);

    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.66, 0.18)), pantsMat);
    leg.position.y = -0.33;
    leg.castShadow = true;
    pivot.add(leg);

    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.11, 0.26)), shoeMat);
    shoe.position.set(0, -0.71, 0.04);
    shoe.castShadow = true;
    pivot.add(shoe);

    bodyGroup.add(pivot);
    return pivot;
  };

  const leftLegPivot = createLeg(1);
  const rightLegPivot = createLeg(-1);

  let stridePhase = 0;

  const animate = (
    motionState: CharacterMotionState,
    speedMs: number,
    elapsedSec: number,
    animOpts?: { waving?: boolean },
  ) => {
    if (motionState === 'walk' || motionState === 'run') {
      const rate = motionState === 'run' ? 12.5 : 8.2;
      const amp = motionState === 'run' ? 0.78 : 0.48;
      stridePhase = elapsedSec * rate + speedMs * 0.05;
      const swing = Math.sin(stridePhase) * amp;

      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.85;
      rightArmPivot.rotation.x = swing * 0.85;
      rightArmPivot.rotation.z = -0.06;
      leftArmPivot.rotation.z = 0.06;

      bodyGroup.position.y = Math.abs(Math.cos(stridePhase)) * (motionState === 'run' ? 0.065 : 0.032);
      bodyGroup.rotation.x = motionState === 'run' ? 0.12 : 0.05;
      headGroup.rotation.y = Math.sin(elapsedSec * 1.4) * 0.05;
    } else {
      const breathe = Math.sin(elapsedSec * 2.4);
      leftLegPivot.rotation.x *= 0.82;
      rightLegPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.x *= 0.82;
      leftArmPivot.rotation.z = 0.07;

      if (animOpts?.waving) {
        rightArmPivot.rotation.x = -2.45 + Math.sin(elapsedSec * 7.5) * 0.25;
        rightArmPivot.rotation.z = -0.35 + Math.cos(elapsedSec * 7.5) * 0.22;
        headGroup.rotation.y = Math.sin(elapsedSec * 2.2) * 0.24;
      } else {
        rightArmPivot.rotation.x *= 0.82;
        rightArmPivot.rotation.z = -0.07;
        headGroup.rotation.y = Math.sin(elapsedSec * 0.9) * 0.14;
      }

      bodyGroup.position.y = breathe * 0.014;
      bodyGroup.rotation.x *= 0.82;
    }
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    animate,
    dispose,
  };
}
