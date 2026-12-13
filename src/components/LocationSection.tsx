import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ArrowLeft, Compass, ExternalLink, MapPin, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VENUE_INFO } from '../types/workshop';

type ViewMode = 'globe' | 'area';

// Approximate continent bounding ellipses / polygon checks for crisp monochrome dot-matrix Earth
function isLand(lat: number, lon: number): boolean {
  const regions: Array<[number, number, number, number]> = [
    // North America
    [48, -105, 22, 34],
    [25, -100, 12, 16],
    [62, -145, 10, 20],
    [72, -42, 10, 18], // Greenland
    // South America
    [-12, -60, 20, 16],
    [-34, -65, 16, 10],
    // Europe
    [51, 14, 13, 22],
    [62, 18, 9, 14],
    // Africa (including Algeria / North Africa coast near 36.8N, 5.8E)
    [22, 12, 15, 24],
    [4, 22, 16, 20],
    [-18, 25, 16, 13],
    // Asia
    [55, 85, 18, 52],
    [32, 96, 16, 30],
    [22, 78, 12, 12], // India
    [24, 46, 11, 14], // Arabian Peninsula
    [12, 104, 10, 10], // SE Asia
    [36, 138, 6, 5], // Japan
    // Australia
    [-25, 134, 11, 18],
  ];
  // Carve out Mediterranean Sea so North Africa & Europe read crisply
  if (lat > 35.5 && lat < 42 && lon > -5 && lon < 34) {
    if (!(lat > 36 && lat < 37.5 && lon > 3 && lon < 9)) {
      return false;
    }
  }
  for (const [clat, clon, rlat, rlon] of regions) {
    const dlat = (lat - clat) / rlat;
    const dlon = (lon - clon) / rlon;
    const ripple = 0.14 * Math.sin(lat * 0.25) * Math.cos(lon * 0.2);
    if (dlat * dlat + dlon * dlon <= 1 + ripple) return true;
  }
  return false;
}

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

