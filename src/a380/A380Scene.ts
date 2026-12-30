import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DEFAULT_SIM_SETTINGS,
  LightingPreset,
  PART_CATALOG,
  PartInfo,
  RUNWAY_START_Z,
  SimCameraMode,
  SimPhase,
  SimSettings,
  TelemetrySnapshot,
  WIND_OPTIONS,
} from './specs';
import { createA380Textures } from './textures';
import { buildFuselageAndTail } from './buildFuselageAndTail';
import { buildWingsAndEngines } from './buildWingsAndEngines';
import { buildLandingGear } from './buildLandingGear';
import { buildInteriorCutaway } from './buildInteriorCutaway';
import { buildEnvironment } from './buildEnvironment';

// Reusable scratch math objects (zero GC allocations inside render loop!)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _mouse = new THREE.Vector2();

const STORAGE_BEST_DIST = 'a380_sim_best_dist_ft';
const STORAGE_BEST_TIME = 'a380_sim_best_time_s';
const CAMERA_ORDER: SimCameraMode[] = ['chase', 'pilot', 'tripod', 'orbit'];
const M_PER_SEC_TO_KT = 1.943844;
const M_TO_FT = 3.28084;

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class A380SceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private lastTelemetryEmit = 0;

  // Callbacks to React shell
  private onTelemetry?: (snap: TelemetrySnapshot) => void;
  private onPartSelect?: (info: PartInfo | null) => void;
  private onContextLost?: () => void;

  // Simulator configuration & state
  private settings: SimSettings = { ...DEFAULT_SIM_SETTINGS };
  private phase: SimPhase = 'briefing';
  private cameraMode: SimCameraMode = 'chase';
  private photoMode = false;
  private lightsOn = true;
  private endReason: string | null = null;

  // Flight physics state (right-handed, nose along +Z, +X = pilot LEFT, -X = pilot RIGHT)
  private pos = new THREE.Vector3(0, 0, RUNWAY_START_Z);
  private yaw = 0; // +yaw turns LEFT (+X)
  private pitch = 0; // -pitch tilts nose UP (+Y), +pitch tilts nose DOWN (-Y)
  private roll = 0; // +roll banks RIGHT (-X wing down), -roll banks LEFT (+X wing down)
  private speedMs = 0; // ground forward speed (m/s)
  private vertSpeedMs = 0;
  private throttle = 0.0; // 0..1
  private brakeOn = true;
  private gearDown = true;
  private flapsStep = 1; // 0=0°, 1=15° takeoff, 2=30° approach
  private onGround = true;
  private stallWarning = false;
  private airborneTimeSec = 0;
  private maxDistanceM = 0;
  private bestDistanceFt = 0;
  private bestTimeSec = 0;

  // Smoothly damped control surface visuals
  private gearAnim = 1;
  private flapsAnim = 0.45;
  private rudderVisual = 0;
  private elevatorVisual = 0;
  private aileronVisual = 0;
  private spoilerVisual = 0;
  private reverserVisual = 0;
  private cabinGlowAnim = 0;
  private wingFlexAnim = 0;

  // Tripod camera fixed anchor position
  private tripodPos = new THREE.Vector3(-92, 16, RUNWAY_START_Z + 680);

  // Active keyboard inputs
  private keys = new Set<string>();

  // Scene sub-assemblies
  private aircraftRoot: THREE.Group;
  private textures: ReturnType<typeof createA380Textures>;
  private fuselageRig: ReturnType<typeof buildFuselageAndTail>;
  private wingsRig: ReturnType<typeof buildWingsAndEngines>;
  private gearRig: ReturnType<typeof buildLandingGear>;
  private interiorRig: ReturnType<typeof buildInteriorCutaway>;
  private envRig: ReturnType<typeof buildEnvironment>;
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    callbacks: {
      onTelemetry?: (snap: TelemetrySnapshot) => void;
      onPartSelect?: (info: PartInfo | null) => void;
      onContextLost?: () => void;
    }
  ) {
    this.container = container;
    this.onTelemetry = callbacks.onTelemetry;
    this.onPartSelect = callbacks.onPartSelect;
    this.onContextLost = callbacks.onContextLost;
    this.isSoftwareGl = detectSoftwareGl();

    // Load personal best from localStorage
    try {
      this.bestDistanceFt = Number(localStorage.getItem(STORAGE_BEST_DIST) || 0) || 0;
      this.bestTimeSec = Number(localStorage.getItem(STORAGE_BEST_TIME) || 0) || 0;
    } catch {
      this.bestDistanceFt = 0;
      this.bestTimeSec = 0;
    }

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(this.renderer.domElement);

    // Scene & Studio Environment Map
    this.scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Camera
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 11000);
    this.camera.position.set(-64, 18, RUNWAY_START_Z + 52);

    // OrbitControls (used actively in 'orbit' & 'briefing' modes)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 7.5, RUNWAY_START_Z + 6);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 280;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.update();

    // Procedural Textures & Runway Environment
    this.textures = createA380Textures(this.renderer);
    this.envRig = buildEnvironment(this.scene, this.textures, this.renderer, this.isSoftwareGl);

    // Composite Airbus A380-841 Airframe
    this.aircraftRoot = new THREE.Group();
    this.aircraftRoot.name = 'Airbus_A380_841_D_AIMD';
    this.aircraftRoot.rotation.order = 'YXZ';

    this.fuselageRig = buildFuselageAndTail(this.textures, this.isSoftwareGl);
    this.wingsRig = buildWingsAndEngines(this.textures);
    this.gearRig = buildLandingGear();
    this.interiorRig = buildInteriorCutaway();
    this.interiorRig.group.visible = false;

    this.aircraftRoot.add(
      this.fuselageRig.group,
      this.wingsRig.group,
      this.gearRig.group,
      this.interiorRig.group
    );
    this.aircraftRoot.position.copy(this.pos);
    this.scene.add(this.aircraftRoot);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.handleResize = this.handleResize.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleContextLost = this.handleContextLost.bind(this);
    this.tick = this.tick.bind(this);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.emitTelemetry(true);
    this.tick();
  }

  public updateSettings(patch: Partial<SimSettings>) {
    const prevLight = this.settings.lighting;
    this.settings = { ...this.settings, ...patch };
    if (patch.lighting && patch.lighting !== prevLight) {
      this.envRig.applyPreset(patch.lighting);
    }
    this.emitTelemetry(true);
  }

  public startFlight() {
    this.resetFlight('active');
    this.cameraMode = 'chase';
    this.controls.enabled = false;
    this.camera.position.set(0, 19, RUNWAY_START_Z - 92);
    this.camera.lookAt(0, 7.5, RUNWAY_START_Z + 12);
    this.emitTelemetry(true);
  }

  public openBriefing() {
    this.resetFlight('briefing');
    this.controls.enabled = true;
    this.emitTelemetry(true);
  }

  public resetFlight(nextPhase: SimPhase = 'active') {
    this.phase = nextPhase;
    this.endReason = null;
    this.pos.set(0, 0, RUNWAY_START_Z);
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.speedMs = 0;
    this.vertSpeedMs = 0;
    this.throttle = nextPhase === 'active' ? 0.0 : 0.14;
    this.brakeOn = true;
    this.gearDown = true;
    this.gearAnim = 1;
    this.flapsStep = 1;
    this.onGround = true;
    this.stallWarning = false;
    this.airborneTimeSec = 0;
    this.maxDistanceM = 0;
    this.tripodPos.set(-92, 16, RUNWAY_START_Z + 680);
    this.controls.enabled = nextPhase === 'briefing' || this.cameraMode === 'orbit';
    this.aircraftRoot.position.copy(this.pos);
    this.aircraftRoot.rotation.set(0, 0, 0);
    this.emitTelemetry(true);
  }

  public cycleCamera() {
    const idx = CAMERA_ORDER.indexOf(this.cameraMode);
    this.cameraMode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    this.controls.enabled = this.cameraMode === 'orbit';
    if (this.cameraMode === 'tripod') {
      // Place camera slightly ahead and to the side of the aircraft for dramatic flyby!
      const sideX = this.pos.x + (Math.cos(this.yaw) * -95);
      const aheadZ = this.pos.z + (Math.cos(this.yaw) * 260);
      this.tripodPos.set(sideX, Math.max(14, this.pos.y * 0.4 + 12), aheadZ);
    }
    this.emitTelemetry(true);
  }

  public setCameraMode(mode: SimCameraMode) {
    this.cameraMode = mode;
    this.controls.enabled = mode === 'orbit';
    if (mode === 'tripod') {
      this.tripodPos.set(this.pos.x - 95, Math.max(14, this.pos.y * 0.4 + 12), this.pos.z + 260);
    }
    this.emitTelemetry(true);
  }

  public toggleBrake() {
    if (this.phase !== 'active') return;
    this.brakeOn = !this.brakeOn;
    this.emitTelemetry(true);
  }

  public toggleGear() {
    if (this.onGround && this.gearDown) return; // safety squat switch prevents retract on ground!
    this.gearDown = !this.gearDown;
    this.emitTelemetry(true);
  }

  public cycleFlaps() {
    this.flapsStep = (this.flapsStep + 1) % 3;
    this.emitTelemetry(true);
  }

  public togglePhotoMode() {
    this.photoMode = !this.photoMode;
    this.emitTelemetry(true);
  }

  public cycleLighting() {
    const order: LightingPreset[] = ['daylight', 'golden', 'night'];
    const idx = order.indexOf(this.settings.lighting);
    this.updateSettings({ lighting: order[(idx + 1) % order.length] });
  }

  public setThrottleDelta(delta: number) {
    this.throttle = THREE.MathUtils.clamp(this.throttle + delta, 0, 1);
    this.emitTelemetry(true);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;

    // Prevent arrow / space page scrolling
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (code === 'Space') {
        if (this.phase === 'briefing') this.startFlight();
        else if (this.phase === 'active') this.toggleBrake();
      } else if (code === 'KeyC') {
        this.cycleCamera();
      } else if (code === 'KeyP') {
        this.togglePhotoMode();
      } else if (code === 'KeyN') {
        this.resetFlight('active');
      } else if (code === 'KeyG') {
        this.toggleGear();
      } else if (code === 'KeyV') {
        this.cycleFlaps();
      } else if (code === 'Escape' && this.phase !== 'briefing') {
        this.openBriefing();
      }
    }

    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  private handleContextLost(e: Event) {
    e.preventDefault();
    this.onContextLost?.();
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerDown(e: PointerEvent) {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  }

  private handlePointerUp(e: PointerEvent) {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_mouse, this.camera);
    const hits = this.raycaster.intersectObject(this.aircraftRoot, true);
    if (hits.length > 0) {
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !obj.userData.partId) obj = obj.parent;
      const partId = obj?.userData?.partId as string | undefined;
      if (partId && PART_CATALOG[partId]) {
        this.onPartSelect?.(PART_CATALOG[partId]);
        return;
      }
    }
    this.onPartSelect?.(null);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepPhysics(dt: number) {
    const isAssist = this.settings.flightModel === 'assist';
    const windObj = WIND_OPTIONS.find((w) => w.id === this.settings.wind) ?? WIND_OPTIONS[1];
    const headwindMs = windObj.headwindKt / M_PER_SEC_TO_KT;
    const crosswindMs = windObj.crosswindKt / M_PER_SEC_TO_KT;

    // 1. Read keyboard inputs
    let pitchCmd = 0; // +1 = push nose down (+pitch), -1 = pull nose up (-pitch)
    let rollCmd = 0; // +1 = bank right (+roll), -1 = bank left (-roll)
    let yawCmd = 0; // +1 = rudder left (+yaw), -1 = rudder right (-yaw)

    if (this.phase === 'active') {
      // R / F: Throttle up / down
      if (this.keys.has('KeyR')) this.throttle = Math.min(1, this.throttle + 0.55 * dt);
      if (this.keys.has('KeyF')) this.throttle = Math.max(0, this.throttle - 0.55 * dt);

      // W / S (and ↑ / ↓): Elevator respecting selectable Elevator mode
      const pressForward = this.keys.has('KeyW') || this.keys.has('ArrowUp');
      const pressBack = this.keys.has('KeyS') || this.keys.has('ArrowDown');
      const rawElev = (pressForward ? 1 : 0) - (pressBack ? 1 : 0);
      pitchCmd = this.settings.elevatorMode === 'normal' ? rawElev : -rawElev;

      // A / D (and ← / →): Bank left / right (+ coupled turn)
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rollCmd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rollCmd += 1;

      // Q / E: Extra rudder (left / right)
      if (this.keys.has('KeyQ')) yawCmd += 1;
      if (this.keys.has('KeyE')) yawCmd -= 1;
    }

    // Visual control surface deflections
    this.rudderVisual = THREE.MathUtils.damp(this.rudderVisual, yawCmd - rollCmd * 0.35, 8, dt);
    this.elevatorVisual = THREE.MathUtils.damp(this.elevatorVisual, pitchCmd, 8, dt);
    this.aileronVisual = THREE.MathUtils.damp(this.aileronVisual, rollCmd, 8, dt);
    const spoilerTarget = this.onGround && this.brakeOn && this.speedMs > 18 ? 1 : 0;
    this.spoilerVisual = THREE.MathUtils.damp(this.spoilerVisual, spoilerTarget, 6, dt);
    this.reverserVisual = THREE.MathUtils.damp(
      this.reverserVisual,
      this.onGround && this.brakeOn && this.speedMs > 12 ? 1 : 0,
      5,
      dt
    );

    if (this.phase !== 'active') {
      // Gentle idle animation on runway during briefing/ended
      this.wingFlexAnim = THREE.MathUtils.damp(this.wingFlexAnim, 0, 3, dt);
      return;
    }

    // 2. Longitudinal acceleration (Thrust vs Drag vs Brakes vs Gravity)
    const maxAccel = isAssist ? 5.6 : 4.2; // crisp satisfying takeoff roll (~25–30 s to Vr!)
    const thrustAccel = this.throttle * maxAccel;
    const flapDrag = this.flapsStep * 0.00018;
    const gearDrag = this.gearDown ? 0.00022 : 0.0;
    const dragAccel = (0.00028 + flapDrag + gearDrag) * this.speedMs * this.speedMs;
    const gravityAccel = Math.sin(this.pitch) * 4.5; // +pitch (nose down) speeds up!
    const groundFriction = this.onGround ? (this.brakeOn ? 11.5 : 0.14) : 0;

    let netAccel = thrustAccel - dragAccel + gravityAccel - groundFriction;
    if (this.onGround && this.brakeOn && this.speedMs < 0.8 && thrustAccel < groundFriction) {
      this.speedMs = 0;
      netAccel = 0;
    }
    this.speedMs = THREE.MathUtils.clamp(this.speedMs + netAccel * dt, 0, 185);

    const airspeedMs = Math.max(0, this.speedMs + headwindMs * Math.cos(this.yaw));
    const airspeedKt = airspeedMs * M_PER_SEC_TO_KT;
    const vrKt = 132 - this.flapsStep * 10; // forgiving ~122–132 kt rotation speed!

    // 3. Pitch / Roll / Yaw dynamics
    if (this.onGround) {
      // Gentle nosewheel/rudder steering on ground
      const steerAuth = THREE.MathUtils.clamp(this.speedMs / 18, 0.25, 1.0);
      this.yaw += (yawCmd * 0.45 - rollCmd * 0.35) * steerAuth * dt;
      // Keep wings level on ground
      this.roll = THREE.MathUtils.damp(this.roll, 0, 6, dt);

      // Rotation authority ramps up near Vr
      if (airspeedKt > vrKt - 22 && pitchCmd < 0) {
        const rotRate = THREE.MathUtils.mapLinear(airspeedKt, vrKt - 22, vrKt + 25, 0.15, 0.55);
        this.pitch = THREE.MathUtils.clamp(
          this.pitch + pitchCmd * rotRate * dt,
          -0.21, // ~12° max safe takeoff rotation
          0.0
        );
      } else {
        this.pitch = THREE.MathUtils.damp(this.pitch, 0, 4.5, dt);
      }

      // Liftoff when airspeed exceeds rotation threshold and nose pitched up!
      if (airspeedKt >= vrKt && this.pitch < -0.055) {
        this.onGround = false;
        this.vertSpeedMs = Math.max(1.8, (-this.pitch) * this.speedMs * 0.55);
      }
      this.stallWarning = false;
    } else {
      // Airborne simple, intuitive flight physics
      const pitchSpeed = isAssist ? 0.46 : 0.62;
      const rollSpeed = isAssist ? 0.72 : 0.92;
      const maxBank = isAssist ? 0.58 : 0.85; // ~33° assist / ~49° realistic

      this.pitch = THREE.MathUtils.clamp(this.pitch + pitchCmd * pitchSpeed * dt, -0.46, 0.42);
      if (pitchCmd === 0 && isAssist) {
        // Pilot assist gently trims back toward level flight
        this.pitch = THREE.MathUtils.damp(this.pitch, -0.02, 0.65, dt);
      }

      this.roll = THREE.MathUtils.clamp(this.roll + rollCmd * rollSpeed * dt, -maxBank, maxBank);
      if (rollCmd === 0 && isAssist) {
        this.roll = THREE.MathUtils.damp(this.roll, 0, 1.35, dt);
      }

      // Coordinated bank turn + extra rudder (Q/E)
      // Positive roll (bank right) decreases yaw (turns right!)
      this.yaw += (-Math.sin(this.roll) * 0.48 + yawCmd * 0.28) * dt;

      // Simple lift & stall model
      const stallKt = 112 - this.flapsStep * 12;
      this.stallWarning = airspeedKt < stallKt;
      const liftRatio = THREE.MathUtils.clamp(airspeedKt / vrKt, 0.25, 1.35);

      let targetVS = -Math.sin(this.pitch) * this.speedMs * liftRatio * 0.68;
      if (this.stallWarning) {
        targetVS -= ((stallKt - airspeedKt) / 20) * 14.0;
        if (!isAssist) this.pitch = THREE.MathUtils.damp(this.pitch, 0.22, 1.2, dt);
      }
      // Subtle lift boost from flaps
      targetVS += this.flapsStep * 0.8;
      this.vertSpeedMs = THREE.MathUtils.damp(this.vertSpeedMs, targetVS, 2.8, dt);

      // Update altitude & track airborne time
      this.pos.y += this.vertSpeedMs * dt;
      this.airborneTimeSec += dt;

      // Check ground contact / touchdown
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        const descentFpm = Math.abs(this.vertSpeedMs * M_TO_FT * 60);
        if (!this.gearDown) {
          this.phase = 'ended';
          this.endReason = 'Belly landing — landing gear was retracted.';
          this.saveBest();
        } else if (descentFpm > 1350 || Math.abs(this.roll) > 0.42 || this.pitch > 0.22) {
          this.phase = 'ended';
          this.endReason = 'Hard touchdown — flare gently with S / ↓ and keep wings level.';
          this.saveBest();
        } else {
          // Smooth successful touchdown!
          this.onGround = true;
          this.vertSpeedMs = 0;
          this.pitch = 0;
          this.roll = 0;
        }
      }
    }

    // 4. Advance world position along heading + subtle crosswind drift when airborne
    const dx = Math.sin(this.yaw) * this.speedMs + (this.onGround ? 0 : crosswindMs * 0.35);
    const dz = Math.cos(this.yaw) * this.speedMs;
    this.pos.x += dx * dt;
    this.pos.z += dz * dt;

    // Track distance from Runway 25C threshold
    const dist = Math.hypot(this.pos.x, this.pos.z - RUNWAY_START_Z);
    if (dist > this.maxDistanceM) this.maxDistanceM = dist;

    // Aeroelastic upward wing flex increases with airspeed & lift!
    const flexTarget = this.onGround
      ? (airspeedKt / 200) * 0.015
      : 0.048 + Math.max(0, -this.pitch) * 0.06 + Math.sin(this.elapsed * 1.4) * 0.006;
    this.wingFlexAnim = THREE.MathUtils.damp(this.wingFlexAnim, flexTarget, 3.0, dt);

    // Update personal best live when airborne
    if (!this.onGround) {
      const distFt = Math.round(this.maxDistanceM * M_TO_FT);
      if (distFt > this.bestDistanceFt) this.bestDistanceFt = distFt;
      if (this.airborneTimeSec > this.bestTimeSec) this.bestTimeSec = this.airborneTimeSec;
    }
  }

  private saveBest() {
    try {
      localStorage.setItem(STORAGE_BEST_DIST, String(Math.round(this.bestDistanceFt)));
      localStorage.setItem(STORAGE_BEST_TIME, String(this.bestTimeSec.toFixed(1)));
    } catch {
      // ignore storage errors
    }
  }

  private updateVisuals(dt: number) {
    // 1. Place & orient aircraft root
    this.aircraftRoot.position.copy(this.pos);
    this.aircraftRoot.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');

    // Update ground contact shadow & directional shadow frustum anchor
    this.envRig.updateAnchor(this.pos.x, this.pos.y, this.pos.z);

    // 2. Landing gear retraction animation (22 wheels!)
    this.gearAnim = THREE.MathUtils.damp(this.gearAnim, this.gearDown ? 1 : 0, 2.2, dt);
    const retract = 1 - this.gearAnim;
    const tuckedScale =
      this.gearAnim < 0.18 ? THREE.MathUtils.mapLinear(this.gearAnim, 0, 0.18, 0.01, 1) : 1;
    this.gearRig.nosePivot.rotation.x = -retract * (Math.PI * 0.56);
    this.gearRig.bodyGearPortPivot.rotation.x = retract * (Math.PI * 0.52);
    this.gearRig.bodyGearStarboardPivot.rotation.x = retract * (Math.PI * 0.52);
    this.gearRig.wingGearPortPivot.rotation.z = retract * (Math.PI * 0.54);
    this.gearRig.wingGearStarboardPivot.rotation.z = -retract * (Math.PI * 0.54);
    this.gearRig.nosePivot.visible = this.gearAnim > 0.03;
    this.gearRig.bodyGearPortPivot.visible = this.gearAnim > 0.03;
    this.gearRig.bodyGearStarboardPivot.visible = this.gearAnim > 0.03;
    this.gearRig.wingGearPortPivot.visible = this.gearAnim > 0.03;
    this.gearRig.wingGearStarboardPivot.visible = this.gearAnim > 0.03;
    this.gearRig.nosePivot.scale.setScalar(tuckedScale);
    this.gearRig.bodyGearPortPivot.scale.setScalar(tuckedScale);
    this.gearRig.bodyGearStarboardPivot.scale.setScalar(tuckedScale);
    this.gearRig.wingGearPortPivot.scale.setScalar(tuckedScale);
    this.gearRig.wingGearStarboardPivot.scale.setScalar(tuckedScale);
    this.gearRig.gearDoors.forEach((d, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      d.rotation.z = sign * retract * 1.45;
    });

    // 3. Trent 970-84 Fan blades & thrust reverser cowls
    const fanSpeed = 2.2 + this.throttle * 28.0;
    this.wingsRig.engines.forEach((eng, idx) => {
      eng.fanRotor.rotation.z += fanSpeed * dt * (idx % 2 === 0 ? 1 : -1);
      eng.reverserCowl.position.z = eng.baseReverserZ - this.reverserVisual * 0.68;
      eng.cascadeRing.visible = this.reverserVisual > 0.06;
    });

    // 4. Flaps, slats, spoilers, ailerons, flex
    const targetFlapNorm = this.flapsStep * 0.45;
    this.flapsAnim = THREE.MathUtils.damp(this.flapsAnim, targetFlapNorm, 3.0, dt);
    const applyWing = (rig: typeof this.wingsRig.wingStarboard) => {
      rig.wingPivot.rotation.z = rig.side * this.wingFlexAnim;
      rig.flaps.forEach((f) => {
        f.pivot.position.z = f.baseZ - this.flapsAnim * 1.15;
        f.pivot.position.y = f.baseY - this.flapsAnim * 0.42;
        f.pivot.rotation.x = this.flapsAnim * 0.56;
      });
      rig.slats.forEach((sl) => {
        sl.pivot.position.z = sl.baseZ + this.flapsAnim * 0.46;
        sl.pivot.position.y = sl.baseY - this.flapsAnim * 0.16;
        sl.pivot.rotation.x = -this.flapsAnim * 0.34;
      });
      rig.spoilers.forEach((sp) => {
        sp.rotation.x = -this.spoilerVisual * 0.92;
      });
      rig.aileronPivot.rotation.x = rig.side * this.aileronVisual * 0.38;
    };
    applyWing(this.wingsRig.wingStarboard);
    applyWing(this.wingsRig.wingPort);

    // 5. Rudder & Elevators
    this.fuselageRig.rudderPivot.rotation.y = this.rudderVisual * 0.42;
    this.fuselageRig.elevatorPortPivot.rotation.x = this.elevatorVisual * 0.36;
    this.fuselageRig.elevatorStarboardPivot.rotation.x = this.elevatorVisual * 0.36;

    // 6. Exterior aviation beacons, strobes, nav & night cabin glow
    const targetCabinGlow =
      this.settings.lighting === 'night' ? 1.9 : this.settings.lighting === 'golden' ? 0.95 : 0.1;
    this.cabinGlowAnim = THREE.MathUtils.damp(this.cabinGlowAnim, targetCabinGlow, 3, dt);
    this.fuselageRig.fuselageMaterial.emissiveIntensity = this.cabinGlowAnim;

    const beaconPulse = Math.sin(this.elapsed * 4.8) > 0.72 ? 4.2 : 0.12;
    const strobePhase = (this.elapsed * 0.85) % 1.0;
    const strobeFlash =
      (strobePhase > 0.0 && strobePhase < 0.05) || (strobePhase > 0.1 && strobePhase < 0.14)
        ? 6.5
        : 0.0;
    const lf = this.lightsOn ? 1 : 0;
    (this.fuselageRig.dorsalBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
      beaconPulse * lf;
    (this.fuselageRig.ventralBeacon.material as THREE.MeshStandardMaterial).emissiveIntensity =
      beaconPulse * lf;
    (this.fuselageRig.tailStrobe.material as THREE.MeshStandardMaterial).emissiveIntensity =
      strobeFlash * lf;
    (this.fuselageRig.tailNavLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      2.2 * lf;
    (this.wingsRig.wingPort.strobeLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      strobeFlash * lf;
    (this.wingsRig.wingStarboard.strobeLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      strobeFlash * lf;
    (this.wingsRig.wingPort.navLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      3.0 * lf;
    (this.wingsRig.wingStarboard.navLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      3.0 * lf;
    (this.wingsRig.wingPort.landingLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      2.8 * lf;
    (this.wingsRig.wingStarboard.landingLight.material as THREE.MeshStandardMaterial).emissiveIntensity =
      2.8 * lf;
    (this.gearRig.taxiLightMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
      (this.gearAnim > 0.6 ? 3.2 : 0.0) * lf;

    // 7. Camera Director
    if (this.phase === 'briefing') {
      // Hero framing showing the A380 clearly on Runway 25C behind the start overlay
      const drift = Math.sin(this.elapsed * 0.18) * 6;
      _camGoal.set(this.pos.x - 62, this.pos.y + 17, this.pos.z + 46 + drift);
      _targetGoal.set(this.pos.x + 2, this.pos.y + 7.5, this.pos.z - 2);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-3.2 * dt));
      this.controls.target.lerp(_targetGoal, 1 - Math.exp(-3.2 * dt));
      this.controls.update();
    } else if (this.cameraMode === 'chase') {
      const behindDist = 92;
      const liftY = 19;
      _camGoal.set(
        this.pos.x - Math.sin(this.yaw) * behindDist,
        Math.max(4.5, this.pos.y + liftY + Math.sin(this.pitch) * 18),
        this.pos.z - Math.cos(this.yaw) * behindDist
      );
      _targetGoal.set(
        this.pos.x + Math.sin(this.yaw) * 16,
        this.pos.y + 7.8 - Math.sin(this.pitch) * 10,
        this.pos.z + Math.cos(this.yaw) * 16
      );
      if (this.isSoftwareGl) {
        this.camera.position.copy(_camGoal);
        this.camera.lookAt(_targetGoal);
      } else {
        const k = 1 - Math.exp(-5.5 * dt);
        this.camera.position.lerp(_camGoal, k);
        this.controls.target.lerp(_targetGoal, k);
        this.camera.lookAt(this.controls.target);
      }
    } else if (this.cameraMode === 'pilot') {
      // Mid-level A380 flight deck perspective looking forward over nose & runway!
      _vecA.set(0, 8.2, 32.8).applyEuler(this.aircraftRoot.rotation).add(this.pos);
      _vecB.set(0, 7.2, 160).applyEuler(this.aircraftRoot.rotation).add(this.pos);
      this.camera.position.copy(_vecA);
      this.camera.lookAt(_vecB);
    } else if (this.cameraMode === 'tripod') {
      // Stationary ground observer watching the A380 thunder past and climb!
      this.camera.position.copy(this.tripodPos);
      this.camera.lookAt(this.pos.x, this.pos.y + 8, this.pos.z);
    } else {
      // Free orbit following aircraft center
      _targetGoal.set(this.pos.x, this.pos.y + 7.5, this.pos.z);
      const deltaX = _targetGoal.x - this.controls.target.x;
      const deltaY = _targetGoal.y - this.controls.target.y;
      const deltaZ = _targetGoal.z - this.controls.target.z;
      this.camera.position.x += deltaX;
      this.camera.position.y += deltaY;
      this.camera.position.z += deltaZ;
      this.controls.target.copy(_targetGoal);
      this.controls.update();
    }
  }

  private emitTelemetry(force = false) {
    if (!this.onTelemetry) return;
    const now = performance.now();
    if (!force && now - this.lastTelemetryEmit < 80) return;
    this.lastTelemetryEmit = now;

    const windObj = WIND_OPTIONS.find((w) => w.id === this.settings.wind) ?? WIND_OPTIONS[1];
    const headwindMs = windObj.headwindKt / M_PER_SEC_TO_KT;
    const airspeedKt = Math.max(0, (this.speedMs + headwindMs * Math.cos(this.yaw)) * M_PER_SEC_TO_KT);
    // Compass heading (0° = North/+Z, 90° = East/-X, 270° = West/+X)
    const headingRaw = (-this.yaw * 180) / Math.PI;
    const headingDeg = ((Math.round(headingRaw) % 360) + 360) % 360;

    this.onTelemetry({
      phase: this.phase,
      airspeedKt: Math.round(airspeedKt),
      groundSpeedKt: Math.round(this.speedMs * M_PER_SEC_TO_KT),
      altitudeFt: Math.max(0, Math.round(this.pos.y * M_TO_FT)),
      headingDeg,
      pitchDeg: Math.round((-this.pitch * 180) / Math.PI),
      rollDeg: Math.round((this.roll * 180) / Math.PI),
      throttlePct: Math.round(this.throttle * 100),
      verticalSpeedFpm: Math.round(this.vertSpeedMs * M_TO_FT * 60),
      brakeOn: this.brakeOn,
      gearDown: this.gearDown,
      flapsDeg: this.flapsStep === 0 ? 0 : this.flapsStep === 1 ? 15 : 30,
      onGround: this.onGround,
      stallWarning: this.stallWarning,
      cameraMode: this.cameraMode,
      photoMode: this.photoMode,
      distanceFt: Math.round(this.maxDistanceM * M_TO_FT),
      airborneTimeSec: Number(this.airborneTimeSec.toFixed(1)),
      endReason: this.endReason,
      bestDistanceFt: Math.round(this.bestDistanceFt),
      bestTimeSec: Number(this.bestTimeSec.toFixed(1)),
    });
  }

  private tick() {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) * 0.001));
    this.lastTime = now;
    this.elapsed += dt;

    this.stepPhysics(dt);
    this.updateVisuals(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitTelemetry(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
    this.fuselageRig.allMaterials.forEach((m) => m.dispose());
    this.wingsRig.allMaterials.forEach((m) => m.dispose());
    this.gearRig.allMaterials.forEach((m) => m.dispose());
    this.interiorRig.allMaterials.forEach((m) => m.dispose());
    this.envRig.dispose();
    this.textures.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
