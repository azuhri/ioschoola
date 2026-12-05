import { useState } from 'react';
import { WaterLab } from './lab/WaterLab';
import {
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Compass,
  DoorOpen,
  Flag,
  ListChecks,
  MessageCircle,
  Boxes,
} from 'lucide-react';
import { World3D } from './world3d/World3D';
import campusCover from './assets/kampus-3d.webp';
import { getAttendanceSummary } from './operations/Operations';
import { getLearningSummary, useLearning } from './learning/Learning';
import { Button } from './components/ui/button';
import { getAttendanceData, dayKey, agoDate } from './operations/data';
import type { Navigate } from './navigation';

export type Station = 'attendance' | 'material' | 'exam';
export function getStops() {
  const attendance = getAttendanceSummary();
  const learning = getLearningSummary();
  return [
    ...(attendance.status !== 'belum' ? ['attendance'] : []),
    ...(learning.materialDoneToday ? ['material'] : []),
    ...(learning.examDoneToday ? ['exam'] : []),
  ];
}
export function visitStation(
  id: Station,
  navigate: Navigate,
  fromCampus = false,
) {
  const returnTo = fromCampus ? 'kampus' : undefined;
  if (id === 'attendance') navigate('kehadiran', returnTo);
  if (id === 'material') navigate('materi', returnTo);
  if (id === 'exam') navigate('ujian', returnTo);
}
function ActivityMapCard({
  navigate,
  stops,
}: {
  navigate: Navigate;
  stops: string[];
}) {
  return (
    <section className="map-card home-panel">
      <button
        className="campus-card-cover"
        type="button"
        onClick={() => navigate('peta')}
        aria-label="Masuk ke Kepulauan Ilmu"
      >
        <img
          src={campusCover}
          alt="Kampus Kepulauan Ilmu dengan rumah belajar dan jembatan antarpulau"
        />
      </button>
      <div className="map-foot">
        <div className="map-caption">
          <span className="map-kicker"><Compass size={15} /> Kampus 3D <span aria-hidden="true">/</span> {stops.length} dari 3 pos</span>
          <h2>Kepulauan Ilmu</h2>
        </div>
        <Button className="map-open" size="sm" onClick={() => navigate('peta')}>
          Masuk kampus 3D
        </Button>
      </div>
    </section>
  );
}
function AttendanceWeek() {
  const dates = Array.from({ length: 7 }, (_, index) => agoDate(6 - index));
  const sessions = getAttendanceData().sessions;
  const label = new Intl.DateTimeFormat('id-ID', { weekday: 'short' });
  const full = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return (
    <div className="home-week">
      <strong>Tujuh hari terakhir</strong>
      <div className="weekday-row">
        {dates.map((date, index) => {
          const attended = sessions.some(
            (session) => session.day === dayKey(date),
          );
          const description =
            full.format(date) + (attended ? ', hadir' : ', belum ada presensi');
          return (
            <div
              className={
                'weekday' +
                (attended ? ' present' : '') +
                (index === 6 ? ' today' : '')
              }
              key={dayKey(date)}
              title={description}
              aria-label={description}
            >
              <span>{label.format(date)}</span>
              <b>
                {attended ? (
                  <Check size={13} strokeWidth={2.8} />
                ) : (
                  date.getDate()
                )}
              </b>
            </div>
          );
        })}
      </div>
    </div>
  );
}
function CheckinCard({ navigate }: { navigate: Navigate }) {
  const a = getAttendanceSummary();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const active = a.status === 'hadir',
    done = a.status === 'selesai';
  return (
    <section className={'checkin-card home-panel state-' + a.status}>
      <div className="attendance-top">
        <CalendarCheck2 size={20} strokeWidth={1.65} />
        <span className="today-tag">
          <i />
          {done ? 'Selesai' : active ? 'Sedang belajar' : 'Belum check-in'}
        </span>
      </div>
      <div className="checkin-intro">
        <h2>Kehadiran hari ini</h2>
        <p>
          {done
            ? 'Jurnal belajarmu hari ini sudah tersimpan.'
            : active
              ? 'Sesi belajarmu sedang berlangsung.'
              : 'Catat kehadiranmu sebelum mulai belajar.'}
        </p>
      </div>
      <button
        type="button"
        className="phone-week-toggle"
        aria-expanded={detailsOpen}
        aria-controls="attendance-home-details"
        onClick={() => setDetailsOpen(!detailsOpen)}
      >
        Riwayat kehadiran <ChevronDown size={17} />
      </button>
      <div
        className={'home-attendance-details' + (detailsOpen ? ' expanded' : '')}
        id="attendance-home-details"
      >
        <AttendanceWeek />
        <div className="clock-pair">
          <div>
            <span>Check-in</span>
            <strong>{a.checkin || '––.––'}</strong>
          </div>
          <div>
            <span>Check-out</span>
            <strong>{a.checkout || '––.––'}</strong>
          </div>
        </div>
      </div>
      <Button className="checkin-action" onClick={() => navigate('kehadiran')}>
        {done ? <CheckCheck size={16} /> : <DoorOpen size={16} />}
        {done
          ? 'Lihat jurnal kehadiran'
          : active
            ? 'Check-out sekarang'
            : 'Check-in sekarang'}
      </Button>
    </section>
  );
}
function DailyList({
  navigate,
  stops,
}: {
  navigate: Navigate;
  stops: string[];
}) {
  const learning = useLearning();
  const progress = getLearningSummary();
  const material =
    learning.materials.find((item) => item.id === progress.materialIdToday) ??
    learning.materials.find((item) => !learning.complete[item.id]) ??
    learning.materials[0];
  const exam =
    learning.exams.find((item) => item.id === progress.examIdToday) ??
    learning.exams.find((item) => !learning.attempts[item.id]) ??
    learning.exams[0];
  const agenda = [
    {
      id: 'attendance',
      title: 'Check-in belajar',
      type: 'Kehadiran',
      meta: 'Jurnal harian',
      icon: CalendarCheck2,
      tint: 'peach',
      open: () => navigate('kehadiran'),
    },
    {
      id: 'material',
      title: material?.title ?? 'Pelajari satu materi',
      type: 'Materi',
      meta: material?.subject ?? 'Perpustakaan kelas',
      icon: BookOpen,
      tint: 'sage',
      open: () => navigate('materi', material?.id),
    },
    {
      id: 'exam',
      title: exam?.title ?? 'Ujian kelas',
      type: 'Ujian',
      meta: exam
        ? exam.subject + ' · ' + exam.questions.length + ' soal'
        : 'Evaluasi belajar',
      icon: ListChecks,
      tint: 'lilac',
      open: () => navigate('ujian', exam?.id),
    },
  ];
  return (
    <section className="agenda-block">
      <div className="section-heading">
        <h2>Agenda hari ini</h2>
        <span className="agenda-count">{stops.length} dari 3 selesai</span>
      </div>
      <div className="agenda-list home-panel">
        {agenda.map(({ id, title, type, meta, icon: Icon, tint, open }) => (
          <button className="agenda-row" key={id} onClick={open}>
            <span className={'tile-icon ' + tint}>
              <Icon size={21} strokeWidth={1.7} />
            </span>
            <span className="agenda-text">
              <strong>{title}</strong>
              <small>
                {type}
                <i /> {meta}
              </small>
            </span>
            {stops.includes(id) ? (
              <span className="agenda-done">
                <Check size={15} /> Selesai
              </span>
            ) : (
              <ChevronRight className="row-arrow" size={16} />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
function ClassUpdates({ navigate }: { navigate: Navigate }) {
  const summary = getLearningSummary();
  const posts = [...summary.posts].slice(0, 2);
  return (
    <section className="news-block">
      <div className="section-heading">
        <h2>Kabar kelas</h2>
        <button className="text-btn" onClick={() => navigate('kelas')}>
          Lihat forum
        </button>
      </div>
      <div className="news-list home-panel">
        {posts.map((post) => (
          <button
            key={post.id}
            className="news-item"
            onClick={() => navigate('kelas', post.id)}
          >
            <span
              className={
                'news-avatar ' + (post.initials === 'NP' ? 'peach' : 'sage')
              }
            >
              {post.initials}
            </span>
            <span className="news-copy">
              <small>
                {post.author}
                <i />{' '}
                {post.kind === 'diskusi'
                  ? 'Diskusi'
                  : post.kind === 'materi'
                    ? 'Materi'
                    : 'Ujian'}
              </small>
              <strong>{post.title}</strong>
              <span className="comment-label">
                <MessageCircle size={12} />
                {post.commentCount} balasan
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
export function StudentHome({ navigate }: { navigate: Navigate }) {
  const stops = getStops();
  return (
    <div className="learner-home">
      <div className="welcome">
        <div>
          <p className="journal-owner">Nara Putri <span aria-hidden="true">/</span> Kelas 5A · Penjelajah</p>
          <h1>Jurnal belajar</h1>
        </div>
        <time className="journal-date" dateTime={dayKey(new Date())}>
          {new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
        </time>
      </div>
      <div className="home-grid">
        <ActivityMapCard navigate={navigate} stops={stops} />
        <CheckinCard navigate={navigate} />
        <DailyList navigate={navigate} stops={stops} />
        <ClassUpdates navigate={navigate} />
      </div>
    </div>
  );
}
export function MapPage({ navigate }: { navigate: Navigate }) {
  const [labOpen, setLabOpen] = useState(false);
  const stops = getStops();
  return (
    <section className="campus-page">
      <header className="campus-heading">
        <div>
          <span className="eyebrow">
            <Boxes size={15} /> Kampus 3D <i /> Kelas 5A
          </span>
          <h1>Kepulauan Ilmu</h1>
        </div>
        <div
          className="campus-progress"
          aria-label={stops.length + ' dari 3 pos selesai hari ini'}
        >
          <div>
            <Flag size={14} />
            <strong>{stops.length}/3</strong>
            <span>pos hari ini</span>
          </div>
          <div className="campus-progress-marks" aria-hidden="true">
            {(['attendance', 'material', 'exam'] as Station[]).map(
              (station) => (
                <i
                  key={station}
                  className={stops.includes(station) ? 'done' : ''}
                />
              ),
            )}
          </div>
        </div>
      </header>
      <World3D
        completed={stops}
        onVisit={(id) => visitStation(id, navigate, true)}
        onExperiment={() => setLabOpen(true)}
        onClassroom={() => navigate('kelas-live')}
      />
      {labOpen && <WaterLab role="siswa" close={() => setLabOpen(false)} />}
    </section>
  );
}
