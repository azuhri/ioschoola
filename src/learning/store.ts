import { useSyncExternalStore } from 'react';

export type Role = 'siswa' | 'mitra';
export type UploadKind = 'pdf' | 'ppt' | 'video' | 'live';
export type MaterialKind = UploadKind | 'lab';
export type PostKind = 'diskusi' | 'materi' | 'ujian';
export interface Material {
  id: string;
  title: string;
  subject: string;
  description: string;
  kind: MaterialKind;
  filename?: string;
  url?: string;
  scheduled?: string;
  sample?: boolean;
}
export interface Question {
  prompt: string;
  choices: string[];
  correct: number;
  reason?: string;
}
export interface Exam {
  id: string;
  title: string;
  subject: string;
  description: string;
  questions: Question[];
}
export interface Reply {
  id: string;
  author: string;
  body: string;
  time: number;
}
export interface Post {
  id: string;
  title: string;
  body: string;
  author: string;
  initials: string;
  subject: string;
  kind: PostKind;
  target?: string;
  comments: Reply[];
  time: number;
}
export interface Attempt {
  answers: number[];
  score: number;
  submitted: number;
}
export interface LearningState {
  materials: Material[];
  exams: Exam[];
  posts: Post[];
  complete: Record<string, number>;
  attempts: Record<string, Attempt>;
  drafts: Record<string, number[]>;
  days?: Record<string, { material?: boolean; exam?: boolean; materialId?: string; examId?: string }>;
}
const key = 'ruangbelajar.lentera.kelas5.v1';
export const identity = {
  siswa: { name: 'Nara Putri', initials: 'NP' },
  mitra: { name: 'Bu Maya', initials: 'BM' },
};
const first = new Date(Date.now() - 30 * 60 * 1000);
export const WATER_LAB: Material = {
  id: 'campus-water-lab',
  title: 'Lab siklus air',
  subject: 'IPAS',
  kind: 'lab',
  description:
    'Jalankan tiga percobaan pada diorama untuk mengamati penguapan, pembentukan awan, dan hujan.',
};
const initial: LearningState = {
  materials: [
    {
      id: 'water-cycle',
      title: 'Mengenal siklus air',
      subject: 'IPAS',
      description:
        'Ikuti perjalanan air dari genangan di halaman hingga kembali menjadi hujan. Gambar kembali siklusnya di buku catatanmu.',
      kind: 'pdf',
      filename: 'Mengenal-siklus-air.pdf',
      sample: true,
    },
    {
      id: 'cloud-slides',
      title: 'Genangan itu ke mana?',
      subject: 'IPAS',
      description:
        'Amati empat gambar tentang penguapan, awan, dan hujan. Ceritakan kembali satu tahap dengan kata-katamu sendiri.',
      kind: 'ppt',
      filename: 'Genangan-itu-ke-mana.pptx',
      sample: true,
    },
    {
      id: 'cloud-film',
      title: 'Perjalanan setetes air',
      subject: 'IPAS',
      description:
        'Tonton video pendek ini. Kamu boleh menjeda video untuk membaca dan mencatat setiap tahap.',
      kind: 'video',
      filename: 'Perjalanan-setetes-air.mp4',
      sample: true,
    },
    WATER_LAB,
  ],
  exams: [
    {
      id: 'water-quiz',
      title: 'Kuis siklus air',
      subject: 'IPAS',
      description: 'Ingat kembali apa yang terjadi pada air di halaman ketika matahari bersinar.',
      questions: [
        {
          prompt: 'Apa yang terjadi ketika air di genangan menerima panas matahari?',
          choices: ['Air menguap', 'Air membeku', 'Air menjadi tanah'],
          correct: 0,
          reason: 'Panas membantu air cair berubah menjadi uap air.',
        },
        {
          prompt: 'Saat uap air mendingin dan berubah menjadi titik-titik air, proses ini disebut apa?',
          choices: ['Penguapan', 'Pengembunan', 'Pembekuan'],
          correct: 1,
          reason: 'Pengembunan mengubah uap air menjadi air cair.',
        },
        {
          prompt: 'Pilih urutan yang menggambarkan sebagian perjalanan air dalam siklus air.',
          choices: [
            'Awan terbentuk, air menguap, hujan turun',
            'Hujan turun, awan terbentuk, air menguap',
            'Air menguap, awan terbentuk, hujan turun',
          ],
          correct: 2,
          reason: 'Air menguap, mengembun membentuk awan, lalu dapat turun sebagai hujan.',
        },
      ],
    },
  ],
  posts: [
    {
      id: 'post-water',
      title: 'Ke mana perginya air hujan?',
      body: 'Coba tengok halaman rumahmu setelah hujan. Menurutmu, ke mana perginya genangan air saat matahari muncul? Bagikan pengamatanmu di sini.',
      author: 'Bu Maya',
      initials: 'BM',
      subject: 'IPAS',
      kind: 'diskusi',
      comments: [
        {
          id: 'reply-seed',
          author: 'Raka Wijaya',
          body: 'Di halaman rumahku, genangannya lebih cepat kering di bagian yang terkena matahari, Bu.',
          time: first.valueOf() + 900000,
        },
      ],
      time: first.valueOf(),
    },
    {
      id: 'post-material',
      title: 'Mengenal siklus air',
      body: 'Baca lembar belajar ini sebelum mencoba kuis. Perhatikan bagaimana air dapat kembali ke bumi sebagai hujan.',
      author: 'Bu Maya',
      initials: 'BM',
      subject: 'IPAS',
      kind: 'materi',
      target: 'water-cycle',
      comments: [],
      time: first.valueOf() - 3600000,
    },
    {
      id: 'post-exam',
      title: 'Kuis siklus air',
      body: 'Sudah membaca materi hari ini? Yuk, coba tiga soal untuk mengecek pemahamanmu.',
      author: 'Bu Maya',
      initials: 'BM',
      subject: 'IPAS',
      kind: 'ujian',
      target: 'water-quiz',
      comments: [],
      time: first.valueOf() - 7200000,
    },
  ],
  complete: {},
  attempts: {},
  drafts: {},
};
let cache: LearningState | undefined;
let cachedRaw: string | null | undefined;
function read(): LearningState {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return cache ?? initial;
  }
  if (raw === cachedRaw && cache) return cache;
  cachedRaw = raw;
  try {
    cache = raw ? (JSON.parse(raw) as LearningState) : initial;
  } catch {
    cache = initial;
  }
  if (
    !cache ||
    !Array.isArray(cache.materials) ||
    !Array.isArray(cache.posts) ||
    !Array.isArray(cache.exams) ||
    !cache.complete ||
    !cache.attempts ||
    !cache.drafts
  )
    cache = initial;
  // Add the built-in experiment to classes saved by the previous prototype.
  if (!cache.materials.some((item) => item.id === WATER_LAB.id)) {
    cache = { ...cache, materials: [...cache.materials, WATER_LAB] };
  }
  return cache;
}
function listen(callback: () => void) {
  const external = (ev: StorageEvent) => {
    if (ev.key === key || ev.key === null) callback();
  };
  window.addEventListener('storage', external);
  window.addEventListener('learning-changed', callback);
  return () => {
    window.removeEventListener('storage', external);
    window.removeEventListener('learning-changed', callback);
  };
}
export function updateLearning(mutation: (data: LearningState) => void) {
  const next: LearningState = JSON.parse(JSON.stringify(read()));
  mutation(next);
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(key, raw);
  } catch {
    throw new Error('Penyimpanan browser penuh atau dinonaktifkan. Izinkan penyimpanan, lalu coba lagi.');
  }
  cache = next;
  cachedRaw = raw;
  window.dispatchEvent(new Event('learning-changed'));
}
export function useLearning() {
  return useSyncExternalStore(listen, read, read);
}
export function dayStamp(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}
export function markDay(s: LearningState, kind: 'material' | 'exam', target: string) {
  s.days ??= {};
  const stamp = dayStamp();
  s.days[stamp] ??= {};
  s.days[stamp][kind] = true;
  s.days[stamp][kind === 'material' ? 'materialId' : 'examId'] = target;
}
export function getLearningSummary() {
  const s = read();
  const results = Object.values(s.attempts);
  const today = s.days?.[dayStamp()];
  return {
    materialIdToday: today?.materialId,
    examIdToday: today?.examId,
    materialTitleToday: s.materials.find((m) => m.id === today?.materialId)?.title,
    examTitleToday: s.exams.find((e) => e.id === today?.examId)?.title,
    materialDoneToday: !!s.days?.[dayStamp()]?.material,
    examDoneToday: !!s.days?.[dayStamp()]?.exam,
    materialCount: s.materials.length,
    examCount: s.exams.length,
    completedMaterialCount: Object.keys(s.complete).length,
    submittedExamCount: results.length,
    lastMaterialAt: Math.max(0, ...Object.values(s.complete)),
    lastExamAt: Math.max(0, ...results.map((r) => r.submitted)),
    completedMaterialDates: Object.values(s.complete),
    submittedExamDates: results.map((r) => r.submitted),
    examAverage: results.length
      ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / results.length)
      : null,
    posts: s.posts.map(({ id, title, body, author, initials, subject, kind, comments }) => ({
      id,
      title,
      body,
      author,
      initials,
      subject,
      kind,
      commentCount: comments.length,
    })),
  };
}
export function id(prefix: string) {
  return (
    prefix +
    '-' +
    (globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2))
  );
}
export function postItem(
  role: Role,
  subject: string,
  kind: PostKind,
  title: string,
  body: string,
  target?: string
): Post {
  const user = identity[role];
  return {
    id: id('post'),
    title,
    body,
    author: user.name,
    initials: user.initials,
    subject,
    kind,
    target,
    time: Date.now(),
    comments: [],
  };
}
export function safeURL(raw: string) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
const dbName = 'ruangbelajar-lentera-files';
function openFiles(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Browser ini tidak dapat menyimpan berkas. Coba browser lain.'));
      return;
    }
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onblocked = () => reject(new Error('Tutup tab lain yang menggunakan prototipe ini, lalu ulangi.'));
    req.onerror = () =>
      reject(new Error('Penyimpanan berkas tidak tersedia. Izinkan penyimpanan di browser.'));
  });
}
export async function putFile(key: string, file: File | null) {
  const db = await openFiles();
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction('files', 'readwrite');
    const bucket = t.objectStore('files');
    if (file) bucket.put(file, key);
    else bucket.delete(key);
    t.oncomplete = () => resolve();
    t.onabort = t.onerror = () =>
      reject(new Error('Berkas gagal disimpan. Periksa ruang penyimpanan browser.'));
  }).finally(() => db.close());
}
export async function getFile(key: string): Promise<Blob | undefined> {
  const db = await openFiles();
  return new Promise<Blob | undefined>((resolve, reject) => {
    const req = db.transaction('files').objectStore('files').get(key);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () => reject(new Error('Berkas belum dapat dibuka.'));
  }).finally(() => db.close());
}
