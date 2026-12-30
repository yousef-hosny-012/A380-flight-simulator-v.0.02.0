import * as THREE from 'three';
import { A380_SPECS } from './specs';
import { A380TextureSet } from './textures';
import { buildLoftedWingGeometry, WingSectionSpec } from './geometryHelpers';

export interface EngineRig {
  group: THREE.Group;
  fanRotor: THREE.Group;
  reverserCowl: THREE.Mesh;
  cascadeRing: THREE.Mesh;
  baseReverserZ: number;
}

export interface WingControlRig {
  side: 1 | -1;
  wingPivot: THREE.Group;
  flaps: Array<{ pivot: THREE.Group; baseY: number; baseZ: number }>;
  slats: Array<{ pivot: THREE.Group; baseY: number; baseZ: number }>;
  spoilers: THREE.Group[];
  aileronPivot: THREE.Group;
  navLight: THREE.Mesh;
  strobeLight: THREE.Mesh;
  landingLight: THREE.Mesh;
}

export interface WingsAndEnginesResult {
  group: THREE.Group;
  wingPort: WingControlRig;
  wingStarboard: WingControlRig;
  engines: EngineRig[];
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

function buildTrent900Engine(
  textures: A380TextureSet,
  side: 1 | -1,
  pos: { x: number; y: number; z: number },
  wingBottomY: number,
  allMaterials: THREE.Material[]
): EngineRig {
  const group = new THREE.Group();
  group.position.set(pos.x * side, pos.y, pos.z);
  group.name = `Trent900_${side > 0 ? 'Stbd' : 'Port'}_${Math.round(pos.x)}`;

  const nacelleR = A380_SPECS.engineNacelleRadius; // 1.84 m outer radius
  const fanR = A380_SPECS.engineFanRadius; // 1.475 m fan radius (2.95 m dia)
  const L = A380_SPECS.engineLength; // 5.75 m total nacelle length

  // Shared PBR engine materials
  const cowlMat = new THREE.MeshPhysicalMaterial({
    map: textures.nacelleMap,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });
  const lipChromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf4,
    roughness: 0.13,
    metalness: 0.96,
    anisotropy: 0.6,
    clearcoat: 0.5,
  });
  const acousticDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1c2430,
    roughness: 0.78,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const titaniumBladeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b4450,
    roughness: 0.28,
    metalness: 0.88,
    anisotropy: 0.7,
  });
  const bladeEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    roughness: 0.18,
    metalness: 0.94,
  });
  const inconelExhaustMat = new THREE.MeshStandardMaterial({
    color: 0x5d616b,
    roughness: 0.3,
    metalness: 0.92,
  });
  const cascadeMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.62,
    metalness: 0.72,
  });
  const spinnerMat = new THREE.MeshStandardMaterial({
    map: textures.spinnerMap,
    roughness: 0.38,
    metalness: 0.2,
  });
  const pylonMat = new THREE.MeshPhysicalMaterial({
    color: 0xcad2db,
    roughness: 0.36,
    metalness: 0.18,
    clearcoat: 0.4,
  });
  allMaterials.push(
    cowlMat,
    lipChromeMat,
    acousticDarkMat,
    titaniumBladeMat,
    bladeEdgeMat,
    inconelExhaustMat,
    cascadeMat,
    spinnerMat,
    pylonMat
  );

  // 1. Forward Acoustic Nacelle Outer Shell (LatheGeometry along Y then rotated to Z)
  const fwdPts = [
    new THREE.Vector2(fanR, L * 0.44), // inner throat
    new THREE.Vector2(fanR + 0.1, L * 0.49), // inner lip curve
    new THREE.Vector2(fanR + 0.24, L * 0.50), // lip apex
    new THREE.Vector2(nacelleR - 0.08, L * 0.45),
    new THREE.Vector2(nacelleR, L * 0.22),
    new THREE.Vector2(nacelleR + 0.03, 0.2),
    new THREE.Vector2(nacelleR - 0.04, -0.05),
  ];
  const fwdCowlGeo = new THREE.LatheGeometry(fwdPts, 44);
  fwdCowlGeo.rotateX(Math.PI / 2);
  const fwdCowl = new THREE.Mesh(fwdCowlGeo, cowlMat);
  group.add(fwdCowl);

  // 2. Mirror-Chrome Brushed Titanium Leading Edge Intake Lip Ring
  const lipGeo = new THREE.TorusGeometry(fanR + 0.16, 0.175, 18, 48);
  const lipMesh = new THREE.Mesh(lipGeo, lipChromeMat);
  lipMesh.position.z = L * 0.455;
  group.add(lipMesh);

  // 3. Recessed Acoustic Inner Bypass Barrel
  const innerBarrelGeo = new THREE.CylinderGeometry(fanR + 0.01, fanR - 0.06, L * 0.58, 36, 1, true);
  innerBarrelGeo.rotateX(Math.PI / 2);
  const innerBarrel = new THREE.Mesh(innerBarrelGeo, acousticDarkMat);
  innerBarrel.position.z = L * 0.16;
  group.add(innerBarrel);

  // 4. Deployable Aft Thrust Reverser Cowl Sleeve
  const revPts = [
    new THREE.Vector2(nacelleR - 0.04, -0.05),
    new THREE.Vector2(nacelleR - 0.08, -L * 0.22),
    new THREE.Vector2(nacelleR - 0.26, -L * 0.44),
    new THREE.Vector2(nacelleR - 0.44, -L * 0.52),
    new THREE.Vector2(fanR - 0.22, -L * 0.52),
  ];
  const revGeo = new THREE.LatheGeometry(revPts, 44);
  revGeo.rotateX(Math.PI / 2);
  const reverserCowl = new THREE.Mesh(revGeo, cowlMat);
  group.add(reverserCowl);

  // Internal cascade vane blocker ring (exposed when thrust reversers deploy!)
  const cascadeGeo = new THREE.CylinderGeometry(nacelleR - 0.22, nacelleR - 0.26, 0.85, 32);
  cascadeGeo.rotateX(Math.PI / 2);
  const cascadeRing = new THREE.Mesh(cascadeGeo, cascadeMat);
  cascadeRing.position.z = -0.35;
  cascadeRing.visible = false;
  group.add(cascadeRing);

  // 5. Rotating 24-Blade Wide-Chord Titanium Fan + Archimedes Spiral Spinner
  const fanRotor = new THREE.Group();
  fanRotor.position.z = L * 0.28;

  const spinnerGeo = new THREE.ConeGeometry(0.46, 0.96, 32);
  spinnerGeo.rotateX(Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeo, spinnerMat);
  spinner.position.z = 0.5;
  fanRotor.add(spinner);

  const hubGeo = new THREE.CylinderGeometry(0.47, 0.5, 0.36, 28);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, titaniumBladeMat);
  fanRotor.add(hub);

  const bladeCount = 24;
  const bladeGeo = new THREE.BoxGeometry(0.28, fanR - 0.42, 0.04);
  bladeGeo.translate(0, (fanR - 0.42) * 0.5 + 0.41, 0);
  const edgeGeo = new THREE.BoxGeometry(0.055, fanR - 0.42, 0.046);
  edgeGeo.translate(0.115, (fanR - 0.42) * 0.5 + 0.41, 0);

  for (let i = 0; i < bladeCount; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / bladeCount) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, titaniumBladeMat);
    blade.rotation.y = 0.48; // realistic aerodynamic fan pitch
    holder.add(blade);
    const leadingEdge = new THREE.Mesh(edgeGeo, bladeEdgeMat);
    leadingEdge.rotation.y = 0.48;
    holder.add(leadingEdge);
    fanRotor.add(holder);
  }
  group.add(fanRotor);

  // 6. Core Compressor Stator Backplate & Heat-Tinted Inconel Exhaust Nozzle + Center Plug
  const statorDisk = new THREE.Mesh(new THREE.CircleGeometry(fanR - 0.05, 32), acousticDarkMat);
  statorDisk.position.z = L * 0.14;
  group.add(statorDisk);

  const corePts = [
    new THREE.Vector2(1.06, -L * 0.46),
    new THREE.Vector2(0.92, -L * 0.62),
    new THREE.Vector2(0.76, -L * 0.72),
    new THREE.Vector2(0.68, -L * 0.72),
    new THREE.Vector2(0.78, -L * 0.46),
  ];
  const coreGeo = new THREE.LatheGeometry(corePts, 36);
  coreGeo.rotateX(Math.PI / 2);
  const coreNozzle = new THREE.Mesh(coreGeo, inconelExhaustMat);
  group.add(coreNozzle);

  const plugGeo = new THREE.ConeGeometry(0.42, 1.55, 28);
  plugGeo.rotateX(-Math.PI / 2);
  const plug = new THREE.Mesh(plugGeo, inconelExhaustMat);
  plug.position.z = -L * 0.74;
  group.add(plug);

  // 7. Sculpted Aerodynamic Pylon Strut connecting nacelle cleanly up into wing underside
  const pylonHeight = Math.max(0.8, wingBottomY - pos.y + 0.55);
  const pylonShape = new THREE.Shape();
  pylonShape.moveTo(-2.35, 0);
  pylonShape.lineTo(1.55, 0);
  pylonShape.lineTo(2.35, pylonHeight * 0.45);
  pylonShape.lineTo(0.85, pylonHeight + 0.45);
  pylonShape.lineTo(-3.2, pylonHeight + 0.45);
  pylonShape.lineTo(-3.8, pylonHeight * 0.55);
  pylonShape.closePath();

  const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
    depth: 0.64,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  pylonGeo.center();
  const pylonMesh = new THREE.Mesh(pylonGeo, pylonMat);
  pylonMesh.rotation.y = Math.PI / 2;
  pylonMesh.position.set(0, nacelleR - 0.15 + pylonHeight * 0.45, -1.15);
  group.add(pylonMesh);

  tagPart(group, 'engine');

  return {
    group,
    fanRotor,
    reverserCowl,
    cascadeRing,
    baseReverserZ: 0,
  };
}

