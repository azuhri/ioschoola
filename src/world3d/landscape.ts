import * as T from 'three';
import { Sculpture, randomFrom, type XYZ, pi } from './sculpt';

export const TREE_POSITIONS: [number, number, number, 'pine' | 'round'][] = [
  [-5.1, -2.7, 2.85, 'pine'],
  [-4, -4.7, 2.3, 'pine'],
  [-2.5, -5.1, 2.9, 'pine'],
  [2.5, -4.8, 3.3, 'pine'],
  [3.8, -3.9, 2.55, 'pine'],
  [5.45, -2.0, 2.75, 'round'],
  [-4.55, 0.1, 1.95, 'round'],
  [4.9, 3.32, 1.65, 'round'],
  [-2.7, 4.65, 1.5, 'pine'],
  [-15.95, 2.15, 2.9, 'pine'],
  [-14.65, 0.9, 2.4, 'pine'],
  [-11.25, 1.05, 1.75, 'round'],
  [-15.28, 5.9, 1.55, 'round'],
  [14.65, -0.57, 3.0, 'pine'],
  [15.95, 1.45, 2.5, 'pine'],
  [15.89, 4.15, 2.15, 'round'],
  [11.25, -0.44, 1.6, 'pine'],
];

function evergreen(
  s: Sculpture,
  x: number,
  z: number,
  h: number,
  shade: number,
  floor = 0,
) {
  const greens = [
    ['#547c65', '#709571', '#93ad76'],
    ['#4b796d', '#6c9983', '#93af87'],
    ['#729670', '#8fa77a', '#a4b781'],
  ][shade % 3];
  s.cyl([x, floor + h * 0.17, z], 0.08 * h, 0.095 * h, h * 0.34, '#957658', 7);
  for (let j = 0; j < 3; j++) {
    const tier = (0.72 - 0.11 * j) * h;
    s.cyl(
      [x, floor + h * (0.5 + 0.185 * j), z],
      0,
      h * (0.27 - 0.049 * j),
      tier,
      greens[j],
      7,
      [0, j * 0.31 + shade, 0],
    );
  }
}
function broadleaf(
  s: Sculpture,
  x: number,
  z: number,
  h: number,
  shade: number,
) {
  const green = ['#91aa72', '#88a779', '#a2b972'][shade % 3];
  s.cyl([x, h * 0.3, z], h * 0.043, h * 0.067, h * 0.6, '#9b7b5b', 7);
  s.beam(
    [x, h * 0.39, z],
    [x - h * 0.22, h * 0.64, z + 0.05],
    h * 0.037,
    '#9b7b5b',
    6,
  );
  s.beam(
    [x, h * 0.47, z],
    [x + h * 0.2, h * 0.73, z - 0.09],
    h * 0.034,
    '#9b7b5b',
    6,
  );
  s.ellipsoid(
    [x - h * 0.17, h * 0.69, z],
    [h * 0.29, h * 0.3, h * 0.26],
    green,
    true,
    [0.2, 0.8, 0.12],
  );
  s.ellipsoid(
    [x + h * 0.14, h * 0.82, z - h * 0.06],
    [h * 0.3, h * 0.33, h * 0.27],
    green,
    true,
    [0.45, 0.3, 0.16],
  );
  s.ellipsoid(
    [x + h * 0.04, h * 0.7, z + h * 0.14],
    [h * 0.27, h * 0.29, h * 0.27],
    '#a2b979',
    true,
    [0.1, 0.1, 0.54],
  );
}
function island(
  s: Sculpture,
  x: number,
  z: number,
  rx: number,
  rz: number,
  seed: number,
  top = 0,
) {
  const rand = randomFrom(seed),
    sides = 18;
  const rings: XYZ[][] = [[], [], [], [], []];
  for (let i = 0; i < sides; i++) {
    const a = (i * 2 * pi) / sides + (0.15 + rand() * 0.15) / sides;
    const jitter = 0.998 + rand() * 0.062;
    const c = Math.cos(a) * rx * jitter,
      d = Math.sin(a) * rz * jitter;
    rings[0].push([x + c * 0.99, top - 0.018, z + d * 0.99]);
    rings[1].push([x + c * 1.015, top - 0.18 - rand() * 0.11, z + d * 1.015]);
    rings[2].push([x + c * 0.985, top - 0.34 - rand() * 0.14, z + d * 0.985]);
    rings[3].push([x + c * 1.015, top - 0.85 - rand() * 0.16, z + d * 1.015]);
    rings[4].push([x + c * 1.09, top - 1.13, z + d * 1.09]);
  }
  const grass = ['#bfd59c', '#bdd39a', '#bfd49d'];
  const tones = [
    ['#a4b77f', '#a5b980', '#a2b780'],
    ['#cebd8d', '#d6c496', '#cfc292'],
    ['#c29c76', '#b8926f', '#c5a47e'],
    ['#e2c8a0', '#debd94', '#e9cea2'],
  ];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    s.tri([x, top - 0.018, z], rings[0][j], rings[0][i], grass[i % 3]);
    for (let k = 0; k < 4; k++) {
      const [a, b, c, d] = [
        rings[k][i],
        rings[k][j],
        rings[k + 1][j],
        rings[k + 1][i],
      ];
      s.tri(a, b, d, tones[k][i % 3]);
      s.tri(b, c, d, tones[k][(i + 1) % 3]);
    }
    // Cream foam along the island's outer edge.
    const pt = rings[4][i],
      next = rings[4][j],
      k = 0.82;
    s.beam(
      [pt[0], -1.055, pt[2]],
      [(1 - k) * pt[0] + k * next[0], -1.055, (1 - k) * pt[2] + k * next[2]],
      0.033,
      '#e0edda',
      6,
    );
  }
}
function patch(
  s: Sculpture,
  x: number,
  z: number,
  w: number,
  d: number,
  col: string,
  rot = 0,
  height = 0.026,
) {
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (pi * 2 * i) / N,
      b = (pi * 2 * (i + 1)) / N;
    const edge = (k: number): XYZ => [
      x + Math.cos(k) * w * Math.cos(rot) - Math.sin(k) * d * Math.sin(rot),
      height,
      z + Math.cos(k) * w * Math.sin(rot) + Math.sin(k) * d * Math.cos(rot),
    ];
    s.tri([x, height, z], edge(b), edge(a), col);
  }
}
function trail(
  s: Sculpture,
  a: [number, number],
  b: [number, number],
  width: number,
) {
  const p = new T.Vector2(...a),
    q = new T.Vector2(...b),
    d = q.clone().sub(p).normalize(),
    n = new T.Vector2(-d.y, d.x).multiplyScalar(width * 0.5);
  const t = (v: T.Vector2, sign: number): XYZ => [
    v.x + sign * n.x,
    0.029,
    v.y + sign * n.y,
  ];
  s.quad(t(p, 1), t(q, 1), t(q, -1), t(p, -1), '#e9d5a9');
  patch(s, a[0], a[1], width * 0.5, width * 0.5, '#e9d5a9', 0, 0.029);
  patch(s, b[0], b[1], width * 0.5, width * 0.5, '#e9d5a9', 0, 0.029);
}
function bridge(
  s: Sculpture,
  a: [number, number],
  b: [number, number],
  width: number,
) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz),
    angle = Math.atan2(dx, dz);
  const c = Math.cos(angle),
    si = Math.sin(angle);
  const at = (v: number, lateral: number, y: number): XYZ => [
    a[0] + dx * v + c * lateral,
    y,
    a[1] + dz * v - si * lateral,
  ];
  const boards = Math.ceil(length / 0.33);
  for (const side of [-1, 1])
    s.beam(
      at(0, side * width * 0.37, -0.17),
      at(1, side * width * 0.37, -0.17),
      0.12,
      '#937954',
      6,
    );
  for (let j = 0; j < boards; j++) {
    const v = (j + 0.5) / boards;
    s.box(
      at(v, 0, 0.017),
      [width + 0.075, 0.16, length / boards - 0.025],
      ['#cc9e69', '#d3ad78', '#c49767', '#ccaa75'][j % 4],
      [0, angle, 0],
    );
  }
  for (const side of [-1, 1]) {
    const posts = 4;
    for (let j = 0; j <= posts; j++) {
      const rate = 0.015 + (j / posts) * 0.97,
        ap = at(rate, side * width * 0.5, 0.4);
      s.cyl(ap, 0.069, 0.09, 0.85, '#9d7950', 7);
      s.cyl([ap[0], 0.82, ap[2]], 0.082, 0.081, 0.07, '#b39764', 7);
      if (j < posts)
        for (const y of [0.69, 0.41]) {
          const v2 = 0.015 + ((j + 1) / posts) * 0.97,
            mid = (rate + v2) * 0.5;
          s.beam(
            at(rate, side * width * 0.5, y),
            at(mid, side * (width * 0.5 + 0.013), y - 0.085),
            0.034,
            '#b09a6e',
            5,
          );
          s.beam(
            at(mid, side * (width * 0.5 + 0.013), y - 0.085),
            at(v2, side * width * 0.5, y),
            0.034,
            '#b09a6e',
            5,
          );
        }
    }
  }
}
function bench(s: Sculpture, x: number, z: number) {
  for (const dx of [-0.49, 0.49]) {
    s.box([x + dx, 0.24, z], [0.1, 0.45, 0.41], '#67796b');
    s.box([x + dx, 0.47, z - 0.19], [0.08, 0.74, 0.08], '#67796b');
  }
  for (const dz of [-0.13, 0.1])
    s.box([x, 0.48, z + dz], [1.29, 0.09, 0.19], '#bb9467');
  for (const y of [0.7, 0.88])
    s.box([x, y, z - 0.22], [1.29, 0.14, 0.08], '#c69d6d');
}
function planter(s: Sculpture, x: number, z: number) {
  s.box([x, 0.14, z], [1.1, 0.28, 0.47], '#b58d65');
  s.box([x, 0.295, z], [1.15, 0.08, 0.51], '#d2aa76');
  for (let j = 0; j < 5; j++) {
    const bx = x - 0.4 + j * 0.21,
      by = 0.5 + (j % 2) * 0.13,
      bz = z + (j % 2) * 0.09 - 0.04;
    s.ellipsoid([bx, 0.38, bz], [0.12, 0.12, 0.12], '#76a171', true);
    s.beam([bx, 0.34, bz], [bx, by, bz], 0.017, '#5e916b', 5);
    s.ellipsoid(
      [bx, by, bz],
      [0.073, 0.052, 0.08],
      j % 2 ? '#edbe73' : '#db8769',
      true,
    );
  }
}
function lamp(s: Sculpture, x: number, z: number) {
  s.cyl([x, 0.64, z], 0.055, 0.082, 1.24, '#6b7f6e', 7);
  s.cyl([x, 1.34, z], 0.125, 0.09, 0.26, '#f8d79a', 5);
  s.cyl([x, 1.5, z], 0, 0.18, 0.16, '#58776c', 5);
  s.cyl([x, 1.2, z], 0.12, 0.09, 0.08, '#58776c', 5);
}
export function land(material: T.Material) {
  const s = new Sculpture();
  const rand = randomFrom(1422);
  island(s, 0, 0, 7.6, 6.2, 10);
  island(s, -13, 3.8, 4.7, 4.3, 11);
  island(s, 13, 2.5, 4.7, 4.5, 12);
  // Smaller offshore landforms frame the playable campus.
  island(s, -15, -11, 1.65, 1.28, 43, -0.46);
  evergreen(s, -15, -11, 1.36, 2, -0.46);
  island(s, 8, -15, 2.78, 1.44, 24, -0.38);
  evergreen(s, 7.3, -15.1, 2.25, 1, -0.38);
  evergreen(s, 8.8, -15.1, 1.55, 2, -0.38);
  island(s, 22, -9, 1.15, 0.79, 25, -0.46);
  for (const [cx, cz, rx, rz] of [
    [0, 0, 7.6, 6.2],
    [-13, 3.8, 4.7, 4.3],
    [13, 2.5, 4.7, 4.5],
  ]) {
    for (let i = 0; i < 24; i++) {
      const a = (i * 2 * pi) / 24 + rand() * 0.09,
        ratio = 0.82 + rand() * 0.1,
        xx = cx + rx * ratio * Math.cos(a),
        zz = cz + rz * ratio * Math.sin(a);
      if (Math.abs(zz - 1.4) < 1.4 && Math.abs(xx) > 4 && Math.abs(xx) < 11)
        continue;
      patch(
        s,
        xx,
        zz,
        0.24 + rand() * 0.37,
        0.14 + rand() * 0.3,
        i % 4 ? '#aec78a' : '#ccda9c',
        a,
        0.005,
      );
      if (i % 3 === 0)
        s.ellipsoid(
          [xx, 0.12, zz],
          [0.38, 0.25, 0.24],
          i % 2 ? '#a4af91' : '#c0bea0',
          true,
          [0, a, 0],
        );
      else if (i % 2 === 0) {
        for (let j = 0; j < 3; j++) {
          const x = xx + j * 0.11,
            z = zz + Math.sin(j * 2) * 0.07;
          s.tri(
            [x - 0.035, 0.015, z],
            [x + 0.05, 0.015, z],
            [x + 0.08, 0.14 + j * 0.035, z - 0.02],
            '#8eae75',
          );
        }
      }
    }
  }
  patch(s, 0, 2.45, 2.42, 1.46, '#e8d3a6', 0, 0.022);
  trail(s, [-5.6, 1.4], [-2.8, 2.5], 1.2);
  trail(s, [-2.8, 2.5], [0, 2.48], 1.25);
  trail(s, [0, 2.48], [3.25, 1.83], 1.25);
  trail(s, [3.25, 1.83], [5.7, 1], 1.21);
  trail(s, [0, 2.48], [0, 1.12], 1.27);
  trail(s, [-10.4, 3], [-11.55, 4.64], 1.12);
  trail(s, [-11.55, 4.64], [-13, 4.82], 1.14);
  trail(s, [10.1, 2.2], [11.27, 3.99], 1.08);
  trail(s, [11.27, 3.99], [13, 4.1], 1.12);
  bridge(s, [-5.6, 1.4], [-10.4, 3], 2.1);
  bridge(s, [5.7, 1], [10.1, 2.2], 2.1);
  for (const [i, t] of TREE_POSITIONS.entries())
    (t[3] === 'pine' ? evergreen : broadleaf)(s, t[0], t[1], t[2], i);
  bench(s, -3.42, 0.55);
  bench(s, 3.49, -0.11);
  planter(s, -1.6, 0.6);
  planter(s, 1.56, 0.6);
  lamp(s, -4.66, 1.96);
  lamp(s, 4.58, 1.82);
  lamp(s, -11.33, 4.05);
  lamp(s, 11.24, 3.18);
  // A small landing stage, a moored boat, and reeds at the quieter edge.
  for (const xx of [-2.45, -0.87])
    for (const z of [5.75, 7.08])
      s.cyl([xx, -0.64, z], 0.08, 0.11, 1.45, '#877151', 7);
  for (let j = 0; j < 7; j++)
    s.box(
      [-1.67, 0.025, 5.76 + j * 0.23],
      [1.82, 0.13, 0.2],
      j % 2 ? '#b99869' : '#c7a674',
    );
  const bx = -3.44,
    bz = 7.23;
  for (const side of [-1, 1]) {
    s.tri(
      [bx, -0.7, bz - 1.09],
      [bx + side * 0.48, -0.62, bz],
      [bx, -1.0, bz],
      '#a17450',
    );
    s.tri(
      [bx + side * 0.48, -0.62, bz],
      [bx, -0.66, bz + 1.04],
      [bx, -1.0, bz],
      '#a17450',
    );
    s.beam(
      [bx, -0.7, bz - 1.09],
      [bx + side * 0.48, -0.62, bz],
      0.055,
      '#e4c394',
    );
    s.beam(
      [bx + side * 0.48, -0.62, bz],
      [bx, -0.66, bz + 1.04],
      0.055,
      '#e4c394',
    );
  }
  s.box([bx, -0.69, bz], [0.81, 0.065, 0.25], '#c49b6c');
  return s.mesh(material);
}
