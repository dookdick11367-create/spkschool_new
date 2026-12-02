import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_PLACES,
  CAMPUS_ROADS,
  CampusPlace,
  OVERVIEW_CAMERA,
} from '../data/campusData';
import { buildCampusBuildings } from '../scene/buildings';
import { buildCampusEnvironment } from '../scene/campusEnvironment';

export interface CameraFlyRequest {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

interface SchoolMapCanvasProps {
  selectedId: string | null;
  hoveredId: string | null;
  timeOfDay: number; // 6.0 .. 22.5
  showLabels: boolean;
  flyRequest: CameraFlyRequest | null;
  onSelectPlace: (id: string | null) => void;
  onHoverPlace: (id: string | null) => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _projVec = new THREE.Vector3();
const _flyGoalPos = new THREE.Vector3();
const _flyGoalTarget = new THREE.Vector3();
const _skyDay = new THREE.Color(0x8cd3ff);
const _skySunset = new THREE.Color(0xf69d6e);
const _skyTwilight = new THREE.Color(0x2d3363);
const _skyNight = new THREE.Color(0x0b1530);
const _skyCurrent = new THREE.Color();
const _sunDayColor = new THREE.Color(0xfff6dc);
const _sunSunsetColor = new THREE.Color(0xff9e5e);
const _moonColor = new THREE.Color(0x93c5fd);
const _hemiSkyDay = new THREE.Color(0xbae6fd);
const _hemiSkyNight = new THREE.Color(0x1e3a8a);
const _hemiGndDay = new THREE.Color(0x4d7c3f);
const _hemiGndNight = new THREE.Color(0x0f172a);

function computeAtmosphere(hour: number) {
  // Clamp hour into [5, 23]
  const h = Math.max(5, Math.min(23, hour));
  let nightFactor = 0;
  let sunsetFactor = 0;

  if (h >= 19.0) {
    nightFactor = 1;
  } else if (h >= 16.5) {
    const t = (h - 16.5) / 2.5; // 0..1 from 16:30 to 19:00
    nightFactor = THREE.MathUtils.smoothstep(t, 0.25, 1.0);
    sunsetFactor = Math.sin(t * Math.PI);
  } else if (h <= 7.0) {
    const t = (7.0 - h) / 2.0; // 1 at 5:00 -> 0 at 7:00
    nightFactor = THREE.MathUtils.smoothstep(t, 0.25, 1.0);
    sunsetFactor = Math.sin((1 - t) * Math.PI) * 0.7;
  }

  return { h, nightFactor, sunsetFactor };
}

export default function SchoolMapCanvas({
  selectedId,
  hoveredId,
  timeOfDay,
  showLabels,
  flyRequest,
  onSelectPlace,
  onHoverPlace,
}: SchoolMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const roadElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const selectedIdRef = useRef(selectedId);
  const hoveredIdRef = useRef(hoveredId);
  const timeOfDayRef = useRef(timeOfDay);
  const showLabelsRef = useRef(showLabels);
  const onSelectRef = useRef(onSelectPlace);
  const onHoverRef = useRef(onHoverPlace);
  const flyActiveRef = useRef(false);

  selectedIdRef.current = selectedId;
  hoveredIdRef.current = hoveredId;
  timeOfDayRef.current = timeOfDay;
  showLabelsRef.current = showLabels;
  onSelectRef.current = onSelectPlace;
  onHoverRef.current = onHoverPlace;

  useEffect(() => {
    if (!flyRequest) return;
    _flyGoalPos.set(...flyRequest.position);
    _flyGoalTarget.set(...flyRequest.target);
    flyActiveRef.current = true;
  }, [flyRequest]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect Software WebGL cleanly via renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x8cd3ff);
    scene.fog = new THREE.FogExp2(0x8cd3ff, 0.0022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 650);
    camera.position.set(...OVERVIEW_CAMERA.position);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;
    pmremGenerator.dispose();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Lighting Rig (Key Sun/Moon + Cool Hemisphere Fill + Soft Rim)
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x4d7c3f, 0.95);
    hemiLight.position.set(0, 60, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6dc, 1.85);
    keyLight.position.set(65, 95, 60);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 260;
    keyLight.shadow.camera.left = -105;
    keyLight.shadow.camera.right = 105;
    keyLight.shadow.camera.top = 95;
    keyLight.shadow.camera.bottom = -95;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.45);
    rimLight.position.set(-70, 50, -65);
    scene.add(rimLight);

    // Build Campus Environment & 20 Buildings
    const envHandle = buildCampusEnvironment(scene, maxAnisotropy);
    const bldHandle = buildCampusBuildings(scene, maxAnisotropy);

    const allClickables = [
      ...bldHandle.clickableTargets,
      ...envHandle.clickableTargets,
    ];

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // OrbitControls (smooth 360 rotation, pan, zoom)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.8;
    controls.zoomSpeed = 0.95;
    controls.panSpeed = 0.85;
    controls.screenSpacePanning = false;
    controls.minDistance = 14;
    controls.maxDistance = 215;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.update();