function buildWingSide(
  textures: A380TextureSet,
  side: 1 | -1,
  allMaterials: THREE.Material[]
): WingControlRig {
  const wingPivot = new THREE.Group();
  // Pivot at wing root so flight-mode aeroelastic wing flex bends smoothly!
  const rootX = A380_SPECS.wingRootX * side;
  const rootY = A380_SPECS.wingRootY;
  wingPivot.position.set(rootX, rootY, 0);

  const wingMat = new THREE.MeshPhysicalMaterial({
    map: textures.wingTopMap,
    bumpMap: textures.wingBumpMap,
    bumpScale: 0.018,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.46,
    clearcoatRoughness: 0.24,
  });
  const controlMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d7e0,
    roughness: 0.36,
    metalness: 0.18,
    clearcoat: 0.42,
  });
  const canoeMat = new THREE.MeshPhysicalMaterial({
    color: 0xc4ccd6,
    roughness: 0.32,
    metalness: 0.16,
    clearcoat: 0.5,
  });
  const lufthansaBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a224e,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.6,
  });
  allMaterials.push(wingMat, controlMat, canoeMat, lufthansaBlueMat);

  // Exact Airbus A380-841 supercritical wing stations (relative to rootX, rootY)
  const rawSections: WingSectionSpec[] = [
    { spanX: 3.57, leZ: 11.6, teZ: -6.2, y: 4.35, thickness: 0.152, camber: 0.025, twistDeg: 2.0 },
    { spanX: 8.4, leZ: 8.0, teZ: -6.6, y: 4.82, thickness: 0.134, camber: 0.022, twistDeg: 1.2 },
    { spanX: 12.6, leZ: 4.9, teZ: -7.0, y: 5.23, thickness: 0.120, camber: 0.020, twistDeg: 0.6 },
    { spanX: 22.35, leZ: -2.35, teZ: -11.45, y: 6.19, thickness: 0.108, camber: 0.018, twistDeg: -0.4 },
    { spanX: 32.0, leZ: -9.55, teZ: -15.85, y: 7.14, thickness: 0.096, camber: 0.016, twistDeg: -1.4 },
    { spanX: 39.875, leZ: -15.4, teZ: -19.25, y: 7.91, thickness: 0.086, camber: 0.012, twistDeg: -2.2 },
  ];

  // Shift into local wingPivot space so flexing starts cleanly at root
  const localSections: WingSectionSpec[] = rawSections.map((s) => ({
    ...s,
    spanX: s.spanX - 3.57,
    y: s.y - rootY,
  }));

  const wingGeo = buildLoftedWingGeometry(localSections, side, 22);
  const wingMesh = new THREE.Mesh(wingGeo, wingMat);
  tagPart(wingMesh, side > 0 ? 'wing_starboard' : 'wing_port');
  wingPivot.add(wingMesh);

  // Utility: linear interpolate wing LE/TE/Y at any absolute spanX
  const sampleWing = (absX: number) => {
    for (let i = 0; i < rawSections.length - 1; i++) {
      const a = rawSections[i];
      const b = rawSections[i + 1];
      if (absX >= a.spanX && absX <= b.spanX) {
        const t = (absX - a.spanX) / (b.spanX - a.spanX);
        return {
          localX: (absX - 3.57) * side,
          leZ: THREE.MathUtils.lerp(a.leZ, b.leZ, t),
          teZ: THREE.MathUtils.lerp(a.teZ, b.teZ, t),
          localY: THREE.MathUtils.lerp(a.y, b.y, t) - rootY,
          worldY: THREE.MathUtils.lerp(a.y, b.y, t),
          chord: THREE.MathUtils.lerp(a.leZ - a.teZ, b.leZ - b.teZ, t),
        };
      }
    }
    const last = rawSections[rawSections.length - 1];
    return {
      localX: (last.spanX - 3.57) * side,
      leZ: last.leZ,
      teZ: last.teZ,
      localY: last.y - rootY,
      worldY: last.y,
      chord: last.leZ - last.teZ,
    };
  };

  // 1. Signature A380 Double-Ended Arrow Wingtip Fence (extends UP and DOWN!)
  const tip = sampleWing(39.875);
  const fenceShape = new THREE.Shape();
  fenceShape.moveTo(-2.1, -0.05);
  fenceShape.lineTo(1.75, -0.05);
  fenceShape.lineTo(0.25, 1.72); // upper sharp arrow peak
  fenceShape.lineTo(-1.95, 1.62);
  fenceShape.lineTo(-2.25, 0.0);
  fenceShape.lineTo(-1.85, -0.95); // lower sharp arrow keel
  fenceShape.lineTo(-0.3, -0.88);
  fenceShape.lineTo(0.95, -0.05);
  fenceShape.closePath();

  const fenceGeo = new THREE.ExtrudeGeometry(fenceShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  fenceGeo.center();
  const fenceMesh = new THREE.Mesh(fenceGeo, lufthansaBlueMat);
  fenceMesh.rotation.y = Math.PI / 2;
  fenceMesh.position.set(tip.localX + side * 0.04, tip.localY + 0.36, -17.3);
  tagPart(fenceMesh, 'wingtip_fence');
  wingPivot.add(fenceMesh);

  // 2. 6× Iconic Sculpted Flap Track Canoe Fairings under each wing
  const canoePositions = [7.8, 12.1, 16.5, 20.6, 25.0, 29.2];
  canoePositions.forEach((absX, idx) => {
    const w = sampleWing(absX);
    const scaleLen = THREE.MathUtils.lerp(4.4, 2.35, idx / 5);
    const scaleRad = THREE.MathUtils.lerp(0.36, 0.21, idx / 5);
    const canoeGeo = new THREE.CapsuleGeometry(scaleRad, scaleLen, 10, 14);
    canoeGeo.rotateX(Math.PI / 2);
    const canoe = new THREE.Mesh(canoeGeo, canoeMat);
    canoe.scale.set(0.85, 1.05, 1.0);
    canoe.position.set(w.localX, w.localY - 0.52 * (scaleRad / 0.32), w.teZ - scaleLen * 0.12);
    tagPart(canoe, side > 0 ? 'wing_starboard' : 'wing_port');
    wingPivot.add(canoe);
  });

  // 3. Articulated Fowler Flaps (3 panels per wing)
  const flapSpans: Array<[number, number]> = [
    [4.4, 11.4],
    [13.8, 21.0],
    [22.8, 28.8],
  ];
  const flaps = flapSpans.map(([x0, x1]) => {
    const m = sampleWing((x0 + x1) * 0.5);
    const wSpan = x1 - x0;
    const fChord = THREE.MathUtils.clamp(m.chord * 0.24, 1.35, 2.8);
    const sweep = Math.atan2(sampleWing(x1).teZ - sampleWing(x0).teZ, (x1 - x0) * side);
    const pivot = new THREE.Group();
    pivot.position.set(m.localX, m.localY - 0.08, m.teZ + fChord * 0.22);
    pivot.rotation.order = 'ZYX';
    pivot.rotation.y = -sweep;
    pivot.rotation.z = side * A380_SPECS.wingDihedralRad;
    const fGeo = new THREE.BoxGeometry(wSpan * 0.96, 0.22, fChord);
    const fMesh = new THREE.Mesh(fGeo, controlMat);
    fMesh.position.set(0, 0, -fChord * 0.35);
    pivot.add(fMesh);
    tagPart(pivot, side > 0 ? 'wing_starboard' : 'wing_port');
    wingPivot.add(pivot);
    return { pivot, baseY: pivot.position.y, baseZ: pivot.position.z };
  });

  // 4. Articulated Leading-Edge Slats (3 panels per wing)
  const slatSpans: Array<[number, number]> = [
    [5.0, 11.0],
    [14.2, 20.8],
    [23.8, 37.8],
  ];
  const slats = slatSpans.map(([x0, x1]) => {
    const m = sampleWing((x0 + x1) * 0.5);
    const wSpan = x1 - x0;
    const sChord = 0.72;
    const sweep = Math.atan2(sampleWing(x1).leZ - sampleWing(x0).leZ, (x1 - x0) * side);
    const pivot = new THREE.Group();
    pivot.position.set(m.localX, m.localY - 0.06, m.leZ - 0.1);
    pivot.rotation.order = 'ZYX';
    pivot.rotation.y = -sweep;
    pivot.rotation.z = side * A380_SPECS.wingDihedralRad;
    const sGeo = new THREE.BoxGeometry(wSpan * 0.96, 0.24, sChord);
    const sMesh = new THREE.Mesh(sGeo, controlMat);
    sMesh.position.set(0, 0, sChord * 0.3);
    pivot.add(sMesh);
    tagPart(pivot, side > 0 ? 'wing_starboard' : 'wing_port');
    wingPivot.add(pivot);
    return { pivot, baseY: pivot.position.y, baseZ: pivot.position.z };
  });

  // 5. Articulated Upper-Surface Spoilers / Airbrakes (6 panels per wing)
  const spoilers: THREE.Group[] = [];
  const spoilerXs = [8.2, 11.2, 15.2, 18.2, 22.8, 25.8];
  spoilerXs.forEach((sx) => {
    const m = sampleWing(sx);
    const pivot = new THREE.Group();
    pivot.position.set(m.localX, m.localY + m.chord * 0.056, m.teZ + m.chord * 0.34);
    pivot.rotation.order = 'ZYX';
    pivot.rotation.y = side * -0.44;
    pivot.rotation.z = side * A380_SPECS.wingDihedralRad;
    const spGeo = new THREE.BoxGeometry(2.35, 0.08, 1.05);
    const spMesh = new THREE.Mesh(spGeo, controlMat);
    spMesh.position.set(0, 0, -0.52);
    pivot.add(spMesh);
    tagPart(pivot, side > 0 ? 'wing_starboard' : 'wing_port');
    wingPivot.add(pivot);
    spoilers.push(pivot);
  });

  // 6. Articulated Outer Aileron
  const ailMid = sampleWing(34.2);
  const aileronPivot = new THREE.Group();
  aileronPivot.position.set(ailMid.localX, ailMid.localY, ailMid.teZ + 0.22);
  aileronPivot.rotation.order = 'ZYX';
  aileronPivot.rotation.y = side * -0.44;
  aileronPivot.rotation.z = side * A380_SPECS.wingDihedralRad;
  const ailGeo = new THREE.BoxGeometry(8.2, 0.16, 1.0);
  const ailMesh = new THREE.Mesh(ailGeo, controlMat);
  ailMesh.position.set(0, 0, -0.5);
  aileronPivot.add(ailMesh);
  tagPart(aileronPivot, side > 0 ? 'wing_starboard' : 'wing_port');
  wingPivot.add(aileronPivot);

  // 7. Exterior Wing Lights (Pilot facing +Z: +X is Port/Red, -X is Starboard/Green)
  const navColor = side > 0 ? 0xff2b2b : 0x22ee66;
  const navMat = new THREE.MeshStandardMaterial({
    color: navColor,
    emissive: navColor,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xeaf4ff,
    emissiveIntensity: 0.0,
    roughness: 0.1,
  });
  const landingMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xffecc0,
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });
  allMaterials.push(navMat, strobeMat, landingMat);

  const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), navMat);
  navLight.position.set(tip.localX + side * 0.14, tip.localY + 0.08, tip.leZ - 0.15);
  wingPivot.add(navLight);

  const strobeLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), strobeMat);
  strobeLight.position.set(tip.localX + side * 0.12, tip.localY + 0.08, tip.teZ + 0.45);
  wingPivot.add(strobeLight);

  const rootLE = sampleWing(5.2);
  const landingLight = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), landingMat);
  landingLight.rotation.x = Math.PI / 2;
  landingLight.position.set(rootLE.localX, rootLE.localY + 0.02, rootLE.leZ - 0.05);
  wingPivot.add(landingLight);

  return {
    side,
    wingPivot,
    flaps,
    slats,
    spoilers,
    aileronPivot,
    navLight,
    strobeLight,
    landingLight,
  };
}

