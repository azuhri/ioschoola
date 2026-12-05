export type Status = 'belum' | 'hadir' | 'selesai';
export type Mood = 'Semangat' | 'Tenang' | 'Butuh waktu';
export type Session = {
  day: string;
  start: number;
  end: number | null;
  mood: Mood;
  reflection: string;
};
export type PartnerStatus = 'Aktif' | 'Dalam tinjauan' | 'Nonaktif';
export type Partner = {
  id: string;
  name: string;
  city: string;
  contact: string;
  email: string;
  status: PartnerStatus;
  pupils: number;
  classes: number;
  samplePresent: number;
};
const attendanceKey = 'ruang-homeschool.attendance.v1';
const partnerKey = 'ruang-homeschool.partners.v1';
export const PRIMARY = 'lentera';
export const moods: Mood[] = ['Semangat', 'Tenang', 'Butuh waktu'];
export const statuses: PartnerStatus[] = [
  'Aktif',
  'Dalam tinjauan',
  'Nonaktif',
];
export const statusLabel: Record<Status, string> = {
  belum: 'Belum check-in',
  hadir: 'Sedang belajar',
  selesai: 'Selesai',
};

const fallbackMemory = new Map<string, string>();
const pendingWrites = new Set<string>();
function stored<T>(key: string, initial: () => T): T {
  const cached = fallbackMemory.get(key);
  if (pendingWrites.has(key) && cached) return JSON.parse(cached);
  try {
    const value = localStorage.getItem(key);
    if (value) return JSON.parse(value);
  } catch {
    /* Storage can be unavailable in a local preview. */
  }
  const memory = fallbackMemory.get(key);
  if (memory) return JSON.parse(memory);
  const data = initial();
  persist(key, data);
  return data;
}
function persist<T>(key: string, data: T) {
  const json = JSON.stringify(data);
  fallbackMemory.set(key, json);
  try {
    localStorage.setItem(key, json);
    pendingWrites.delete(key);
    return true;
  } catch {
    pendingWrites.add(key);
    return false;
  }
}
export function dayKey(date = new Date()) {
  const two = (value: number) => String(value).padStart(2, '0');
  return [
    date.getFullYear(),
    two(date.getMonth() + 1),
    two(date.getDate()),
  ].join('-');
}
export function agoDate(count: number, reference = new Date()) {
  const day = new Date(reference);
  day.setHours(12, 0, 0, 0);
  day.setDate(day.getDate() - count);
  return day;
}
export function dateLabel(day: string, short = false) {
  return new Date(day + 'T12:00:00').toLocaleDateString(
    'id-ID',
    short
      ? { weekday: 'short', day: 'numeric', month: 'short' }
      : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  );
}
export function clockLabel(t: number | null) {
  if (t == null) return '—';
  return new Date(t)
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    .replace(':', '.');
}
export function duration(s: Session, now = Date.now()) {
  return Math.max(0, Math.floor(((s.end ?? now) - s.start) / 60000));
}
export function durationLabel(minutes: number) {
  const hrs = Math.floor(minutes / 60),
    rest = minutes % 60;
  return hrs ? `${hrs} j${rest ? ' ' + rest + ' m' : ''}` : `${minutes} m`;
}
type AttendanceData = {
  anchor: string;
  seedTime?: number;
  sessions: Session[];
};
function seedAttendance(): AttendanceData {
  const reflections = [
    'Aku belajar membedakan awan dan uap air.',
    'Aku mencoba membuat diagram sendiri.',
    'Aku suka membaca cerita bersama teman.',
  ];
  const sessions = [1, 2, 4].map((offset, i) => {
    const time = agoDate(offset);
    time.setHours(8, 5 + i * 4, 0, 0);
    return {
      day: dayKey(time),
      start: +time,
      end: +time + (76 + 9 * i) * 60000,
      mood: moods[i],
      reflection: reflections[i],
    };
  });
  return { anchor: dayKey(), seedTime: Date.now(), sessions };
}
export function getAttendanceData() {
  return stored(attendanceKey, seedAttendance);
}
export function getAttendanceSummary() {
  const { sessions } = getAttendanceData();
  const current = sessions.find((s) => s.day === dayKey());
  const days = new Set(sessions.map((s) => s.day));
  let offset = current ? 0 : 1,
    streak = 0;
  while (days.has(dayKey(agoDate(offset++)))) streak++;
  const status: Status = !current
    ? 'belum'
    : current.end == null
      ? 'hadir'
      : 'selesai';
  return {
    status,
    checkin: current ? clockLabel(current.start) : null,
    checkout: current?.end != null ? clockLabel(current.end) : null,
    minutes: current ? duration(current) : 0,
    streak,
  };
}
export function recordAttendance(
  action: 'in' | 'out',
  day: string,
  mood: Mood,
  reflection: string,
  endedAt?: number,
) {
  const data = getAttendanceData();
  const existing = data.sessions.find((s) => s.day === day);
  if (action === 'in') {
    if (
      day !== dayKey() ||
      existing ||
      data.sessions.some((s) => s.end == null)
    )
      throw new Error(
        'Kehadiran sudah berubah. Periksa status sesi yang tampil.',
      );
    data.sessions.unshift({
      day,
      start: Date.now(),
      end: null,
      mood,
      reflection: '',
    });
  } else {
    if (!existing || existing.end != null)
      throw new Error('Sesi ini sudah ditutup.');
    const end = endedAt ?? Date.now();
    if (!Number.isFinite(end) || end < existing.start || end > Date.now())
      throw new Error(
        'Pilih waktu selesai di antara waktu check-in dan saat ini.',
      );
    existing.end = end;
    existing.reflection = reflection.trim().slice(0, 500);
  }
  const saved = persist(attendanceKey, data);
  window.dispatchEvent(new Event('attendance-changed'));
  return saved;
}

