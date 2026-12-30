import * as THREE from 'three';
import { sampleFuselageStation } from './geometryHelpers';

export interface InteriorCutawayResult {
  group: THREE.Group;
  allMaterials: THREE.Material[];
}

export function buildInteriorCutaway(): InteriorCutawayResult {
  const group = new THREE.Group();
  group.name = 'A380_DualDeckInterior';
  const allMaterials: THREE.Material[] = [];

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x3b495c,
    roughness: 0.78,
    metalness: 0.1,
  });
  const carpetMat = new THREE.MeshStandardMaterial({
    color: 0x162b4d, // Lufthansa navy cabin carpet
    roughness: 0.92,
    metalness: 0.02,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd4,
    roughness: 0.35,
    metalness: 0.75,
  });
  const economySeatMat = new THREE.MeshStandardMaterial({
    color: 0x2a456b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const businessSeatMat = new THREE.MeshStandardMaterial({
    color: 0x6b7c93,
    roughness: 0.72,
    metalness: 0.1,
  });
  const firstAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf4b800,
    roughness: 0.48,
    metalness: 0.25,
  });
  const cargoUldMat = new THREE.MeshStandardMaterial({
    color: 0xb0bac4,
    roughness: 0.32,
    metalness: 0.84,
  });
  const sparMat = new THREE.MeshStandardMaterial({
    color: 0x8f99a6,
    roughness: 0.38,
    metalness: 0.82,
  });
  const stairMat = new THREE.MeshStandardMaterial({
    color: 0xd9e0e6,
    roughness: 0.45,
    metalness: 0.2,
  });
  const screenGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  allMaterials.push(
    deckMat,
    carpetMat,
    ribMat,
    economySeatMat,
    businessSeatMat,
    firstAccentMat,
    cargoUldMat,
    sparMat,
    stairMat,
    screenGlowMat
  );

  // 1. Main Deck Floor Slab (y = 5.15 m, width 6.45 m, length 48.0 m)
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.22, 48.0), carpetMat);
  mainDeck.position.set(0, 5.15, 2.0);
  group.add(mainDeck);

  // 2. Upper Deck Floor Slab (y = 7.85 m, width 5.65 m, length 42.0 m)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.2, 42.0), carpetMat);
  upperDeck.position.set(0, 7.85, 0.6);
  group.add(upperDeck);

  // 3. Lower Cargo Hold Floor Slab (y = 3.05 m)
  const cargoDeck = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 38.0), deckMat);
  cargoDeck.position.set(0, 3.05, 1.5);
  group.add(cargoDeck);

  // 4. Center Wing Carry-Through Box & Spars
  const wingBox = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.15, 9.6), sparMat);
  wingBox.position.set(0, 4.15, 0.8);
  group.add(wingBox);

  // 5. Structural Fuselage Ring Frames (C-ribs spaced along constant barrel)
  const ribGeo = new THREE.TorusGeometry(3.45, 0.08, 6, 36);
  const ribStations: number[] = [];
  for (let z = -22; z <= 22; z += 3.2) ribStations.push(z);
  const ribInst = new THREE.InstancedMesh(ribGeo, ribMat, ribStations.length);
  const dummy = new THREE.Object3D();
  ribStations.forEach((z, idx) => {
    const st = sampleFuselageStation(z);
    const cy = 0.5 * (st.yTop + st.yBot);
    const ry = 0.5 * (st.yTop - st.yBot) - 0.18;
    const rx = st.halfWidth - 0.16;
    dummy.position.set(0, cy, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(rx / 3.45, ry / 3.45, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(idx, dummy.matrix);
  });
  ribInst.instanceMatrix.needsUpdate = true;
  ribInst.computeBoundingSphere();
  group.add(ribInst);

  // 6. Main Deck Economy 3-4-3 Seat Rows (InstancedMesh)
  const seatGeo = new THREE.BoxGeometry(0.46, 0.88, 0.52);
  const mainSeatXs = [-2.55, -2.04, -1.53, -0.78, -0.26, 0.26, 0.78, 1.53, 2.04, 2.55];
  const mainSeatZs: number[] = [];
  for (let z = -20; z <= 21; z += 1.05) {
    if (Math.abs(z - 13.8) < 1.2 || Math.abs(z - 1.5) < 1.2 || Math.abs(z + 10.8) < 1.2) continue;
    mainSeatZs.push(z);
  }
  const mainSeats = new THREE.InstancedMesh(
    seatGeo,
    economySeatMat,
    mainSeatXs.length * mainSeatZs.length
  );
  let si = 0;
  for (const z of mainSeatZs) {
    for (const x of mainSeatXs) {
      dummy.position.set(x, 5.7, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mainSeats.setMatrixAt(si++, dummy.matrix);
    }
  }
  mainSeats.instanceMatrix.needsUpdate = true;
  mainSeats.computeBoundingSphere();
  group.add(mainSeats);

  // 7. Upper Deck Business / First Class Suites (InstancedMesh)
  const bizGeo = new THREE.BoxGeometry(0.68, 0.94, 0.95);
  const bizXs = [-2.05, -1.25, -0.38, 0.38, 1.25, 2.05];
  const bizZs: number[] = [];
  for (let z = -17; z <= 18; z += 1.75) {
    if (Math.abs(z - 3.0) < 1.4 || Math.abs(z + 14.8) < 1.2) continue;
    bizZs.push(z);
  }
  const bizSeats = new THREE.InstancedMesh(bizGeo, businessSeatMat, bizXs.length * bizZs.length);
  let bi = 0;
  for (const z of bizZs) {
    for (const x of bizXs) {
      dummy.position.set(x, 8.42, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bizSeats.setMatrixAt(bi++, dummy.matrix);
    }
  }
  bizSeats.instanceMatrix.needsUpdate = true;
  bizSeats.computeBoundingSphere();
  group.add(bizSeats);

  // 8. Signature Sweeping Forward Grand Staircase (Main Deck -> Upper Deck)
  const stairGroup = new THREE.Group();
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.36), stairMat);
    tread.position.set(0, THREE.MathUtils.lerp(5.26, 7.82, t), THREE.MathUtils.lerp(24.6, 20.6, t));
    stairGroup.add(tread);
  }
  // Golden accent handrail
  const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.9, 8), firstAccentMat);
  railL.position.set(-0.75, 7.0, 22.6);
  railL.rotation.x = 0.99;
  const railR = railL.clone();
  railR.position.x = 0.75;
  stairGroup.add(railL, railR);
  group.add(stairGroup);

  // 9. Lower Deck Brushed-Aluminum LD3 Cargo Containers (Forward & Aft holds)
  const uldGeo = new THREE.BoxGeometry(1.55, 1.55, 1.5);
  const uldPositions: Array<[number, number]> = [];
  for (let z = 7.2; z <= 19.8; z += 1.9) {
    uldPositions.push([-0.92, z], [0.92, z]);
  }
  for (let z = -16.8; z <= -7.2; z += 1.9) {
    uldPositions.push([-0.92, z], [0.92, z]);
  }
  const uldInst = new THREE.InstancedMesh(uldGeo, cargoUldMat, uldPositions.length);
  uldPositions.forEach(([x, z], idx) => {
    dummy.position.set(x, 3.92, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    uldInst.setMatrixAt(idx, dummy.matrix);
  });
  uldInst.instanceMatrix.needsUpdate = true;
  uldInst.computeBoundingSphere();
  group.add(uldInst);

  // 10. Mid-Level Cockpit Flight Deck Interior (Glareshield, Pedestal, Dual Seats, 6 LCD Displays)
  const cockpitDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 4.2), deckMat);
  cockpitDeck.position.set(0, 6.28, 29.8);
  group.add(cockpitDeck);

  const glareshield = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.58, 0.95), deckMat);
  glareshield.position.set(0, 6.96, 31.1);
  group.add(glareshield);

  // Glowing PFD / ND / ECAM Glass Cockpit Displays
  for (let i = -2.5; i <= 2.5; i += 1) {
    const lcd = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.06), screenGlowMat);
    lcd.position.set(i * 0.44, 6.98, 30.6);
    group.add(lcd);
  }

  // Captain & First Officer seats
  [-0.85, 0.85].forEach((sx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.62), businessSeatMat);
    seat.position.set(sx, 6.88, 29.45);
    group.add(seat);
  });

  // Tag all interior meshes for clickable inspection
  group.traverse((c) => {
    c.userData.partId = 'interior';
  });

  return { group, allMaterials };
}