export function buildWingsAndEngines(textures: A380TextureSet): WingsAndEnginesResult {
  const group = new THREE.Group();
  const allMaterials: THREE.Material[] = [];

  const wingStarboard = buildWingSide(textures, 1, allMaterials);
  const wingPort = buildWingSide(textures, -1, allMaterials);
  group.add(wingStarboard.wingPivot, wingPort.wingPivot);

  // Attach 4× Rolls-Royce Trent 970-84 Engines inside each wingPivot so they flex WITH the wings!
  const engInStbd = buildTrent900Engine(
    textures,
    1,
    {
      x: A380_SPECS.innerEngine.x - A380_SPECS.wingRootX,
      y: A380_SPECS.innerEngine.y - A380_SPECS.wingRootY,
      z: A380_SPECS.innerEngine.z,
    },
    5.0 - A380_SPECS.wingRootY,
    allMaterials
  );
  const engOutStbd = buildTrent900Engine(
    textures,
    1,
    {
      x: A380_SPECS.outerEngine.x - A380_SPECS.wingRootX,
      y: A380_SPECS.outerEngine.y - A380_SPECS.wingRootY,
      z: A380_SPECS.outerEngine.z,
    },
    6.0 - A380_SPECS.wingRootY,
    allMaterials
  );
  wingStarboard.wingPivot.add(engInStbd.group, engOutStbd.group);

  const engInPort = buildTrent900Engine(
    textures,
    -1,
    {
      x: A380_SPECS.innerEngine.x - A380_SPECS.wingRootX,
      y: A380_SPECS.innerEngine.y - A380_SPECS.wingRootY,
      z: A380_SPECS.innerEngine.z,
    },
    5.0 - A380_SPECS.wingRootY,
    allMaterials
  );
  const engOutPort = buildTrent900Engine(
    textures,
    -1,
    {
      x: A380_SPECS.outerEngine.x - A380_SPECS.wingRootX,
      y: A380_SPECS.outerEngine.y - A380_SPECS.wingRootY,
      z: A380_SPECS.outerEngine.z,
    },
    6.0 - A380_SPECS.wingRootY,
    allMaterials
  );
  wingPort.wingPivot.add(engInPort.group, engOutPort.group);

  return {
    group,
    wingPort,
    wingStarboard,
    engines: [engOutPort, engInPort, engInStbd, engOutStbd],
    allMaterials,
  };
}
