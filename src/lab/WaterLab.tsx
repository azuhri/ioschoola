import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudRain,
  FlaskConical,
  RotateCcw,
  Sun,
  ThermometerSun,
  Wind,
} from 'lucide-react';
import { Modal, ErrorMessage, errMsg } from '../learning/shared';
import { WATER_LAB, markDay, updateLearning } from '../learning/store';
import type { Role } from '../learning/store';
import { createWaterModel, type LabPhase } from './water-model';
import { createWaterSoftware } from './water-software';
import './lab.css';

const actions = [
  {
    button: 'Hangatkan air',
    icon: ThermometerSun,
    title: 'Danau di kaki gunung',
    note: 'Mulailah dengan memberi panas pada air danau. Amati ke mana air bergerak.',
  },
  {
    button: 'Dinginkan uap',
    icon: Wind,
    title: 'Penguapan',
    note: 'Panas mengubah sebagian air cair menjadi uap. Titik-titik pada model menunjukkan arah geraknya.',
  },
  {
    button: 'Perbesar butir air',
    icon: CloudRain,
    title: 'Pengembunan',
    note: 'Udara mendingin. Sebagian uap air berubah menjadi butir-butir air kecil yang membentuk awan.',
  },
  {
    button: '',
    icon: Check,
    title: 'Hujan',
    note: 'Butir air yang cukup besar jatuh dari awan. Air kembali ke permukaan dan siklusnya dapat berulang.',
  },
] as const;
const observations = ['Penguapan', 'Pengembunan', 'Hujan'];

export function WaterLab({ role, close }: { role: Role; close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const model = useRef<ReturnType<typeof createWaterModel> | null>(null);
  const drag = useRef<{ x: number; id: number } | null>(null);
  const [phase, setPhase] = useState<LabPhase>(0);
  const [backend, setBackend] = useState<'webgl' | 'software' | 'text'>(
    'webgl',
  );
  const activePhase = useRef(phase);
  activePhase.current = phase;
  const available = backend !== 'text';
  const [answer, setAnswer] = useState<string | null>(null),
    [saved, setSaved] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const el = canvas.current;
    if (!el || backend === 'text') return;
    let live = true;
    const fallback = () =>
      setBackend(backend === 'webgl' ? 'software' : 'text');
    const lost = (event: Event) => {
      event.preventDefault();
      if (live) fallback();
    };
    const eventName = backend === 'webgl' ? 'webglcontextlost' : 'contextlost';
    el.addEventListener(eventName, lost);
    queueMicrotask(() => {
      if (!live) return;
      try {
        const software =
          backend === 'software' ? createWaterSoftware(el) : undefined;
        model.current = createWaterModel(el, software);
        model.current.setPhase(activePhase.current);
      } catch {
        if (live) fallback();
      }
    });
    return () => {
      live = false;
      el.removeEventListener(eventName, lost);
      model.current?.dispose();
      model.current = null;
    };
  }, [backend]);
  useEffect(() => {
    model.current?.setPhase(phase);
  }, [phase]);
  const right = answer === observations[1],
    current = actions[phase],
    Icon = current.icon;
  function record() {
    if (!right || phase !== 3 || role !== 'siswa') return;
    try {
      updateLearning((s) => {
        s.complete[WATER_LAB.id] ??= Date.now();
        markDay(s, 'material', WATER_LAB.id);
      });
      setSaved(true);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  }
  function restart() {
    setPhase(0);
    setSaved(false);
    setAnswer(null);
    setError('');
  }
  return (
    <Modal title="Lab siklus air" close={close} wide>
      <section className="water-lab">
        <div className="lab-meta">
          <span>
            <FlaskConical size={15} /> Praktikum IPAS
          </span>
          {backend === 'software' && <span>Mode 3D ringan</span>}
          <span>Kelas 5A</span>
        </div>
        <div className="lab-stage">
          <canvas
            key={backend}
            ref={canvas}
            data-renderer={backend}
            aria-label="Diorama danau, gunung, awan, dan matahari"
            hidden={!available}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, id: e.pointerId };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (drag.current?.id !== e.pointerId) return;
              model.current?.turn((e.clientX - drag.current.x) * 0.009);
              drag.current.x = e.clientX;
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />
          {!available && (
            <div className="lab-text-mode">
              <Cloud size={28} />
              <strong>Mode pengamatan teks</strong>
              <span>
                Perangkat ini menampilkan urutan dan hasil percobaan melalui
                keterangan di bawah.
              </span>
            </div>
          )}
          {available && (
            <div className="lab-orbit">
              <button
                type="button"
                aria-label="Putar diorama ke kiri"
                onClick={() => model.current?.turn(-0.35)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                aria-label="Putar diorama ke kanan"
                onClick={() => model.current?.turn(0.35)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
        <div className="lab-steps" aria-label="Tahap percobaan">
          {[Sun, Cloud, CloudRain].map((Symbol, i) => (
            <div
              key={observations[i]}
              className={phase > i ? 'on' : ''}
              aria-current={phase === i + 1 ? 'step' : undefined}
            >
              <Symbol size={14} />
              {observations[i]}
            </div>
          ))}
        </div>
        <div className="lab-observation" aria-live="polite">
          <div>
            <h3>{current.title}</h3>
            <p>{current.note}</p>
          </div>
          {phase < 3 && (
            <button
              type="button"
              className="btn primary"
              onClick={() => setPhase((phase + 1) as LabPhase)}
            >
              <Icon size={16} />
              {current.button}
            </button>
          )}
        </div>
        {phase === 3 && (
          <div className="lab-question">
            <h3>
              Saat uap berubah menjadi butir air, tahap apa yang kamu amati?
            </h3>
            <div className="lab-choices">
              {observations.map((o) => (
                <button
                  key={o}
                  disabled={saved}
                  type="button"
                  aria-pressed={answer === o}
                  onClick={() => setAnswer(o)}
                >
                  {answer === o && right && <Check size={14} />} {o}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              {answer
                ? right
                  ? 'Benar. Butir air terbentuk saat uap mendingin.'
                  : 'Coba lagi. Perhatikan tahap ketika awan mulai terbentuk.'
                : 'Pilih satu jawaban.'}
            </p>
            <ErrorMessage text={error} />
            <div className="lab-actions">
              <button type="button" className="btn secondary" onClick={restart}>
                <RotateCcw size={15} />
                Ulangi percobaan
              </button>
              {saved ? (
                <>
                  <span className="lab-recorded" role="status">
                    <Check size={15} /> Progres tersimpan
                  </span>
                  <button className="btn primary" type="button" onClick={close}>
                    Selesai
                  </button>
                </>
              ) : role === 'siswa' ? (
                <button
                  className="btn primary"
                  type="button"
                  disabled={!right}
                  onClick={record}
                >
                  Catat hasil praktikum <ArrowRight size={15} />
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={close}>
                  Tutup pratinjau
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </Modal>
  );
}
