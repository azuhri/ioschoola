import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointer } from 'react';
import {
  ArrowUpRight,
  Camera,
  Mountain,
  BookOpen,
  Check,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Flag,
  Footprints,
  HelpCircle,
  SlidersHorizontal,
  MapPin,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  FlaskConical,
  X,
} from 'lucide-react';
import { WorldMap } from '../world/WorldMap';
import { Explorer } from './controller';
import { GEO, stationIds, type Station } from './geography';
import { createCampusScene } from './scene';
import { createSoftwareCampusScene } from './software-scene';
import './world3d.css';

const stations = {
  attendance: {
    name: 'Pos Hadir',
    activity: 'Check-in & check-out',
    enter: 'Buka kehadiran',
    icon: Flag,
    y: 4.4,
  },
  material: {
    name: 'Rumah Ilmu',
    activity: 'Materi & kelas live',
    enter: 'Buka materi',
    icon: BookOpen,
    y: 6.2,
  },
  exam: {
    name: 'Observatorium',
    activity: 'Ujian & hasil belajar',
    enter: 'Buka ujian',
    icon: ClipboardCheck,
    y: 5.3,
  },
} as const;
type CampusScene = ReturnType<typeof createCampusScene>;
type Props = {
  completed: string[];
  onVisit: (station: Station) => void;
  onReady?: () => void;
  onExperiment?: () => void;
  onClassroom?: () => void;
  className?: string;
};
type Place = { nearby: Station | null; target: Station | null; area: string };
function areaName(x: number) {
  if (x < -10) return 'Pulau perkemahan';
  if (x < -6.1) return 'Jembatan barat';
  if (x > 10) return 'Pulau observatorium';
  if (x > 6.1) return 'Jembatan timur';
  return 'Halaman Rumah Ilmu';
}
const navigationKeys = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
];
const direction = (set: Set<string>, a: string, b: string) =>
  Number(set.has(a) || set.has(b));

