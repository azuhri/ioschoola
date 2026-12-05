import { RoomError, json, payload, cleanText, digest, mintToken } from './http.mjs';
import { studioApi, roomCreation, roomSnapshot, snapshotSelect } from './studio.mjs';
import { iceConfiguration } from './turn.mjs';
/** Shared classroom HTTP API for a Cloudflare D1 binding. */
const ONLINE_MS = 16_000;
const SIGNAL_TTL_MS = 60_000;
const MAX_NEAR_DISTANCE_SQUARED = 23 * 23;
const MAX_SESSIONS = 40;
const AVATARS = new Set(['lumut', 'jingga', 'nila', 'mawar', 'laut', 'madu']);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function readProfile(body) {
  const name = cleanText(body.name, 40, 'Isi nama panggilan dengan 1–40 karakter.');
  if (!AVATARS.has(body.avatar)) throw new RoomError(400, 'Pilih salah satu avatar kelas.');
  return { name, avatar: body.avatar };
}

function optionalBool(value) {
  if (value === undefined) return null;
  if (typeof value !== 'boolean') throw new RoomError(400, 'Pilihan harus bernilai benar atau salah.');
  return Number(value);
}

function coordinate(value) {
  if (value === undefined) return null;
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RoomError(400, 'Posisi avatar berada di luar ruangan.');
  }
  return Math.round(value * 100) / 100;
}

function cursor(value) {
  if (value === undefined) return 0;
  if (!Number.isSafeInteger(value) || value < 0) throw new RoomError(400, 'Penanda pesan tidak valid.');
  return value;
}

function mintCode() {
  const random = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(random, (n) => CODE_ALPHABET[n & 31]).join('');
}

async function memberFor(request, db, code) {
  const token = /^Bearer ([a-f0-9]{64})$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new RoomError(401, 'Masuk kembali untuk mengikuti kelas.');
  const user = await db.prepare(
    'SELECT id, role, first_message FROM classroom_members WHERE token_hash = ? AND room = ? AND left_room = 0',
  ).bind(await digest(token), code).first();
  if (!user) throw new RoomError(401, 'Sesi kelas telah berakhir. Silakan bergabung kembali.');
  return user;
}

async function enter(db, code, body, create, request) {
  const {name, avatar} = readProfile(body);
  const role = create ? 'guru' : 'murid';
  const token = mintToken();
  const tokenHash = await digest(token);
  const id = crypto.randomUUID();
  const now = Date.now();
  const random = crypto.getRandomValues(new Uint8Array(2));
  const x = create ? 50 : 47 + random[0] % 7;
  const y = create ? 24 : 73 + random[1] % 5;
  const insert = db.prepare(
    `INSERT INTO classroom_members (id, room, token_hash, name, avatar, role, x, y, seen_at, first_message)
     SELECT ?, r.code, ?, ?, ?, ?, ?, ?, ?,
       COALESCE((SELECT MAX(id) FROM classroom_messages WHERE room = r.code),0)
     FROM classroom_rooms r WHERE r.code = ?
       AND (SELECT COUNT(*) FROM classroom_members WHERE room = r.code AND left_room = 0 AND seen_at >= ?) < ?`,
  ).bind(id, tokenHash, name, avatar, role, x, y, now, code, now - ONLINE_MS, MAX_SESSIONS);
  if (create) {
    const createRoom = await roomCreation(db, request, body, code, now);
    const creation = await db.batch([
      ...createRoom,
      insert,
      // No active lesson can be removed by housekeeping.
      db.prepare(`DELETE FROM classroom_rooms WHERE created_at < ?
        AND NOT EXISTS (SELECT 1 FROM classroom_members m WHERE m.room = classroom_rooms.code AND m.seen_at >= ?)`)
        .bind(now - 7 * 86400_000, now - 7 * 86400_000),
      db.prepare('DELETE FROM classroom_signals WHERE sent_at < ?').bind(now - SIGNAL_TTL_MS),
    ]);
    if (!creation[0].meta.changes) {
      if (body.teacherInvite !== undefined) throw new RoomError(410,'Tautan mengajar sudah digunakan atau kedaluwarsa.');
      throw new RoomError(404,'Desain terbit tidak ditemukan di mitra ini.');
    }
  } else {
    const result = await insert.run();
    if (!result.meta.changes) {
      const exists = await db.prepare('SELECT 1 FROM classroom_rooms WHERE code=?').bind(code).first();
      if (!exists) throw new RoomError(404, 'Ruang kelas tidak ditemukan. Periksa kembali kode undangannya.');
      throw new RoomError(409, 'Ruang kelas sedang penuh. Coba bergabung kembali sebentar lagi.');
    }
  }
  const snapshot = await db.prepare(snapshotSelect).bind(code).first();
  return json({ code, token, id, x, y, role, ...roomSnapshot(snapshot) }, 201);
}

