import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { Compass, ExternalLink, MapPin, RotateCcw } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VENUE_INFO } from '../types/workshop';
import { useScrollTextFade } from '../hooks/useScrollTextFade';

type ViewMode = 'globe' | 'area';

function isLand(lat: number, lon: number): boolean {
  const regions: Array<[number, number, number, number]> = [
    [48, -105, 22, 34],
    [25, -100, 12, 16],
    [62, -145, 10, 20],
    [72, -42, 10, 18],
    [-12, -60, 20, 16],
    [-34, -65, 16, 10],
    [51, 14, 13, 22],
    [62, 18, 9, 14],
    [22, 12, 15, 24],
    [4, 22, 16, 20],
    [-18, 25, 16, 13],
    [55, 85, 18, 52],
    [32, 96, 16, 30],
    [22, 78, 12, 12],
    [24, 46, 11, 14],
    [12, 104, 10, 10],
    [36, 138, 6, 5],
    [-25, 134, 11, 18],
  ];
  if (lat > 35.5 && lat < 42 && lon > -5 && lon < 34) {
    if (!(lat > 36 && lat < 37.5 && lon > 3 && lon < 9)) return false;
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
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

/**
 * Builds a museum-grade monochrome architectural scale model of
 * مركز الترفيه العلمي جيجل & surrounding coastal Jijel district.
 */
function buildArchitecturalVenueModel(): {
  areaGroup: THREE.Group;
  beaconAnchor: THREE.Object3D;
  beaconCrown: THREE.Mesh;
  dustPoints: THREE.Points;
} {
  const areaGroup = new THREE.Group();

  // Shared high-craft architectural materials
  const matObsidian = new THREE.MeshStandardMaterial({
    color: 0x0e0e12,
    roughness: 0.72,
    metalness: 0.28,
  });
  const matPlinth = new THREE.MeshStandardMaterial({
    color: 0x16161c,
    roughness: 0.55,
    metalness: 0.35,
  });
  const matWater = new THREE.MeshStandardMaterial({
    color: 0x0a0a0f,
    roughness: 0.12,
    metalness: 0.88,
  });
  const matConcreteDark = new THREE.MeshStandardMaterial({
    color: 0x26262e,
    roughness: 0.62,
    metalness: 0.18,
  });
  const matConcreteMid = new THREE.MeshStandardMaterial({
    color: 0x3b3b45,
    roughness: 0.52,
    metalness: 0.22,
  });
  const matPavilionWhite = new THREE.MeshStandardMaterial({
    color: 0xf7f7fa,
    roughness: 0.22,
    metalness: 0.15,
  });
  // Fast zero-extra-pass architectural glass (avoids transmission full-screen re-render lag)
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.08,
    metalness: 0.35,
    transparent: true,
    opacity: 0.44,
  });
  const matCoreGlow = new THREE.MeshBasicMaterial({
    color: 0xf6c5ca,
    transparent: true,
    opacity: 0.85,
  });
  const matPinkAccent = new THREE.MeshBasicMaterial({
    color: 0xd46d77,
    transparent: true,
    opacity: 0.88,
  });
  const matEdgeBright = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
  });
  const matEdgeFine = new THREE.LineBasicMaterial({
    color: 0xa1a1aa,
    transparent: true,
    opacity: 0.45,
  });

  // 1. Multi-step architectural circular pedestal
  const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.72, 0.22, 72), matObsidian);
  lowerBase.position.y = -0.24;
  areaGroup.add(lowerBase);

  const upperDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.38, 3.44, 0.16, 72), matPlinth);
  upperDeck.position.y = -0.08;
  upperDeck.receiveShadow = true;
  areaGroup.add(upperDeck);

  // Double chrome/white architectural perimeter bevel rings
  const ringOuter = new THREE.Mesh(
    new THREE.RingGeometry(3.35, 3.41, 96),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }),
  );
  ringOuter.rotation.x = -Math.PI / 2;
  ringOuter.position.y = 0.006;
  areaGroup.add(ringOuter);

  const ringInner = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.45, 72),
    new THREE.MeshBasicMaterial({ color: 0xd46d77, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
  );
  ringInner.rotation.x = -Math.PI / 2;
  ringInner.position.y = 0.012;
  areaGroup.add(ringInner);

  // 2. Reflective Mediterranean Seafront Cove (Jijel Coastline)
  const seaBasin = new THREE.Mesh(
    new THREE.RingGeometry(2.35, 3.33, 64, 1, -0.85, 1.9),
    matWater,
  );
  seaBasin.rotation.x = -Math.PI / 2;
  seaBasin.position.y = 0.008;
  areaGroup.add(seaBasin);

  // Promenade seawall curve
  const seawall = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.035, 12, 64, 1.9),
    matPavilionWhite,
  );
  seawall.rotation.x = Math.PI / 2;
  seawall.rotation.z = -0.85;
  seawall.position.y = 0.025;
  areaGroup.add(seawall);

  // 3. Architectural Boulevard Grid & Radiant Avenue Lines
  const grid = new THREE.GridHelper(5.4, 22, 0x52525b, 0x222229);
  grid.position.y = 0.003;
  areaGroup.add(grid);

  // Two crisp intersecting main boulevards
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.4 });
  const roadX = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.012, 0.34), roadMat);
  roadX.position.set(0, 0.006, 0.92);
  areaGroup.add(roadX);

  const roadZ = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 5.8), roadMat);
  roadZ.position.set(-1.15, 0.006, 0);
  areaGroup.add(roadZ);

  // Boulevard median dashed white markings + glowing streetlamp posts
  for (let i = -2.4; i <= 2.4; i += 0.45) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.014, 0.025),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
    );
    dash.position.set(i, 0.008, 0.92);
    areaGroup.add(dash);
  }
  const lampCoords: Array<[number, number]> = [
    [-2.0, 0.68],
    [-0.4, 0.68],
    [1.1, 0.68],
    [2.1, 0.68],
    [-0.9, -1.6],
    [-0.9, -0.4],
    [-0.9, 1.6],
  ];
  for (const [lx, lz] of lampCoords) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.28, 8), matConcreteMid);
    pole.position.set(lx, 0.14, lz);
    areaGroup.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), matCoreGlow);
    bulb.position.set(lx, 0.29, lz);
    areaGroup.add(bulb);
  }

  // 4. HERO LANDMARK: مركز الترفيه العلمي جيجل (Sculpted Modern Cultural & Science Pavilion)
  const landmark = new THREE.Group();

  // Stepped white marble-like podium terrace (3 tiers)
  for (let tier = 0; tier < 3; tier++) {
    const rad = 1.28 - tier * 0.12;
    const stepMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad + 0.04, 0.07, 48),
      matPavilionWhite,
    );
    stepMesh.position.y = 0.035 + tier * 0.065;
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    landmark.add(stepMesh);
  }

  // Illuminated inner core atrium cylinder
  const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.56, 36), matCoreGlow);
  innerCore.position.y = 0.46;
  landmark.add(innerCore);

  // Translucent architectural glass facade drum
  const glassDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.58, 40), matGlass);
  glassDrum.position.y = 0.48;
  landmark.add(glassDrum);

  // Sculpted cantilevered lower & upper white wing slabs
  const wingGeo = new THREE.BoxGeometry(1.62, 0.1, 0.92);
  const lowerWing = new THREE.Mesh(wingGeo, matPavilionWhite);
  lowerWing.position.set(0, 0.78, 0);
  lowerWing.castShadow = true;
  landmark.add(lowerWing);
  const lowerWingEdges = new THREE.LineSegments(new THREE.EdgesGeometry(wingGeo), matEdgeBright);
  lowerWingEdges.position.copy(lowerWing.position);
  landmark.add(lowerWingEdges);

  // Slender architectural colonnade pillars supporting the floating roof canopy
  const pillarPositions: Array<[number, number]> = [
    [-0.72, -0.38],
    [-0.24, -0.38],
    [0.24, -0.38],
    [0.72, -0.38],
    [-0.72, 0.38],
    [-0.24, 0.38],
    [0.24, 0.38],
    [0.72, 0.38],
  ];
  for (const [px, pz] of pillarPositions) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.56, 12), matPavilionWhite);
    col.position.set(px, 0.48, pz);
    col.castShadow = true;
    landmark.add(col);
  }

  // Second cantilevered gallery volume rotated subtly for luxury museum silhouette
  const upperGalleryGeo = new THREE.BoxGeometry(1.12, 0.24, 0.68);
  const upperGallery = new THREE.Mesh(upperGalleryGeo, matPavilionWhite);
  upperGallery.position.set(0.08, 0.96, -0.04);
  upperGallery.castShadow = true;
  landmark.add(upperGallery);
  const upperEdges = new THREE.LineSegments(new THREE.EdgesGeometry(upperGalleryGeo), matEdgeBright);
  upperEdges.position.copy(upperGallery.position);
  landmark.add(upperEdges);

  // Science Center Geodesic Observatory Dome crown + meridian arch ribs
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    matPavilionWhite,
  );
  dome.position.set(-0.08, 1.08, 0.02);
  landmark.add(dome);

  const domeWire = new THREE.Mesh(
    new THREE.SphereGeometry(0.328, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x09090b, wireframe: true, transparent: true, opacity: 0.55 }),
  );
  domeWire.position.copy(dome.position);
  landmark.add(domeWire);

  // Pink signature halo strip beneath floating roof
  const roofAccent = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.022, 0.86), matPinkAccent);
  roofAccent.position.set(0, 0.72, 0);
  landmark.add(roofAccent);

  areaGroup.add(landmark);

  // 5. Layered Architectural Surrounding Buildings (terraced heights, rooftop penthouses & louver bands)
  const buildings: Array<{
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rot?: number;
    bright?: boolean;
  }> = [
    { x: -1.95, z: -1.25, w: 0.78, h: 0.68, d: 0.62, rot: 0.1 },
    { x: -1.78, z: -0.25, w: 0.64, h: 0.92, d: 0.78, bright: true },
    { x: -0.35, z: -1.85, w: 0.92, h: 0.58, d: 0.56 },
    { x: 0.85, z: -1.72, w: 0.74, h: 0.84, d: 0.64, bright: true },
    { x: 1.78, z: -1.05, w: 0.68, h: 0.62, d: 0.72, rot: -0.14 },
    { x: -2.08, z: 1.52, w: 0.72, h: 0.52, d: 0.58 },
    { x: -0.32, z: 1.78, w: 0.88, h: 0.64, d: 0.54, bright: true },
    { x: 0.96, z: 1.65, w: 0.78, h: 0.74, d: 0.62 },
    { x: 1.92, z: 1.28, w: 0.58, h: 0.46, d: 0.58, rot: 0.12 },
  ];

  for (const b of buildings) {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);
    if (b.rot) bGroup.rotation.y = b.rot;

    const mainGeo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const mainMesh = new THREE.Mesh(mainGeo, b.bright ? matConcreteMid : matConcreteDark);
    mainMesh.position.y = b.h / 2;
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    bGroup.add(mainMesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mainGeo), matEdgeFine);
    edges.position.copy(mainMesh.position);
    bGroup.add(edges);

    // Rooftop stepped mechanical penthouse
    const pentGeo = new THREE.BoxGeometry(b.w * 0.56, 0.14, b.d * 0.54);
    const pent = new THREE.Mesh(pentGeo, matPlinth);
    pent.position.y = b.h + 0.07;
    bGroup.add(pent);

    // Subtle horizontal architectural floor louver bands
    const floors = Math.max(2, Math.floor(b.h / 0.22));
    for (let f = 1; f < floors; f++) {
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(b.w + 0.015, 0.018, b.d + 0.015),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 }),
      );
      band.position.y = f * (b.h / floors);
      bGroup.add(band);
    }

    areaGroup.add(bGroup);
  }

  // 6. Sculpted Minimalist Architectural Trees (slim dark trunk + faceted white/silver foliage sphere)
  const treeCoords: Array<[number, number, number]> = [
    [-1.45, 0.52, 0.13],
    [-0.78, -1.22, 0.15],
    [0.52, -1.25, 0.12],
    [1.42, -0.35, 0.14],
    [1.38, 0.42, 0.12],
    [-0.18, 1.32, 0.14],
    [0.55, 1.3, 0.11],
  ];
  const matFoliage = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.65 });
  for (const [tx, tz, rad] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.18, 8), matConcreteDark);
    trunk.position.set(tx, 0.09, tz);
    areaGroup.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), matFoliage);
    crown.position.set(tx, 0.22 + rad * 0.6, tz);
    crown.castShadow = true;
    areaGroup.add(crown);
  }

  // 7. Floating Architectural Beacon & Marker Anchor above Observatory Dome
  const beaconAnchor = new THREE.Object3D();
  beaconAnchor.position.set(0, 1.82, 0);
  areaGroup.add(beaconAnchor);

  const beaconCrown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: 0xd46d77 }),
  );
  beaconCrown.position.set(0, 1.62, 0);
  areaGroup.add(beaconCrown);

  // Subtle floating architectural dust particles for luxury atmosphere
  const dustArr: number[] = [];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 2.8;
    dustArr.push(Math.cos(a) * r, 0.2 + Math.random() * 1.9, Math.sin(a) * r);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustArr, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.024, transparent: true, opacity: 0.42 }),
  );
  areaGroup.add(dustPoints);

  areaGroup.rotation.y = 0.52;
  return { areaGroup, beaconAnchor, beaconCrown, dustPoints };
}