export const pupils = [
  { name: 'Nara Putri', id: 'nara', color: 'peach' },
  { name: 'Alya Rahman', id: 'alya', color: 'mint' },
  { name: 'Bima Santoso', id: 'bima', color: 'blue' },
  { name: 'Citra Dewi', id: 'citra', color: 'lilac' },
  { name: 'Daffa Akbar', id: 'daffa', color: 'gold' },
  { name: 'Hana Kirana', id: 'hana', color: 'mint' },
  { name: 'Raka Wijaya', id: 'raka', color: 'blue' },
  { name: 'Zahra Aulia', id: 'zahra', color: 'lilac' },
];
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join('')
    .toUpperCase();
}
export function cohort(day: string) {
  const data = getAttendanceData();
  const anchor = new Date(data.anchor + 'T12:00:00');
  const offset = Math.round(
    (+anchor - +new Date(day + 'T12:00:00')) / 86400000,
  );
  return pupils.map((p, i) => {
    let session: Session | undefined;
    if (!i) session = data.sessions.find((s) => s.day === day);
    else if (
      offset >= 0 &&
      offset <= 6 &&
      (i + offset) % 4 !== 0 &&
      !(offset === 0 && i === 6)
    ) {
      const hour = new Date(day + 'T08:00:00');
      hour.setMinutes(i * 3);
      const sameDay = day === dayKey();
      const firstVisit = data.seedTime ?? +anchor;
      const floor = +new Date(day + 'T00:00:00');
      const start =
        offset === 0
          ? Math.min(+hour, Math.max(floor, firstVisit - (74 - i * 2) * 60000))
          : +hour;
      const end =
        sameDay && i % 3
          ? null
          : Math.min(
              offset === 0 && sameDay ? firstVisit : Date.now(),
              start + (52 + i) * 60000,
            );
      session = {
        day,
        start,
        end,
        mood: moods[i % moods.length],
        reflection: '',
      };
    }
    const status: Status = !session
      ? 'belum'
      : session.end == null
        ? 'hadir'
        : 'selesai';
    return { ...p, session, status };
  });
}
function seedPartners(): Partner[] {
  return [
    {
      id: PRIMARY,
      name: 'Lentera Homeschooling',
      city: 'Bandung',
      contact: 'Maya Lestari',
      email: 'maya@lentera.example',
      status: 'Aktif',
      pupils: pupils.length,
      classes: 1,
      samplePresent: 0,
    },
    {
      id: 'tunas',
      name: 'Rumah Belajar Tunas',
      city: 'Yogyakarta',
      contact: 'Dimas Prasetyo',
      email: 'dimas@tunas.example',
      status: 'Aktif',
      pupils: 24,
      classes: 3,
      samplePresent: 17,
    },
    {
      id: 'bumi',
      name: 'Sekolah Rumah Bumi',
      city: 'Bogor',
      contact: 'Laras Ayu',
      email: 'laras@bumi.example',
      status: 'Aktif',
      pupils: 16,
      classes: 2,
      samplePresent: 12,
    },
    {
      id: 'serambi',
      name: 'Serambi Cendekia',
      city: 'Malang',
      contact: 'Reza Kurnia',
      email: 'reza@serambi.example',
      status: 'Dalam tinjauan',
      pupils: 0,
      classes: 0,
      samplePresent: 0,
    },
  ];
}
export function getPartners() {
  return stored(partnerKey, seedPartners);
}
export function getPrimaryPartner() {
  return getPartners().find((p) => p.id === PRIMARY) ?? seedPartners()[0];
}
export function upsertPartner(partner: Partner) {
  const list = getPartners();
  if (
    !partner.name.trim() ||
    !partner.city.trim() ||
    !partner.contact.trim() ||
    !partner.email.trim()
  )
    throw new Error(
      'Lengkapi nama lembaga, kota, penanggung jawab, dan email.',
    );
  if (
    list.some(
      (p) =>
        p.id !== partner.id &&
        p.name.trim().toLocaleLowerCase() ===
          partner.name.trim().toLocaleLowerCase(),
    )
  )
    throw new Error('Nama lembaga sudah terdaftar.');
  const current = list.findIndex((p) => p.id === partner.id);
  if (current === -1) list.unshift(partner);
  else list[current] = partner;
  const saved = persist(partnerKey, list);
  window.dispatchEvent(new Event('partners-changed'));
  return saved;
}
export function partnerPresence(partner: Partner) {
  if (partner.id === PRIMARY)
    return cohort(dayKey()).filter((p) => p.session).length;
  return getAttendanceData().anchor === dayKey() ? partner.samplePresent : 0;
}
