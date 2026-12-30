export const A380_SPECS = {
  // Exact real-world Airbus A380-841 dimensions (1 Three.js unit = 1 meter)
  length: 72.72,
  halfLength: 36.36, // +Z = nose (+36.36), -Z = tail (-36.36)
  wingspan: 79.75,
  halfSpan: 39.875,
  height: 24.09,

  // Fuselage cross-section
  fuselageWidth: 7.14,
  fuselageHalfWidth: 3.57,
  fuselageHeight: 8.41,
  fuselageHalfHeight: 4.205,
  bellyClearance: 2.65,
  fuselageCenterY: 6.855,

  // Wing geometry
  wingRootX: 3.57,
  wingRootY: 4.35,
  wingKinkX: 12.6,
  wingTipX: 39.875,
  wingDihedralRad: (5.6 * Math.PI) / 180,

  // Empennage
  hStabHalfSpan: 15.2,
  hStabRootY: 8.65,
  vStabTipY: 24.09,

  // Engine stations (Rolls-Royce Trent 970-84, fan dia 2.95 m)
  engineFanRadius: 1.475,
  engineNacelleRadius: 1.84,
  engineLength: 5.75,
  innerEngine: { x: 12.65, y: 3.02, z: 4.0 },
  outerEngine: { x: 22.35, y: 4.02, z: -3.55 },

  // Landing gear (22 wheels total; wheelbase 31.9 m, outer track 14.3 m)
  noseGearPos: { x: 0, z: 26.4 },
  bodyGearPos: { x: 2.65, z: -6.9 },
  wingGearPos: { x: 6.75, z: -3.8 },
  noseWheelRadius: 0.62,
  noseWheelWidth: 0.44,
  mainWheelRadius: 0.7,
  mainWheelWidth: 0.54,
} as const;

export type LightingPreset = 'daylight' | 'golden' | 'night';

export type WindPreset = 'calm' | 'light' | 'fresh' | 'cross';
export type FlightModelMode = 'assist' | 'realistic';
export type ElevatorMode = 'normal' | 'inverted';
export type SimCameraMode = 'chase' | 'pilot' | 'tripod' | 'orbit';
export type SimPhase = 'briefing' | 'active' | 'ended';

export interface WindOption {
  id: WindPreset;
  label: string;
  speedKt: number;
  note: string;
  headwindKt: number;
  crosswindKt: number;
}

export const WIND_OPTIONS: WindOption[] = [
  { id: 'calm', label: 'Calm', speedKt: 0, note: '0 kt · glassy air', headwindKt: 0, crosswindKt: 0 },
  { id: 'light', label: 'Light', speedKt: 10, note: '10 kt headwind', headwindKt: 10, crosswindKt: 0 },
  { id: 'fresh', label: 'Fresh', speedKt: 18, note: '18 kt headwind', headwindKt: 18, crosswindKt: 2 },
  { id: 'cross', label: 'Frankfurt', speedKt: 24, note: '24 kt · stiff breeze', headwindKt: 20, crosswindKt: 10 },
];

export interface SimSettings {
  wind: WindPreset;
  flightModel: FlightModelMode;
  elevatorMode: ElevatorMode;
  lighting: LightingPreset;
}

export const DEFAULT_SIM_SETTINGS: SimSettings = {
  wind: 'light',
  flightModel: 'assist',
  elevatorMode: 'normal',
  lighting: 'daylight',
};

export interface TelemetrySnapshot {
  phase: SimPhase;
  airspeedKt: number;
  groundSpeedKt: number;
  altitudeFt: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  throttlePct: number;
  verticalSpeedFpm: number;
  brakeOn: boolean;
  gearDown: boolean;
  flapsDeg: number;
  onGround: boolean;
  stallWarning: boolean;
  cameraMode: SimCameraMode;
  photoMode: boolean;
  distanceFt: number;
  airborneTimeSec: number;
  endReason: string | null;
  bestDistanceFt: number;
  bestTimeSec: number;
}

export interface PartInfo {
  id: string;
  name: string;
  category: string;
  summary: string;
  spec: string;
}