    controls.addEventListener('start', () => {
      // Immediately hand control back to user if they drag/zoom during fly-to
      flyActiveRef.current = false;
    });

    // Raycaster for 3D building hover & click
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return; // Ignore orbit drags
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(allClickables, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.buildingId as string | undefined;
        if (hitId) {
          onSelectRef.current(hitId);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return; // Throttle to 20Hz
      lastHoverCheck = now;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(allClickables, false);
      const hitId = hits.length > 0
        ? (hits[0].object.userData.buildingId as string | undefined) || null
        : null;
      if (hitId !== hoveredIdRef.current) {
        onHoverRef.current(hitId);
      }
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop (paced properly for Software WebGL)
    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const updateProjectedLabels = (w: number, h: number) => {
      const visible = showLabelsRef.current;

      for (const place of CAMPUS_PLACES) {
        const el = labelElsRef.current.get(place.id);
        if (!el) continue;

        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        _projVec.set(
          place.position[0],
          place.labelHeightOffset,
          place.position[2]
        );
        const camDist = camera.position.distanceTo(_projVec);
        _projVec.project(camera);

        const inFront = _projVec.z < 1 && _projVec.z > -1;
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;

        const onScreen = sx > -60 && sx < w + 60 && sy > -40 && sy < h + 40;
        if (!inFront || !onScreen) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        const isActive =
          selectedIdRef.current === place.id ||
          hoveredIdRef.current === place.id;
        const scale = isActive
          ? 1.06
          : THREE.MathUtils.clamp(1.05 - (camDist - 40) * 0.0022, 0.78, 1.02);

        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.zIndex = isActive ? '30' : '15';
      }

      for (const road of CAMPUS_ROADS) {
        const el = roadElsRef.current.get(road.id);
        if (!el) continue;

        if (!visible) {
          el.style.opacity = '0';
          continue;
        }

        _projVec.set(road.position[0], 3.2, road.position[2]);
        _projVec.project(camera);
        const inFront = _projVec.z < 1 && _projVec.z > -1;
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;
        const onScreen = sx > 0 && sx < w && sy > 0 && sy < h;

        if (!inFront || !onScreen) {
          el.style.opacity = '0';
          continue;
        }
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = '0.92';
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - prevTime) / 1000, 0.08);
      prevTime = now;
      const elapsed = now * 0.001;

      // 1. Smooth Camera Fly-To Transition
      if (flyActiveRef.current) {
        const dampLambda = isSoftwareGl ? 10 : 5.8;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _flyGoalPos.x,
          dampLambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _flyGoalPos.y,
          dampLambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _flyGoalPos.z,
          dampLambda,
          dt
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _flyGoalTarget.x,
          dampLambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _flyGoalTarget.y,
          dampLambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _flyGoalTarget.z,
          dampLambda,
          dt
        );

        if (
          camera.position.distanceTo(_flyGoalPos) < 0.25 &&
          controls.target.distanceTo(_flyGoalTarget) < 0.15
        ) {
          flyActiveRef.current = false;
        }
      }

      controls.update();

      // 2. Day / Sunset / Night Lighting & Building Glow
      const { h: curHour, nightFactor, sunsetFactor } = computeAtmosphere(
        timeOfDayRef.current
      );

      // Sun arc across sky (6:00 East -> 12:00 Overhead -> 18:00 West)
      const sunAngle = ((curHour - 6) / 12) * Math.PI;
      if (nightFactor < 0.85) {
        keyLight.position.set(
          Math.cos(sunAngle) * -105,
          Math.max(22, Math.sin(sunAngle) * 105),
          62
        );
      } else {
        keyLight.position.set(-55, 85, 45); // Moonlight position
      }

      // Sky & Fog blend
      _skyCurrent.copy(_skyDay);
      if (sunsetFactor > 0.01) {
        _skyCurrent.lerp(_skySunset, sunsetFactor * 0.85);
      }
      if (nightFactor > 0.01) {
        _skyCurrent.lerp(
          nightFactor < 0.5 ? _skyTwilight : _skyNight,
          nightFactor
        );
      }
      (scene.background as THREE.Color).copy(_skyCurrent);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(_skyCurrent);
        scene.fog.density = THREE.MathUtils.lerp(0.0018, 0.0032, nightFactor);
      }

      // Key light & ambient balance
      keyLight.color
        .copy(_sunDayColor)
        .lerp(_sunSunsetColor, sunsetFactor * 0.8)
        .lerp(_moonColor, nightFactor);
      keyLight.intensity =
        THREE.MathUtils.lerp(1.9, 0.36, nightFactor) - sunsetFactor * 0.35;

      hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkyNight, nightFactor);
      hemiLight.groundColor.copy(_hemiGndDay).lerp(_hemiGndNight, nightFactor);
      hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.32, nightFactor);
      rimLight.intensity = THREE.MathUtils.lerp(0.42, 0.25, nightFactor);
      scene.environmentIntensity = THREE.MathUtils.lerp(0.72, 0.14, nightFactor);

      // Night Lights Activation (Windows, Streetlamps, PointLights, Sign Floods, Stars)
      const glowLevel = THREE.MathUtils.smoothstep(nightFactor + sunsetFactor * 0.35, 0.2, 0.95);
      bldHandle.warmWindowMat.emissiveIntensity = glowLevel * 2.1;
      bldHandle.coolWindowMat.emissiveIntensity = glowLevel * 1.9;
      bldHandle.doorGlassMat.emissiveIntensity = glowLevel * 1.6;
      envHandle.lampBulbMaterial.emissiveIntensity = glowLevel * 2.8;
      envHandle.lampHaloMaterial.opacity = glowLevel * 0.26;
      envHandle.signFloodMaterial.emissiveIntensity = glowLevel * 2.0;
      envHandle.starsMaterial.opacity = THREE.MathUtils.smoothstep(nightFactor, 0.45, 1.0) * 0.9;

      for (const pl of envHandle.nightPointLights) {
        pl.intensity = glowLevel * 42;
      }

      // 3. Animate Thai Flag waving gently in breeze
      const posAttr = envHandle.flagMesh.geometry.attributes
        .position as THREE.BufferAttribute;
      const rest = envHandle.flagRestPositions;
      for (let i = 0; i < posAttr.count; i++) {
        const rx = rest[i * 3];
        const ry = rest[i * 3 + 1];
        const pinFactor = THREE.MathUtils.clamp(rx / 4.4, 0, 1);
        const wave =
          Math.sin(rx * 1.7 - elapsed * 4.2 + ry * 0.6) * 0.28 * pinFactor;
        posAttr.setZ(i, wave);
      }
      posAttr.needsUpdate = true;

      // 4. Selection / Hover Ring highlight on ground
      for (const [id, ring] of bldHandle.selectionRings.entries()) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        const isSel = selectedIdRef.current === id;
        const isHov = hoveredIdRef.current === id;
        const targetOp = isSel ? 0.88 : isHov ? 0.5 : 0.0;
        mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOp, 10, dt);
        mat.color.setHex(isSel ? 0xfacc15 : 0x38bdf8);
      }

      // 5. Render Scene & Update Projected Thai Labels
      renderer.render(scene, camera);

      const curW = container.clientWidth || window.innerWidth;
      const curH = container.clientHeight || window.innerHeight;
      updateProjectedLabels(curW, curH);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envHandle.dispose();
      bldHandle.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isNightUI = timeOfDay >= 18.2 || timeOfDay <= 6.2;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Dedicated WebGL Mount Container (isolated from React HUD siblings) */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Semantic Projected Thai Building Labels Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
        {CAMPUS_PLACES.map((place: CampusPlace) => {
          const isSelected = selectedId === place.id;
          const isHovered = hoveredId === place.id;
          return (
            <button
              key={place.id}
              ref={(el) => {
                if (el) labelElsRef.current.set(place.id, el);
                else labelElsRef.current.delete(place.id);
              }}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlace(place.id);
              }}
              onMouseEnter={() => onHoverPlace(place.id)}
              onMouseLeave={() => onHoverPlace(null)}
              style={{ opacity: 0, left: 0, top: 0 }}
              className={`absolute flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors duration-150 shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                isSelected
                  ? 'bg-amber-400 text-slate-950 border-amber-200 font-semibold shadow-lg'
                  : isHovered
                    ? 'bg-sky-600 text-white border-sky-300 shadow-lg'
                    : isNightUI
                      ? 'bg-slate-900/90 text-slate-100 border-slate-600 hover:bg-sky-700'
                      : 'bg-white/95 text-slate-800 border-slate-200 hover:bg-sky-50'
              }`}
            >
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-bold font-mono-num text-white shrink-0"
                style={{ backgroundColor: place.accentHex }}
              >
                {place.number}
              </span>
              <span className="font-display tracking-tight">{place.name}</span>
            </button>
          );
        })}

        {/* Road Direction Name Markers */}
        {CAMPUS_ROADS.map((road) => (
          <div
            key={road.id}
            ref={(el) => {
              if (el) roadElsRef.current.set(road.id, el);
              else roadElsRef.current.delete(road.id);
            }}
            style={{ opacity: 0, left: 0, top: 0 }}
            className={`absolute px-2.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shadow-sm ${
              isNightUI
                ? 'bg-slate-900/85 text-sky-200 border-sky-700/80'
                : 'bg-blue-900/90 text-white border-blue-700'
            }`}
          >
            {road.name} · {road.directionLabel}
          </div>
        ))}
      </div>
    </div>
  );
}
