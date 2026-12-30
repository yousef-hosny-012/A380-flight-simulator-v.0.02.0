import * as THREE from 'three';

export interface FuselageStation {
  z: number;
  yTop: number;
  yBot: number;
  halfWidth: number;
  upperPinch?: number; // subtle narrowing of upper deck (0 = symmetric oval, 0.08 = authentic A380)
  bellyFlat?: number; // slight flattening of underside (0..0.15)
}

/**
 * Exact longitudinal station profile of the Airbus A380-841 (length 72.72 m, +Z nose, -Z tail).
 */
export const A380_FUSELAGE_STATIONS: FuselageStation[] = [
  // Tailcone (APU exhaust ring -> aft pressure bulkhead)
  { z: -35.8, yTop: 8.95, yBot: 8.22, halfWidth: 0.34, upperPinch: 0.02, bellyFlat: 0.02 },
  { z: -34.2, yTop: 9.48, yBot: 7.72, halfWidth: 0.92, upperPinch: 0.04, bellyFlat: 0.03 },
  { z: -31.5, yTop: 10.12, yBot: 6.72, halfWidth: 1.72, upperPinch: 0.06, bellyFlat: 0.04 },
  { z: -27.5, yTop: 10.68, yBot: 5.22, halfWidth: 2.52, upperPinch: 0.07, bellyFlat: 0.05 },
  { z: -23.0, yTop: 10.98, yBot: 3.72, halfWidth: 3.16, upperPinch: 0.08, bellyFlat: 0.06 },
  { z: -18.5, yTop: 11.06, yBot: 2.86, halfWidth: 3.49, upperPinch: 0.085, bellyFlat: 0.08 },
  // Constant double-deck barrel section
  { z: -15.0, yTop: 11.06, yBot: 2.65, halfWidth: 3.57, upperPinch: 0.09, bellyFlat: 0.08 },
  { z: -6.0, yTop: 11.06, yBot: 2.65, halfWidth: 3.57, upperPinch: 0.09, bellyFlat: 0.08 },
  { z: 4.0, yTop: 11.06, yBot: 2.65, halfWidth: 3.57, upperPinch: 0.09, bellyFlat: 0.08 },
  { z: 14.0, yTop: 11.06, yBot: 2.65, halfWidth: 3.57, upperPinch: 0.09, bellyFlat: 0.08 },
  { z: 21.5, yTop: 11.06, yBot: 2.65, halfWidth: 3.57, upperPinch: 0.09, bellyFlat: 0.08 },
  // Iconic A380 forehead transition into mid-level cockpit
  { z: 24.5, yTop: 10.92, yBot: 2.68, halfWidth: 3.52, upperPinch: 0.11, bellyFlat: 0.07 },
  { z: 27.2, yTop: 10.42, yBot: 2.76, halfWidth: 3.36, upperPinch: 0.13, bellyFlat: 0.06 },
  { z: 29.4, yTop: 9.52, yBot: 2.94, halfWidth: 3.06, upperPinch: 0.14, bellyFlat: 0.05 },
  { z: 31.0, yTop: 8.42, yBot: 3.18, halfWidth: 2.68, upperPinch: 0.10, bellyFlat: 0.04 },
  // Cockpit windshield brow & drooping nose
  { z: 32.4, yTop: 7.45, yBot: 3.50, halfWidth: 2.22, upperPinch: 0.06, bellyFlat: 0.03 },
  { z: 33.8, yTop: 6.72, yBot: 3.92, halfWidth: 1.66, upperPinch: 0.03, bellyFlat: 0.02 },
  { z: 35.1, yTop: 6.08, yBot: 4.44, halfWidth: 1.02, upperPinch: 0.01, bellyFlat: 0.01 },
  { z: 36.02, yTop: 5.64, yBot: 4.92, halfWidth: 0.44, upperPinch: 0.0, bellyFlat: 0.0 },
  { z: 36.36, yTop: 5.34, yBot: 5.26, halfWidth: 0.05, upperPinch: 0.0, bellyFlat: 0.0 },
];

