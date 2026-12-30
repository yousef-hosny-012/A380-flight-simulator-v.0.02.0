import * as THREE from 'three';

export interface A380TextureSet {
  fuselageMap: THREE.CanvasTexture;
  fuselageRoughness: THREE.CanvasTexture;
  fuselageEmissive: THREE.CanvasTexture;
  fuselageBump: THREE.CanvasTexture;
  tailMap: THREE.CanvasTexture;
  wingTopMap: THREE.CanvasTexture;
  wingBumpMap: THREE.CanvasTexture;
  nacelleMap: THREE.CanvasTexture;
  spinnerMap: THREE.CanvasTexture;
  apronMap: THREE.CanvasTexture;
  apronRoughness: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

// Helper: map longitudinal aircraft Z (-36.36 tail -> +36.36 nose) to canvas X
function zToU(z: number): number {
  return (z + 36.36) / 72.72;
}

// Draw stylized Lufthansa crane logo inside a yellow disc
function drawLufthansaCrane(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  discColor: string,
  craneColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = discColor;
  ctx.fill();

  // Outer blue ring cutout illusion
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
  ctx.strokeStyle = craneColor;
  ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.stroke();

  // Iconic soaring crane silhouette (vectorized)
  // Negative X scale makes beak point toward U=0 (forward leading edge) on BOTH sides!
  ctx.translate(cx, cy);
  ctx.scale(-r / 100, r / 100);
  ctx.fillStyle = craneColor;

  ctx.beginPath();
  // Head & sharp beak pointing right-up
  ctx.moveTo(76, -14);
  ctx.lineTo(52, -2);
  // Sweeping upper wing leading edge
  ctx.bezierCurveTo(32, -24, 2, -52, -30, -68);
  ctx.lineTo(-10, -28);
  ctx.bezierCurveTo(-34, -22, -58, -14, -84, -4);
  ctx.lineTo(-56, 8);
  ctx.bezierCurveTo(-30, 14, -6, 18, 22, 16);
  // Lower trailing body tapering into legs/tail
  ctx.lineTo(-42, 42);
  ctx.lineTo(-22, 40);
  ctx.lineTo(38, 12);
  ctx.bezierCurveTo(54, 6, 66, -2, 76, -14);
  ctx.closePath();
  ctx.fill();

  // Crisp inner wing notch for classic crane split
  ctx.fillStyle = discColor;
  ctx.beginPath();
  ctx.moveTo(-2, -34);
  ctx.lineTo(-16, -50);
  ctx.lineTo(-6, -26);
  ctx.closePath();
  ctx.fill();

  // Secondary feather line
  ctx.beginPath();
  ctx.moveTo(-36, -12);
  ctx.lineTo(-66, -2);
  ctx.lineTo(-30, -2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGermanFlag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#111417';
  ctx.fillRect(x, y, w, h / 3);
  ctx.fillStyle = '#cc1c24';
  ctx.fillRect(x, y + h / 3, w, h / 3);
  ctx.fillStyle = '#f2c100';
  ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

// Convert vertical angle coordinate (v in [0,1]) to canvas Y
// v = 0 -> top crown, v = 0.25 -> starboard mid, v = 0.5 -> bottom belly, v = 0.75 -> port mid, v = 1 -> top crown
function createFuselageTextures(maxAniso: number) {
  const W = 2048;
  const H = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = W;
  emissiveCanvas.height = H;
  const ectx = emissiveCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base white glossy fuselage paint
  ctx.fillStyle = '#eef2f6';
  ctx.fillRect(0, 0, W, H);

  // Roughness base (~0.24 glossy clearcoated aviation paint)
  rctx.fillStyle = 'rgb(62,62,62)';
  rctx.fillRect(0, 0, W, H);

  // Emissive base (black)
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Bump base (mid-neutral)
  bctx.fillStyle = 'rgb(128,128,128)';
  bctx.fillRect(0, 0, W, H);

  // Classic Lufthansa pearl-grey lower belly band (around v = 0.36 .. 0.64)
  const bellyTop = H * 0.355;
  const bellyBottom = H * 0.645;
  ctx.fillStyle = '#c8d0d9';
  ctx.fillRect(0, bellyTop, W, bellyBottom - bellyTop);

  // Subtle dark grey radome nose tip band / weather radar cone
  const radomeStart = zToU(33.4) * W;
  ctx.fillStyle = '#e5e9ee';
  ctx.fillRect(radomeStart, 0, W - radomeStart, H);
  // Thin hairline radome seam
  ctx.strokeStyle = 'rgba(35,45,60,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radomeStart, 0);
  ctx.lineTo(radomeStart, H);
  ctx.stroke();

  // Thin crisp navy pin-stripe separating white upper hull and grey belly
  ctx.fillStyle = '#0a224e';
  ctx.fillRect(0, bellyTop - 4, W * 0.94, 4);
  ctx.fillRect(0, bellyBottom, W * 0.94, 4);

  // Slightly satin belly roughness
  rctx.fillStyle = 'rgb(88,88,88)';
  rctx.fillRect(0, bellyTop, W, bellyBottom - bellyTop);

  // Subtle aluminum fuselage panel seams (circumferential frames + longitudinal stringers)
  bctx.strokeStyle = 'rgb(104,104,104)';
  bctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(130, 145, 165, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 4; i < 42; i++) {
    const px = (i / 44) * W;
    bctx.beginPath();
    bctx.moveTo(px, 0);
    bctx.lineTo(px, H);
    bctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, H);
    ctx.stroke();
  }
  for (let j = 1; j < 14; j++) {
    const py = (j / 14) * H;
    bctx.beginPath();
    bctx.moveTo(0, py);
    bctx.lineTo(W, py);
    bctx.stroke();
  }

  // Helper to paint side-symmetric details (mirrored cleanly so text reads left-to-right on BOTH sides!)
  const drawSideElements = (side: 'starboard' | 'port') => {
    const isStbd = side === 'starboard';
    // Canvas coordinates for each side:
    // Starboard: v in [0, 0.5] (top=0, mid=0.25, bottom=0.5)
    // Port:      v in [0.5, 1.0] (bottom=0.5, mid=0.75, top=1.0)
    const sideY = (distFromTop: number) => (isStbd ? distFromTop * H : (1.0 - distFromTop) * H);

    // Note: in our UV mapping, U=0 is tail (-Z) and U=1 is nose (+Z).
    // On starboard (looking from +X toward aircraft): nose (+Z) is on LEFT, tail (-Z) is on RIGHT -> flip X for text!
    // On port (looking from -X toward aircraft): nose (+Z) is on RIGHT, tail (-Z) is on LEFT -> normal X for text!
    // Wait: let's check cross-section angle winding in geometry! We'll make sure our text drawing matches UV orientation.
    const drawSideText = (
      text: string,
      zCenter: number,
      vFromTop: number,
      font: string,
      color: string,
      scaleX = 1.0
    ) => {
      const cx = zToU(zCenter) * W;
      const cy = sideY(vFromTop);
      ctx.save();
      ctx.translate(cx, cy);
      // Since v increases from top->bottom on starboard and bottom->top on port, flip Y on port
      // And flip X on starboard so text reads left-to-right from outside viewer!
      if (isStbd) {
        ctx.scale(-scaleX, 1);
      } else {
        ctx.scale(scaleX, -1);
      }
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    // Upper deck passenger windows (~40 windows, z = +21.5 down to -19.5)
    const upperV = 0.165;
    const upperDoorZs = [19.8, 3.0, -14.8];
    for (let z = 21.8; z >= -19.8; z -= 0.92) {
      if (upperDoorZs.some((dz) => Math.abs(z - dz) < 1.05)) continue;
      const wx = zToU(z) * W;
      const wy = sideY(upperV);
      // Outer window bezel
      ctx.fillStyle = '#536275';
      ctx.beginPath();
      ctx.roundRect(wx - 4.2, wy - 7.5, 8.4, 15, 3);
      ctx.fill();
      // Dark tinted glass
      ctx.fillStyle = '#182436';
      ctx.beginPath();
      ctx.roundRect(wx - 3.2, wy - 6.2, 6.4, 12.4, 2.5);
      ctx.fill();
      // Specular low roughness on window glass
      rctx.fillStyle = 'rgb(16,16,16)';
      rctx.fillRect(wx - 3.5, wy - 6.5, 7, 13);
      // Emissive warm cabin glow (subtle variation for realism)
      const lit = Math.sin(z * 3.7 + (isStbd ? 0.5 : 2.1)) > -0.45;
      if (lit) {
        ectx.fillStyle = '#ffe1a8';
        ectx.beginPath();
        ectx.roundRect(wx - 3, wy - 5.8, 6, 11.6, 2);
        ectx.fill();
      }
      // Subtle recessed window bump
      bctx.fillStyle = 'rgb(88,88,88)';
      bctx.fillRect(wx - 3.5, wy - 6.5, 7, 13);
    }

    // Main deck passenger windows (~56 windows, z = +26.8 down to -23.0)
    const mainV = 0.268;
    const mainDoorZs = [24.2, 13.8, 1.5, -10.8, -21.8];
    for (let z = 27.2; z >= -23.2; z -= 0.88) {
      if (mainDoorZs.some((dz) => Math.abs(z - dz) < 1.05)) continue;
      const wx = zToU(z) * W;
      const wy = sideY(mainV);
      ctx.fillStyle = '#536275';
      ctx.beginPath();
      ctx.roundRect(wx - 4.2, wy - 7.8, 8.4, 15.6, 3);
      ctx.fill();
      ctx.fillStyle = '#182436';
      ctx.beginPath();
      ctx.roundRect(wx - 3.2, wy - 6.5, 6.4, 13, 2.5);
      ctx.fill();
      rctx.fillStyle = 'rgb(16,16,16)';
      rctx.fillRect(wx - 3.5, wy - 6.5, 7, 13);
      const lit = Math.sin(z * 2.9 + (isStbd ? 1.3 : 0.2)) > -0.38;
      if (lit) {
        ectx.fillStyle = '#ffd996';
        ectx.beginPath();
        ectx.roundRect(wx - 3, wy - 6, 6, 12, 2);
        ectx.fill();
      }
      bctx.fillStyle = 'rgb(88,88,88)';
      bctx.fillRect(wx - 3.5, wy - 6.5, 7, 13);
    }

    // Draw passenger doors (3 upper deck + 5 main deck per side)
    const drawDoor = (zPos: number, vPos: number, wPx: number, hPx: number) => {
      const dx = zToU(zPos) * W;
      const dy = sideY(vPos);
      ctx.strokeStyle = '#3d4c5e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(dx - wPx / 2, dy - hPx / 2, wPx, hPx, 5);
      ctx.stroke();
      // Small safety outline corner marks
      ctx.strokeStyle = 'rgba(20, 35, 60, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx - wPx / 2 - 2, dy - hPx / 2 - 2, wPx + 4, hPx + 4);
      // Door porthole window
      ctx.fillStyle = '#1c2a3e';
      ctx.beginPath();
      ctx.roundRect(dx - 3, dy - 10, 6, 12, 2);
      ctx.fill();
      // Door handle
      ctx.fillStyle = '#6c7a8c';
      ctx.fillRect(dx + (isStbd ? -wPx / 2 + 5 : wPx / 2 - 8), dy + 2, 3, 10);
      // Bump seam
      bctx.strokeStyle = 'rgb(60,60,60)';
      bctx.lineWidth = 2.5;
      bctx.strokeRect(dx - wPx / 2, dy - hPx / 2, wPx, hPx);
    };

    upperDoorZs.forEach((dz) => drawDoor(dz, upperV + 0.008, 22, 46));
    mainDoorZs.forEach((dz) => drawDoor(dz, mainV + 0.008, 24, 52));

    // Lower deck cargo doors (starboard side forward & aft only, authentic A380!)
    if (isStbd) {
      drawDoor(17.5, 0.365, 58, 34);
      drawDoor(-13.8, 0.365, 48, 34);
    }

    // Classic Lufthansa titles ("Lufthansa" bold navy above upper windows)
    drawSideText('Lufthansa', 13.5, 0.115, '700 54px "Outfit", "DM Sans", sans-serif', '#0a224e', 1.15);

    // Subtle "Airbus A380" below forward main deck windows
    drawSideText('Airbus A380', 18.8, 0.328, '600 22px "DM Sans", sans-serif', '#274066', 1.05);

    // Aircraft city name "Tokio" near Door 1
    drawSideText('Tokio', 27.2, 0.275, '600 18px "DM Sans", sans-serif', '#0a224e', 1.05);

    // German flag + Registration "D-AIMD" on aft fuselage
    const flagX = zToU(-19.2) * W;
    const flagY = sideY(0.195);
    ctx.save();
    ctx.translate(flagX, flagY);
    if (!isStbd) ctx.scale(1, -1);
    drawGermanFlag(ctx, -18, -11, 36, 22);
    ctx.restore();

    drawSideText('D-AIMD', -19.2, 0.23, '700 29px "IBM Plex Mono", monospace', '#0a224e', 1.08);

    // Static ports / nose sensors graphic detail
    const pitotX = zToU(30.8) * W;
    ctx.fillStyle = '#364152';
    ctx.beginPath();
    ctx.arc(pitotX, sideY(0.28), 3, 0, Math.PI * 2);
    ctx.arc(pitotX - 18, sideY(0.295), 2.5, 0, Math.PI * 2);
    ctx.fill();
  };

  drawSideElements('starboard');
  drawSideElements('port');

  const fuselageMap = new THREE.CanvasTexture(albedoCanvas);
  fuselageMap.colorSpace = THREE.SRGBColorSpace;
  fuselageMap.anisotropy = maxAniso;
  fuselageMap.flipY = false;

  const fuselageRoughness = new THREE.CanvasTexture(roughCanvas);
  fuselageRoughness.anisotropy = maxAniso;
  fuselageRoughness.flipY = false;

  const fuselageEmissive = new THREE.CanvasTexture(emissiveCanvas);
  fuselageEmissive.colorSpace = THREE.SRGBColorSpace;
  fuselageEmissive.anisotropy = maxAniso;
  fuselageEmissive.flipY = false;

  const fuselageBump = new THREE.CanvasTexture(bumpCanvas);
  fuselageBump.anisotropy = maxAniso;
  fuselageBump.flipY = false;

  return { fuselageMap, fuselageRoughness, fuselageEmissive, fuselageBump };
}

function createTailTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Classic Lufthansa deep midnight blue tail fin
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0a2351');
  grad.addColorStop(1, '#061838');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Crisp rudder split seam line at ~70% chord
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W * 0.68, 0);
  ctx.lineTo(W * 0.68, H);
  ctx.stroke();

  // Subtle horizontal structural ribs
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo(0, (H / 12) * i);
    ctx.lineTo(W, (H / 12) * i);
    ctx.stroke();
  }