export function LocationSection() {
  const { t } = useLanguage();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('globe');
  const [webglReady, setWebglReady] = useState(true);
  const [pinScreenPos, setPinScreenPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 50,
    y: 50,
    visible: true,
  });
  const [areaMarkerPos, setAreaMarkerPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 50,
    y: 44,
    visible: false,
  });

  const controllerRef = useRef<{
    zoomToArea: () => void;
    returnToGlobe: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initW = Math.max(320, container.clientWidth || window.innerWidth);
    const initH = Math.max(380, container.clientHeight || 480);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
    camera.position.set(0, 0.25, 5.1);

    // Crisp monochrome architectural lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xe4e4e7, 1.0);
    rimLight.position.set(-6, -2, -4);
    scene.add(rimLight);

    // =========================================================
    // GROUP 1: MONOCHROME 3D EARTH GLOBE
    // =========================================================
    const globeGroup = new THREE.Group();
    const GLOBE_R = 1.65;

    // Matte charcoal-black core sphere with subtle rim readability
    const coreGeo = new THREE.SphereGeometry(GLOBE_R * 0.992, 48, 48);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x141418,
      roughness: 0.8,
      metalness: 0.15,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(coreMesh);

    // Crisp white wireframe graticule
    const wireGeo = new THREE.SphereGeometry(GLOBE_R * 1.002, 28, 18);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // High-contrast white dot-matrix continents
    const landPositions: number[] = [];
    for (let lat = -78; lat <= 78; lat += 2.4) {
      const lonStep = Math.max(2.4, 2.4 / Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
      for (let lon = -180; lon < 180; lon += lonStep) {
        if (isLand(lat, lon)) {
          const p = latLonToVec3(lat, lon, GLOBE_R * 1.015);
          landPositions.push(p.x, p.y, p.z);
        }
      }
    }
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute('position', new THREE.Float32BufferAttribute(landPositions, 3));
    const landMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.055,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.98,
    });
    globeGroup.add(new THREE.Points(landGeo, landMat));

    // Outer monochrome atmosphere ring
    const haloGeo = new THREE.RingGeometry(GLOBE_R * 1.06, GLOBE_R * 1.085, 72);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.28,
    });
    const haloRing = new THREE.Mesh(haloGeo, haloMat);
    scene.add(haloRing);

    // Jijel, Algeria Pin (36.8206 N, 5.7667 E)
    const jijelPos = latLonToVec3(VENUE_INFO.lat, VENUE_INFO.lng, GLOBE_R * 1.02);
    const pinGroup = new THREE.Group();
    pinGroup.position.copy(jijelPos);
    pinGroup.lookAt(jijelPos.clone().multiplyScalar(2));

    const pinStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    pinStem.rotation.x = Math.PI / 2;
    pinStem.position.z = 0.12;
    pinGroup.add(pinStem);

    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    pinHead.position.z = 0.25;
    pinGroup.add(pinHead);

    // Larger invisible hit sphere so clicking the pin is effortless (Fitts's law)
    const pinHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pinHitMesh.position.z = 0.18;
    pinGroup.add(pinHitMesh);

    const pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.125, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    pulseRing.position.z = 0.03;
    pinGroup.add(pulseRing);

    globeGroup.add(pinGroup);

    // Orient globe initially so Algeria / Mediterranean faces viewer clearly
    const targetInitialY = -Math.atan2(jijelPos.x, jijelPos.z);
    globeGroup.rotation.y = targetInitialY - 0.35;
    globeGroup.rotation.x = 0.32;
    scene.add(globeGroup);

    // =========================================================
    // GROUP 2: BLACK & WHITE 3D ARCHITECTURAL AREA MODEL (JIJEL)
    // =========================================================
    const areaGroup = new THREE.Group();
    areaGroup.visible = false;
    areaGroup.scale.setScalar(0.01);

    // Architectural base terrain plinth
    const baseGeo = new THREE.CylinderGeometry(2.75, 2.95, 0.22, 48);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1c1c21, roughness: 0.85 });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.14;
    areaGroup.add(baseMesh);

    const plinthRing = new THREE.Mesh(
      new THREE.RingGeometry(2.72, 2.78, 64),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }),
    );
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = -0.02;
    areaGroup.add(plinthRing);

    // Grid streets on plinth
    const gridHelper = new THREE.GridHelper(4.6, 16, 0xa1a1aa, 0x3f3f46);
    gridHelper.position.y = -0.025;
    areaGroup.add(gridHelper);

    // Coastal curved sea strip edge (Jijel Mediterranean vibe)
    const seaArc = new THREE.Mesh(
      new THREE.RingGeometry(2.25, 2.72, 40, 1, -0.7, 1.5),
      new THREE.MeshBasicMaterial({ color: 0x3f3f46, side: THREE.DoubleSide }),
    );
    seaArc.rotation.x = -Math.PI / 2;
    seaArc.position.y = -0.02;
    areaGroup.add(seaArc);

    // Surrounding stylized random architectural city blocks (monochrome)
    const blockSpecs: Array<[number, number, number, number, number, number]> = [
      [-1.35, -0.9, 0.55, 0.42, 0.55, 0x3f3f46],
      [-0.72, -1.25, 0.48, 0.62, 0.45, 0x52525b],
      [0.95, -1.15, 0.62, 0.48, 0.5, 0x3f3f46],
      [1.45, -0.45, 0.52, 0.72, 0.58, 0x52525b],
      [-1.5, 0.25, 0.5, 0.54, 0.72, 0x3f3f46],
      [-1.05, 1.05, 0.65, 0.36, 0.48, 0x71717a],
      [0.35, 1.25, 0.7, 0.44, 0.5, 0x3f3f46],
      [1.22, 0.78, 0.58, 0.52, 0.52, 0x52525b],
      [-0.25, -1.55, 0.45, 0.35, 0.42, 0x27272a],
      [1.72, 0.28, 0.38, 0.3, 0.44, 0x3f3f46],
    ];

    const edgeMatSubtle = new THREE.LineBasicMaterial({ color: 0xe4e4e7, transparent: true, opacity: 0.65 });
    for (const [bx, bz, bw, bh, bd, col] of blockSpecs) {
      const geo = new THREE.BoxGeometry(bw, bh, bd);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(bx, bh / 2, bz);
      areaGroup.add(mesh);

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMatSubtle);
      edges.position.copy(mesh.position);
      areaGroup.add(edges);
    }

    // Minimalist geometric monochrome trees
    const treeCoords: Array<[number, number]> = [
      [-0.55, 0.62],
      [0.62, 0.55],
      [-0.78, -0.25],
      [0.82, -0.48],
      [0.12, -0.82],
    ];
    for (const [tx, tz] of treeCoords) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.3, 6),
        new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.8 }),
      );
      cone.position.set(tx, 0.17, tz);
      areaGroup.add(cone);
    }

    // HERO VENUE PAVILION: مركز الترفيه العلمي جيجل (highlighted crisp white architectural centerpiece)
    const venueBaseGeo = new THREE.BoxGeometry(0.92, 0.44, 0.72);
    const venueMat = new THREE.MeshStandardMaterial({
      color: 0xfafafa,
      roughness: 0.35,
      metalness: 0.15,
    });
    const venueBase = new THREE.Mesh(venueBaseGeo, venueMat);
    venueBase.position.set(0, 0.22, 0);
    areaGroup.add(venueBase);

    const venueUpperGeo = new THREE.BoxGeometry(0.56, 0.24, 0.48);
    const venueUpper = new THREE.Mesh(venueUpperGeo, venueMat);
    venueUpper.position.set(0.08, 0.56, -0.04);
    areaGroup.add(venueUpper);

    // Architectural crisp black outline edges on main pavilion
    const venueEdgeMat = new THREE.LineBasicMaterial({ color: 0x09090b });
    const venueEdges1 = new THREE.LineSegments(new THREE.EdgesGeometry(venueBaseGeo), venueEdgeMat);
    venueEdges1.position.copy(venueBase.position);
    areaGroup.add(venueEdges1);

    const venueEdges2 = new THREE.LineSegments(new THREE.EdgesGeometry(venueUpperGeo), venueEdgeMat);
    venueEdges2.position.copy(venueUpper.position);
    areaGroup.add(venueEdges2);

    // Floating white beacon over the venue roof
    const venueBeaconAnchor = new THREE.Object3D();
    venueBeaconAnchor.position.set(0, 1.05, 0);
    areaGroup.add(venueBeaconAnchor);

    const areaBeaconDiamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: false }),
    );
    areaBeaconDiamond.position.set(0, 0.92, 0);
    areaGroup.add(areaBeaconDiamond);

    const areaRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.67, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
    );
    areaRing.rotation.x = -Math.PI / 2;
    areaRing.position.y = 0.01;
    areaGroup.add(areaRing);

    areaGroup.rotation.y = 0.45;
    scene.add(areaGroup);

    // =========================================================
    // INTERACTION: DRAG + INERTIA + RAYCAST CLICK ON JIJEL PIN
    // =========================================================
    let currentMode: ViewMode = 'globe';
    let isDragging = false;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;
    let velX = 0;
    let velY = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const zoomToArea = () => {
      if (currentMode === 'area') return;
      currentMode = 'area';
      setViewMode('area');

      const tl = gsap.timeline();
      // Rotate Jijel smoothly toward front & zoom camera into the globe
      tl.to(globeGroup.rotation, {
        y: targetInitialY,
        x: 0.45,
        duration: 0.65,
        ease: 'power2.inOut',
      })
        .to(
          camera.position,
          { z: 2.6, y: 0.3, duration: 0.65, ease: 'power2.in' },
          '<',
        )
        .add(() => {
          globeGroup.visible = false;
          haloRing.visible = false;
          areaGroup.visible = true;
          areaGroup.scale.setScalar(0.12);
          areaGroup.rotation.y = 0.55;
        })
        .to(camera.position, {
          x: 0,
          y: 2.35,
          z: 3.85,
          duration: 0.75,
          ease: 'power3.out',
        })
        .to(
          areaGroup.scale,
          { x: 1, y: 1, z: 1, duration: 0.7, ease: 'back.out(1.25)' },
          '<',
        );
    };

    const returnToGlobe = () => {
      if (currentMode === 'globe') return;
      currentMode = 'globe';
      setViewMode('globe');

      const tl = gsap.timeline();
      tl.to(areaGroup.scale, { x: 0.08, y: 0.08, z: 0.08, duration: 0.35, ease: 'power2.in' })
        .add(() => {
          areaGroup.visible = false;
          globeGroup.visible = true;
          haloRing.visible = true;
        })
        .to(camera.position, {
          x: 0,
          y: 0.25,
          z: 5.4,
          duration: 0.65,
          ease: 'power3.out',
        });
    };

    controllerRef.current = { zoomToArea, returnToGlobe };

    const domEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragDistance += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      if (currentMode === 'globe') {
        globeGroup.rotation.y += dx * 0.0065;
        globeGroup.rotation.x = THREE.MathUtils.clamp(globeGroup.rotation.x + dy * 0.005, -1.0, 1.0);
      } else {
        areaGroup.rotation.y += dx * 0.007;
      }
      velX = dx * 0.004;
      velY = dy * 0.003;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      // If it was a tap/click (not a drag), check raycast hit on Jijel pin
      if (dragDistance < 8 && currentMode === 'globe') {
        const rect = domEl.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects([pinHitMesh, pinHead], false);
        if (hits.length > 0) {
          zoomToArea();
        }
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // =========================================================
    // RENDER LOOP + 3D-TO-2D MARKER PROJECTION
    // =========================================================
    let rafId = 0;
    const tempVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const clock = new THREE.Clock();

    const animate = () => {
      const elapsed = clock.getElapsedTime();

      if (!isDragging) {
        if (currentMode === 'globe') {
          if (!prefersReduced) globeGroup.rotation.y += 0.0018 + velX;
          globeGroup.rotation.x = THREE.MathUtils.clamp(globeGroup.rotation.x + velY, -1.0, 1.0);
        } else {
          if (!prefersReduced) areaGroup.rotation.y += 0.0024 + velX;
        }
        velX *= 0.92;
        velY *= 0.92;
      }

      // Pulse Jijel radar ring
      const pulse = 1 + 0.55 * ((elapsed * 0.9) % 1);
      pulseRing.scale.setScalar(pulse);
      (pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - ((elapsed * 0.9) % 1));

      // Rotate venue beacon diamond gently
      areaBeaconDiamond.rotation.y = elapsed * 1.6;
      areaBeaconDiamond.position.y = 0.92 + Math.sin(elapsed * 2.5) * 0.05;

      camera.lookAt(0, currentMode === 'area' ? 0.25 : 0, 0);
      renderer.render(scene, camera);

      // Project interactive HTML markers to exact 3D coordinates
      if (currentMode === 'globe') {
        pinHead.getWorldPosition(tempVec);
        // Check if pin is facing the front hemisphere
        camDir.copy(camera.position).normalize();
        const frontFacing = tempVec.clone().normalize().dot(camDir) > 0.05;
        tempVec.project(camera);
        setPinScreenPos({
          x: (tempVec.x * 0.5 + 0.5) * 100,
          y: (-tempVec.y * 0.5 + 0.5) * 100,
          visible: frontFacing,
        });
        setAreaMarkerPos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      } else {
        venueBeaconAnchor.getWorldPosition(tempVec);
        tempVec.project(camera);
        setAreaMarkerPos({
          x: (tempVec.x * 0.5 + 0.5) * 100,
          y: (-tempVec.y * 0.5 + 0.5) * 100,
          visible: true,
        });
        setPinScreenPos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      }

      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
      if (domEl.parentElement === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  return (
    <section
      id="location"
      className="snap-section relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#08080A] text-white"
    >
      {/* Subtle monochrome architectural grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Top Editorial Header */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 pt-20 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="max-w-xl">
          <p className="font-mono-tabular text-xs font-medium tracking-[0.22em] text-zinc-400 uppercase">
            02 / 04 · {t.location.eyebrow}
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {t.location.title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-zinc-400 sm:text-base">
            {viewMode === 'globe' ? t.location.subtitle : t.location.zoomedSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === 'globe' ? (
            <button
              type="button"
              data-testid="location-zoom-btn"
              onClick={() => controllerRef.current?.zoomToArea()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition-transform duration-150 hover:bg-zinc-200 active:scale-[0.98]"
            >
              <Compass className="h-4 w-4 stroke-[1.75]" />
              <span>{t.location.inspectBtn}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="location-back-globe-btn"
                onClick={() => controllerRef.current?.returnToGlobe()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
              >
                <RotateCcw className="h-4 w-4 stroke-[1.75]" />
                <span>{t.location.backToGlobe}</span>
              </button>
              <a
                href={VENUE_INFO.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="location-maps-link"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition-transform hover:bg-zinc-200 active:scale-[0.98]"
              >
                <ExternalLink className="h-4 w-4 stroke-[1.75]" />
                <span>{t.location.openMaps}</span>
              </a>
            </>
          )}
        </div>
      </div>

      {/* 3D Interactive Viewport */}
      <div className="relative z-10 mx-auto my-2 flex w-full max-w-7xl flex-1 items-center justify-center px-4">
        {webglReady ? (
          <div
            ref={mountRef}
            className="relative h-[360px] w-full cursor-grab active:cursor-grabbing sm:h-[48vh] sm:min-h-[360px] sm:max-h-[480px]"
            aria-label="Interactive monochrome 3D globe and Jijel venue model"
          >
            {/* Interactive 3D-tracked Globe Pin Trigger */}
            {viewMode === 'globe' && pinScreenPos.visible && (
              <button
                type="button"
                data-testid="globe-pin-marker"
                onClick={() => controllerRef.current?.zoomToArea()}
                style={{
                  left: `${pinScreenPos.x}%`,
                  top: `${pinScreenPos.y}%`,
                }}
                className="group absolute z-20 -translate-x-1/2 -translate-y-full -mt-2 flex items-center gap-2 rounded-full border border-white bg-black/90 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-white shadow-[0_10px_30px_rgba(0,0,0,0.85)] transition-transform duration-150 hover:scale-105"
              >
                <span className="h-2 w-2 rounded-full bg-white" />
                <span className="font-mono-tabular whitespace-nowrap">{t.location.pinLabel}</span>
              </button>
            )}

            {/* Interactive 3D-tracked Area Venue Marker -> Opens Google Maps */}
            {viewMode === 'area' && areaMarkerPos.visible && (
              <a
                href={VENUE_INFO.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="area-venue-marker"
                style={{
                  left: `${areaMarkerPos.x}%`,
                  top: `${areaMarkerPos.y}%`,
                }}
                className="group absolute z-20 -translate-x-1/2 -translate-y-full flex flex-col items-center focus-visible:outline-2 focus-visible:outline-white"
              >
                <div className="flex items-center gap-2.5 rounded-xl border border-white bg-white px-4 py-2.5 text-black shadow-[0_18px_40px_rgba(0,0,0,0.85)] transition-transform duration-150 group-hover:-translate-y-1">
                  <MapPin className="h-5 w-5 shrink-0 stroke-[2]" />
                  <div className="text-start">
                    <p className="text-sm font-bold leading-tight whitespace-nowrap">
                      {t.location.venueName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-zinc-600">
                      <span>{t.location.markerHint}</span>
                      <ExternalLink className="h-3 w-3" />
                    </p>
                  </div>
                </div>
                <span className="h-5 w-px bg-white" />
                <span className="h-2.5 w-2.5 rounded-full border-2 border-black bg-white" />
              </a>
            )}
          </div>
        ) : (
          /* Graceful fallback if WebGL is disabled in browser */
          <div className="flex flex-col items-center gap-4 rounded-xl border border-white/15 bg-zinc-950 p-8 text-center">
            <MapPin className="h-8 w-8 text-white" />
            <p className="text-lg font-semibold">{t.location.venueName}</p>
            <p className="font-mono-tabular text-xs text-zinc-400">{VENUE_INFO.coordsLabel}</p>
            <a
              href={VENUE_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-black"
            >
              <span>{t.location.openMaps}</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}
      </div>

      {/* Bottom Coordinates & Venue Meta Strip */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <MapPin className="h-4 w-4 text-white stroke-[1.75]" />
          <div>
            <p className="text-sm font-semibold text-white">{t.location.venueName}</p>
            <p className="text-xs text-zinc-400">{t.location.venueNameSub}</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <span className="hidden font-mono-tabular text-xs text-zinc-400 sm:inline">
            {VENUE_INFO.coordsLabel}
          </span>
          <span className="flex items-center gap-1.5 font-mono-tabular text-xs text-zinc-400">
            <ArrowLeft className="h-3.5 w-3.5" />
            {t.location.dragHint}
          </span>
        </div>
      </div>
    </section>
  );
}
