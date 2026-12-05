import type { Session } from './types';

export const ROOM_CODE = /^[A-HJ-NP-Z2-9]{10}$/;
export const RADIUS = 23;
const prefix = 'ruang-tumbuh.kelas-bersama.';
const lastKey = (role: string) => `${prefix}${role}.last`;
const guestKey = (code: string) => `${prefix}murid.${code}`;
const hostKey = `${prefix}guru`;
export function remembered(role: string, code?: string): Session | null {
  try {
    // Invitation routes may restore an existing student, never the room's teacher.
    const raw = code
      ? sessionStorage.getItem(guestKey(code))
      : (sessionStorage.getItem(lastKey(role)) ??
        (role === 'mitra' ? sessionStorage.getItem(hostKey) : null));
    const session: Session | null = raw && JSON.parse(raw);
    return session &&
      typeof session.id === 'string' &&
      typeof session.token === 'string' &&
      (!code || (session.code === code && session.role === 'murid'))
      ? session
      : null;
  } catch {
    return null;
  }
}
export function remember(role: string, session: Session) {
  try {
    const saved = JSON.stringify(session);
    sessionStorage.setItem(lastKey(role), saved);
    sessionStorage.setItem(
      session.role === 'guru' ? hostKey : guestKey(session.code),
      saved,
    );
  } catch {
    /* Browser storage is optional during an active session. */
  }
}
export function forget(session: Session) {
  try {
    for (const key of [
      lastKey('siswa'),
      lastKey('mitra'),
      lastKey('admin'),
      hostKey,
      guestKey(session.code),
    ]) {
      const raw = sessionStorage.getItem(key);
      if (raw && JSON.parse(raw).id === session.id)
        sessionStorage.removeItem(key);
    }
  } catch {
    /* Browser storage may be disabled. */
  }
}

// A new window can inherit a copy of sessionStorage from window.opener. Lock the
// participant ID per origin so that a second tab cannot move the first avatar.
export function holdSeat(id: string, available: (allowed: boolean) => void) {
  let closed = false;
  let release = () => {};
  const channelFallback = () => {
    if (closed) return;
    if (typeof BroadcastChannel === 'undefined') {
      available(true);
      return;
    }
    const channel = new BroadcastChannel(`${prefix}seat.${id}`);
    const ticket = Array.from(crypto.getRandomValues(new Uint32Array(4))).join(
      '-',
    );
    let owned = false,
      busy = false;
    channel.onmessage = ({ data }) => {
      if (
        data?.kind === 'held' ||
        (['claim', 'candidate'].includes(data?.kind) &&
          !owned &&
          String(data.ticket) < ticket)
      )
        busy = true;
      if (data?.kind === 'claim')
        channel.postMessage(
          owned ? { kind: 'held' } : { kind: 'candidate', ticket },
        );
    };
    channel.postMessage({ kind: 'claim', ticket });
    const timer = window.setTimeout(() => {
      if (closed) return;
      owned = !busy;
      available(owned);
    }, 190);
    release = () => {
      clearTimeout(timer);
      channel.close();
    };
  };
  if (navigator.locks) {
    void navigator.locks
      .request(`${prefix}seat.${id}`, { ifAvailable: true }, async (lock) => {
        if (closed) return;
        if (!lock) {
          available(false);
          return;
        }
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        available(true);
        await held;
      })
      .catch(channelFallback);
  } else channelFallback();
  return () => {
    closed = true;
    release();
  };
}
export const invitation = (code: string) => {
  const url = new URL(location.href);
  url.hash = `/siswa/kelas-live/${code}`;
  return url.toString();
};

export class RoomError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function post<T>(
  path: string,
  body: object,
  token?: string,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  const timed = new AbortController();
  const cancel = () => timed.abort();
  if (signal?.aborted) cancel();
  else signal?.addEventListener('abort', cancel, { once: true });
  const timeout = window.setTimeout(cancel, 11000);
  try {
    response = await fetch(`/api/rooms${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: timed.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new RoomError(
      'Koneksi ke ruang kelas terputus. Periksa jaringan Anda.',
      0,
    );
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new RoomError(
      'Layanan kelas bersama belum tersedia pada alamat ini.',
      response.status,
    );
  }
  const data = await response.json();
  if (!response.ok)
    throw new RoomError(
      data.error || 'Permintaan belum berhasil. Coba lagi.',
      response.status,
    );
  return data as T;
}