  // Large iconic Lufthansa golden-yellow disc + midnight blue crane
  drawLufthansaCrane(ctx, W * 0.45, H * 0.44, 240, '#f4b800', '#071c42');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWingTextures(maxAniso: number) {
  const W = 1024;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = W;
  bCanvas.height = H;
  const bctx = bCanvas.getContext('2d')!;

  // Clean light Airbus wing grey (composite/painted aluminum)
  ctx.fillStyle = '#d3dae3';
  ctx.fillRect(0, 0, W, H);

  bctx.fillStyle = 'rgb(128,128,128)';
  bctx.fillRect(0, 0, W, H);

  // Darker grey center wing spar box walkway corridor (corrugated anti-slip)
  ctx.fillStyle = '#9aa5b3';
  ctx.fillRect(W * 0.08, H * 0.34, W * 0.84, H * 0.30);

  // Crisp red "NO STEP" wing boundary border line along aft edge
  ctx.strokeStyle = '#c43235';
  ctx.lineWidth = 5;
  ctx.strokeRect(W * 0.08, H * 0.34, W * 0.84, H * 0.30);

  // Spanwise panel lines & fuel tank access hatches
  ctx.strokeStyle = 'rgba(65, 80, 100, 0.28)';
  bctx.strokeStyle = 'rgb(96,96,96)';
  ctx.lineWidth = 2;
  bctx.lineWidth = 2;
  for (let i = 1; i < 16; i++) {
    const x = (W / 16) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, H);
    bctx.stroke();
  }
  for (let j = 1; j < 8; j++) {
    const y = (H / 8) * j;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(W, y);
    bctx.stroke();
  }

