import * as T from 'three';

/** Screen-space depth buffer. Perspective-correct reciprocal depth resolves
 * overlap of the avatar, terrain, bridges, and school from either side. */
const NEAR = 0.19;
type ScreenVertex = [number, number, number];
type Batch = {
  node: T.Mesh;
  verts: Float32Array;
  indices: Uint32Array;
  tint: Uint32Array;
  reverseTint: Uint32Array;
  projected: Float32Array;
  clip: Float32Array;
  bounds: T.Sphere;
};
const rgb = (r: number, g: number, b: number) =>
  (255 << 24) | (b << 16) | (g << 8) | r;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const normalLight = new T.Vector3(-0.43, 0.81, 0.4);
function channel(linear: number) {
  return Math.round(
    255 *
      clamp(
        linear <= 0.00313
          ? linear * 12.92
          : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055,
        0,
        1,
      ),
  );
}
function makeBatch(node: T.Mesh): Batch {
  const geo = node.geometry,
    pos = geo.getAttribute('position'),
    normal = geo.getAttribute('normal'),
    color = geo.getAttribute('color'),
    input = geo.index;
  const meshTint =
    (node.material as T.MeshBasicMaterial).color ?? new T.Color(1, 1, 1);
  const palette = node.userData.flat === true;
  const positions: number[] = [],
    indices: number[] = [],
    tint: number[] = [],
    reverse: number[] = [],
    dict = new Map<string, number>();
  const n = input?.count ?? pos.count;
  for (let f = 0; f < n; f += 3) {
    let first = 0,
      nx = 0,
      ny = 0,
      nz = 0;
    for (let i = 0; i < 3; i++) {
      const j = input ? input.getX(f + i) : f + i;
      if (i === 0) first = j;
      const x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j);
      const key =
        Math.round(x * 2000) +
        ',' +
        Math.round(y * 2000) +
        ',' +
        Math.round(z * 2000);
      let index = dict.get(key);
      if (index === undefined) {
        index = positions.length / 3;
        dict.set(key, index);
        positions.push(x, y, z);
      }
      indices.push(index);
      if (normal) {
        nx += normal.getX(j);
        ny += normal.getY(j);
        nz += normal.getZ(j);
      }
    }
    const d = Math.max(0.001, Math.hypot(nx, ny, nz));
    const light =
      (nx * normalLight.x + ny * normalLight.y + nz * normalLight.z) / d;
    const rr = (color ? color.getX(first) : 1) * meshTint.r,
      gg = (color ? color.getY(first) : 1) * meshTint.g,
      bb = (color ? color.getZ(first) : 1) * meshTint.b;
    for (const side of [1, -1]) {
      const fL = palette
        ? 1
        : 0.77 + 0.4 * Math.max(0, light * side) + 0.09 * ((ny * side) / d);
      (side === 1 ? tint : reverse).push(
        rgb(
          channel(rr * fL * 1.012),
          channel(gg * fL),
          channel(bb * fL * 0.984),
        ),
      );
    }
  }
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  return {
    node,
    verts: new Float32Array(positions),
    indices: new Uint32Array(indices),
    tint: new Uint32Array(tint),
    reverseTint: new Uint32Array(reverse),
    projected: new Float32Array(positions.length),
    clip: new Float32Array(positions.length),
    bounds: geo.boundingSphere!.clone(),
  };
}
export class CanvasDepthRenderer {
  private batches: Batch[] = [];
  private buffer: ImageData;
  private colors: Uint32Array;
  private depth: Float32Array;
  private width = 1;
  private height = 1;
  private quality = 1;
  private slowFrames = 0;
  private targetWidth = 1;
  private targetHeight = 1;
  private viewProjection = new T.Matrix4();
  private mvp = new T.Matrix4();
  private frustum = new T.Frustum();
  private sphere = new T.Sphere();
  private drawSurface: HTMLCanvasElement;
  private drawContext: CanvasRenderingContext2D;
  constructor(
    private target: CanvasRenderingContext2D,
    scene: T.Scene,
  ) {
    this.drawSurface = document.createElement('canvas');
    const draw = this.drawSurface.getContext('2d', { alpha: false });
    if (!draw) throw Error('Canvas 2D tidak tersedia');
    this.drawContext = draw;
    this.buffer = draw.createImageData(1, 1);
    this.colors = new Uint32Array(this.buffer.data.buffer);
    this.depth = new Float32Array(1);
    scene.traverse((o) => {
      if (o instanceof T.Mesh) this.batches.push(makeBatch(o));
    });
  }
  resize(w: number, h: number) {
    // Limit pixel work on mobile while maintaining enough resolution for the character and signs.
    this.targetWidth = w;
    this.targetHeight = h;
    const factor = Math.min(1, 1024 / w, 575 / h) * this.quality;
    this.width = Math.max(1, Math.round(w * factor));
    this.height = Math.max(1, Math.round(h * factor));
    this.drawSurface.width = this.width;
    this.drawSurface.height = this.height;
    this.buffer = this.drawContext.createImageData(this.width, this.height);
    this.colors = new Uint32Array(this.buffer.data.buffer);
    this.depth = new Float32Array(this.width * this.height);
    const cssW = Math.max(1, Math.round(w)),
      cssH = Math.max(1, Math.round(h));
    if (this.target.canvas.width !== cssW) this.target.canvas.width = cssW;
    if (this.target.canvas.height !== cssH) this.target.canvas.height = cssH;
    this.target.imageSmoothingEnabled = true;
  }
  private background(camera: T.PerspectiveCamera, tilt: number) {
    const w = this.width,
      h = this.height;
    const focal = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360),
      horizon = h * 0.5 - focal * Math.tan(tilt);
    const sin = Math.sin(tilt),
      cos = Math.cos(tilt),
      heightAboveWater = camera.position.y + 1.07;
    for (let y = 0; y < h; y++) {
      let r: number, g: number, b: number;
      if (y < horizon) {
        const u = clamp((horizon - y) / (0.8 * h), 0, 1);
        r = 218 - u * 71;
        g = 237 - u * 35;
        b = 239 - u * 17;
      } else {
        const u = clamp((y - horizon) / (0.83 * h), 0, 1);
        r = 182 - u * 39;
        g = 220 - u * 22;
        b = 210 - u * 26;
      }
      this.colors.fill(rgb(r | 0, g | 0, b | 0), y * w, (y + 1) * w);
      // Intersect the camera's ray for this scanline with the actual water level.
      // Geometry below the waterline is hidden by exactly the same depth test.
      const reciprocalSeaDepth = Math.max(
        0,
        (sin - ((h * 0.5 - y - 0.5) / focal) * cos) / heightAboveWater,
      );
      this.depth.fill(reciprocalSeaDepth, y * w, (y + 1) * w);
    }
  }
  private triangle(
    xa: number,
    ya: number,
    ia: number,
    xb: number,
    yb: number,
    ib: number,
    xc: number,
    yc: number,
    ic: number,
    front: number,
    back: number,
  ) {
    const abx = xb - xa,
      aby = yb - ya,
      acx = xc - xa,
      acy = yc - ya;
    const area = abx * acy - aby * acx;
    if (Math.abs(area) < 0.26) return;
    const x0 = Math.max(0, Math.ceil(Math.min(xa, xb, xc) - 0.5)),
      x1 = Math.min(this.width - 1, Math.floor(Math.max(xa, xb, xc) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(ya, yb, yc) - 0.5)),
      y1 = Math.min(this.height - 1, Math.floor(Math.max(ya, yb, yc) - 0.5));
    if (x1 < x0 || y1 < y0) return;
    const inv = 1 / area,
      dx1 = acy * inv,
      dy1 = -acx * inv,
      dx2 = -aby * inv,
      dy2 = abx * inv;
    const diff1 = ib - ia,
      diff2 = ic - ia,
      depthStep = dx1 * diff1 + dx2 * diff2;
    // Front faces project clockwise after the canvas Y axis is inverted.
    const fill = area < 0 ? front : back;
    for (let y = y0; y <= y1; y++) {
      const sy = y + 0.5 - ya,
        sx = x0 + 0.5 - xa;
      let b1 = sx * dx1 + sy * dy1,
        b2 = sx * dx2 + sy * dy2,
        z = ia + b1 * diff1 + b2 * diff2;
      let idx = y * this.width + x0;
      for (
        let x = x0;
        x <= x1;
        x++, idx++, b1 += dx1, b2 += dx2, z += depthStep
      ) {
        if (
          b1 >= -0.00001 &&
          b2 >= -0.00001 &&
          b1 + b2 <= 1.00001 &&
          z > this.depth[idx]
        ) {
          this.depth[idx] = z;
          this.colors[idx] = fill;
        }
      }
    }
  }
  private clipped(
    c: Float32Array,
    aa: number,
    bb: number,
    cc: number,
    front: number,
    back: number,
  ) {
    const input: ScreenVertex[] = [aa, bb, cc].map((i) => [
      c[i],
      c[i + 1],
      c[i + 2],
    ]);
    const out: ScreenVertex[] = [];
    for (let i = 0; i < 3; i++) {
      const a = input[i],
        b = input[(i + 1) % 3],
        insideA = a[2] >= NEAR,
        insideB = b[2] >= NEAR;
      if (insideA) out.push(a);
      if (insideA !== insideB) {
        const t = (NEAR - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
      }
    }
    for (let j = 1; j + 1 < out.length; j++) {
      const a = out[0],
        b = out[j],
        d = out[j + 1];
      this.triangle(
        a[0] / a[2],
        a[1] / a[2],
        1 / a[2],
        b[0] / b[2],
        b[1] / b[2],
        1 / b[2],
        d[0] / d[2],
        d[1] / d[2],
        1 / d[2],
        front,
        back,
      );
    }
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera, tilt: number) {
    const started = performance.now();
    this.background(camera, tilt);
    scene.updateMatrixWorld();
    this.viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    const hw = this.width * 0.5,
      hh = this.height * 0.5;
    for (const b of this.batches) {
      if (
        !b.node.visible ||
        !this.frustum.intersectsSphere(
          this.sphere.copy(b.bounds).applyMatrix4(b.node.matrixWorld),
        )
      )
        continue;
      const mat = this.mvp.multiplyMatrices(
        this.viewProjection,
        b.node.matrixWorld,
      ).elements;
      const v = b.verts,
        p = b.projected,
        c = b.clip;
      for (let i = 0; i < v.length; i += 3) {
        const x = v[i],
          y = v[i + 1],
          z = v[i + 2],
          cw = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
        c[i] = (mat[0] * x + mat[4] * y + mat[8] * z + mat[12] + cw) * hw;
        c[i + 1] = (cw - mat[1] * x - mat[5] * y - mat[9] * z - mat[13]) * hh;
        c[i + 2] = cw;
        const iw = 1 / cw;
        p[i] = c[i] * iw;
        p[i + 1] = c[i + 1] * iw;
        p[i + 2] = iw;
      }
      const indices = b.indices,
        override = b.node.userData.tint as number | undefined;
      for (let i = 0, f = 0; i < indices.length; i += 3, f++) {
        const a = indices[i] * 3,
          e = indices[i + 1] * 3,
          d = indices[i + 2] * 3;
        if (c[a + 2] < NEAR && c[e + 2] < NEAR && c[d + 2] < NEAR) continue;
        const front = override ?? b.tint[f],
          back = override ?? b.reverseTint[f];
        if (c[a + 2] < NEAR || c[e + 2] < NEAR || c[d + 2] < NEAR)
          this.clipped(c, a, e, d, front, back);
        else
          this.triangle(
            p[a],
            p[a + 1],
            p[a + 2],
            p[e],
            p[e + 1],
            p[e + 2],
            p[d],
            p[d + 1],
            p[d + 2],
            front,
            back,
          );
      }
    }
    this.drawContext.putImageData(this.buffer, 0, 0);
    this.target.drawImage(
      this.drawSurface,
      0,
      0,
      this.target.canvas.width,
      this.target.canvas.height,
    );
    const ms = performance.now() - started;
    this.slowFrames =
      ms > 34 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames >= 5 && this.quality > 0.67) {
      this.slowFrames = 0;
      this.quality = Math.max(0.65, this.quality * 0.84);
      this.resize(this.targetWidth, this.targetHeight);
      // resize reallocates buffers; retain the last visible frame until the next render
    }
  }
  dispose() {
    this.batches = [];
    this.drawSurface.width = this.drawSurface.height = 1;
    this.depth = new Float32Array(0);
    this.colors = new Uint32Array(0);
  }
}
export { rgb as packedColor };