export function sampleFuselageStation(z: number): FuselageStation {
  const s = A380_FUSELAGE_STATIONS;
  if (z <= s[0].z) return s[0];
  if (z >= s[s.length - 1].z) return s[s.length - 1];
  for (let i = 0; i < s.length - 1; i++) {
    if (z >= s[i].z && z <= s[i + 1].z) {
      const t = (z - s[i].z) / (s[i + 1].z - s[i].z);
      const st = t * t * (3 - 2 * t); // smoothstep blend
      return {
        z,
        yTop: THREE.MathUtils.lerp(s[i].yTop, s[i + 1].yTop, st),
        yBot: THREE.MathUtils.lerp(s[i].yBot, s[i + 1].yBot, st),
        halfWidth: THREE.MathUtils.lerp(s[i].halfWidth, s[i + 1].halfWidth, st),
        upperPinch: THREE.MathUtils.lerp(s[i].upperPinch ?? 0, s[i + 1].upperPinch ?? 0, st),
        bellyFlat: THREE.MathUtils.lerp(s[i].bellyFlat ?? 0, s[i + 1].bellyFlat ?? 0, st),
      };
    }
  }
  return s[0];
}

/**
 * Generates high-resolution smooth lofted fuselage BufferGeometry with exact angular UV mapping.
 */
