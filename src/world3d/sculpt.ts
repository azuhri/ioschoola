import * as T from 'three';

export type XYZ = [number, number, number];
const origin = new T.Vector3();
const axisY = new T.Vector3(0, 1, 0);
const identity = new T.Quaternion();
const cube = new T.BoxGeometry(1, 1, 1);
const sphere = new T.SphereGeometry(1, 14, 10);
const leaf = new T.IcosahedronGeometry(1, 0);
const geometryCache = new Map<string, T.BufferGeometry>();
const colors = new Map<string, T.Color>();

function cached(key: string, factory: () => T.BufferGeometry) {
  if (!geometryCache.has(key)) geometryCache.set(key, factory());
  return geometryCache.get(key)!;
}
function linear(hex: string) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
  return colors.get(hex)!;
}
export const pi = Math.PI;

/** Bake coloured low-poly parts into one static draw call per pickable object. */
export class Sculpture {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  readonly offset: T.Vector3;
  private position = new T.Vector3();
  private normal = new T.Vector3();
  private matrix = new T.Matrix4();
  private normalMatrix = new T.Matrix3();
  constructor(offset: XYZ = [0, 0, 0]) {
    this.offset = new T.Vector3(...offset);
  }
  private vertex(p: T.Vector3, n: T.Vector3, color: T.Color) {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colors.push(color.r, color.g, color.b);
  }
  part(
    source: T.BufferGeometry,
    at: XYZ,
    scale: XYZ,
    hex: string,
    q = identity,
  ) {
    this.matrix.compose(
      new T.Vector3(...at).add(this.offset),
      q,
      new T.Vector3(...scale),
    );
    this.normalMatrix.getNormalMatrix(this.matrix);
    const pos = source.getAttribute('position');
    const normals = source.getAttribute('normal');
    const index = source.index;
    const color = linear(hex);
    for (let i = 0, count = index?.count ?? pos.count; i < count; i++) {
      const j = index?.getX(i) ?? i;
      this.position.fromBufferAttribute(pos, j).applyMatrix4(this.matrix);
      this.normal
        .fromBufferAttribute(normals, j)
        .applyNormalMatrix(this.normalMatrix);
      this.vertex(this.position, this.normal, color);
    }
  }
  box(at: XYZ, size: XYZ, color: string, rot: XYZ = [0, 0, 0]) {
    this.part(
      cube,
      at,
      size,
      color,
      new T.Quaternion().setFromEuler(new T.Euler(...rot)),
    );
  }
  cyl(
    at: XYZ,
    top: number,
    bottom: number,
    height: number,
    color: string,
    segments = 10,
    rot: XYZ = [0, 0, 0],
  ) {
    const geometry = cached(
      'c:' + top + ':' + bottom + ':' + segments,
      () => new T.CylinderGeometry(top, bottom, 1, segments),
    );
    this.part(
      geometry,
      at,
      [1, height, 1],
      color,
      new T.Quaternion().setFromEuler(new T.Euler(...rot)),
    );
  }
  ellipsoid(
    at: XYZ,
    size: XYZ,
    color: string,
    angular = false,
    rot: XYZ = [0, 0, 0],
  ) {
    this.part(
      angular ? leaf : sphere,
      at,
      size,
      color,
      new T.Quaternion().setFromEuler(new T.Euler(...rot)),
    );
  }
  beam(a: XYZ, b: XYZ, r: number, color: string, segments = 6) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      axis = to.clone().sub(from);
    const midpoint = from.add(to).multiplyScalar(0.5).toArray() as XYZ;
    const geo = cached(
      'rod' + segments,
      () => new T.CylinderGeometry(1, 1, 1, segments),
    );
    this.part(
      geo,
      midpoint,
      [r, axis.length(), r],
      color,
      new T.Quaternion().setFromUnitVectors(axisY, axis.normalize()),
    );
  }
  tri(a: XYZ, b: XYZ, c: XYZ, color: string) {
    const va = new T.Vector3(...a),
      vb = new T.Vector3(...b),
      vc = new T.Vector3(...c);
    const n = vb.clone().sub(va).cross(vc.clone().sub(va)).normalize();
    const tint = linear(color);
    for (const point of [va, vb, vc])
      this.vertex(point.add(this.offset), n, tint);
  }
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, col: string) {
    this.tri(a, b, c, col);
    this.tri(a, c, d, col);
  }
  mesh(material: T.Material) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      'normal',
      new T.Float32BufferAttribute(this.normals, 3),
    );
    geometry.setAttribute(
      'color',
      new T.Float32BufferAttribute(this.colors, 3),
    );
    geometry.computeBoundingSphere();
    const result = new T.Mesh(geometry, material);
    result.castShadow = true;
    result.receiveShadow = true;
    return result;
  }
}

export function ringGeometry(inner: number, outer: number, segments = 64) {
  return new T.RingGeometry(inner, outer, segments).rotateX(-pi / 2);
}
export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
