import * as T from 'three';
import { pi, Sculpture, type XYZ } from './sculpt';

const C = {
  stone: '#c5b799',
  white: '#fff0ca',
  plaster: '#f2ddae',
  wood: '#805845',
  trim: '#fff1ce',
  roof: '#bb5540',
  tile: '#d86b43',
  teal: '#476e6c',
  glass: '#91bfc0',
  shadow: '#3f5860',
};
function windowFront(
  s: Sculpture,
  x: number,
  y: number,
  z: number,
  w = 0.78,
  h = 0.96,
) {
  s.box([x, y, z], [w + 0.15, h + 0.16, 0.14], C.trim);
  s.box([x, y, z + 0.08], [w, h, 0.08], C.shadow);
  s.box([x, y + 0.01, z + 0.13], [w * 0.83, h * 0.87, 0.027], C.glass);
  s.box([x, y, z + 0.16], [0.052, h, 0.035], C.trim);
  s.box([x, y + 0.12, z + 0.16], [w, 0.052, 0.035], C.trim);
  s.box([x, y - h / 2 - 0.085, z + 0.09], [w + 0.26, 0.105, 0.25], '#b58f6e');
}
function windowSide(s: Sculpture, x: number, y: number, z: number) {
  const direction = Math.sign(x);
  s.box([x, y, z], [0.105, 1.08, 0.8], C.trim);
  s.box([x + direction * 0.069, y, z], [0.052, 0.91, 0.65], C.glass);
  s.box([x + direction * 0.1, y, z], [0.026, 0.94, 0.043], C.trim);
  s.box([x + direction * 0.1, y + 0.09, z], [0.026, 0.048, 0.65], C.trim);
}
function pennant(
  s: Sculpture,
  x: number,
  y: number,
  z: number,
  color: string,
  scale = 1,
) {
  s.cyl(
    [x, y + scale * 0.7, z],
    0.025 * scale,
    0.042 * scale,
    1.4 * scale,
    '#795846',
    8,
  );
  s.ellipsoid(
    [x, y + scale * 1.46, z],
    [0.063 * scale, 0.063 * scale, 0.063 * scale],
    '#edc570',
  );
  s.tri(
    [x, y + 1.38 * scale, z],
    [x + 0.67 * scale, y + 1.16 * scale, z + 0.07],
    [x, y + 0.98 * scale, z],
    color,
  );
}
function step(s: Sculpture, x: number, z: number, w: number) {
  s.box([x, 0.068, z + 0.38], [w + 0.38, 0.136, 0.72], '#e2c9a5');
  s.box([x, 0.135, z + 0.16], [w + 0.19, 0.265, 0.62], '#d9bd93');
}
export function school(material: T.Material, x: number, z: number) {
  const s = new Sculpture([x, 0, z]);
  s.box([0, 0.18, 0], [5.6, 0.36, 3.87], '#af9d82');
  s.box([0, 0.35, 0], [5.61, 0.13, 3.84], '#e1c6a3');
  s.box([0, 1.58, 0], [5.35, 2.44, 3.55], C.plaster);
  s.box([0, 2.54, 0], [5.42, 0.1, 3.63], C.trim);
  for (const xx of [-2.63, 2.63])
    for (const zz of [-1.75, 1.75])
      s.box([xx, 1.57, zz], [0.16, 2.39, 0.16], '#ceac82');
  for (const wx of [-1.94, -1.13, 1.13, 1.94])
    windowFront(s, wx, 1.56, 1.79, 0.52, 0.91);
  for (const wx of [-2.69, 2.69])
    for (const wz of [-0.87, 0.72]) windowSide(s, wx, 1.53, wz);
  // Terracotta ridge runs along the front façade. Separate roof planes make both slopes visible while orbiting.
  const halfX = 2.99,
    halfZ = 2.16,
    eave = 2.69,
    peak = 4.06;
  for (const sign of [-1, 1]) {
    s.quad(
      [-halfX, eave, sign * halfZ],
      [halfX, eave, sign * halfZ],
      [halfX, peak, 0],
      [-halfX, peak, 0],
      sign === 1 ? C.tile : '#bc5942',
    );
    s.box([0, eave - 0.035, sign * halfZ], [halfX * 2, 0.13, 0.14], '#9c4937');
    for (let i = 1; i <= 6; i++) {
      const k = i / 7;
      s.beam(
        [-halfX, eave + (peak - eave) * k + 0.025, sign * halfZ * (1 - k)],
        [halfX, eave + (peak - eave) * k + 0.025, sign * halfZ * (1 - k)],
        0.025,
        '#be593b',
        6,
      );
    }
    for (let col = -5; col <= 5; col++) {
      const xx = col * 0.49;
      for (let row = 0; row < 5; row++) {
        const k = (row + 0.1) / 6.2,
          k2 = (row + 0.7) / 6.2;
        s.beam(
          [
            xx + (row % 2) * 0.19,
            eave + (peak - eave) * k + 0.015,
            sign * halfZ * (1 - k),
          ],
          [
            xx + (row % 2) * 0.19,
            eave + (peak - eave) * k2 + 0.015,
            sign * halfZ * (1 - k2),
          ],
          0.018,
          '#df8054',
          4,
        );
      }
    }
    for (const edge of [-halfX, halfX])
      s.beam([edge, eave, sign * halfZ], [edge, peak, 0], 0.083, '#a8523c', 6);
  }
  s.beam([-3.02, peak + 0.04, 0], [3.02, peak + 0.04, 0], 0.105, '#d9734b', 8);
  for (const wallX of [-2.67, 2.67])
    s.tri([wallX, 2.77, -1.8], [wallX, 2.77, 1.8], [wallX, 3.94, 0], C.plaster);
  for (const xx of [-1.9, -0.95, 0.95, 1.9]) {
    s.box([xx, 1.53, -1.79], [0.75, 0.98, 0.1], C.trim);
    s.box([xx, 1.53, -1.865], [0.62, 0.84, 0.06], C.glass);
    s.box([xx, 1.54, -1.904], [0.05, 0.84, 0.025], C.trim);
    s.box([xx, 1.61, -1.904], [0.63, 0.05, 0.025], C.trim);
  }
  // Door canopy with a timber truss, slate sign, and brass handle.
  s.box([0, 1.08, 1.81], [1.18, 1.72, 0.15], C.trim);
  s.box([0, 1.07, 1.92], [0.91, 1.58, 0.09], '#426257');
  s.box([0, 1.38, 1.976], [0.58, 0.39, 0.027], '#92b7aa');
  s.ellipsoid([0.31, 0.9, 1.995], [0.048, 0.048, 0.038], '#eac274');
  for (const dx of [-0.68, 0.68])
    s.box([dx, 1.22, 2.1], [0.1, 1.82, 0.1], C.wood);
  s.box([0, 2.13, 1.99], [1.6, 0.13, 0.81], '#a6543e', [0.16, 0, 0]);
  s.box([0, 2.2, 2.19], [1.51, 0.14, 0.11], C.trim);
  step(s, 0, 2.06, 1.37);
  // Bell tower and genuinely three-dimensional school clock.
  s.box([-0.82, 3.94, -0.22], [1.22, 1.12, 1.05], '#f4e5c4');
  s.box([-0.82, 4.5, -0.22], [1.35, 0.13, 1.18], C.trim);
  s.cyl([-0.82, 4.88, -0.22], 0, 1.0, 0.67, '#518276', 4, [0, Math.PI / 4, 0]);
  s.cyl([-0.82, 4.07, 0.34], 0.303, 0.303, 0.06, '#835d41', 24, [pi / 2, 0, 0]);
  s.cyl([-0.82, 4.07, 0.38], 0.252, 0.252, 0.035, '#fff5dc', 24, [
    pi / 2,
    0,
    0,
  ]);
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    s.ellipsoid(
      [-0.82 + 0.21 * Math.sin(a), 4.07 + 0.21 * Math.cos(a), 0.414],
      [0.016, 0.016, 0.012],
      '#815b45',
      true,
    );
  }
  s.beam([-0.82, 4.07, 0.422], [-0.82, 4.23, 0.422], 0.018, C.wood);
  s.beam([-0.82, 4.07, 0.423], [-0.7, 4.025, 0.423], 0.018, C.wood);
  pennant(s, -0.82, 5.18, -0.22, '#e77c43', 0.72);
  // Small brick chimney keeps the roof legible from the opposite shore.
  s.box([1.7, 3.7, -0.7], [0.42, 1.28, 0.43], '#b77e63');
  s.box([1.7, 4.35, -0.7], [0.57, 0.17, 0.55], '#a2644f');
  return s.mesh(material);
}

