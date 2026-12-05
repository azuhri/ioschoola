import { themes, type Theme } from '../studio/catalog';
export type Point = { x: number; y: number };
type V = [number, number, number];
type Face = [number, number];
export const AVATARS = [
  {
    id: 'lumut',
    label: 'Lumut',
    color: '#568563',
    skin: '#be815a',
    hair: '#48372f',
    style: 0,
  },
  {
    id: 'jingga',
    label: 'Jingga',
    color: '#d9794b',
    skin: '#e0a16e',
    hair: '#533827',
    style: 1,
  },
  {
    id: 'nila',
    label: 'Nila',
    color: '#9278bd',
    skin: '#98654b',
    hair: '#352e31',
    style: 2,
  },
  {
    id: 'mawar',
    label: 'Mawar',
    color: '#d07788',
    skin: '#d19772',
    hair: '#704c3d',
    style: 3,
  },
  {
    id: 'laut',
    label: 'Laut',
    color: '#5587ad',
    skin: '#a06b4e',
    hair: '#332f2d',
    style: 4,
  },
  {
    id: 'madu',
    label: 'Madu',
    color: '#cea54d',
    skin: '#e5b88a',
    hair: '#70503a',
    style: 5,
  },
];
export function avatarStyle(id: string) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
const colors = new Map<string, string>();
function shade(hex: string, amount: number) {
  if (amount === 0) return hex;
  const key = hex + amount;
  let value = colors.get(key);
  if (value) return value;
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) =>
    Math.min(
      255,
      Math.max(
        0,
        Math.round(amount > 0 ? v + (255 - v) * amount : v * (1 + amount)),
      ),
    );
  value =
    'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  colors.set(key, value);
  return value;
}
export class Paint {
  constructor(
    public ctx: CanvasRenderingContext2D,
    public scale: number,
    public ox: number,
    public oy: number,
  ) {}
  xy(x: number, y: number, z = 0): Face {
    return [
      this.ox + (x - y) * 0.94 * this.scale,
      this.oy + ((x + y) * 0.435 - z) * this.scale,
    ];
  }
  floor(sx: number, sy: number): Point {
    const u = (sx - this.ox) / (0.94 * this.scale),
      v = (sy - this.oy) / (0.435 * this.scale);
    return { x: (v + u) / 2, y: (v - u) / 2 };
  }
  poly(points: V[], color: string) {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [sx, sy] = this.xy(...points[i]);
      if (!i) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.closePath();
    c.fill();
  }
  line(points: V[], color: string, width = 0.28) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = Math.max(0.55, width * this.scale);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    points.forEach((v, i) => {
      const [x, y] = this.xy(...v);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.stroke();
  }
  floorRect(
    x: number,
    y: number,
    w: number,
    d: number,
    z: number,
    color: string,
  ) {
    this.poly(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + d, z],
        [x, y + d, z],
      ],
      color,
    );
  }
  box(
    x: number,
    y: number,
    w: number,
    d: number,
    z: number,
    h: number,
    color: string,
  ) {
    const a = x + w,
      b = y + d,
      t = z + h;
    this.poly(
      [
        [a, y, z],
        [a, b, z],
        [a, b, t],
        [a, y, t],
      ],
      shade(color, -0.13),
    );
    this.poly(
      [
        [x, b, z],
        [a, b, z],
        [a, b, t],
        [x, b, t],
      ],
      shade(color, -0.045),
    );
    this.floorRect(x, y, w, d, t, shade(color, 0.1));
  }
  disk(x: number, y: number, rx: number, ry: number, z: number, color: string) {
    const pts: V[] = [];
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      pts.push([x + rx * Math.cos(a), y + ry * Math.sin(a), z]);
    }
    this.poly(pts, color);
  }
  pot(x: number, y: number, z: number, s: number) {
    this.disk(
      x + 0.5 * s,
      y + 0.35 * s,
      2.25 * s,
      1.85 * s,
      z,
      'rgba(73,60,43,.12)',
    );
    vessel(this, x, y, z, 1.42 * s, 1.95 * s, 2.65 * s, '#bb7956');
    vessel(this, x, y, z + 2.1 * s, 2 * s, 2 * s, 0.65 * s, '#d89a70');
    this.disk(x, y, 1.65 * s, 1.65 * s, z + 2.76 * s, '#785c40');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        dx = Math.cos(a),
        dy = Math.sin(a),
        height = ((i % 3) + 3.1) * s;
      const p: V = [x, y, z + 2.6 * s],
        tip: V = [x + dx * 2.8 * s, y + dy * 2.8 * s, z + 2.9 * s + height];
      this.poly(
        [
          p,
          [
            x + (dx * 1.25 - dy * 0.7) * s,
            y + (dy * 1.25 + dx * 0.7) * s,
            z + height + 0.85 * s,
          ],
          tip,
        ],
        i % 2 ? '#628d66' : '#598161',
      );
      this.poly(
        [
          p,
          tip,
          [
            x + (dx * 1.55 + dy * 0.61) * s,
            y + (dy * 1.55 - dx * 0.61) * s,
            z + height + 0.75 * s,
          ],
        ],
        i % 2 ? '#83a77a' : '#789b6b',
      );
    }
  }
}
function vessel(
  p: Paint,
  x: number,
  y: number,
  z: number,
  r: number,
  rt: number,
  h: number,
  color: string,
) {
  const n = 12;
  for (let i = -1; i < 5; i++) {
    const u = (i * Math.PI * 2) / n,
      v = ((i + 1) * Math.PI * 2) / n;
    p.poly(
      [
        [x + r * Math.cos(u), y + r * Math.sin(u), z],
        [x + r * Math.cos(v), y + r * Math.sin(v), z],
        [x + rt * Math.cos(v), y + rt * Math.sin(v), z + h],
        [x + rt * Math.cos(u), y + rt * Math.sin(u), z + h],
      ],
      shade(color, (i - 2) * 0.036),
    );
  }
  p.disk(x, y, rt, rt, z + h, shade(color, 0.1));
}
function artOnX(p: Paint, y: number, z: number, w: number, h: number) {
  const x = 0.82;
  const panel = (
    l: number,
    b: number,
    r: number,
    t: number,
    color: string,
    offset = 0,
  ) =>
    p.poly(
      [
        [x + offset, l, b],
        [x + offset, r, b],
        [x + offset, r, t],
        [x + offset, l, t],
      ],
      color,
    );
  panel(y - 1, z - 1, y + w + 1, z + h + 1, '#b58d64');
  panel(y - 0.28, z - 0.35, y + w + 0.28, z + h + 0.3, '#fcf4da');
  panel(y, z, y + w, z + h, '#b2d5ce');
  for (let j = 0; j < 3; j++) {
    const level = z + h * (0.25 + j * 0.1);
    const points: V[] = [
      [x + 0.05, y, z],
      [x + 0.05, y + w, z],
      [x + 0.05, y + w, level],
    ];
    for (let i = 4; i >= 0; i--)
      points.push([
        x + 0.05,
        y + (w * i) / 4,
        level + Math.sin(i * 2 + j) * 1.5,
      ]);
    p.poly(points, ['#92b9a8', '#9ec4ac', '#a7c7ba'][2 - j]);
  }
  for (const t of [0.34, 0.67])
    panel(y + t * w - 0.3, z, y + t * w + 0.3, z + h, '#f3ecd5', 0.15);
  panel(y, z + h * 0.65 - 0.22, y + w, z + h * 0.65 + 0.22, '#f5eedb', 0.15);
  p.box(0.4, y - 1.4, 1.5, w + 2.8, z - 0.9, 0.65, '#d7b991');
}
function rightPanel(
  p: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color: string,
) {
  p.poly(
    [
      [x, y, z],
      [x + w, y, z],
      [x + w, y, z + h],
      [x, y, z + h],
    ],
    color,
  );
}
function chalkboard(p: Paint) {
  rightPanel(p, 20, 0.95, 6, 43, 14.6, '#b78e67');
  rightPanel(p, 20.55, 1.0, 6.65, 41.9, 13.3, '#315d53');
  rightPanel(p, 21.15, 1.04, 7.2, 40.7, 12.25, '#385f53');
  const y = 1.16,
    chalk = '#e9edd3';
  p.line(
    [
      [25, y, 11],
      [28, y, 15],
      [31.5, y, 11],
      [25, y, 11],
    ],
    chalk,
    0.23,
  );
  p.line(
    [
      [28, y, 15],
      [28, y, 11],
    ],
    '#cddcc2',
    0.12,
  );
  p.line(
    [
      [34, y, 15],
      [45, y, 15],
    ],
    chalk,
    0.25,
  );
  p.line(
    [
      [34, y, 13.6],
      [41, y, 13.6],
    ],
    '#c8d7bc',
    0.18,
  );
  p.line(
    [
      [34, y, 11.3],
      [37, y, 11.3],
      [39, y, 12],
      [42, y, 10],
      [46, y, 12.4],
    ],
    '#c9dcbf',
    0.2,
  );
  const dot: V[] = [];
  for (let i = 0; i <= 24; i++)
    dot.push([
      54 + Math.cos((i / 24) * Math.PI * 2) * 2.9,
      y,
      13.05 + Math.sin((i / 24) * Math.PI * 2) * 2.9,
    ]);
  p.line(dot, '#e5cf9c', 0.15);
  p.line(
    [
      [51, y, 11.3],
      [54, y, 15.6],
      [57.4, y, 11.3],
      [51, y, 11.3],
    ],
    '#e0d1a7',
    0.2,
  );
  p.box(19.7, 0.55, 43.6, 1.8, 5.7, 0.68, '#d5b38a');
  p.box(30, 1.25, 2, 0.32, 6.38, 0.25, '#f6f2de');
  p.box(42, 1.15, 2.8, 0.65, 6.38, 0.43, '#b0bd9e');
}
export function roomBase(p: Paint, focus: boolean, customTheme?: Theme) {
  const palette = themes[customTheme ?? 'hutan'];
  const c = p.ctx;
  p.disk(52, 52, 67, 61, -3.9, 'rgba(62,93,80,.09)');
  p.box(-0.75, -0.75, 101.5, 101.5, -3.6, 2.45, '#bfa37d');
  p.box(-0.55, -0.55, 101.1, 101.1, -1.3, 1.15, '#e8c59c');
  const planks = customTheme
    ? palette.floor
    : ['#ecd4af', '#f1dcbc', '#e8cfaf', '#f4dfbf', '#edd4b1', '#efdab9'];
  for (let y = 0, row = 0; y < 100; y += 5, row++) {
    for (let x = ((row % 3) - 2) * 10, i = 0; x < 100; x += 30, i++) {
      const l = Math.max(0, x),
        r = Math.min(100, x + 30);
      if (r > l)
        p.floorRect(
          l,
          y,
          r - l,
          5,
          0,
          planks[(row * 3 + i * 11) % planks.length],
        );
      if (r < 100 && r > 0)
        p.line(
          [
            [r, y, 0],
            [r, y + 5, 0],
          ],
          '#d8be9e',
          0.1,
        );
    }
    p.line(
      [
        [0, y, 0],
        [100, y, 0],
      ],
      '#dbc5a8',
      0.1,
    );
  }
  p.box(
    -1.25,
    -1.15,
    1.25,
    101.9,
    0,
    22,
    customTheme ? palette.side : '#f5dfbf',
  );
  p.box(-1, -1.15, 101.85, 1.15, 0, 22, customTheme ? palette.wall : '#d4debd');
  p.box(-1.45, -1.25, 1.7, 102.15, 21.6, 0.66, '#ead0a9');
  p.box(
    -1,
    -1.25,
    102,
    1.65,
    21.6,
    0.66,
    customTheme ? palette.edge : '#b8c7a9',
  );
  p.box(-0.1, 0, 0.8, 100, 0, 1.25, '#d1ad84');
  p.box(0, -0.1, 100, 0.8, 0, 1.25, '#b8b99a');
  artOnX(p, 15, 6.5, 24, 11.3);
  artOnX(p, 44, 6.5, 22, 11.3);
  if (!customTheme) chalkboard(p);
  const dial = (radius: number, tone: string) => {
    const pts: V[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI) / 18;
      pts.push([
        0.75,
        77.5 + radius * Math.cos(a),
        15.4 + radius * Math.sin(a),
      ]);
    }
    p.poly(pts, tone);
  };
  dial(3.1, '#b4916b');
  dial(2.67, '#f8f1d9');
  p.line(
    [
      [0.86, 77.5, 17.3],
      [0.86, 77.5, 15.4],
      [0.86, 79.05, 14.8],
    ],
    '#496453',
    0.23,
  );
  p.line(
    [
      [0.47, 86, 15.4],
      [0.47, 89.5, 14.2],
      [0.47, 93.6, 14.1],
      [0.47, 97, 14.8],
    ],
    '#a79575',
    0.18,
  );
  for (const [y, z, col] of [
    [86.6, 15.2, '#81a79a'],
    [90.1, 14.2, '#c8a867'],
    [93.9, 14.2, '#c68f75'],
  ] as const)
    p.poly(
      [
        [0.55, y, z],
        [0.55, y + 2.15, z - 0.12],
        [0.55, y + 1.15, z - 2.2],
      ],
      col,
    );
  // Sunlight follows the floor plane and illuminates the entrance aisle.
  p.poly(
    [
      [1, 16, 0.04],
      [1, 38, 0.04],
      [17, 51, 0.04],
      [17, 29, 0.04],
    ],
    'rgba(255,247,210,.28)',
  );
  p.poly(
    [
      [1, 45, 0.04],
      [1, 64, 0.04],
      [16, 76, 0.04],
      [16, 57, 0.04],
    ],
    'rgba(255,247,210,.23)',
  );
  function rug(
    x: number,
    y: number,
    w: number,
    d: number,
    body: string,
    edge: string,
  ) {
    p.floorRect(x + 0.5, y + 0.7, w, d, 0.06, 'rgba(91,76,54,.12)');
    p.floorRect(x, y, w, d, 0.1, body);
    p.line(
      [
        [x + 0.7, y + 0.7, 0.13],
        [x + w - 0.7, y + 0.7, 0.13],
        [x + w - 0.7, y + d - 0.7, 0.13],
        [x + 0.7, y + d - 0.7, 0.13],
        [x + 0.7, y + 0.7, 0.13],
      ],
      edge,
      0.3,
    );
    for (let j = 0; j < d; j += 1.5) {
      p.line(
        [
          [x - 0.45, y + j + 0.24, 0.08],
          [x, y + j + 0.24, 0.08],
        ],
        edge,
        0.18,
      );
      p.line(
        [
          [x + w, y + j + 0.24, 0.08],
          [x + w + 0.45, y + j + 0.24, 0.08],
        ],
        edge,
        0.18,
      );
    }
  }
  if (!customTheme) {
    rug(5, 67, 23, 25, '#c5886f', '#e2b69a');
    rug(59, 22, 25, 25, '#99b6a2', '#c8d7b4');
    rug(64, 58, 26, 25, '#9eafb9', '#c9d8d5');
  }
  if (focus) {
    p.poly(
      [
        [25, 5, 0.17],
        [61, 5, 0.17],
        [65, 22, 0.17],
        [31, 23, 0.17],
      ],
      'rgba(236,189,93,.2)',
    );
  }
  // Tiny marker near the entrance gives the room an orientation without covering the floor.
  for (let i = 0; i < 3; i++)
    p.floorRect(44 + i * 3.8, 96.8, 2.4, 0.72, 0.15, '#b79772');
  c.globalAlpha = 1;
}
export type Prop = {
  depth: number;
  draw(p: Paint): void;
  rect?: [number, number, number, number];
};
const props: Prop[] = [];
function place(
  x: number,
  y: number,
  w: number,
  d: number,
  draw: (p: Paint) => void,
  solid = true,
) {
  props.push({
    depth: x + y + (w + d) * 0.45,
    draw,
    rect: solid ? [x, y, x + w, y + d] : undefined,
  });
}
function book(
  p: Paint,
  x: number,
  y: number,
  z: number,
  col: string,
  dx = 2.9,
  dy = 2.0,
) {
  p.box(x, y, dx, dy, z, 0.22, col);
  p.box(x + 0.12, y + 0.1, dx - 0.25, dy - 0.12, z + 0.21, 0.25, '#ece4cb');
  p.box(x, y, dx, dy, z + 0.46, 0.16, col);
}
function stool(p: Paint, x: number, y: number, color: string) {
  p.disk(x + 2.0, y + 2.1, 2.75, 2.3, 0.21, 'rgba(79,69,50,.14)');
  for (const i of [0.55, 2.9])
    for (const j of [0.5, 2.7])
      p.box(x + i, y + j, 0.44, 0.44, 0.22, 2.35, '#ad895f');
  p.box(x, y, 4.05, 3.75, 2.55, 0.65, color);
}
function desk(x: number, y: number, col: string) {
  place(x + 1, y - 5.0, 4, 3.7, (p) => stool(p, x + 1, y - 5.0, col));
  place(x + 9, y - 5, 4, 3.7, (p) => stool(p, x + 9, y - 5, col));
  place(x, y, 14, 7.7, (p) => {
    p.floorRect(x + 0.65, y + 1.15, 14, 7.7, 0.2, 'rgba(77,63,46,.15)');
    for (const a of [0.65, 12.4])
      for (const b of [0.5, 6.3])
        p.box(x + a, y + b, 0.78, 0.75, 0.22, 4.6, '#936f50');
    p.box(x + 0.3, y + 0.25, 13.4, 7.25, 4, 0.8, '#ac8c60');
    p.box(x, y, 14, 7.7, 4.75, 0.72, '#ceaa75');
    book(p, x + 1.5, y + 3.8, 5.5, '#658c78');
    book(p, x + 8.3, y + 1.3, 5.5, '#c2765e', 3.1, 2.3);
    p.box(x + 7, y + 5.12, 1.9, 0.2, 5.5, 0.16, '#746147');
  });
  place(x + 0.8, y + 9.0, 4, 3.7, (p) => stool(p, x + 0.8, y + 9.0, col));
  place(x + 9, y + 9.2, 4, 3.7, (p) => stool(p, x + 9, y + 9.2, col));
}
desk(64, 30, '#78a595');
desk(70, 66, '#82a0b1');
place(9, 8, 15, 6, (p) => {
  p.floorRect(9.8, 9, 15, 6, 0.17, 'rgba(79,64,44,.14)');
  p.box(9.55, 8.3, 1, 5, 0, 6.1, '#aa805b');
  p.box(22, 8.3, 1, 5, 0, 6.1, '#aa805b');
  p.box(9.6, 8.45, 13.1, 0.85, 2.2, 3, '#b5996b');
  p.box(9, 8, 15, 6, 6, 0.8, '#cfad7b');
  book(p, 11.3, 10, 6.82, '#ae6c54');
  book(p, 11.6, 9.8, 7.44, '#6d9584');
  p.pot(21.3, 10.1, 6.8, 0.5);
});
place(71, 1.4, 23, 4.8, (p) => {
  p.box(71, 1.4, 23, 0.8, 0.6, 11.5, '#b79873');
  const tints = [
    '#8ca69b',
    '#d9916c',
    '#edd2a0',
    '#8d9dac',
    '#c3a4a2',
    '#7e9681',
    '#d0ad6b',
  ];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 16; i++) {
      const w = 0.55 + ((i + 3 * j) % 3) * 0.25;
      const h = 2 + ((i * 7 + j * 4) % 3) * 0.45;
      if ((i + j) % 7 === 3) continue;
      p.box(
        72 + i * 1.26,
        2.4 + (i % 3) * 0.13,
        w,
        2.15,
        1.25 + j * 5,
        h,
        tints[(i + j * 2) % tints.length],
      );
    }
  for (const z of [0.6, 5.65, 10.8])
    p.box(71, 1.4, 23, 4.8, z, 0.65, '#b89166');
  p.box(71, 1.4, 0.7, 4.8, 0.6, 10.8, '#c39e73');
  for (let level = 0; level < 2; level++) {
    for (let i = 0; i < 15; i++) {
      if ((i + level) % 7 === 1) continue;
      const x = 72.35 + i * 1.31,
        z = 1.25 + level * 5.05,
        h = 2.75 + ((i + level) % 3) * 0.44,
        w = 0.85 + (i % 3) * 0.16;
      rightPanel(p, x, 6.0, z, w, h, tints[(i + level * 3) % 7]);
      if (i % 3 !== 0)
        rightPanel(p, x + 0.12, 6.04, z + h * 0.7, w - 0.24, 0.14, '#f1e3b9');
    }
  }
  p.box(93.3, 1.4, 0.7, 4.8, 0.6, 10.8, '#c39e73');
  p.pot(76, 3.6, 11.5, 0.68);
});
place(4.5, 74, 6.5, 12.5, (p) => {
  p.floorRect(5.1, 74.9, 6.5, 12.8, 0.21, 'rgba(85,64,47,.13)');
  p.box(4.5, 74, 6.5, 12.5, 0.6, 2, '#a47858');
  p.box(4.6, 74.2, 6.5, 12.3, 2.55, 1.5, '#bb785b');
  p.box(4.45, 74.15, 1.35, 12.55, 3.0, 3.5, '#b7785d');
  p.box(6, 74.1, 5.05, 1.05, 3, 1.6, '#ce8d6a');
  p.box(6, 85.5, 5.05, 1.05, 3, 1.6, '#ce8d6a');
});
place(16, 79, 5, 4, (p) => {
  p.box(16.5, 79.5, 0.65, 0.65, 0, 2.4, '#a88c62');
  p.box(19.8, 81.6, 0.65, 0.65, 0, 2.4, '#a88c62');
  p.box(16, 79, 5, 4, 2.4, 0.62, '#d2b581');
  book(p, 16.8, 79.7, 3.02, '#858ea6', 2.15, 1.8);
});
for (const [x, y, s] of [
  [6.5, 6, 1.45],
  [95, 7, 1.25],
  [6.5, 95, 1.11],
])
  place(x - 2, y - 2, 4, 4, (p) => p.pot(x, y, 0, s));
