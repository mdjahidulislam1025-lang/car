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
    color: 0xb8b2a6,
    roughness: 0.78,
    metalness: 0.06,
  });
  const marbleBandMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.48,
    metalness: 0.08,
  });
  const cutoutDarkMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0x1e293b : 0x0f172a,
    emissive: new THREE.Color(isNight ? 0xfbbf24 : 0x000000),
    emissiveIntensity: isNight ? 0.35 : 0,
    roughness: 0.4,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0e4d64,
    roughness: 0.14,
    metalness: 0.65,
  });
  mats.push(concreteMat, marbleBandMat, cutoutDarkMat, waterMat);

  // Crescent Lake reflecting water basin & stepped granite plaza
  const lakeGeo = new THREE.BoxGeometry(56, 0.35, 44);
  const plazaGeo = new THREE.BoxGeometry(42, 1.4, 34);
  const centralGeo = new THREE.CylinderGeometry(11.5, 12.2, 22, 8);
  const crownGeo = new THREE.CylinderGeometry(9.2, 9.6, 4.2, 8);
  const bandGeo = new THREE.CylinderGeometry(12.35, 12.35, 0.55, 8);
  const wingGeo = new THREE.BoxGeometry(10.5, 14.5, 10.5);
  const circleCutGeo = new THREE.CylinderGeometry(2.3, 2.3, 0.4, 16);
  circleCutGeo.rotateX(Math.PI / 2);
  const triCutGeo = new THREE.ConeGeometry(2.1, 3.8, 3);

  geos.push(lakeGeo, plazaGeo, centralGeo, crownGeo, bandGeo, wingGeo, circleCutGeo, triCutGeo);

  const lake = new THREE.Mesh(lakeGeo, waterMat);
  lake.position.set(0, 0.18, 0);
  const plaza = new THREE.Mesh(plazaGeo, concreteMat);
  plaza.position.set(0, 0.85, 0);
  const central = new THREE.Mesh(centralGeo, concreteMat);
  central.position.set(0, 12.4, 0);
  central.castShadow = true;
  central.receiveShadow = true;
  const crown = new THREE.Mesh(crownGeo, concreteMat);
  crown.position.set(0, 24.8, 0);
  root.add(lake, plaza, central, crown);

  // Signature white marble horizontal bands
  for (const by of [6.5, 12.5, 18.5, 22.8]) {
    const band = new THREE.Mesh(bandGeo, marbleBandMat);
    band.position.set(0, by, 0);
    root.add(band);
  }

  // 4 Outer octagonal/square towers with geometric circle & triangle openings
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const wx = Math.cos(angle) * 13.5;
    const wz = Math.sin(angle) * 13.5;
    const wing = new THREE.Mesh(wingGeo, concreteMat);
    wing.position.set(wx, 8.2, wz);
    wing.rotation.y = angle;
    wing.castShadow = true;
    root.add(wing);

    const cut = new THREE.Mesh(circleCutGeo, cutoutDarkMat);
    cut.position.set(wx + Math.cos(angle) * 5.2, 10.2, wz + Math.sin(angle) * 5.2);
    cut.rotation.y = -angle + Math.PI / 2;
    root.add(cut);

    const tri = new THREE.Mesh(triCutGeo, cutoutDarkMat);
    tri.position.set(wx + Math.cos(angle) * 5.2, 5.4, wz + Math.sin(angle) * 5.2);
    root.add(tri);
  }

  // Front ceremonial circular void facing road
  const frontCircle = new THREE.Mesh(circleCutGeo, cutoutDarkMat);
  frontCircle.scale.set(1.6, 1, 1.6);
  frontCircle.position.set(0, 15.2, 11.4);
  root.add(frontCircle);

  return root;
}

