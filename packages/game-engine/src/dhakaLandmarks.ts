import * as THREE from 'three';

/**
 * Shared procedural 3D architectural builders for authentic Dhaka City landmarks.
 * All geometries and materials created are registered in the caller's `geos` and `mats`
 * arrays for deterministic WebGL disposal when unloading a track or zone.
 */

export function buildJatiyaSangsadBhaban(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  isNight: boolean,
): THREE.Group {
  const root = new THREE.Group();

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xc2bcb0,
    roughness: 0.74,
    metalness: 0.08,
  });
  const concreteShadowMat = new THREE.MeshStandardMaterial({
    color: 0x918b7e,
    roughness: 0.82,
    metalness: 0.05,
  });
  const marbleBandMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.12,
  });
  const cutoutDarkMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e293b : 0x0f172a,
    emissive: new THREE.Color(isNight ? 0xfbbf24 : 0x000000),
    emissiveIntensity: isNight ? 0.55 : 0,
    roughness: 0.32,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b536b,
    roughness: 0.08,
    metalness: 0.58,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });
  const uplightMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xfde68a : 0xe2e8f0,
  });
  mats.push(concreteMat, concreteShadowMat, marbleBandMat, cutoutDarkMat, waterMat, uplightMat);

  // Crescent Lake reflecting water basin & stepped granite plaza
  const lakeGeo = new THREE.BoxGeometry(62, 0.35, 48);
  const lakeRimGeo = new THREE.BoxGeometry(63.4, 0.52, 49.4);
  const plazaGeo = new THREE.BoxGeometry(44, 1.5, 36);
  const stepsGeo = new THREE.BoxGeometry(22, 0.65, 6.5);
  const centralGeo = new THREE.CylinderGeometry(11.6, 12.4, 23, 8);
  const crownGeo = new THREE.CylinderGeometry(9.4, 9.8, 4.5, 8);
  const skylightCrownGeo = new THREE.CylinderGeometry(7.2, 8.6, 1.8, 8);
  const bandGeo = new THREE.CylinderGeometry(12.55, 12.55, 0.52, 8);
  const wingGeo = new THREE.BoxGeometry(10.8, 15.2, 10.8);
  const colonnadeFinGeo = new THREE.BoxGeometry(0.65, 14.5, 1.25);
  const circleCutGeo = new THREE.CylinderGeometry(2.35, 2.35, 0.45, 20);
  circleCutGeo.rotateX(Math.PI / 2);
  const circleTrimGeo = new THREE.TorusGeometry(2.38, 0.2, 8, 20);
  const triCutGeo = new THREE.ConeGeometry(2.15, 3.85, 3);
  const uplightGeo = new THREE.BoxGeometry(1.1, 0.16, 0.5);

  geos.push(
    lakeGeo,
    lakeRimGeo,
    plazaGeo,
    stepsGeo,
    centralGeo,
    crownGeo,
    skylightCrownGeo,
    bandGeo,
    wingGeo,
    colonnadeFinGeo,
    circleCutGeo,
    circleTrimGeo,
    triCutGeo,
    uplightGeo,
  );

  const lakeRim = new THREE.Mesh(lakeRimGeo, concreteShadowMat);
  lakeRim.position.set(0, 0.14, 0);
  const lake = new THREE.Mesh(lakeGeo, waterMat);
  lake.position.set(0, 0.24, 0);
  const plaza = new THREE.Mesh(plazaGeo, concreteMat);
  plaza.position.set(0, 0.9, 0);
  const steps = new THREE.Mesh(stepsGeo, marbleBandMat);
  steps.position.set(0, 0.6, 18.8);
  const central = new THREE.Mesh(centralGeo, concreteMat);
  central.position.set(0, 12.8, 0);
  central.castShadow = true;
  central.receiveShadow = true;
  const crown = new THREE.Mesh(crownGeo, concreteShadowMat);
  crown.position.set(0, 25.4, 0);
  const skylight = new THREE.Mesh(skylightCrownGeo, marbleBandMat);
  skylight.position.set(0, 28.1, 0);
  root.add(lakeRim, lake, plaza, steps, central, crown, skylight);

  // Signature crisp white marble horizontal bands along octagonal drum
  for (const by of [5.8, 10.4, 15.0, 19.6, 23.8]) {
    const band = new THREE.Mesh(bandGeo, marbleBandMat);
    band.position.set(0, by, 0);
    root.add(band);
  }

  // 4 Outer octagonal/square towers with vertical brutalist fins, geometric circle & triangle openings
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const wx = Math.cos(angle) * 13.8;
    const wz = Math.sin(angle) * 13.8;
    const wing = new THREE.Mesh(wingGeo, concreteMat);
    wing.position.set(wx, 8.6, wz);
    wing.rotation.y = angle;
    wing.castShadow = true;
    root.add(wing);

    for (const bandY of [5.2, 10.2, 15.4]) {
      const wingTrim = new THREE.Mesh(uplightGeo, marbleBandMat);
      wingTrim.scale.set(9.8, 1.8, 22);
      wingTrim.position.set(wx, bandY, wz);
      wingTrim.rotation.y = angle;
      root.add(wingTrim);
    }

    const cut = new THREE.Mesh(circleCutGeo, cutoutDarkMat);
    cut.position.set(wx + Math.cos(angle) * 5.35, 11.4, wz + Math.sin(angle) * 5.35);
    cut.rotation.y = -angle + Math.PI / 2;
    const trim = new THREE.Mesh(circleTrimGeo, marbleBandMat);
    trim.position.copy(cut.position);
    trim.rotation.copy(cut.rotation);
    root.add(cut, trim);

    const tri = new THREE.Mesh(triCutGeo, cutoutDarkMat);
    tri.position.set(wx + Math.cos(angle) * 5.35, 5.8, wz + Math.sin(angle) * 5.35);
    root.add(tri);

    if (isNight) {
      const glow = new THREE.Mesh(uplightGeo, uplightMat);
      glow.position.set(wx + Math.cos(angle) * 5.6, 1.8, wz + Math.sin(angle) * 5.6);
      glow.rotation.y = angle;
      root.add(glow);
    }
  }

  // Deep colonnade ribs & front ceremonial circular void facing road
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(colonnadeFinGeo, concreteShadowMat);
    fin.position.set(i * 3.1, 8.6, 11.4);
    root.add(fin);
  }
  const frontCircle = new THREE.Mesh(circleCutGeo, cutoutDarkMat);
  frontCircle.scale.set(1.75, 1, 1.75);
  frontCircle.position.set(0, 15.8, 11.65);
  const frontCircleTrim = new THREE.Mesh(circleTrimGeo, marbleBandMat);
  frontCircleTrim.scale.set(1.75, 1.75, 1);
  frontCircleTrim.position.set(0, 15.8, 11.75);
  root.add(frontCircle, frontCircleTrim);

  return root;
}

