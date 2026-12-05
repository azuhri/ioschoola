import { themes, type RoomEnvironment } from '../studio/catalog';
import {
  assetProps,
  markers,
  hitAsset,
  hitMarker,
} from '../studio/draw-assets';
import {
  useEffect,
  useRef,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Footprints, Minus, Plus } from 'lucide-react';
import {
  AVATARS,
  Paint,
  avatarStyle,
  drawAvatar,
  furnishings,
  roomBase,
  obstacles,
  type Point,
} from './room-art';
import { clearFloor, distance, findWalk, safeSpawn } from './room-walk';
import type { Participant } from './types';
import './room-scene.css';

export { AVATARS };
export type RoomParticipant = Participant;
type Props = {
  environment?: RoomEnvironment;
  participants: Participant[];
  selfId: string;
  position: Point;
  onMove: (position: Point) => void;
  focus: boolean;
};
type Actor = Point & { angle: number; phase: number; pace: number };
type SceneProps = Props & { preview?: boolean };
const STILL: Point = { x: 45, y: 54 };
const CONTROL_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowleft',
  'arrowdown',
  'arrowright',
]);
const reducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AvatarPortrait({
  avatar,
  size = 42,
}: {
  avatar: string;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const a = avatarStyle(avatar);
    ctx.fillStyle = a.color + '28';
    ctx.fillRect(0, 0, size, size);
    const p = new Paint(ctx, size * 0.126, size * 0.5, size * 1.38);
    drawAvatar(p, 0, 0, avatar, Math.PI / 3, 0, 0, false);
  }, [avatar, size]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="cl-avatar-portrait"
      style={{ width: size, height: size }}
    />
  );
}
export function ClassroomPreview({
  avatar = 'lumut',
  environment,
}: {
  avatar?: string;
  environment?: RoomEnvironment;
}) {
  const sample: Participant = {
    id: 'preview',
    role: 'murid',
    avatar,
    name: '',
    x: STILL.x,
    y: STILL.y,
    hand: false,
    mic: false,
  };
  return (
    <Scene
      environment={environment}
      participants={[sample]}
      selfId="preview"
      focus={false}
      position={STILL}
      onMove={() => {}}
      preview
    />
  );
}
export default function RoomScene(props: Props) {
  return <Scene {...props} />;
}

