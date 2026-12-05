// Model vertices are in room coordinates (X/Y on the floor, Z upwards).
export type Vertex = [number, number, number];
export type Surface = { v: Vertex[]; color: string };
const oak = '#b68a5f',
  light = '#d6b18a',
  dark = '#7d5a43',
  sage = '#88aaa0',
  wood = '#b88e65',
  metal = '#556664',
  cream = '#f6e6c6';
function model(id: string): Surface[] {
  const faces: Surface[] = [];
  const face = (v: Vertex[], color: string) => faces.push({ v, color });
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    tone: string,
  ) {
    const a = x + w,
      b = y + d,
      t = z + h;
    face(
      [
        [x, y, z],
        [x, b, z],
        [a, b, z],
        [a, y, z],
      ],
      tone,
    );
    face(
      [
        [x, y, t],
        [a, y, t],
        [a, b, t],
        [x, b, t],
      ],
      tone,
    );
    face(
      [
        [x, y, z],
        [a, y, z],
        [a, y, t],
        [x, y, t],
      ],
      tone,
    );
    face(
      [
        [a, y, z],
        [a, b, z],
        [a, b, t],
        [a, y, t],
      ],
      tone,
    );
    face(
      [
        [a, b, z],
        [x, b, z],
        [x, b, t],
        [a, b, t],
      ],
      tone,
    );
    face(
      [
        [x, b, z],
        [x, y, z],
        [x, y, t],
        [x, b, t],
      ],
      tone,
    );
  }
  function tube(
    x: number,
    y: number,
    z: number,
    r: number,
    top: number,
    h: number,
    tone: string,
    n = 12,
  ) {
    const a: Vertex[] = [],
      b: Vertex[] = [];
    for (let i = 0; i < n; i++) {
      const th = (2 * Math.PI * i) / n,
        dx = Math.cos(th),
        dy = Math.sin(th);
      a.push([x + r * dx, y + r * dy, z]);
      b.push([x + top * dx, y + top * dy, z + h]);
    }
    face([...a].reverse(), tone);
    face(b, tone);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face([a[i], a[j], b[j], b[i]], tone);
    }
  }
  function ball(
    x: number,
    y: number,
    z: number,
    r: number,
    lat: number,
    lon: number,
    tone: (i: number, j: number) => string,
  ) {
    const point = (i: number, j: number): Vertex => {
      const a = Math.PI * (-0.5 + i / lat),
        b = (Math.PI * 2 * j) / lon;
      return [
        x + r * Math.cos(a) * Math.cos(b),
        y + r * Math.cos(a) * Math.sin(b),
        z + r * Math.sin(a),
      ];
    };
    for (let i = 0; i < lat; i++)
      for (let j = 0; j < lon; j++) {
        const v = [
          point(i, j),
          point(i, j + 1),
          point(i + 1, j + 1),
          point(i + 1, j),
        ];
        if (i === 0) v.splice(0, 1);
        else if (i === lat - 1) v.splice(2, 1);
        face(v, tone(i, j));
      }
  }
  function book(x: number, y: number, z: number, tone: string, w = 3, d = 1.9) {
    box(x, y, z, w, d, 0.13, tone);
    box(x + 0.06, y + 0.05, z + 0.13, w - 0.1, d - 0.1, 0.26, cream);
    box(x, y, z + 0.39, w, d, 0.15, tone);
  }
  const fourLegs = (
    x: number,
    y: number,
    w: number,
    d: number,
    h: number,
    t: number,
  ) => {
    for (const xx of [x, x + w - t])
      for (const yy of [y, y + d - t]) box(xx, yy, 0, t, t, h, oak);
  };
  switch (id) {
    case 'meja':
      fourLegs(-7, -3.5, 14, 7, 5, 0.8);
      box(-7.3, -3.8, 4.05, 14.6, 7.6, 1.05, oak);
      box(-8, -4.5, 5, 16, 9, 0.75, light);
      book(-5.9, -2.8, 5.78, '#62917b', 3.4, 2.1);
      book(2, 0, 5.78, '#ba7759');
      box(1.2, -2.7, 5.76, 2.7, 0.25, 0.18, '#daac64');
      break;
    case 'kursi':
      fourLegs(-1.95, -1.75, 3.9, 3.7, 2.7, 0.45);
      box(-2.5, -2, 2.4, 5, 4.35, 0.72, sage);
      for (const x of [-2.1, 1.7]) box(x, 1.45, 2.8, 0.48, 0.6, 3.45, oak);
      box(-2.45, 1.35, 4.45, 4.9, 0.85, 2.15, '#70988a');
      break;
    case 'papan':
      for (const x of [-8.7, 8.05]) {
        box(x, -1.65, 0, 0.75, 3.4, 0.55, dark);
        box(x, -0.6, 0.4, 0.74, 1, 13.8, oak);
      }
      box(-11, -0.7, 5.95, 22, 1.1, 9.1, oak);
      box(-10.45, 0.43, 6.48, 20.9, 0.2, 7.98, '#33594c');
      box(-10.8, 0.45, 5.9, 21.6, 1.25, 0.52, light);
      box(-7.2, 0.75, 6.45, 1.5, 0.25, 0.21, cream);
      for (const [x, z, w] of [
        [-8, 11.8, 7],
        [-8, 10.7, 4.3],
        [-8, 9.4, 6.2],
        [2, 9.6, 5.4],
      ])
        box(x, 0.655, z, w, 0.09, 0.15, '#d1d9bb');
      for (let i = 0; i < 11; i++)
        box(
          2 + i * 0.35,
          0.654,
          10.55 + Math.sin(0.65 * i) * 0.55,
          0.4,
          0.1,
          0.16,
          '#d7bf85',
        );
      break;
    case 'rak': {
      box(-8, -2.45, 0.3, 16, 0.5, 11.6, '#9d795a');
      for (const x of [-8, 7.35]) box(x, -2.5, 0.2, 0.65, 5, 12, wood);
      for (const z of [0.45, 4.1, 7.75, 11.65])
        box(-8, -2.5, z, 16, 5, 0.56, light);
      const books = [
        '#738875',
        '#cd8a68',
        '#d9bf84',
        '#788da8',
        '#a68083',
        '#799a9c',
      ];
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 11; i++) {
          if ((i + r) % 7 === 3) continue;
          const h = 2.2 + ((i * 3 + r) % 5) * 0.16,
            w = 0.65 + (i % 3) * 0.12,
            x = -6.7 + 1.23 * i,
            z = 1.02 + r * 3.65;
          box(x, -1.75, z, w, 3.9, h, books[(i + r * 2) % books.length]);
          box(x + 0.1, 2.165, z + h * 0.68, w - 0.2, 0.06, 0.12, cream);
        }
      break;
    }
    case 'tanaman':
      tube(0, 0, 0, 1.7, 2.5, 3.4, '#b87c59');
      tube(0, 0, 2.95, 2.55, 2.55, 0.66, '#d7986a');
      tube(0, 0, 3.55, 2.16, 2.16, 0.1, '#74593f');
      for (let i = 0; i < 12; i++) {
        const a = i * 2.399,
          dx = Math.cos(a),
          dy = Math.sin(a),
          r = 1.4 + (i % 3) * 0.8,
          h = 5.2 + (i % 4) * 1.15;
        const base: Vertex = [dx * 0.1, dy * 0.1, 3.58],
          mid: Vertex = [dx * r * 0.9, dy * r * 0.9, 3.7 + h * 0.52],
          tip: Vertex = [dx * r, dy * r, 3.7 + h];
        const left: Vertex = [mid[0] - dy * 0.68, mid[1] + dx * 0.68, mid[2]],
          right: Vertex = [mid[0] + dy * 0.68, mid[1] - dx * 0.68, mid[2]];
        face([base, left, tip], i % 2 ? '#75985e' : '#4f7e5b');
        face([base, tip, right], i % 2 ? '#97ad74' : '#68956d');
      }
      break;
    case 'sofa':
      for (const x of [-6.8, 6])
        for (const y of [-2.9, 2.2]) box(x, y, 0.05, 0.62, 0.62, 0.85, dark);
      box(-8, -4, 0.8, 16, 8, 2.1, '#be826a');
      box(-7.85, -4, 2.5, 15.7, 1.6, 4.1, '#c98a72');
      for (const x of [-7.9, 6.45]) box(x, -3.2, 2, 1.4, 6.95, 2.85, '#cd9177');
      for (const x of [-6.4, 0.12])
        box(x, -2.35, 2.65, 6.2, 5.75, 1.25, '#dea68a');
      box(-5.4, -2.26, 3.92, 2.6, 1.2, 1.8, '#f0c38c');
      break;
    case 'karpet':
      box(-12, -8.45, 0.04, 24, 16.9, 0.18, '#75a09c');
      box(-11.45, -7.92, 0.23, 22.9, 15.85, 0.06, '#a5c3b1');
      box(-11.1, -7.58, 0.3, 22.2, 15.15, 0.035, '#86a99d');
      for (const sign of [-1, 1])
        for (let i = 0; i < 11; i++)
          box(
            -10.7 + i * 2,
            sign > 0 ? 8.4 : -8.8,
            0.06,
            0.19,
            0.5,
            0.09,
            cream,
          );
      for (const x of [-5.6, 0, 5.6]) {
        face(
          [
            [x - 1.8, 0, 0.35],
            [x, -1.65, 0.35],
            [x + 1.8, 0, 0.35],
            [x, 1.65, 0.35],
          ],
          '#c5d4b7',
        );
      }
      break;
    case 'globe':
      tube(0, 0, 0, 2.75, 2.2, 0.7, oak);
      tube(0, 0, 0.7, 0.4, 0.4, 3.1, '#bb955c');
      for (let i = 0; i < 16; i++) {
        const a = -0.3 + (i * Math.PI) / 17;
        box(
          3.3 * Math.cos(a) - 0.22,
          0,
          6.9 + 3.3 * Math.sin(a),
          0.43,
          0.45,
          0.5,
          '#b88d55',
        );
      }
      ball(0, 0, 7, 3.23, 8, 16, (i, j) => {
        const v =
          Math.sin(0.8 * i + 1.2 * j) + 0.85 * Math.cos(i * 2.4 - j * 0.6);
        return i === 0 || i === 7
          ? '#d5dfcb'
          : v > 0.45
            ? '#91ae72'
            : v > 0.1
              ? '#b6c18a'
              : '#76a5b4';
      });
      break;
    case 'mikroskop':
      box(-3, -2.55, 0.05, 6, 5.55, 0.8, '#50636b');
      box(-2.5, -1.9, 0.86, 5, 4.7, 0.45, '#8ba5a3');
      box(-1.6, -2.3, 1.15, 1.15, 2.25, 5.35, '#6b8789');
      box(-1.5, -1.4, 5.45, 2.8, 1.15, 1.0, cream);
      tube(0.78, -0.46, 5.65, 0.71, 0.71, 2.63, '#c8c6ae');
      tube(0.78, -0.46, 8.22, 0.88, 0.88, 0.94, metal);
      tube(0.8, -0.46, 5.1, 0.55, 0.57, 0.57, metal);
      box(-1.92, -1.5, 3.48, 4.3, 3.84, 0.42, '#424e52');
      box(-0.2, -0.15, 3.94, 1.65, 1.1, 0.1, '#93becc');
      tube(0.5, 0.5, 1.32, 0.77, 0.6, 0.74, '#c6cebc');
      break;
    case 'podium':
      box(-4, -3, 0.05, 8, 6, 0.65, dark);
      box(-3.25, -2.6, 0.7, 6.5, 4.9, 7.5, oak);
      box(-2.82, 2.35, 1.48, 5.64, 0.18, 6, '#c9a27a');
      box(-4, -3, 7.9, 8, 6, 0.77, light);
      book(-1.55, -1, 8.67, '#668d7c', 3, 1.85);
      break;
  }
  return faces;
}
const models = new Map<string, Surface[]>();
export function modelFaces(id: string) {
  if (!models.has(id)) models.set(id, model(id));
  return models.get(id)!;
}