export function buildHatirjheelArchBridge(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  span = 46,
  isNight = false,
): THREE.Group {
  const root = new THREE.Group();

  const canalMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b4f6c,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.62,
    metalness: 0.18,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.72,
    metalness: 0.08,
  });
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(isNight ? 0x38bdf8 : 0x0284c7),
    emissiveIntensity: isNight ? 0.95 : 0.25,
    roughness: 0.24,
    metalness: 0.48,
  });
  const glowStripMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xf59e0b : 0x38bdf8,
  });
  const lampHeadMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xfef08a : 0xf8fafc,
  });
  mats.push(canalMat, deckMat, pierMat, archMat, glowStripMat, lampHeadMat);

  const waterGeo = new THREE.BoxGeometry(span * 0.92, 0.24, 26);
  const deckGeo = new THREE.BoxGeometry(span, 0.95, 8.8);
  const pierGeo = new THREE.BoxGeometry(2.4, 2.5, 9.2);
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.45, 0.5, 0),
    new THREE.Vector3(-span * 0.24, 9.2, 0),
    new THREE.Vector3(0, 13.4, 0),
    new THREE.Vector3(span * 0.24, 9.2, 0),
    new THREE.Vector3(span * 0.45, 0.5, 0),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 28, 0.46, 8, false);
  const crossBraceGeo = new THREE.CylinderGeometry(0.16, 0.16, 7.4, 6);
  crossBraceGeo.rotateX(Math.PI / 2);
  const cableGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6);
  const stripGeo = new THREE.BoxGeometry(span * 0.95, 0.22, 0.24);
  const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6);
  const lampBulbGeo = new THREE.BoxGeometry(0.45, 0.16, 0.35);

  geos.push(
    waterGeo,
    deckGeo,
    pierGeo,
    archGeo,
    crossBraceGeo,
    cableGeo,
    stripGeo,
    lampPoleGeo,
    lampBulbGeo,
  );

  const water = new THREE.Mesh(waterGeo, canalMat);
  water.position.set(0, 0.12, 0);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, 2.25, 0);
  deck.castShadow = true;
  root.add(water, deck);

  // Concrete piers & canal bank abutments
  for (const px of [-span * 0.43, -span * 0.18, span * 0.18, span * 0.43]) {
    const pier = new THREE.Mesh(pierGeo, pierMat);
    pier.position.set(px, 1.15, 0);
    root.add(pier);
  }

  // Overhead tie braces connecting twin arches
  for (const bx of [-span * 0.16, 0, span * 0.16]) {
    const h = 13.1 * (1 - (bx / (span * 0.45)) * (bx / (span * 0.45))) + 1.8;
    const brace = new THREE.Mesh(crossBraceGeo, archMat);
    brace.position.set(bx, h, 0);
    root.add(brace);
  }

  for (const sideZ of [-3.9, 3.9]) {
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, 2.1, sideZ);
    const strip = new THREE.Mesh(stripGeo, glowStripMat);
    strip.position.set(0, 2.55, sideZ);
    root.add(arch, strip);

    for (const frac of [-0.34, -0.22, -0.11, 0, 0.11, 0.22, 0.34]) {
      const h = 12.2 * (1 - (frac / 0.45) * (frac / 0.45));
      const cable = new THREE.Mesh(cableGeo, archMat);
      cable.scale.set(1, Math.max(1.5, h), 1);
      cable.position.set(frac * span, 2.2 + Math.max(1.5, h) * 0.5, sideZ);
      root.add(cable);
    }

    for (const lx of [-span * 0.32, 0, span * 0.32]) {
      const pole = new THREE.Mesh(lampPoleGeo, pierMat);
      pole.position.set(lx, 4.4, sideZ);
      const bulb = new THREE.Mesh(lampBulbGeo, lampHeadMat);
      bulb.position.set(lx, 6.2, sideZ * 0.86);
      root.add(pole, bulb);
    }
  }

  return root;
}

