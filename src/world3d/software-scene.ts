import * as T from 'three';
import { camp, school, observatory } from './architecture';
import { land, TREE_POSITIONS } from './landscape';
import { explorer } from './explorer';
import { Sculpture, randomFrom, ringGeometry } from './sculpt';
import { GEO, stationIds, type Station } from './geography';
import { CanvasDepthRenderer, packedColor } from './software-raster';
import type { CampusScene } from './scene';

function shadow(
  s: Sculpture,
  x: number,
  z: number,
  rx: number,
  rz: number,
  y = 0.035,
  color = '#acbe94',
) {
  const edge = (i: number): [number, number, number] => [
    x + rx * Math.cos((i * Math.PI) / 8),
    y,
    z + rz * Math.sin((i * Math.PI) / 8),
  ];
  for (let i = 0; i < 16; i++) s.tri([x, y, z], edge(i + 1), edge(i), color);
}
function isBridge(x: number, z: number) {
  return GEO.bridges.some(({ a, b, width }) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
    return (
      t >= 0 &&
      t <= 1 &&
      Math.hypot(x - a.x - dx * t, z - a.z - dz * t) <= width * 0.53
    );
  });
}
/** This path projects the same real XYZ meshes through a CPU depth buffer. It
 * requires only Canvas2D and deliberately never asks this canvas for WebGL. */
