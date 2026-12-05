import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Boxes,
  BoxSelect,
  Download,
  Hand,
  MousePointer2,
  Palette,
  RotateCw,
  Send,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Paint, roomBase } from '../classroom/room-art';
import {
  accents,
  assetInfo,
  catalog,
  interactionTypes,
  type InteractionKind,
  type AssetInteraction,
  footprint,
  positionAsset,
  templates,
  themes,
  type PlacedAsset,
  type RoomEnvironment,
  type Theme,
} from './catalog';
import {
  drawAsset,
  hitAsset,
  hitMarker,
  markers,
  thumbAsset,
} from './draw-assets';
import catalogZip from './assets/Aset-3D-io.schoola.zip?url';
import './studio-editor.css';

function Thumbnail({ id }: { id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => thumbAsset(el, id);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [id]);
  return <canvas ref={ref} className="se-thumb" aria-hidden="true" />;
}
function order(objects: PlacedAsset[]) {
  return [...objects].sort(
    (a, b) =>
      (a.asset === 'karpet' ? -1000 : a.x + a.y) -
      (b.asset === 'karpet' ? -1000 : b.x + b.y),
  );
}
function overlaps(a: PlacedAsset, b: PlacedAsset) {
  if (a.asset === 'karpet' || b.asset === 'karpet' || a.id === b.id)
    return false;
  const [l, t, r, d] = footprint(a),
    [x, y, u, v] = footprint(b);
  return l < u + 0.5 && r > x - 0.5 && t < v + 0.5 && d > y - 0.5;
}
function findSpace(obj: PlacedAsset, existing: PlacedAsset[]) {
  for (let r = 0; r < 65; r += 5)
    for (let i = 0; i < Math.max(1, Math.ceil(r * 0.6)); i++) {
      const a = (i * 2 * Math.PI) / Math.max(1, Math.ceil(r * 0.6));
      const v = positionAsset(obj, 50 + r * Math.cos(a), 50 + r * Math.sin(a));
      if (!existing.some((b) => overlaps(v, b))) return v;
    }
  return null;
}
type CanvasProps = {
  environment: RoomEnvironment;
  selection: string | null;
  select: (id: string | null) => void;
  move: (obj: PlacedAsset) => void;
};
function EditorCanvas({ environment, selection, select, move }: CanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null),
    camera = useRef<Paint | null>(null);
  const drag = useRef<{
    obj: PlacedAsset;
    point: { x: number; y: number };
    start: { x: number; y: number };
  } | null>(null);
  const [ghost, setGhost] = useState<PlacedAsset | null>(null);
  const [zoomed, setZoomed] = useState(false);
  // A fast pan can suppress the browser's next synthesized click on touchscreens.
  const zoomTouch = useRef<number | null>(null);
  const handledTouch = useRef(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pan = useRef<{
    x: number;
    y: number;
    fromX: number;
    fromY: number;
  } | null>(null);
  const [extent, setExtent] = useState({ w: 1, h: 1 });
  const magnified = zoomed && extent.w <= 760;
  function toggleZoom() {
    setZoomed(!magnified);
    setOffset({ x: 0, y: 0 });
  }
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const b = el.getBoundingClientRect();
      setExtent({ w: b.width, h: b.height });
      if (!window.matchMedia('(max-width: 760px)').matches) setZoomed(false);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = extent.w,
      h = extent.h;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const uiColors = getComputedStyle(el);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale =
      Math.min((w - 22) / 197, (h - 16) / 118) * (magnified ? 1.75 : 1);
    const p = (camera.current = new Paint(
      ctx,
      scale,
      w * 0.5 + (magnified ? offset.x : 0),
      h * 0.5 - 32.2 * scale + (magnified ? offset.y : 0),
    ));
    roomBase(p, false, environment.theme);
    const displayed = environment.objects.map((item) =>
      ghost?.id === item.id ? ghost : item,
    );
    for (const item of order(displayed)) {
      if (item.id === selection) {
        const [l, t, r, b] = footprint(item);
        const color =
          ghost && environment.objects.some((other) => overlaps(ghost, other))
            ? uiColors.getPropertyValue('--rt-danger-text').trim()
            : uiColors.getPropertyValue('--rt-selected-indicator').trim();
        p.floorRect(l - 1, t - 1, r - l + 2, b - t + 2, 0.27, color + '2a');
        p.line(
          [
            [l - 1, t - 1, 0.31],
            [r + 1, t - 1, 0.31],
            [r + 1, b + 1, 0.31],
            [l - 1, b + 1, 0.31],
            [l - 1, t - 1, 0.31],
          ],
          color,
          0.46,
        );
      }
      drawAsset(p, item);
    }
    markers(p, displayed, {
      fill: uiColors.getPropertyValue('--rt-hotspot-bg').trim(),
      ink: uiColors.getPropertyValue('--rt-hotspot-text').trim(),
    });
  }, [extent, environment, selection, ghost, magnified, offset]);
  const coords = (e: PointerEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const p = camera.current;
    if (!p || e.button !== 0 || !e.isPrimary) return;
    const local = coords(e);
    const picked = order(environment.objects)
      .reverse()
      .find(
        (obj) =>
          hitMarker(p, obj, local.x, local.y) ||
          hitAsset(p, obj, local.x, local.y),
      );
    if (!picked && magnified) {
      pan.current = { ...local, fromX: offset.x, fromY: offset.y };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    select(picked?.id ?? null);
    if (!picked) return;
    drag.current = {
      obj: picked,
      point: p.floor(local.x, local.y),
      start: local,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function candidate(e: PointerEvent<HTMLCanvasElement>) {
    const held = drag.current,
      p = camera.current;
    if (!held || !p) return null;
    const pt = coords(e);
    if (Math.hypot(pt.x - held.start.x, pt.y - held.start.y) < 3) return null;
    const floor = p.floor(pt.x, pt.y);
    return positionAsset(
      held.obj,
      held.obj.x + floor.x - held.point.x,
      held.obj.y + floor.y - held.point.y,
    );
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary) return;
    const obj = candidate(e);
    if (obj) move(obj);
    drag.current = null;
    pan.current = null;
    setGhost(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  }
  return (
    <div
      className="se-stage"
      style={{ backgroundColor: themes[environment.theme].back }}
    >
      <canvas
        aria-label="Pratinjau tata ruang 3D. Pilih dan seret objek untuk memindahkannya."
        className="se-map"
        ref={ref}
        onPointerDown={start}
        onPointerMove={(e) => {
          if (!e.isPrimary) return;
          if (pan.current) {
            const local = coords(e);
            const { x, y, fromX, fromY } = pan.current;
            setOffset({
              x: Math.max(
                -extent.w * 0.4,
                Math.min(extent.w * 0.4, fromX + local.x - x),
              ),
              y: Math.max(
                -extent.h * 0.4,
                Math.min(extent.h * 0.4, fromY + local.y - y),
              ),
            });
            return;
          }
          const obj = candidate(e);
          if (obj) setGhost(obj);
        }}
        onPointerUp={end}
        onPointerCancel={(e) => {
          if (!e.isPrimary) return;
          drag.current = null;
          pan.current = null;
          setGhost(null);
        }}
      />
      <button
        className="se-zoom"
        type="button"
        aria-label={magnified ? 'Tampilkan seluruh denah' : 'Perbesar denah'}
        aria-pressed={magnified}
        onPointerDown={(e) => {
          handledTouch.current = false;
          zoomTouch.current =
            e.isPrimary && e.pointerType === 'touch' ? e.pointerId : null;
        }}
        onPointerCancel={() => {
          zoomTouch.current = null;
        }}
        onPointerUp={(e) => {
          if (zoomTouch.current !== e.pointerId) return;
          zoomTouch.current = null;
          handledTouch.current = true;
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX >= r.left &&
            e.clientX <= r.right &&
            e.clientY >= r.top &&
            e.clientY <= r.bottom
          )
            toggleZoom();
        }}
        onClick={(e) => {
          if (!handledTouch.current || e.detail === 0) toggleZoom();
          handledTouch.current = false;
        }}
      >
        {magnified ? <ZoomOut size={21} /> : <ZoomIn size={21} />}
      </button>
      <small className="se-stage-hint">
        {magnified ? <Hand size={14} /> : <MousePointer2 size={14} />}
        {magnified ? 'Geser lantai untuk menjelajah' : 'Pilih dan seret objek'}
      </small>
    </div>
  );
}
export type EditorProps = {
  environment: RoomEnvironment;
  onChange: (env: RoomEnvironment) => void;
  onReviewPublication: () => void;
};
export function StudioEditor({
  environment,
  onChange,
  onReviewPublication,
}: EditorProps) {
  const [selection, select] = useState<string | null>(null),
    [group, setGroup] = useState('Semua'),
    [tab, setTab] = useState<'aset' | 'objek' | 'tampilan'>('aset'),
    [notice, setNotice] = useState('');
  const [history, setHistory] = useState<RoomEnvironment[]>([]);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)');
    const adapt = () => {
      if (!mobile.matches) setTab((tool) => (tool === 'objek' ? 'aset' : tool));
    };
    mobile.addEventListener('change', adapt);
    return () => mobile.removeEventListener('change', adapt);
  }, []);
  const selected = environment.objects.find((i) => i.id === selection);
  const apply = useCallback(
    (next: RoomEnvironment) => {
      setHistory((prev) => [...prev.slice(-19), environment]);
      onChange(next);
      setNotice('');
    },
    [environment, onChange],
  );
  function inspect(id: string | null) {
    select(id);
    if (id && window.matchMedia('(max-width: 760px)').matches) setTab('objek');
  }
  function add(asset: string) {
    if (environment.objects.length >= 60) {
      setNotice('Batas satu ruangan adalah 60 objek.');
      return;
    }
    const start = {
      id: asset + '-' + crypto.getRandomValues(new Uint32Array(2)).join('-'),
      asset,
      x: 50,
      y: 50,
      rotation: 0,
    };
    const obj = findSpace(start, environment.objects);
    if (!obj) {
      setNotice(
        'Belum ada ruang kosong untuk objek ini. Geser perabot terlebih dahulu.',
      );
      return;
    }
    apply({ ...environment, objects: [...environment.objects, obj] });
    inspect(obj.id);
  }
  function move(obj: PlacedAsset) {
    if (environment.objects.some((v) => overlaps(obj, v))) {
      setNotice(
        'Posisi bertumpuk dengan perabot lain. Pilih tempat yang kosong.',
      );
      return;
    }
    apply({
      ...environment,
      objects: environment.objects.map((v) => (v.id === obj.id ? obj : v)),
    });
  }
  function setInteraction(interaction?: AssetInteraction) {
    if (!selected) return;
    const { interaction: previous, ...base } = selected;
    const obj = interaction ? { ...base, interaction } : base;
    onChange({
      ...environment,
      objects: environment.objects.map((v) => (v.id === selected.id ? obj : v)),
    });
    setNotice('');
  }
  function chooseAction(kind: InteractionKind | '') {
    if (!selected) return;
    setHistory((prev) => [...prev.slice(-19), environment]);
    if (!kind) {
      setInteraction();
      return;
    }
    setInteraction({
      kind,
      label: interactionTypes[kind].label,
      ...(kind === 'note'
        ? { text: 'Amati objek ini, lalu ceritakan temuanmu kepada guru.' }
        : {}),
    });
  }
  function undo() {
    const previous = history.at(-1);
    if (previous) {
      onChange(previous);
      setHistory((h) => h.slice(0, -1));
      setNotice('');
    }
  }
  function useTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    apply({
      ...environment,
      theme: t.theme,
      objects: t.objects.map((item) => ({ ...item })),
    });
    select(null);
  }
  const activeTemplate = templates.find(
    (t) =>
      t.theme === environment.theme &&
      JSON.stringify(t.objects) === JSON.stringify(environment.objects),
  );
  const editText = (key: 'name' | 'welcome', value: string) =>
    onChange({ ...environment, [key]: value });
  return (
    <div className="se-editor" data-tool={tab}>
      <div className="se-column">
        <section className="se-preview">
          <div className="se-preview-header">
            <div>
              <Boxes size={17} />
              <h3>Denah kelas</h3>
            </div>
            <span>{environment.objects.length} objek</span>
            <button
              className="se-publish-jump"
              type="button"
              onClick={onReviewPublication}
            >
              <Send size={15} /> Penerbitan
            </button>
          </div>
          <EditorCanvas
            environment={environment}
            selection={selection}
            select={inspect}
            move={move}
          />
          <div className="se-template-line">
            <label>
              Templat tata ruang
              <select
                aria-label="Templat tata ruang"
                value={activeTemplate?.id ?? ''}
                onChange={(e) => useTemplate(e.target.value)}
              >
                {!activeTemplate && <option value="">Susunan sendiri</option>}
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!history.length}
              onClick={undo}
              title="Urungkan perubahan terakhir"
            >
              <Undo2 size={15} /> Urungkan
            </button>
          </div>
        </section>
        <section className="se-selection" id="studio-inspect">
          <h3 className="se-mobile-heading">Atur objek</h3>
          <label>
            Objek terpilih
            <select
              aria-label="Objek terpilih"
              value={selected?.id ?? ''}
              onChange={(e) => select(e.target.value || null)}
            >
              <option value="">Pilih objek di denah atau daftar</option>
              {environment.objects.map((obj, i) => (
                <option value={obj.id} key={obj.id}>
                  {assetInfo(obj.asset)?.label} · {i + 1}
                </option>
              ))}
            </select>
          </label>
          {!selected && (
            <p className="se-select-prompt">
              Ketuk perabot pada denah atau pilih dari daftar untuk mengatur
              posisi dan interaksinya.
            </p>
          )}
          {selected && (
            <div className="se-transform">
              <div className="se-steps" aria-label="Pindahkan objek">
                {(
                  [
                    [ArrowLeft, -2, 0, 'kiri'],
                    [ArrowUp, 0, -2, 'atas'],
                    [ArrowDown, 0, 2, 'bawah'],
                    [ArrowRight, 2, 0, 'kanan'],
                  ] as const
                ).map(([Icon, dx, dy, label]) => (
                  <button
                    type="button"
                    key={label}
                    aria-label={'Geser ke ' + label}
                    title={'Geser ke ' + label}
                    onClick={() =>
                      move(
                        positionAsset(
                          selected,
                          selected.x + dx,
                          selected.y + dy,
                        ),
                      )
                    }
                  >
                    <Icon size={15} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-label="Putar objek 90 derajat"
                onClick={() =>
                  move(
                    positionAsset(
                      { ...selected, rotation: (selected.rotation + 90) % 360 },
                      selected.x,
                      selected.y,
                    ),
                  )
                }
              >
                <RotateCw size={15} />
                {selected.rotation}°
              </button>
              <button
                className="se-remove"
                type="button"
                onClick={() => {
                  apply({
                    ...environment,
                    objects: environment.objects.filter(
                      (obj) => obj.id !== selected.id,
                    ),
                  });
                  select(null);
                }}
              >
                <Trash2 size={15} /> Hapus
              </button>
            </div>
          )}
          {selected && (
            <div className="se-action-edit">
              <label>
                Interaksi objek
                <select
                  aria-label="Interaksi objek"
                  value={selected.interaction?.kind ?? ''}
                  onChange={(e) =>
                    chooseAction(e.target.value as InteractionKind | '')
                  }
                >
                  <option value="">Tanpa aksi</option>
                  {(Object.keys(interactionTypes) as InteractionKind[]).map(
                    (kind) => (
                      <option key={kind} value={kind}>
                        {interactionTypes[kind].title}
                      </option>
                    ),
                  )}
                </select>
              </label>
              {selected.interaction && (
                <>
                  <label>
                    Label tombol
                    <input
                      value={selected.interaction.label}
                      maxLength={50}
                      onChange={(e) =>
                        setInteraction({
                          ...selected.interaction!,
                          label: e.target.value,
                        })
                      }
                      onBlur={() => {
                        if (!selected.interaction!.label.trim())
                          setInteraction({
                            ...selected.interaction!,
                            label:
                              interactionTypes[selected.interaction!.kind]
                                .label,
                          });
                      }}
                    />
                  </label>
                  {selected.interaction.kind === 'note' && (
                    <label>
                      Isi petunjuk
                      <textarea
                        rows={2}
                        maxLength={450}
                        value={selected.interaction.text ?? ''}
                        onChange={(e) =>
                          setInteraction({
                            ...selected.interaction!,
                            text: e.target.value,
                          })
                        }
                      />
                    </label>
                  )}
                </>
              )}
            </div>
          )}
        </section>
        {notice && (
          <p className="se-notice" role="status">
            {notice}
          </p>
        )}
      </div>
      <section className="se-controls">
        <div className="se-tabs" role="group" aria-label="Alat studio">
          <button
            aria-pressed={tab === 'aset'}
            onClick={() => setTab('aset')}
            type="button"
          >
            <Boxes size={16} /> Aset 3D
          </button>
          <button
            className="se-object-tab"
            aria-pressed={tab === 'objek'}
            aria-controls="studio-inspect"
            onClick={() => setTab('objek')}
            type="button"
          >
            <BoxSelect size={16} /> Objek
          </button>
          <button
            aria-pressed={tab === 'tampilan'}
            onClick={() => setTab('tampilan')}
            type="button"
          >
            <Palette size={16} /> Tampilan
          </button>
        </div>
        {tab !== 'tampilan' ? (
          <div className="se-panel">
            <div className="se-panel-head">
              <h3>Katalog aset</h3>
              <a
                href={catalogZip}
                download="Aset-3D-io.schoola.zip"
                title="Unduh 10 model GLB"
                aria-label="Unduh 10 model GLB"
              >
                <Download size={15} /> GLB
              </a>
            </div>
            <p>Pilih aset untuk menambahkannya ke kelas.</p>
            <div className="se-groups">
              {['Semua', 'Perabot', 'Belajar', 'Dekorasi'].map((g) => (
                <button
                  type="button"
                  key={g}
                  aria-pressed={g === group}
                  onClick={() => setGroup(g)}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="se-shelf">
              {catalog
                .filter((item) => group === 'Semua' || item.group === group)
                .map((item) => (
                  <button
                    type="button"
                    aria-label={'Tambahkan ' + item.label}
                    key={item.id}
                    onClick={() => add(item.id)}
                  >
                    <Thumbnail id={item.id} />
                    <span>{item.label}</span>
                  </button>
                ))}
            </div>
          </div>
        ) : (
          <div className="se-panel se-settings">
            <h3>Identitas kelas</h3>
            <label>
              Nama kelas
              <input
                maxLength={80}
                value={environment.name}
                onChange={(e) => editText('name', e.target.value)}
              />
            </label>
            <label>
              Pesan sambutan
              <textarea
                rows={3}
                maxLength={240}
                value={environment.welcome}
                onChange={(e) => editText('welcome', e.target.value)}
              />
            </label>
            <fieldset>
              <legend>Tema ruang</legend>
              <div className="se-themes">
                {(Object.keys(themes) as Theme[]).map((t) => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={environment.theme === t}
                    onClick={() => apply({ ...environment, theme: t })}
                  >
                    <i
                      style={{
                        background:
                          'linear-gradient(135deg,' +
                          themes[t].wall +
                          ' 50%,' +
                          themes[t].floor[0] +
                          ' 50%)',
                      }}
                    />
                    {themes[t].label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Warna utama</legend>
              <div className="se-accents">
                {accents.map((c, i) => (
                  <button
                    key={c}
                    aria-label={
                      'Warna ' +
                      ['hijau', 'teal', 'biru', 'ungu', 'terakota', 'oker'][i]
                    }
                    aria-pressed={
                      c.toLowerCase() === environment.accent.toLowerCase()
                    }
                    type="button"
                    style={{ background: c }}
                    onClick={() => apply({ ...environment, accent: c })}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Pilih warna khusus"
                  value={environment.accent}
                  onChange={(e) =>
                    apply({ ...environment, accent: e.target.value })
                  }
                />
              </div>
            </fieldset>
            <div
              className="se-identity-preview"
              style={{ borderLeftColor: environment.accent }}
            >
              <strong>{environment.name || 'Nama kelas'}</strong>
              {environment.welcome && <small>{environment.welcome}</small>}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
export default StudioEditor;
