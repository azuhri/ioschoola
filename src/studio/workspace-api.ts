import type { RoomEnvironment } from './catalog';

export type PartnerAccess = { id: string; name: string; key: string };
export type SavedEnvironment = {
  id: string;
  draft: RoomEnvironment;
  published: RoomEnvironment | null;
  updatedAt: number;
};
export type PartnerMetrics = {
  id: string;
  name: string;
  environmentCount: number;
  publishedCount: number;
  activeRooms: number;
  activeParticipants: number;
  createdAt: number;
};
const storageKey = 'ruang-tumbuh.partner-studio.v1';
export class StudioError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function studioPost<T>(
  path: string,
  body: unknown,
  key?: string,
): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { Authorization: 'Bearer ' + key } : {}),
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new StudioError(
      response.status,
      'Layanan studio tidak dapat dijangkau dari alamat ini.',
    );
  const data = await response.json();
  if (!response.ok)
    throw new StudioError(
      response.status,
      data.error || 'Permintaan belum berhasil.',
    );
  return data as T;
}
export function studioAccess(): PartnerAccess | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    return raw && typeof raw.id === 'string' && typeof raw.key === 'string'
      ? raw
      : null;
  } catch {
    return null;
  }
}
export function keepAccess(value: PartnerAccess | null) {
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
  } catch {
    /* The currently open studio still works. */
  }
  window.dispatchEvent(new Event('studio-org-changed'));
}
export function environments<T>(a: PartnerAccess, body: object) {
  return studioPost<T>(
    '/api/partners/' + encodeURIComponent(a.id) + '/environments',
    body,
    a.key,
  );
}
export function encodeAccess(a: PartnerAccess) {
  return 'RT1.' + a.id + '.' + a.key;
}
export function decodeAccess(value: string) {
  const match = /^RT1\.([a-f0-9-]{36})\.([a-f0-9]{64})$/i.exec(value.trim());
  if (!match) throw new Error('Masukkan akses mitra lengkap yang diawali RT1.');
  return { id: match[1], key: match[2] };
}
export function teacherLink(invite: string) {
  const url = new URL(location.href);
  url.hash = '/mitra/kelas-live/mengajar-' + invite;
  return url.href;
}
