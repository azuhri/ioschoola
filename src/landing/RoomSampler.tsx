import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { BookOpen, Footprints, MapPin } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import RoomScene from '../classroom/RoomScene';
import type { Participant, Position } from '../classroom/types';
import { hrefFor } from '../navigation';
import {
  footprint,
  templates,
  type AssetInteraction,
  type RoomEnvironment,
} from '../studio/catalog';
import './room-sampler.css';

type Example = {
  id: string;
  purpose: string;
  subject: string;
  objectName: string;
  objectType: string;
  activity: AssetInteraction;
  material?: string;
};

const examples: Example[] = [
  {
    id: 'diskusi',
    purpose: 'Meja kelompok dan bahan diskusi',
    subject: 'Diskusi tentang penguapan',
    objectName: 'rak buku',
    objectType: 'rak',
    activity: { kind: 'materi', label: 'Buka slide diskusi' },
    material: 'cloud-slides',
  },
  {
    id: 'sains',
    purpose: 'Pengamatan dengan globe dan mikroskop',
    subject: 'Mengamati garis khatulistiwa',
    objectName: 'globe',
    objectType: 'globe',
    activity: {
      kind: 'note',
      label: 'Baca tugas pengamatan',
    },
  },
  {
    id: 'baca',
    purpose: 'Rak buku dan tempat membaca',
    subject: 'Bacaan tentang siklus air',
    objectName: 'rak buku',
    objectType: 'rak',
    activity: { kind: 'materi', label: 'Baca contoh PDF' },
    material: 'water-cycle',
  },
];

const rooms = examples.map((example) => {
  const template = templates.find((item) => item.id === example.id)!;
  const selectedObject = template.objects.find(
    (object) => object.asset === example.objectType,
  )!;
  const activity = { ...selectedObject.interaction, ...example.activity };
  const environment: RoomEnvironment = {
    name: template.label,
    welcome: '',
    accent: '#653483',
    theme: template.theme,
    objects: template.objects.map((object) =>
      object.id === selectedObject.id
        ? { ...object, interaction: activity }
        : object,
    ),
  };
  return { ...example, activity, environment, target: selectedObject };
});

const start: Position = { x: 48, y: 65 };
const visitor: Participant = {
  ...start,
  id: 'pengunjung',
  name: 'Nara',
  avatar: 'lumut',
  role: 'murid',
  hand: false,
  mic: false,
};
const participants = [visitor];

function RoomExample({
  room,
  tabId,
  panelId,
}: {
  room: (typeof rooms)[number];
  tabId: string;
  panelId: string;
}) {
  const [position, setPosition] = useState<Position>(start);
  const [isVisible, setIsVisible] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLDivElement>(null);
  const focusAction = useRef(false);
  const noteId = useId();
  const [left, top, right, bottom] = footprint(room.target);
  const near =
    Math.hypot(
      Math.max(left - position.x, position.x - right, 0),
      Math.max(top - position.y, position.y - bottom, 0),
    ) <= 11;
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!viewport.current || !('IntersectionObserver' in window)) {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      {
        rootMargin: '200px 0px',
      },
    );
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!near) setNoteOpen(false);
    else if (focusAction.current) {
      action.current
        ?.querySelector<HTMLElement>('a, button')
        ?.focus({ preventScroll: true });
      focusAction.current = false;
    }
  }, [near]);

  function goToObject() {
    focusAction.current = true;
    setIsVisible(true);
    // Place the keyboard user on the open tile directly in front of the object.
    setPosition({ x: room.target.x, y: bottom + 4 });
  }
  return (
    <div
      role="tabpanel"
      id={panelId}
      aria-labelledby={tabId}
      className="sampler-example"
    >
      <div className="sampler-figurebar">
        <span>{room.environment.name}</span>
        <span>Contoh ruang</span>
      </div>
      <div className="sampler-viewport" ref={viewport}>
        {isVisible && (
          <RoomScene
            environment={room.environment}
            participants={participants}
            selfId={visitor.id}
            position={position}
            onMove={setPosition}
            focus={false}
          />
        )}
      </div>
      <div className="sampler-task">
        <div className="sampler-task-text">
          <span className="sampler-subject">{room.subject}</span>
          <span aria-live="polite" className="sampler-instruction">
            {near
              ? 'Objek berada dalam jangkauan'
              : 'Ketuk penanda pada ' + room.objectName + ' untuk mendekat.'}
          </span>
        </div>
        <div className="sampler-activity" ref={action}>
          {near ? (
            room.material ? (
              <a
                href={hrefFor({
                  role: 'siswa',
                  page: 'materi',
                  focus: room.material,
                })}
              >
                <BookOpen aria-hidden="true" size={16} />
                {room.activity.label}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setNoteOpen(!noteOpen)}
                aria-expanded={noteOpen}
                aria-controls={noteId}
              >
                <BookOpen aria-hidden="true" size={16} />
                {noteOpen ? 'Tutup petunjuk' : room.activity.label}
              </button>
            )
          ) : (
            <button type="button" onClick={goToObject}>
              <Footprints aria-hidden="true" size={16} />
              Dekati {room.objectName}
            </button>
          )}
        </div>
      </div>
      {near && noteOpen && (
        <motion.p
          className="sampler-note"
          id={noteId}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.16 }}
        >
          {room.activity.text}
        </motion.p>
      )}
    </div>
  );
}

export function RoomSampler() {
  const [selected, setSelected] = useState(0);
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduced = useReducedMotion();
  function onKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight')
      next = (index + 1) % rooms.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft')
      next = (index + rooms.length - 1) % rooms.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = rooms.length - 1;
    else return;
    event.preventDefault();
    setSelected(next);
    tabs.current[next]?.focus({ preventScroll: true });
  }
  return (
    <div className="sampler">
      <div className="sampler-info">
        <p className="sampler-caption">
          <MapPin aria-hidden="true" size={17} strokeWidth={1.6} />
          Denah interaktif
        </p>
        <h2 id="lp-demo-heading">Masuk lewat denah kelas</h2>
        <p className="sampler-lead">
          Pilih satu ruang dan gerakkan avatar Anda. Di kelas, mitra menentukan
          apa yang terbuka saat murid mendekati sebuah objek.
        </p>
        <div
          className="sampler-tabs"
          role="tablist"
          aria-label="Pilih contoh ruang"
          aria-orientation="vertical"
        >
          {rooms.map((room, index) => (
            <button
              type="button"
              role="tab"
              id={id + '-tab-' + index}
              key={room.id}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              tabIndex={selected === index ? 0 : -1}
              aria-selected={selected === index}
              aria-controls={id + '-panel'}
              onClick={() => setSelected(index)}
              onKeyDown={(event) => onKey(event, index)}
            >
              {selected === index && (
                <motion.span
                  className="sampler-current"
                  layoutId={reduced ? undefined : id + '-current'}
                  transition={{ duration: reduced ? 0 : 0.16, ease: 'easeOut' }}
                />
              )}
              <span>{room.environment.name}</span>
              <small>{room.purpose}</small>
            </button>
          ))}
        </div>
      </div>
      <RoomExample
        key={rooms[selected].id}
        room={rooms[selected]}
        tabId={id + '-tab-' + selected}
        panelId={id + '-panel'}
      />
    </div>
  );
}
