import * as THREE from 'three';
import { A380TextureSet } from './textures';
import {
  buildLoftedFuselageGeometry,
  buildLoftedWingGeometry,
  buildVerticalFinGeometry,
} from './geometryHelpers';

export interface FuselageAndTailResult {
  group: THREE.Group;
  fuselageMesh: THREE.Mesh;
  fuselageMaterial: THREE.MeshPhysicalMaterial;
  rudderPivot: THREE.Group;
  elevatorPortPivot: THREE.Group;
  elevatorStarboardPivot: THREE.Group;
  dorsalBeacon: THREE.Mesh;
  ventralBeacon: THREE.Mesh;
  tailNavLight: THREE.Mesh;
  tailStrobe: THREE.Mesh;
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

export function buildFuselageAndTail(
  textures: A380TextureSet,
  isSoftwareGl: boolean
): FuselageAndTailResult {
  const group = new THREE.Group();
  const allMaterials: THREE.Material[] = [];

  // 1. Primary Double-Deck Lofted Fuselage Hull
  const fuselageGeo = buildLoftedFuselageGeometry(96, 60);
  const fuselageMaterial = new THREE.MeshPhysicalMaterial({
    map: textures.fuselageMap,
    roughnessMap: textures.fuselageRoughness,
    emissive: new THREE.Color('#ffdca0'),
    emissiveMap: textures.fuselageEmissive,
    emissiveIntensity: 0.0, // boosted smoothly in dusk/night modes
    bumpMap: textures.fuselageBump,
    bumpScale: 0.018,
    roughness: 1.0, // multiplied by roughnessMap
    metalness: 0.08,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    transparent: false,
    opacity: 1.0,
    side: THREE.FrontSide,
  });
  allMaterials.push(fuselageMaterial);

  const fuselageMesh = new THREE.Mesh(fuselageGeo, fuselageMaterial);
  fuselageMesh.name = 'A380_Fuselage';
  tagPart(fuselageMesh, 'fuselage');
  group.add(fuselageMesh);

  // 2. Sculpted Wing-Body Belly Fairing (blends fuselage into wing box & MLG bays)
  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xcad2db,
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  allMaterials.push(bellyMat);

  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(-4.35, 0);
  fairingShape.quadraticCurveTo(-4.45, 1.85, -3.55, 2.55);
  fairingShape.lineTo(3.55, 2.55);
  fairingShape.quadraticCurveTo(4.45, 1.85, 4.35, 0);
  fairingShape.quadraticCurveTo(2.4, -0.35, 0, -0.38);
  fairingShape.quadraticCurveTo(-2.4, -0.35, -4.35, 0);

  const fairingGeo = new THREE.ExtrudeGeometry(fairingShape, {
    depth: 26.5,
    bevelEnabled: true,
    bevelThickness: 2.2,
    bevelSize: 0.55,
    bevelSegments: 5,
    curveSegments: 16,
  });
  fairingGeo.center();
  const fairingMesh = new THREE.Mesh(fairingGeo, bellyMat);
  fairingMesh.position.set(0, 3.65, 1.5);
  fairingMesh.scale.set(0.96, 0.92, 1.0);
  tagPart(fairingMesh, 'fuselage');
  group.add(fairingMesh);

  // 3. Cockpit 6-Pane Flat Windshield & Frame Mullions (iconic mid-deck A380 cockpit!)
  const cockpitGroup = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1b2d,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: isSoftwareGl ? 1.0 : 1.4,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.4,
  });
  allMaterials.push(glassMat, frameMat);

  // 6 angled flat panes wrapping around nose forehead between y = 6.95 and 8.20
  const paneConfigs = [
    // [x, y, z, w, h, rotY, rotX, rotZ]
    // Front pair
    { x: 0.62, y: 7.82, z: 31.98, w: 1.08, h: 0.88, ry: 0.28, rx: -0.60, rz: -0.05 },
    { x: -0.62, y: 7.82, z: 31.98, w: 1.08, h: 0.88, ry: -0.28, rx: -0.60, rz: 0.05 },
    // Mid diagonal pair
    { x: 1.56, y: 7.75, z: 31.42, w: 1.02, h: 0.84, ry: 0.86, rx: -0.44, rz: -0.14 },
    { x: -1.56, y: 7.75, z: 31.42, w: 1.02, h: 0.84, ry: -0.86, rx: -0.44, rz: 0.14 },
    // Side DV windows
    { x: 2.24, y: 7.68, z: 30.56, w: 0.98, h: 0.78, ry: 1.32, rx: -0.24, rz: -0.10 },
    { x: -2.24, y: 7.68, z: 30.56, w: 0.98, h: 0.78, ry: -1.32, rx: -0.24, rz: 0.10 },
  ];

  paneConfigs.forEach((p) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.14, p.h + 0.14, 0.16), frameMat);
    bezel.position.set(p.x, p.y, p.z);
    bezel.rotation.order = 'YXZ';
    bezel.rotation.set(p.rx, p.ry, p.rz);
    cockpitGroup.add(bezel);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, 0.19), glassMat);
    glass.position.set(p.x, p.y, p.z);
    glass.rotation.order = 'YXZ';
    glass.rotation.set(p.rx, p.ry, p.rz);
    cockpitGroup.add(glass);
  });

  // Subtle windshield wipers
  const wiperGeo = new THREE.BoxGeometry(0.03, 0.56, 0.03);
  const wL = new THREE.Mesh(wiperGeo, frameMat);
  wL.position.set(-0.54, 7.62, 32.02);
  wL.rotation.set(-0.62, -0.28, -0.35);
  const wR = new THREE.Mesh(wiperGeo, frameMat);
  wR.position.set(0.54, 7.62, 32.02);
  wR.rotation.set(-0.62, 0.28, 0.35);
  cockpitGroup.add(wL, wR);

  tagPart(cockpitGroup, 'cockpit');
  group.add(cockpitGroup);

  // 4. Exterior Antennas, SATCOM Hump, Pitot Tubes, AoA Vanes
  const whiteTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef2f6,
    roughness: 0.26,
    metalness: 0.1,
    clearcoat: 0.55,
  });
  const metalSensorMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.88,
  });
  allMaterials.push(whiteTrimMat, metalSensorMat);

  // SATCOM radome hump on upper deck crown
  const satcomGeo = new THREE.SphereGeometry(0.72, 24, 16);
  satcomGeo.scale(0.85, 0.42, 3.6);
  const satcom = new THREE.Mesh(satcomGeo, whiteTrimMat);
  satcom.position.set(0, 11.08, 13.5);
  group.add(satcom);

  // VHF Blade Antennas (dorsal + ventral)
  const makeBladeAntenna = (x: number, y: number, z: number, flip = false) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.45, 0);
    shape.lineTo(0.18, 0.48);
    shape.lineTo(-0.08, 0.48);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
    g.center();
    const m = new THREE.Mesh(g, whiteTrimMat);
    m.rotation.y = Math.PI / 2;
    if (flip) m.rotation.x = Math.PI;
    m.position.set(x, y, z);
    group.add(m);
  };
  makeBladeAntenna(0, 11.24, 4.2);
  makeBladeAntenna(0, 11.22, -7.8);
  makeBladeAntenna(0, 2.48, 11.5, true);
  makeBladeAntenna(0, 2.86, -15.8, true);

  // Pitot probes flanking nose
  [-1, 1].forEach((side) => {
    const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.34, 8), metalSensorMat);
    pitot.rotation.x = Math.PI / 2;
    pitot.position.set(side * 2.18, 5.45, 31.85);
    group.add(pitot);

    const pitot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.28, 8), metalSensorMat);
    pitot2.rotation.x = Math.PI / 2;
    pitot2.position.set(side * 2.42, 5.95, 31.15);
    group.add(pitot2);
  });

  // 5. APU Titanium Exhaust Tailcone (authentic heat-blued inconel!)
  const inconelMat = new THREE.MeshStandardMaterial({
    color: 0x6b6f78,
    roughness: 0.32,
    metalness: 0.92,
  });
  const darkHoleMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f14,
    roughness: 0.9,
    metalness: 0.2,
  });
  allMaterials.push(inconelMat, darkHoleMat);

  const apuCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.95, 24), inconelMat);
  apuCollar.rotation.x = Math.PI / 2;
  apuCollar.position.set(0, 8.59, -36.05);
  tagPart(apuCollar, 'fuselage');
  group.add(apuCollar);

  const apuBore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.3, 20), darkHoleMat);
  apuBore.rotation.x = Math.PI / 2;
  apuBore.position.set(0, 8.59, -36.44);
  group.add(apuBore);

  // 6. Vertical Stabilizer (height 24.09 m exact! Classic Lufthansa Crane Tail)
  const vStabMat = new THREE.MeshPhysicalMaterial({
    map: textures.tailMap,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
  });
  const vStabBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x081e46,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
  });
  allMaterials.push(vStabMat, vStabBlueMat);

  const vStabSections = [
    { y: 10.2, leZ: -12.6, teZ: -29.2, thickness: 0.11 }, // forward dorsal fillet root
    { y: 11.4, leZ: -17.2, teZ: -30.2, thickness: 0.115 },
    { y: 14.5, leZ: -20.8, teZ: -31.8, thickness: 0.105 },
    { y: 18.8, leZ: -25.4, teZ: -33.6, thickness: 0.095 },
    { y: 22.8, leZ: -29.6, teZ: -35.2, thickness: 0.085 },
    { y: 24.09, leZ: -31.0, teZ: -35.8, thickness: 0.072 }, // exact 24.09 m overall height!
  ];
  const vStabGeo = buildVerticalFinGeometry(vStabSections, 18);
  const vStabMesh = new THREE.Mesh(vStabGeo, vStabMat);
  vStabMesh.name = 'A380_VerticalStabilizer';
  tagPart(vStabMesh, 'vstab');
  group.add(vStabMesh);

  // Iconic A380 Tail Camera Pod sitting right on top of the vertical stabilizer!
  const tailCamPod = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), whiteTrimMat);
  tailCamPod.scale.set(0.85, 0.75, 2.2);
  tailCamPod.position.set(0, 24.16, -32.2);
  group.add(tailCamPod);

  // Articulated Upper/Lower Rudder Pivot Assembly
  const rudderPivot = new THREE.Group();
  rudderPivot.position.set(0, 17.2, -32.2);
  rudderPivot.rotation.x = 0.34; // aligned with swept rudder hinge line
  const rudderGeo = new THREE.BoxGeometry(0.24, 11.6, 2.05);
  const rudderMesh = new THREE.Mesh(rudderGeo, vStabBlueMat);
  rudderMesh.position.set(0, 0, -1.0);
  rudderPivot.add(rudderMesh);
  tagPart(rudderPivot, 'vstab');
  group.add(rudderPivot);

  // 7. Horizontal Stabilizers (span 30.40 m exact, swept back 36°, dihedral 7.5°)
  const hStabMat = new THREE.MeshPhysicalMaterial({
    map: textures.wingTopMap,
    bumpMap: textures.wingBumpMap,
    bumpScale: 0.015,
    roughness: 0.32,
    metalness: 0.16,
    clearcoat: 0.48,
    clearcoatRoughness: 0.25,
  });
  const hStabTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d7e0,
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: 0.42,
  });
  allMaterials.push(hStabMat, hStabTrimMat);

  const buildHStabSide = (side: 1 | -1) => {
    const hSections = [
      { spanX: 1.5, leZ: -22.2, teZ: -31.8, y: 8.65, thickness: 0.11, camber: -0.01, twistDeg: 0 },
      { spanX: 6.5, leZ: -25.8, teZ: -33.2, y: 9.30, thickness: 0.10, camber: -0.008, twistDeg: -0.5 },
      { spanX: 11.8, leZ: -29.8, teZ: -35.0, y: 10.02, thickness: 0.09, camber: -0.006, twistDeg: -1.0 },
      { spanX: 15.2, leZ: -32.4, teZ: -36.2, y: 10.46, thickness: 0.08, camber: 0.0, twistDeg: -1.5 },
    ];
    const hGeo = buildLoftedWingGeometry(hSections, side, 16);
    const hMesh = new THREE.Mesh(hGeo, hStabMat);
    tagPart(hMesh, 'hstab');
    group.add(hMesh);

    // Articulated Elevator Pivot
    const elevPivot = new THREE.Group();
    elevPivot.position.set(side * 8.4, 9.56, -33.6);
    elevPivot.rotation.order = 'ZYX';
    elevPivot.rotation.y = side * 0.34;
    elevPivot.rotation.z = side * 0.13;
    const elevGeo = new THREE.BoxGeometry(12.2, 0.22, 1.35);
    const elevMesh = new THREE.Mesh(elevGeo, hStabTrimMat);
    elevMesh.position.set(0, 0, -0.68);
    elevPivot.add(elevMesh);
    tagPart(elevPivot, 'hstab');
    group.add(elevPivot);
    return elevPivot;
  };

  const elevatorStarboardPivot = buildHStabSide(1);
  const elevatorPortPivot = buildHStabSide(-1);

  // 8. Dorsal & Ventral Red Anti-Collision Beacons + Tail White Nav/Strobe
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });
  const whiteNavMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fbff,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });
  const whiteStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe6f2ff,
    emissiveIntensity: 0.0,
    roughness: 0.1,
  });
  allMaterials.push(beaconMat, whiteNavMat, whiteStrobeMat);

  const dorsalBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), beaconMat.clone());
  dorsalBeacon.position.set(0, 11.16, 18.2);
  group.add(dorsalBeacon);

  const ventralBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), beaconMat.clone());
  ventralBeacon.position.set(0, 2.52, -0.5);
  group.add(ventralBeacon);

  const tailNavLight = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), whiteNavMat);
  tailNavLight.position.set(0, 8.62, -36.52);
  group.add(tailNavLight);

  const tailStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), whiteStrobeMat);
  tailStrobe.position.set(0, 8.78, -36.48);
  group.add(tailStrobe);

  return {
    group,
    fuselageMesh,
    fuselageMaterial,
    rudderPivot,
    elevatorPortPivot,
    elevatorStarboardPivot,
    dorsalBeacon,
    ventralBeacon,
    tailNavLight,
    tailStrobe,
    allMaterials,
  };
}
