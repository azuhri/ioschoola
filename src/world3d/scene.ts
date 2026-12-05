import * as T from 'three';
import { camp, observatory, school } from './architecture';
import { explorer } from './explorer';
import { land } from './landscape';
import { Sculpture, pi, randomFrom, ringGeometry } from './sculpt';

type StationId = 'attendance' | 'material' | 'exam';
type Hit = { x: number; z: number; station?: StationId };
const SITES = {
  attendance: { x: -13, z: 2.6, door: 4.8, color: 0xe7af61 },
  material: { x: 0, z: -1.6, door: 1.5, color: 0x74a96c },
  exam: { x: 13, z: 1.4, door: 4.1, color: 0x739bac },
} satisfies Record<
  StationId,
  { x: number; z: number; door: number; color: number }
>;
const siteIds = Object.keys(SITES) as StationId[];

/** Create a real, camera-independent 3D campus. Distances are expressed in world metres. */
export function createCampusScene(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  const gl = renderer.getContext();
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  const scene = new T.Scene();
  scene.background = new T.Color('#c0e4ec');
  scene.fog = new T.FogExp2('#d5e7d6', 0.007);
  const camera = new T.PerspectiveCamera(35, 1, 0.15, 220);
  const hemisphere = new T.HemisphereLight('#f6fbff', '#c2caba', 1.57);
  const sun = new T.DirectionalLight('#fff4e4', 1.97);
  sun.position.set(-17, 31, 21);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -24,
    right: 24,
    top: 18,
    bottom: -18,
    near: 3,
    far: 87,
  });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.032;
  scene.add(hemisphere, sun);
  const surfaceMaterial = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    side: T.DoubleSide,
  });
  surfaceMaterial.shadowSide = T.DoubleSide;
  const terrain = land(surfaceMaterial);
  scene.add(terrain);
  const structures = {
    attendance: camp(surfaceMaterial, -13, 2.6),
    material: school(surfaceMaterial, 0, -1.6),
    exam: observatory(surfaceMaterial, 13, 1.4),
  };
  for (const id of siteIds) {
    structures[id].userData.station = id;
    scene.add(structures[id]);
  }
  // A coloured low-frequency wave field keeps the water legible at every zoom level.
  const oceanMaterial = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      nearColor: { value: new T.Color('#8ec7b9') },
      farColor: { value: new T.Color('#badbd1') },
    },
    vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `varying vec3 world;uniform float time;uniform vec3 nearColor;uniform vec3 farColor;
      void main(){vec2 p=world.xz;float wave=.5+.5*sin(p.x*.33+sin(p.y*.40+time*.14)*1.2+time*.057);
      float b=.5+.5*sin(p.y*.9+p.x*.21+sin(p.x*.32)*2.+time*.18);
      float offshore=smoothstep(12.,80.,length(p));vec3 color=mix(nearColor,farColor,.15+offshore*.77+wave*.085);
      color+=.012*smoothstep(.86,.99,b)*wave;gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
  });
  const ocean = new T.Mesh(new T.PlaneGeometry(370, 370), oceanMaterial);
  ocean.rotation.x = -pi / 2;
  ocean.position.y = -1.07;
  scene.add(ocean);
  const seaDecor = new Sculpture();
  const rand = randomFrom(133);
  for (let i = 0; i < 190; i++) {
    const x = (rand() - 0.5) * 89,
      z = (rand() - 0.5) * 57,
      length = 0.15 + rand() * 0.73;
    seaDecor.quad(
      [x, -1.049, z],
      [x + length, -1.049, z + 0.018],
      [x + length + 0.08, -1.049, z + 0.05],
      [x + 0.09, -1.049, z + 0.061],
      i % 4 ? '#c3e3d6' : '#e2ecdc',
    );
  }
  const seaTint = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const foam = seaDecor.mesh(seaTint);
  foam.castShadow = foam.receiveShadow = false;
  scene.add(foam);
  // Horizon silhouettes only appear when the camera is lowered towards the water.
  const distant = new Sculpture(),
    clouds = new Sculpture();
  const mountains = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 52; i++) {
    const a = (2 * pi * i) / 52,
      rad = 78 + rand() * 11,
      h = 4 + rand() * 6;
    const spin = new T.Quaternion().setFromEuler(new T.Euler(0.05, a, 0.12));
    distant.part(
      mountains,
      [Math.cos(a) * rad, -2.9, Math.sin(a) * rad],
      [8.2 + rand() * 4.2, h, 4.8 + rand() * 3.4],
      i % 3 ? '#9ab9ad' : '#aac6b9',
      spin,
    );
  }
  mountains.dispose();
  for (let i = 0; i < 10; i++) {
    const angle = (2 * pi * i) / 10 + 0.11,
      rad = 58 + rand() * 16,
      baseX = Math.cos(angle) * rad,
      baseZ = Math.sin(angle) * rad,
      h = 6.2 + rand() * 4.8;
    for (let j = 0; j < 4; j++) {
      const side = j - 1.5,
        w = 2.3 + rand() * 2;
      clouds.ellipsoid(
        [
          baseX + side * 2.15 * Math.cos(angle + pi / 2),
          h + 0.7 * Math.sin(j * 0.95),
          baseZ + side * 2.15 * Math.sin(angle + pi / 2),
        ],
        [w, 1.0 + rand() * 0.65, w * 0.67],
        j === 1 ? '#fffdf3' : '#f7f7eb',
        false,
        [0.3, angle, 0.04],
      );
    }
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(155, 32, 16),
    new T.ShaderMaterial({
      uniforms: {
        zenith: { value: new T.Color('#91c4dc') },
        horizon: { value: new T.Color('#dcebe9') },
      },
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform vec3 zenith;uniform vec3 horizon;void main(){float t=smoothstep(-.05,.31,normalize(ray).y);gl_FragColor=vec4(mix(horizon,zenith,t),1.);
    #include <colorspace_fragment>
    }`,
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);

  const horizonMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const backdrop = distant.mesh(horizonMaterial);
  backdrop.castShadow = backdrop.receiveShadow = false;
  scene.add(backdrop);
  const cloudLayer = clouds.mesh(seaTint);
  cloudLayer.castShadow = cloudLayer.receiveShadow = false;
  scene.add(cloudLayer);
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = contactCanvas.height = 64;
  const ctx = contactCanvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    gradient.addColorStop(0, 'rgba(45,60,49,.41)');
    gradient.addColorStop(0.55, 'rgba(45,60,49,.24)');
    gradient.addColorStop(1, 'rgba(45,60,49,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const shadowTexture = new T.CanvasTexture(contactCanvas);
  shadowTexture.colorSpace = T.SRGBColorSpace;
  const contactMaterial = new T.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
  });
  const contact = new T.Mesh(new T.PlaneGeometry(1.47, 1.1), contactMaterial);
  contact.rotation.x = -pi / 2;
  scene.add(contact);
  const avatar = explorer(surfaceMaterial);
  scene.add(avatar.root);
  avatar.root.position.set(0, 0.095, 3.5);
  avatar.root.rotation.y = 0.12;
  contact.position.set(0, 0.109, 3.5);
  const rings: Partial<
    Record<StationId, T.Mesh<T.RingGeometry, T.MeshBasicMaterial>>
  > = {};
  for (const id of siteIds) {
    const site = SITES[id];
    const ring = new T.Mesh(
      ringGeometry(0.61, 0.69),
      new T.MeshBasicMaterial({
        color: site.color,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    ring.position.set(site.x, 0.108, site.door);
    rings[id] = ring;
    scene.add(ring);
  }
  const birds = new Sculpture();
  for (let i = 0; i < 3; i++) {
    const x = -10 + i * 0.8,
      z = -7 - i * 0.5,
      y = 5.4 + i * 0.18;
    birds.tri(
      [x - 0.25, y + 0.105, z],
      [x, y, z + 0.055],
      [x - 0.13, y + 0.012, z - 0.035],
      '#fbf1d1',
    );
    birds.tri(
      [x + 0.25, y + 0.105, z],
      [x, y, z + 0.055],
      [x + 0.13, y + 0.012, z - 0.035],
      '#fbf1d1',
    );
  }
  const flock = birds.mesh(seaTint);
  flock.castShadow = flock.receiveShadow = false;
  scene.add(flock);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const raycaster = new T.Raycaster(),
    ndc = new T.Vector2(),
    projected = new T.Vector3(),
    pointerGround = new T.Vector3();
  const flat = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const pivot = new T.Vector3(0, 1.0, 0.55);
  const newPivot = new T.Vector3();
  const desired = new T.Vector3();
  const headingDefault = 0.14,
    elevationDefault = 0.48;
  let yaw = headingDefault,
    tilt = elevationDefault,
    zoomValue = 1,
    avatarHeading = 0.12,
    isMoving = false,
    followMode = false;
  let width = 1,
    height = 1,
    selected: StationId | null = null,
    previousTime = 0,
    disposed = false;
  let finished = new Set<string>();
  let firstPose = true;
  function cameraPosition(dt: number, instant = false) {
    const aspect = width / height;
    // A wide view frames all islands. On a phone the view follows the explorer across the campus.
    const panorama = Math.max(
      23.5,
      Math.min(
        44,
        40 / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * aspect),
      ),
    );
    const range =
      (followMode ? (aspect < 1.1 ? 14.8 : 17.6) : panorama) / zoomValue;
    const follow = followMode
      ? 1
      : aspect < 1.23
        ? Math.max(0.72, Math.min(0.97, (zoomValue - 1) * 1.7 + 0.72))
        : T.MathUtils.clamp((zoomValue - 1) * 1.35, 0.02, 0.97);
    newPivot.set(
      avatar.root.position.x * follow,
      followMode ? 1.65 : 1.0,
      0.45 * (1 - follow) + avatar.root.position.z * follow,
    );
    if (instant || reduce.matches) pivot.copy(newPivot);
    else pivot.lerp(newPivot, 1 - Math.exp(-dt * 5));
    desired
      .set(
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(yaw) * Math.cos(tilt),
      )
      .multiplyScalar(range)
      .add(pivot);
    camera.position.copy(desired);
    camera.lookAt(pivot);
    camera.updateMatrixWorld();
  }
  function resize(w: number, h: number) {
    if (disposed) return;
    width = Math.max(1, w);
    height = Math.max(1, h);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    cameraPosition(0.05, true);
  }
  function render(timeSeconds: number, dtSeconds: number) {
    if (disposed || gl.isContextLost()) return;
    const dt = Math.min(0.09, Math.max(0, dtSeconds));
    const delta =
      T.MathUtils.euclideanModulo(
        avatarHeading - avatar.root.rotation.y + pi,
        2 * pi,
      ) - pi;
    avatar.root.rotation.y +=
      delta * (reduce.matches ? 1 : 1 - Math.exp(-dt * 15));
    avatar.animate(dt, isMoving, reduce.matches);
    if (!reduce.matches) {
      oceanMaterial.uniforms.time.value = timeSeconds;
      flock.position.set(
        Math.sin(timeSeconds * 0.16) * 1.4,
        Math.sin(timeSeconds * 0.68) * 0.11,
        Math.cos(timeSeconds * 0.22) * 0.56,
      );
      if (selected)
        rings[selected]!.material.opacity =
          0.75 + Math.sin(timeSeconds * 2) * 0.16;
    }
    previousTime = timeSeconds;
    cameraPosition(dt);
    renderer.render(scene, camera);
  }
  function setAvatar(x: number, z: number, heading: number, moving: boolean) {
    const onBridge = (ax: number, az: number, bx: number, bz: number) => {
      const dx = bx - ax,
        dz = bz - az,
        t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
      return (
        t >= 0 && t <= 1 && Math.hypot(x - ax - dx * t, z - az - dz * t) < 1.12
      );
    };
    const ground =
      onBridge(-5.6, 1.4, -10.4, 3) || onBridge(5.7, 1, 10.1, 2.2)
        ? 0.102
        : 0.031;
    avatar.root.position.set(x, ground - 0.079, z);
    contact.position.set(x, ground + 0.006, z);
    avatarHeading = heading;
    isMoving = moving;
    if (firstPose) {
      avatar.root.rotation.y = heading;
      firstPose = false;
    }
  }
  function colorRings() {
    for (const id of siteIds) {
      const ring = rings[id]!;
      ring.material.color.set(finished.has(id) ? 0x438358 : SITES[id].color);
      ring.material.opacity = id === selected ? 0.95 : 0.68;
      ring.scale.setScalar(id === selected ? 1.14 : 1);
    }
  }
  function hitTest(clientX: number, clientY: number): Hit | null {
    const area = canvas.getBoundingClientRect();
    if (area.width === 0 || area.height === 0) return null;
    ndc.set(
      ((clientX - area.left) / area.width) * 2 - 1,
      1 - ((clientY - area.top) / area.height) * 2,
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(Object.values(structures), false);
    const hit = hits[0];
    if (hit) {
      const station = hit.object.userData.station as StationId;
      return { x: SITES[station].x, z: SITES[station].door, station };
    }
    if (!raycaster.ray.intersectPlane(flat, pointerGround)) return null;
    return { x: pointerGround.x, z: pointerGround.z };
  }
  resize(canvas.clientWidth || 640, canvas.clientHeight || 400);
  const api = {
    resize,
    render,
    setAvatar,
    hitTest,
    project(x: number, y: number, z: number) {
      projected.set(x, y, z).project(camera);
      return {
        x: (projected.x + 1) * width * 0.5,
        y: (1 - projected.y) * height * 0.5,
        visible:
          projected.z < 1 &&
          projected.z > -1 &&
          Math.abs(projected.x) < 1 &&
          Math.abs(projected.y) < 1,
      };
    },
    setCompleted(ids: string[]) {
      finished = new Set(ids);
      colorRings();
    },
    setSelected(id: StationId | null) {
      selected = id;
      colorRings();
    },
    rotate(deltaRadians: number, verticalRad = 0) {
      yaw += deltaRadians;
      tilt = T.MathUtils.clamp(tilt + verticalRad, 0.155, 0.99);
      cameraPosition(0.05);
    },
    zoom(factor: number) {
      zoomValue = T.MathUtils.clamp(zoomValue * factor, 0.78, 2.65);
      cameraPosition(0.05);
    },
    cameraFollow() {
      followMode = true;
      tilt = 0.226;
      yaw = 0.31;
      zoomValue = 1;
      cameraPosition(0.05, true);
    },
    resetCamera() {
      followMode = false;
      yaw = headingDefault;
      tilt = elevationDefault;
      zoomValue = 1;
      cameraPosition(0.05, true);
    },
    cameraPose() {
      return { yaw, tilt, zoom: zoomValue, follow: followMode };
    },
    restoreCamera(pose: {
      yaw: number;
      tilt: number;
      zoom: number;
      follow: boolean;
    }) {
      yaw = pose.yaw;
      tilt = pose.tilt;
      zoomValue = pose.zoom;
      followMode = pose.follow;
      cameraPosition(0.05, true);
    },
    cameraYaw() {
      return yaw;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const geometries = new Set<T.BufferGeometry>(),
        materials = new Set<T.Material>();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          geometries.add(obj.geometry);
          const group = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          group.forEach((m) => materials.add(m));
        }
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      shadowTexture.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      if (!gl.isContextLost()) renderer.forceContextLoss();
      scene.clear();
    },
  };
  colorRings();
  render(previousTime, 0);
  return api;
}
export type CampusScene = ReturnType<typeof createCampusScene>;
