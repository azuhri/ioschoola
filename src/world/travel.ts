// Adapted from the original workspace src/core/geometry.ts (MIT).
// The island roads replace its office grid. A* and the Euclidean distance
// helper keep the avatar on a connected route across the wooden bridges.
export type Point = readonly [number, number];
export type Destination = 'attendance' | 'material' | 'exam';

const waypoints = {
  attendance: [137, 211],
  bendWest: [157, 205],
  westBank: [206, 193],
  westLanding: [273, 154],
  schoolBend: [315, 152],
  material: [369, 161],
  eastGarden: [411, 157],
  eastBend: [439, 146],
  eastBank: [476, 145],
  eastLanding: [550, 175],
  observatoryBend: [582, 185],
  exam: [628, 198],
} as const satisfies Record<string, Point>;
type Waypoint = keyof typeof waypoints;

const route: Waypoint[] = [
  'attendance',
  'bendWest',
  'westBank',
  'westLanding',
  'schoolBend',
  'material',
  'eastGarden',
  'eastBend',
  'eastBank',
  'eastLanding',
  'observatoryBend',
  'exam',
];

export function distance(a: Point, b: Point) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function destinationPoint(destination: Destination): Point {
  return waypoints[destination];
}

export function findPath(start: Destination, end: Destination): Point[] {
  const open = new Set<Waypoint>([start]);
  const previous = new Map<Waypoint, Waypoint>();
  const scores = new Map<Waypoint, number>([[start, 0]]);
  const priority = (node: Waypoint) =>
    scores.get(node)! + distance(waypoints[node], waypoints[end]);

  while (open.size) {
    const current = [...open].sort((a, b) => priority(a) - priority(b))[0];
    if (current === end) {
      const path: Point[] = [waypoints[end]];
      let node: Waypoint = end;
      while (previous.has(node)) {
        node = previous.get(node)!;
        path.unshift(waypoints[node]);
      }
      return path;
    }
    open.delete(current);
    const index = route.indexOf(current);
    for (const next of [route[index - 1], route[index + 1]]) {
      if (!next) continue;
      const score =
        scores.get(current)! + distance(waypoints[current], waypoints[next]);
      if (score >= (scores.get(next) ?? Infinity)) continue;
      previous.set(next, current);
      scores.set(next, score);
      open.add(next);
    }
  }
  return [];
}

export function pointAtDistance(path: Point[], progress: number): Point {
  let remaining = progress;
  for (let index = 1; index < path.length; index++) {
    const start = path[index - 1];
    const end = path[index];
    const length = distance(start, end);
    if (remaining <= length) {
      const t = remaining / length;
      return [
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t,
      ];
    }
    remaining -= length;
  }
  return path[path.length - 1];
}