export const furnishings = props.sort((a, b) => a.depth - b.depth);
export const obstacles = props.flatMap((v) => (v.rect ? [v.rect] : []));

export function drawAvatar(
  p: Paint,
  x: number,
  y: number,
  id: string,
  angle: number,
  phase: number,
  walk: number,
  hand: boolean,
) {
  const a = avatarStyle(id),
    yaw = angle - Math.PI / 2;
  const cs = Math.cos(yaw),
    sn = Math.sin(yaw);
  const transform = (u: number, v: number, z: number): V => [
    x + 1.22 * (u * cs - v * sn),
    y + 1.22 * (u * sn + v * cs),
    z * 1.22,
  ];
  const bodyPart = (
    u: number,
    v: number,
    w: number,
    d: number,
    z: number,
    h: number,
    color: string,
  ) => {
    const corners = [
      transform(u, v, z),
      transform(u + w, v, z),
      transform(u + w, v + d, z),
      transform(u, v + d, z),
    ];
    const top = corners.map(([x, y]) => [x, y, (z + h) * 1.22] as V);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        dx = corners[j][0] - corners[i][0],
        dy = corners[j][1] - corners[i][1];
      if (dy - dx > -0.001)
        p.poly(
          [corners[i], corners[j], top[j], top[i]],
          shade(color, dy - dx > Math.hypot(dx, dy) * 0.82 ? -0.105 : -0.05),
        );
    }
    p.poly(top, shade(color, 0.07));
  };
  p.disk(x + 0.35, y + 0.24, 2.72, 2.25, 0.17, 'rgba(57,62,47,.23)');
  const swing = Math.sin(phase) * 0.9 * walk,
    bob = Math.abs(Math.sin(phase)) * 0.23 * walk;
  for (const d of [-1, 1]) {
    const u = d * 0.66 - 0.4,
      stride = d * swing;
    bodyPart(
      u,
      -0.4 + stride,
      1,
      1.05,
      0.43 + Math.max(0, stride) * 0.2,
      1.86,
      '#49595a',
    );
    bodyPart(
      u - 0.15,
      -0.45 + stride,
      1.28,
      1.62,
      0.12 + Math.max(0, stride) * 0.2,
      0.56,
      '#574f45',
    );
  }
  bodyPart(-1.32, -0.8, 2.65, 1.64, 2.29 + bob, 2.62, a.color);
  bodyPart(-0.44, -0.1, 0.88, 0.88, 4.85 + bob, 0.63, a.skin);
  const arms = [-1, 1];
  for (const sign of arms) {
    const raised = sign === 1 && hand,
      stride = -sign * swing * 0.4;
    const u = sign === -1 ? -1.92 : 1.26;
    bodyPart(
      u,
      -0.4 + stride,
      0.69,
      1.12,
      raised ? 4.35 + bob : 3.62 + bob,
      1.18,
      a.color,
    );
    bodyPart(
      u + 0.06,
      -0.32 + stride,
      0.57,
      0.84,
      raised ? 5.43 + bob : 2.5 + bob,
      raised ? 1.45 : 1.12,
      a.skin,
    );
  }
  bodyPart(-1.48, -1.05, 2.95, 2.34, 5.12 + bob, 2.65, a.skin);
  bodyPart(-1.56, -1.21, 3.11, 2.54, 7.18 + bob, 0.88, a.hair);
  bodyPart(-1.54, -1.22, 3.08, 0.8, 5.78 + bob, 1.82, a.hair);
  bodyPart(-1.48, 0.8, 0.97, 0.48, 6.92 + bob, 0.63, a.hair);
  if (a.style === 0 || a.style === 5)
    bodyPart(-1.55, -0.56, 1.62, 1.4, 7.92 + bob, 0.46, a.hair);
  if (a.style === 1 || a.style === 4) {
    bodyPart(-1.51, -1.1, 0.6, 1.93, 5.44 + bob, 2.26, a.hair);
    bodyPart(-0.72, -1.8, 1.4, 0.9, 7.44 + bob, 1.15, a.hair);
  }
  if (a.style === 2 || a.style === 3) {
    for (const side of [-1.8, 1.08])
      bodyPart(side, -0.8, 0.78, 1.4, 5.14 + bob, 2.35, a.hair);
  }
  if (a.style === 3) bodyPart(0.3, -0.75, 1.07, 1.05, 7.96 + bob, 1.25, a.hair);
  if (a.style === 4) {
    bodyPart(-1.68, -1.28, 3.35, 2.67, 7.6 + bob, 0.61, '#e8cf90');
    bodyPart(-1.69, 0.75, 3.37, 1.23, 7.45 + bob, 0.35, '#d8b974');
  }
  if (a.style === 5) {
    bodyPart(-1.66, -1.26, 3.31, 2.62, 7.57 + bob, 0.48, '#7e9e91');
    bodyPart(-1.18, -1.04, 2.52, 1.95, 8.02 + bob, 0.49, '#9bb6a4');
  }
  if (cs - sn > -0.15) {
    for (const e of [-0.65, 0.6])
      p.line(
        [transform(e, 1.32, 6.61 + bob), transform(e + 0.06, 1.32, 6.38 + bob)],
        '#483830',
        0.17,
      );
    p.line(
      [transform(-0.24, 1.33, 5.94 + bob), transform(0.18, 1.33, 5.93 + bob)],
      '#98664d',
      0.1,
    );
  }
}