async function sync(db, code, self, body) {
  const now = Date.now();
  const since = Math.max(self.first_message, cursor(body.since));
  const afterSignal = cursor(body.afterSignal);
  const [write, members, feed, room, inbox] = await db.batch([
    db.prepare(`UPDATE classroom_members SET x=COALESCE(?,x), y=COALESCE(?,y), hand=COALESCE(?,hand),
      mic=COALESCE(?,mic), camera=COALESCE(?,camera), seen_at=? WHERE room=? AND id=? AND left_room=0`)
      .bind(coordinate(body.x), coordinate(body.y), optionalBool(body.hand), optionalBool(body.mic), optionalBool(body.camera), now, code, self.id),
    db.prepare(`SELECT id, name, role, avatar, x, y, hand, mic, camera FROM classroom_members
      WHERE room=? AND left_room=0 AND seen_at>=? ORDER BY CASE role WHEN 'guru' THEN 0 ELSE 1 END, name, id`)
      .bind(code, now - ONLINE_MS),
    db.prepare(`SELECT id, sender AS "from", name, scope, text FROM classroom_messages m
      WHERE room=? AND id>? AND (scope='kelas' OR EXISTS (SELECT 1 FROM json_each(m.recipients) WHERE value=?))
      ORDER BY id LIMIT 80`).bind(code, since, self.id),
    db.prepare(snapshotSelect).bind(code),
    db.prepare(`SELECT id, sender AS "from", data FROM classroom_signals
      WHERE room=? AND recipient=? AND id>? AND sent_at>=? ORDER BY id LIMIT 100`)
      .bind(code, self.id, afterSignal, now - SIGNAL_TTL_MS),
  ]);
  if (!write.meta.changes) throw new RoomError(401, 'Sesi kelas telah berakhir.');
  return json({
    selfId: self.id,
    ...roomSnapshot(room.results[0]),
    participants: members.results.map((m) => ({ ...m, hand: !!m.hand, mic: !!m.mic, camera: !!m.camera })),
    focus: !!room.results[0]?.focus && members.results.some((m) => m.role === 'guru'),
    messages: feed.results,
    signals: inbox.results.map((s) => ({...s, data: JSON.parse(s.data)})),
  });
}

