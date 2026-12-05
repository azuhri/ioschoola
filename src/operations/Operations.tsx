import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Coffee,
  Flame,
  Leaf,
  LogIn,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Search,
  Smile,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import { getLearningSummary } from '../learning/store';
import {
  PRIMARY,
  agoDate,
  clockLabel,
  cohort,
  dateLabel,
  dayKey,
  duration,
  durationLabel,
  getAttendanceData,
  getAttendanceSummary,
  getPartners,
  getPrimaryPartner,
  initials,
  moods,
  partnerPresence,
  recordAttendance,
  statusLabel,
  statuses,
  upsertPartner,
  type Mood,
  type Partner,
  type PartnerStatus,
} from './data';
import './operations.css';
export { getAttendanceSummary, getPrimaryPartner } from './data';

type Navigate = (key: 'kelas' | 'materi' | 'ujian' | 'kehadiran') => void;
const moodIcons: Record<Mood, LucideIcon> = {
  Semangat: Sun,
  Tenang: Leaf,
  'Butuh waktu': Coffee,
};

function useChanges() {
  const [, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision((r) => r + 1);
    const names = [
      'storage',
      'partners-changed',
      'attendance-changed',
      'learning-changed',
    ];
    names.forEach((n) => window.addEventListener(n, refresh));
    const timer = setInterval(refresh, 30_000);
    return () => {
      clearInterval(timer);
      names.forEach((n) => window.removeEventListener(n, refresh));
    };
  }, []);
}
function PageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub: string;
  action?: ReactNode;
}) {
  return (
    <header className="op-page-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </header>
  );
}
function CardHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="op-card-head">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}
function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="op-stat">
      <div><span>{label}</span><strong>{value}</strong></div>
    </div>
  );
}
function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={'op-tag op-tag-' + tone}>{children}</span>;
}
function Person({ name, color = 'mint' }: { name: string; color?: string }) {
  return (
    <span className="op-person">
      <span className={'op-avatar op-' + color}>{initials(name)}</span>
      <span>{name}</span>
    </span>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="op-empty">{children}</div>;
}
function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = el.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    return () => {
      dialog?.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      className="op-dialog"
      ref={el}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === el.current) {
          const r = el.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="op-x"
          aria-label="Tutup"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Attendance({ onChange }: { onChange: () => void }) {
  useChanges();
  const [mood, setMood] = useState<Mood>('Semangat'),
    [reflection, setReflection] = useState(''),
    [finish, setFinish] = useState(''),
    [notice, setNotice] = useState(''),
    [error, setError] = useState('');
  const data = getAttendanceData(),
    today = dayKey(),
    summary = getAttendanceSummary();
  const current = data.sessions.find((s) => s.day === today),
    old = data.sessions.find((s) => s.end == null && s.day !== today),
    active = old ?? current;
  const status = old ? 'hadir' : summary.status;
  const history = [...data.sessions].sort((a, b) => b.start - a.start);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const entering = status === 'belum';
      const saved = recordAttendance(
        entering ? 'in' : 'out',
        active?.day ?? today,
        mood,
        reflection,
        old ? new Date(finish).getTime() : undefined,
      );
      setReflection('');
      setFinish('');
      setNotice(
        (entering
          ? 'Check-in tercatat.'
          : 'Check-out tercatat.') +
          (saved
            ? ''
            : ' Penyimpanan browser terbatas. Catatan tersedia selama halaman ini terbuka.'),
      );
      onChange();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <section className="ops">
      <PageHead
        title="Kehadiran"
        sub="Jurnal kehadiran Nara Putri · Kelas 5A"
      />
      <div className="op-attendance-layout">
        <article className={'op-card op-session op-session-' + status}>
          <div className="op-session-meta">
            <span>
              <CalendarDays size={15} />
              {dateLabel(active?.day ?? today)}
            </span>
            <Tag tone={status === 'belum' ? 'neutral' : 'mint'}>
              {statusLabel[status]}
            </Tag>
          </div>
          <div className="op-session-main">
            <h2>
              {old
                ? 'Sesi sebelumnya masih terbuka'
                : status === 'belum'
                  ? 'Mulai sesi belajar'
                  : status === 'hadir'
                    ? 'Sesi belajar sedang berjalan'
                    : 'Sesi belajarmu selesai'}
            </h2>
            <p>
              {old
                ? 'Isi waktu selesai untuk menutup sesi sebelumnya dan memulai hari baru.'
                : status === 'belum'
                  ? 'Pilih suasana hatimu sebelum masuk ke kelas.'
                  : status === 'hadir'
                    ? `Kamu check-in pukul ${summary.checkin}. Akhiri sesi setelah kegiatan belajarmu selesai.`
                    : `Kamu belajar selama ${durationLabel(summary.minutes)} hari ini.`}
            </p>
          </div>
          {status !== 'selesai' && (
            <form className="op-attendance-form" onSubmit={submit}>
              {status === 'belum' ? (
                <fieldset className="op-moods">
                  <legend>Bagaimana perasaanmu?</legend>
                  <div>
                    {moods.map((m) => {
                      const Icon = moodIcons[m];
                      return (
                        <label key={m}>
                          <input
                            type="radio"
                            name="daily-mood"
                            value={m}
                            checked={mood === m}
                            onChange={() => setMood(m)}
                          />
                          <span>
                            <Icon size={16} />
                            {m}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ) : (
                <>
                  {old && (
                    <label className="op-field">
                      Waktu selesai
                      <input
                        type="datetime-local"
                        required
                        value={finish}
                        onChange={(e) => setFinish(e.target.value)}
                      />
                    </label>
                  )}
                  <label className="op-field">
                    Refleksi singkat <small>Opsional</small>
                    <textarea
                      rows={2}
                      maxLength={500}
                      placeholder="Apa yang paling kamu sukai hari ini?"
                      value={reflection}
                      onChange={(e) => setReflection(e.target.value)}
                    />
                  </label>
                </>
              )}
              <button className="op-btn op-primary" type="submit">
                {status === 'belum' ? (
                  <LogIn size={17} />
                ) : (
                  <LogOut size={17} />
                )}{' '}
                {status === 'belum'
                  ? 'Check-in sekarang'
                  : old
                    ? 'Tutup sesi sebelumnya'
                    : 'Check-out sekarang'}
              </button>
            </form>
          )}
          {status === 'selesai' && current?.reflection && (
            <div className="op-reflection">
              <strong>Refleksi hari ini</strong>
              <p>{current.reflection}</p>
            </div>
          )}
          <div className="op-live-message" role="status">
            {notice}
          </div>
          {error && (
            <p className="op-error" role="alert">
              {error}
            </p>
          )}
        </article>
        <aside className="op-card op-side-card">
          <CardHead title="Catatan hari ini" />
          <dl className="op-detail-list">
            {(
              [
                [ArrowDownLeft, 'Check-in', summary.checkin ?? '—'],
                [ArrowUpRight, 'Check-out', summary.checkout ?? '—'],
                [
                  Clock3,
                  'Durasi belajar',
                  current ? durationLabel(summary.minutes) : '—',
                ],
                [Smile, 'Suasana hati', current?.mood ?? '—'],
              ] as [LucideIcon, string, string][]
            ).map(([Icon, text, value]) => (
              <div key={text}>
                <dt>
                  <Icon size={16} />
                  {text}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="op-streak">
            <Flame size={21} />
            <div>
              <strong>{summary.streak} hari beruntun</strong>
              <small>Rangkaian hari check-in</small>
            </div>
          </div>
        </aside>
      </div>
      <article className="op-card">
        <CardHead
          title="Riwayat kehadiran"
          sub="Sesi dikelompokkan menurut tanggal check-in."
        />
        <div className="op-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Durasi</th>
                <th>Suasana hati</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((s) => (
                <tr key={s.day}>
                  <td className="op-record-title">
                    <b>{dateLabel(s.day, true)}</b>
                  </td>
                  <td data-label="Check-in">{clockLabel(s.start)}</td>
                  <td data-label="Check-out">{clockLabel(s.end)}</td>
                  <td data-label="Durasi">{durationLabel(duration(s))}</td>
                  <td data-label="Suasana hati">{s.mood}</td>
                  <td data-label="Status">
                    <Tag tone={s.end == null ? 'amber' : 'mint'}>
                      {s.end == null ? 'Terbuka' : 'Selesai'}
                    </Tag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </section>
  );
}
type StudentRow = ReturnType<typeof cohort>[number];
function AttendanceRoster() {
  const [day, setDay] = useState(dayKey()),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('semua'),
    [detail, setDetail] = useState<StudentRow | null>(null);
  const rows = cohort(day);
  const visible = rows.filter(
    (p) =>
      p.name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (filter === 'semua' || p.status === filter),
  );
  return (
    <>
      <div className="op-stats">
        <Stat label="Siswa terdaftar" value={rows.length} />
        <Stat
          label="Sudah check-in"
          value={rows.filter((p) => p.session).length}
        />
        <Stat
          label="Sudah check-out"
          value={rows.filter((p) => p.status === 'selesai').length}
        />
      </div>
      <article className="op-card">
        <CardHead title="Presensi siswa" sub="Kelas 5A · Penjelajah" />
        <div className="op-tools">
          <label className="op-search">
            <Search size={16} />
            <input
              aria-label="Cari nama siswa"
              value={search}
              placeholder="Cari nama siswa…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <input
            type="date"
            aria-label="Tanggal kehadiran"
            value={day}
            max={dayKey()}
            onChange={(e) => e.target.value && setDay(e.target.value)}
          />
          <select
            aria-label="Filter status kehadiran"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="semua">Semua status</option>
            {Object.entries(statusLabel).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="op-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Siswa</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Durasi</th>
                <th>Status</th>
                <th>
                  <span className="op-sr">Detail</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id}>
                  <td className="op-record-title">
                    <Person name={p.name} color={p.color} />
                  </td>
                  <td data-label="Check-in">{clockLabel(p.session?.start ?? null)}</td>
                  <td data-label="Check-out">{clockLabel(p.session?.end ?? null)}</td>
                  <td data-label="Durasi">
                    {p.session ? durationLabel(duration(p.session)) : '—'}
                  </td>
                  <td data-label="Status">
                    <Tag
                      tone={
                        p.status === 'belum'
                          ? 'neutral'
                          : p.status === 'hadir'
                            ? 'amber'
                            : 'mint'
                      }
                    >
                      {statusLabel[p.status]}
                    </Tag>
                  </td>
                  <td className="op-record-action">
                    <button
                      className="op-row-action"
                      aria-label={'Lihat kehadiran ' + p.name}
                      onClick={() => setDetail(p)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <Empty>Tidak ada siswa yang sesuai pencarian.</Empty>
        )}
      </article>
      {detail && (
        <Dialog title={detail.name} onClose={() => setDetail(null)}>
          <p className="op-dialog-sub">{dateLabel(day)}</p>
          <dl className="op-dialog-list">
            <div>
              <dt>Status kehadiran</dt>
              <dd>{statusLabel[detail.status]}</dd>
            </div>
            <div>
              <dt>Suasana hati</dt>
              <dd>{detail.session?.mood ?? '—'}</dd>
            </div>
            <div>
              <dt>Refleksi siswa</dt>
              <dd>{detail.session?.reflection || 'Belum ada refleksi.'}</dd>
            </div>
          </dl>
        </Dialog>
      )}
    </>
  );
}
function sampleResults(
  id: string,
  learning: ReturnType<typeof getLearningSummary>,
) {
  if (id === 'nara')
    return {
      material: learning.completedMaterialCount,
      exam: learning.submittedExamCount,
      score: learning.examAverage,
    };
  const idx = [
    'alya',
    'bima',
    'citra',
    'daffa',
    'hana',
    'raka',
    'zahra',
  ].indexOf(id);
  return {
    material: Math.min(learning.materialCount, [2, 1, 2, 0, 1, 1, 2][idx]),
    exam: Math.min(learning.examCount, [1, 1, 1, 0, 0, 1, 1][idx]),
    score:
      learning.examCount && ![3, 4].includes(idx)
        ? [67, 100, 67, 0, 0, 67, 100][idx]
        : null,
  };
}
function StudentRoster() {
  const [search, setSearch] = useState(''),
    [detail, setDetail] = useState<StudentRow | null>(null);
  const rows = cohort(dayKey()).filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const learning = getLearningSummary();
  return (
    <article className="op-card">
      <CardHead title="Progres siswa" sub="Kelas 5A · Penjelajah" />
      <div className="op-tools">
        <label className="op-search">
          <Search size={16} />
          <input
            value={search}
            aria-label="Cari siswa"
            placeholder="Cari siswa…"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="op-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Siswa</th>
              <th>Materi selesai</th>
              <th>Ujian dikumpulkan</th>
              <th>Nilai rata-rata</th>
              <th>
                <span className="op-sr">Detail</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const r = sampleResults(p.id, learning);
              return (
                <tr key={p.id}>
                  <td className="op-record-title">
                    <Person name={p.name} color={p.color} />
                  </td>
                  <td data-label="Materi selesai">
                    {r.material} / {learning.materialCount}
                  </td>
                  <td data-label="Ujian dikumpulkan">
                    {r.exam} / {learning.examCount}
                  </td>
                  <td data-label="Nilai rata-rata">{r.score == null ? '—' : Math.round(r.score)}</td>
                  <td className="op-record-action">
                    <button
                      className="op-row-action"
                      aria-label={'Lihat progres ' + p.name}
                      onClick={() => setDetail(p)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!rows.length && <Empty>Siswa tidak ditemukan.</Empty>}
      {detail && (
        <Dialog
          title={'Progres ' + detail.name}
          onClose={() => setDetail(null)}
        >
          <p className="op-dialog-sub">Kelas 5A · Penjelajah</p>
          <dl className="op-dialog-list">
            {Object.entries({
              'Materi selesai': `${sampleResults(detail.id, learning).material} dari ${learning.materialCount}`,
              'Ujian dikumpulkan': `${sampleResults(detail.id, learning).exam} dari ${learning.examCount}`,
              'Nilai rata-rata':
                sampleResults(detail.id, learning).score ?? 'Belum ada nilai',
              'Kehadiran hari ini': statusLabel[detail.status],
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Dialog>
      )}
    </article>
  );
}
function AttendanceChart() {
  const values = Array.from({ length: 7 }, (_, i) => {
    const date = agoDate(6 - i);
    const rows = cohort(dayKey(date));
    return {
      day: dayKey(date),
      label: date.toLocaleDateString('id-ID', { weekday: 'short' }),
      value: rows.filter((r) => r.session).length,
      total: rows.length,
    };
  });
  return (
    <article className="op-card">
      <CardHead
        title="Kehadiran kelas"
        sub="Jumlah siswa yang check-in selama 7 hari terakhir."
      />
      <div className="op-chart">
        {values.map((v, i) => (
          <div
            key={v.day}
            className={'op-chart-group ' + (i === 6 ? 'is-today' : '')}
            aria-label={`${dateLabel(v.day, true)}: ${v.value} dari ${v.total} siswa`}
          >
            <b>{v.value}</b>
            <div className="op-bar-track">
              <span style={{ height: (v.value / v.total) * 100 + '%' }} />
            </div>
            <small>{v.label}</small>
          </div>
        ))}
      </div>
    </article>
  );
}
export function PartnerDashboard({
  view,
  onNavigate,
}: {
  view: 'ringkasan' | 'siswa' | 'kehadiran';
  onNavigate: Navigate;
}) {
  useChanges();
  const rows = cohort(dayKey()),
    learning = getLearningSummary(),
    school = getPrimaryPartner();
  if (view === 'kehadiran')
    return (
      <section className="ops">
        <PageHead title="Kehadiran siswa" sub={school.name} />
        <AttendanceRoster />
      </section>
    );
  if (view === 'siswa')
    return (
      <section className="ops">
        <PageHead title="Siswa" sub={school.name} />
        <StudentRoster />
      </section>
    );
  return (
    <section className="ops">
      <PageHead title="Beranda mitra" sub={school.name + ' · Bu Maya'} />
      <div className="op-stats">
        <Stat
          label="Siswa terdaftar"
          value={rows.length}
        />
        <Stat
          label="Check-in hari ini"
          value={rows.filter((r) => r.session).length}
        />
        <Stat
          label="Materi kelas"
          value={learning.materialCount}
        />
        <Stat
          label="Ujian tersedia"
          value={learning.examCount}
        />
      </div>
      <div className="op-overview-grid">
        <AttendanceChart />
        <article className="op-card">
          <CardHead title="Kelola pembelajaran" sub="Kelas 5A · Penjelajah" />
          <div className="op-quick">
            {(
              [
                [
                  BookOpen,
                  'Materi kelas',
                  'PDF, presentasi, dan sesi video',
                  'materi',
                  'mint',
                ],
                [
                  ClipboardCheck,
                  'Ujian kelas',
                  'Soal dan hasil pengerjaan siswa',
                  'ujian',
                  'lilac',
                ],
                [
                  LogIn,
                  'Rekap kehadiran',
                  'Waktu masuk dan keluar siswa',
                  'kehadiran',
                  'peach',
                ],
              ] as [
                LucideIcon,
                string,
                string,
                Parameters<Navigate>[0],
                string,
              ][]
            ).map(([Icon, title, sub, key, tone]) => (
              <button key={key} onClick={() => onNavigate(key)}>
                <span className={'op-icon op-' + tone}>
                  <Icon size={18} />
                </span>
                <span>
                  <strong>{title}</strong>
                  <small>{sub}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </article>
      </div>
      <StudentRoster />
    </section>
  );
}
function statusTone(status: PartnerStatus) {
  return status === 'Aktif'
    ? 'mint'
    : status === 'Dalam tinjauan'
      ? 'amber'
      : 'neutral';
}
function PartnerForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Partner | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState(
    () =>
      initial ?? {
        id:
          'mitra-' +
          Date.now().toString(36) +
          '-' +
          Math.random().toString(36).slice(2, 7),
        name: '',
        city: '',
        contact: '',
        email: '',
        status: 'Dalam tinjauan' as PartnerStatus,
        pupils: 0,
        classes: 0,
        samplePresent: 0,
      },
  );
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    try {
      const partner = {
        ...form,
        name: form.name.trim(),
        city: form.city.trim(),
        contact: form.contact.trim(),
        email: form.email.trim().toLowerCase(),
      };
      const saved = upsertPartner(partner);
      onSaved(
        (initial ? 'Perubahan ' : 'Pendaftaran ') +
          partner.name +
          ' tersimpan.' +
          (saved ? '' : ' Data tersedia selama halaman ini terbuka.'),
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Dialog title={initial ? 'Edit mitra' : 'Tambah mitra'} onClose={onClose}>
      <form className="op-form" onSubmit={submit}>
        {(
          [
            ['name', 'Nama lembaga', 'Contoh: Rumah Belajar Pelita'],
            ['city', 'Kota / kabupaten', 'Contoh: Bandung'],
            ['contact', 'Penanggung jawab', 'Nama lengkap penanggung jawab'],
            ['email', 'Email kontak', 'nama@lembaga.id'],
          ] as const
        ).map(([key, label, placeholder]) => (
          <label className="op-field" key={key}>
            {label}
            <input
              type={key === 'email' ? 'email' : 'text'}
              required
              maxLength={key === 'email' ? 160 : 100}
              value={form[key]}
              placeholder={placeholder}
              onChange={(e) =>
                setForm((f) => ({ ...f, [key]: e.target.value }))
              }
            />
          </label>
        ))}
        <label className="op-field">
          Status kemitraan
          <select
            value={form.status}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                status: e.target.value as PartnerStatus,
              }))
            }
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {error && (
          <p className="op-error" role="alert">
            {error}
          </p>
        )}
        <div className="op-form-actions">
          <button
            className="op-btn op-secondary"
            type="button"
            onClick={onClose}
          >
            Batal
          </button>
          <button className="op-btn op-primary" type="submit">
            <Check size={16} />
            {initial ? 'Simpan perubahan' : 'Simpan mitra'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function PartnerDetail({
  partner: p,
  onClose,
  edit,
}: {
  partner: Partner;
  onClose: () => void;
  edit: () => void;
}) {
  return (
    <Dialog title={p.name} onClose={onClose}>
      <div className="op-detail-loc">
        <span>
          <MapPin size={15} />
          {p.city}
        </span>
        <Tag tone={statusTone(p.status)}>{p.status}</Tag>
      </div>
      <dl className="op-dialog-list">
        <div>
          <dt>Penanggung jawab</dt>
          <dd>{p.contact}</dd>
        </div>
        <div>
          <dt>Email kontak</dt>
          <dd>{p.email}</dd>
        </div>
        <div>
          <dt>Kelas terdaftar</dt>
          <dd>{p.classes}</dd>
        </div>
        <div>
          <dt>Siswa terdaftar</dt>
          <dd>{p.pupils}</dd>
        </div>
        <div>
          <dt>Check-in hari ini</dt>
          <dd>{partnerPresence(p)} siswa</dd>
        </div>
        {p.id === PRIMARY && (
          <div>
            <dt>Kelas pembelajaran</dt>
            <dd>5A · Penjelajah</dd>
          </div>
        )}
      </dl>
      <div className="op-form-actions">
        <button className="op-btn op-secondary" onClick={edit}>
          <Pencil size={15} /> Edit mitra
        </button>
      </div>
    </Dialog>
  );
}
export function AdminDashboard({ view }: { view: 'ringkasan' | 'mitra' }) {
  useChanges();
  const partners = getPartners(),
    active = partners.filter((p) => p.status === 'Aktif'),
    enrolled = active.reduce((n, p) => n + p.pupils, 0),
    present = active.reduce((n, p) => n + partnerPresence(p), 0);
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('semua'),
    [detail, setDetail] = useState<string | null>(null),
    [form, setForm] = useState<Partner | null | undefined>(undefined),
    [notice, setNotice] = useState('');
  const selected = partners.find((p) => p.id === detail);
  const filtered = partners.filter(
    (p) =>
      (filter === 'semua' || p.status === filter) &&
      [p.name, p.city, p.contact]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const ranking = [...active]
    .sort((a, b) => b.pupils - a.pupils)
    .filter((p) => p.pupils > 0);
  const pending = partners.filter((p) => p.status === 'Dalam tinjauan');
  return (
    <section className="ops">
      <PageHead
        title={view === 'ringkasan' ? 'Ringkasan bisnis' : 'Data mitra'}
        sub={
          view === 'ringkasan'
            ? 'Aktivitas belajar dan perkembangan lembaga mitra.'
            : 'Kelola lembaga homeschooling yang terdaftar di platform.'
        }
        action={
          <button
            className="op-btn op-primary"
            onClick={() => {
              setForm(null);
              setNotice('');
            }}
          >
            <Plus size={17} />
            Tambah mitra
          </button>
        }
      />
      {notice && (
        <p className="op-success" role="status">
          <Check size={15} />
          {notice}
        </p>
      )}
      {view === 'ringkasan' && (
        <>
          <div className="op-stats">
            <Stat label="Mitra aktif" value={active.length} />
            <Stat
              label="Siswa di mitra aktif"
              value={enrolled}
            />
            <Stat
              label="Kelas di mitra aktif"
              value={active.reduce((n, p) => n + p.classes, 0)}
            />
            <Stat
              label="Check-in hari ini"
              value={present}
            />
          </div>
          <div className="op-admin-grid">
            <article className="op-card">
              <CardHead
                title="Sebaran siswa"
                sub="Jumlah siswa per mitra aktif."
              />
              <div className="op-rank">
                {ranking.map((p) => (
                  <button key={p.id} onClick={() => setDetail(p.id)}>
                    <span>{p.name}</span>
                    <b>{p.pupils}</b>
                    <i>
                      <i
                        style={{
                          width:
                            (100 * p.pupils) / Math.max(1, ranking[0].pupils) +
                            '%',
                        }}
                      />
                    </i>
                  </button>
                ))}
                {!ranking.length && (
                  <Empty>Belum ada siswa pada mitra aktif.</Empty>
                )}
              </div>
            </article>
            <article className="op-card">
              <CardHead
                title="Menunggu tinjauan"
                sub="Periksa data lembaga sebelum mengaktifkan kemitraan."
              />
              <div className="op-pending">
                {pending.map((p) => (
                  <button key={p.id} onClick={() => setDetail(p.id)}>
                    <span className="op-icon op-gold">
                      <Building2 size={19} />
                    </span>
                    <span>
                      <b>{p.name}</b>
                      <small>{p.city}</small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))}
                {!pending.length && (
                  <Empty>Semua pendaftaran telah ditinjau.</Empty>
                )}
              </div>
            </article>
          </div>
        </>
      )}
      <article className="op-card">
        <CardHead
          title="Daftar mitra"
          sub={partners.length + ' lembaga terdaftar'}
        />
        <div className="op-tools">
          <label className="op-search">
            <Search size={16} />
            <input
              aria-label="Cari mitra"
              value={search}
              placeholder="Cari mitra, kota, atau kontak…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter status mitra"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="semua">Semua status</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="op-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lembaga</th>
                <th>Kota</th>
                <th>Siswa</th>
                <th>Check-in hari ini</th>
                <th>Status</th>
                <th>
                  <span className="op-sr">Detail</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr key={p.id}>
                  <td className="op-record-title">
                    <Person
                      name={p.name}
                      color={['mint', 'peach', 'blue', 'lilac'][i % 4]}
                    />
                  </td>
                  <td data-label="Kota">{p.city}</td>
                  <td data-label="Siswa">{p.pupils}</td>
                  <td data-label="Check-in hari ini">{partnerPresence(p)}</td>
                  <td data-label="Status">
                    <Tag tone={statusTone(p.status)}>{p.status}</Tag>
                  </td>
                  <td className="op-record-action">
                    <button
                      className="op-row-action"
                      aria-label={'Lihat ' + p.name}
                      onClick={() => setDetail(p.id)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <Empty>Tidak ada mitra yang sesuai pencarian.</Empty>
        )}
      </article>
      {selected && form === undefined && (
        <PartnerDetail
          partner={selected}
          onClose={() => setDetail(null)}
          edit={() => {
            setDetail(null);
            setForm(selected);
            setNotice('');
          }}
        />
      )}
      {form !== undefined && (
        <PartnerForm
          initial={form}
          onClose={() => setForm(undefined)}
          onSaved={(message) => {
            setForm(undefined);
            setDetail(null);
            setNotice(message);
          }}
        />
      )}
    </section>
  );
}
