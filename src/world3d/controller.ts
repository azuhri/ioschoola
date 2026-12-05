import {
  GEO,
  groundDistance,
  nearestStation,
  routeTo,
  walkable,
  type GroundPoint,
  type Station,
} from './geography';

const positionKey = 'ruang-tumbuh:world-position:v1';
function restore(): GroundPoint & { heading: number } {
  try {
    const saved = JSON.parse(sessionStorage.getItem(positionKey) || 'null');
    if (saved && walkable(saved) && Number.isFinite(saved.heading))
      return saved;
  } catch {
    /* Storage is optional in restricted browsers. */
  }
  return { ...GEO.spawn, heading: 2.8 };
}

export class Explorer {
  position = restore();
  moving = false;
  target: Station | null = null;
  nearby: Station | null = nearestStation(this.position);
  private waypoints: GroundPoint[] = [];
  private step = 0;

  walkTo(point: GroundPoint, station: Station | null = null) {
    const path = routeTo(this.position, point);
    if (!path.length) return false;
    this.waypoints = path;
    this.step = 0;
    this.target = station;
    return true;
  }
  persist() {
    try {
      sessionStorage.setItem(positionKey, JSON.stringify(this.position));
    } catch {
      /* Session can run without storage. */
    }
  }
  tick(dt: number, lateral: number, forward: number, yaw: number) {
    const stride = Math.min(0.08, dt) * 5.5;
    const oldX = this.position.x,
      oldZ = this.position.z;
    const manual = Math.hypot(lateral, forward);
    if (manual > 0.04) {
      this.waypoints = [];
      this.target = null;
      const denominator = Math.max(1, manual);
      const dx =
        (stride * (lateral * Math.cos(yaw) - forward * Math.sin(yaw))) /
        denominator;
      const dz =
        (stride * (-lateral * Math.sin(yaw) - forward * Math.cos(yaw))) /
        denominator;
      const next = { x: oldX + dx, z: oldZ + dz };
      if (walkable(next)) Object.assign(this.position, next);
      else if (walkable({ x: next.x, z: oldZ })) this.position.x = next.x;
      else if (walkable({ x: oldX, z: next.z })) this.position.z = next.z;
    } else {
      // Use the remaining stride after a waypoint so bridges don't introduce a pause.
      let remaining = stride;
      while (remaining > 0 && this.step < this.waypoints.length) {
        const next = this.waypoints[this.step];
        const distance = groundDistance(this.position, next);
        if (distance <= remaining) {
          this.position.x = next.x;
          this.position.z = next.z;
          remaining -= distance;
          this.step++;
        } else {
          this.position.x +=
            ((next.x - this.position.x) * remaining) / distance;
          this.position.z +=
            ((next.z - this.position.z) * remaining) / distance;
          remaining = 0;
        }
      }
      if (this.step >= this.waypoints.length) this.target = null;
    }
    const dx = this.position.x - oldX,
      dz = this.position.z - oldZ;
    this.moving = Math.hypot(dx, dz) > 0.0001;
    if (this.moving) {
      const turn = Math.atan2(dx, dz) - this.position.heading;
      this.position.heading +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 16);
    }
    this.nearby = nearestStation(this.position);
  }
}
