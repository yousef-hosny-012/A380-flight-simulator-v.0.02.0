import * as THREE from 'three';
import { LightingPreset, RUNWAY_LENGTH, RUNWAY_START_Z, RUNWAY_WIDTH } from './specs';
import { A380TextureSet } from './textures';

export interface EnvironmentRig {
  groundGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  skyMesh: THREE.Mesh;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  applyPreset: (preset: LightingPreset) => void;
  updateAnchor: (aircraftX: number, aircraftY: number, aircraftZ: number) => void;
  dispose: () => void;
}

function createRunwayTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Dark asphalt runway base
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, W, H);

  // Subtle asphalt grain & longitudinal tire wear near centerline
  for (let i = 0; i < 6500; i++) {
    const px = Math.random() * W;
    const py = Math.random() * H;
    const sz = 1 + Math.random() * 2;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(px, py, sz, sz);
  }
  const wearGrad = ctx.createLinearGradient(0, 0, W, 0);
  wearGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  wearGrad.addColorStop(0.32, 'rgba(18,20,24,0.22)');
  wearGrad.addColorStop(0.5, 'rgba(10,12,16,0.38)');
  wearGrad.addColorStop(0.68, 'rgba(18,20,24,0.22)');
  wearGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = wearGrad;
  ctx.fillRect(0, 0, W, H);

  // Crisp white edge lines
  ctx.fillStyle = '#e7edf2';
  ctx.fillRect(14, 0, 12, H);
  ctx.fillRect(W - 26, 0, 12, H);

  // Dashed white centerline
  for (let y = 24; y < H; y += 128) {
    ctx.fillRect(W / 2 - 5, y, 10, 68);
  }

  // Side shoulder subtle chevron bars
  ctx.fillStyle = 'rgba(235,240,245,0.28)';
  for (let y = 128; y < H; y += 256) {
    ctx.fillRect(46, y, 22, 6);
    ctx.fillRect(W - 68, y, 22, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = maxAniso;
  return tex;
}

function createThresholdTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);
  // Classic ICAO piano keys (12 stripes for 60 m wide runway!)
  ctx.fillStyle = '#f0f4f8';
  const count = 12;
  const gap = 46;
  for (let i = 0; i < count; i++) {
    const x = 32 + i * ((W - 64) / count);
    if (i === 5 || i === 6) continue; // subtle gap at centerline
    ctx.fillRect(x, 22, 22, 220);
  }

  // Bold runway designation "25C"
  ctx.save();
  ctx.translate(W / 2, 360);
  ctx.scale(1, -1); // face approaching nose
  ctx.fillStyle = '#f0f4f8';
  ctx.font = '700 108px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('25C', 0, 0);
  ctx.restore();
  void gap;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6c7c59';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const sz = 2 + Math.random() * 5;
    const tone = Math.random();
    if (tone < 0.35) ctx.fillStyle = '#5e6e4d';
    else if (tone < 0.7) ctx.fillStyle = '#758761';
    else ctx.fillStyle = '#82906a';
    ctx.fillRect(x, y, sz, sz);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(95, 95);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildEnvironment(
  scene: THREE.Scene,
  textures: A380TextureSet,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): EnvironmentRig {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Sky Dome Shader (smooth zenith -> horizon vertical gradient)
  const skyUniforms = {
    topColor: { value: new THREE.Color('#4a7fb8') },
    horizonColor: { value: new THREE.Color('#d8e5f2') },
    bottomColor: { value: new THREE.Color('#b6c4cf') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition - cameraPosition).y;
        float tTop = smoothstep(0.0, 0.52, max(h, 0.0));
        float tBot = smoothstep(0.0, 0.25, max(-h, 0.0));
        vec3 col = mix(horizonColor, topColor, tTop);
        col = mix(col, bottomColor, tBot);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(9500, 32, 20), skyMat);
  scene.add(skyMesh);

  // Horizon-matched atmospheric fog (far enough for crisp multi-km runway sightlines!)
  scene.fog = new THREE.FogExp2('#d6e2ee', 0.00028);
  scene.background = new THREE.Color('#d6e2ee');

  const groundGroup = new THREE.Group();

  // 2. Expansive Airfield Grass Ground Plane (extends well to horizon fog)
  const grassTex = createGrassTexture(maxAniso);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.96,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(18000, 18000), grassMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.05;
  groundMesh.receiveShadow = true;
  groundGroup.add(groundMesh);

  // 3. Long Asphalt Runway 25C (3,600 m × 64 m, centered around X=0, running Z = -1500 .. +2100)
  const runwayTex = createRunwayTexture(maxAniso);
  const runwayMat = new THREE.MeshStandardMaterial({
    map: runwayTex,
    roughness: 0.88,
    metalness: 0.04,
  });
  const runwayCenterZ = RUNWAY_START_Z + RUNWAY_LENGTH * 0.5 - 150;
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(RUNWAY_WIDTH, RUNWAY_LENGTH),
    runwayMat
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(0, 0.0, runwayCenterZ);
  runwayMesh.receiveShadow = true;
  groundGroup.add(runwayMesh);

  // Parallel concrete taxiway strip beside runway for visual parallax & depth
  const taxiMat = new THREE.MeshStandardMaterial({
    color: 0x5c6269,
    roughness: 0.92,
    metalness: 0.03,
  });
  const taxiMesh = new THREE.Mesh(new THREE.PlaneGeometry(26, RUNWAY_LENGTH), taxiMat);
  taxiMesh.rotation.x = -Math.PI / 2;
  taxiMesh.position.set(118, -0.01, runwayCenterZ);
  taxiMesh.receiveShadow = true;
  groundGroup.add(taxiMesh);

  // High-speed exit connectors
  [-950, -300, 450, 1200, 1850].forEach((cz) => {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(92, 24), taxiMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(70, -0.005, cz);
    conn.receiveShadow = true;
    groundGroup.add(conn);
  });

  // Threshold Piano Keys + "25C" designation at start of runway
  const threshTex = createThresholdTexture(maxAniso);
  const threshMat = new THREE.MeshStandardMaterial({
    map: threshTex,
    transparent: true,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const threshMesh = new THREE.Mesh(new THREE.PlaneGeometry(RUNWAY_WIDTH * 0.96, 86), threshMat);
  threshMesh.rotation.x = -Math.PI / 2;
  threshMesh.position.set(0, 0.02, RUNWAY_START_Z - 70);
  groundGroup.add(threshMesh);

  // Airport Control Tower & Hangar Silhouette flanking runway for scale & speed sensation!
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6dd,
    roughness: 0.72,
    metalness: 0.14,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x3b4859,
    roughness: 0.65,
    metalness: 0.25,
  });
  const glassBandMat = new THREE.MeshStandardMaterial({
    color: 0x1a2c42,
    roughness: 0.12,
    metalness: 0.65,
  });

  // Classic Frankfurt-style Hangar
  const hangar = new THREE.Group();
  const hBody = new THREE.Mesh(new THREE.BoxGeometry(88, 28, 120), bldgMat);
  hBody.position.y = 14;
  const hRoof = new THREE.Mesh(new THREE.BoxGeometry(92, 3, 124), roofMat);
  hRoof.position.y = 29;
  const hDoor = new THREE.Mesh(new THREE.BoxGeometry(2, 20, 74), glassBandMat);
  hDoor.position.set(-44, 10, 0);
  hangar.add(hBody, hRoof, hDoor);
  hangar.position.set(220, 0, -980);
  groundGroup.add(hangar);

  // Second Hangar further downrange
  const hangar2 = hangar.clone();
  hangar2.position.set(240, 0, -760);
  hangar2.scale.set(0.85, 0.85, 0.85);
  groundGroup.add(hangar2);

  // Airport ATC Control Tower
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(5, 7.5, 68, 12), bldgMat);
  shaft.position.y = 34;
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 8.2, 8.5, 12), glassBandMat);
  cab.position.y = 71;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 2.2, 12), roofMat);
  cap.position.y = 76;
  tower.add(shaft, cab, cap);
  tower.position.set(215, 0, -520);
  groundGroup.add(tower);

  // 4. Runway Edge Lights (InstancedMesh running full 3.6 km!)
  const edgePositions: Array<[number, number]> = [];
  for (let z = RUNWAY_START_Z - 140; z <= RUNWAY_START_Z + RUNWAY_LENGTH - 160; z += 120) {
    edgePositions.push([-RUNWAY_WIDTH / 2 - 2.2, z], [RUNWAY_WIDTH / 2 + 2.2, z]);
  }
  const edgeGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.9, 8);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  const edgeInst = new THREE.InstancedMesh(edgeGeo, edgeMat, edgePositions.length);
  const dummy = new THREE.Object3D();
  edgePositions.forEach(([x, z], i) => {
    dummy.position.set(x, 0.45, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    edgeInst.setMatrixAt(i, dummy.matrix);
  });
  edgeInst.instanceMatrix.needsUpdate = true;
  edgeInst.computeBoundingSphere();
  groundGroup.add(edgeInst);

  // 5. Surrounding Pine / Forest Groves (InstancedMesh for dramatic flight speed & altitude parallax!)
  const treeCount = 620;
  const trunkGeo = new THREE.CylinderGeometry(0.8, 1.3, 6, 5);
  trunkGeo.translate(0, 3, 0);
  const crownGeo = new THREE.ConeGeometry(5.6, 18, 6);
  crownGeo.translate(0, 14, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.95 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b5234, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

  const treeColor = new THREE.Color();
  let placed = 0;
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  while (placed < treeCount) {
    const tx = (rand() - 0.5) * 4400;
    const tz = (rand() - 0.5) * 6200 + 350;
    // Keep clear of runway, taxiway & hangar corridor
    if (tx > -140 && tx < 360 && tz > -1650 && tz < 2250) continue;
    const sc = 0.72 + rand() * 0.95;
    dummy.position.set(tx, -0.1, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.85 + rand() * 0.35), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    crowns.setMatrixAt(placed, dummy.matrix);
    treeColor.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.28, 0.24 + rand() * 0.08);
    crowns.setColorAt(placed, treeColor);
    placed++;
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  groundGroup.add(trunks, crowns);

  // Soft scattered low cumulus cloud puffs high up for dramatic altitude feedback!
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });
  const cloudGeo = new THREE.SphereGeometry(48, 10, 8);
  cloudGeo.scale(2.8, 0.42, 1.8);
  const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, 48);
  for (let i = 0; i < 48; i++) {
    dummy.position.set(
      (rand() - 0.5) * 6800,
      360 + rand() * 340,
      (rand() - 0.5) * 7600 + 800
    );
    dummy.rotation.set(0, rand() * Math.PI, 0);
    const cs = 0.75 + rand() * 1.35;
    dummy.scale.set(cs, cs * (0.7 + rand() * 0.5), cs);
    dummy.updateMatrix();
    cloudInst.setMatrixAt(i, dummy.matrix);
  }
  cloudInst.instanceMatrix.needsUpdate = true;
  cloudInst.computeBoundingSphere();
  scene.add(cloudInst);

  // Soft radial contact shadow plane that tracks beneath the A380 on the ground
  const contactMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(92, 84), contactMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.04, RUNWAY_START_Z);
  groundGroup.add(contactShadow);

  scene.add(groundGroup);

  // 6. Balanced 3-Point Lighting Rig (Key light shadow frustum tracks the aircraft!)
  const hemiLight = new THREE.HemisphereLight('#c4dcf5', '#6e7664', 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff5e4', 2.45);
  keyLight.position.set(55, 70, RUNWAY_START_Z + 48);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 260;
  const d = 60;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight('#b8d4f5', 0.8);
  fillLight.position.set(-48, 32, -25);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#ffe4c4', 0.55);
  rimLight.position.set(-32, 24, -68);
  scene.add(rimLight);

  const keyOffset = new THREE.Vector3(55, 68, 48);

  const applyPreset = (preset: LightingPreset) => {
    if (preset === 'daylight') {
      skyUniforms.topColor.value.set('#4a80bc');
      skyUniforms.horizonColor.value.set('#d9e6f3');
      skyUniforms.bottomColor.value.set('#b8c6d1');
      scene.background = new THREE.Color('#d9e6f3');
      (scene.fog as THREE.FogExp2).color.set('#d9e6f3');
      (scene.fog as THREE.FogExp2).density = 0.00028;

      keyOffset.set(55, 68, 48);
      keyLight.color.set('#fff6e8');
      keyLight.intensity = 2.45;
      fillLight.color.set('#b8d4f5');
      fillLight.intensity = 0.8;
      rimLight.color.set('#f5fbff');
      rimLight.intensity = 0.55;
      hemiLight.color.set('#c8e0fa');
      hemiLight.groundColor.set('#6f7964');
      hemiLight.intensity = 0.9;
      edgeMat.emissiveIntensity = 0.6;
      cloudMat.color.set('#ffffff');
    } else if (preset === 'golden') {
      skyUniforms.topColor.value.set('#2c4b7e');
      skyUniforms.horizonColor.value.set('#e6a979');
      skyUniforms.bottomColor.value.set('#6e5544');
      scene.background = new THREE.Color('#dca479');
      (scene.fog as THREE.FogExp2).color.set('#d99e75');
      (scene.fog as THREE.FogExp2).density = 0.00034;

      keyOffset.set(82, 24, 42);
      keyLight.color.set('#ffb978');
      keyLight.intensity = 2.85;
      fillLight.color.set('#7ca2d9');
      fillLight.intensity = 0.65;
      rimLight.color.set('#ffd096');
      rimLight.intensity = 1.05;
      hemiLight.color.set('#d6a88c');
      hemiLight.groundColor.set('#463f3a');
      hemiLight.intensity = 0.72;
      edgeMat.emissiveIntensity = 2.4;
      cloudMat.color.set('#ffdec2');
    } else {
      skyUniforms.topColor.value.set('#081122');
      skyUniforms.horizonColor.value.set('#1a2a42');
      skyUniforms.bottomColor.value.set('#0c121b');
      scene.background = new THREE.Color('#132033');
      (scene.fog as THREE.FogExp2).color.set('#132033');
      (scene.fog as THREE.FogExp2).density = 0.00042;

      keyOffset.set(42, 48, 52);
      keyLight.color.set('#b8d0f2');
      keyLight.intensity = 1.05;
      fillLight.color.set('#3f6090');
      fillLight.intensity = 0.55;
      rimLight.color.set('#789fd0');
      rimLight.intensity = 0.85;
      hemiLight.color.set('#364d70');
      hemiLight.groundColor.set('#1a2028');
      hemiLight.intensity = 0.58;
      edgeMat.emissiveIntensity = 4.2;
      cloudMat.color.set('#334663');
    }
  };

  applyPreset('daylight');

  const updateAnchor = (ax: number, ay: number, az: number) => {
    // Keep contact shadow flat on ground beneath aircraft and fade with altitude
    contactShadow.position.set(ax, 0.04, az);
    const fade = THREE.MathUtils.clamp(1 - ay / 140, 0, 1);
    contactMat.opacity = 0.55 * fade * fade;
    const scale = 1 + ay * 0.015;
    contactShadow.scale.set(scale, scale, 1);

    // Keep shadow map tightly centered on the A380 while flying!
    keyLight.position.set(ax + keyOffset.x, ay + keyOffset.y, az + keyOffset.z);
    keyLight.target.position.set(ax, ay, az);
    keyLight.target.updateMatrixWorld();

    // Keep sky dome centered on aircraft
    skyMesh.position.set(ax, 0, az);
  };

  return {
    groundGroup,
    contactShadow,
    skyMesh,
    keyLight,
    fillLight,
    rimLight,
    hemiLight,
    applyPreset,
    updateAnchor,
    dispose: () => {
      skyMat.dispose();
      grassTex.dispose();
      grassMat.dispose();
      runwayTex.dispose();
      runwayMat.dispose();
      taxiMat.dispose();
      threshTex.dispose();
      threshMat.dispose();
      bldgMat.dispose();
      roofMat.dispose();
      glassBandMat.dispose();
      edgeMat.dispose();
      trunkMat.dispose();
      crownMat.dispose();
      cloudMat.dispose();
      contactMat.dispose();
    },
  };
}