async function action(db, code, self, body) {
  const now = Date.now();
  if (body.type === 'focus') {
    if (self.role !== 'guru') throw new RoomError(403, 'Hanya guru yang dapat mengatur fokus kelas.');
    if (typeof body.value !== 'boolean') throw new RoomError(400, 'Pilih status fokus kelas.');
    await db.prepare('UPDATE classroom_rooms SET focus=? WHERE code=?').bind(Number(body.value), code).run();
  } else if (body.type === 'chat') {
    if (!['kelas','dekat'].includes(body.scope)) throw new RoomError(400, 'Pilih tujuan percakapan.');
    const message = cleanText(body.text, 500, 'Tulis pesan sepanjang 1–500 karakter.');
    // Compute recipients at send time. Walking up later cannot reveal prior conversations.
    const addMessage = db.prepare(
      `INSERT INTO classroom_messages(room, sender, name, scope, text, recipients, sent_at)
       SELECT s.room, s.id, s.name, ?, ?,
         CASE WHEN ?='dekat' THEN (
           SELECT json_group_array(p.id) FROM classroom_members p
           WHERE p.room=s.room AND p.left_room=0 AND (p.seen_at>=? OR p.id=s.id)
            AND ((p.x-s.x)*(p.x-s.x)+(p.y-s.y)*(p.y-s.y)) <= ?
         ) ELSE NULL END, ? FROM classroom_members s
       WHERE s.room=? AND s.id=? AND s.left_room=0`,
    ).bind(body.scope, message, body.scope, now-ONLINE_MS, MAX_NEAR_DISTANCE_SQUARED, now, code, self.id);
    const x = coordinate(body.x);
    const y = coordinate(body.y);
    let write;
    if (body.scope === 'dekat' && x !== null && y !== null) {
      const writes = await db.batch([
        db.prepare('UPDATE classroom_members SET x=?, y=?, seen_at=? WHERE id=? AND room=? AND left_room=0')
          .bind(x, y, now, self.id, code),
        addMessage,
      ]);
      write = writes[1];
    } else {
      write = await addMessage.run();
    }
    if (!write.meta.changes) throw new RoomError(401, 'Sesi kelas telah berakhir.');
    return json({ok:true, id: write.meta.last_row_id});
  } else if (body.type === 'signal') {
    if (typeof body.to !== 'string' || body.to.length > 64 || body.to === self.id ||
        !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      throw new RoomError(400, 'Tujuan atau data sambungan suara tidak valid.');
    }
    const data = JSON.stringify(body.data);
    const write = await db.prepare(
      `INSERT INTO classroom_signals(room,sender,recipient,data,sent_at)
       SELECT room, ?, id, ?, ? FROM classroom_members
       WHERE room=? AND id=? AND left_room=0 AND seen_at>=?`,
    ).bind(self.id, data, now, code, body.to, now-ONLINE_MS).run();
    if (!write.meta.changes) throw new RoomError(404, 'Peserta tujuan sedang berada di luar kelas.');
  } else {
    throw new RoomError(400, 'Aksi kelas tidak dikenal.');
  }
  return json({ok:true});
}

export async function handleRoom(request, database, env = {}) {
  try {
    const path = new URL(request.url).pathname.replace(/\/$/,'');
    if (request.method !== 'POST') throw new RoomError(405, 'Gunakan POST untuk layanan ruang kelas.');
    if (!database) throw new RoomError(503, 'Layanan kelas bersama belum terhubung.');
    const db = typeof database.withSession === 'function' ? database.withSession('first-primary') : database;
    const body = await payload(request, path.startsWith('/api/partners/') ? 192 * 1024 : undefined);
    if (path.startsWith('/api/partners') || path.startsWith('/api/owner/')) {
      return await studioApi(request,db,path,body,env,ONLINE_MS);
    }
    const match = /^\/api\/rooms(?:\/([A-Za-z2-9]{10})\/(preview|join|sync|action|leave|ice))?$/.exec(path);
    if (!match) throw new RoomError(404,'Alamat ruang kelas tidak ditemukan.');
    const [ , rawCode, route ] = match;
    if (!rawCode) return await enter(db, mintCode(), body, true, request);
    const code = rawCode.toUpperCase();
    if (route === 'join') return await enter(db, code, body, false, request);
    if (route === 'preview') {
      const snapshot = await db.prepare(snapshotSelect).bind(code).first();
      if (!snapshot) throw new RoomError(404,'Ruang kelas tidak ditemukan.');
      return json(roomSnapshot(snapshot));
    }
    const user = await memberFor(request, db, code);
    if (route === 'ice') return json(await iceConfiguration(env,user.id));
    if (route === 'sync') return await sync(db, code, user, body);
    if (route === 'action') return await action(db, code, user, body);
    const leave = db.prepare('UPDATE classroom_members SET left_room=1, mic=0, camera=0, hand=0 WHERE room=? AND id=?')
      .bind(code, user.id);
    if (user.role === 'guru') {
      await db.batch([leave, db.prepare('UPDATE classroom_rooms SET focus=0 WHERE code=?').bind(code)]);
    } else {
      await leave.run();
    }
    return json({ok:true});
  } catch (err) {
    if (err instanceof RoomError) return json({error: err.message}, err.status);
    console.error('classroom storage error', err?.name, String(err?.message || '').slice(0,200));
    return json({error:'Layanan kelas belum dapat menyimpan data. Silakan coba lagi.'}, 503);
  }
}
