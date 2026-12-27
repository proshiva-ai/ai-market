import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATEGORY_LIST, STORE_IDENTITY, STORE_IDS } from '../data/catalog';
import { getStoreInventoryBand } from '../engine/simulation';
import type { ProductCategory, SeasonState, StoreId } from '../types/simulation';
import {
  createAwningTexture,
  createBuildingFacadeTexture,
  createContactShadowTexture,
  createFloorTileTexture,
  createGrassTexture,
  createLotSignTexture,
  createRoadTexture,
  createSidewalkTexture,
  createSignTexture,
} from './cityTextures';

export type CameraPreset = 'overview' | 'street' | 'exterior' | 'interior';

interface ShelfVisual {
  category: ProductCategory;
  tiers: THREE.Mesh[];
}

interface StoreVisual {
  id: StoreId;
  root: THREE.Group;
  roofGroup: THREE.Group;
  selectionRing: THREE.Group;
  hitProxy: THREE.Mesh;
  shelves: ShelfVisual[];
  bankruptOverlay: THREE.Mesh;
  doorPos: THREE.Vector3;
  dockPos: THREE.Vector3;
}

interface LotVisual {
  id: string;
  root: THREE.Group;
  signMesh: THREE.Mesh;
  constructionGroup: THREE.Group;
  outletGroup: THREE.Group;
  outletAwningMat: THREE.MeshStandardMaterial;
  outletSignMat: THREE.MeshStandardMaterial;
  lastOwner: StoreId | null;
  lastStatus: string;
}

interface ShopperActor {
  group: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
  targetStore: StoreId;
  origin: THREE.Vector3;
  destination: THREE.Vector3;
  progress: number;
  speed: number;
  returning: boolean;
  waitTimer: number;
  active: boolean;
}

interface DeliveryVanActor {
  group: THREE.Group;
  cargoMat: THREE.MeshStandardMaterial;
  storeId: StoreId;
  progress: number;
  phase: 'to_store' | 'unloading' | 'to_depot';
  timer: number;
  active: boolean;
}

const CATEGORY_COLORS: Record<ProductCategory, number> = {
  produce: 0x5aa44b,
  dairy: 0xeaf2f8,
  bakery: 0xd69a57,
  pantry: 0xc95f44,
  drinks: 0x4592c7,
  household: 0x7c74b8,
};

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export interface CitySceneHandle {
  updateState: (season: SeasonState, selectedStore: StoreId, isSimulating: boolean, speedMultiplier: number) => void;
  setCameraPreset: (preset: CameraPreset, focusStore: StoreId) => void;
  dispose: () => void;
}

