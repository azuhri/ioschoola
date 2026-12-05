/** Campus coordinates are measured on the X/Z ground plane; +Z faces the doors. */
export type Station = 'attendance' | 'material' | 'exam';
export type GroundPoint = { x: number; z: number };

export const GEO = {
  spawn: { x: 0, z: 3.5 },
  islands: [
    { station: 'attendance', x: -13, z: 3.8, rx: 4.7, rz: 4.3 },
    { station: 'material', x: 0, z: 0, rx: 7.6, rz: 6.2 },
    { station: 'exam', x: 13, z: 2.5, rx: 4.7, rz: 4.5 },
  ],
  buildings: [
    { station: 'attendance', x: -13, z: 2.6, width: 3.4, depth: 2.8 },
    { station: 'material', x: 0, z: -1.6, width: 5.4, depth: 3.7 },
    { station: 'exam', x: 13, z: 1.4, width: 4, depth: 3.6 },
  ],
  bridges: [
    { a: { x: -5.6, z: 1.4 }, b: { x: -10.4, z: 3 }, width: 2.1 },
    { a: { x: 5.7, z: 1 }, b: { x: 10.1, z: 2.2 }, width: 2.1 },
  ],
  doors: {
    attendance: { x: -13, z: 4.8 },
    material: { x: 0, z: 1.5 },
    exam: { x: 13, z: 4.1 },
  },
} as const;

export const stationIds: Station[] = ['attendance', 'material', 'exam'];
export const groundDistance = (a: GroundPoint, b: GroundPoint) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const radius = 0.24;

function distanceToSegment(p: GroundPoint, a: GroundPoint, b: GroundPoint) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)),
  );
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

const trees = [
  [-5.1, -2.7],
  [-4, -4.7],
  [-2.5, -5.1],
  [2.5, -4.8],
  [3.8, -3.9],
  [5.45, -2],
  [-4.55, 0.1],
  [4.9, 3.32],
  [-2.7, 4.65],
  [-15.95, 2.15],
  [-14.65, 0.9],
  [-11.25, 1.05],
  [-15.28, 5.9],
  [14.65, -0.57],
  [15.95, 1.45],
  [15.89, 4.15],
  [11.25, -0.44],
];
const furniture = [
  { x: -3.42, z: 0.55, width: 1.3, depth: 0.45 },
  { x: 3.49, z: -0.11, width: 1.3, depth: 0.45 },
  { x: -1.6, z: 0.6, width: 1.1, depth: 0.47 },
  { x: 1.6, z: 0.6, width: 1.1, depth: 0.47 },
];
const solidRects = [...GEO.buildings, ...furniture];
export function walkable(p: GroundPoint) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return false;
  const building = solidRects.some(
    (b) =>
      Math.abs(p.x - b.x) <= b.width / 2 + radius &&
      Math.abs(p.z - b.z) <= b.depth / 2 + radius,
  );
  if (
    building ||
    trees.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.2 + radius)
  )
    return false;
  const island = GEO.islands.some(
    (i) =>
      ((p.x - i.x) / (i.rx * 0.94 - radius)) ** 2 +
        ((p.z - i.z) / (i.rz * 0.94 - radius)) ** 2 <=
      1,
  );
  return (
    island ||
    GEO.bridges.some(
      (b) => distanceToSegment(p, b.a, b.b) <= b.width / 2 - radius,
    )
  );
}

function clearSegment(a: GroundPoint, b: GroundPoint) {
  const count = Math.max(1, Math.ceil(groundDistance(a, b) / 0.17));
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    if (!walkable({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }))
      return false;
  }
  return true;
}

// Reuse Ruang Workspace's A* movement model. A uniform grid lets users choose
// arbitrary destinations while preserving the walkable islands and bridges.
const grid = { step: 0.36, left: -19, top: -7, width: 107, height: 47 };
let nodes: (GroundPoint | null)[] | undefined;
function getNodes() {
  if (!nodes) {
    nodes = Array.from({ length: grid.width * grid.height }, (_, index) => {
      const p = {
        x: grid.left + (index % grid.width) * grid.step,
        z: grid.top + Math.floor(index / grid.width) * grid.step,
      };
      return walkable(p) ? p : null;
    });
  }
  return nodes;
}
function nearestNode(p: GroundPoint, map: (GroundPoint | null)[]) {
  const cx = Math.round((p.x - grid.left) / grid.step);
  const cz = Math.round((p.z - grid.top) / grid.step);
  let best = -1,
    bestDist = Infinity;
  for (let z = cz - 2; z <= cz + 2; z++) {
    for (let x = cx - 2; x <= cx + 2; x++) {
      const index = z * grid.width + x;
      const n = map[index];
      if (!n) continue;
      const d = groundDistance(p, n);
      if (d < bestDist && clearSegment(p, n)) {
        best = index;
        bestDist = d;
      }
    }
  }
  return best;
}
const neighbors = [
  -1,
  1,
  -grid.width,
  grid.width,
  -grid.width - 1,
  -grid.width + 1,
  grid.width - 1,
  grid.width + 1,
];
export function routeTo(from: GroundPoint, to: GroundPoint): GroundPoint[] {
  if (!walkable(from) || !walkable(to)) return [];
  if (clearSegment(from, to)) return [to];
  const map = getNodes();
  const start = nearestNode(from, map);
  const end = nearestNode(to, map);
  if (start < 0 || end < 0) return [];
  const open = new Set([start]);
  const scores = new Float64Array(map.length).fill(Infinity);
  const estimates = new Float64Array(map.length).fill(Infinity);
  const prev = new Int32Array(map.length).fill(-1);
  scores[start] = 0;
  estimates[start] = groundDistance(map[start]!, to);
  while (open.size) {
    let current = -1,
      lowest = Infinity;
    for (const index of open)
      if (estimates[index] < lowest) {
        current = index;
        lowest = estimates[index];
      }
    if (current === end) {
      const path = [to];
      for (let node = end; node >= 0; node = prev[node])
        path.unshift(map[node]!);
      path.unshift(from);
      const smooth: GroundPoint[] = [];
      let anchor = 0;
      while (anchor < path.length - 1) {
        let next = path.length - 1;
        while (next > anchor + 1 && !clearSegment(path[anchor], path[next]))
          next--;
        smooth.push(path[next]);
        anchor = next;
      }
      return smooth;
    }
    open.delete(current);
    for (const offset of neighbors) {
      const n = current + offset,
        point = map[n];
      if (!point) continue;
      const cost = scores[current] + groundDistance(map[current]!, point);
      if (cost >= scores[n] || !clearSegment(map[current]!, point)) continue;
      scores[n] = cost;
      estimates[n] = cost + groundDistance(point, map[end]!);
      prev[n] = current;
      open.add(n);
    }
  }
  return [];
}

export function nearestStation(p: GroundPoint): Station | null {
  return (
    stationIds.find((id) => groundDistance(p, GEO.doors[id]) < 1.5) ?? null
  );
}
