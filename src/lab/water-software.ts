import * as THREE from 'three';

type Surface = THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
type Triangle = {
  a: number;
  b: number;
  c: number;
  nx: number;
  ny: number;
  nz: number;
};
type Shape = {
  xyz: Float32Array;
  faces: Triangle[];
  screenX: Float32Array;
  screenY: Float32Array;
  depth: Float32Array;
};
function rgba32(rgb: number) {
  // Shared RGBA bytes are little-endian on supported browser platforms.
  return (
    (0xff000000 |
      ((rgb & 255) << 16) |
      (rgb & 0xff00) |
      ((rgb >>> 16) & 255)) >>>
    0
  );
}

function prepare(geometry: THREE.BufferGeometry): Shape {
  const positions = geometry.getAttribute('position');
  const xyz = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    xyz[i * 3] = positions.getX(i);
    xyz[i * 3 + 1] = positions.getY(i);
    xyz[i * 3 + 2] = positions.getZ(i);
  }
  const faces: Triangle[] = [];
  const indices = geometry.getIndex();
  const count = indices?.count ?? positions.count;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = indices?.getX(i) ?? i,
      b = indices?.getX(i + 1) ?? i + 1,
      c = indices?.getX(i + 2) ?? i + 2;
    const dx = xyz[b * 3] - xyz[a * 3],
      dy = xyz[b * 3 + 1] - xyz[a * 3 + 1],
      dz = xyz[b * 3 + 2] - xyz[a * 3 + 2];
    const ex = xyz[c * 3] - xyz[a * 3],
      ey = xyz[c * 3 + 1] - xyz[a * 3 + 1],
      ez = xyz[c * 3 + 2] - xyz[a * 3 + 2];
    const nx = dy * ez - dz * ey,
      ny = dz * ex - dx * ez,
      nz = dx * ey - dy * ex;
    const length = Math.hypot(nx, ny, nz);
    if (length > 1e-9)
      faces.push({
        a,
        b,
        c,
        nx: nx / length,
        ny: ny / length,
        nz: nz / length,
      });
  }
  return {
    xyz,
    faces,
    screenX: new Float32Array(positions.count),
    screenY: new Float32Array(positions.count),
    depth: new Float32Array(positions.count),
  };
}