export function World3D({
  completed,
  onVisit,
  onReady,
  onExperiment,
  onClassroom,
  className = '',
}: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<Partial<Record<Station, HTMLButtonElement | null>>>({});
  const scene = useRef<CampusScene | null>(null);
  const previousCamera = useRef<ReturnType<CampusScene['cameraPose']> | null>(
    null,
  );
  const explorer = useRef<Explorer | null>(null);
  const stick = useRef({ x: 0, y: 0, id: -1 });
  const stickCap = useRef<HTMLSpanElement>(null);
  const callbacks = useRef({ onVisit, onReady, completed });
  callbacks.current = { onVisit, onReady, completed };

  const [place, setPlace] = useState<Place>({
    nearby: null,
    target: null,
    area: 'Halaman Rumah Ilmu',
  });
  const [ready, setReady] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const [backend, setBackend] = useState<'webgl' | 'software' | 'map'>('webgl');
  const [help, setHelp] = useState(false);
  const [cameraTools, setCameraTools] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [following, setFollowing] = useState(true);
  const [notice, setNotice] = useState('');
  const noticeTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inform = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimeout.current) clearTimeout(noticeTimeout.current);
    noticeTimeout.current = setTimeout(() => setNotice(''), 2300);
  }, []);

  const go = useCallback(
    (id: Station) => {
      const player = explorer.current;
      if (!player) return;
      setHelp(false);
      setCameraTools(false);
      setNotice('');
      if (!player.walkTo(GEO.doors[id], id))
        inform('Jalur ke pos ini belum dapat dilalui.');
    },
    [inform],
  );
  const visit = useCallback(() => {
    const player = explorer.current;
    if (!player?.nearby || (player.target && player.target !== player.nearby))
      return;
    player.persist();
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    callbacks.current.onVisit(player.nearby);
  }, []);

  // Delay the costly GPU allocation until the mounted canvas survives React's
  // development-mode setup/cleanup probe.
  useEffect(() => {
    const id = requestAnimationFrame(() => setCanRender(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    scene.current?.setCompleted(completed);
  }, [completed.join('|')]);

  useEffect(() => {
    const surface = canvas.current,
      parent = frame.current;
    if (!canRender || backend === 'map' || !surface || !parent) return;
    // Only the drawing surface changes when a graphics backend fails. Keep the
    // same explorer object so an in-flight walk and its destination survive.
    const player = explorer.current ?? new Explorer();
    explorer.current = player;
    let current: CampusScene | null = null;
    let transitioning = false;
    const failover = () => {
      if (transitioning) return;
      transitioning = true;
      player.persist();
      setReady(false);
      if (backend === 'webgl') {
        setBackend('software');
      } else {
        setExpanded(false);
        setBackend('map');
      }
    };
    try {
      if (backend === 'webgl') {
        // Reuse this same context for Three.js. A denied context switches
        // straight to the software renderer without constructing a GPU scene.
        const gl = surface.getContext('webgl2', {
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
        if (!gl || gl.isContextLost()) {
          failover();
          return;
        }
        current = createCampusScene(surface);
      } else {
        current = createSoftwareCampusScene(surface);
      }
      current.setCompleted(callbacks.current.completed);
      current.setAvatar(
        player.position.x,
        player.position.z,
        player.position.heading,
        false,
      );
      if (previousCamera.current) {
        current.restoreCamera(previousCamera.current);
        setFollowing(previousCamera.current.follow);
      } else {
        current.cameraFollow();
        setFollowing(true);
      }
      scene.current = current;
    } catch {
      try {
        current?.dispose();
      } catch {
        /* An invalid context may already be released. */
      }
      failover();
      return;
    }
    const view = current;
    const keys = new Set<string>();
    let alive = true,
      visible = true,
      animation = 0,
      last = 0,
      elapsed = 0;
    let previous: Place | null = null;
    const resize = () => {
      const { width, height } = parent.getBoundingClientRect();
      if (!width || !height || transitioning) return;
      try {
        view.resize(width, height);
      } catch {
        failover();
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    const visibility = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    visibility.observe(parent);

    const placeLabels = () => {
      for (const id of stationIds) {
        const element = labels.current[id];
        if (!element) continue;
        const island = GEO.islands.find((i) => i.station === id)!;
        const p = view.project(island.x, stations[id].y, island.z - 1);
        const margin = parent.clientWidth < 560 ? 15 : 42;
        const hidden =
          !p.visible ||
          p.x < margin ||
          p.x > parent.clientWidth - margin ||
          p.y < 27 ||
          p.y > parent.clientHeight - 21;
        element.hidden = hidden;
        if (!hidden) {
          element.style.left = p.x.toFixed(1) + 'px';
          element.style.top = p.y.toFixed(1) + 'px';
        }
      }
    };
    const tick = (time: number) => {
      if (!alive || transitioning) return;
      animation = requestAnimationFrame(tick);
      if (
        !visible ||
        document.hidden ||
        document.querySelector('dialog[open]')
      ) {
        keys.clear();
        last = time;
        return;
      }
      if (backend === 'software' && last && time - last < 1000 / 30 - 1) return;
      const dt = Math.max(0, Math.min((time - (last || time)) / 1000, 0.08));
      last = time;
      elapsed += dt;
      const side =
        direction(keys, 'ArrowRight', 'KeyD') -
        direction(keys, 'ArrowLeft', 'KeyA') +
        stick.current.x;
      const forward =
        direction(keys, 'ArrowUp', 'KeyW') -
        direction(keys, 'ArrowDown', 'KeyS') -
        stick.current.y;
      player.tick(dt, side, forward, view.cameraYaw());
      view.setAvatar(
        player.position.x,
        player.position.z,
        player.position.heading,
        player.moving,
      );
      const area = areaName(player.position.x);
      if (
        !previous ||
        previous.nearby !== player.nearby ||
        previous.target !== player.target ||
        previous.area !== area
      ) {
        previous = { nearby: player.nearby, target: player.target, area };
        setPlace(previous);
        view.setSelected(player.target ?? player.nearby);
      }
      try {
        view.render(elapsed, dt);
        placeLabels();
      } catch {
        failover();
        return;
      }
      // Position values also expose the current pose to UI regression tests.
      surface.dataset.worldX = player.position.x.toFixed(2);
      surface.dataset.worldZ = player.position.z.toFixed(2);
      surface.dataset.cameraYaw = view.cameraYaw().toFixed(3);
    };
    animation = requestAnimationFrame(tick);
    if (!transitioning) {
      setReady(true);
      callbacks.current.onReady?.();
    }
    const focusCanvas = () => surface.focus({ preventScroll: true });
    focusCanvas();
    const resetInput = () => {
      keys.clear();
      stick.current = { x: 0, y: 0, id: -1 };
      if (stickCap.current) stickCap.current.style.transform = '';
    };
    const keyDown = (e: KeyboardEvent) => {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('dialog[open]')
      )
        return;
      if (!panel.current?.contains(document.activeElement)) return;
      if (navigationKeys.includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
      } else if (e.code === 'KeyE' && !e.repeat) {
        e.preventDefault();
        visit();
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const onVisibility = () => {
      if (document.hidden) {
        resetInput();
        player.persist();
      }
    };
    const onBlur = () => {
      resetInput();
      player.persist();
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!panel.current?.contains(e.relatedTarget as Node | null))
        resetInput();
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      if (alive) failover();
    };
    const lossEvent = backend === 'webgl' ? 'webglcontextlost' : 'contextlost';
    surface.addEventListener(lossEvent, onLost);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    const owner = panel.current;
    owner?.addEventListener('focusout', onFocusOut);

    type Pointer = {
      x: number;
      y: number;
      startX: number;
      startY: number;
      moved: boolean;
    };
    const pointers = new Map<number, Pointer>();
    let pinchLength = 0;
    const pinchDistance = () => {
      const [first, second] = [...pointers.values()];
      return first && second
        ? Math.hypot(first.x - second.x, first.y - second.y)
        : 0;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      focusCanvas();
      setHelp(false);
      setCameraTools(false);
      pointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      });
      surface.setPointerCapture(e.pointerId);
      if (pointers.size === 2) {
        for (const p of pointers.values()) p.moved = true;
        pinchLength = pinchDistance();
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2) {
        const distance = pinchDistance();
        if (pinchLength > 1 && distance > 1) view.zoom(distance / pinchLength);
        pinchLength = distance;
        return;
      }
      if (Math.hypot(p.x - p.startX, p.y - p.startY) > 5) p.moved = true;
      if (p.moved) {
        surface.classList.add('is-orbiting');
        view.rotate(-dx * 0.0075, dy * 0.004);
      }
    };
    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size === 0) surface.classList.remove('is-orbiting');
      if (!p || p.moved || e.type !== 'pointerup') return;
      const hit = view.hitTest(e.clientX, e.clientY);
      if (hit?.station) {
        go(hit.station);
        return;
      }
      if (!hit || !player.walkTo(hit))
        inform('Pilih daratan, jembatan, atau salah satu pos.');
    };
    const wheel = (e: WheelEvent) => {
      if (document.activeElement !== surface && !e.ctrlKey) return;
      e.preventDefault();
      view.zoom(Math.exp(-Math.max(-180, Math.min(180, e.deltaY)) * 0.0018));
    };
    surface.addEventListener('pointerdown', down);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerup', up);
    surface.addEventListener('pointercancel', up);
    surface.addEventListener('wheel', wheel, { passive: false });
    return () => {
      alive = false;
      cancelAnimationFrame(animation);
      observer.disconnect();
      visibility.disconnect();
      surface.removeEventListener(lossEvent, onLost);
      surface.removeEventListener('pointerdown', down);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerup', up);
      surface.removeEventListener('pointercancel', up);
      surface.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      owner?.removeEventListener('focusout', onFocusOut);
      player.persist();
      previousCamera.current = view.cameraPose();
      scene.current = null;
      resetInput();
      if (noticeTimeout.current) clearTimeout(noticeTimeout.current);
      view.dispose();
    };
  }, [canRender, backend, go, inform, visit]);

  useEffect(() => {
    const changed = () =>
      setExpanded(document.fullscreenElement === panel.current);
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHelp(false);
        setCameraTools(false);
        if (!document.fullscreenElement) setExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', changed);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      window.removeEventListener('keydown', esc);
    };
  }, []);
  useEffect(() => {
    if (!expanded) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [expanded]);
  async function toggleFull() {
    if (expanded) {
      setExpanded(false);
      if (document.fullscreenElement)
        await document.exitFullscreen().catch(() => {});
    } else {
      setExpanded(true);
      try {
        await panel.current?.requestFullscreen?.();
      } catch {
        /* CSS provides expanded view on browsers without native fullscreen. */
      }
    }
  }

  function moveStick(event: ReactPointer<HTMLDivElement>) {
    if (event.pointerId !== stick.current.id) return;
    const box = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - box.left - box.width / 2) / (box.width * 0.3);
    const dy = (event.clientY - box.top - box.height / 2) / (box.height * 0.3);
    const length = Math.max(1, Math.hypot(dx, dy));
    stick.current.x = dx / length;
    stick.current.y = dy / length;
    if (stickCap.current)
      stickCap.current.style.transform =
        'translate(' +
        stick.current.x * 19 +
        'px,' +
        stick.current.y * 19 +
        'px)';
  }
  function releaseStick(e: ReactPointer<HTMLDivElement>) {
    if (e.pointerId !== stick.current.id) return;
    stick.current = { x: 0, y: 0, id: -1 };
    if (stickCap.current) stickCap.current.style.transform = '';
  }
  if (backend === 'map')
    return (
      <div className="wd-fallback">
        <div className="wd-fallback-notice">
          <Compass size={22} />
          <div>
            <strong>Peta interaktif aktif</strong>
            <p>
              Kanvas grafis 3D belum tersedia di browser ini. Pilih pos untuk
              melanjutkan belajar.
            </p>
          </div>
          <button
            onClick={() => {
              setReady(false);
              setBackend('webgl');
            }}
          >
            Coba 3D lagi
          </button>
        </div>
        <WorldMap expanded completed={completed} onVisit={onVisit} />
      </div>
    );

  const station = place.target ?? place.nearby;
  const info = station ? stations[station] : null;
  const canEnter =
    !!place.nearby && (!place.target || place.nearby === place.target);
  const Icon = info?.icon ?? Compass;
  return (
    <div
      ref={panel}
      className={['wd-panel', expanded ? 'wd-expanded' : '', className].join(
        ' ',
      )}
    >
      <div ref={frame} className="wd-frame">
        <canvas
          key={backend}
          data-renderer={backend}
          ref={canvas}
          className="wd-canvas"
          data-camera-mode={following ? 'character' : 'panorama'}
          tabIndex={0}
          aria-label="Dunia 3D Kepulauan Ilmu"
          aria-describedby="world-instructions"
        />
        {!ready && (
          <div className="wd-loading">
            <Compass size={23} /> Membuka kampus…
          </div>
        )}
        <div className="wd-labels" aria-hidden="true">
          {stationIds.map((id) => {
            const LabelIcon = stations[id].icon;
            return (
              <button
                hidden
                key={id}
                type="button"
                aria-label={'Tuju ' + stations[id].name}
                tabIndex={-1}
                className={
                  'wd-pin wd-' +
                  id +
                  (completed.includes(id) ? ' wd-complete' : '')
                }
                ref={(el) => {
                  labels.current[id] = el;
                }}
                onClick={() => go(id)}
              >
                <span>
                  {completed.includes(id) ? (
                    <Check size={13} />
                  ) : (
                    <LabelIcon size={13} />
                  )}
                </span>
                <b>{stations[id].name}</b>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="wd-camera-mode"
          disabled={!ready}
          aria-label={following ? 'Panorama' : 'Kamera karakter'}
          title={
            following
              ? 'Lihat panorama ketiga pulau'
              : 'Dekatkan kamera dan ikuti Nara'
          }
          onClick={() => {
            if (following) scene.current?.resetCamera();
            else scene.current?.cameraFollow();
            setFollowing(!following);
          }}
        >
          {following ? <Mountain size={16} /> : <Camera size={16} />}
          <span>{following ? 'Panorama' : 'Ikuti Nara'}</span>
        </button>
        <div className={'wd-tools' + (cameraTools ? ' wd-tools-open' : '')} aria-label="Pengaturan kamera">
          <button
            type="button"
            className="wd-tool-trigger"
            aria-label="Kontrol kamera"
            aria-expanded={cameraTools}
            onClick={() => { setCameraTools(!cameraTools); setHelp(false); }}
          >
            <SlidersHorizontal size={19} />
          </button>
          <div className="wd-tool-options">
            <button
              type="button"
              aria-label="Perbesar"
              title="Perbesar"
              onClick={() => scene.current?.zoom(1.22)}
            >
              <Plus size={17} />
            </button>
            <button
              type="button"
              aria-label="Perkecil"
              title="Perkecil"
              onClick={() => scene.current?.zoom(1 / 1.22)}
            >
              <Minus size={17} />
            </button>
            <button
              type="button"
              aria-label="Putar kamera ke kiri"
              title="Putar kamera"
              onClick={() => scene.current?.rotate(-Math.PI / 6)}
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              aria-label="Atur ulang kamera"
              title="Atur ulang kamera"
              onClick={() => {
                scene.current?.resetCamera();
                setFollowing(false);
              }}
            >
              <Compass size={16} />
            </button>
          </div>
          <button
            type="button"
            className="wd-full-trigger"
            aria-label={expanded ? 'Keluar layar penuh' : 'Layar penuh'}
            title={expanded ? 'Keluar layar penuh' : 'Layar penuh'}
            onClick={() => void toggleFull()}
          >
            {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
        <button
          className="wd-help-trigger"
          type="button"
          title="Panduan kontrol"
          aria-label="Panduan kontrol"
          aria-expanded={help}
          onClick={() => { setHelp(!help); setCameraTools(false); }}
        >
          <HelpCircle size={16} />
        </button>
        {help && (
          <div
            className="wd-help"
            role="region"
            aria-label="Panduan kontrol kampus"
          >
            <div>
              <strong>Kontrol penjelajah</strong>
              <button aria-label="Tutup panduan" onClick={() => setHelp(false)}>
                <X size={14} />
              </button>
            </div>
            <p className="wd-desktop-guide">
              <kbd>W A S D</kbd> atau tombol panah untuk berjalan. Gunakan{' '}
              <kbd>E</kbd> saat berada di pintu.
            </p>
            <p className="wd-touch-guide">Geser joystick untuk berjalan. Saat tiba di pintu, ketuk kegiatan di bawah peta.</p>
            <p>
              Klik atau ketuk tanah untuk berjalan ke titik itu. Pilih bangunan
              atau pos untuk mengikuti jalur ke pintunya.
            </p>
            <p>
              Seret untuk memutar kamera. Cubit dengan dua jari atau gunakan +
              dan − untuk mengatur jarak.
            </p>
          </div>
        )}
        <div
          className="wd-stick"
          aria-label="Joystick untuk menggerakkan karakter"
          onPointerDown={(e) => {
            if (stick.current.id !== -1) return;
            e.preventDefault();
            canvas.current?.focus({ preventScroll: true });
            e.currentTarget.setPointerCapture(e.pointerId);
            stick.current.id = e.pointerId;
            moveStick(e);
          }}
          onPointerMove={moveStick}
          onPointerUp={releaseStick}
          onPointerCancel={releaseStick}
          onLostPointerCapture={releaseStick}
        >
          <ChevronUp size={11} className="wd-dir up" />
          <ChevronUp size={11} className="wd-dir right" />
          <ChevronUp size={11} className="wd-dir down" />
          <ChevronUp size={11} className="wd-dir left" />
          <span ref={stickCap} />
        </div>
        <div id="world-instructions" className="wd-hint">
          <span className="wd-hint-desktop">
            <kbd>WASD</kbd> atau <kbd>↑↓←→</kbd> jalan <i /> Seret untuk memutar
          </span>
          <span className="wd-hint-touch">Ketuk pos untuk berjalan</span>
        </div>
        {!!notice && (
          <div className="wd-notice" role="status">
            {notice}
          </div>
        )}
      </div>

      <div className="wd-arrival" aria-live="polite" aria-atomic="true">
        <div className={'wd-location-symbol wd-' + (station ?? 'idle')}>
          <Icon size={21} />
        </div>
        <div className="wd-position">
          <small>
            {place.target && !canEnter
              ? 'Sedang berjalan menuju'
              : canEnter
                ? 'Di pintu masuk'
                : 'Lokasi Nara'}
            {backend === 'software' && (
              <span
                className="wd-light-mode"
                title="Kampus dirender menggunakan prosesor perangkat"
              >
                Mode 3D ringan
              </span>
            )}
          </small>
          <strong>{info?.name ?? place.area}</strong>
          <span>
            {info?.activity ??
              'Pilih pos atau arahkan karakter ke sebuah bangunan.'}
          </span>
        </div>
        {canEnter && place.nearby === 'material' && onClassroom && (
          <button
            type="button"
            className="wd-enter wd-join"
            onClick={() => {
              explorer.current?.persist();
              setExpanded(false);
              if (document.fullscreenElement)
                void document.exitFullscreen().catch(() => {});
              onClassroom();
            }}
          >
            Masuk kelas bersama
          </button>
        )}
        {canEnter && place.nearby === 'material' && onExperiment && (
          <button
            type="button"
            className="wd-lab"
            onClick={() => {
              explorer.current?.persist();
              setExpanded(false);
              if (document.fullscreenElement)
                void document.exitFullscreen().catch(() => {});
              onExperiment();
            }}
          >
            <FlaskConical size={15} /> Buka lab siklus air
          </button>
        )}
        {canEnter && place.nearby && (
          <button type="button" className="wd-enter" onClick={visit}>
            {stations[place.nearby].enter}
            <kbd>E</kbd>
            <ArrowUpRight size={15} />
          </button>
        )}
        {place.target && !canEnter && (
          <span className="wd-walking">
            <Footprints size={18} /> Menuju pos
          </span>
        )}
      </div>
      <div className="wd-destinations" aria-label="Tujuan kampus">
        {stationIds.map((id) => {
          const Icon = stations[id].icon;
          const done = completed.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-label={'Jalan ke ' + stations[id].name}
              className={
                'wd-stop wd-' +
                id +
                ((place.target ?? place.nearby) === id ? ' is-selected' : '')
              }
              onClick={() => go(id)}
            >
              <span className="wd-stop-icon">
                <Icon size={15} />
              </span>
              <span>{stations[id].name}</span>
              {done ? (
                <Check size={14} aria-label="Selesai" />
              ) : (
                <MapPin size={12} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