export function buildMartyrsMemorial(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const root = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe8edf4,
    roughness: 0.58,
    metalness: 0.1,
  });
  const concreteRibMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.65,
    metalness: 0.08,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.84,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f766e,
    roughness: 0.1,
    metalness: 0.55,
    clearcoat: 0.85,
  });
  mats.push(concreteMat, concreteRibMat, brickMat, waterMat);

  const plinthGeo = new THREE.BoxGeometry(30, 0.9, 25);
  const baseGeo = new THREE.BoxGeometry(25, 1.1, 20);
  const poolGeo = new THREE.BoxGeometry(20, 0.25, 11);
  const wallGeo = new THREE.BoxGeometry(22, 1.4, 0.7);
  geos.push(plinthGeo, baseGeo, poolGeo, wallGeo);

  const plinth = new THREE.Mesh(plinthGeo, brickMat);
  plinth.position.set(0, 0.45, 0);
  const base = new THREE.Mesh(baseGeo, concreteRibMat);
  base.position.set(0, 1.25, -1.2);
  const pool = new THREE.Mesh(poolGeo, waterMat);
  pool.position.set(0, 0.98, 6.8);
  const backWall = new THREE.Mesh(wallGeo, brickMat);
  backWall.position.set(0, 1.5, -10.5);
  root.add(plinth, base, pool, backWall);

  // 7 Ascending Iconic Triangular Spire Fins (জাতীয় স্মৃতিসৌধ)
  const spireHeights = [8.5, 13.0, 17.8, 24.2, 17.8, 13.0, 8.5];
  const spireWidths = [16.5, 13.5, 10.6, 8.0, 10.6, 13.5, 16.5];
  for (let i = 0; i < 7; i++) {
    const h = spireHeights[i];
    const w = spireWidths[i];
    const spireGeo = new THREE.ConeGeometry(w * 0.5, h, 3);
    spireGeo.scale(1.0, 1.0, 0.18);
    geos.push(spireGeo);
    const fin = new THREE.Mesh(spireGeo, i === 3 ? concreteMat : concreteRibMat);
    fin.position.set(0, 1.7 + h * 0.5, (i - 3) * 1.5 - 1.2);
    fin.castShadow = true;
    root.add(fin);
  }

  return root;
}