export function observatory(material: T.Material, x: number, z: number) {
  const s = new Sculpture([x, 0, z]);
  const base = '#e4d8b7',
    tealMetal = '#598999',
    rib = '#4c7788';
  s.cyl([0, 0.19, 0], 2.08, 2.18, 0.38, C.stone, 16);
  s.cyl([0, 1.14, 0], 1.95, 1.98, 1.58, base, 16);
  s.cyl([0, 0.51, 0], 2.01, 2.01, 0.18, '#b9b599', 16);
  s.cyl([0, 1.98, 0], 2.07, 1.99, 0.18, '#7eaba9', 16);
  s.cyl([0, 2.13, 0], 2.06, 2.06, 0.16, rib, 16);
  const radius = 2.02;
  // Faceted curved roof, separating seams and a visible observation slit.
  const originY = 2.19,
    sectors = 20,
    tiers = 5;
  const colors = ['#88b8c4', '#7caebd', '#76a9b7', '#8ebec8'];
  function hemi(a: number, k: number): XYZ {
    const phi = ((pi / 2) * k) / tiers;
    return [
      Math.sin(a) * Math.cos(phi) * radius,
      originY + Math.sin(phi) * 1.68,
      Math.cos(a) * Math.cos(phi) * radius,
    ];
  }
  for (let j = 0; j < sectors; j++) {
    const a = (j * 2 * pi) / sectors,
      b = ((j + 1) * 2 * pi) / sectors;
    for (let k = 0; k < tiers; k++) {
      s.quad(
        hemi(a, k),
        hemi(b, k),
        hemi(b, k + 1),
        hemi(a, k + 1),
        j === 1 ? '#426d7b' : colors[j % 4],
      );
      if (j % 2 === 0 || j === 1)
        s.beam(hemi(a, k), hemi(a, k + 1), 0.026, rib, 5);
    }
  }
  for (let j = 0; j < 8; j++) {
    if (j === 0) continue;
    const ang = (j * pi) / 4,
      vx = Math.sin(ang),
      vz = Math.cos(ang),
      wx = 1.96 * vx,
      wz = 1.96 * vz;
    s.box([wx, 1.28, wz], [0.51, 0.72, 0.095], C.trim, [0, ang, 0]);
    s.box(
      [wx + vx * 0.066, 1.29, wz + vz * 0.066],
      [0.36, 0.54, 0.06],
      '#50757a',
      [0, ang, 0],
    );
    s.box(
      [wx + vx * 0.105, 1.31, wz + vz * 0.105],
      [0.34, 0.045, 0.03],
      '#c4d9cb',
      [0, ang, 0],
    );
  }
  s.box([0, 0.96, 1.9], [1.12, 1.52, 0.22], C.trim);
  s.box([0, 0.94, 2.049], [0.83, 1.38, 0.09], '#476c71');
  s.box([0, 1.27, 2.105], [0.53, 0.41, 0.025], '#96b8ba');
  step(s, 0, 2.06, 1.13);
  // Brass telescope projects through the dome slit.
  s.beam([0.37, 3.43, 0.85], [1.28, 4.18, 1.42], 0.18, '#536c75', 12);
  s.beam([1.12, 4.06, 1.31], [1.35, 4.25, 1.46], 0.235, '#c7a96d', 12);
  s.beam([1.33, 4.24, 1.45], [1.38, 4.28, 1.48], 0.178, '#719ca8', 12);
  s.beam([0.67, 3.9, 0.99], [1.01, 4.18, 1.18], 0.055, '#bda06d', 8);
  return s.mesh(material);
}

