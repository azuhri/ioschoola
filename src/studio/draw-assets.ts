import { Paint, type Prop } from '../classroom/room-art';
import { assetInfo, footprint, type PlacedAsset } from './catalog';
import { modelFaces, type Vertex } from './models';

type PaintedFace = { v: Vertex[]; color: string; depth: number };
const cache = new Map<string, PaintedFace[]>();
function surfaces(id: string, rotation: number): PaintedFace[] {
  const key = id + ':' + rotation;
  const existing = cache.get(key);
  if (existing) return existing;
  const t = (rotation * Math.PI) / 180,
    co = Math.cos(t),
    si = Math.sin(t);
  const out: PaintedFace[] = [];
  for (const face of modelFaces(id)) {
    const v = face.v.map(
      ([x, y, z]): Vertex => [co * x - si * y, si * x + co * y, z],
    );
    const a = v[0],
      b = v[1],
      c = v[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (nx + ny + 0.87 * nz < -0.001) {
      if (id !== 'tanaman') continue;
      nx *= -1;
      ny *= -1;
      nz *= -1;
    }
    const length = Math.hypot(nx, ny, nz) || 1;
    const light =
      0.89 +
      (0.14 * nz) / length -
      (0.07 * nx) / length +
      (0.035 * ny) / length;
    const h = parseInt(face.color.slice(1), 16),
      channel = (x: number) =>
        Math.round(Math.max(0, Math.min(255, (x & 255) * light)));
    const color =
      'rgb(' +
      channel(h >> 16) +
      ',' +
      channel(h >> 8) +
      ',' +
      channel(h) +
      ')';
    const depth =
      v.reduce((d, [x, y, z]) => d + x + y + z * 0.87, 0) / v.length;
    out.push({ v, color, depth });
  }
  out.sort((a, b) => a.depth - b.depth);
  cache.set(key, out);
  return out;
}

type Sprite = {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  width: number;
  height: number;
};
const spriteCache = new Map<string, Sprite>();

// Assets rotate in quarter turns. Cache their orthographic depth buffers once so books,
// chair backs and other fine details occlude correctly even on a software-only browser.
function sprite(id: string, rotation: number): Sprite | undefined {
  if (typeof document === 'undefined') return;
  const key = id + ':' + rotation;
  const previous = spriteCache.get(key);
  if (previous) return previous;
  const faces = surfaces(id, rotation).map((f) => ({
    points: f.v.map(([x, y, z]) => [
      (x - y) * 0.94,
      (x + y) * 0.435 - z,
      x + y + 0.87 * z,
    ]),
    color: f.color.match(/\d+/g)!.map(Number),
  }));
  const points = faces.flatMap((f) => f.points);
  const left = Math.min(...points.map((v) => v[0])) - 0.2,
    top = Math.min(...points.map((v) => v[1])) - 0.2;
  const px = 10,
    w = Math.ceil((Math.max(...points.map((v) => v[0])) - left + 0.2) * px),
    h = Math.ceil((Math.max(...points.map((v) => v[1])) - top + 0.2) * px);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const pixels = ctx.createImageData(w, h),
    depth = new Float32Array(w * h).fill(-Infinity);
  for (const f of faces) {
    const projected = f.points.map(([x, y, z]) => [
      (x - left) * px,
      (y - top) * px,
      z,
    ]);
    const a = projected[0];
    for (let i = 1; i < projected.length - 1; i++) {
      const b = projected[i],
        c = projected[i + 1];
      const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))),
        maxX = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))),
        maxY = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const div = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(div) < 1e-7) continue;
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const dx = x + 0.5 - c[0],
            dy = y + 0.5 - c[1],
            u = ((b[1] - c[1]) * dx + (c[0] - b[0]) * dy) / div,
            v = ((c[1] - a[1]) * dx + (a[0] - c[0]) * dy) / div;
          const t = 1 - u - v;
          if (u < -0.00001 || v < -0.00001 || t < -0.00001) continue;
          const offset = y * w + x,
            d = u * a[2] + v * b[2] + t * c[2];
          if (d < depth[offset]) continue;
          depth[offset] = d;
          const n = offset * 4;
          pixels.data[n] = f.color[0];
          pixels.data[n + 1] = f.color[1];
          pixels.data[n + 2] = f.color[2];
          pixels.data[n + 3] = 255;
        }
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const result = { canvas, left, top, width: w / px, height: h / px };
  spriteCache.set(key, result);
  return result;
}