export function buildShaplaChattarMonument(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  isNight: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    emissive: new THREE.Color(isNight ? 0x0369a1 : 0x000000),
    emissiveIntensity: isNight ? 0.55 : 0,
    roughness: 0.08,
    metalness: 0.6,
    clearcoat: 0.9,
  });
  const petalWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(isNight ? 0xe0f2fe : 0x000000),
    emissiveIntensity: isNight ? 0.35 : 0,
    roughness: 0.32,
  });
  const goldStamenMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: new THREE.Color(isNight ? 0xf59e0b : 0x000000),
    emissiveIntensity: isNight ? 0.4 : 0,
    roughness: 0.25,
    metalness: 0.65,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
  mats.push(baseMat, rimMat, waterMat, petalWhiteMat, goldStamenMat, stemMat);

  const ringGeo = new THREE.CylinderGeometry(11.2, 12.0, 1.15, 28);
  const rimTorusGeo = new THREE.TorusGeometry(11.2, 0.32, 8, 28);
  rimTorusGeo.rotateX(Math.PI / 2);
  const waterGeo = new THREE.CylinderGeometry(10.3, 10.3, 1.24, 28);
  const fountainJetGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.2, 8);
  const coreGeo = new THREE.CylinderGeometry(1.5, 2.4, 4.9, 14);
  const stamenGeo = new THREE.SphereGeometry(1.45, 14, 10);
  const petalGeo = new THREE.ConeGeometry(1.7, 5.6, 4);
  const sepalGeo = new THREE.ConeGeometry(1.5, 4.2, 3);
  geos.push(ringGeo, rimTorusGeo, waterGeo, fountainJetGeo, coreGeo, stamenGeo, petalGeo, sepalGeo);

  const ring = new THREE.Mesh(ringGeo, baseMat);
  ring.position.y = 0.58;
  const rim = new THREE.Mesh(rimTorusGeo, rimMat);
  rim.position.y = 1.15;
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.62;
  const core = new THREE.Mesh(coreGeo, stemMat);
  core.position.y = 3.2;
  const stamen = new THREE.Mesh(stamenGeo, goldStamenMat);
  stamen.position.y = 6.2;
  stamen.scale.set(1, 0.72, 1);
  root.add(ring, rim, water, core, stamen);

  // Outer emerald sepals & dual tiers of glowing white Shapla petals
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sepal = new THREE.Mesh(sepalGeo, stemMat);
    sepal.position.set(Math.cos(a + 0.2) * 3.8, 2.6, Math.sin(a + 0.2) * 3.8);
    sepal.rotation.z = -Math.cos(a + 0.2) * 0.92;
    sepal.rotation.x = Math.sin(a + 0.2) * 0.92;
    root.add(sepal);

    const petal = new THREE.Mesh(petalGeo, petalWhiteMat);
    petal.position.set(Math.cos(a) * 3.3, 4.2, Math.sin(a) * 3.3);
    petal.rotation.z = -Math.cos(a) * 0.65;
    petal.rotation.x = Math.sin(a) * 0.65;
    root.add(petal);

    const jet = new THREE.Mesh(fountainJetGeo, waterMat);
    jet.position.set(Math.cos(a) * 6.8, 2.0, Math.sin(a) * 6.8);
    jet.rotation.z = Math.cos(a) * 0.35;
    jet.rotation.x = -Math.sin(a) * 0.35;
    root.add(jet);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const petal = new THREE.Mesh(petalGeo, petalWhiteMat);
    petal.scale.set(0.76, 0.92, 0.76);
    petal.position.set(Math.cos(a) * 1.85, 5.7, Math.sin(a) * 1.85);
    petal.rotation.z = -Math.cos(a) * 0.34;
    petal.rotation.x = Math.sin(a) * 0.34;
    root.add(petal);
  }

  return root;
}

