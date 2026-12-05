import * as THREE from 'three';

export type LabPhase = 0 | 1 | 2 | 3;

export function createWaterModel(
  canvas: HTMLCanvasElement,
  software?: Pick<
    THREE.WebGLRenderer,
    'render' | 'setClearColor' | 'setPixelRatio' | 'setSize' | 'dispose'
  >,
) {
  const renderer =
    software ??
    new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'low-power',
    });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
  renderer.setClearColor(0xd9eee7);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-7, 7, 5, -5, 0.1, 65);
  const diorama = new THREE.Group();
  scene.add(diorama);
  scene.add(new THREE.HemisphereLight(0xfff8df, 0x9bc6ba, 1.9));
  const key = new THREE.DirectionalLight(0xffebca, 2.15);
  key.position.set(-4, 9, 6);
  scene.add(key);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const geometries = new Set<THREE.BufferGeometry>();
  function mesh(
    g: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = diorama,
  ) {
    geometries.add(g);
    let m = materials.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.84,
        flatShading: true,
      });
      materials.set(color, m);
    }
    const object = new THREE.Mesh(g, m);
    object.position.set(x, y, z);
    parent.add(object);
    return object;
  }
  function cylinder(
    top: number,
    bottom: number,
    height: number,
    segments: number,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    return mesh(
      new THREE.CylinderGeometry(top, bottom, height, segments),
      color,
      x,
      y,
      z,
    );
  }
  function boulder(
    radius: number,
    color: number,
    x: number,
    y: number,
    z: number,
    scale: [number, number, number],
    parent?: THREE.Object3D,
  ) {
    const m = mesh(
      new THREE.IcosahedronGeometry(radius, 1),
      color,
      x,
      y,
      z,
      parent,
    );
    m.scale.set(...scale);
    return m;
  }
  cylinder(4.12, 3.68, 0.6, 40, 0xba8960, 0, -0.27, 0);
  cylinder(4.22, 4.11, 0.2, 40, 0x759c61, 0, 0.11, 0);
  cylinder(4.19, 4.25, 0.13, 40, 0xb6cf83, 0, 0.24, 0);
  const pond = cylinder(1.85, 1.85, 0.1, 40, 0x78c9ce, -0.48, 0.31, 1.1);
  pond.scale.z = 0.67;
  const water = cylinder(1.65, 1.66, 0.09, 40, 0x389fae, -0.48, 0.35, 1.1);
  water.scale.z = 0.64;
  // Each summit and snow cap shares a silhouette as the camera turns.
  function peak(x: number, z: number, h: number, r: number, color: number) {
    const g = mesh(new THREE.ConeGeometry(r, h, 6), color, x, 0.3 + h / 2, z);
    g.rotation.y = 0.36;
    const cap = mesh(
      new THREE.ConeGeometry(r * 0.31, h * 0.31, 6),
      0xf6f2d9,
      x,
      0.3 + h * (1 - 0.31 / 2) + 0.012,
      z,
    );
    cap.rotation.y = 0.36;
  }
  peak(0.3, -1.65, 2.8, 1.86, 0x739883);
  peak(1.9, -0.95, 2.02, 1.32, 0x8ca784);
  peak(-1.5, -1.7, 1.53, 1.13, 0x99ae89);
  function pine(x: number, z: number, h: number) {
    cylinder(0.067, 0.098, h * 0.3, 6, 0x94694d, x, 0.32 + h * 0.15, z);
    for (const [offset, w, col] of [
      [0.4, 0.26, 0x497e64],
      [0.6, 0.22, 0x548e6e],
      [0.78, 0.17, 0x679a74],
    ]) {
      mesh(
        new THREE.ConeGeometry(h * w, h * 0.5, 7),
        col,
        x,
        0.3 + h * offset,
        z,
      );
    }
  }
  for (const [x, z, h] of [
    [-3, 0.4, 1.25],
    [-2.9, -0.75, 1.55],
    [-2.25, -0.87, 1.11],
    [2, 0.8, 1.4],
    [2.78, 0.3, 1.2],
    [2.85, 1.17, 0.92],
    [2.5, -1.85, 1.15],
    [-1.56, -2.45, 1.22],
  ])
    pine(x, z, h);
  for (const [x, z, r] of [
    [-0.95, 2.27, 0.17],
    [-2.25, 1.03, 0.22],
    [-2.08, 0.79, 0.13],
    [2.18, 2.2, 0.19],
    [1.82, 2.42, 0.12],
    [2.75, -0.08, 0.2],
  ]) {
    boulder(r, 0xb2b9a2, x, 0.39, z, [1.3, 0.75, 0.87]);
  }
  const sun = mesh(
    new THREE.IcosahedronGeometry(0.66, 2),
    0xffce55,
    -2.71,
    4.33,
    -0.47,
  );
  const halo = new THREE.Group();
  halo.position.copy(sun.position);
  diorama.add(halo);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const ray = mesh(
      new THREE.CylinderGeometry(0.037, 0.04, 0.23, 5),
      0xf8bd4d,
      Math.cos(a) * 0.94,
      Math.sin(a) * 0.94,
      0,
      halo,
    );
    ray.rotation.z = a - Math.PI / 2;
  }
  const cloud = new THREE.Group();
  cloud.position.set(0.04, 3.85, 0.76);
  diorama.add(cloud);
  for (const [x, y, z, r] of [
    [-0.87, 0.02, 0, 0.53],
    [-0.38, 0.29, 0.05, 0.65],
    [0.14, 0.39, 0, 0.72],
    [0.68, 0.13, -0.05, 0.63],
    [1, 0.01, 0.02, 0.4],
    [-0.04, -0.01, 0.25, 0.65],
  ]) {
    boulder(r, 0xfcfaf0, x, y, z, [1, 0.78, 0.76], cloud);
  }
  // Visible markers represent the direction of otherwise invisible water vapour.
  const vaporGeometry = new THREE.IcosahedronGeometry(0.073, 0),
    rainGeometry = new THREE.ConeGeometry(0.043, 0.25, 5);
  const vaporMaterial = new THREE.MeshBasicMaterial({ color: 0x39a7a8 }),
    rainMaterial = new THREE.MeshBasicMaterial({ color: 0x3189b2 });
  const vapor = new THREE.InstancedMesh(vaporGeometry, vaporMaterial, 32),
    rain = new THREE.InstancedMesh(rainGeometry, rainMaterial, 56);
  vapor.frustumCulled = rain.frustumCulled = false;
  diorama.add(vapor, rain);
  const dot = new THREE.Object3D();
  let phase: LabPhase = 0,
    angle = 0.33,
    elapsed = 0,
    previous = 0,
    frame = 0,
    active = true;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    const ratio = w / h;
    const height = Math.max(4.15, 4.95 / ratio);
    camera.left = -height * ratio;
    camera.right = height * ratio;
    camera.top = height;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
  }
  function draw(time: number) {
    if (!active) return;
    elapsed += Math.min((time - previous) / 1000, 0.07);
    previous = time;
    const t = reduced ? 1.4 : elapsed;
    camera.position.set(Math.sin(angle) * 13, 7.2, Math.cos(angle) * 13);
    camera.lookAt(0, 1.85, 0);
    sun.scale.setScalar((phase === 1 ? 1.14 : 1) + Math.sin(t * 2) * 0.015);
    halo.rotation.z = t * 0.07;
    cloud.visible = phase >= 2;
    cloud.scale.setScalar(phase === 3 ? 1.15 : 1);
    cloud.position.y = 3.82 + Math.sin(t * 0.72) * 0.045;
    vapor.visible = phase === 1 || phase === 2;
    rain.visible = phase === 3;
    if (vapor.visible) {
      for (let i = 0; i < vapor.count; i++) {
        const v = (i * 0.3437 + t * 0.24) % 1;
        dot.position.set(
          -0.82 + Math.sin(i * 7.1 + v * 3) * 0.72 + v * 0.68,
          0.45 + v * 3.12,
          1.07 + Math.cos(i * 2.65 + v * 2.4) * 0.45 - v * 0.2,
        );
        dot.scale.setScalar(0.45 + Math.sin(v * Math.PI) * 0.73);
        dot.rotation.set(0, 0, 0);
        dot.updateMatrix();
        vapor.setMatrixAt(i, dot.matrix);
      }
      vapor.instanceMatrix.needsUpdate = true;
    }
    if (rain.visible) {
      for (let i = 0; i < rain.count; i++) {
        const v = (i * 0.173 + t * 0.63) % 1;
        dot.position.set(
          0.03 + Math.sin(i * 3.37) * 1.06 - v * 0.08,
          3.58 - v * 3.12,
          0.75 + Math.cos(i * 7.33) * 0.48 + v * 0.1,
        );
        dot.scale.set(1, 1, 1);
        dot.rotation.set(0, 0, -0.06);
        dot.updateMatrix();
        rain.setMatrixAt(i, dot.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    }
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);
  return {
    setPhase(value: LabPhase) {
      phase = value;
    },
    turn(dx: number) {
      angle -= dx;
    },
    dispose() {
      active = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      vaporGeometry.dispose();
      rainGeometry.dispose();
      vaporMaterial.dispose();
      rainMaterial.dispose();
      vapor.dispose();
      rain.dispose();
      renderer.dispose();
      if (renderer instanceof THREE.WebGLRenderer) renderer.forceContextLoss();
    },
  };
}