export function drawAsset(p: Paint, obj: PlacedAsset, shadow = true) {
  const info = assetInfo(obj.asset);
  if (!info) return;
  if (shadow && obj.asset !== 'karpet') {
    const [x, y, x2, y2] = footprint(obj);
    p.disk(
      obj.x + 0.45,
      obj.y + 0.55,
      (x2 - x) * 0.49,
      (y2 - y) * 0.52,
      0.13,
      'rgba(70,62,44,.12)',
    );
  }
  const painted = sprite(obj.asset, obj.rotation);
  if (painted) {
    const [x, y] = p.xy(obj.x, obj.y);
    p.ctx.drawImage(
      painted.canvas,
      x + painted.left * p.scale,
      y + painted.top * p.scale,
      painted.width * p.scale,
      painted.height * p.scale,
    );
    return;
  }
  for (const face of surfaces(obj.asset, obj.rotation))
    p.poly(
      face.v.map(([x, y, z]) => [x + obj.x, y + obj.y, z]),
      face.color,
    );
}
export function assetProps(objects: PlacedAsset[]): Prop[] {
  return objects
    .filter((obj) => assetInfo(obj.asset))
    .map((obj) => ({
      depth: obj.asset === 'karpet' ? -1000 : obj.x + obj.y,
      rect: obj.asset === 'karpet' ? undefined : footprint(obj),
      draw: (p: Paint) => drawAsset(p, obj),
    }))
    .sort((a, b) => a.depth - b.depth);
}
export function thumbAsset(canvas: HTMLCanvasElement, id: string) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const w = rect.width,
    h = rect.height,
    dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  const faces = surfaces(id, 0),
    xs: number[] = [],
    ys: number[] = [];
  for (const face of faces)
    for (const [x, y, z] of face.v) {
      xs.push((x - y) * 0.94);
      ys.push((x + y) * 0.435 - z);
    }
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const scale = Math.min(
    (w * 0.78) / (maxX - minX),
    (h * 0.76) / (maxY - minY),
  );
  const p = new Paint(
    ctx,
    scale,
    w / 2 - (maxX + minX) * 0.5 * scale,
    h / 2 - (maxY + minY) * 0.5 * scale,
  );
  drawAsset(p, { id: 'sample', asset: id, x: 0, y: 0, rotation: 0 }, false);
}
export function hitAsset(p: Paint, obj: PlacedAsset, sx: number, sy: number) {
  return surfaces(obj.asset, obj.rotation).some((face) => {
    const points = face.v.map(([x, y, z]) => p.xy(x + obj.x, y + obj.y, z));
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [x1, y1] = points[i],
        [x2, y2] = points[j];
      if (y1 > sy !== y2 > sy && sx < ((x2 - x1) * (sy - y1)) / (y2 - y1) + x1)
        inside = !inside;
    }
    return inside;
  });
}

export function markerPosition(p: Paint, obj: PlacedAsset) {
  const height = assetInfo(obj.asset)?.h ?? 4;
  const [x, y] = p.xy(obj.x, obj.y, height + 0.3);
  return { x, y: y - 7.5 };
}
export function markers(
  p: Paint,
  objects: PlacedAsset[],
  colors: { fill: string; ink: string },
) {
  const c = p.ctx;
  c.save();
  for (const item of objects) {
    if (!item.interaction) continue;
    const { x, y } = markerPosition(p, item);
    c.beginPath();
    c.moveTo(x - 2.8, y + 4.5);
    c.lineTo(x, y + 8.7);
    c.lineTo(x + 2.8, y + 4.5);
    c.closePath();
    c.fillStyle = colors.ink;
    c.fill();
    c.beginPath();
    c.arc(x, y, 6.3, 0, Math.PI * 2);
    c.fillStyle = colors.fill;
    c.fill();
    c.lineWidth = 1.3;
    c.strokeStyle = colors.ink;
    c.stroke();
    c.lineWidth = 1.05;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    if (item.interaction.kind === 'note') {
      c.moveTo(x, y - 0.3);
      c.lineTo(x, y + 2.7);
      c.stroke();
      c.beginPath();
      c.arc(x, y - 2.4, 0.65, 0, Math.PI * 2);
      c.fillStyle = colors.ink;
      c.fill();
    } else {
      c.moveTo(x - 3, y - 2.4);
      c.quadraticCurveTo(x - 1.8, y - 2.7, x, y - 1.6);
      c.quadraticCurveTo(x + 1.8, y - 2.7, x + 3, y - 2.4);
      c.lineTo(x + 3, y + 1.8);
      c.quadraticCurveTo(x + 1.8, y + 1.4, x, y + 2.5);
      c.quadraticCurveTo(x - 1.8, y + 1.4, x - 3, y + 1.8);
      c.closePath();
      c.moveTo(x, y - 1.5);
      c.lineTo(x, y + 2.2);
      c.stroke();
    }
  }
  c.restore();
}
export function hitMarker(p: Paint, item: PlacedAsset, x: number, y: number) {
  if (!item.interaction) return false;
  const pos = markerPosition(p, item);
  return Math.hypot(x - pos.x, y - pos.y) <= 9;
}