export function buildLalbaghFortHeritage(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const root = new THREE.Group();
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xa03b28,
    roughness: 0.84,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xd9b38c,
    roughness: 0.76,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.32,
    metalness: 0.14,
  });
  const brassFinialMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.82,
  });
  const archVoidMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.86 });
  mats.push(terracottaMat, sandstoneMat, domeMat, brassFinialMat, archVoidMat, lawnMat);

  const lawnGeo = new THREE.BoxGeometry(42, 0.35, 22);
  const wallGeo = new THREE.BoxGeometry(38, 9.5, 4.5);
  const merlonGeo = new THREE.BoxGeometry(1.1, 1.35, 1.0);
  const gateGeo = new THREE.BoxGeometry(12.6, 14.0, 6.4);
  const bastionGeo = new THREE.CylinderGeometry(3.2, 3.6, 12.8, 12);
  const archGeo = new THREE.BoxGeometry(5.4, 7.6, 6.7);
  const archCrownGeo = new THREE.CylinderGeometry(2.7, 2.7, 6.7, 16);
  archCrownGeo.rotateX(Math.PI / 2);
  const domeGeo = new THREE.SphereGeometry(4.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const smallDomeGeo = new THREE.SphereGeometry(2.0, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const finialGeo = new THREE.ConeGeometry(0.32, 1.6, 8);
  const sideNicheGeo = new THREE.BoxGeometry(2.2, 3.8, 4.9);

  geos.push(
    lawnGeo,
    wallGeo,
    merlonGeo,
    gateGeo,
    bastionGeo,
    archGeo,
    archCrownGeo,
    domeGeo,
    smallDomeGeo,
    finialGeo,
    sideNicheGeo,
  );

  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.position.set(0, 0.18, 2.5);
  const wall = new THREE.Mesh(wallGeo, terracottaMat);
  wall.position.set(0, 4.75, 0);
  wall.castShadow = true;
  const gate = new THREE.Mesh(gateGeo, terracottaMat);
  gate.position.set(0, 7.0, 0);
  const arch = new THREE.Mesh(archGeo, archVoidMat);
  arch.position.set(0, 3.8, 0);
  const archTop = new THREE.Mesh(archCrownGeo, archVoidMat);
  archTop.position.set(0, 7.6, 0);
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.set(0, 13.9, 0);
  const finial = new THREE.Mesh(finialGeo, brassFinialMat);
  finial.position.set(0, 18.8, 0);
  root.add(lawn, wall, gate, arch, archTop, dome, finial);

  // Scalloped Mughal battlement merlons along parapet wall
  for (let mx = -17; mx <= 17; mx += 2.2) {
    if (Math.abs(mx) < 6.4) continue;
    const merlon = new THREE.Mesh(merlonGeo, sandstoneMat);
    merlon.position.set(mx, 10.1, 1.6);
    root.add(merlon);
  }
  // Recessed Mughal side niches
  for (const nx of [-12.2, -9.2, 9.2, 12.2]) {
    const niche = new THREE.Mesh(sideNicheGeo, archVoidMat);
    niche.position.set(nx, 4.8, 0.1);
    root.add(niche);
  }

  for (const bx of [-18.2, -6.4, 6.4, 18.2]) {
    const bastion = new THREE.Mesh(bastionGeo, sandstoneMat);
    bastion.position.set(bx, 6.4, 0.8);
    const topDome = new THREE.Mesh(smallDomeGeo, domeMat);
    topDome.position.set(bx, 12.8, 0.8);
    const sFin = new THREE.Mesh(finialGeo, brassFinialMat);
    sFin.scale.setScalar(0.65);
    sFin.position.set(bx, 15.1, 0.8);
    root.add(bastion, topDome, sFin);
  }

  return root;
}

export function buildAirportTerminalAndJet(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  isNight: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const concourseMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    emissive: new THREE.Color(isNight ? 0x38bdf8 : 0x0284c7),
    emissiveIntensity: isNight ? 0.68 : 0.18,
    roughness: 0.14,
    metalness: 0.84,
    clearcoat: 0.9,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.48,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const jetBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.48,
  });
  const bimanRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const bimanGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35 });
  const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.12, metalness: 0.9 });
  mats.push(concourseMat, roofMat, trussMat, jetBodyMat, bimanRedMat, bimanGreenMat, cockpitMat);

  // Terminal 3 Swept-Wing Glass Concourse + Arched Canopy Ribs + Jetways
  const hallGeo = new THREE.BoxGeometry(62, 12.5, 21);
  const roofGeo = new THREE.BoxGeometry(70, 1.9, 27);
  const roofRibGeo = new THREE.BoxGeometry(1.1, 2.8, 28);
  const jetBridgeGeo = new THREE.BoxGeometry(2.4, 2.2, 10);
  const towerStemGeo = new THREE.CylinderGeometry(2.2, 3.4, 30, 14);
  const towerCabGeo = new THREE.CylinderGeometry(5.5, 3.6, 4.8, 14);
  const radarGeo = new THREE.BoxGeometry(4.2, 0.8, 0.9);
  geos.push(hallGeo, roofGeo, roofRibGeo, jetBridgeGeo, towerStemGeo, towerCabGeo, radarGeo);

  const hall = new THREE.Mesh(hallGeo, concourseMat);
  hall.position.set(0, 6.25, -6);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 13.3, -5.5);
  for (let rx = -28; rx <= 28; rx += 14) {
    const rib = new THREE.Mesh(roofRibGeo, trussMat);
    rib.position.set(rx, 13.8, -5.5);
    root.add(rib);
  }
  for (const jx of [-20, 0, 18]) {
    const jBridge = new THREE.Mesh(jetBridgeGeo, roofMat);
    jBridge.position.set(jx, 4.8, 8.5);
    root.add(jBridge);
  }
  const atcStem = new THREE.Mesh(towerStemGeo, roofMat);
  atcStem.position.set(29, 15, -10);
  const atcCab = new THREE.Mesh(towerCabGeo, concourseMat);
  atcCab.position.set(29, 31.2, -10);
  const atcRadar = new THREE.Mesh(radarGeo, bimanRedMat);
  atcRadar.position.set(29, 34.4, -10);
  root.add(hall, roof, atcStem, atcCab, atcRadar);

  // Parked Widebody Jetliner with Nose Cone, Dual Wing Engines & Tail Stabilizers
  const fuseGeo = new THREE.CylinderGeometry(1.85, 1.85, 22, 14);
  fuseGeo.rotateZ(Math.PI / 2);
  const noseGeo = new THREE.ConeGeometry(1.85, 4.6, 14);
  noseGeo.rotateZ(-Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(4.6, 0.32, 23);
  const engineGeo = new THREE.CylinderGeometry(0.68, 0.62, 3.2, 12);
  engineGeo.rotateZ(Math.PI / 2);
  const tailGeo = new THREE.BoxGeometry(3.8, 5.2, 0.36);
  const hStabGeo = new THREE.BoxGeometry(2.2, 0.24, 8.2);
  geos.push(fuseGeo, noseGeo, wingGeo, engineGeo, tailGeo, hStabGeo);

  const jet = new THREE.Group();
  jet.position.set(-10, 2.5, 13.5);
  const fuse = new THREE.Mesh(fuseGeo, jetBodyMat);
  const nose = new THREE.Mesh(noseGeo, jetBodyMat);
  nose.position.set(13.3, 0, 0);
  const cockpit = new THREE.Mesh(noseGeo, cockpitMat);
  cockpit.scale.set(0.35, 0.42, 0.68);
  cockpit.position.set(12.2, 0.62, 0);
  const wings = new THREE.Mesh(wingGeo, roofMat);
  wings.position.set(-1, -0.35, 0);
  for (const ez of [-5.8, 5.8]) {
    const eng = new THREE.Mesh(engineGeo, trussMat);
    eng.position.set(0.8, -1.05, ez);
    jet.add(eng);
  }
  const tail = new THREE.Mesh(tailGeo, bimanRedMat);
  tail.position.set(-9.6, 3.1, 0);
  const tailStripe = new THREE.Mesh(tailGeo, bimanGreenMat);
  tailStripe.scale.set(0.65, 0.65, 1.08);
  tailStripe.position.set(-9.4, 2.6, 0);
  const hStab = new THREE.Mesh(hStabGeo, roofMat);
  hStab.position.set(-9.8, 0.4, 0);
  jet.add(fuse, nose, cockpit, wings, tail, tailStripe, hStab);
  root.add(jet);

  return root;
}