export function createCityScene(
  container: HTMLElement,
  onSelectStore: (storeId: StoreId) => void,
): CitySceneHandle {
  // Detect software WebGL strictly for rendering cost guards
  const isSoftwareGl = (() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const width = Math.max(320, container.clientWidth);
  const height = Math.max(240, container.clientHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color('#D4E4F2');
  scene.background = skyColor;
  scene.fog = new THREE.Fog('#D4E4F2', 70, 170);

  // Studio environment reflections (RoomEnvironment) on every device
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 280);
  camera.position.set(0, 31, 52);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.5, -2.5);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 8;
  controls.maxDistance = 88;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.update();

  // Lighting: Warm sunlit directional key + cool sky/ground HemisphereLight
  const hemiLight = new THREE.HemisphereLight(0xc2dff7, 0x6f765a, 0.58);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0d0, 1.45);
  sunLight.position.set(34, 40, 24);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 120;
    sunLight.shadow.camera.left = -46;
    sunLight.shadow.camera.right = 46;
    sunLight.shadow.camera.top = 42;
    sunLight.shadow.camera.bottom = -42;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.03;
  }
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xbfd6f0, 0.35);
  rimLight.position.set(-24, 18, -32);
  scene.add(rimLight);

  // Shared disposables tracker
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared procedural textures
  const grassTex = trackTex(createGrassTexture(maxAniso));
  const roadTex = trackTex(createRoadTexture(maxAniso));
  const sidewalkTex = trackTex(createSidewalkTexture(maxAniso));
  const floorTex = trackTex(createFloorTileTexture(maxAniso));
  const shadowTex = trackTex(createContactShadowTexture());

  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );

  // Ground plane extending beyond the playable city into fog
  const groundGeo = trackGeo(new THREE.PlaneGeometry(240, 240));
  const groundMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: grassTex, roughness: 0.94, metalness: 0.0 }));
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Subtle boulevard asphalt (offset Y +0.03 to prevent Z-fighting)
  const roadMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: roadTex, roughness: 0.88, metalness: 0.0 }));
  const mainRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(96, 0.06, 8.6)), roadMat);
  mainRoad.position.set(0, 0.03, 5.2);
  mainRoad.receiveShadow = true;
  scene.add(mainRoad);

  // Cross road heading south between residential blocks
  const crossRoad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.058, 36)), roadMat);
  crossRoad.position.set(-10, 0.029, 25);
  crossRoad.receiveShadow = true;
  scene.add(crossRoad);

  const crossRoadEast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.058, 36)), roadMat);
  crossRoadEast.position.set(10, 0.029, 25);
  crossRoadEast.receiveShadow = true;
  scene.add(crossRoadEast);

  // Raised commercial sidewalk strip & south sidewalk
  const sidewalkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: sidewalkTex, roughness: 0.86, metalness: 0.0 }));
  const northWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(58, 0.14, 15.5)), sidewalkMat);
  northWalk.position.set(0, 0.07, -6.4);
  northWalk.receiveShadow = true;
  scene.add(northWalk);

  const southWalk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(72, 0.12, 3.2)), sidewalkMat);
  southWalk.position.set(0, 0.06, 11.1);
  southWalk.receiveShadow = true;
  scene.add(southWalk);

  // Zebra crosswalk stripes
  const stripeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f3ee, roughness: 0.78, metalness: 0.0 }));
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.02, 1.0));
  for (const cx of [-15, 0, 15]) {
    for (let z = 2.0; z <= 8.4; z += 1.45) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(cx, 0.07, z);
      scene.add(s);
    }
  }

  // ---------- Build Composite Supermarkets ----------
  const storeVisuals: Record<StoreId, StoreVisual> = {} as Record<StoreId, StoreVisual>;
  const hitProxies: THREE.Mesh[] = [];

  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.86, metalness: 0.0 }));
  const trimDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: 0.4, metalness: 0.35 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8d3c5, roughness: 0.78, metalness: 0.05 }));
  const hvacMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xa5acb4, roughness: 0.42, metalness: 0.52 }));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8bbcd4,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const floorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.62, metalness: 0.0 }));
  const shelfFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5d646d, roughness: 0.48, metalness: 0.35 }));

  const buildSupermarket = (sid: StoreId): StoreVisual => {
    const idMeta = STORE_IDENTITY[sid];
    const root = new THREE.Group();
    root.position.set(idMeta.xPos, 0.14, idMeta.zPos);
    scene.add(root);

    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({ color: idMeta.colorHex, roughness: 0.52, metalness: 0.12 }),
    );
    const awningTex = trackTex(createAwningTexture(idMeta.color, maxAniso));
    const awningMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: awningTex, roughness: 0.78 }));
    const signTex = trackTex(
      createSignTexture(
        `${sid} MARKET`,
        idMeta.name.toUpperCase(),
        idMeta.color,
        maxAniso,
      ),
    );
    const signMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: signTex, roughness: 0.36, metalness: 0.1 }));

    // 1. Interior tiled floor slab
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.12, 8.8)), floorMat);
    slab.position.set(0, 0.06, 0);
    slab.receiveShadow = true;
    root.add(slab);

    // 2. Side & back solid walls
    const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 3.8, 0.38)), wallMat);
    backWall.position.set(0, 2.0, -4.21);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    root.add(backWall);

    const leftWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 3.8, 8.8)), wallMat);
    leftWall.position.set(-5.11, 2.0, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    root.add(leftWall);

    const rightWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 3.8, 8.8)), wallMat);
    rightWall.position.set(5.11, 2.0, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    root.add(rightWall);

    // Color plinth accent bands on lower exterior walls
    const leftPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.45, 8.84)), accentMat);
    leftPlinth.position.set(-5.11, 0.35, 0);
    root.add(leftPlinth);
    const rightPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.45, 8.84)), accentMat);
    rightPlinth.position.set(5.11, 0.35, 0);
    root.add(rightPlinth);

    // 3. Front wall jambs framing double glass entrance
    const frontLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 3.8, 0.36)), wallMat);
    frontLeft.position.set(-4.75, 2.0, 4.22);
    root.add(frontLeft);
    const frontRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 3.8, 0.36)), wallMat);
    frontRight.position.set(4.75, 2.0, 4.22);
    root.add(frontRight);
    const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.6, 0.9, 0.4)), wallMat);
    lintel.position.set(0, 3.45, 4.22);
    root.add(lintel);

    // Storefront glass curtain panels
    const leftGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.9, 0.08)), glassMat);
    leftGlass.position.set(-2.7, 1.55, 4.22);
    leftGlass.renderOrder = 2;
    root.add(leftGlass);
    const rightGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.9, 2.9, 0.08)), glassMat);
    rightGlass.position.set(2.7, 1.55, 4.22);
    rightGlass.renderOrder = 2;
    root.add(rightGlass);

    // Entrance door frame mullions
    const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.9, 0.24)), trimDarkMat);
    jambL.position.set(-1.18, 1.55, 4.22);
    root.add(jambL);
    const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.9, 0.24)), trimDarkMat);
    jambR.position.set(1.18, 1.55, 4.22);
    root.add(jambR);
    const doorHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.54, 0.2, 0.26)), trimDarkMat);
    doorHeader.position.set(0, 2.98, 4.22);
    root.add(doorHeader);
    const slidingGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 2.75, 0.06)), glassMat);
    slidingGlass.position.set(0, 1.48, 4.18);
    slidingGlass.renderOrder = 2;
    root.add(slidingGlass);

    // 4. Striped awning canopy
    const awning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.0, 0.16, 1.55)), awningMat);
    awning.position.set(0, 3.12, 4.92);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    root.add(awning);

    // 5. Rear delivery dock & shutter door
    const dockSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.48, 1.4)), trimDarkMat);
    dockSlab.position.set(0, 0.24, -5.0);
    root.add(dockSlab);
    const shutter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.2, 0.12)), hvacMat);
    shutter.position.set(0, 1.6, -4.42);
    root.add(shutter);

    // 6. Roof group (toggled hidden/cutaway when in Interior camera preset)
    const roofGroup = new THREE.Group();
    const roofSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.9, 0.36, 9.2)), roofMat);
    roofSlab.position.set(0, 4.02, 0);
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    roofGroup.add(roofSlab);

    const parapetFront = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.1, 0.55, 0.35)), accentMat);
    parapetFront.position.set(0, 4.35, 4.48);
    roofGroup.add(parapetFront);
    const parapetBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.1, 0.45, 0.3)), accentMat);
    parapetBack.position.set(0, 4.25, -4.48);
    roofGroup.add(parapetBack);

    // Signboard fascia box
    const signBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 1.65, 0.36)), trimDarkMat);
    signBox.position.set(0, 4.95, 4.55);
    signBox.castShadow = true;
    roofGroup.add(signBox);
    const signFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.9, 1.45)), signMat);
    signFace.position.set(0, 4.95, 4.74);
    roofGroup.add(signFace);

    // Rooftop HVAC & skylight details
    const hvac1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.72, 1.4)), hvacMat);
    hvac1.position.set(-2.6, 4.56, -1.6);
    roofGroup.add(hvac1);
    const hvac2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.55, 1.1)), hvacMat);
    hvac2.position.set(2.5, 4.48, -1.8);
    roofGroup.add(hvac2);
    const skylight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.14, 1.8)), glassMat);
    skylight.position.set(0, 4.26, 0.6);
    roofGroup.add(skylight);

    root.add(roofGroup);

    // 7. Interior diorama: 6 category shelves with dynamic fill tiers
    const shelves: ShelfVisual[] = [];
    const aislePositions = [
      { x: -3.2, z: -2.0 },
      { x: -1.1, z: -2.0 },
      { x: 1.1, z: -2.0 },
      { x: 3.2, z: -2.0 },
      { x: -2.6, z: 0.7 },
      { x: 2.6, z: 0.7 },
    ];
    CATEGORY_LIST.forEach((cat, idx) => {
      const pos = aislePositions[idx];
      const gondola = new THREE.Group();
      gondola.position.set(pos.x, 0.12, pos.z);

      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.6, 2.2)), shelfFrameMat);
      frame.position.set(0, 0.8, 0);
      gondola.add(frame);

      const prodMat = trackMat(
        new THREE.MeshStandardMaterial({ color: CATEGORY_COLORS[cat], roughness: 0.62, metalness: 0.04 }),
      );
      const tiers: THREE.Mesh[] = [];
      for (let t = 0; t < 3; t += 1) {
        const tierMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.28, 2.02)), prodMat);
        tierMesh.position.set(0, 0.38 + t * 0.48, 0);
        gondola.add(tierMesh);
        tiers.push(tierMesh);
      }

      root.add(gondola);
      shelves.push({ category: cat, tiers });
    });

    // Checkout counters near entrance
    const counterGeo = trackGeo(new THREE.BoxGeometry(1.3, 0.72, 0.58));
    for (const cx of [-2.4, 2.4]) {
      const counter = new THREE.Mesh(counterGeo, accentMat);
      counter.position.set(cx, 0.48, 2.95);
      root.add(counter);
      const register = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.3, 0.28)), trimDarkMat);
      register.position.set(cx + 0.3, 0.96, 2.95);
      root.add(register);
    }

    // 8. Front parking bays & bike rack marker
    const parkingLineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f3ee, roughness: 0.8 }));
    for (let px = -4.2; px <= 4.2; px += 2.1) {
      const line = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.02, 2.6)), parkingLineMat);
      line.position.set(px, 0.02, 6.4);
      root.add(line);
    }

    // 9. Selection outline frame (crisp flat rectangular border flush around store footprint)
    const selectionRing = new THREE.Group();
    const selBarMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: idMeta.colorHex,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const frontBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.09, 0.28)), selBarMat);
    frontBar.position.set(0, 0.05, 5.05);
    const backBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.09, 0.28)), selBarMat);
    backBar.position.set(0, 0.05, -5.05);
    const leftBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.09, 10.38)), selBarMat);
    leftBar.position.set(-5.66, 0.05, 0);
    const rightBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.09, 10.38)), selBarMat);
    rightBar.position.set(5.66, 0.05, 0);
    selectionRing.add(frontBar, backBar, leftBar, rightBar);
    selectionRing.visible = sid === 'ALPHA';
    root.add(selectionRing);

    // 10. Bankrupt overlay barrier
    const bankruptOverlay = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 2.7, 0.18)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc64b45, roughness: 0.7 })),
    );
    bankruptOverlay.position.set(0, 1.5, 4.32);
    bankruptOverlay.visible = false;
    root.add(bankruptOverlay);

    // 11. Invisible hit proxy box for reliable raycasting
    const hitProxy = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(11.4, 5.8, 9.8)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitProxy.position.set(0, 2.9, 0);
    hitProxy.userData.storeId = sid;
    root.add(hitProxy);
    hitProxies.push(hitProxy);

    return {
      id: sid,
      root,
      roofGroup,
      selectionRing,
      hitProxy,
      shelves,
      bankruptOverlay,
      doorPos: new THREE.Vector3(idMeta.xPos, 0.14, idMeta.zPos + 4.9),
      dockPos: new THREE.Vector3(idMeta.xPos, 0.14, idMeta.zPos - 5.9),
    };
  };

  for (const sid of STORE_IDS) {
    storeVisuals[sid] = buildSupermarket(sid);
  }

  // ---------- Surrounding City Buildings ----------
  const addBuilding = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    baseHex: string,
    winHex: string,
    roofHex: number,
  ) => {
    const facadeTex = trackTex(createBuildingFacadeTexture(baseHex, winHex, maxAniso));
    const facadeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: facadeTex, roughness: 0.78 }));
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), facadeMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roofCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.8 })),
    );
    roofCap.position.y = h + 0.22;
    roofCap.castShadow = true;
    g.add(roofCap);

    // Subtle ground contact shadow disc
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.8, 0.12, d + 0.8)), sidewalkMat);
    base.position.y = 0.06;
    g.add(base);

    scene.add(g);
  };

  // Residential West
  addBuilding(-24, 21, 9.5, 6.8, 6.5, '#EFE7DB', '#87A6B8', 0xc97b5d);
  addBuilding(-34, 20, 7.5, 5.2, 6.0, '#E9E2D4', '#8FA9BA', 0x6f7f8c);
  // Residential East
  addBuilding(24, 21, 9.5, 7.4, 6.5, '#EBE5DA', '#84A4B5', 0x5c768d);
  addBuilding(34, 20, 7.5, 5.6, 6.0, '#F1E9DC', '#8EA8B9', 0xc68a5c);
  // South center park blocks & houses
  addBuilding(-2, 27, 8.2, 4.8, 5.8, '#E6E2DA', '#89A7B7', 0x778979);
  addBuilding(8, 28, 7.0, 6.0, 5.4, '#ECE6DB', '#89A7B7', 0x647786);

  // Office / Civic North district (tall landmark silhouette in initial spawn vista)
  addBuilding(-16, -24, 11, 10.5, 7.5, '#E4E8EC', '#6F93B0', 0x45505e);
  addBuilding(0, -26, 13.5, 13.5, 8.5, '#DCE2E8', '#5D86A8', 0x36414f);
  addBuilding(17, -24, 10.5, 9.5, 7.2, '#E8ECEF', '#7294B2', 0x4c5a69);

  // Shared Supplier Market Depot (West flank)
  const depotGroup = new THREE.Group();
  depotGroup.position.set(-34, 0, -6.5);
  const depotBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.5, 5.2, 9.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.82 })),
  );
  depotBody.position.y = 2.6;
  depotBody.castShadow = true;
  depotBody.receiveShadow = true;
  depotGroup.add(depotBody);
  const depotRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12.2, 0.55, 10.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x4f5b66, roughness: 0.5, metalness: 0.35 })),
  );
  depotRoof.position.y = 5.45;
  depotGroup.add(depotRoof);
  const depotSignTex = trackTex(createSignTexture('MARKET DEPOT', 'SHARED SUPPLIER HUB', '#3A4450', maxAniso));
  const depotSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.2, 1.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: depotSignTex, roughness: 0.4 })),
  );
  depotSign.position.set(0, 4.1, 4.82);
  depotGroup.add(depotSign);
  const depotBay = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 2.8, 0.16)),
    hvacMat,
  );
  depotBay.position.set(0, 1.4, 4.78);
  depotGroup.add(depotBay);
  scene.add(depotGroup);

  // ---------- Expansion Lots ----------
  const lotVisuals: Record<string, LotVisual> = {};
  const lotConfigs = [
    { id: 'LOT-01', name: 'Oakridge Corner', x: -24, z: 13.5 },
    { id: 'LOT-02', name: 'Market Square East', x: 24, z: 13.5 },
    { id: 'LOT-03', name: 'Civic Plaza North', x: 0, z: 15.8 },
  ];

  for (const lot of lotConfigs) {
    const root = new THREE.Group();
    root.position.set(lot.x, 0.04, lot.z);

    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.4, 0.08, 4.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xd9d3c3, roughness: 0.96 })),
    );
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    root.add(pad);

    // Corner stakes
    const stakeGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 6));
    const stakeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.9 }));
    for (const sx of [-2.9, 2.9]) {
      for (const sz of [-2.1, 2.1]) {
        const stake = new THREE.Mesh(stakeGeo, stakeMat);
        stake.position.set(sx, 0.44, sz);
        root.add(stake);
      }
    }

    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 8)), trimDarkMat);
    post.position.set(0, 0.9, 1.8);
    root.add(post);
    const lSignTex = trackTex(createLotSignTexture(lot.id, 'EXPANSION SITE', maxAniso));
    const signMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 1.1, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: lSignTex, roughness: 0.45 })),
    );
    signMesh.position.set(0, 1.85, 1.82);
    root.add(signMesh);

    // Construction scaffolding group (hidden initially)
    const constructionGroup = new THREE.Group();
    const girderMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8a136, roughness: 0.5, metalness: 0.3 }));
    const frameBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 2.4, 3.6)), girderMat);
    frameBox.position.y = 1.2;
    (frameBox.material as THREE.MeshStandardMaterial).wireframe = true;
    constructionGroup.add(frameBox);
    constructionGroup.visible = false;
    root.add(constructionGroup);

    // Satellite mini-outlet (hidden initially)
    const outletGroup = new THREE.Group();
    const outletBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.4, 2.8, 3.8)), wallMat);
    outletBody.position.y = 1.4;
    outletBody.castShadow = true;
    outletGroup.add(outletBody);
    const outletAwningMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x168f83, roughness: 0.55 }));
    const outletRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 0.45, 4.2)), outletAwningMat);
    outletRoof.position.y = 2.95;
    outletGroup.add(outletRoof);
    const outletSignMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    const outletSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.8, 0.18)), outletSignMat);
    outletSign.position.set(0, 3.45, 1.9);
    outletGroup.add(outletSign);
    outletGroup.visible = false;
    root.add(outletGroup);

    scene.add(root);
    lotVisuals[lot.id] = {
      id: lot.id,
      root,
      signMesh,
      constructionGroup,
      outletGroup,
      outletAwningMat,
      outletSignMat,
      lastOwner: null,
      lastStatus: 'empty',
    };
  }

  // ---------- Instanced Trees (Multi-part trunk + foliage crowns) ----------
  const treePositions: Array<[number, number]> = [
    [-25, -10], [-25, -2], [-25, 0],
    [25, -10], [25, -3], [27, 0], [32, -8], [35, -3], [36, 4],
    [-43, -15], [-42, 12], [-42, 26], [42, -16], [43, 12], [43, 25],
    [-10, -16], [10, -16], [-28, -24], [28, -24],
    [-15, 22], [15, 22], [-3, 19], [3, 19],
    [-34, 29], [34, 29], [-18, 32], [18, 32],
    [-8, 36], [8, 36], [-32, -19], [32, -19],
    [40, -1], [-44, 0], [24, -15], [-24, -15],
  ];
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 1.45, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x795c44, roughness: 0.92 }));
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  trunkInst.castShadow = !isSoftwareGl;

  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(1.18, 0));
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  crownInst.castShadow = !isSoftwareGl;
  crownInst.receiveShadow = !isSoftwareGl;

  const greenPalette = [0x6f9e59, 0x7cae61, 0x628f4e, 0x84b567];
  const tmpColor = new THREE.Color();
  treePositions.forEach(([tx, tz], i) => {
    const scaleVar = 0.86 + ((i * 37) % 30) / 100;
    _dummy.position.set(tx, 0.72 * scaleVar, tz);
    _dummy.scale.set(scaleVar, scaleVar, scaleVar);
    _dummy.rotation.set(0, (i * 1.1) % Math.PI, 0);
    _dummy.updateMatrix();
    trunkInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(tx, 2.05 * scaleVar, tz);
    _dummy.scale.set(scaleVar * 1.08, scaleVar * 1.12, scaleVar * 1.08);
    _dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
    _dummy.updateMatrix();
    crownInst.setMatrixAt(i, _dummy.matrix);
    tmpColor.setHex(greenPalette[i % greenPalette.length]);
    crownInst.setColorAt(i, tmpColor);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  scene.add(trunkInst, crownInst);

  // Streetlamps placed neatly between storefronts so doors stay unobstructed
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6));
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.14, 0.24));
  const lampGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffebb0, emissiveIntensity: 0.45, roughness: 0.2 }));
  for (const lx of [-22.5, -7.5, 7.5, 22.5]) {
    const pole = new THREE.Mesh(lampPoleGeo, trimDarkMat);
    pole.position.set(lx, 1.8, 0.85);
    scene.add(pole);
    const arm = new THREE.Mesh(lampHeadGeo, trimDarkMat);
    arm.position.set(lx, 3.6, 1.1);
    scene.add(arm);
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.08, 0.18)), lampGlowMat);
    bulb.position.set(lx, 3.51, 1.1);
    scene.add(bulb);
  }

  // ---------- Shoppers & Delivery Vans ----------
  const shoppers: ShopperActor[] = [];
  const shopperOrigins = [
    new THREE.Vector3(-23, 0.12, 18.5),
    new THREE.Vector3(23, 0.12, 18.5),
    new THREE.Vector3(-12, 0.12, 11.2),
    new THREE.Vector3(12, 0.12, 11.2),
    new THREE.Vector3(0, 0.12, 11.2),
  ];
  const shirtColors = [0x3c6ea8, 0xd46a4c, 0x3b8c7c, 0x7b63a8, 0xc99c38, 0x4b5563];
  const bodyGeo = trackGeo(new THREE.CapsuleGeometry(0.18, 0.42, 4, 8));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.14, 10, 8));
  const bagGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.12));
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xefc9ab, roughness: 0.75 }));
  const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(0.32, 12));

  for (let i = 0; i < 18; i += 1) {
    const group = new THREE.Group();
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: shirtColors[i % shirtColors.length], roughness: 0.7 }),
    );
    const torso = new THREE.Mesh(bodyGeo, shirtMat);
    torso.position.y = 0.46;
    group.add(torso);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 0.92;
    group.add(head);
    const bag = new THREE.Mesh(bagGeo, trackMat(new THREE.MeshStandardMaterial({ color: 0xd9c29c, roughness: 0.85 })));
    bag.position.set(0.24, 0.36, 0.05);
    group.add(bag);
    const disc = new THREE.Mesh(shadowDiscGeo, shadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    group.add(disc);

    const storeId = STORE_IDS[i % 3];
    const origin = shopperOrigins[i % shopperOrigins.length].clone();
    origin.x += ((i % 5) - 2) * 0.9;
    const dest = storeVisuals[storeId].doorPos.clone();
    dest.x += ((i % 3) - 1) * 0.55;

    group.position.copy(origin);
    scene.add(group);
    shoppers.push({
      group,
      shirtMat,
      targetStore: storeId,
      origin,
      destination: dest,
      progress: (i * 0.19) % 1,
      speed: 0.14 + (i % 4) * 0.03,
      returning: i % 2 === 1,
      waitTimer: 0,
      active: true,
    });
  }

  // Delivery vans (shown ONLY when store has scheduled/recent deliveries)
  const vans: DeliveryVanActor[] = [];
  const vanBodyGeo = trackGeo(new THREE.BoxGeometry(2.3, 1.3, 1.28));
  const vanCabGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.95, 1.22));
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10));
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x262b30, roughness: 0.88 }));

  for (const sid of STORE_IDS) {
    const group = new THREE.Group();
    const cargoMat = trackMat(
      new THREE.MeshStandardMaterial({ color: STORE_IDENTITY[sid].colorHex, roughness: 0.45, metalness: 0.15 }),
    );
    const cargo = new THREE.Mesh(vanBodyGeo, cargoMat);
    cargo.position.set(-0.25, 0.92, 0);
    group.add(cargo);
    const cab = new THREE.Mesh(vanCabGeo, wallMat);
    cab.position.set(1.32, 0.74, 0);
    group.add(cab);
    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.45, 1.02)), glassMat);
    windshield.position.set(1.78, 0.92, 0);
    group.add(windshield);
    for (const wx of [-0.9, 1.15]) {
      for (const wz of [-0.62, 0.62]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.26, wz);
        group.add(w);
      }
    }
    const vanShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.75, 16)), shadowMat);
    vanShadow.rotation.x = -Math.PI / 2;
    vanShadow.scale.set(1.25, 0.68, 1);
    vanShadow.position.set(0.2, 0.03, 0);
    group.add(vanShadow);

    group.position.set(-30, 0.06, 3.6);
    group.visible = false;
    scene.add(group);
    vans.push({
      group,
      cargoMat,
      storeId: sid,
      progress: 0,
      phase: 'to_store',
      timer: 0,
      active: false,
    });
  }

  // ---------- Camera Preset Choreography ----------
  let activePreset: CameraPreset = 'overview';
  let focusedStore: StoreId = 'ALPHA';
  let cameraTransitionActive = false;
  const desiredCamPos = new THREE.Vector3(0, 31, 52);
  const desiredTarget = new THREE.Vector3(0, 1.5, -2.5);

  const applyPresetTargets = (preset: CameraPreset, storeId: StoreId) => {
    activePreset = preset;
    focusedStore = storeId;
    const x = STORE_IDENTITY[storeId].xPos;
    const z = STORE_IDENTITY[storeId].zPos;

    if (preset === 'overview') {
      desiredCamPos.set(0, 31, 52);
      desiredTarget.set(0, 1.5, -2.5);
    } else if (preset === 'street') {
      desiredCamPos.set(-22, 5.2, 13.5);
      desiredTarget.set(6, 2.2, -3.5);
    } else if (preset === 'exterior') {
      desiredCamPos.set(x + 9.5, 6.8, z + 13.5);
      desiredTarget.set(x, 2.1, z);
    } else if (preset === 'interior') {
      desiredCamPos.set(x, 13.2, z + 6.5);
      desiredTarget.set(x, 0.6, z - 0.5);
    }

    // Toggle interior cutaway roof strictly for focused store in Interior view
    for (const sid of STORE_IDS) {
      storeVisuals[sid].roofGroup.visible = !(preset === 'interior' && sid === storeId);
    }

    if (isSoftwareGl) {
      // Snap cleanly and render immediately on software WebGL so presets & cutaway roofs never stall
      camera.position.copy(desiredCamPos);
      controls.target.copy(desiredTarget);
      controls.update();
      cameraTransitionActive = false;
      renderer.render(scene, camera);
      renderDirty = false;
    } else {
      cameraTransitionActive = true;
    }
    requestRender();
  };

  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
  });

  // ---------- Raycasting Store Click Selection ----------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // drag, not click
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    if (hits.length > 0) {
      const storeId = hits[0].object.userData.storeId as StoreId;
      if (storeId) {
        onSelectStore(storeId);
      }
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitProxies, false);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  // ---------- Render / Animation Loop (Software-WebGL Safe) ----------
  let simActive = false;
  let simSpeed = 1;
  let currentSeason: SeasonState | null = null;
  let rafId = 0;
  let timerId = 0;
  let disposed = false;
  let lastTime = performance.now();
  let renderBusy = false;
  let renderDirty = false;

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      timerId = window.setTimeout(cb, 40);
      return;
    }
    let attempts = 0;
    const maxAttempts = 10;
    const poll = () => {
      if (disposed) {
        gl.deleteSync(sync);
        return;
      }
      attempts += 1;
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED && attempts < maxAttempts) {
        timerId = window.setTimeout(poll, 8);
      } else {
        gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 40);
      }
    };
    timerId = window.setTimeout(poll, 8);
  };

  const stepScene = (dt: number) => {
    // Smooth exponential camera damping when preset active
    if (cameraTransitionActive) {
      const k = 1 - Math.exp(-6.5 * dt);
      camera.position.lerp(desiredCamPos, k);
      controls.target.lerp(desiredTarget, k);
      if (
        camera.position.distanceTo(desiredCamPos) < 0.08 &&
        controls.target.distanceTo(desiredTarget) < 0.08
      ) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredTarget);
        cameraTransitionActive = false;
      }
    }
    controls.update();

    // Animate shoppers smoothly
    const pace = (simActive ? 1.85 * simSpeed : 0.45) * dt;
    for (const s of shoppers) {
      if (!s.active) {
        s.group.visible = false;
        continue;
      }
      s.group.visible = true;
      if (s.waitTimer > 0) {
        s.waitTimer -= pace;
        continue;
      }
      s.progress += s.speed * pace;
      if (s.progress >= 1) {
        s.progress = 0;
        s.returning = !s.returning;
        s.waitTimer = s.returning ? 0.35 : 0.25;
      }
      const start = s.returning ? s.destination : s.origin;
      const end = s.returning ? s.origin : s.destination;
      _vec3A.lerpVectors(start, end, s.progress);
      // Slight walking bob
      _vec3A.y = 0.12 + Math.abs(Math.sin(s.progress * Math.PI * 10)) * 0.06;
      s.group.position.copy(_vec3A);
      _vec3B.subVectors(end, start);
      s.group.rotation.y = Math.atan2(_vec3B.x, _vec3B.z);
    }

    // Animate delivery vans only when active deliveries exist
    for (const v of vans) {
      if (!v.active) {
        v.group.visible = false;
        continue;
      }
      v.group.visible = true;
      const depotLane = new THREE.Vector3(-28, 0.06, 3.6);
      const storeTurn = new THREE.Vector3(STORE_IDENTITY[v.storeId].xPos, 0.06, 3.6);
      if (v.phase === 'to_store') {
        v.progress += pace * 0.18;
        v.group.position.lerpVectors(depotLane, storeTurn, Math.min(1, v.progress));
        v.group.rotation.y = 0;
        if (v.progress >= 1) {
          v.progress = 0;
          v.phase = 'unloading';
          v.timer = 0.8;
        }
      } else if (v.phase === 'unloading') {
        v.timer -= pace;
        if (v.timer <= 0) {
          v.phase = 'to_depot';
          v.progress = 0;
        }
      } else {
        v.progress += pace * 0.18;
        v.group.position.lerpVectors(storeTurn, depotLane, Math.min(1, v.progress));
        v.group.rotation.y = Math.PI;
        if (v.progress >= 1) {
          v.progress = 0;
          v.phase = 'to_store';
        }
      }
    }
  };

  function requestRender() {
    if (disposed || renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    rafId = requestAnimationFrame(() => {
      if (disposed) return;
      renderDirty = false;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      stepScene(dt);
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        if (disposed) return;
        // Keep looping smoothly on GPU; on software WebGL only loop while transitioning or simulating
        if (!isSoftwareGl) {
          requestRender();
        } else if (renderDirty || cameraTransitionActive || simActive) {
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  controls.addEventListener('change', () => {
    if (isSoftwareGl) requestRender();
  });

  // Resize observer
  const handleResize = () => {
    if (disposed) return;
    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (isSoftwareGl) {
      renderer.render(scene, camera);
    }
    requestRender();
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }
  requestRender();

  // Handle WebGL context loss safely
  const onContextLost = (e: Event) => e.preventDefault();
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  return {
    updateState(season, selectedStore, isSimulating, speedMultiplier) {
      currentSeason = season;
      simActive = isSimulating;
      simSpeed = speedMultiplier;
      focusedStore = selectedStore;

      // Update store visuals strictly from simulation state
      for (const sid of STORE_IDS) {
        const store = season.stores[sid];
        const vis = storeVisuals[sid];
        vis.selectionRing.visible = sid === selectedStore;
        vis.bankruptOverlay.visible = store.bankrupt;

        // Shelf stock visuals reflect real inventory bands (full / medium / low / empty)
        for (const shelf of vis.shelves) {
          const band = getStoreInventoryBand(store, shelf.category);
          shelf.tiers[0].visible = band === 'full' || band === 'medium' || band === 'low';
          shelf.tiers[1].visible = band === 'full' || band === 'medium';
          shelf.tiers[2].visible = band === 'full';
        }
      }

      // Update expansion lots
      for (const lot of season.expansionLots) {
        const lv = lotVisuals[lot.id];
        if (!lv) continue;
        const ownerId = season.claimedLotOwners[lot.id] ?? null;
        if (!ownerId) {
          lv.constructionGroup.visible = false;
          lv.outletGroup.visible = false;
          lv.signMesh.visible = true;
          lv.lastOwner = null;
          lv.lastStatus = 'empty';
        } else {
          const exp = season.stores[ownerId].expansions.find((e) => e.lotId === lot.id);
          const status = exp?.status ?? 'constructing';
          lv.signMesh.visible = false;
          lv.constructionGroup.visible = status === 'constructing';
          lv.outletGroup.visible = status === 'open';
          if (lv.lastOwner !== ownerId || lv.lastStatus !== status) {
            lv.outletAwningMat.color.setHex(STORE_IDENTITY[ownerId].colorHex);
            const signTex = trackTex(
              createSignTexture(
                `${ownerId} #2`,
                'EXPANSION OUTLET',
                STORE_IDENTITY[ownerId].color,
                maxAniso,
              ),
            );
            lv.outletSignMat.map = signTex;
            lv.outletSignMat.needsUpdate = true;
            lv.lastOwner = ownerId;
            lv.lastStatus = status;
          }
        }
      }

      // Update shopper distribution proportionally to visits (no visits -> inactive)
      const latest = season.quarterReports[season.quarterReports.length - 1];
      const totalVisits = latest ? Math.max(1, latest.totalMarketVisits) : 3;
      const quotas: Record<StoreId, number> = latest
        ? {
            ALPHA: season.stores.ALPHA.bankrupt ? 0 : Math.max(1, Math.round((latest.stores.ALPHA.visits / totalVisits) * shoppers.length)),
            BETA: season.stores.BETA.bankrupt ? 0 : Math.max(1, Math.round((latest.stores.BETA.visits / totalVisits) * shoppers.length)),
            GAMMA: season.stores.GAMMA.bankrupt ? 0 : Math.max(1, Math.round((latest.stores.GAMMA.visits / totalVisits) * shoppers.length)),
          }
        : { ALPHA: 6, BETA: 6, GAMMA: 6 };

      let idx = 0;
      for (const sid of STORE_IDS) {
        const count = quotas[sid];
        for (let c = 0; c < count && idx < shoppers.length; c += 1) {
          const s = shoppers[idx++];
          s.active = true;
          s.targetStore = sid;
          s.destination.copy(storeVisuals[sid].doorPos);
          s.destination.x += ((c % 3) - 1) * 0.55;
        }
      }
      for (; idx < shoppers.length; idx += 1) {
        shoppers[idx].active = false;
      }

      // Delivery vans appear ONLY when a store has pending orders or received deliveries last quarter
      for (const v of vans) {
        const store = season.stores[v.storeId];
        const hasActivity =
          !store.bankrupt &&
          (store.pendingOrders.length > 0 || (season.lastQuarterDeliveries[v.storeId] ?? 0) > 0);
        v.active = hasActivity;
      }

      if (activePreset === 'interior') {
        for (const sid of STORE_IDS) {
          storeVisuals[sid].roofGroup.visible = sid !== focusedStore;
        }
      }

      requestRender();
    },

    setCameraPreset(preset, focusStore) {
      applyPresetTargets(preset, focusStore);
      if (currentSeason) {
        for (const sid of STORE_IDS) {
          storeVisuals[sid].selectionRing.visible = sid === focusStore;
        }
      }
    },

    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envTex.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