/** Projects the same orthographic scene, lights and particle instances as the WebGL lab. */
export function createWaterSoftware(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  });
  if (!ctx) throw new Error('Praktikum memerlukan kanvas 2D atau WebGL.');

  const shapes = new WeakMap<THREE.BufferGeometry, Shape>();
  const palettes = new WeakMap<Surface, number[]>();
  let image: ImageData;
  let pixels: Uint32Array;
  let zBuffer: Float32Array;
  const viewProjection = new THREE.Matrix4(),
    clip = new THREE.Matrix4();
  const normal = new THREE.Matrix3(),
    instance = new THREE.Matrix4(),
    combined = new THREE.Matrix4();
  const color = new THREE.Color();
  const light = new THREE.Vector3(-4, 9, 6).normalize();
  let pixelRatio = 1,
    background = rgba32(0xd9eee7),
    disposed = false,
    previous = -Infinity;

  function projectMesh(
    geometry: THREE.BufferGeometry,
    material: Surface,
    world: THREE.Matrix4,
    halfW: number,
    halfH: number,
  ) {
    let shape = shapes.get(geometry);
    if (!shape) {
      shape = prepare(geometry);
      shapes.set(geometry, shape);
    }
    let palette = palettes.get(material);
    if (!palette) {
      const flat = Boolean(
        (material as THREE.MeshBasicMaterial).isMeshBasicMaterial,
      );
      palette = Array.from({ length: 25 }, (_, i) =>
        rgba32(
          color
            .copy(material.color)
            .multiplyScalar(flat ? 1 : 0.74 + (0.43 * i) / 24)
            .getHex(),
        ),
      );
      palettes.set(material, palette);
    }
    const m = clip.multiplyMatrices(viewProjection, world).elements;
    const n = normal.getNormalMatrix(world).elements;
    const { xyz, screenX, screenY, depth } = shape;
    for (let vertex = 0; vertex < screenX.length; vertex++) {
      const i = vertex * 3,
        x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2];
      const w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
      screenX[vertex] =
        halfW * (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) * w);
      screenY[vertex] =
        halfH * (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * w);
      depth[vertex] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * w;
    }
    for (const { a, b, c, nx, ny, nz } of shape.faces) {
      const ax = screenX[a],
        ay = screenY[a],
        bx = screenX[b],
        by = screenY[b],
        cx = screenX[c],
        cy = screenY[c];
      if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) >= 0) continue;
      const x = n[0] * nx + n[3] * ny + n[6] * nz,
        y = n[1] * nx + n[4] * ny + n[7] * nz,
        z = n[2] * nx + n[5] * ny + n[8] * nz;
      const brightness = Math.max(
        0,
        (x * light.x + y * light.y + z * light.z) / Math.hypot(x, y, z),
      );
      const tint = palette[Math.min(24, Math.round(brightness * 24))];
      rasterTriangle(
        ax,
        ay,
        depth[a],
        bx,
        by,
        depth[b],
        cx,
        cy,
        depth[c],
        tint,
      );
    }
  }

  // Barycentric depth testing keeps the water, shoreline and snow caps visible
  // from either side of the island, even where their triangles overlap.
  function rasterTriangle(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    tint: number,
  ) {
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5));
    const right = Math.min(
      image.width - 1,
      Math.floor(Math.max(ax, bx, cx) - 0.5),
    );
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5));
    const bottom = Math.min(
      image.height - 1,
      Math.floor(Math.max(ay, by, cy) - 0.5),
    );
    if (right < left || bottom < top) return;
    const invArea = 1 / ((by - cy) * (ax - cx) + (cx - bx) * (ay - cy));
    const dxA = (by - cy) * invArea,
      dyA = (cx - bx) * invArea;
    const dxB = (cy - ay) * invArea,
      dyB = (ax - cx) * invArea;
    const x0 = left + 0.5 - cx,
      y0 = top + 0.5 - cy;
    let rowA = dxA * x0 + dyA * y0,
      rowB = dxB * x0 + dyB * y0;
    const dzA = az - cz,
      dzB = bz - cz;
    for (let y = top; y <= bottom; y++, rowA += dyA, rowB += dyB) {
      let a = rowA,
        b = rowB,
        index = y * image.width + left;
      for (let x = left; x <= right; x++, index++, a += dxA, b += dxB) {
        if (a < -0.00001 || b < -0.00001 || a + b > 1.00001) continue;
        const depth = cz + a * dzA + b * dzB;
        if (depth < zBuffer[index]) {
          zBuffer[index] = depth;
          pixels[index] = tint;
        }
      }
    }
  }
  function render(scene: THREE.Scene, camera: THREE.Camera) {
    if (disposed || document.hidden) return;
    const time = performance.now();
    if (time - previous < 30) return;
    previous = time;
    const halfW = canvas.width / 2,
      halfH = canvas.height / 2;
    if (halfW === 0 || halfH === 0) return;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    pixels.fill(background);
    zBuffer.fill(Infinity);
    scene.traverseVisible((object) => {
      const mesh = object as THREE.Mesh<THREE.BufferGeometry, Surface>;
      if (!mesh.isMesh) return;
      const instances = mesh as THREE.InstancedMesh<
        THREE.BufferGeometry,
        Surface
      >;
      if (instances.isInstancedMesh) {
        for (let i = 0; i < instances.count; i++) {
          instances.getMatrixAt(i, instance);
          combined.multiplyMatrices(instances.matrixWorld, instance);
          projectMesh(
            instances.geometry,
            instances.material,
            combined,
            halfW,
            halfH,
          );
        }
      } else
        projectMesh(
          mesh.geometry,
          mesh.material,
          mesh.matrixWorld,
          halfW,
          halfH,
        );
    });
    ctx!.putImageData(image, 0, 0);
  }
  return {
    setClearColor(value: number) {
      background = rgba32(value);
    },
    setPixelRatio(ratio: number) {
      pixelRatio = Math.min(ratio, 1.5);
    },
    setSize(width: number, height: number, _style?: boolean) {
      const ratio = Math.min(pixelRatio, 860 / Math.max(width, 1));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      image = ctx!.createImageData(canvas.width, canvas.height);
      pixels = new Uint32Array(image.data.buffer);
      zBuffer = new Float32Array(pixels.length);
      previous = -Infinity;
    },
    render,
    dispose() {
      disposed = true;
    },
  };
}