export function LocationSection() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const headerOverlayRef = useRef<HTMLDivElement | null>(null);
  const footerOverlayRef = useRef<HTMLDivElement | null>(null);
  const pinMarkerRef = useRef<HTMLButtonElement | null>(null);
  const areaMarkerRef = useRef<HTMLAnchorElement | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('globe');
  const [webglReady, setWebglReady] = useState(true);
  const viewModeRef = useRef<ViewMode>('globe');
  viewModeRef.current = viewMode;

  useScrollTextFade(sectionRef, {
    shouldAnimate: () => viewModeRef.current === 'globe',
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
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const initW = Math.max(320, container.clientWidth || window.innerWidth);
    const initH = Math.max(480, container.clientHeight || window.innerHeight);
    const initAspect = initW / initH;
    // Cap pixel ratio to 1.5 for locked 60fps across retina laptops & mobile GPUs
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    const isMobileViewport = () =>
      window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    // Allow native vertical scroll on mobile (no drag-rotation lock); desktop keeps drag control
    renderer.domElement.style.touchAction = isMobileViewport() ? 'pan-y' : 'none';
    container.appendChild(renderer.domElement);

    const getGlobeCamZ = (aspect: number) =>
      aspect < 1 ? Math.min(11.2, 5.8 / Math.max(0.42, aspect * 0.96)) : 5.6;
    const getAreaCamPos = (aspect: number) =>
      aspect < 1
        ? { y: 4.1, z: Math.min(10.5, 5.6 / Math.max(0.45, aspect * 0.92)) }
        : { y: 2.75, z: 5.25 };

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, initAspect, 0.1, 100);
    camera.position.set(0, 0.2, getGlobeCamZ(initAspect));

    // Zero-lag architectural studio lighting (hemisphere + key + pink rim + cool fill)
    const hemi = new THREE.HemisphereLight(0xffffff, 0x18181f, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    const pinkRim = new THREE.PointLight(0xd46d77, 1.5, 14);
    pinkRim.position.set(-3.5, 2.4, -2.5);
    scene.add(pinkRim);

    const coolFill = new THREE.DirectionalLight(0xe4e4e7, 0.85);
    coolFill.position.set(-5, 3, 4);
    scene.add(coolFill);

    // =========================================================
    // GROUP 1: MONOCHROME 3D EARTH GLOBE
    // =========================================================
    const globeGroup = new THREE.Group();
    const GLOBE_R = 1.68;

    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_R * 0.992, 56, 56),
      new THREE.MeshStandardMaterial({ color: 0x0f0f13, roughness: 0.78, metalness: 0.18 }),
    );
    globeGroup.add(coreMesh);

    const wireMesh = new THREE.Mesh(
      new THREE.SphereGeometry(GLOBE_R * 1.002, 28, 18),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.2 }),
    );
    globeGroup.add(wireMesh);

    const landPositions: number[] = [];
    for (let lat = -78; lat <= 78; lat += 2.3) {
      const lonStep = Math.max(2.3, 2.3 / Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
      for (let lon = -180; lon < 180; lon += lonStep) {
        if (isLand(lat, lon)) {
          const p = latLonToVec3(lat, lon, GLOBE_R * 1.015);
          landPositions.push(p.x, p.y, p.z);
        }
      }
    }
    const landGeo = new THREE.BufferGeometry();
    landGeo.setAttribute('position', new THREE.Float32BufferAttribute(landPositions, 3));
    globeGroup.add(
      new THREE.Points(
        landGeo,
        new THREE.PointsMaterial({ color: 0xffffff, size: 0.054, sizeAttenuation: true, transparent: true, opacity: 0.96 }),
      ),
    );

    const haloRing = new THREE.Mesh(
      new THREE.RingGeometry(GLOBE_R * 1.06, GLOBE_R * 1.08, 84),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.24 }),
    );
    scene.add(haloRing);

    // Jijel Pin
    const jijelPos = latLonToVec3(VENUE_INFO.lat, VENUE_INFO.lng, GLOBE_R * 1.02);
    const pinGroup = new THREE.Group();
    pinGroup.position.copy(jijelPos);
    pinGroup.lookAt(jijelPos.clone().multiplyScalar(2));

    const pinStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.25, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    pinStem.rotation.x = Math.PI / 2;
    pinStem.position.z = 0.125;
    pinGroup.add(pinStem);

    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xd46d77 }),
    );
    pinHead.position.z = 0.26;
    pinGroup.add(pinHead);

    const pinHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pinHitMesh.position.z = 0.18;
    pinGroup.add(pinHitMesh);

    const pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.13, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    pulseRing.position.z = 0.03;
    pinGroup.add(pulseRing);

    globeGroup.add(pinGroup);

    const targetInitialY = -Math.atan2(jijelPos.x, jijelPos.z);
    globeGroup.rotation.y = targetInitialY - 0.3;
    globeGroup.rotation.x = 0.34;
    scene.add(globeGroup);

    // =========================================================
    // GROUP 2: EXPENSIVE 3D ARCHITECTURAL MODEL OF THE VENUE
    // =========================================================
    const { areaGroup, beaconAnchor, beaconCrown, dustPoints } = buildArchitecturalVenueModel();
    scene.add(areaGroup);

    // Pre-compile ALL shaders for both Globe and Area Model once at startup
    // so zooming in later has ZERO GPU shader-compilation hitch!
    areaGroup.visible = true;
    renderer.compile(scene, camera);
    areaGroup.visible = false;
    areaGroup.scale.setScalar(0.01);

    // =========================================================
    // INTERACTIONS & GSAP FADE-TO-TOP ZOOM TRANSITION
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

      // Fade all location header & footer text UPWARD and away -> pure full-screen 3D model!
      if (headerOverlayRef.current) {
        gsap.to(headerOverlayRef.current, {
          y: -46,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.in',
        });
      }
      if (footerOverlayRef.current) {
        gsap.to(footerOverlayRef.current, {
          y: -28,
          opacity: 0,
          duration: 0.28,
          ease: 'power2.in',
        });
      }

      const areaCam = getAreaCamPos(camera.aspect);
      const tl = gsap.timeline();
      tl.to(globeGroup.rotation, {
        y: targetInitialY,
        x: 0.48,
        duration: 0.52,
        ease: 'power2.inOut',
      })
        .to(camera.position, { z: 2.5, y: 0.3, duration: 0.52, ease: 'power2.in' }, '<')
        .add(() => {
          globeGroup.visible = false;
          haloRing.visible = false;
          areaGroup.visible = true;
          areaGroup.scale.setScalar(0.14);
          areaGroup.rotation.y = 0.55;
        })
        .to(camera.position, {
          x: 0,
          y: areaCam.y,
          z: areaCam.z,
          duration: 0.72,
          ease: 'back.out(1.18)',
        })
        .to(
          areaGroup.scale,
          { x: 1, y: 1, z: 1, duration: 0.68, ease: 'back.out(1.25)' },
          '<',
        );
    };

    const returnToGlobe = () => {
      if (currentMode === 'globe') return;
      currentMode = 'globe';
      setViewMode('globe');

      // Restore header & footer text smoothly from top
      if (headerOverlayRef.current) {
        gsap.to(headerOverlayRef.current, {
          y: 0,
          opacity: 1,
          duration: 0.38,
          delay: 0.14,
          ease: 'back.out(1.2)',
        });
      }
      if (footerOverlayRef.current) {
        gsap.to(footerOverlayRef.current, {
          y: 0,
          opacity: 1,
          duration: 0.36,
          delay: 0.16,
          ease: 'back.out(1.2)',
        });
      }

      const tl = gsap.timeline();
      tl.to(areaGroup.scale, { x: 0.08, y: 0.08, z: 0.08, duration: 0.28, ease: 'power2.in' })
        .add(() => {
          areaGroup.visible = false;
          globeGroup.visible = true;
          haloRing.visible = true;
        })
        .to(camera.position, {
          x: 0,
          y: 0.2,
          z: getGlobeCamZ(camera.aspect),
          duration: 0.58,
          ease: 'back.out(1.18)',
        });
    };

    controllerRef.current = { zoomToArea, returnToGlobe };

    const domEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      // On mobile/touch, do NOT move/rotate the 3D world or model — let the automated loop play & allow smooth scrolling
      if (isMobileViewport() || e.pointerType === 'touch') return;
      isDragging = true;
      dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || isMobileViewport() || e.pointerType === 'touch') return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragDistance += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;

      if (currentMode === 'globe') {
        globeGroup.rotation.y += dx * 0.0065;
        globeGroup.rotation.x = THREE.MathUtils.clamp(globeGroup.rotation.x + dy * 0.005, -1.0, 1.0);
      } else {
        areaGroup.rotation.y += dx * 0.0065;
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

      if (dragDistance < 10 && currentMode === 'globe') {
        const rect = domEl.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects([pinHitMesh, pinHead], false);
        if (hits.length > 0) zoomToArea();
      }
    };

    const onPointerCancel = () => {
      isDragging = false;
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointercancel', onPointerCancel);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(400, container.clientHeight);
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.domElement.style.touchAction = isMobileViewport() ? 'pan-y' : 'none';
      if (currentMode === 'globe') {
        camera.position.z = getGlobeCamZ(nextAspect);
      } else {
        const areaCam = getAreaCamPos(nextAspect);
        camera.position.y = areaCam.y;
        camera.position.z = areaCam.z;
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    let isSectionVisible = true;
    const tempVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const clock = new THREE.Clock();

    // Pause WebGL render loop when LocationSection is scrolled out of view
    const visObserver = new IntersectionObserver(
      (entries) => {
        isSectionVisible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.02 },
    );
    if (sectionRef.current) visObserver.observe(sectionRef.current);

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isSectionVisible) return;

      const elapsed = clock.getElapsedTime();

      const mobile = isMobileViewport();

      if (mobile) {
        // Mobile: smooth continuous automated showcase loop (no touch drag lock)
        if (currentMode === 'globe') {
          globeGroup.rotation.y = targetInitialY + Math.sin(elapsed * 0.48) * 0.46;
          globeGroup.rotation.x = 0.34 + Math.cos(elapsed * 0.36) * 0.1;
        } else {
          areaGroup.rotation.y = 0.52 + elapsed * 0.32;
          areaGroup.position.y = Math.sin(elapsed * 1.1) * 0.04;
        }
      } else if (!isDragging) {
        if (currentMode === 'globe') {
          globeGroup.rotation.y += 0.0022 + velX;
          globeGroup.rotation.x = THREE.MathUtils.clamp(globeGroup.rotation.x + velY, -1.0, 1.0);
        } else {
          areaGroup.rotation.y += 0.0026 + velX;
        }
        velX *= 0.92;
        velY *= 0.92;
      }

      const pulse = 1 + 0.65 * ((elapsed * 0.95) % 1);
      pulseRing.scale.setScalar(pulse);
      (pulseRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - ((elapsed * 0.95) % 1));

      beaconCrown.rotation.y = elapsed * 1.8;
      beaconCrown.position.y = 1.62 + Math.sin(elapsed * 2.6) * 0.06;
      dustPoints.rotation.y = -elapsed * 0.06;

      camera.lookAt(0, currentMode === 'area' ? 0.35 : 0, 0);
      renderer.render(scene, camera);

      // Update marker screen positions directly via DOM transform (ZERO React setState per frame!)
      const cw = container.clientWidth;
      const ch = container.clientHeight;

      if (currentMode === 'globe') {
        pinHead.getWorldPosition(tempVec);
        camDir.copy(camera.position).normalize();
        const frontFacing = tempVec.clone().normalize().dot(camDir) > 0.05;
        tempVec.project(camera);
        if (pinMarkerRef.current) {
          const px = (tempVec.x * 0.5 + 0.5) * cw;
          const py = (-tempVec.y * 0.5 + 0.5) * ch;
          pinMarkerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;
          pinMarkerRef.current.style.opacity = frontFacing ? '1' : '0';
          pinMarkerRef.current.style.pointerEvents = frontFacing ? 'auto' : 'none';
        }
        if (areaMarkerRef.current) {
          areaMarkerRef.current.style.opacity = '0';
          areaMarkerRef.current.style.pointerEvents = 'none';
        }
      } else {
        beaconAnchor.getWorldPosition(tempVec);
        tempVec.project(camera);
        if (areaMarkerRef.current) {
          const px = (tempVec.x * 0.5 + 0.5) * cw;
          const py = (-tempVec.y * 0.5 + 0.5) * ch;
          areaMarkerRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -100%)`;
          areaMarkerRef.current.style.opacity = '1';
          areaMarkerRef.current.style.pointerEvents = 'auto';
        }
        if (pinMarkerRef.current) {
          pinMarkerRef.current.style.opacity = '0';
          pinMarkerRef.current.style.pointerEvents = 'none';
        }
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      visObserver.disconnect();
      ro.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointercancel', onPointerCancel);
      renderer.dispose();
      if (domEl.parentElement === container) container.removeChild(domEl);
    };
  }, []);

  return (
    <section
      id="location"
      ref={sectionRef}
      className="snap-section relative flex h-svh min-h-[600px] w-full flex-col justify-between overflow-hidden bg-[#050507] text-white"
    >
      {/* Subtle monochrome hairline grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* FULL-SCREEN 3D CANVAS VIEWPORT */}
      {webglReady ? (
        <div
          ref={mountRef}
          className="absolute inset-0 z-10 h-full w-full select-none md:cursor-grab md:active:cursor-grabbing"
          aria-label="Interactive monochrome 3D globe and architectural model of Scientific Leisure Center Jijel"
        >
          {/* 3D-tracked Jijel Pin on Globe (positioned via direct ref transform -> 0 React re-renders) */}
          <button
            ref={pinMarkerRef}
            type="button"
            data-testid="globe-pin-marker"
            onClick={() => controllerRef.current?.zoomToArea()}
            style={{ left: 0, top: 0, opacity: 0, pointerEvents: 'none' }}
            className="group absolute z-20 -mt-3 flex items-center gap-2 rounded-full border border-white/80 bg-black/90 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-white shadow-[0_12px_32px_rgba(0,0,0,0.9)] transition-colors duration-150 hover:border-[#D46D77] will-change-transform"
          >
            <span className="h-2 w-2 rounded-full bg-[#D46D77]" />
            <span className="font-mono-tabular whitespace-nowrap">{t.location.pinLabel}</span>
          </button>

          {/* 3D-tracked Location Marker over the Landmark Pavilion -> Google Maps */}
          <a
            ref={areaMarkerRef}
            href={VENUE_INFO.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="area-venue-marker"
            style={{ left: 0, top: 0, opacity: 0, pointerEvents: 'none' }}
            className="group absolute z-20 flex flex-col items-center focus-visible:outline-2 focus-visible:outline-[#D46D77] will-change-transform"
          >
            <div className="flex items-center gap-2.5 rounded-xl border border-white bg-white px-4 py-2.5 text-black shadow-[0_20px_48px_rgba(0,0,0,0.9)] transition-transform duration-150 group-hover:-translate-y-1">
              <MapPin className="h-5 w-5 shrink-0 text-[#D46D77] stroke-[2.2]" />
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
            <span className="h-6 w-px bg-white" />
            <span className="h-2.5 w-2.5 rounded-full border-2 border-black bg-[#D46D77]" />
          </a>
        </div>
      ) : (
        <div className="relative z-20 m-auto flex flex-col items-center gap-4 rounded-xl border border-white/15 bg-zinc-950 p-8 text-center">
          <MapPin className="h-8 w-8 text-[#D46D77]" />
          <p className="text-lg font-semibold">{t.location.venueName}</p>
          <a
            href={VENUE_INFO.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#D46D77] px-4 py-2 text-sm font-semibold text-black"
          >
            <span>{t.location.openMaps}</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      )}

      {/* TOP HEADER OVERLAY — Fades UPWARD and disappears when zoomed into the 3D area model */}
      <div
        ref={headerOverlayRef}
        className={`relative z-20 mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 pt-10 sm:flex-row sm:items-end sm:justify-between sm:px-8 ${
          viewMode === 'area' ? 'pointer-events-none' : 'pointer-events-none'
        }`}
      >
        <div className="max-w-xl">
          <p
            data-fade-text
            className="font-mono-tabular text-xs font-semibold tracking-[0.22em] text-[#D46D77] uppercase"
          >
            02 / 03 · {t.location.eyebrow}
          </p>
          <h2
            data-fade-text
            className="font-display mt-1.5 text-3xl font-bold tracking-tight text-white sm:text-5xl"
          >
            {t.location.title}
          </h2>
          <p data-fade-text className="mt-2 text-sm leading-relaxed text-zinc-400 sm:text-base">
            {t.location.subtitle}
          </p>
        </div>

        <div data-fade-text className="pointer-events-auto flex items-center gap-2.5">
          <button
            type="button"
            data-testid="location-zoom-btn"
            onClick={() => controllerRef.current?.zoomToArea()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black transition-transform duration-150 hover:bg-[#D46D77] active:scale-[0.98]"
          >
            <Compass className="h-4 w-4 stroke-[1.8]" />
            <span>{t.location.inspectBtn}</span>
          </button>
        </div>
      </div>

      {/* BOTTOM BAR — Fades UPWARD in Area mode; replaced by minimal floating Back-to-Globe pill */}
      <div
        ref={footerOverlayRef}
        className="pointer-events-none relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-white/10 px-5 py-4 sm:px-8"
      >
        <div data-fade-text className="flex items-center gap-3">
          <MapPin className="h-4 w-4 text-[#D46D77] stroke-[1.8]" />
          <div>
            <p className="text-sm font-semibold text-white">{t.location.venueName}</p>
            <p className="text-xs text-zinc-400">{t.location.venueNameSub}</p>
          </div>
        </div>

        <div data-fade-text className="flex items-center gap-6">
          <span className="hidden font-mono-tabular text-xs text-zinc-400 sm:inline">
            {VENUE_INFO.coordsLabel}
          </span>
          <span className="hidden font-mono-tabular text-xs text-zinc-400 md:inline">
            {t.location.dragHint}
          </span>
        </div>
      </div>

      {/* Minimal floating controls ONLY when zoomed into full-screen 3D architectural model */}
      {viewMode === 'area' && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-6 z-30 flex items-center justify-center gap-3 px-4">
          <button
            type="button"
            data-testid="location-back-globe-btn"
            onClick={() => controllerRef.current?.returnToGlobe()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 bg-black/80 px-5 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-[#D46D77] hover:bg-black"
          >
            <RotateCcw className="h-4 w-4 text-[#D46D77]" />
            <span>{t.location.backToGlobe}</span>
          </button>
          <a
            href={VENUE_INFO.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="location-maps-link"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#D46D77] px-5 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-[#EB8490]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>{t.location.openMaps}</span>
          </a>
        </div>
      )}
    </section>
  );
}