export function buildMirpurCricketStadium(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  isNight: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.42 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.35 });
  const pitchMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  const creaseMat = new THREE.MeshStandardMaterial({ color: 0xd6b08c, roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.28 });
  const floodMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xfef9c3 : 0xf8fafc,
  });
  mats.push(bowlMat, fasciaMat, canopyMat, pitchMat, creaseMat, poleMat, floodMat);

  const bowlGeo = new THREE.CylinderGeometry(28.5, 31.5, 13.5, 28, 1, true);
  const tierGeo = new THREE.TorusGeometry(27.0, 1.1, 8, 28);
  tierGeo.rotateX(Math.PI / 2);
  const trimGeo = new THREE.TorusGeometry(28.8, 0.9, 8, 28);
  trimGeo.rotateX(Math.PI / 2);
  const canopyRingGeo = new THREE.TorusGeometry(29.8, 1.8, 6, 28);
  canopyRingGeo.rotateX(Math.PI / 2);
  const fieldGeo = new THREE.CircleGeometry(26.5, 28);
  fieldGeo.rotateX(-Math.PI / 2);
  const pitchGeo = new THREE.BoxGeometry(3.2, 0.14, 14.5);
  const towerGeo = new THREE.CylinderGeometry(0.65, 1.0, 29, 8);
  const lightHeadGeo = new THREE.BoxGeometry(7.4, 3.4, 1.1);
  geos.push(bowlGeo, tierGeo, trimGeo, canopyRingGeo, fieldGeo, pitchGeo, towerGeo, lightHeadGeo);

  const bowl = new THREE.Mesh(bowlGeo, bowlMat);
  bowl.position.y = 6.75;
  const tier1 = new THREE.Mesh(tierGeo, fasciaMat);
  tier1.position.y = 4.2;
  const tier2 = new THREE.Mesh(tierGeo, bowlMat);
  tier2.position.y = 8.4;
  const trim = new THREE.Mesh(trimGeo, fasciaMat);
  trim.position.y = 13.2;
  const canopy = new THREE.Mesh(canopyRingGeo, canopyMat);
  canopy.position.y = 14.4;
  canopy.scale.set(1, 0.35, 1);
  const field = new THREE.Mesh(fieldGeo, pitchMat);
  field.position.y = 0.2;
  const wicket = new THREE.Mesh(pitchGeo, creaseMat);
  wicket.position.y = 0.25;
  root.add(bowl, tier1, tier2, trim, canopy, field, wicket);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tx = Math.cos(a) * 30.2;
    const tz = Math.sin(a) * 30.2;
    const tower = new THREE.Mesh(towerGeo, poleMat);
    tower.position.set(tx, 14.5, tz);
    const head = new THREE.Mesh(lightHeadGeo, floodMat);
    head.position.set(tx, 29.2, tz);
    head.rotation.y = -a + Math.PI / 2;
    root.add(tower, head);
  }

  return root;
}

