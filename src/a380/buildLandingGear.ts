import * as THREE from 'three';
import { A380_SPECS } from './specs';

export interface LandingGearResult {
  group: THREE.Group;
  nosePivot: THREE.Group;
  bodyGearPortPivot: THREE.Group;
  bodyGearStarboardPivot: THREE.Group;
  wingGearPortPivot: THREE.Group;
  wingGearStarboardPivot: THREE.Group;
  gearDoors: THREE.Group[];
  taxiLightMesh: THREE.Mesh;
  allMaterials: THREE.Material[];
}

function tagPart(obj: THREE.Object3D, partId: string) {
  obj.traverse((child) => {
    child.userData.partId = partId;
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function createWheel(
  radius: number,
  width: number,
  rubberMat: THREE.Material,
  alloyMat: THREE.Material,
  brakeMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Tire cylinder with rounded beveled sidewalls using LatheGeometry
  const rInner = radius * 0.52;
  const hw = width * 0.5;
  const pts = [
    new THREE.Vector2(rInner, -hw * 0.85),
    new THREE.Vector2(radius * 0.78, -hw),
    new THREE.Vector2(radius * 0.96, -hw * 0.9),
    new THREE.Vector2(radius, -hw * 0.45),
    new THREE.Vector2(radius, hw * 0.45),
    new THREE.Vector2(radius * 0.96, hw * 0.9),
    new THREE.Vector2(radius * 0.78, hw),
    new THREE.Vector2(rInner, hw * 0.85),
  ];
  const tireGeo = new THREE.LatheGeometry(pts, 28);
  tireGeo.rotateZ(Math.PI / 2); // axle along X!
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  wheel.add(tire);

  // Forged aluminum rim hub
  const rimGeo = new THREE.CylinderGeometry(rInner * 1.02, rInner * 1.02, width * 0.86, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, alloyMat);
  wheel.add(rim);

  // Outer hubcap bolts & brake cooling vents
  const capGeo = new THREE.CylinderGeometry(rInner * 0.52, rInner * 0.56, width * 0.92, 16);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, brakeMat);
  wheel.add(cap);

  return wheel;
}

export function buildLandingGear(): LandingGearResult {
  const group = new THREE.Group();
  const allMaterials: THREE.Material[] = [];

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.88,
    metalness: 0.05,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xbac3ce,
    roughness: 0.28,
    metalness: 0.88,
  });
  const strutWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3e8ee,
    roughness: 0.36,
    metalness: 0.24,
    clearcoat: 0.4,
  });
  const chromeOleoMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4f8,
    roughness: 0.08,
    metalness: 0.98,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x3b424d,
    roughness: 0.58,
    metalness: 0.72,
  });
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0xcad2db,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.42,
    side: THREE.DoubleSide,
  });
  const taxiLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffeec2,
    emissiveIntensity: 3.0,
    roughness: 0.08,
  });
  allMaterials.push(rubberMat, alloyMat, strutWhiteMat, chromeOleoMat, brakeMat, doorMat, taxiLightMat);

  const gearDoors: THREE.Group[] = [];

  // 1. Nose Landing Gear (NLG) — 2 wheels, forward-retracting, grounded at y = 0.000
  const nR = A380_SPECS.noseWheelRadius; // 0.62 m
  const nW = A380_SPECS.noseWheelWidth; // 0.44 m
  const nAttachY = 3.25;
  const nosePivot = new THREE.Group();
  nosePivot.position.set(0, nAttachY, A380_SPECS.noseGearPos.z);

  const nStrutLen = nAttachY - nR; // 2.63 m -> axle at y = 0.62, tire bottom at y = 0.000!
  const nUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, nStrutLen * 0.64, 16), strutWhiteMat);
  nUpper.position.y = -nStrutLen * 0.32;
  nosePivot.add(nUpper);

  const nOleo = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, nStrutLen * 0.44, 16), chromeOleoMat);
  nOleo.position.y = -nStrutLen * 0.78;
  nosePivot.add(nOleo);

  // Diagonal forward drag brace
  const nBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10), strutWhiteMat);
  nBrace.position.set(0, -0.78, 0.62);
  nBrace.rotation.x = 0.64;
  nosePivot.add(nBrace);

  // Torque scissor links
  const scissorA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.12), strutWhiteMat);
  scissorA.position.set(0, -nStrutLen + 0.56, 0.24);
  scissorA.rotation.x = -0.55;
  const scissorB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.12), strutWhiteMat);
  scissorB.position.set(0, -nStrutLen + 0.28, 0.24);
  scissorB.rotation.x = 0.55;
  nosePivot.add(scissorA, scissorB);

  // Twin axle + 2 nose wheels
  const nAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.15, 14), alloyMat);
  nAxle.rotation.z = Math.PI / 2;
  nAxle.position.y = -nStrutLen;
  nosePivot.add(nAxle);

  [-0.44, 0.44].forEach((ox) => {
    const w = createWheel(nR, nW, rubberMat, alloyMat, brakeMat);
    w.position.set(ox, -nStrutLen, 0);
    nosePivot.add(w);
  });

  // Twin taxi/landing lights mounted on nose strut
  const taxiBar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.18), strutWhiteMat);
  taxiBar.position.set(0, -nStrutLen + 1.05, 0.22);
  nosePivot.add(taxiBar);
  const taxiLightMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.06), taxiLightMat);
  taxiLightMesh.position.set(0, -nStrutLen + 1.05, 0.32);
  nosePivot.add(taxiLightMesh);

  // Nose gear bay doors (hinged left & right)
  [-1, 1].forEach((side) => {
    const dPivot = new THREE.Group();
    dPivot.position.set(side * 0.72, nAttachY - 0.18, A380_SPECS.noseGearPos.z + 1.1);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 2.8), doorMat);
    door.position.set(side * 0.05, -0.45, 0);
    dPivot.add(door);
    gearDoors.push(dPivot);
    group.add(dPivot);
  });

  tagPart(nosePivot, 'nose_gear');
  group.add(nosePivot);

  // 2. Body Landing Gear (BLG) × 2 — 6-wheel bogie each (12 wheels total!), grounded at y = 0.000
  const mR = A380_SPECS.mainWheelRadius; // 0.70 m
  const mW = A380_SPECS.mainWheelWidth; // 0.54 m

  const buildBodyGear = (side: 1 | -1) => {
    const attachY = 3.2;
    const strutLen = attachY - mR; // 2.50 m -> axle at y = 0.70, bottom at y = 0.000!
    const pivot = new THREE.Group();
    pivot.position.set(side * A380_SPECS.bodyGearPos.x, attachY, A380_SPECS.bodyGearPos.z);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, strutLen * 0.62, 18), strutWhiteMat);
    upper.position.y = -strutLen * 0.31;
    pivot.add(upper);

    const oleo = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, strutLen * 0.45, 18), chromeOleoMat);
    oleo.position.y = -strutLen * 0.76;
    pivot.add(oleo);

    // Massive 6-wheel bogie truck beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 3.85), strutWhiteMat);
    beam.position.set(0, -strutLen + 0.08, 0);
    pivot.add(beam);

    // Heavy diagonal brace
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 2.2, 10), strutWhiteMat);
    brace.position.set(0, -0.92, -0.78);
    brace.rotation.x = -0.68;
    pivot.add(brace);

    // 3 axles × 2 wheels = 6 wheels per BLG!
    const axleZs = [1.65, 0.0, -1.65];
    axleZs.forEach((az) => {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.56, 14), alloyMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, -strutLen, az);
      pivot.add(axle);

      [-0.58, 0.58].forEach((ox) => {
        const w = createWheel(mR, mW, rubberMat, alloyMat, brakeMat);
        w.position.set(ox, -strutLen, az);
        pivot.add(w);
      });
    });

    // Side bay door
    const dPivot = new THREE.Group();
    dPivot.position.set(side * (A380_SPECS.bodyGearPos.x + 1.15), attachY - 0.15, A380_SPECS.bodyGearPos.z);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 4.4), doorMat);
    door.position.set(0, -0.5, 0);
    dPivot.add(door);
    gearDoors.push(dPivot);
    group.add(dPivot);

    tagPart(pivot, 'body_gear');
    group.add(pivot);
    return pivot;
  };

  const bodyGearPortPivot = buildBodyGear(-1);
  const bodyGearStarboardPivot = buildBodyGear(1);

  // 3. Wing Landing Gear (WLG) × 2 — 4-wheel bogie each (8 wheels total!), outer track 14.3 m exact!
  const buildWingGear = (side: 1 | -1) => {
    const attachY = 4.32;
    const strutLen = attachY - mR; // 3.62 m -> axle at y = 0.70, bottom at y = 0.000!
    const pivot = new THREE.Group();
    pivot.position.set(side * A380_SPECS.wingGearPos.x, attachY, A380_SPECS.wingGearPos.z);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, strutLen * 0.65, 18), strutWhiteMat);
    upper.position.y = -strutLen * 0.325;
    pivot.add(upper);

    const oleo = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, strutLen * 0.42, 18), chromeOleoMat);
    oleo.position.y = -strutLen * 0.79;
    pivot.add(oleo);

    // Side-stay retraction brace angled inward toward fuselage
    const sideStay = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.05, 10), strutWhiteMat);
    sideStay.position.set(-side * 0.85, -1.25, 0);
    sideStay.rotation.z = side * 0.62;
    pivot.add(sideStay);

    // 4-wheel bogie beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 2.25), strutWhiteMat);
    beam.position.set(0, -strutLen + 0.08, 0);
    pivot.add(beam);

    // 2 axles × 2 wheels = 4 wheels per WLG!
    [0.88, -0.88].forEach((az) => {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.56, 14), alloyMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, -strutLen, az);
      pivot.add(axle);

      [-0.58, 0.58].forEach((ox) => {
        const w = createWheel(mR, mW, rubberMat, alloyMat, brakeMat);
        w.position.set(ox, -strutLen, az);
        pivot.add(w);
      });
    });

    // Outer wing gear door
    const dPivot = new THREE.Group();
    dPivot.position.set(side * (A380_SPECS.wingGearPos.x + 0.92), attachY - 0.5, A380_SPECS.wingGearPos.z);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 3.1), doorMat);
    door.position.set(0, -0.62, 0);
    dPivot.add(door);
    gearDoors.push(dPivot);
    group.add(dPivot);

    tagPart(pivot, 'wing_gear');
    group.add(pivot);
    return pivot;
  };

  const wingGearPortPivot = buildWingGear(-1);
  const wingGearStarboardPivot = buildWingGear(1);

  return {
    group,
    nosePivot,
    bodyGearPortPivot,
    bodyGearStarboardPivot,
    wingGearPortPivot,
    wingGearStarboardPivot,
    gearDoors,
    taxiLightMesh,
    allMaterials,
  };
}
