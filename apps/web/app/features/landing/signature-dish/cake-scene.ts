import gsap from 'gsap';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DESSERT_STEPS, DESSERT_TIMELINE_LENGTH } from './steps';
import { createDessertTextures, seededRandom } from './textures';

/**
 * The signature dessert, a Black Forest cake, built in real time with three.js.
 *
 * Everything is procedural (no models or image downloads): sponge, cream and ganache layers
 * are cylinder sectors, so a wedge can slide out at the end to show the inside. A paused
 * GSAP timeline animates the scene; the pinned page section scrubs it with the scroll
 * position via setProgress(), so scrolling back reverses every step exactly.
 */

export type SceneQuality = 'high' | 'low';

export interface DessertScene {
  /** True when WebGL runs without graphics acceleration (lighter quality, capped frame rate). */
  readonly softwareRendering: boolean;
  /** Moves the assembly to a point between 0 (empty plate) and 1 (finished and sliced). */
  setProgress(progress: number): void;
  /** Starts or stops the render loop (run it only while the section is on screen). */
  start(): void;
  stop(): void;
  renderOnce(): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const RADIUS = 1;
const SPONGE_HEIGHT = 0.34;
const CREAM_HEIGHT = 0.1;
const GLAZE_HEIGHT = 0.05;
const PLATE_TOP = 0.06;
const STREAM_TOP = 3.6;

/** The cake turns this far during the reveal, which brings the slice round to face us. */
const REVEAL_TURN = Math.PI * 1.5;
const REVEAL_ORBIT = 0.3;
const SLICE_WIDTH = Math.PI / 4;
/** Slice centre in the cake's own frame: hidden at the back while it is being assembled. */
const SLICE_CENTER = REVEAL_ORBIT - 0.4 - REVEAL_TURN;
const SLICE_START = SLICE_CENTER - SLICE_WIDTH / 2;
const SLICE_PULL = 0.62;

const STEP_START = Object.fromEntries(DESSERT_STEPS.map((step) => [step.id, step.start])) as Record<
  (typeof DESSERT_STEPS)[number]['id'],
  number
>;

interface SectorMaterials {
  side: THREE.Material;
  cap: THREE.Material;
  cut: THREE.Material;
}

/** Normalises an angle to [-π, π). */
function wrapAngle(angle: number) {
  return ((((angle + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

/** True when an angle (in the cake's frame) falls inside the slice wedge. */
function inSlice(angle: number, margin = 0) {
  return Math.abs(wrapAngle(angle - SLICE_CENTER)) < SLICE_WIDTH / 2 - margin;
}

/** A solid cylinder sector (curved side, top, bottom and both cut faces), origin at its base. */
function sector(
  radius: number,
  height: number,
  thetaStart: number,
  thetaLength: number,
  materials: SectorMaterials,
  segments: number,
) {
  const group = new THREE.Group();
  const radialSegments = Math.max(4, Math.round((segments * thetaLength) / TAU));
  const geometry = new THREE.CylinderGeometry(
    radius,
    radius,
    height,
    radialSegments,
    1,
    false,
    thetaStart,
    thetaLength,
  );
  // Side UVs from the absolute angle, so the texture runs seamlessly across the cut.
  const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let index = 0; index < 2 * (radialSegments + 1); index += 1) {
    const u = (index % (radialSegments + 1)) / radialSegments;
    uv.setX(index, (thetaStart + u * thetaLength) / TAU);
  }
  const body = new THREE.Mesh(geometry, [materials.side, materials.cap, materials.cap]);
  body.position.y = height / 2;
  group.add(body);

  for (const angle of [thetaStart, thetaStart + thetaLength]) {
    const plane = new THREE.PlaneGeometry(radius, height);
    plane.translate(radius / 2, height / 2, 0);
    const planeUv = plane.getAttribute('uv') as THREE.BufferAttribute;
    for (let index = 0; index < planeUv.count; index += 1) {
      planeUv.setY(index, planeUv.getY(index) * (height / radius));
    }
    const face = new THREE.Mesh(plane, materials.cut);
    face.rotation.y = angle - Math.PI / 2;
    group.add(face);
  }
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

/** One layer of the cake as two pieces, the cake and the slice, sharing one origin. */
function layer(radius: number, height: number, materials: SectorMaterials, segments: number) {
  const group = new THREE.Group();
  const main = sector(
    radius,
    height,
    SLICE_START + SLICE_WIDTH,
    TAU - SLICE_WIDTH,
    materials,
    segments,
  );
  const slice = sector(radius, height, SLICE_START, SLICE_WIDTH, materials, segments);
  group.add(main, slice);
  return { group, slice };
}

/** A piped cream rosette: a teardrop lathe with twisting ridges, like a star nozzle. */
function rosetteGeometry() {
  const profile = [
    [0, 0],
    [0.15, 0],
    [0.165, 0.035],
    [0.15, 0.08],
    [0.115, 0.125],
    [0.07, 0.165],
    [0.03, 0.195],
    [0, 0.21],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 72);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    const angle = Math.atan2(vertex.x, vertex.z);
    const ridge = 1 + 0.16 * Math.sin(8 * angle + vertex.y * 30);
    position.setXYZ(index, vertex.x * ridge, vertex.y, vertex.z * ridge);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A ganache drip hanging from y = 0: thin where it leaves the edge, a round bead at the end. */
function dripGeometry(radius: number, length: number) {
  const bead = radius * 1.25;
  const profile = [
    [0, -length - bead],
    [bead * 0.65, -length - bead * 0.85],
    [bead, -length - bead * 0.2],
    [bead * 0.92, -length + bead * 0.6],
    [radius * 0.72, -length * 0.55],
    [radius * 0.85, -length * 0.15],
    [radius * 1.15, -0.004],
    [0, 0.012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 16);
  geometry.computeVertexNormals();
  return geometry;
}

/** A cherry: slightly squat, with the dimple where the stem joins. Origin at its base. */
function cherryGeometry(radius: number) {
  const geometry = new THREE.SphereGeometry(radius, 56, 40);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const vertex = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 1) {
    vertex.fromBufferAttribute(position, index);
    let y = vertex.y * 0.9;
    const axisDistance = vertex.x * vertex.x + vertex.z * vertex.z;
    if (vertex.y > 0) y -= 0.05 * radius * 6 * Math.exp(-axisDistance / (radius * radius * 0.12));
    position.setXYZ(index, vertex.x, y + radius * 0.9, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** True for CPU-only WebGL (no graphics acceleration), where every frame is expensive. */
function isSoftwareRenderer(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
}

export function createDessertScene(container: HTMLElement, requested: SceneQuality): DessertScene {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  // Without a GPU, use the lightest settings and a lower frame rate so scrolling stays smooth.
  const software = isSoftwareRenderer(renderer);
  const quality: SceneQuality = software ? 'low' : requested;
  const segments = quality === 'high' ? 128 : 72;
  renderer.setPixelRatio(
    software ? 0.75 : Math.min(window.devicePixelRatio, quality === 'high' ? 2 : 1.5),
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  // Real-time shadows double the cost of a frame; without a GPU the contact shadow suffices.
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const rig = { distance: 6.2, height: 2.5, targetY: 0.42, orbit: -0.2 };

  /* ---------------------------------------------------------------- light */
  const key = new THREE.DirectionalLight('#ffe1c2', 2.7);
  key.position.set(-3.4, 5.6, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -2, near: 1, far: 16 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight('#ff9b5e', 2.1);
  rim.position.set(3.6, 2.8, -4.6);
  const fill = new THREE.HemisphereLight('#fff2e2', '#1d1510', 0.5);
  const ember = new THREE.PointLight('#ff7a3d', 0, 7, 2);
  ember.position.set(0.8, 0.5, 2.6);
  scene.add(key, rim, fill, ember);

  /* ------------------------------------------------------------ materials */
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = createDessertTextures(anisotropy);
  const sponge = new THREE.MeshStandardMaterial({
    map: textures.crust,
    bumpMap: textures.crustBump,
    bumpScale: 2.2,
    roughness: 0.86,
  });
  const crumb = new THREE.MeshStandardMaterial({
    map: textures.crumb,
    bumpMap: textures.crumbBump,
    bumpScale: 3,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const cream = new THREE.MeshPhysicalMaterial({
    map: textures.cream,
    bumpMap: textures.creamBump,
    bumpScale: 1.1,
    roughness: 0.4,
    sheen: 0.6,
    sheenColor: new THREE.Color('#fff4e4'),
    sheenRoughness: 0.5,
    clearcoat: 0.15,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide,
  });
  const ganache = new THREE.MeshPhysicalMaterial({
    color: '#321207',
    // Smooth, so highlights stay tight instead of greying the whole flat top, with faint
    // flow lines that break the reflection up like poured chocolate.
    roughness: 0.1,
    bumpMap: textures.creamBump,
    bumpScale: 0.35,
    clearcoat: 0.5,
    clearcoatRoughness: 0.04,
    // Its own env map, so envMapIntensity applies (scene.environment would use the scene's
    // intensity): the studio's bright light panels must only glint on dark chocolate.
    envMap: environment,
    envMapIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  const shavingMaterial = new THREE.MeshPhysicalMaterial({
    color: '#3b1a0d',
    roughness: 0.34,
    clearcoat: 0.5,
  });
  const cherryMaterial = new THREE.MeshPhysicalMaterial({
    color: '#86091a',
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    sheen: 0.3,
    sheenColor: new THREE.Color('#ff5a6a'),
  });
  const stemMaterial = new THREE.MeshStandardMaterial({ color: '#56612c', roughness: 0.62 });
  const plateMaterial = new THREE.MeshPhysicalMaterial({
    color: '#f3efe7',
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  /* ---------------------------------------------------------- table, plate */
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShadowMaterial({ opacity: 0.42 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.002;
  const plate = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [1.2, 0],
        [1.5, 0.012],
        [1.62, 0.05],
        [1.67, 0.088],
        [1.64, 0.098],
        [1.56, 0.078],
        [1.36, 0.062],
        [0, PLATE_TOP],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      segments,
    ),
    plateMaterial,
  );
  plate.castShadow = true;
  plate.receiveShadow = true;
  scene.add(ground, contact, plate);

  /* ----------------------------------------------------------------- cake */
  const cake = new THREE.Group();
  scene.add(cake);
  const spongeMaterials = { side: sponge, cap: sponge, cut: crumb };
  const creamMaterials = { side: cream, cap: cream, cut: cream };
  const ganacheMaterials = { side: ganache, cap: ganache, cut: ganache };

  const levels: number[] = [];
  let y = PLATE_TOP;
  const stack = [
    ['sponge', SPONGE_HEIGHT],
    ['cream', CREAM_HEIGHT],
    ['sponge', SPONGE_HEIGHT],
    ['cream', CREAM_HEIGHT],
    ['sponge', SPONGE_HEIGHT],
    ['ganache', GLAZE_HEIGHT],
  ] as const;
  const layers = stack.map(([kind, height]) => {
    const materials =
      kind === 'sponge' ? spongeMaterials : kind === 'cream' ? creamMaterials : ganacheMaterials;
    const radius = kind === 'sponge' ? RADIUS : kind === 'cream' ? RADIUS + 0.01 : RADIUS + 0.014;
    const built = layer(radius, height, materials, segments);
    levels.push(y);
    built.group.position.y = y;
    y += height;
    cake.add(built.group);
    return built;
  });
  const topY = y;
  const [sponge1, cream1, sponge2, cream2, sponge3, glaze] = layers as [
    (typeof layers)[number],
    (typeof layers)[number],
    (typeof layers)[number],
    (typeof layers)[number],
    (typeof layers)[number],
    (typeof layers)[number],
  ];

  // Decorations that sit inside the wedge travel with the slice.
  const extras = new THREE.Group();
  const sliceExtras = new THREE.Group();
  cake.add(extras, sliceExtras);
  const random = seededRandom(1642);

  const drips: THREE.Mesh[] = [];
  const dripCount = quality === 'high' ? 26 : 18;
  for (let index = 0; index < dripCount; index += 1) {
    const angle = (index / dripCount) * TAU + (random() - 0.5) * 0.12;
    if (Math.abs(wrapAngle(angle - SLICE_START)) < 0.07) continue;
    if (Math.abs(wrapAngle(angle - SLICE_START - SLICE_WIDTH)) < 0.07) continue;
    const radius = 0.03 + random() * 0.025;
    const length = 0.1 + random() ** 1.6 * 0.42;
    const drip = new THREE.Mesh(dripGeometry(radius, length), ganache);
    const distance = RADIUS + 0.006 + radius * 0.35;
    drip.position.set(Math.sin(angle) * distance, topY - 0.012, Math.cos(angle) * distance);
    drip.scale.setScalar(0.001);
    drip.visible = false;
    drip.castShadow = true;
    (inSlice(angle) ? sliceExtras : extras).add(drip);
    drips.push(drip);
  }

  const rosette = rosetteGeometry();
  const rosettes: THREE.Mesh[] = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = SLICE_CENTER + (index * TAU) / 8;
    const mesh = new THREE.Mesh(rosette, cream);
    mesh.position.set(Math.sin(angle) * 0.78, topY - 0.004, Math.cos(angle) * 0.78);
    mesh.rotation.y = random() * TAU;
    mesh.scale.setScalar(0.001);
    mesh.castShadow = true;
    (index === 0 ? sliceExtras : extras).add(mesh);
    rosettes.push(mesh);
  }
  const crown = new THREE.Mesh(rosette, cream);
  crown.position.set(0, topY - 0.004, 0);
  crown.scale.setScalar(0.001);
  crown.castShadow = true;
  extras.add(crown);

  const shavings: THREE.Mesh[] = [];
  const shavingGeometry = new THREE.TorusGeometry(0.034, 0.011, 6, 14, Math.PI * 1.35);
  for (let index = 0; index < (quality === 'high' ? 22 : 14); index += 1) {
    const angle = random() * TAU;
    if (!inSlice(angle, 0.1) && Math.abs(wrapAngle(angle - SLICE_CENTER)) < SLICE_WIDTH / 2 + 0.1) {
      continue;
    }
    const distance = 0.26 + random() * 0.36;
    const mesh = new THREE.Mesh(shavingGeometry, shavingMaterial);
    mesh.position.set(Math.sin(angle) * distance, topY + 0.02, Math.cos(angle) * distance);
    mesh.rotation.set(random() * 2, random() * TAU, random() * 2);
    mesh.scale.setScalar(0.001);
    mesh.castShadow = true;
    (inSlice(angle) ? sliceExtras : extras).add(mesh);
    shavings.push(mesh);
  }

  const cherry = new THREE.Group();
  const cherryRadius = 0.15;
  const berry = new THREE.Mesh(cherryGeometry(cherryRadius), cherryMaterial);
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, cherryRadius * 1.55, 0),
        new THREE.Vector3(0.015, cherryRadius * 2.2, 0.01),
        new THREE.Vector3(0.06, cherryRadius * 2.9, -0.02),
        new THREE.Vector3(0.13, cherryRadius * 3.35, -0.04),
      ]),
      24,
      0.011,
      8,
    ),
    stemMaterial,
  );
  berry.castShadow = true;
  stem.castShadow = true;
  cherry.add(berry, stem);
  const cherryRest = topY + 0.17;
  cherry.position.y = cherryRest;
  extras.add(cherry);

  // Pour streams for the cream and the ganache. Origin at the top; they grow downwards.
  const streamGeometry = new THREE.CylinderGeometry(0.05, 0.07, 1, 24, 1, true);
  streamGeometry.translate(0, -0.5, 0);
  const creamStream = new THREE.Mesh(streamGeometry, cream);
  const ganacheStream = new THREE.Mesh(streamGeometry, ganache);
  for (const stream of [creamStream, ganacheStream]) {
    stream.position.y = STREAM_TOP;
    stream.scale.y = 0.001;
    stream.visible = false;
    scene.add(stream);
  }

  /* ------------------------------------------------------------ particles */
  const particleCount = quality === 'high' ? 180 : 80;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSpeed = new Float32Array(particleCount);
  const particlePhase = new Float32Array(particleCount);
  for (let index = 0; index < particleCount; index += 1) {
    const angle = random() * TAU;
    const distance = 0.8 + random() * 2.6;
    particlePositions.set(
      [Math.sin(angle) * distance, random() * 3.4, Math.cos(angle) * distance - 0.6],
      index * 3,
    );
    particleSpeed[index] = 0.08 + random() * 0.22;
    particlePhase[index] = random() * TAU;
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    map: textures.sprite,
    color: '#ffb26e',
    size: 0.055,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  /* ------------------------------------------------------------- timeline */
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });

  /** A layer that is placed from above (or slid in from the side), with a soft squash. */
  function place(
    target: (typeof layers)[number],
    at: number,
    from: { x?: number; y: number; z?: number; turn: number; tilt?: number },
    duration = 0.85,
  ) {
    const restY = target.group.position.y;
    gsap.set(target.group.position, { x: from.x ?? 0, y: restY + from.y, z: from.z ?? 0 });
    gsap.set(target.group.rotation, { y: from.turn, z: from.tilt ?? 0 });
    target.group.visible = false;
    timeline
      .set(target.group, { visible: true }, at)
      .to(target.group.position, { x: 0, y: restY, z: 0, duration, ease: 'power3.out' }, at)
      .to(target.group.rotation, { y: 0, z: 0, duration, ease: 'power3.out' }, at)
      .to(
        target.group.scale,
        { x: 1.025, y: 0.93, z: 1.025, duration: 0.1, ease: 'power1.in' },
        at + duration - 0.12,
      )
      .to(
        target.group.scale,
        { x: 1, y: 1, z: 1, duration: 0.3, ease: 'back.out(2.6)' },
        at + duration - 0.02,
      );
  }

  /** A stream pours onto `surfaceY`, the layer swells from a dollop to the edge, the stream lifts away. */
  function pour(stream: THREE.Mesh, target: (typeof layers)[number], at: number, spread = 1.0) {
    const surfaceY = target.group.position.y;
    gsap.set(target.group.scale, { x: 0.001, y: 0.001, z: 0.001 });
    gsap.set(target.group.rotation, { y: -0.8 });
    target.group.visible = false;
    timeline
      .set(stream, { visible: true }, at)
      .set(target.group, { visible: true }, at + 0.27)
      .to(stream.scale, { y: STREAM_TOP - surfaceY, duration: 0.32, ease: 'power2.in' }, at)
      .to(target.group.scale, { x: 0.14, y: 2.4, z: 0.14, duration: 0.12 }, at + 0.28)
      .to(
        target.group.scale,
        { x: 1, y: 1, z: 1, duration: spread, ease: 'power2.inOut' },
        at + 0.4,
      )
      .to(target.group.rotation, { y: 0, duration: spread + 0.1, ease: 'power2.out' }, at + 0.4)
      .to(stream.position, { y: surfaceY + 0.02, duration: 0.42, ease: 'power2.in' }, at + spread)
      .to(stream.scale, { y: 0.001, duration: 0.42, ease: 'power2.in' }, at + spread)
      .set(stream, { visible: false }, at + spread + 0.42)
      .set(stream.position, { y: STREAM_TOP }, at + spread + 0.43);
  }

  // 1. The base slides in and settles in the centre.
  place(sponge1, STEP_START.base + 0.05, { x: 3.4, y: 0.9, z: -0.4, turn: -1.1, tilt: 0.18 }, 1.25);
  // 2. Cream.
  pour(creamStream, cream1, STEP_START.cream + 0.1);
  // 3. More layers, more cream, then the ganache and its drips, rosettes and shavings.
  const layersAt = STEP_START.layers;
  place(sponge2, layersAt + 0.1, { y: 2.4, turn: 0.9 });
  pour(creamStream, cream2, layersAt + 1.1);
  place(sponge3, layersAt + 2.6, { y: 2.4, turn: -0.7 });
  pour(ganacheStream, glaze, layersAt + 3.5, 0.6);
  drips.forEach((drip, index) => {
    const at = layersAt + 4.05 + (index % 7) * 0.05;
    timeline
      .set(drip, { visible: true }, at)
      .to(drip.scale, { x: 1, z: 1, duration: 0.08, ease: 'none' }, at)
      .to(drip.scale, { y: 1, duration: 0.5 + (index % 3) * 0.12, ease: 'power1.out' }, at);
  });
  [...rosettes, crown].forEach((mesh, index) => {
    timeline.to(
      mesh.scale,
      {
        x: index === 8 ? 1.35 : 1,
        y: index === 8 ? 1.35 : 1,
        z: index === 8 ? 1.35 : 1,
        duration: 0.3,
        ease: 'back.out(2.2)',
      },
      layersAt + 4.45 + index * 0.06,
    );
  });
  shavings.forEach((mesh, index) => {
    const restY = mesh.position.y;
    gsap.set(mesh.position, { y: restY + 0.7 });
    mesh.visible = false;
    timeline
      .set(mesh, { visible: true }, layersAt + 4.75 + index * 0.02)
      .to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.15 }, layersAt + 4.75 + index * 0.02)
      .to(
        mesh.position,
        { y: restY, duration: 0.4, ease: 'power2.in' },
        layersAt + 4.75 + index * 0.02,
      );
  });
  timeline.to(
    rig,
    { distance: 6.9, height: 2.9, targetY: 0.82, orbit: -0.1, duration: 3.6, ease: 'power1.inOut' },
    layersAt,
  );

  // 4. The cherry drops, squashes and bounces.
  const cherryAt = STEP_START.cherry + 0.1;
  gsap.set(cherry.position, { y: cherryRest + 3.4 });
  gsap.set(cherry.rotation, { z: 0.6, x: -0.3 });
  cherry.visible = false;
  timeline
    .set(cherry, { visible: true }, cherryAt - 0.05)
    .to(
      rig,
      { targetY: 1.0, height: 3.0, distance: 7.0, duration: 0.9, ease: 'power1.inOut' },
      cherryAt - 0.2,
    )
    .to(cherry.position, { y: cherryRest, duration: 0.55, ease: 'power2.in' }, cherryAt)
    .to(cherry.rotation, { z: 0.1, x: 0, duration: 0.55, ease: 'power1.out' }, cherryAt)
    .to(
      cherry.scale,
      { x: 1.14, y: 0.8, z: 1.14, duration: 0.07, ease: 'power1.out' },
      cherryAt + 0.55,
    )
    .to(
      cherry.scale,
      { x: 1, y: 1, z: 1, duration: 0.35, ease: 'elastic.out(1, 0.4)' },
      cherryAt + 0.62,
    )
    .to(
      cherry.position,
      { y: cherryRest + 0.16, duration: 0.2, ease: 'power2.out' },
      cherryAt + 0.6,
    )
    .to(cherry.position, { y: cherryRest, duration: 0.2, ease: 'power2.in' }, cherryAt + 0.8)
    .to(
      cherry.position,
      { y: cherryRest + 0.04, duration: 0.1, ease: 'power2.out' },
      cherryAt + 1.0,
    )
    .to(cherry.position, { y: cherryRest, duration: 0.1, ease: 'power2.in' }, cherryAt + 1.1)
    .to(cherry.rotation, { z: 0, duration: 0.45, ease: 'power2.out' }, cherryAt + 0.8);

  // 5. The reveal: the cake turns in warm light, the slice slides out, embers drift up.
  const revealAt = STEP_START.reveal;
  const pull = { x: Math.sin(SLICE_CENTER) * SLICE_PULL, z: Math.cos(SLICE_CENTER) * SLICE_PULL };
  timeline
    .to(cake.rotation, { y: REVEAL_TURN, duration: 2.0, ease: 'power1.inOut' }, revealAt)
    .to(
      rig,
      {
        orbit: REVEAL_ORBIT,
        distance: 6.5,
        height: 2.3,
        targetY: 0.9,
        duration: 2.3,
        ease: 'power1.inOut',
      },
      revealAt,
    )
    .to(particleMaterial, { opacity: 0.85, duration: 1.4, ease: 'none' }, revealAt)
    .to(ember, { intensity: 7, duration: 1.4, ease: 'none' }, revealAt)
    .to(
      [...layers.map((part) => part.slice.position), sliceExtras.position],
      { x: pull.x, z: pull.z, duration: 1.0, ease: 'power2.inOut' },
      revealAt + 2.0,
    )
    .to(cake.rotation, { y: REVEAL_TURN + 0.3, duration: 1.4, ease: 'none' }, revealAt + 2.0);
  // Pad the timeline so progress maps 1:1 onto the chapter times.
  timeline.set({}, {}, DESSERT_TIMELINE_LENGTH);

  /* ------------------------------------------------------------ rendering */
  let width = 0;
  let height = 0;
  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    // On wide layouts the copy sits on the left, so the dish is framed right of centre: the
    // canvas shows the left part of a wider virtual view (aspect = that view's aspect).
    if (width >= 1024) {
      const fullWidth = width * 1.42;
      camera.aspect = fullWidth / height;
      camera.setViewOffset(fullWidth, height, 0, 0, width, height);
    } else {
      camera.aspect = width / height;
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(() => {
    resize();
    dirty = true;
    if (!running) renderOnce();
  });
  observer.observe(container);
  resize();

  function applyRig() {
    // Narrow, tall screens need the camera further back to keep the whole cake in view.
    const fit = Math.max(1, (1.05 / Math.max(camera.aspect, 0.3)) ** 0.85);
    const distance = rig.distance * fit;
    camera.position.set(
      Math.sin(rig.orbit) * distance,
      rig.height + (fit - 1) * 0.9,
      Math.cos(rig.orbit) * distance,
    );
    camera.lookAt(0, rig.targetY + (fit - 1) * 0.15, 0);
  }

  const timer = new THREE.Timer();
  let elapsed = 0;
  let running = false;
  let lastFrame = -Infinity;
  /**
   * Without a GPU, frames are drawn only when the scene changed (scroll or resize), at most
   * ~12 a second, and the embers stop drifting, so the page stays responsive.
   */
  const minFrameGap = software ? 80 : 0;
  let dirty = true;
  function tick(time: number) {
    if (software && !dirty) return;
    if (time - lastFrame < minFrameGap) return;
    lastFrame = time;
    dirty = false;
    timer.update(time);
    const delta = Math.min(timer.getDelta(), 0.05);
    elapsed += delta;
    const positions = particleGeometry.getAttribute('position') as THREE.BufferAttribute;
    for (let index = 0; index < particleCount; index += 1) {
      let py = positions.getY(index) + (particleSpeed[index] ?? 0.1) * delta;
      if (py > 3.5) py = 0;
      positions.setY(index, py);
      positions.setX(
        index,
        positions.getX(index) + Math.sin(elapsed * 0.7 + (particlePhase[index] ?? 0)) * 0.0016,
      );
    }
    positions.needsUpdate = true;
    applyRig();
    renderer.render(scene, camera);
  }

  function renderOnce() {
    applyRig();
    renderer.render(scene, camera);
  }

  return {
    softwareRendering: software,
    setProgress(progress) {
      timeline.progress(Math.min(Math.max(progress, 0), 1));
      dirty = true;
    },
    start() {
      if (running) return;
      running = true;
      timer.reset();
      renderer.setAnimationLoop(tick);
    },
    stop() {
      running = false;
      renderer.setAnimationLoop(null);
    },
    renderOnce,
    dispose() {
      running = false;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      timeline.kill();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) material.dispose();
        }
      });
      textures.dispose();
      environment.dispose();
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
