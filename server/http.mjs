const MAX_PAYLOAD = 64 * 1024;

export class RoomError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function payload(request, limit = MAX_PAYLOAD) {
  if (
    !request.headers
      .get('Content-Type')
      ?.toLowerCase()
      .startsWith('application/json')
  ) {
    throw new RoomError(415, 'Kirim data kelas sebagai JSON.');
  }
  if (Number(request.headers.get('content-length')) > limit) {
    throw new RoomError(413, 'Data yang dikirim terlalu besar.');
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).length > limit) {
    throw new RoomError(413, 'Data yang dikirim terlalu besar.');
  }
  let obj;
  try {
    obj = JSON.parse(body);
  } catch {
    throw new RoomError(400, 'Isi permintaan tidak dapat dibaca.');
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new RoomError(400, 'Isi permintaan harus berupa objek.');
  }
  return obj;
}

export function cleanText(value, max, error) {
  if (typeof value !== 'string') throw new RoomError(400, error);
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(trimmed)
  ) {
    throw new RoomError(400, error);
  }
  return trimmed;
}

export function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

export async function digest(token) {
  return hex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)),
    ),
  );
}

export function mintToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export function bearer(request) {
  return (
    /^Bearer ([A-Za-z0-9._~+/-]{1,512})$/i.exec(
      request.headers.get('Authorization') ?? '',
    )?.[1] ?? ''
  );
}
