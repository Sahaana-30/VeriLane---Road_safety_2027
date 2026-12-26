import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ThreeRoadHeroProps {
  theme: 'light' | 'dark';
}

interface PaletteSpec {
  bg: number;
  fog: number;
  asphaltBase: string;
  asphaltGrain: string;
  edgeLine: number;
  centerDash: number;
  railMetal: number;
  poleMetal: number;
  trailSilver: number;
  trailChampagne: number;
  beacon: number;
  keyLight: number;
  hemiSky: number;
  hemiGround: number;
  keyIntensity: number;
  hemiIntensity: number;
  horizonGlow: number;
}

function readCssColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function cssToHexNum(name: string): number {
  const c = new THREE.Color(readCssColor(name));
  return c.getHex();
}

function readHeroPalette(theme: 'light' | 'dark'): PaletteSpec {
  const isDark = theme === 'dark';
  return {
    bg: cssToHexNum('--vl-hero-bg'),
    fog: cssToHexNum('--vl-hero-bg'),
    asphaltBase: readCssColor('--vl-hero-road'),
    asphaltGrain: readCssColor('--vl-hero-grain'),
    edgeLine: cssToHexNum('--vl-hero-line'),
    centerDash: cssToHexNum('--vl-hero-line'),
    railMetal: cssToHexNum('--vl-hero-rail'),
    poleMetal: cssToHexNum('--vl-hero-pole'),
    trailSilver: cssToHexNum('--vl-hero-trail-silver'),
    trailChampagne: cssToHexNum('--vl-hero-trail-gold'),
    beacon: cssToHexNum('--vl-hero-beacon'),
    keyLight: cssToHexNum('--vl-hero-key'),
    hemiSky: cssToHexNum('--vl-hero-hemi-sky'),
    hemiGround: cssToHexNum('--vl-hero-hemi-ground'),
    keyIntensity: isDark ? 1.55 : 1.7,
    hemiIntensity: isDark ? 0.78 : 1.12,
    horizonGlow: cssToHexNum('--vl-hero-line'),
  };
}

interface TrailInstance {
  laneX: number;
  z: number;
  speed: number;
  length: number;
  dir: 1 | -1;
  kind: 'head' | 'warm' | 'tail';
  yOffset: number;
}

function detectWeakDeviceOrReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (cores <= 2) return true;
  if (typeof mem === 'number' && mem <= 2) return true;
  return false;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createAsphaltTexture(baseColor: string, grainColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = grainColor;
    for (let i = 0; i < 4200; i += 1) {
      const x = (i * 197) % 512;
      const y = (i * 353) % 512;
      const w = (i % 3) + 1;
      const h = (i % 5) + 1;
      ctx.fillRect(x, y, w, h);
    }
    // Subtle longitudinal wear bands
    ctx.fillStyle = grainColor;
    ctx.fillRect(92, 0, 62, 512);
    ctx.fillRect(225, 0, 62, 512);
    ctx.fillRect(358, 0, 62, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Static architectural perspective road fallback (used on weak devices, reduced motion, or WebGL loss) */
function StaticRoadFallback() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden pointer-events-none"
      style={{ backgroundColor: 'var(--vl-bg)' }}
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-90"
      >
        <defs>
          <linearGradient id="vlStaticRoadFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--vl-bg)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--vl-surface)" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <line x1="0" y1="415" x2="1440" y2="415" stroke="var(--vl-border-strong)" strokeWidth="1" />
        <polygon points="690,415 750,415 1380,900 60,900" fill="url(#vlStaticRoadFill)" />
        <line x1="690" y1="415" x2="60" y2="900" stroke="var(--vl-gold-deco)" strokeWidth="1.5" strokeOpacity="0.72" />
        <line x1="750" y1="415" x2="1380" y2="900" stroke="var(--vl-gold-deco)" strokeWidth="1.5" strokeOpacity="0.72" />
        <line x1="710" y1="415" x2="480" y2="900" stroke="var(--vl-gold-deco)" strokeWidth="1" strokeDasharray="10 18" strokeOpacity="0.55" />
        <line x1="730" y1="415" x2="960" y2="900" stroke="var(--vl-gold-deco)" strokeWidth="1" strokeDasharray="10 18" strokeOpacity="0.55" />
        <line x1="720" y1="415" x2="720" y2="900" stroke="var(--vl-gold-deco)" strokeWidth="1.8" strokeDasharray="16 26" strokeOpacity="0.88" />
        <line x1="696" y1="485" x2="545" y2="700" stroke="var(--vl-hero-trail-gold)" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.7" />
        <line x1="744" y1="520" x2="910" y2="760" stroke="var(--vl-hero-trail-silver)" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.6" />
      </svg>
    </div>
  );
}