export function createSoftwareCampusScene(
  canvas: HTMLCanvasElement,
): CampusScene {
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Browser ini tidak menyediakan Canvas 2D.');
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.19, 220);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const landscape = land(material);
  scene.add(landscape);
  const structures = {
    attendance: camp(material, -13, 2.6),
    material: school(material, 0, -1.6),
    exam: observatory(material, 13, 1.4),
  };
  for (const id of stationIds) {
    structures[id].userData.station = id;
    scene.add(structures[id]);
  }

  const sceneDecor = new Sculpture(),
    rand = randomFrom(57);
  const mount = new T.IcosahedronGeometry(1, 1),
    north = new T.Quaternion();
  for (let i = 0; i < 43; i++) {
    const a = (i * 2 * Math.PI) / 43,
      rad = 76 + rand() * 10;
    sceneDecor.part(
      mount,
      [Math.cos(a) * rad, -2.5, Math.sin(a) * rad],
      [9 + rand() * 4, 5 + rand() * 6, 6 + rand() * 3],
      i % 2 ? '#a8c5b9' : '#adcabb',
      north,
    );
  }
  mount.dispose();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      rad = 63 + rand() * 9,
      y = 6 + rand() * 7;
    for (let j = 0; j < 3; j++)
      sceneDecor.ellipsoid(
        [
          Math.cos(a) * rad + (j - 1) * 1.9 * Math.cos(a + Math.PI / 2),
          y + (j % 2) * 0.75,
          Math.sin(a) * rad + (j - 1) * 1.9 * Math.sin(a + Math.PI / 2),
        ],
        [2.9, 1.22, 2.1],
        j % 2 ? '#fafbef' : '#f4f7ea',
        true,
      );
  }
  // A ray-sorted water plane at the background horizon keeps distant terrain submerged.
  for (let i = 0; i < 240; i++) {
    const x = (rand() - 0.5) * 100,
      z = (rand() - 0.5) * 87,
      l = 0.15 + rand() * 0.85;
    sceneDecor.quad(
      [x, -1.055, z],
      [x + l, -1.055, z + 0.014],
      [x + l + 0.04, -1.055, z + 0.067],
      [x + 0.07, -1.055, z + 0.08],
      i % 3 ? '#bedfd2' : '#d8ebd9',
    );
  }
  const decorMesh = sceneDecor.mesh(material);
  decorMesh.userData.flat = true;
  scene.add(decorMesh);
  // Hardware shadow maps are replaced by world-space ground contact patches.
  const shade = new Sculpture();
  for (const [x, z, h] of TREE_POSITIONS)
    shadow(shade, x + 0.27, z - 0.18, h * 0.32, h * 0.22, 0.03, '#a4b78d');
  shadow(shade, -0.2, -1.19, 3.2, 2.2, 0.027, '#b0bd93');
  shadow(shade, 12.94, 1.28, 2.23, 1.99, 0.027);
  shadow(shade, -13, 2.54, 2, 1.58, 0.027);
  const shadeMesh = shade.mesh(material);
  shadeMesh.userData.flat = true;
  scene.add(shadeMesh);
  const actor = explorer(material);
  scene.add(actor.root);
  const as = new Sculpture();
  shadow(as, 0, 0, 0.49, 0.31, 0, '#aa9f77');
  const contact = as.mesh(material);
  contact.userData.flat = true;
  scene.add(contact);
  const tones: Record<Station, number> = {
    attendance: packedColor(197, 149, 76),
    material: packedColor(100, 154, 95),
    exam: packedColor(103, 152, 171),
  };
  const rings = new Map<Station, T.Mesh>();
  for (const site of stationIds) {
    const door = GEO.doors[site],
      r = new T.Mesh(ringGeometry(0.61, 0.69, 32), material);
    r.position.set(door.x, 0.118, door.z);
    r.userData.flat = true;
    r.userData.tint = tones[site];
    scene.add(r);
    rings.set(site, r);
  }
  const software = new CanvasDepthRenderer(context, scene);
  const raycaster = new T.Raycaster(),
    ndc = new T.Vector2(),
    projected = new T.Vector3(),
    hitGround = new T.Vector3(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pivot = new T.Vector3(0, 1, 0.45),
    goal = new T.Vector3(),
    dir = new T.Vector3();
  let width = 1,
    height = 1,
    follow = false,
    yaw = 0.14,
    tilt = 0.48,
    zoomValue = 1;
  let x = 0,
    z = 3.5,
    heading = 2.8,
    moving = false,
    first = true,
    disposeCalled = false,
    invalid = true,
    forceFrame = true;
  let finished = new Set<string>(),
    chosen: Station | null = null,
    lastFrame = -Infinity,
    lastWalk = false;
  let lastPresentedX = Infinity,
    lastPresentedZ = Infinity,
    lastPresentedHeading = Infinity;
  function updateCamera(dt: number, snap = false) {
    const aspect = width / height,
      panorama = Math.max(
        23.5,
        Math.min(
          44,
          40 / (2 * Math.tan((camera.fov * Math.PI) / 360) * aspect),
        ),
      );
    const range =
      (follow ? (aspect < 1.1 ? 14.8 : 17.6) : panorama) / zoomValue;
    const amount = follow
      ? 1
      : aspect < 1.23
        ? Math.max(0.72, Math.min(0.97, (zoomValue - 1) * 1.7 + 0.72))
        : T.MathUtils.clamp((zoomValue - 1) * 1.35, 0.02, 0.97);
    goal.set(x * amount, follow ? 1.65 : 1, 0.45 * (1 - amount) + z * amount);
    if (snap || reduce.matches) pivot.copy(goal);
    else pivot.lerp(goal, 1 - Math.exp(-dt * 5));
    dir.set(
      Math.sin(yaw) * Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(yaw) * Math.cos(tilt),
    );
    camera.position.copy(dir.multiplyScalar(range).add(pivot));
    camera.lookAt(pivot);
    camera.updateMatrixWorld();
  }
  function resize(w: number, h: number) {
    if (width === Math.max(1, w) && height === Math.max(1, h)) return;
    width = Math.max(1, w);
    height = Math.max(1, h);
    software.resize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateCamera(0, true);
    invalid = forceFrame = true;
  }
  function setAvatar(px: number, pz: number, facing: number, walk: boolean) {
    x = px;
    z = pz;
    heading = facing;
    moving = walk;
    const floor = isBridge(x, z) ? 0.102 : 0.031;
    actor.root.position.set(x, floor - 0.079, z);
    contact.position.set(x, floor + 0.007, z);
    if (first) {
      actor.root.rotation.y = heading;
      first = false;
      invalid = true;
    }
  }
  function render(time: number, delta: number) {
    if (disposeCalled) return;
    const dt = Math.max(0, Math.min(0.09, delta)),
      diff =
        T.MathUtils.euclideanModulo(
          heading - actor.root.rotation.y + Math.PI,
          Math.PI * 2,
        ) - Math.PI;
    actor.root.rotation.y +=
      diff * (reduce.matches ? 1 : 1 - Math.exp(-dt * 16));
    actor.animate(dt, moving, reduce.matches);
    updateCamera(dt);
    const pending =
      invalid ||
      moving ||
      lastWalk !== moving ||
      Math.abs(x - lastPresentedX) + Math.abs(z - lastPresentedZ) > 0.005 ||
      Math.abs(lastPresentedHeading - actor.root.rotation.y) > 0.014 ||
      pivot.distanceToSquared(goal) > 0.00005;
    if (!pending || (!forceFrame && time - lastFrame < 1 / 30)) return;
    software.render(scene, camera, tilt);
    lastFrame = time;
    invalid = forceFrame = false;
    lastWalk = moving;
    lastPresentedX = x;
    lastPresentedZ = z;
    lastPresentedHeading = actor.root.rotation.y;
  }
  function ringColors() {
    for (const [id, ring] of rings) {
      ring.userData.tint = finished.has(id)
        ? packedColor(65, 134, 85)
        : tones[id];
      ring.scale.setScalar(id === chosen ? 1.15 : 1);
    }
    invalid = true;
  }
  function hitTest(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.set(
      ((clientX - rect.left) * 2) / rect.width - 1,
      1 - ((clientY - rect.top) * 2) / rect.height,
    );
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(Object.values(structures), false)[0];
    if (hit) {
      const station = hit.object.userData.station as Station;
      return { ...GEO.doors[station], station };
    }
    if (!raycaster.ray.intersectPlane(plane, hitGround)) return null;
    return { x: hitGround.x, z: hitGround.z };
  }
  function cameraChanged() {
    invalid = forceFrame = true;
    updateCamera(0, true);
  }
  setAvatar(x, z, heading, false);
  resize(canvas.clientWidth || 640, canvas.clientHeight || 400);
  render(0, 0);
  return {
    setAvatar,
    render,
    resize,
    hitTest,
    setCompleted(ids: string[]) {
      finished = new Set(ids);
      ringColors();
    },
    setSelected(id: Station | null) {
      if (id !== chosen) {
        chosen = id;
        ringColors();
      }
    },
    project(px: number, py: number, pz: number) {
      projected.set(px, py, pz).project(camera);
      return {
        x: (projected.x + 1) * 0.5 * width,
        y: (1 - projected.y) * 0.5 * height,
        visible:
          projected.z > -1 &&
          projected.z < 1 &&
          Math.abs(projected.x) < 1 &&
          Math.abs(projected.y) < 1,
      };
    },
    rotate(dx: number, dy = 0) {
      yaw += dx;
      tilt = T.MathUtils.clamp(tilt + dy, 0.155, 0.99);
      cameraChanged();
    },
    zoom(n: number) {
      zoomValue = T.MathUtils.clamp(zoomValue * n, 0.78, 2.65);
      cameraChanged();
    },
    cameraFollow() {
      follow = true;
      yaw = 0.31;
      tilt = 0.226;
      zoomValue = 1;
      cameraChanged();
    },
    resetCamera() {
      follow = false;
      yaw = 0.14;
      tilt = 0.48;
      zoomValue = 1;
      cameraChanged();
    },
    cameraYaw: () => yaw,
    cameraPose: () => ({ yaw, tilt, zoom: zoomValue, follow }),
    restoreCamera(pose) {
      yaw = pose.yaw;
      tilt = pose.tilt;
      zoomValue = pose.zoom;
      follow = pose.follow;
      cameraChanged();
    },
    dispose() {
      if (disposeCalled) return;
      disposeCalled = true;
      software.dispose();
      scene.traverse((n) => {
        if (n instanceof T.Mesh) n.geometry.dispose();
      });
      material.dispose();
      scene.clear();
    },
  };
}
