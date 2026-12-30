import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { A380SceneController } from './a380/A380Scene';
import {
  DEFAULT_SIM_SETTINGS,
  PartInfo,
  SimCameraMode,
  SimSettings,
  TelemetrySnapshot,
  WIND_OPTIONS,
} from './a380/specs';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  phase: 'briefing',
  airspeedKt: 0,
  groundSpeedKt: 0,
  altitudeFt: 0,
  headingDeg: 0,
  pitchDeg: 0,
  rollDeg: 0,
  throttlePct: 14,
  verticalSpeedFpm: 0,
  brakeOn: true,
  gearDown: true,
  flapsDeg: 15,
  onGround: true,
  stallWarning: false,
  cameraMode: 'chase',
  photoMode: false,
  distanceFt: 0,
  airborneTimeSec: 0,
  endReason: null,
  bestDistanceFt: 0,
  bestTimeSec: 0,
};

const CAMERA_LABELS: Record<SimCameraMode, string> = {
  chase: 'Chase',
  pilot: 'Cockpit',
  tripod: 'Tripod',
  orbit: 'Orbit',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<A380SceneController | null>(null);

  const [settings, setSettings] = useState<SimSettings>(DEFAULT_SIM_SETTINGS);
  const [tel, setTel] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [selectedPart, setSelectedPart] = useState<PartInfo | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const controller = new A380SceneController(el, {
      onTelemetry: (snap) => setTel(snap),
      onPartSelect: (part) => setSelectedPart(part),
      onContextLost: () => setContextLost(true),
    });
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.updateSettings(settings);
  }, [settings]);

  const updateSettings = (patch: Partial<SimSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none bg-[#162230]">
      {/* Isolated WebGL canvas container (photo mode applies subtle archival CSS filter) */}
      <div
        ref={mountRef}
        className={`w-full h-full transition-[filter] duration-300 ${tel.photoMode ? 'photo-filter' : ''}`}
      />

      {/* Soft archival vignette frame during photo mode */}
      {tel.photoMode && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{ boxShadow: 'inset 0 0 110px rgba(10, 8, 6, 0.72)' }}
        />
      )}

      {/* ============ BRIEFING / START SCREEN (matching attached reference layout) ============ */}
      {tel.phase === 'briefing' && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center px-6 md:px-14 py-6 overflow-y-auto"
          style={{
            background:
              'linear-gradient(90deg, rgba(16, 22, 30, 0.72) 0%, rgba(16, 22, 30, 0.32) 56%, rgba(16, 22, 30, 0.45) 100%)',
          }}
        >
          <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left column: Title, Story, Wind, Flight Model, Elevator, Start CTA */}
            <div className="lg:col-span-7 text-[#f3ead8]">
              <div className="flex items-center gap-3 text-[11px] font-ui tracking-[0.2em] text-[#e0b868]">
                <span className="h-px w-8 bg-[#e0b868]/70" aria-hidden="true" />
                <span>FRANKFURT AIRPORT · RUNWAY 25C</span>
              </div>

              <h1 className="font-display text-5xl sm:text-6xl font-bold leading-[0.95] tracking-tight mt-3 text-[#f6eedb]">
                Airbus A380
              </h1>
              <p className="font-ui text-base sm:text-lg tracking-[0.24em] text-[#dfd5bf] mt-2">
                D-AIMD · FLIGHT SIMULATOR
              </p>

              <p className="mt-4 max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#ece3cf]/92">
                Four Rolls-Royce Trent 970 turbofans, 79.75 m of supercritical wing, and 575 tonnes
                of aluminum and carbon composite aligned on Runway 25C. Spool up the engines,
                release the parking brake, and rotate smoothly into the sky.
              </p>

              {/* Wind Selector */}
              <div className="mt-6">
                <p className="font-ui text-[11px] tracking-[0.18em] text-[#e0b868] mb-2">WIND</p>
                <div className="flex flex-wrap gap-2">
                  {WIND_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => updateSettings({ wind: w.id })}
                      className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        settings.wind === w.id
                          ? 'bg-[#b6914d]/35 border-[#e8c67c] text-[#fff8e8]'
                          : 'bg-[#1a222d]/55 border-[#d8c8a8]/35 text-[#e6dcc6] hover:bg-[#232e3d]/70'
                      }`}
                    >
                      <div className="text-xs font-ui font-semibold leading-tight">{w.label}</div>
                      <div className="text-[11px] font-mono-num opacity-80 mt-0.5">{w.speedKt} kt</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Flight Model + Elevator Selectors */}
              <div className="mt-5 flex flex-wrap gap-6">
                <div>
                  <p className="font-ui text-[11px] tracking-[0.18em] text-[#e0b868] mb-2">
                    FLIGHT MODEL
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateSettings({ flightModel: 'assist' })}
                      className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        settings.flightModel === 'assist'
                          ? 'bg-[#b6914d]/35 border-[#e8c67c] text-[#fff8e8]'
                          : 'bg-[#1a222d]/55 border-[#d8c8a8]/35 text-[#e6dcc6] hover:bg-[#232e3d]/70'
                      }`}
                    >
                      <div className="text-xs font-ui font-semibold">Pilot Assist</div>
                      <div className="text-[10px] font-ui opacity-80 mt-0.5">Steadier pitch &amp; turns</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ flightModel: 'realistic' })}
                      className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        settings.flightModel === 'realistic'
                          ? 'bg-[#b6914d]/35 border-[#e8c67c] text-[#fff8e8]'
                          : 'bg-[#1a222d]/55 border-[#d8c8a8]/35 text-[#e6dcc6] hover:bg-[#232e3d]/70'
                      }`}
                    >
                      <div className="text-xs font-ui font-semibold">Heavy Jet</div>
                      <div className="text-[10px] font-ui opacity-80 mt-0.5">Heavier inertia &amp; stalls</div>
                    </button>
                  </div>
                </div>

                <div>
                  <p className="font-ui text-[11px] tracking-[0.18em] text-[#e0b868] mb-2">
                    ELEVATOR
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateSettings({ elevatorMode: 'normal' })}
                      className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        settings.elevatorMode === 'normal'
                          ? 'bg-[#b6914d]/35 border-[#e8c67c] text-[#fff8e8]'
                          : 'bg-[#1a222d]/55 border-[#d8c8a8]/35 text-[#e6dcc6] hover:bg-[#232e3d]/70'
                      }`}
                    >
                      <div className="text-xs font-ui font-semibold">↑ Nose Down</div>
                      <div className="text-[10px] font-ui opacity-80 mt-0.5">Stick forward</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ elevatorMode: 'inverted' })}
                      className={`px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                        settings.elevatorMode === 'inverted'
                          ? 'bg-[#b6914d]/35 border-[#e8c67c] text-[#fff8e8]'
                          : 'bg-[#1a222d]/55 border-[#d8c8a8]/35 text-[#e6dcc6] hover:bg-[#232e3d]/70'
                      }`}
                    >
                      <div className="text-xs font-ui font-semibold">↑ Nose Up</div>
                      <div className="text-[10px] font-ui opacity-80 mt-0.5">Inverted</div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Start CTA + Personal Best */}
              <div className="mt-7 flex flex-wrap items-center gap-6">
                <button
                  type="button"
                  onClick={() => controllerRef.current?.startFlight()}
                  className="px-7 py-3.5 rounded bg-[#d9aa52] hover:bg-[#e5ba68] text-[#1a1610] font-ui text-sm font-semibold tracking-[0.16em] shadow-xl border border-[#f2d69b] transition-colors cursor-pointer whitespace-nowrap"
                >
                  TAKE TO THE AIR
                </button>
                <div className="text-xs text-[#e0d4bc]">
                  <div className="font-ui tracking-[0.16em] text-[#e0b868] text-[10px]">
                    PERSONAL BEST
                  </div>
                  <div className="font-mono-num text-sm mt-0.5">
                    {tel.bestDistanceFt} ft · {tel.bestTimeSec.toFixed(1)} s
                  </div>
                </div>
              </div>
            </div>

            {/* Right column: Pilot's Checklist Card */}
            <aside className="lg:col-span-5 rounded-lg border border-[#d8c296]/35 bg-[#1b222c]/92 p-6 text-[#f2e8d4] shadow-2xl">
              <h2 className="font-ui text-xs font-semibold tracking-[0.2em] text-[#e0b868] mb-4">
                PILOT&apos;S CHECKLIST
              </h2>

              <ol className="space-y-2.5 text-[13px] leading-snug text-[#efe5d1]">
                <li className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-[#e0b868] font-semibold">1.</span>
                  <span>Hold</span>
                  <kbd className="keycap">R</kbd>
                  <span>— open the throttle to full.</span>
                </li>
                <li className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-[#e0b868] font-semibold">2.</span>
                  <span>Press</span>
                  <kbd className="keycap">Space</kbd>
                  <span>— release the parking brake.</span>
                </li>
                <li className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-[#e0b868] font-semibold">3.</span>
                  <span>At ~130 kt, pull back:</span>
                  <kbd className="keycap">S</kbd>
                  <span>/</span>
                  <kbd className="keycap">↓</kbd>
                </li>
                <li className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono-num text-[#e0b868] font-semibold">4.</span>
                  <span>Climb smoothly &amp; bank gently with</span>
                  <kbd className="keycap">A</kbd>
                  <kbd className="keycap">D</kbd>
                </li>
              </ol>

              <div className="my-4 h-px bg-[#d8c296]/22" />

              <div className="space-y-2 text-[12.5px] text-[#e8dec9]">
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">W</kbd>
                    <kbd className="keycap">S</kbd>
                  </span>
                  <span>Elevator — nose down / up</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">A</kbd>
                    <kbd className="keycap">D</kbd>
                  </span>
                  <span>Ailerons + coupled rudder (bank)</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">Q</kbd>
                    <kbd className="keycap">E</kbd>
                  </span>
                  <span>Extra rudder</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">R</kbd>
                    <kbd className="keycap">F</kbd>
                  </span>
                  <span>Throttle up / down</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">C</kbd>
                  </span>
                  <span>Camera · chase, cockpit, tripod, orbit</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">P</kbd>
                  </span>
                  <span>Classic photograph mode</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">N</kbd>
                  </span>
                  <span>New attempt</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="flex gap-1 w-14 shrink-0">
                    <kbd className="keycap">G</kbd>
                    <kbd className="keycap">V</kbd>
                  </span>
                  <span>Landing gear · flaps (0 / 15 / 30°)</span>
                </div>
              </div>

              <div className="my-4 h-px bg-[#d8c296]/22" />

              <dl className="grid grid-cols-2 gap-y-1.5 text-xs">
                <dt className="text-[#c9beaa]">Wingspan</dt>
                <dd className="text-right font-mono-num text-[#f5ecd9]">79.75 m</dd>
                <dt className="text-[#c9beaa]">Length</dt>
                <dd className="text-right font-mono-num text-[#f5ecd9]">72.72 m</dd>
                <dt className="text-[#c9beaa]">Max takeoff weight</dt>
                <dd className="text-right font-mono-num text-[#f5ecd9]">575 t</dd>
                <dt className="text-[#c9beaa]">Engines</dt>
                <dd className="text-right font-mono-num text-[#f5ecd9]">4 × Trent 970</dd>
                <dt className="text-[#c9beaa]">Rotate speed</dt>
                <dd className="text-right font-mono-num text-[#f5ecd9]">≈ 130 kt</dd>
              </dl>
            </aside>
          </div>
        </div>
      )}

      {/* ============ ACTIVE IN-FLIGHT HUD (minimal, unobtrusive) ============ */}
      {tel.phase !== 'briefing' && (
        <>
          {/* Top-left compact flight instruments */}
          <div className="fixed top-4 left-4 z-20 rounded-md border border-white/15 bg-[#0e1726]/85 px-4 py-2.5 text-slate-100 shadow-lg">
            <div className="flex items-center gap-4 flex-wrap">
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">SPEED</div>
                <div className="font-mono-num text-base font-medium leading-tight">
                  {tel.airspeedKt} <span className="text-[11px] text-slate-400">kt</span>
                </div>
              </div>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">ALTITUDE</div>
                <div className="font-mono-num text-base font-medium leading-tight">
                  {tel.altitudeFt} <span className="text-[11px] text-slate-400">ft</span>
                </div>
              </div>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">THROTTLE</div>
                <div className="font-mono-num text-base font-medium leading-tight text-[#f4c668]">
                  {tel.throttlePct}%
                </div>
              </div>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">HEADING</div>
                <div className="font-mono-num text-base font-medium leading-tight">
                  {String(tel.headingDeg).padStart(3, '0')}°
                </div>
              </div>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">PITCH / BANK</div>
                <div className="font-mono-num text-base font-medium leading-tight">
                  {tel.pitchDeg}° / {tel.rollDeg}°
                </div>
              </div>
              <span className="h-6 w-px bg-white/12" aria-hidden="true" />
              <div>
                <div className="font-ui text-[10px] tracking-wider text-slate-400">FLIGHT</div>
                <div className="font-mono-num text-sm leading-tight">
                  {tel.distanceFt} ft · {tel.airborneTimeSec.toFixed(1)} s
                </div>
              </div>
            </div>
          </div>

          {/* Top-right slim quick actions */}
          <div className="fixed top-4 right-4 z-20 flex items-center gap-1.5 font-ui text-xs">
            <button
              type="button"
              onClick={() => controllerRef.current?.cycleCamera()}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0e1726]/85 text-slate-100 hover:bg-[#1a2940] transition-colors cursor-pointer whitespace-nowrap"
            >
              Cam: {CAMERA_LABELS[tel.cameraMode]} [C]
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.toggleGear()}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0e1726]/85 text-slate-100 hover:bg-[#1a2940] transition-colors cursor-pointer whitespace-nowrap"
            >
              Gear: {tel.gearDown ? 'Down' : 'Up'} [G]
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.cycleFlaps()}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0e1726]/85 text-slate-100 hover:bg-[#1a2940] transition-colors cursor-pointer whitespace-nowrap"
            >
              Flaps: {tel.flapsDeg}° [V]
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.cycleLighting()}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0e1726]/85 text-slate-100 hover:bg-[#1a2940] transition-colors cursor-pointer whitespace-nowrap"
            >
              {settings.lighting === 'daylight'
                ? 'Daylight'
                : settings.lighting === 'golden'
                ? 'Golden'
                : 'Night'}
            </button>
            <button
              type="button"
              onClick={() => controllerRef.current?.openBriefing()}
              className="px-3 py-1.5 rounded border border-white/15 bg-[#0e1726]/85 text-slate-200 hover:bg-[#1a2940] transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu [Esc]
            </button>
          </div>

          {/* Gentle status prompt (Brake held / Rotate Vr / Stall warning) */}
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1.5">
            {tel.onGround && tel.brakeOn && tel.throttlePct >= 20 && (
              <div className="px-4 py-1.5 rounded border border-[#e8c67c]/65 bg-[#0e1726]/88 text-[#f8e1a6] font-ui text-xs tracking-wide">
                Parking brake set — press <strong className="font-mono-num">Space</strong> to release
              </div>
            )}
            {tel.onGround && !tel.brakeOn && tel.airspeedKt >= 118 && (
              <div className="px-4 py-1.5 rounded border border-sky-300/60 bg-[#0e1726]/88 text-sky-100 font-ui text-xs tracking-wide">
                Rotate! Pull back with <strong className="font-mono-num">S</strong> /{' '}
                <strong className="font-mono-num">↓</strong>
              </div>
            )}
            {tel.stallWarning && (
              <div className="px-4 py-1.5 rounded border border-red-400/75 bg-red-950/90 text-red-100 font-ui text-xs font-semibold tracking-wider">
                STALL WARNING — LOWER NOSE (W) &amp; INCREASE THROTTLE (R)
              </div>
            )}
          </div>

          {/* Bottom slim keybar */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-md border border-white/15 bg-[#0e1726]/84 text-slate-200 font-ui text-[11px] whitespace-nowrap">
            <span>
              <strong className="text-[#f4c668] font-mono-num">R/F</strong> Throttle
            </span>
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[#f4c668] font-mono-num">Space</strong>{' '}
              <button
                type="button"
                onClick={() => controllerRef.current?.toggleBrake()}
                className="underline decoration-dotted cursor-pointer"
              >
                Brake {tel.brakeOn ? 'ON' : 'OFF'}
              </button>
            </span>
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[#f4c668] font-mono-num">W/S</strong> Pitch
            </span>
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[#f4c668] font-mono-num">A/D</strong> Bank
            </span>
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[#f4c668] font-mono-num">Q/E</strong> Rudder
            </span>
            <span className="opacity-40">·</span>
            <button
              type="button"
              onClick={() => controllerRef.current?.togglePhotoMode()}
              className="cursor-pointer hover:text-white"
            >
              <strong className="text-[#f4c668] font-mono-num">P</strong> Photo
            </button>
            <span className="opacity-40">·</span>
            <button
              type="button"
              onClick={() => controllerRef.current?.resetFlight('active')}
              className="cursor-pointer hover:text-white"
            >
              <strong className="text-[#f4c668] font-mono-num">N</strong> Reset
            </button>
          </div>
        </>
      )}

      {/* Touchdown / End-of-flight overlay */}
      {tel.phase === 'ended' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c131d]/65 p-6">
          <div className="max-w-md w-full rounded-lg border border-[#d8c296]/45 bg-[#19212c] p-6 text-center text-[#f4ebd8] shadow-2xl">
            <h2 className="font-display text-2xl font-bold">Flight Ended</h2>
            <p className="mt-2 text-sm text-[#ddd2bc]">{tel.endReason}</p>
            <p className="mt-3 font-mono-num text-sm text-[#f0cb75]">
              Distance {tel.distanceFt} ft · Airborne {tel.airborneTimeSec.toFixed(1)} s
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => controllerRef.current?.resetFlight('active')}
                className="px-5 py-2.5 rounded bg-[#d9aa52] hover:bg-[#e5ba68] text-[#1a1610] font-ui text-xs font-semibold tracking-wider cursor-pointer"
              >
                New Attempt [N]
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.openBriefing()}
                className="px-4 py-2.5 rounded border border-white/25 text-slate-200 hover:bg-white/10 font-ui text-xs cursor-pointer"
              >
                Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Optional clickable part inspector card */}
      {selectedPart && tel.phase === 'active' && (
        <div className="fixed bottom-16 left-4 z-20 max-w-xs rounded-md border border-white/15 bg-[#0e1726]/90 p-3 text-slate-100 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-ui text-[10px] tracking-wider text-[#f4c668]">
                {selectedPart.category}
              </p>
              <h3 className="font-ui text-xs font-semibold mt-0.5">{selectedPart.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPart(null)}
              aria-label="Close component details"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-1 font-ui text-[11px] leading-snug text-slate-300">
            {selectedPart.summary}
          </p>
        </div>
      )}

      {/* WebGL context-loss fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1c38] text-white p-6 text-center">
          <div className="max-w-sm">
            <h2 className="font-display text-lg font-semibold">3D Renderer Paused</h2>
            <p className="mt-2 font-ui text-sm text-slate-300">
              The graphics context was interrupted. Refresh the page to restore the simulator.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