export function buildLoftedFuselageGeometry(
  lengthSegs = 96,
  radialSegs = 56
): THREE.BufferGeometry {
  const zMin = A380_FUSELAGE_STATIONS[0].z;
  const zMax = A380_FUSELAGE_STATIONS[A380_FUSELAGE_STATIONS.length - 1].z;

  // Build dense non-uniform Z spacing (finer around nose & tailcone)
  const zList: number[] = [];
  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    // Slight cosine clustering near ends
    const biased = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const blend = THREE.MathUtils.lerp(t, biased, 0.35);
    zList.push(THREE.MathUtils.lerp(zMin, zMax, blend));
  }

  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lengthSegs; i++) {
    const z = zList[i];
    const st = sampleFuselageStation(z);
    const cy = 0.5 * (st.yTop + st.yBot);
    const ry = 0.5 * (st.yTop - st.yBot);
    const rx = st.halfWidth;
    const pinch = st.upperPinch ?? 0;
    const flat = st.bellyFlat ?? 0;

    const u = (z + 36.36) / 72.72;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const ang = v * Math.PI * 2; // 0 = top, PI/2 = +X, PI = bottom, 3PI/2 = -X
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      // Authentic subtle egg-oval narrowing of upper deck & belly flattening
      const upperFactor = cosA > 0 ? 1 - pinch * Math.pow(cosA, 1.3) : 1.0;
      const bellyFactor = cosA < 0 ? 1 - flat * Math.pow(-cosA, 3.0) : 1.0;

      const x = sinA * rx * upperFactor;
      const y = cy + cosA * ry * bellyFactor;

      verts.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = i * stride + (j + 1);
      const d = (i + 1) * stride + (j + 1);
      // Outward winding
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates supercritical airfoil profile points (normalized chord x in [0..1] from LE to TE).
 */
export function buildSupercriticalAirfoil(
  samples = 22,
  thickness = 0.12,
  camber = 0.02
): Array<{ c: number; t: number }> {
  const pts: Array<{ c: number; t: number }> = [];

  // Upper surface from TE (1) -> LE (0)
  for (let i = 0; i <= samples; i++) {
    const beta = (i / samples) * Math.PI;
    const x = 0.5 * (1 + Math.cos(beta)); // 1 -> 0
    // Classic supercritical thickness distribution
    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
    // Subtle aft-loaded supercritical camber
    const yc = camber * (Math.sin(Math.PI * x) - 0.22 * Math.sin(2 * Math.PI * x));
    pts.push({ c: x, t: yc + yt });
  }

  // Lower surface from LE (0) -> TE (1)
  for (let i = 1; i <= samples; i++) {
    const beta = (i / samples) * Math.PI;
    const x = 0.5 * (1 - Math.cos(beta)); // 0 -> 1
    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
    const yc = camber * (Math.sin(Math.PI * x) - 0.22 * Math.sin(2 * Math.PI * x));
    pts.push({ c: x, t: yc - yt });
  }

  return pts;
}

export interface WingSectionSpec {
  spanX: number; // absolute distance from centerline (will be mirrored by side = +1/-1)
  leZ: number;
  teZ: number;
  y: number;
  thickness: number; // ratio of chord
  camber: number;
  twistDeg?: number; // nose-down washout
}

/**
 * Lofts a multi-station airfoil wing or stabilizer BufferGeometry.
 * side = +1 for starboard (+X), -1 for port (-X).
 */
export function buildLoftedWingGeometry(
  sections: WingSectionSpec[],
  side: 1 | -1,
  airfoilSamples = 20
): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profileCount = airfoilSamples * 2 + 1;
  const xMin = sections[0].spanX;
  const xMax = sections[sections.length - 1].spanX;

  for (let s = 0; s < sections.length; s++) {
    const sec = sections[s];
    const chord = sec.leZ - sec.teZ;
    const twistRad = ((sec.twistDeg ?? 0) * Math.PI) / 180;
    const cosT = Math.cos(twistRad);
    const sinT = Math.sin(twistRad);
    const prof = buildSupercriticalAirfoil(airfoilSamples, sec.thickness, sec.camber);

    const uSpan = (sec.spanX - xMin) / Math.max(0.001, xMax - xMin);

    for (let p = 0; p < prof.length; p++) {
      const { c, t } = prof[p];
      // Local chord coordinate centered at 25% chord for twist rotation
      const zLocal = (0.25 - c) * chord;
      const yLocal = t * chord;
      const zRot = zLocal * cosT - yLocal * sinT;
      const yRot = zLocal * sinT + yLocal * cosT;

      const worldX = sec.spanX * side;
      const worldY = sec.y + yRot;
      const worldZ = sec.leZ - 0.25 * chord + zRot;

      verts.push(worldX, worldY, worldZ);
      // Clean top/bottom planar UV mapping along chord
      uvs.push(uSpan, c);
    }
  }

  for (let s = 0; s < sections.length - 1; s++) {
    for (let p = 0; p < profileCount - 1; p++) {
      const a = s * profileCount + p;
      const b = (s + 1) * profileCount + p;
      const c = s * profileCount + (p + 1);
      const d = (s + 1) * profileCount + (p + 1);
      if (side === 1) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  // Cap the wingtip cleanly
  const tipStart = (sections.length - 1) * profileCount;
  let tipCx = 0;
  let tipCy = 0;
  let tipCz = 0;
  for (let p = 0; p < profileCount; p++) {
    tipCx += verts[(tipStart + p) * 3];
    tipCy += verts[(tipStart + p) * 3 + 1];
    tipCz += verts[(tipStart + p) * 3 + 2];
  }
  tipCx /= profileCount;
  tipCy /= profileCount;
  tipCz /= profileCount;
  const centerIdx = verts.length / 3;
  verts.push(tipCx, tipCy, tipCz);
  uvs.push(1, 0.5);
  for (let p = 0; p < profileCount - 1; p++) {
    const a = tipStart + p;
    const c = tipStart + p + 1;
    if (side === 1) indices.push(a, c, centerIdx);
    else indices.push(a, centerIdx, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lofts a vertical stabilizer airfoil fin from root Y up to tip Y.
 */
export function buildVerticalFinGeometry(
  sections: Array<{ y: number; leZ: number; teZ: number; thickness: number }>,
  airfoilSamples = 18
): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profileCount = airfoilSamples * 2 + 1;
  const yMin = sections[0].y;
  const yMax = sections[sections.length - 1].y;
  const zMin = Math.min(...sections.map((s) => s.teZ));
  const zMax = Math.max(...sections.map((s) => s.leZ));

  for (let s = 0; s < sections.length; s++) {
    const sec = sections[s];
    const chord = sec.leZ - sec.teZ;
    const prof = buildSupercriticalAirfoil(airfoilSamples, sec.thickness, 0.0);
    const vSpan = (sec.y - yMin) / Math.max(0.001, yMax - yMin);

    for (let p = 0; p < prof.length; p++) {
      const { c, t } = prof[p];
      const worldX = t * chord;
      const worldY = sec.y;
      const worldZ = sec.leZ - c * chord;

      verts.push(worldX, worldY, worldZ);
      // Side planar UV so Lufthansa yellow crane disc projects crisp and undistorted!
      const u = (zMax - worldZ) / Math.max(0.001, zMax - zMin);
      uvs.push(u, vSpan);
    }
  }

  for (let s = 0; s < sections.length - 1; s++) {
    for (let p = 0; p < profileCount - 1; p++) {
      const a = s * profileCount + p;
      const b = (s + 1) * profileCount + p;
      const c = s * profileCount + (p + 1);
      const d = (s + 1) * profileCount + (p + 1);
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  // Cap top tip
  const tipStart = (sections.length - 1) * profileCount;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let p = 0; p < profileCount; p++) {
    cx += verts[(tipStart + p) * 3];
    cy += verts[(tipStart + p) * 3 + 1];
    cz += verts[(tipStart + p) * 3 + 2];
  }
  cx /= profileCount;
  cy /= profileCount;
  cz /= profileCount;
  const centerIdx = verts.length / 3;
  verts.push(cx, cy, cz);
  uvs.push(0.5, 1);
  for (let p = 0; p < profileCount - 1; p++) {
    indices.push(tipStart + p, centerIdx, tipStart + p + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