export function camp(material: T.Material, x: number, z: number) {
  const s = new Sculpture([x, 0, z]);
  s.box([0, 0.16, 0], [3.58, 0.29, 2.85], '#a98866');
  for (let i = 0; i < 10; i++)
    s.box([-1.54 + i * 0.343, 0.32, 0], [0.328, 0.055, 2.83], '#d7ba89');
  for (const dx of [-1.31, 1.31])
    for (const zz of [-0.99, 1.01])
      s.cyl([dx, 1.37, zz], 0.084, 0.1, 2.14, '#8c6549', 8);
  for (const dx of [-1.31, 1.31])
    s.beam([dx, 2.34, -1.04], [dx, 2.34, 1.06], 0.095, '#8c6549', 6);
  const backZ = -1.43,
    frontZ = 1.52,
    roofWidth = 1.9;
  for (let i = 0; i < 7; i++) {
    const left = -roofWidth + (2 * roofWidth * i) / 7,
      right = left + (2 * roofWidth) / 7;
    const orange = i % 2 === 0 ? '#e2984f' : '#f5d994';
    for (const [edge, edgeY] of [
      [backZ, 2.41],
      [frontZ, 2.41],
    ]) {
      s.quad(
        [left, 3.24, -0.12],
        [right, 3.24, -0.12],
        [right, edgeY, edge],
        [left, edgeY, edge],
        orange,
      );
      s.quad(
        [left, edgeY, edge],
        [right, edgeY, edge],
        [right, 2.24, edge + 0.014],
        [left, 2.24, edge + 0.014],
        orange,
      );
      s.tri(
        [left, 2.245, edge + 0.012],
        [right, 2.245, edge + 0.012],
        [(left + right) / 2, 2.14, edge + 0.018],
        orange,
      );
    }
  }
  s.box([0, 1.41, -1.12], [2.74, 1.99, 0.1], '#bca87b');
  s.box([0, 1.58, -1.05], [1.46, 0.81, 0.12], '#567568');
  for (let i = 0; i < 3; i++)
    s.box(
      [-0.23, 1.79 - 0.17 * i, -0.975],
      [0.64 - 0.09 * i, 0.036, 0.01],
      '#dddfbd',
    );
  s.box([0.46, 1.57, -0.96], [0.33, 0.48, 0.018], '#edd9a3', [0, 0, -0.06]);
  s.box([0, 0.93, 0.38], [2.3, 0.15, 0.72], '#8b6248');
  s.box([0, 0.64, 0.38], [2.09, 0.51, 0.55], '#c89a67');
  s.box([-0.35, 1.06, 0.46], [0.6, 0.075, 0.38], '#f3e8c8', [0, 0.13, 0]);
  s.box([-0.31, 1.1, 0.47], [0.035, 0.018, 0.33], '#c2ac8b', [0, 0.13, 0]);
  s.cyl([0.71, 1.15, 0.32], 0.13, 0.1, 0.22, '#5d8c81', 10);
  s.beam([0.68, 1.23, 0.31], [0.65, 1.49, 0.32], 0.023, '#d6be68', 5);
  s.beam([0.73, 1.23, 0.32], [0.82, 1.45, 0.3], 0.027, '#aa6b49', 5);
  step(s, 0, 1.48, 1.26);
  pennant(s, -1.6, 1.85, -0.78, '#e47845', 1.35);
  return s.mesh(material);
}