function Scene(props: SceneProps) {
  const { preview = false } = props;
  const layoutKey = JSON.stringify(props.environment?.objects ?? null);
  const furniture = useMemo(
    () =>
      props.environment ? assetProps(props.environment.objects) : furnishings,
    [layoutKey],
  );
  const boundaries = useMemo(
    () =>
      props.environment
        ? furniture.flatMap((item) => (item.rect ? [item.rect] : []))
        : obstacles,
    [furniture],
  );
  const walls = useRef(boundaries);
  walls.current = boundaries;
  const arranged = useRef(furniture);
  arranged.current = furniture;
  const canvas = useRef<HTMLCanvasElement>(null),
    live = useRef(props),
    renderer = useRef<Paint | null>(null),
    emitted = useRef<Point | null>(null),
    keys = useRef(new Set<string>()),
    walk = useRef<Point[]>([]),
    local = useRef<Actor>({
      ...props.position,
      angle: Math.PI / 3,
      phase: 0,
      pace: 0,
    });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const tapOrigin = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<{ gap: number; zoom: number } | null>(null);
  const [zoom, setZoom] = useState(() =>
      !preview && matchMedia('(max-width: 760px)').matches ? 1.25 : 1,
    ),
    targetZoom = useRef(zoom),
    invalidate = useRef(true);
  live.current = props;
  targetZoom.current = zoom;
  invalidate.current = true;
  useEffect(() => {
    const next = safeSpawn(
      { x: props.position.x, y: props.position.y },
      walls.current,
    );
    if (!preview && distance(next, props.position) > 0.1) {
      Object.assign(local.current, next);
      walk.current = [];
      invalidate.current = true;
      emitted.current = next;
      live.current.onMove(next);
      return;
    }
    // A restored session may report a different floor tile on its first heartbeat.
    if (emitted.current && distance(emitted.current, next) < 0.015) return;
    if (distance(local.current, next) > 0.05) {
      Object.assign(local.current, next);
      walk.current = [];
      invalidate.current = true;
    }
  }, [props.position.x, props.position.y, props.selfId, boundaries, preview]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const theme = getComputedStyle(el);
    const color = (token: string) => theme.getPropertyValue('--rt-' + token).trim();
    const labelColors = {
      self: color('grape'),
      text: color('text'),
      surface: color('surface'),
      teacher: color('blush'),
    };
    const markerColors = {
      fill: color('hotspot-bg'),
      ink: color('hotspot-text'),
    };
    let finished = false,
      frame = 0,
      width = 0,
      height = 0,
      dpr = 1,
      prevTime = 0,
      lastMove = 0,
      lastTimestamp = 0;
    const off = document.createElement('canvas'),
      base = off.getContext('2d');
    let baseKey = '',
      zoomNow = 1;
    const current = (local.current = {
      ...safeSpawn(live.current.position, walls.current),
      angle: Math.PI / 3,
      phase: 0,
      pace: 0,
    });
    walk.current = [];
    emitted.current = null;
    keys.current.clear();
    const others = new Map<string, Actor>();
    let lastPublished: Point = { ...current };
    const resize = () => {
      const box = el.getBoundingClientRect();
      width = box.width;
      height = box.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      invalidate.current = true;
      baseKey = '';
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(el);
    resize();
    const clearKeys = () => keys.current.clear();
    window.addEventListener('blur', clearKeys);
    const remeasure = () => {
      invalidate.current = true;
    };
    document.fonts?.addEventListener('loadingdone', remeasure);
    function publish(t: number, force = false) {
      if (
        distance(lastPublished, current) > 0.025 &&
        (force || t - lastMove >= 65)
      ) {
        lastPublished = {
          x: Math.round(current.x * 100) / 100,
          y: Math.round(current.y * 100) / 100,
        };
        lastMove = t;
        emitted.current = lastPublished;
        live.current.onMove(lastPublished);
      }
    }
    function move(dt: number, t: number) {
      const input = keys.current,
        step = dt * 32,
        wasMoving = current.pace > 0.025;
      let u = 0,
        v = 0;
      if (input.size) {
        const sx =
            Number(input.has('arrowright') || input.has('d')) -
            Number(input.has('arrowleft') || input.has('a')),
          sy =
            Number(input.has('arrowdown') || input.has('s')) -
            Number(input.has('arrowup') || input.has('w'));
        u = sx + sy;
        v = sy - sx;
        walk.current = [];
      } else if (walk.current.length) {
        while (walk.current.length && distance(current, walk.current[0]) < 0.26)
          walk.current.shift();
        const next = walk.current[0];
        if (next) {
          u = next.x - current.x;
          v = next.y - current.y;
        }
      }
      const len = Math.hypot(u, v);
      if (len > 0) {
        const speed = input.size ? step : Math.min(step, len);
        let nx = current.x + (u / len) * speed,
          ny = current.y + (v / len) * speed;
        if (!clearFloor({ x: nx, y: ny }, walls.current)) {
          if (clearFloor({ x: nx, y: current.y }, walls.current))
            ny = current.y;
          else if (clearFloor({ x: current.x, y: ny }, walls.current))
            nx = current.x;
          else {
            nx = current.x;
            ny = current.y;
          }
        }
        const delta = Math.hypot(nx - current.x, ny - current.y);
        if (delta > 0.002) {
          current.angle = Math.atan2(ny - current.y, nx - current.x);
          current.x = nx;
          current.y = ny;
          current.phase += delta * 0.9;
          current.pace = 1;
          publish(t);
          return true;
        }
      }
      current.pace = 0;
      if (wasMoving) publish(t, true);
      return wasMoving;
    }
    function nameplate(
      p: Paint,
      person: Participant,
      actor: Actor,
      mine: boolean,
      reserved: Array<{ x: number; y: number; w: number }>,
    ) {
      const c = p.ctx;
      let [cx, cy] = p.xy(actor.x, actor.y, 12.0),
        font = width < 490 ? 10 : 11;
      c.font = '700 ' + font + 'px "Nunito Sans",system-ui,sans-serif';
      let label =
        person.name.length > 16 ? person.name.slice(0, 15) + '…' : person.name;
      if (mine) label += ' · Anda';
      const prefix = person.role === 'guru' ? '✦ ' : '';
      label = prefix + label + (person.hand ? ' ✋' : '');
      const sw = c.measureText(label).width + 12,
        sh = font + 7;
      cx = Math.max(sw * 0.5 + 2, Math.min(width - sw * 0.5 - 2, cx));
      cy -= sh * 0.4;
      for (
        let level = 0;
        level < 4 &&
        reserved.some(
          (q) =>
            Math.abs(q.x - cx) < (q.w + sw) * 0.5 + 2 &&
            Math.abs(q.y - cy) < sh + 1,
        );
        level++
      )
        cy -= sh + 2;
      cy = Math.max(10, cy);
      reserved.push({ x: cx, y: cy, w: sw });
      c.fillStyle = mine
        ? labelColors.self
        : person.role === 'guru'
          ? labelColors.teacher
          : labelColors.surface;
      c.beginPath();
      c.roundRect(cx - sw / 2, cy - sh / 2, sw, sh, sh * 0.5);
      c.fill();
      c.fillStyle = mine
        ? labelColors.surface
        : person.role === 'guru'
          ? labelColors.self
          : labelColors.text;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, cx, cy + 0.6);
    }
    function ring(
      p: Paint,
      a: Actor,
      r: number,
      color: string,
      stroke: boolean,
    ) {
      const c = p.ctx;
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const n = (i * Math.PI) / 32,
          xy = p.xy(a.x + r * Math.cos(n), a.y + r * Math.sin(n), 0.28);
        if (i) c.lineTo(...xy);
        else c.moveTo(...xy);
      }
      c.closePath();
      if (stroke) {
        c.strokeStyle = color;
        c.setLineDash([4, 5]);
        c.lineWidth = 1.15;
        c.stroke();
        c.setLineDash([]);
      } else {
        c.fillStyle = color;
        c.fill();
      }
    }
    function draw(t: number) {
      if (finished) return;
      frame = requestAnimationFrame(draw);
      if (!width || !height || document.hidden) return;
      const dt = Math.min(0.06, (t - (prevTime || t)) / 1000);
      prevTime = t;
      const { participants, selfId, focus } = live.current;
      const moved = preview ? false : move(dt, t);
      let remoteMoves = false;
      const people = participants.map((person) => {
        if (person.id === selfId) return { person, actor: current };
        let actor = others.get(person.id);
        if (!actor) {
          actor = {
            x: person.x,
            y: person.y,
            angle: Math.PI / 3,
            phase: 0,
            pace: 0,
          };
          others.set(person.id, actor);
        }
        const dx = person.x - actor.x,
          dy = person.y - actor.y,
          dist = Math.hypot(dx, dy);
        if (dist > 0.065) {
          const stride = Math.min(
            dist,
            Math.max(dt * 15, dt * Math.min(65, dist * 7)),
          );
          actor.x += (dx / dist) * stride;
          actor.y += (dy / dist) * stride;
          actor.angle = Math.atan2(dy, dx);
          actor.phase += stride * 0.9;
          actor.pace = 1;
          remoteMoves = true;
        } else {
          if (actor.pace) remoteMoves = true;
          actor.x = person.x;
          actor.y = person.y;
          actor.pace = 0;
        }
        return { person, actor };
      });
      for (const id of others.keys())
        if (!participants.some((p) => p.id === id)) others.delete(id);
      const zoomChanged = Math.abs(zoomNow - targetZoom.current) > 0.002;
      if (zoomChanged)
        zoomNow +=
          Math.sign(targetZoom.current - zoomNow) *
          Math.min(Math.abs(targetZoom.current - zoomNow), dt * 3);
      else zoomNow = targetZoom.current;
      if (!invalidate.current && !moved && !remoteMoves && !zoomChanged) return;
      if (t - lastTimestamp < 16 && lastTimestamp) return;
      lastTimestamp = t;
      invalidate.current = false;
      const scale = Math.min((width - 20) / 197, (height - 17) / 118) * zoomNow;
      const blend = Math.max(0, Math.min(1, (zoomNow - 1) / 0.65));
      const ox = width / 2 - (current.x - current.y) * 0.94 * scale * blend,
        oy =
          height * 0.5 -
          32.2 * scale -
          ((current.x + current.y) * 0.435 - 2 - 32.2) * scale * blend;
      const p = (renderer.current = new Paint(ctx!, scale, ox, oy));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, width, height);
      const key = [
        width,
        height,
        scale.toFixed(3),
        ox.toFixed(2),
        oy.toFixed(2),
        focus,
        live.current.environment?.theme,
      ].join('/');
      if (base) {
        if (baseKey !== key) {
          off.width = el!.width;
          off.height = el!.height;
          base.setTransform(dpr, 0, 0, dpr, 0, 0);
          roomBase(
            new Paint(base, scale, ox, oy),
            focus,
            live.current.environment?.theme,
          );
          baseKey = key;
        }
        ctx!.drawImage(off, 0, 0, width, height);
      } else roomBase(p, focus, live.current.environment?.theme);
      if (!preview) {
        ring(
          p,
          current,
          23,
          focus ? 'rgba(184,145,65,.055)' : labelColors.self + '10',
          false,
        );
        ring(
          p,
          current,
          23,
          focus ? 'rgba(154,122,57,.43)' : labelColors.self + '66',
          true,
        );
        p.disk(current.x, current.y, 3.55, 3.55, 0.3, labelColors.surface);
        p.disk(current.x, current.y, 3.17, 3.17, 0.31, labelColors.self);
        const to = walk.current.at(-1);
        if (to) {
          const [x, y] = p.xy(to.x, to.y, 0.31);
          ctx!.strokeStyle = labelColors.self;
          ctx!.lineWidth = 1.65;
          ctx!.beginPath();
          ctx!.ellipse(x, y, 2.4 * scale, 1.25 * scale, 0, 0, Math.PI * 2);
          ctx!.stroke();
        }
      }
      const sorted = people.sort(
        (a, b) => a.actor.x + a.actor.y - b.actor.x - b.actor.y,
      );
      let i = 0;
      const renderActor = ({
        person,
        actor,
      }: {
        person: Participant;
        actor: Actor;
      }) =>
        drawAvatar(
          p,
          actor.x,
          actor.y,
          person.avatar,
          actor.angle,
          actor.phase,
          reducedMotion() ? 0 : actor.pace,
          person.hand,
        );
      arranged.current.forEach((obj) => {
        while (
          i < sorted.length &&
          sorted[i].actor.x + sorted[i].actor.y <= obj.depth
        )
          renderActor(sorted[i++]);
        obj.draw(p);
      });
      while (i < sorted.length) renderActor(sorted[i++]);
      if (live.current.environment)
        markers(p, live.current.environment.objects, markerColors);
      if (!preview) {
        const reserved: Array<{ x: number; y: number; w: number }> = [];
        for (const { person, actor } of [...sorted].reverse())
          nameplate(p, person, actor, person.id === selfId, reserved);
      }
      el!.dataset.worldX = current.x.toFixed(2);
      el!.dataset.worldY = current.y.toFixed(2);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      finished = true;
      cancelAnimationFrame(frame);
      keys.current.clear();
      renderer.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('blur', clearKeys);
      document.fonts?.removeEventListener('loadingdone', remeasure);
    };
  }, [props.selfId, preview]);
  const onKey = (
    event: ReactKeyboardEvent<HTMLCanvasElement>,
    down: boolean,
  ) => {
    const key = event.key.toLowerCase();
    if (preview || !CONTROL_KEYS.has(key)) return;
    event.preventDefault();
    if (down) keys.current.add(key);
    else keys.current.delete(key);
  };
  const endGesture = (id: number) => {
    pointers.current.delete(id);
    tapOrigin.current = null;
    pinch.current = null;
  };
  function walkTo(e: ReactPointerEvent<HTMLCanvasElement>) {
    const p = renderer.current;
    if (!p) return;
    const el = e.currentTarget,
      b = el.getBoundingClientRect(),
      sx = e.clientX - b.left,
      sy = e.clientY - b.top;
    const target = live.current.environment?.objects
      .filter((obj) => obj.interaction)
      .sort((a, b) => b.x + b.y - a.x - a.y)
      .find((obj) => hitMarker(p, obj, sx, sy) || hitAsset(p, obj, sx, sy));
    const to = target ?? p.floor(sx, sy);
    if (to.x < -5 || to.y < -5 || to.x > 105 || to.y > 105) return;
    el.focus({ preventScroll: true });
    walk.current = findWalk(local.current, to, walls.current);
    invalidate.current = true;
  }
  return (
    <div
      className={'cl-room-stage' + (preview ? ' cl-room-preview' : '')}
      style={
        props.environment
          ? { backgroundColor: themes[props.environment.theme].back }
          : undefined
      }
    >
      <canvas
        ref={canvas}
        className="cl-room-canvas"
        role="img"
        aria-label={
          preview
            ? 'Pratinjau ruang kelas dan karakter Anda'
            : 'Ruang kelas 3D. Gunakan tombol panah atau WASD untuk berjalan, atau pilih posisi di lantai.'
        }
        tabIndex={preview ? -1 : 0}
        onKeyDown={(e) => onKey(e, true)}
        onKeyUp={(e) => onKey(e, false)}
        onBlur={() => keys.current.clear()}
        onPointerDown={(e) => {
          if (preview || e.button !== 0) return;
          if (e.pointerType === 'mouse') {
            walkTo(e);
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 1) {
            tapOrigin.current = { x: e.clientX, y: e.clientY };
          } else {
            tapOrigin.current = null;
            if (pointers.current.size === 2) {
              const [a, b] = Array.from(pointers.current.values());
              pinch.current = {
                gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
                zoom: targetZoom.current,
              };
            }
          }
        }}
        onPointerMove={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          const point = { x: e.clientX, y: e.clientY };
          pointers.current.set(e.pointerId, point);
          if (tapOrigin.current && distance(point, tapOrigin.current) > 10)
            tapOrigin.current = null;
          if (!pinch.current || pointers.current.size !== 2) return;
          const [a, b] = Array.from(pointers.current.values());
          const ratio = Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.gap;
          setZoom(Math.min(1.7, Math.max(1, pinch.current.zoom * ratio)));
        }}
        onPointerUp={(e) => {
          if (!pointers.current.has(e.pointerId)) return;
          const start = tapOrigin.current;
          if (start && distance(start, { x: e.clientX, y: e.clientY }) <= 10)
            walkTo(e);
          endGesture(e.pointerId);
        }}
        onLostPointerCapture={(e) => endGesture(e.pointerId)}
        onPointerCancel={(e) => endGesture(e.pointerId)}
      />
      {!preview && (
        <div className="cl-room-tools">
          <span className="cl-move-hint">
            <Footprints size={14} />{' '}
            <span className="cl-hint-full">
              Klik lantai atau gunakan tombol panah
            </span>
            <span className="cl-hint-small">Ketuk lantai untuk berjalan</span>
          </span>
          <div className="cl-scene-zoom" aria-label="Zoom ruang kelas">
            <button
              type="button"
              disabled={zoom <= 1}
              aria-label="Perkecil ruang kelas"
              onClick={() =>
                setZoom((z) => Math.max(1, Math.round((z - 0.35) * 100) / 100))
              }
            >
              <Minus size={16} />
            </button>
            <button
              type="button"
              disabled={zoom >= 1.7}
              aria-label="Perbesar ruang kelas"
              onClick={() =>
                setZoom((z) =>
                  Math.min(1.7, Math.round((z + 0.35) * 100) / 100),
                )
              }
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