export const PART_CATALOG: Record<string, PartInfo> = {
  fuselage: {
    id: 'fuselage',
    name: 'Double-Deck Fuselage',
    category: 'Airframe',
    summary: 'Full-length twin-deck aluminum-GLARE composite hull in classic Lufthansa D-AIMD "Tokio" livery.',
    spec: '72.72 m length · 7.14 m width · 8.41 m height',
  },
  cockpit: {
    id: 'cockpit',
    name: 'Mid-Level Flight Deck',
    category: 'Avionics',
    summary: 'Positioned between the main and upper decks for common pilot type rating with the A330/A340 family.',
    spec: '6-pane flat windshield · 8 LCD displays · Sidestick fly-by-wire',
  },
  wing_port: {
    id: 'wing_port',
    name: 'Supercritical Main Wing (Port)',
    category: 'Aerodynamics',
    summary: '845 m² planform with 33.5° quarter-chord sweep, Yehudi trailing-edge fillet, and 5.6° dihedral.',
    spec: '79.75 m total span · 6 flap-track canoes per side',
  },
  wing_starboard: {
    id: 'wing_starboard',
    name: 'Supercritical Main Wing (Starboard)',
    category: 'Aerodynamics',
    summary: '845 m² planform with 33.5° quarter-chord sweep, Yehudi trailing-edge fillet, and 5.6° dihedral.',
    spec: '79.75 m total span · 6 flap-track canoes per side',
  },
  wingtip_fence: {
    id: 'wingtip_fence',
    name: 'Wingtip Fence',
    category: 'Aerodynamics',
    summary: 'Signature double-ended arrow fence extending above and below the tip to reduce vortex drag.',
    spec: '2.6 m total height · Red port / Green starboard nav lights',
  },
  engine: {
    id: 'engine',
    name: 'Rolls-Royce Trent 970-84',
    category: 'Propulsion',
    summary: 'High-bypass three-shaft turbofan with 24 swept wide-chord titanium fan blades and spiral spinner.',
    spec: '2.95 m fan diameter · 310–340 kN thrust per engine',
  },
  vstab: {
    id: 'vstab',
    name: 'Vertical Stabilizer & Tail Fin',
    category: 'Empennage',
    summary: 'Deep midnight-blue Lufthansa crane fin housing twin upper/lower rudders and tail camera pod.',
    spec: '24.09 m overall height · 122 m² fin area',
  },
  hstab: {
    id: 'hstab',
    name: 'Horizontal Stabilizer',
    category: 'Empennage',
    summary: 'Trimmable swept tailplane containing internal trim fuel tank and dual articulated elevators.',
    spec: '30.40 m span · 205 m² area · 7.5° dihedral',
  },
  nose_gear: {
    id: 'nose_gear',
    name: 'Nose Landing Gear (NLG)',
    category: 'Undercarriage',
    summary: 'Forward-retracting twin-wheel steerable oleo strut carrying dual taxi and runway turnoff lights.',
    spec: '2 wheels · 1.24 m tire diameter · 31.9 m wheelbase',
  },
  body_gear: {
    id: 'body_gear',
    name: 'Body Landing Gear (BLG)',
    category: 'Undercarriage',
    summary: 'Belly-mounted 6-wheel bogies engineered to distribute up to 575 tonnes maximum takeoff weight.',
    spec: '12 wheels (2 × 6) · Steerable rear axles · 1.40 m tires',
  },
  wing_gear: {
    id: 'wing_gear',
    name: 'Wing Landing Gear (WLG)',
    category: 'Undercarriage',
    summary: 'Inward-retracting 4-wheel wing-mounted bogies defining the wide 14.3 m outer main track.',
    spec: '8 wheels (2 × 4) · 14.3 m track · Carbon disc brakes',
  },
  interior: {
    id: 'interior',
    name: 'Dual-Deck Cabin & Hold',
    category: 'Interior',
    summary: 'Main deck, upper deck, sweeping forward grand staircase, and lower-deck LD3 cargo containers.',
    spec: '509 seats (Lufthansa config) · 550 m² cabin floor',
  },
};

export const RUNWAY_START_Z = -1350;
export const RUNWAY_LENGTH = 3600;
export const RUNWAY_WIDTH = 64;
