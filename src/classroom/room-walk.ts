import { obstacles, type Point } from './room-art';

export type Obstacle = [number, number, number, number];
export function clearFloor({ x, y }: Point, walls: Obstacle[] = obstacles) {
  return (
    x >= 2 &&
    y >= 2 &&
    x <= 98 &&
    y <= 98 &&
    !walls.some(
      ([a, b, c, d]) =>
        x > a - 0.85 && x < c + 0.85 && y > b - 0.85 && y < d + 0.85,
    )
  );
}
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
function straight(a: Point, b: Point, walls: Obstacle[]) {
  const n = Math.ceil(distance(a, b) / 0.9);
  for (let i = 1; i <= n; i++)
    if (
      !clearFloor(
        {
          x: a.x + ((b.x - a.x) * i) / n,
          y: a.y + ((b.y - a.y) * i) / n,
        },
        walls,
      )
    )
      return false;
  return true;
}
export function findWalk(
  start: Point,
  click: Point,
  walls: Obstacle[] = obstacles,
): Point[] {
  const target = {
    x: Math.max(2, Math.min(98, click.x)),
    y: Math.max(2, Math.min(98, click.y)),
  };
  if (straight(start, target, walls)) return [target];
  const cell = 3,
    N = 33;
  const coord = (k: number): Point => ({
    x: 2 + (k % N) * cell,
    y: 2 + Math.floor(k / N) * cell,
  });
  const index = (p: Point) =>
    Math.min(N - 1, Math.max(0, Math.round((p.x - 2) / cell))) +
    Math.min(N - 1, Math.max(0, Math.round((p.y - 2) / cell))) * N;
  const first = index(start),
    goal = index(target);
  const candidates = [first];
  const previous = new Map<number, number>([[first, -1]]);
  let nearest = first,
    nearDist = distance(start, target);
  for (let at = 0; at < candidates.length; at++) {
    const k = candidates[at],
      from = k === first ? start : coord(k),
      d = distance(from, target);
    if (d < nearDist) {
      nearest = k;
      nearDist = d;
    }
    if (k === goal && straight(from, target, walls)) {
      nearest = k;
      break;
    }
    const row = Math.floor(k / N),
      col = k % N;
    for (const [dx, dy] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
    ]) {
      const i = col + dx,
        j = row + dy,
        next = i + j * N;
      if (
        i < 0 ||
        j < 0 ||
        i >= N ||
        j >= N ||
        previous.has(next) ||
        !straight(from, coord(next), walls)
      )
        continue;
      previous.set(next, k);
      candidates.push(next);
    }
  }
  const path: Point[] = [];
  for (let i = nearest; i !== first && i !== -1; i = previous.get(i) ?? -1)
    path.push(coord(i));
  path.reverse();
  if (straight(path.at(-1) ?? start, target, walls)) path.push(target);
  const result: Point[] = [];
  let begin = start;
  for (let i = 0; i < path.length; ) {
    let end = path.length - 1;
    while (end > i && !straight(begin, path[end], walls)) end--;
    result.push(path[end]);
    begin = path[end];
    i = end + 1;
  }
  return result.filter((p) => distance(p, start) > 0.15);
}

export function safeSpawn(point: Point, walls: Obstacle[]): Point {
  if (clearFloor(point, walls)) return point;
  let best: Point | undefined,
    minimum = Infinity;
  for (let y = 2; y <= 98; y += 2)
    for (let x = 2; x <= 98; x += 2) {
      const d = Math.hypot(x - point.x, y - point.y);
      if (d < minimum && clearFloor({ x, y }, walls)) {
        best = { x, y };
        minimum = d;
      }
    }
  return best ?? point;
}
