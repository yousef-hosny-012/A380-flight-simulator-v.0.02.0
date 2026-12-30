# Airbus A380-841 Flight Simulator

A real-time, 1:1 scale **Three.js** 3D model and accessible flight simulator featuring the **Lufthansa Airbus A380-841 (`D-AIMD` "Tokio")** on a 3.6 km **Frankfurt Airport Runway 25C**.

Built with procedural geometry, zero external texture assets, PBR studio/sky lighting, and intuitive keyboard controls designed for immediate takeoff, rotation, banked flight, and landing.

![Three.js](https://img.shields.io/badge/Three.js-WebGL2-black?logo=three.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)

---

## Highlights

- **1:1 Scale Procedural Airframe** (`1 Three.js unit = 1 meter`) modeled to real Airbus A380-841 dimensions:
  - **Length:** 72.72 m
  - **Wingspan:** 79.75 m (supercritical lofted wing, Yehudi trailing-edge fillet, 5.6° dihedral, double-ended wingtip fences)
  - **Height:** 24.09 m (midnight-blue Lufthansa crane tail fin with articulated rudder and tail camera pod)
  - **Horizontal Stabilizer:** 30.40 m span with articulated elevators
- **4× Rolls-Royce Trent 970-84 Turbofans:** Acoustic nacelle barrels, brushed titanium intake lips, 24-blade rotating wide-chord fans, black-and-white spiral spinners, inconel exhaust nozzles, and deployable thrust reverser cowls.
- **22-Wheel Landing Gear:** Grounded twin-wheel steerable nose gear, dual 6-wheel body bogies (12 wheels), and dual 4-wheel wing bogies (8 wheels) with animated retraction and bay doors.
- **Zero-Asset Procedural PBR Textures:** Generated via HTML5 Canvas at runtime — classic Lufthansa `D-AIMD` "Tokio" fuselage livery, crane tail fin, wing walkways, engine decals, spiral spinners, concrete runway markings, and night-lit cabin window emissive maps.
- **Playable Flight Physics:** Adjustable throttle, parking brake hold on Runway 25C threshold, smooth takeoff rotation (`Vr ≈ 130 kt`), coordinated bank turns, wing flex, landing gear squat switch, flaps (`0° / 15° / 30°`), wind presets, and two flight models (*Pilot Assist* and *Heavy Jet*).
- **Airfield Environment & Lighting:** 3,600 m × 64 m asphalt runway with `25C` piano keys, parallel taxiway, hangars, ATC tower, runway edge lights, instanced pine groves, cloud layer, and *Daylight*, *Golden Hour*, and *Night* presets.
- **Interactive Part Inspection & Multi-Camera Views:** Click any aircraft component during flight to inspect its specifications, and cycle smoothly through **Chase**, **Cockpit**, **Tripod**, and **Orbit** cameras.

---

## Keyboard Controls

| Key | Action |
| :--- | :--- |
| **`R`** / **`F`** | Throttle up / down (hold to spool engines) |
| **`Space`** | Release / toggle parking brake |
| **`W`** / **`S`** (or **`↑`** / **`↓`**) | Elevator — pitch nose down / up *(configurable in menu)* |
| **`A`** / **`D`** (or **`←`** / **`→`**) | Ailerons + coupled rudder — bank and turn left / right |
| **`Q`** / **`E`** | Extra rudder yaw left / right (ground steering in roll) |
| **`G`** | Retract / extend 22-wheel landing gear *(airborne only)* |
| **`V`** | Cycle flaps (`0°` → `15°` → `30°`) |
| **`C`** | Cycle camera (*Chase*, *Cockpit*, *Tripod*, *Orbit*) |
| **`P`** | Toggle classic monochrome photograph mode |
| **`N`** | Reset aircraft to Runway 25C threshold (new attempt) |
| **`Esc`** | Return to flight setup briefing screen |

### Pilot's Quick Start Checklist

1. Hold **`R`** to advance the four Trent 970 engines to full throttle.
2. Press **`Space`** to release the parking brake and begin the takeoff roll.
3. At approximately **130 kt**, pull back smoothly with **`S`** / **`↓`** to rotate.
4. Once airborne, press **`G`** to retract the landing gear and bank gently with **`A`** / **`D`**.

---

## Flight Setup Options

Before taking off, you can configure:

- **Wind:** `Calm` (0 kt), `Light` (10 kt), `Fresh` (18 kt), `Frankfurt` (24 kt crosswind breeze)
- **Flight Model:** `Pilot Assist` (steadier pitch & auto-trim turns) or `Heavy Jet` (heavier inertia & stall feel)
- **Elevator Mode:** `↑ Nose Down` (stick forward) or `↑ Nose Up` (inverted)
- **Personal Best:** Automatically saved in browser `localStorage` (longest distance in feet and airborne duration in seconds).

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** 9+

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/<your-repo-name>.git
cd <your-repo-name>

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL printed by Vite (defaults to `http://localhost:3000`).

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Vite dev server on port 3000 |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run clean` | Removes `dist/` build artifacts |

---

## Project Structure

```text
├── index.html                        # Entry HTML & Google Fonts (Playfair Display, Source Serif 4, DM Sans, IBM Plex Mono)
├── package.json                      # Dependencies & scripts
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite + React + Tailwind v4 configuration
└── src/
    ├── main.tsx                      # React root mount
    ├── index.css                     # Tailwind CSS v4 imports, typography classes & keycap styling
    ├── App.tsx                       # Start briefing overlay, Pilot's Checklist, flight HUD & end modal
    └── a380/
        ├── specs.ts                  # Exact A380-841 dimensions, wind/model options, telemetry types & part catalog
        ├── geometryHelpers.ts        # Mathematical lofted fuselage, supercritical wing & vertical fin builders
        ├── textures.ts               # Procedural HTML5 Canvas PBR livery, tail crane, wing, nacelle & apron textures
        ├── buildFuselageAndTail.ts   # Fuselage hull, 6-pane cockpit, belly fairing, crane tail, rudder & elevators
        ├── buildWingsAndEngines.ts   # Supercritical wings, wingtip fences, flap canoes & 4× Trent 970 turbofans
        ├── buildLandingGear.ts       # 22-wheel undercarriage (NLG, 2×6 BLG, 2×4 WLG) with retraction pivots
        ├── buildInteriorCutaway.ts   # Dual-deck cabin floors, instanced seating, grand staircase & LD3 cargo hold
        ├── buildEnvironment.ts       # 3.6 km Runway 25C, hangars, ATC tower, pine groves, clouds & lighting rig
        └── A380Scene.ts              # Main Three.js scene controller, physics loop, cameras, raycasting & disposal
```

---

## Tech Stack

- **[Three.js](https://threejs.org/)** — WebGL2 rendering, `RoomEnvironment` PMREM reflections, `OrbitControls`, `InstancedMesh`, and procedural `BufferGeometry` / `LatheGeometry` / `ExtrudeGeometry`
- **[React 19](https://react.dev/)** & **[TypeScript](https://www.typescriptlang.org/)** — Isolated canvas lifecycle and live telemetry HUD
- **[Tailwind CSS v4](https://tailwindcss.com/)** — Clean styling and responsive overlays
- **[Lucide React](https://lucide.dev/)** — Crisp UI iconography
- **[Vite 8](https://vite.dev/)** — Fast dev server and production bundling

---

## Technical Notes

- **Zero External 3D Assets:** All aircraft geometry, surface maps, panel lines, liveries, and scenery are generated mathematically at runtime with zero external `.glb`, `.png`, or `.hdr` dependencies.
- **Software WebGL Safeguard:** Automatically detects software renderers (e.g., SwiftShader/llvmpipe) to adjust pixel ratio, antialiasing, shadows, and frame pacing without altering scene detail.
- **Performance:** Repeated assets (seats, cargo containers, fuselage ribs, runway lights, trees, and clouds) use `THREE.InstancedMesh`, and render-loop math reuses pre-allocated vectors to avoid garbage collection pressure.

---

## License

Licensed under the **Apache License 2.0** (`SPDX-License-Identifier: Apache-2.0`).

*Aircraft dimensions and livery details represent a procedural fan-made simulation inspired by the Airbus A380-841 and are not affiliated with Airbus SE, Deutsche Lufthansa AG, or Rolls-Royce plc.*