// Pre-allocated math helpers outside the animation loop (zero GC churn)
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyScale = new THREE.Vector3();

export function ThreeRoadHero({ theme }: ThreeRoadHeroProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(() =>
    detectWeakDeviceOrReducedMotion(),
  );

  // Store dynamic refs so toggling light/dark updates the live Three.js scene without re-creating it
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const applyThemeRef = useRef<((t: 'light' | 'dark') => void) | null>(null);

  useEffect(() => {
    applyThemeRef.current?.(theme);
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => {
      if (mq.matches) setUseStaticFallback(true);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (useStaticFallback) return;
    const container = mountRef.current;
    const wrapper = wrapperRef.current;
    if (!container || !wrapper) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setUseStaticFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || 720);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setUseStaticFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    const initialPalette = readHeroPalette(themeRef.current);
    scene.background = new THREE.Color(initialPalette.bg);
    const fog = new THREE.FogExp2(initialPalette.fog, 0.0145);
    scene.fog = fog;

    // Procedural RoomEnvironment for crisp brushed metal reflections on rails & lamp pylons
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 220);
    camera.position.set(0, 3.1, 13.5);
    camera.lookAt(0, 0.85, -40);

    // 3-point warm/cool lighting rig
    const hemiLight = new THREE.HemisphereLight(
      initialPalette.hemiSky,
      initialPalette.hemiGround,
      initialPalette.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      initialPalette.keyLight,
      initialPalette.keyIntensity,
    );
    keyLight.position.set(8, 16, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialPalette.beacon, 0.65);
    rimLight.position.set(-10, 6, -30);
    scene.add(rimLight);

    // Ground shoulder plane extending naturally into horizon fog
    const groundGeo = new THREE.PlaneGeometry(240, 260);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: initialPalette.bg,
      roughness: 0.94,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.set(0, -0.04, -85);
    scene.add(groundMesh);

    // Main road surface with procedural grain texture derived from CSS variables
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let currentRoadTex = createAsphaltTexture(
      initialPalette.asphaltBase,
      initialPalette.asphaltGrain,
    );
    currentRoadTex.anisotropy = maxAniso;

    const roadGeo = new THREE.PlaneGeometry(16.5, 230);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: currentRoadTex,
      roughness: 0.62,
      metalness: 0.2,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(0, 0, -85);
    scene.add(roadMesh);

    // Continuous brushed-gold road edge lines (offset slightly on Y to avoid Z-fighting)
    const edgeLineGeo = new THREE.PlaneGeometry(0.16, 230);
    edgeLineGeo.rotateX(-Math.PI / 2);
    const edgeLineMat = new THREE.MeshStandardMaterial({
      color: initialPalette.edgeLine,
      emissive: initialPalette.edgeLine,
      emissiveIntensity: themeRef.current === 'dark' ? 0.55 : 0.08,
      roughness: 0.35,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    [-7.35, 7.35].forEach((x) => {
      const line = new THREE.Mesh(edgeLineGeo, edgeLineMat);
      line.position.set(x, 0.02, -85);
      scene.add(line);
    });

    // Guardrail metallic barriers along outer shoulders
    const railGeo = new THREE.BoxGeometry(0.18, 0.24, 230);
    const railMat = new THREE.MeshStandardMaterial({
      color: initialPalette.railMetal,
      roughness: 0.32,
      metalness: 0.85,
    });
    [-8.4, 8.4].forEach((x) => {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(x, 0.56, -85);
      scene.add(rail);
    });

    // Subtle dashed lane divider markings scrolling toward the viewer (InstancedMesh)
    const DASH_COUNT = 56;
    const dashGeo = new THREE.BoxGeometry(0.14, 0.02, 2.8);
    const dashMat = new THREE.MeshStandardMaterial({
      color: initialPalette.centerDash,
      emissive: initialPalette.centerDash,
      emissiveIntensity: themeRef.current === 'dark' ? 0.5 : 0.05,
      roughness: 0.35,
      metalness: 0.45,
    });
    const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, DASH_COUNT * 3);
    dashMesh.frustumCulled = false;
    scene.add(dashMesh);

    const dashLanesX = [-2.55, 0, 2.55];
    const dashZSpacing = 4.2;
    const dashTotalLen = DASH_COUNT * dashZSpacing;

    // Composite architectural streetlamp pylons (3+ parts per pylon: plinth, shaft, cantilevered arm, emitter bar)
    const poleMat = new THREE.MeshStandardMaterial({
      color: initialPalette.poleMetal,
      roughness: 0.35,
      metalness: 0.82,
    });
    const lampEmitterMat = new THREE.MeshStandardMaterial({
      color: initialPalette.trailChampagne,
      emissive: initialPalette.trailChampagne,
      emissiveIntensity: themeRef.current === 'dark' ? 1.4 : 0.3,
      roughness: 0.2,
      metalness: 0.1,
    });
    const plinthGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.55, 8);
    const shaftGeo = new THREE.CylinderGeometry(0.065, 0.105, 6.2, 8);
    const armGeo = new THREE.BoxGeometry(1.75, 0.08, 0.1);
    const emitterGeo = new THREE.BoxGeometry(0.85, 0.05, 0.14);

    const lamps: THREE.Group[] = [];
    const LAMP_PAIRS = 9;
    const LAMP_SPACING = 22;
    const LAMP_TOTAL = LAMP_PAIRS * LAMP_SPACING;

    for (let i = 0; i < LAMP_PAIRS; i += 1) {
      for (const side of [-1, 1] as const) {
        const g = new THREE.Group();
        const plinth = new THREE.Mesh(plinthGeo, poleMat);
        plinth.position.y = 0.275;
        g.add(plinth);

        const shaft = new THREE.Mesh(shaftGeo, poleMat);
        shaft.position.y = 3.35;
        g.add(shaft);

        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(-side * 0.82, 6.42, 0);
        g.add(arm);

        const emitter = new THREE.Mesh(emitterGeo, lampEmitterMat);
        emitter.position.set(-side * 1.25, 6.37, 0);
        g.add(emitter);

        g.position.set(side * 9.0, 0, 12 - i * LAMP_SPACING);
        scene.add(g);
        lamps.push(g);
      }
    }

    // Subtle emerald reflector studs along the road shoulders (InstancedMesh)
    const BEACON_COUNT = 28;
    const beaconGeo = new THREE.BoxGeometry(0.16, 0.08, 0.16);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: initialPalette.beacon,
      emissive: initialPalette.beacon,
      emissiveIntensity: themeRef.current === 'dark' ? 1.15 : 0.32,
      roughness: 0.25,
      metalness: 0.4,
    });
    const beaconMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, BEACON_COUNT * 2);
    beaconMesh.frustumCulled = false;
    scene.add(beaconMesh);

    // Moving headlight & taillight trails (sleek slender horizontal light ribbons)
    const trails: TrailInstance[] = [
      { laneX: -5.2, z: -20, speed: 24, length: 9.5, dir: 1, kind: 'head', yOffset: 0.24 },
      { laneX: -4.4, z: -20, speed: 24, length: 8.5, dir: 1, kind: 'head', yOffset: 0.24 },
      { laneX: -1.45, z: -65, speed: 30, length: 12.0, dir: 1, kind: 'warm', yOffset: 0.22 },
      { laneX: -0.75, z: -115, speed: 28, length: 10.5, dir: 1, kind: 'head', yOffset: 0.22 },
      { laneX: -3.5, z: -150, speed: 33, length: 13.0, dir: 1, kind: 'warm', yOffset: 0.24 },
      { laneX: 1.4, z: -10, speed: 22, length: 9.5, dir: -1, kind: 'tail', yOffset: 0.24 },
      { laneX: 2.05, z: -10, speed: 22, length: 8.0, dir: -1, kind: 'tail', yOffset: 0.24 },
      { laneX: 4.5, z: -78, speed: 27, length: 11.0, dir: -1, kind: 'warm', yOffset: 0.24 },
      { laneX: 5.15, z: -78, speed: 27, length: 9.0, dir: -1, kind: 'warm', yOffset: 0.24 },
      { laneX: 3.4, z: -135, speed: 25, length: 10.0, dir: -1, kind: 'tail', yOffset: 0.22 },
    ];

    const trailGeo = new THREE.BoxGeometry(0.11, 0.045, 1);
    const matHead = new THREE.MeshBasicMaterial({
      color: initialPalette.trailSilver,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.92 : 0.72,
    });
    const matWarm = new THREE.MeshBasicMaterial({
      color: initialPalette.trailChampagne,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.9 : 0.74,
    });
    const matTail = new THREE.MeshBasicMaterial({
      color: initialPalette.trailSilver,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.65 : 0.56,
    });

    const trailMeshes = trails.map((tr) => {
      const m = new THREE.Mesh(
        trailGeo,
        tr.kind === 'head' ? matHead : tr.kind === 'warm' ? matWarm : matTail,
      );
      m.position.set(tr.laneX, tr.yOffset, tr.z);
      m.scale.set(1, 1, tr.length);
      scene.add(m);
      return m;
    });

    // Subtle distant horizon bar
    const horizonGeo = new THREE.PlaneGeometry(180, 0.22);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: initialPalette.horizonGlow,
      transparent: true,
      opacity: themeRef.current === 'dark' ? 0.34 : 0.38,
    });
    const horizonBar = new THREE.Mesh(horizonGeo, horizonMat);
    horizonBar.position.set(0, 0.35, -165);
    scene.add(horizonBar);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Live theme swap reading fresh CSS variables without rebuilding WebGL context
    applyThemeRef.current = (nextTheme: 'light' | 'dark') => {
      // Allow DOM class="dark" toggle to flush before reading computed custom properties
      requestAnimationFrame(() => {
        if (disposed) return;
        const p = readHeroPalette(nextTheme);
        scene.background = new THREE.Color(p.bg);
        fog.color.setHex(p.fog);
        groundMat.color.setHex(p.bg);
        const nextRoadTex = createAsphaltTexture(p.asphaltBase, p.asphaltGrain);
        nextRoadTex.anisotropy = maxAniso;
        roadMat.map = nextRoadTex;
        roadMat.needsUpdate = true;
        currentRoadTex.dispose();
        currentRoadTex = nextRoadTex;
        edgeLineMat.color.setHex(p.edgeLine);
        edgeLineMat.emissive.setHex(p.edgeLine);
        edgeLineMat.emissiveIntensity = nextTheme === 'dark' ? 0.58 : 0.14;
        dashMat.color.setHex(p.centerDash);
        dashMat.emissive.setHex(p.centerDash);
        dashMat.emissiveIntensity = nextTheme === 'dark' ? 0.52 : 0.1;
        railMat.color.setHex(p.railMetal);
        poleMat.color.setHex(p.poleMetal);
        lampEmitterMat.color.setHex(p.trailChampagne);
        lampEmitterMat.emissive.setHex(p.trailChampagne);
        lampEmitterMat.emissiveIntensity = nextTheme === 'dark' ? 1.4 : 0.3;
        beaconMat.color.setHex(p.beacon);
        beaconMat.emissive.setHex(p.beacon);
        beaconMat.emissiveIntensity = nextTheme === 'dark' ? 1.15 : 0.32;
        matHead.color.setHex(p.trailSilver);
        matHead.opacity = nextTheme === 'dark' ? 0.92 : 0.72;
        matWarm.color.setHex(p.trailChampagne);
        matWarm.opacity = nextTheme === 'dark' ? 0.9 : 0.74;
        matTail.color.setHex(p.trailSilver);
        matTail.opacity = nextTheme === 'dark' ? 0.65 : 0.56;
        horizonMat.color.setHex(p.horizonGlow);
        horizonMat.opacity = nextTheme === 'dark' ? 0.36 : 0.4;
        hemiLight.color.setHex(p.hemiSky);
        hemiLight.groundColor.setHex(p.hemiGround);
        hemiLight.intensity = p.hemiIntensity;
        keyLight.color.setHex(p.keyLight);
        keyLight.intensity = p.keyIntensity;
        rimLight.color.setHex(p.beacon);
      });
    };

    // Gentle mouse parallax target
    let targetCamX = 0;
    let targetCamY = 3.1;
    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5;
      const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5;
      targetCamX = nx * 2.1;
      targetCamY = 3.1 - ny * 0.65;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Resize listener
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Off-screen & tab-hidden pause state
    let isVisible = true;
    let tabActive = !document.hidden;
    let disposed = false;
    let frameId = 0;
    let scrollOffset = 0;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : 0;
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const updateScene = (dt: number) => {
      const forwardSpeed = 14.5;
      scrollOffset = (scrollOffset + dt * forwardSpeed) % dashZSpacing;

      // Update lane dashes
      let instanceIdx = 0;
      for (let lane = 0; lane < dashLanesX.length; lane += 1) {
        const lx = dashLanesX[lane];
        for (let i = 0; i < DASH_COUNT; i += 1) {
          let z = 14 - i * dashZSpacing + scrollOffset;
          if (z > 18) z -= dashTotalLen;
          _dummyPos.set(lx, 0.02, z);
          _dummyScale.set(1, 1, 1);
          _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
          dashMesh.setMatrixAt(instanceIdx++, _dummyMatrix);
        }
      }
      dashMesh.instanceMatrix.needsUpdate = true;

      // Update emerald shoulder studs
      const beaconSpacing = 8.4;
      const beaconTotal = BEACON_COUNT * beaconSpacing;
      let bIdx = 0;
      for (const side of [-1, 1] as const) {
        for (let i = 0; i < BEACON_COUNT; i += 1) {
          let z = 14 - i * beaconSpacing + ((scrollOffset * 2) % beaconSpacing);
          if (z > 18) z -= beaconTotal;
          _dummyPos.set(side * 7.85, 0.04, z);
          _dummyScale.set(1, 1, 1);
          _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
          beaconMesh.setMatrixAt(bIdx++, _dummyMatrix);
        }
      }
      beaconMesh.instanceMatrix.needsUpdate = true;

      // Advance streetlamps toward camera & recycle far back
      for (let i = 0; i < lamps.length; i += 1) {
        const g = lamps[i];
        g.position.z += dt * forwardSpeed * 0.6;
        if (g.position.z > 20) g.position.z -= LAMP_TOTAL;
      }

      // Advance headlight & taillight ribbons
      for (let i = 0; i < trails.length; i += 1) {
        const tr = trails[i];
        tr.z += tr.dir * tr.speed * dt;
        if (tr.dir === 1 && tr.z > 24) tr.z = -180 - Math.random() * 20;
        if (tr.dir === -1 && tr.z < -185) tr.z = 18 + Math.random() * 14;
        trailMeshes[i].position.z = tr.z;
      }

      // Gentle damped camera parallax
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.2, dt);
      camera.lookAt(camera.position.x * 0.25, 0.85, -42);
    };

    const tick = () => {
      if (disposed || !isVisible || !tabActive) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      updateScene(dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const startLoopIfNeeded = () => {
      if (disposed || !isVisible || !tabActive) return;
      window.clearTimeout(frameId);
      cancelAnimationFrame(frameId);
      lastTime = performance.now();
      tick();
    };

    // Pause animation off-screen
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isVisible = visible;
        if (visible) startLoopIfNeeded();
      },
      { threshold: 0.05 },
    );
    observer.observe(wrapper);

    // Pause when browser tab is hidden
    const onVisibility = () => {
      tabActive = !document.hidden;
      if (tabActive) startLoopIfNeeded();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Draw initial frame immediately and start loop
    updateScene(0.016);
    renderer.render(scene, camera);
    startLoopIfNeeded();

    return () => {
      disposed = true;
      applyThemeRef.current = null;
      window.clearTimeout(frameId);
      cancelAnimationFrame(frameId);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      currentRoadTex.dispose();
      envTarget.texture.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [useStaticFallback]);

  return (
    <div
      ref={wrapperRef}
      className="absolute inset-0 overflow-hidden pointer-events-none"
      aria-hidden="true"
    >
      {useStaticFallback ? (
        <StaticRoadFallback />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}
      {/* Measured readability scrims (solid RGBA gradient, zero backdrop-filter over WebGL) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, var(--vl-scrim) 0%, transparent 42%, transparent 62%, var(--vl-bg) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 42%, var(--vl-scrim) 0%, transparent 78%)',
        }}
      />
    </div>
  );
}