export function buildHatirjheelArchBridge(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  span = 46,
  isNight = false,
): THREE.Group {
  const root = new THREE.Group();

  const canalMat = new THREE.MeshStandardMaterial({
    color: 0x0b4f6c,
    roughness: 0.14,
    metalness: 0.72,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.65,
  });
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(isNight ? 0x38bdf8 : 0x0284c7),
    emissiveIntensity: isNight ? 0.85 : 0.25,
    roughness: 0.28,
    metalness: 0.45,
  });
  const glowStripMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xf59e0b : 0x38bdf8,
  });
  mats.push(canalMat, deckMat, archMat, glowStripMat);

  const waterGeo = new THREE.BoxGeometry(span * 0.85, 0.24, 24);
  const deckGeo = new THREE.BoxGeometry(span, 0.9, 8.4);
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-span * 0.44, 0.5, 0),
    new THREE.Vector3(-span * 0.24, 8.8, 0),
    new THREE.Vector3(0, 12.8, 0),
    new THREE.Vector3(span * 0.24, 8.8, 0),
    new THREE.Vector3(span * 0.44, 0.5, 0),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 24, 0.42, 8, false);
  const cableGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 6);
  const stripGeo = new THREE.BoxGeometry(span * 0.94, 0.22, 0.22);

  geos.push(waterGeo, deckGeo, archGeo, cableGeo, stripGeo);

  const water = new THREE.Mesh(waterGeo, canalMat);
  water.position.set(0, 0.12, 0);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, 2.1, 0);
  deck.castShadow = true;
  root.add(water, deck);

  for (const sideZ of [-3.7, 3.7]) {
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(0, 2.0, sideZ);
    const strip = new THREE.Mesh(stripGeo, glowStripMat);
    strip.position.set(0, 2.45, sideZ);
    root.add(arch, strip);

    for (const frac of [-0.3, -0.15, 0, 0.15, 0.3]) {
      const h = 11.8 * (1 - (frac / 0.44) * (frac / 0.44));
      const cable = new THREE.Mesh(cableGeo, archMat);
      cable.scale.set(1, Math.max(1.5, h), 1);
      cable.position.set(frac * span, 2.1 + Math.max(1.5, h) * 0.5, sideZ);
      root.add(cable);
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
    color: 0xe2e8f0,
    roughness: 0.65,
    metalness: 0.08,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.85,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.15,
    metalness: 0.55,
  });
  mats.push(concreteMat, brickMat, waterMat);

  const baseGeo = new THREE.BoxGeometry(26, 1.2, 22);
  const poolGeo = new THREE.BoxGeometry(18, 0.25, 10);
  geos.push(baseGeo, poolGeo);

  const base = new THREE.Mesh(baseGeo, brickMat);
  base.position.set(0, 0.6, 0);
  const pool = new THREE.Mesh(poolGeo, waterMat);
  pool.position.set(0, 1.25, 6.2);
  root.add(base, pool);

  // 7 Ascending Iconic Triangular Spire Fins (জাতীয় স্মৃতিসৌধ)
  const spireHeights = [8, 12.5, 17, 23, 17, 12.5, 8];
  const spireWidths = [15, 12.5, 10, 7.6, 10, 12.5, 15];
  for (let i = 0; i < 7; i++) {
    const h = spireHeights[i];
    const w = spireWidths[i];
    const spireGeo = new THREE.ConeGeometry(w * 0.5, h, 3);
    spireGeo.scale(1.0, 1.0, 0.18);
    geos.push(spireGeo);
    const fin = new THREE.Mesh(spireGeo, concreteMat);
    fin.position.set(0, 1.2 + h * 0.5, (i - 3) * 1.45);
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
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: new THREE.Color(isNight ? 0x0369a1 : 0x000000),
    emissiveIntensity: isNight ? 0.55 : 0,
    roughness: 0.12,
    metalness: 0.65,
  });
  const petalWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(isNight ? 0xe0f2fe : 0x000000),
    emissiveIntensity: isNight ? 0.3 : 0,
    roughness: 0.35,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
  mats.push(baseMat, waterMat, petalWhiteMat, stemMat);

  const ringGeo = new THREE.CylinderGeometry(10.5, 11.2, 1.1, 24);
  const waterGeo = new THREE.CylinderGeometry(9.6, 9.6, 1.18, 24);
  const coreGeo = new THREE.CylinderGeometry(1.4, 2.2, 4.8, 12);
  const petalGeo = new THREE.ConeGeometry(1.6, 5.2, 4);
  geos.push(ringGeo, waterGeo, coreGeo, petalGeo);

  const ring = new THREE.Mesh(ringGeo, baseMat);
  ring.position.y = 0.55;
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.position.y = 0.6;
  const core = new THREE.Mesh(coreGeo, stemMat);
  core.position.y = 3.1;
  root.add(ring, water, core);

  // Outer & Inner Shapla (Water Lily) Petals
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalWhiteMat);
    petal.position.set(Math.cos(a) * 3.1, 4.0, Math.sin(a) * 3.1);
    petal.rotation.z = -Math.cos(a) * 0.62;
    petal.rotation.x = Math.sin(a) * 0.62;
    root.add(petal);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const petal = new THREE.Mesh(petalGeo, petalWhiteMat);
    petal.scale.set(0.75, 0.88, 0.75);
    petal.position.set(Math.cos(a) * 1.7, 5.4, Math.sin(a) * 1.7);
    petal.rotation.z = -Math.cos(a) * 0.35;
    petal.rotation.x = Math.sin(a) * 0.35;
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
    color: 0x9f3a27,
    roughness: 0.82,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6b08c,
    roughness: 0.75,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.1,
  });
  const archVoidMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
  mats.push(terracottaMat, sandstoneMat, domeMat, archVoidMat);

  const wallGeo = new THREE.BoxGeometry(36, 9.5, 4.5);
  const gateGeo = new THREE.BoxGeometry(12, 13.5, 6.2);
  const bastionGeo = new THREE.CylinderGeometry(3.2, 3.6, 12.5, 10);
  const archGeo = new THREE.BoxGeometry(5.2, 7.6, 6.5);
  const domeGeo = new THREE.SphereGeometry(4.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const smallDomeGeo = new THREE.SphereGeometry(1.9, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  geos.push(wallGeo, gateGeo, bastionGeo, archGeo, domeGeo, smallDomeGeo);

  const wall = new THREE.Mesh(wallGeo, terracottaMat);
  wall.position.set(0, 4.75, 0);
  wall.castShadow = true;
  const gate = new THREE.Mesh(gateGeo, terracottaMat);
  gate.position.set(0, 6.75, 0);
  const arch = new THREE.Mesh(archGeo, archVoidMat);
  arch.position.set(0, 3.8, 0);
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.set(0, 13.4, 0);
  root.add(wall, gate, arch, dome);

  for (const bx of [-17.5, -6.2, 6.2, 17.5]) {
    const bastion = new THREE.Mesh(bastionGeo, sandstoneMat);
    bastion.position.set(bx, 6.25, 0.8);
    const topDome = new THREE.Mesh(smallDomeGeo, domeMat);
    topDome.position.set(bx, 12.5, 0.8);
    root.add(bastion, topDome);
  }

  return root;
}

export function buildAirportTerminalAndJet(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  isNight: boolean,
): THREE.Group {
  const root = new THREE.Group();
  const concourseMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: new THREE.Color(isNight ? 0x38bdf8 : 0x0284c7),
    emissiveIntensity: isNight ? 0.55 : 0.15,
    roughness: 0.18,
    metalness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.45,
  });
  const jetBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.45,
  });
  const bimanRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const bimanGreenMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35 });
  mats.push(concourseMat, roofMat, jetBodyMat, bimanRedMat, bimanGreenMat);

  // Terminal 3 Swept-Wing Glass Concourse
  const hallGeo = new THREE.BoxGeometry(58, 12, 20);
  const roofGeo = new THREE.BoxGeometry(66, 1.8, 25);
  const towerStemGeo = new THREE.CylinderGeometry(2.1, 3.2, 29, 12);
  const towerCabGeo = new THREE.CylinderGeometry(5.2, 3.4, 4.5, 12);
  geos.push(hallGeo, roofGeo, towerStemGeo, towerCabGeo);

  const hall = new THREE.Mesh(hallGeo, concourseMat);
  hall.position.set(0, 6, -6);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 12.8, -5.5);
  const atcStem = new THREE.Mesh(towerStemGeo, roofMat);
  atcStem.position.set(28, 14.5, -10);
  const atcCab = new THREE.Mesh(towerCabGeo, concourseMat);
  atcCab.position.set(28, 30.2, -10);
  root.add(hall, roof, atcStem, atcCab);

  // Parked Widebody Jetliner on Apron
  const fuseGeo = new THREE.CylinderGeometry(1.75, 1.75, 22, 12);
  fuseGeo.rotateZ(Math.PI / 2);
  const wingGeo = new THREE.BoxGeometry(4.2, 0.3, 21);
  const tailGeo = new THREE.BoxGeometry(3.4, 4.8, 0.35);
  geos.push(fuseGeo, wingGeo, tailGeo);

  const jet = new THREE.Group();
  jet.position.set(-10, 2.4, 12);
  const fuse = new THREE.Mesh(fuseGeo, jetBodyMat);
  const wings = new THREE.Mesh(wingGeo, roofMat);
  wings.position.set(-1, -0.35, 0);
  const tail = new THREE.Mesh(tailGeo, bimanRedMat);
  tail.position.set(-9.5, 2.9, 0);
  const tailStripe = new THREE.Mesh(tailGeo, bimanGreenMat);
  tailStripe.scale.set(0.65, 0.65, 1.05);
  tailStripe.position.set(-9.3, 2.5, 0);
  jet.add(fuse, wings, tail, tailStripe);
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
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45 });
  const pitchMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 });
  const floodMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xfef9c3 : 0xf8fafc,
  });
  mats.push(bowlMat, fasciaMat, pitchMat, poleMat, floodMat);

  const bowlGeo = new THREE.CylinderGeometry(28, 31, 13, 24, 1, true);
  const trimGeo = new THREE.TorusGeometry(28.2, 0.8, 8, 24);
  trimGeo.rotateX(Math.PI / 2);
  const fieldGeo = new THREE.CircleGeometry(26, 24);
  fieldGeo.rotateX(-Math.PI / 2);
  const towerGeo = new THREE.CylinderGeometry(0.65, 0.95, 28, 8);
  const lightHeadGeo = new THREE.BoxGeometry(6.8, 3.2, 1.0);
  geos.push(bowlGeo, trimGeo, fieldGeo, towerGeo, lightHeadGeo);

  const bowl = new THREE.Mesh(bowlGeo, bowlMat);
  bowl.position.y = 6.5;
  const trim = new THREE.Mesh(trimGeo, fasciaMat);
  trim.position.y = 13.0;
  const field = new THREE.Mesh(fieldGeo, pitchMat);
  field.position.y = 0.2;
  root.add(bowl, trim, field);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tx = Math.cos(a) * 29.5;
    const tz = Math.sin(a) * 29.5;
    const tower = new THREE.Mesh(towerGeo, poleMat);
    tower.position.set(tx, 14, tz);
    const head = new THREE.Mesh(lightHeadGeo, floodMat);
    head.position.set(tx, 28.2, tz);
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
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 });
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  mats.push(marbleMat, baseMat, sunMat);

  const altarGeo = new THREE.BoxGeometry(18, 1.2, 11);
  const colGeo = new THREE.BoxGeometry(0.85, 11, 0.85);
  const sunGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.3, 24);
  sunGeo.rotateX(Math.PI / 2);
  geos.push(altarGeo, colGeo, sunGeo);

  const altar = new THREE.Mesh(altarGeo, baseMat);
  altar.position.y = 0.6;
  const sun = new THREE.Mesh(sunGeo, sunMat);
  sun.position.set(0, 5.4, -1.6);
  root.add(altar, sun);

  for (const [cx, hScale] of [
    [-5.8, 0.74],
    [-3.0, 0.88],
    [0, 1.06],
    [3.0, 0.88],
    [5.8, 0.74],
  ]) {
    const col = new THREE.Mesh(colGeo, marbleMat);
    col.scale.set(1, hScale, 1);
    col.position.set(cx, 1.2 + 5.5 * hScale, 0);
    root.add(col);
  }

  return root;
}