  // Subtle airflow streak weathering aft of spar line
  for (let i = 0; i < 48; i++) {
    const sx = Math.random() * W;
    const sw = 1 + Math.random() * 5;
    ctx.fillStyle = `rgba(90,102,118,${0.03 + Math.random() * 0.05})`;
    ctx.fillRect(sx, H * 0.45, sw, H * 0.55);
  }

  const wingTopMap = new THREE.CanvasTexture(canvas);
  wingTopMap.colorSpace = THREE.SRGBColorSpace;
  wingTopMap.anisotropy = maxAniso;

  const wingBumpMap = new THREE.CanvasTexture(bCanvas);
  wingBumpMap.anisotropy = maxAniso;

  return { wingTopMap, wingBumpMap };
}

function createNacelleTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // White/pearl-grey Trent 900 cowling
  ctx.fillStyle = '#ebeff4';
  ctx.fillRect(0, 0, W, H);

  // Subtle grey underside shadow band
  ctx.fillStyle = '#d4dbe3';
  ctx.fillRect(0, H * 0.68, W, H * 0.32);

  // Thrust reverser circumferential split seam
  ctx.strokeStyle = 'rgba(40,55,75,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.46);
  ctx.lineTo(W, H * 0.46);
  ctx.stroke();

  // Intake red hazard chevron band near forward cowl
  ctx.fillStyle = '#c82b2e';
  ctx.fillRect(W * 0.16, H * 0.14, 18, 4);
  ctx.fillRect(W * 0.66, H * 0.14, 18, 4);

  // Latch access panel marks
  ctx.strokeStyle = 'rgba(70,82,98,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.strokeRect(W * (0.08 + i * 0.16), H * 0.56, 28, 12);
  }

  // Stylized Rolls-Royce badge plate (side faces)
  const drawRR = (cx: number) => {
    ctx.save();
    ctx.fillStyle = '#0c234d';
    ctx.fillRect(cx - 22, H * 0.30, 44, 58);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 19, H * 0.30 + 3, 38, 52);
    ctx.fillStyle = '#f2f5f9';
    ctx.font = '700 26px "Outfit", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RR', cx, H * 0.30 + 29);
    ctx.restore();
  };
  drawRR(W * 0.25);
  drawRR(W * 0.75);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSpinnerTexture(maxAniso: number): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, S, S);

  // Crisp white Archimedes spiral for visual engine-rotation safety indicator
  ctx.strokeStyle = '#f5f7fa';
  ctx.lineWidth = 44;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const cx = S / 2;
  const cy = S / 2;
  for (let a = 0; a < Math.PI * 5.2; a += 0.08) {
    const r = a * 12;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createApronTextures(maxAniso: number) {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = S;
  rCanvas.height = S;
  const rctx = rCanvas.getContext('2d')!;

  // Concrete apron base
  ctx.fillStyle = '#9aa1a8';
  ctx.fillRect(0, 0, S, S);

  rctx.fillStyle = 'rgb(218,218,218)';
  rctx.fillRect(0, 0, S, S);

  // Subtle concrete slab tonal variation (16 x 16 grid)
  const cells = 16;
  const step = S / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const shade = 148 + Math.round((Math.random() - 0.5) * 16);
      ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
      ctx.fillRect(x * step, y * step, step, step);

      const rs = 205 + Math.round((Math.random() - 0.5) * 28);
      rctx.fillStyle = `rgb(${rs},${rs},${rs})`;
      rctx.fillRect(x * step, y * step, step, step);
    }
  }

  // Fine aggregate speckle
  for (let i = 0; i < 6000; i++) {
    const px = Math.random() * S;
    const py = Math.random() * S;
    const sz = 1 + Math.random() * 2.5;
    const dark = Math.random() > 0.5;
    ctx.fillStyle = dark ? 'rgba(60,66,74,0.14)' : 'rgba(235,238,242,0.12)';
    ctx.fillRect(px, py, sz, sz);
  }

  // Dark tar expansion joints between concrete slabs
  ctx.strokeStyle = 'rgba(55, 60, 68, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  const apronMap = new THREE.CanvasTexture(canvas);
  apronMap.colorSpace = THREE.SRGBColorSpace;
  apronMap.wrapS = THREE.RepeatWrapping;
  apronMap.wrapT = THREE.RepeatWrapping;
  apronMap.repeat.set(8, 8);
  apronMap.anisotropy = maxAniso;

  const apronRoughness = new THREE.CanvasTexture(rCanvas);
  apronRoughness.wrapS = THREE.RepeatWrapping;
  apronRoughness.wrapT = THREE.RepeatWrapping;
  apronRoughness.repeat.set(8, 8);
  apronRoughness.anisotropy = maxAniso;

  return { apronMap, apronRoughness };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 16, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(12, 18, 28, 0.56)');
  g.addColorStop(0.45, 'rgba(12, 18, 28, 0.28)');
  g.addColorStop(0.75, 'rgba(12, 18, 28, 0.08)');
  g.addColorStop(1.0, 'rgba(12, 18, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createA380Textures(renderer: THREE.WebGLRenderer): A380TextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const { fuselageMap, fuselageRoughness, fuselageEmissive, fuselageBump } =
    createFuselageTextures(maxAniso);
  const tailMap = createTailTexture(maxAniso);
  const { wingTopMap, wingBumpMap } = createWingTextures(maxAniso);
  const nacelleMap = createNacelleTexture(maxAniso);
  const spinnerMap = createSpinnerTexture(maxAniso);
  const { apronMap, apronRoughness } = createApronTextures(maxAniso);
  const contactShadowMap = createContactShadowTexture();

  return {
    fuselageMap,
    fuselageRoughness,
    fuselageEmissive,
    fuselageBump,
    tailMap,
    wingTopMap,
    wingBumpMap,
    nacelleMap,
    spinnerMap,
    apronMap,
    apronRoughness,
    contactShadowMap,
    dispose: () => {
      fuselageMap.dispose();
      fuselageRoughness.dispose();
      fuselageEmissive.dispose();
      fuselageBump.dispose();
      tailMap.dispose();
      wingTopMap.dispose();
      wingBumpMap.dispose();
      nacelleMap.dispose();
      spinnerMap.dispose();
      apronMap.dispose();
      apronRoughness.dispose();
      contactShadowMap.dispose();
    },
  };
}
