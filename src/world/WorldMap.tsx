import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  Flag,
  MapPin,
} from 'lucide-react';
import islandArtwork from './learning-islands.svg';
import {
  destinationPoint,
  distance,
  findPath,
  pointAtDistance,
} from './travel';
import type { Destination, Point } from './travel';
import './world.css';

const stations = {
  attendance: {
    name: 'Pos hadir',
    label: [126, 253],
    icon: Flag,
    detail: 'Catat waktu mulai atau selesai belajar di pos ini.',
    action: 'Buka presensi',
  },
  material: {
    name: 'Rumah ilmu',
    label: [374, 193],
    icon: BookOpen,
    detail: 'Buka materi dan ikuti sesi belajar bersama tutor di kelasmu.',
    action: 'Buka materi',
  },
  exam: {
    name: 'Observatorium',
    label: [626, 232],
    icon: ClipboardCheck,
    detail: 'Kerjakan ujian kelas dan lihat hasil belajarmu.',
    action: 'Buka ujian',
  },
} as const;

const destinations = Object.keys(stations) as Destination[];

export function Mascot({ size = 52 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <ellipse
        cx="23.5"
        cy="44"
        rx="11.4"
        ry="2.45"
        fill="#33685B"
        opacity=".25"
      />
      <path d="M13 27q-2-1-3 3l-.4 6q.1 2 3 2.8l4-1-.5-10Z" fill="#567A68" />
      <path
        d="m18 39 .1 3.3q.1 1.9 3.5 1.5l1.8-.6-.5-4.3m2.4.4 1.1 3.9q.8 1.2 4 .5l1.2-1.3-2-3.9"
        fill="#4D6156"
      />
      <path
        d="M17 35q-.6 3 1.1 5.9l4.6.2 1.2-2.8 1.8 2.9 4.4-.8-.8-6Z"
        fill="#91785D"
      />
      <path
        d="M17.2 24.8q4.8-1.7 8.8.8l3.4 8.2q-4.1 4-13.8 1.1Z"
        fill="#E28A50"
      />
      <path
        d="m16.9 27.2-3.8 5.4q-1 2.8 1.4 3.4 1.3.5 2.8-1.6l3.7-5.7Z"
        fill="#C77C49"
      />
      <path
        d="m13.4 32.6-1.5 2.7q-.5 2.5 2.1 2.6 1 .2 2.2-2.9l.6-1.1Z"
        fill="#EABA8C"
      />
      <path
        d="M17.4 25.5q3.8 1.6 6 10.4l2.7-.8q-2.5-9.4-5.3-10.3Z"
        fill="#67826A"
      />
      <path
        d="m25.3 25.8 3.2 1.4 3.4 4.3q.4 2.1-2.1 2.5l-4.1-3.3Z"
        fill="#EB9B5F"
      />
      <path
        d="m30.4 31 2.1 1.1q1.3 1.1.4 2.3-1.1 1.3-3.4.3l-1.4-1.1Z"
        fill="#F5C99E"
      />
      <path
        d="M14.4 14q1.3-9 10.8-8.2 10.2.4 10.1 10.9l-2.5 7.2-12.1 1.9q-6.3-1-6.3-11.8Z"
        fill="#755A43"
      />
      <path
        d="M18.6 14.4q4.8-1.1 6.5-3.6 3.2 3.1 8.7 3.1l.4 4.8q-.1 6.7-6.5 8-7.2 1-10.1-5.4l-.8-3.4Z"
        fill="#F6CBA1"
      />
      <path
        d="M12.8 16.2q-.9-7 4.4-10.1 5.5-3.3 11.6.5 2.8 1.8 4.1 7.6Z"
        fill="#E7AE47"
      />
      <path d="M13.1 13.2q7.5-3.3 18.8-1.4l.4 2.4-18.6 2.7Z" fill="#AE883D" />
      <path
        d="M9.6 17.4q2-3.2 10-4.3 10.2-2.3 17.8 0 1.7 1.7-2 3.1-9.8-.6-20.9 3.3-4.7.9-4.9-2.1Z"
        fill="#F6CA69"
      />
      <ellipse cx="24.7" cy="19.1" rx="1.05" ry="1.4" fill="#4C4D3E" />
      <ellipse cx="31.3" cy="18.5" rx=".9" ry="1.3" fill="#4C4D3E" />
      <ellipse cx="22.4" cy="21.5" rx="1.8" ry=".95" fill="#EAA780" />
      <path
        d="M27.3 22.1q1.3 1.1 2.8-.2"
        stroke="#976B4C"
        strokeWidth=".9"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface WorldMapProps {
  expanded?: boolean;
  completed: string[];
  onVisit: (id: Destination) => void;
}

export function WorldMap({
  expanded = false,
  completed,
  onVisit,
}: WorldMapProps) {
  const [station, setStation] = useState<Destination>('attendance');
  const [position, setPosition] = useState<Point>(() =>
    destinationPoint('attendance'),
  );
  const [travelingTo, setTravelingTo] = useState<Destination | null>(null);
  const animation = useRef<number | null>(null);
  const onVisitRef = useRef(onVisit);
  onVisitRef.current = onVisit;

  useEffect(
    () => () => {
      if (animation.current !== null) cancelAnimationFrame(animation.current);
    },
    [],
  );

  function visit(next: Destination) {
    if (animation.current !== null) return;
    const finish = () => {
      animation.current = null;
      setStation(next);
      setPosition(destinationPoint(next));
      setTravelingTo(null);
      if (!expanded) onVisitRef.current(next);
    };
    if (
      next === station ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      finish();
      return;
    }
    const path = findPath(station, next);
    const length = path
      .slice(1)
      .reduce((total, point, index) => total + distance(path[index], point), 0);
    const duration = Math.min(
      expanded ? 1450 : 700,
      length * (expanded ? 4 : 2.5),
    );
    const start = performance.now();
    setTravelingTo(next);
    function step(now: number) {
      const progress = Math.min((now - start) / duration, 1);
      if (progress >= 1) {
        finish();
        return;
      }
      setPosition(pointAtDistance(path, length * progress));
      animation.current = requestAnimationFrame(step);
    }
    animation.current = requestAnimationFrame(step);
  }

  const selected = stations[travelingTo ?? station];
  const SelectedIcon = selected.icon;

  return (
    <div className={'learning-world' + (expanded ? ' world-expanded' : '')}>
      <div className="world-surface" aria-label="Peta pulau belajar">
        <img
          src={islandArtwork}
          className="world-landscape"
          alt="Tiga pulau dihubungkan oleh jembatan kayu. Dari kiri ke kanan terdapat pos tenda, rumah belajar, dan observatorium."
          draggable={false}
        />
        <div
          className={'world-avatar' + (travelingTo ? ' walking' : '')}
          style={{
            left: (position[0] / 760) * 100 + '%',
            top: (position[1] / 310) * 100 + '%',
          }}
        >
          <Mascot />
        </div>
        {destinations.map((id) => {
          const place = stations[id];
          const done = completed.includes(id);
          const Icon = done ? Check : place.icon;
          return (
            <button
              key={id}
              type="button"
              aria-label={
                expanded
                  ? 'Arahkan karakter ke ' + place.name
                  : 'Kunjungi ' + place.name
              }
              aria-pressed={
                expanded ? (travelingTo ?? station) === id : undefined
              }
              aria-disabled={!!travelingTo}
              className={
                'world-marker marker-' + id + (done ? ' completed' : '')
              }
              style={{
                left: (place.label[0] / 760) * 100 + '%',
                top: (place.label[1] / 310) * 100 + '%',
              }}
              onClick={() => visit(id)}
              title={place.name + (done ? ' · Aktivitas selesai' : '')}
            >
              <span className="world-marker-icon">
                <Icon size={12} strokeWidth={2.5} />
              </span>
              <span>{place.name}</span>
              {done && <span className="world-sr">, aktivitas selesai</span>}
            </button>
          );
        })}
      </div>
      {expanded && (
        <div className="world-destination">
          <span
            className={'world-station-icon marker-' + (travelingTo ?? station)}
          >
            <SelectedIcon size={22} />
          </span>
          <div className="world-selection" aria-live="polite">
            <span className="world-position">
              <MapPin size={12} />
              {travelingTo ? 'Karakter berjalan…' : 'Lokasi karakter'}
            </span>
            <strong>{selected.name}</strong>
            <p>{selected.detail}</p>
          </div>
          <button
            className="world-action"
            type="button"
            disabled={!!travelingTo}
            onClick={() => onVisit(station)}
          >
            {selected.action}
            <ArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

export default WorldMap;