export function buildShaheedMinarMonument(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
): THREE.Group {
  const root = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 });
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  mats.push(marbleMat, baseMat, stepMat, sunMat);

  const lowerStepGeo = new THREE.BoxGeometry(22, 0.65, 14.5);
  const altarGeo = new THREE.BoxGeometry(18.5, 1.15, 11.2);
  const colGeo = new THREE.BoxGeometry(0.82, 11.6, 0.82);
  const beamGeo = new THREE.BoxGeometry(4.4, 0.65, 0.78);
  const latticeBarGeo = new THREE.BoxGeometry(3.2, 0.18, 0.22);
  const sunGeo = new THREE.CylinderGeometry(3.35, 3.35, 0.32, 26);
  sunGeo.rotateX(Math.PI / 2);
  geos.push(lowerStepGeo, altarGeo, colGeo, beamGeo, latticeBarGeo, sunGeo);

  const lowerStep = new THREE.Mesh(lowerStepGeo, stepMat);
  lowerStep.position.y = 0.32;
  const altar = new THREE.Mesh(altarGeo, baseMat);
  altar.position.y = 1.15;
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(0, 6.2, -1.9);
  root.add(lowerStep, altar, sun);

  // Iconic forward-leaning central frame (twin shafts + arched/tilted top + lattice mullions)
  const centerGroup = new THREE.Group();
  centerGroup.position.set(0, 1.7, 0);
  for (const cx of [-1.45, 1.45]) {
    const shaft = new THREE.Mesh(colGeo, marbleMat);
    shaft.scale.set(1.05, 1.12, 1.05);
    shaft.position.set(cx, 6.4, 0);
    centerGroup.add(shaft);
  }
  // Forward-tilted upper crown frame of central Shaheed Minar
  const tiltedTop = new THREE.Group();
  tiltedTop.position.set(0, 12.6, 0);
  tiltedTop.rotation.x = 0.28;
  for (const cx of [-1.45, 1.45]) {
    const stub = new THREE.Mesh(colGeo, marbleMat);
    stub.scale.set(1.05, 0.24, 1.05);
    stub.position.set(cx, 1.35, 0);
    tiltedTop.add(stub);
  }
  const topHeader = new THREE.Mesh(beamGeo, marbleMat);
  topHeader.position.set(0, 2.65, 0);
  tiltedTop.add(topHeader);
  centerGroup.add(tiltedTop);

  for (let ly = 2.6; ly <= 11.4; ly += 1.75) {
    const bar = new THREE.Mesh(latticeBarGeo, marbleMat);
    bar.position.set(0, ly, 0);
    centerGroup.add(bar);
  }
  root.add(centerGroup);

  // Flanking paired mother/child marble column frames on left & right
  for (const sideSign of [-1, 1]) {
    const innerH = 0.88;
    const outerH = 0.72;
    const colA = new THREE.Mesh(colGeo, marbleMat);
    colA.scale.set(0.95, innerH, 0.95);
    colA.position.set(sideSign * 3.4, 1.7 + 5.8 * innerH, 0);
    const colB = new THREE.Mesh(colGeo, marbleMat);
    colB.scale.set(0.92, outerH, 0.92);
    colB.position.set(sideSign * 6.0, 1.7 + 5.8 * outerH, 0);
    const tie = new THREE.Mesh(beamGeo, marbleMat);
    tie.scale.set(0.7, 0.85, 0.95);
    tie.position.set(sideSign * 4.7, 1.7 + 10.1, 0);
    root.add(colA, colB, tie);
  }

  return root;
}
