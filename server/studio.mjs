import {
  RoomError,
  bearer,
  cleanText,
  digest,
  json,
  mintToken,
} from './http.mjs';

const MODELS = new Set([
  'meja',
  'kursi',
  'papan',
  'rak',
  'tanaman',
  'sofa',
  'karpet',
  'globe',
  'mikroskop',
  'podium',
]);
const THEMES = new Set(['hutan', 'laut', 'senja']);
const ROTATIONS = new Set([0, 90, 180, 270]);
const MAX_OBJECTS = 60;
const INTERACTIONS = new Set(['note', 'materi', 'ujian', 'forum', 'presensi']);
const VALID_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const VALID_TOKEN = /^[a-f0-9]{64}$/;
const DAY = 86_400_000;

function environmentId(id) {
  if (typeof id !== 'string' || !VALID_ID.test(id)) {
    throw new RoomError(400, 'Pilih desain ruang yang valid.');
  }
  return id;
}

function objectInteraction(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !INTERACTIONS.has(value.kind)
  ) {
    throw new RoomError(400, 'Pilih tindakan objek kelas yang tersedia.');
  }
  const label = cleanText(
    value.label,
    50,
    'Judul tindakan objek harus berisi 1–50 karakter.',
  );
  const action = { kind: value.kind, label };
  if (value.text !== undefined) {
    action.text =
      value.text === ''
        ? ''
        : cleanText(
            value.text,
            450,
            'Teks tindakan objek maksimal 450 karakter.',
          );
  }
  return action;
}

function validateEnvironment(env) {
  if (!env || typeof env !== 'object' || Array.isArray(env)) {
    throw new RoomError(400, 'Kirim rancangan ruang yang valid.');
  }
  const name = cleanText(
    env.name,
    80,
    'Nama ruang harus berisi 1–80 karakter.',
  );
  const welcome =
    env.welcome === '' || env.welcome === undefined
      ? ''
      : cleanText(env.welcome, 240, 'Pesan sambutan maksimal 240 karakter.');
  if (
    !THEMES.has(env.theme) ||
    typeof env.accent !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(env.accent)
  ) {
    throw new RoomError(400, 'Pilih tema dan warna aksen ruang yang valid.');
  }
  if (!Array.isArray(env.objects) || env.objects.length > MAX_OBJECTS) {
    throw new RoomError(400, 'Satu ruang dapat berisi hingga 60 objek.');
  }
  const used = new Set();
  const objects = env.objects.map((o) => {
    if (
      !o ||
      typeof o.id !== 'string' ||
      !/^[a-z0-9.:_-]{1,80}$/i.test(o.id) ||
      used.has(o.id) ||
      !MODELS.has(o.asset) ||
      !ROTATIONS.has(o.rotation) ||
      ![o.x, o.y].every(
        (n) =>
          typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100,
      )
    ) {
      throw new RoomError(
        400,
        'Periksa jenis, ID, posisi, dan rotasi objek ruang.',
      );
    }
    used.add(o.id);
    const placed = {
      id: o.id,
      asset: o.asset,
      x: o.x,
      y: o.y,
      rotation: o.rotation,
    };
    if (o.interaction !== undefined)
      placed.interaction = objectInteraction(o.interaction);
    return placed;
  });
  return { name, welcome, accent: env.accent, theme: env.theme, objects };
}

async function authenticatePartner(db, id, key) {
  if (
    typeof id !== 'string' ||
    !VALID_ID.test(id) ||
    typeof key !== 'string' ||
    !VALID_TOKEN.test(key)
  ) {
    throw new RoomError(401, 'ID atau kunci pengelola mitra tidak sesuai.');
  }
  const partner = await db
    .prepare('SELECT id,name FROM studio_partners WHERE id=? AND key_hash=?')
    .bind(id, await digest(key))
    .first();
  if (!partner)
    throw new RoomError(401, 'ID atau kunci pengelola mitra tidak sesuai.');
  return partner;
}

function environmentView(record) {
  if (!record)
    throw new RoomError(404, 'Rancangan ruang tidak ditemukan di mitra ini.');
  return {
    id: record.id,
    draft: JSON.parse(record.draft),
    published: record.published === null ? null : JSON.parse(record.published),
    updatedAt: record.updated_at,
  };
}

async function studioAction(db, partner, body, now, onlineWindow) {
  if (body.action === 'overview') {
    return json({
      partner: (await overview(db, now - onlineWindow, partner.id))[0],
    });
  }
  const fields = 'id,draft,published,updated_at';
  if (body.action === 'list') {
    const result = await db
      .prepare(
        `SELECT ${fields} FROM studio_environments WHERE partner_id=? ORDER BY updated_at DESC,id`,
      )
      .bind(partner.id)
      .run();
    return json({ environments: result.results.map(environmentView) });
  }
  if (body.action === 'save') {
    const draft = JSON.stringify(validateEnvironment(body.environment));
    const id =
      body.id === undefined ? crypto.randomUUID() : environmentId(body.id);
    const write =
      body.id === undefined
        ? db
            .prepare(
              `INSERT INTO studio_environments(id,partner_id,draft,updated_at) VALUES (?,?,?,?) RETURNING ${fields}`,
            )
            .bind(id, partner.id, draft, now)
        : db
            .prepare(
              `UPDATE studio_environments SET draft=?,updated_at=? WHERE id=? AND partner_id=? RETURNING ${fields}`,
            )
            .bind(draft, now, id, partner.id);
    const row = await write.first();
    return json(
      { environment: environmentView(row) },
      body.id === undefined ? 201 : 200,
    );
  }
  if (body.action === 'publish') {
    const id = environmentId(body.id);
    // Snapshot exactly the draft under the same atomic update.
    const row = await db
      .prepare(
        `UPDATE studio_environments SET published=draft,updated_at=? WHERE id=? AND partner_id=? RETURNING ${fields}`,
      )
      .bind(now, id, partner.id)
      .first();
    return json({ environment: environmentView(row) });
  }
  if (body.action === 'teacherInvite') {
    const id = environmentId(body.id);
    const invite = mintToken();
    const expiresAt = now + DAY;
    const result = await db.batch([
      db
        .prepare('DELETE FROM studio_teacher_invites WHERE expires_at <= ?')
        .bind(now),
      db
        .prepare(
          `INSERT INTO studio_teacher_invites(token_hash,environment_id,snapshot,expires_at)
        SELECT ?,id,published,? FROM studio_environments WHERE id=? AND partner_id=? AND published IS NOT NULL`,
        )
        .bind(await digest(invite), expiresAt, id, partner.id),
    ]);
    if (!result[1].meta.changes)
      throw new RoomError(404, 'Desain terbit tidak ditemukan di mitra ini.');
    return json({ invite, expiresAt }, 201);
  }
  throw new RoomError(400, 'Tindakan studio tidak dikenal.');
}

async function overview(db, since, id) {
  const sql = `SELECT p.id,p.name,p.created_at AS createdAt,
    (SELECT COUNT(*) FROM studio_environments e WHERE e.partner_id=p.id) AS environmentCount,
    (SELECT COUNT(*) FROM studio_environments e WHERE e.partner_id=p.id AND e.published IS NOT NULL) AS publishedCount,
    (SELECT COUNT(*) FROM classroom_rooms r WHERE r.partner_id=p.id AND EXISTS
      (SELECT 1 FROM classroom_members m WHERE m.room=r.code AND m.left_room=0 AND m.seen_at>=?)) AS activeRooms,
    (SELECT COUNT(*) FROM classroom_members m JOIN classroom_rooms r ON r.code=m.room WHERE r.partner_id=p.id AND m.left_room=0 AND m.seen_at>=?) AS activeParticipants
    FROM studio_partners p ${id ? 'WHERE p.id=?' : ''} ORDER BY p.created_at DESC,p.id`;
  const result = await db
    .prepare(sql)
    .bind(since, since, ...(id ? [id] : []))
    .run();
  return result.results;
}

async function authorizeOwner(request, env) {
  const key = env.OWNER_KEY || env.STUDIO_OWNER_KEY;
  const email = env.STUDIO_OWNER_EMAIL?.trim().toLowerCase();
  if (!key && !email)
    throw new RoomError(503, 'Akses pemilik platform belum dikonfigurasi.');
  const suppliedKey = bearer(request);
  if (key && suppliedKey && (await digest(suppliedKey)) === (await digest(key)))
    return;
  const identity = request.headers.get('oai-authenticated-user-id');
  const incoming = request.headers
    .get('oai-authenticated-user-email')
    ?.trim()
    .toLowerCase();
  if (email && identity && incoming === email) return;
  if (identity || suppliedKey)
    throw new RoomError(403, 'Akun ini tidak memiliki akses pemilik platform.');
  throw new RoomError(401, 'Masuk sebagai pemilik platform.');
}

export async function studioApi(request, db, path, body, env, onlineWindow) {
  if (path === '/api/owner/overview') {
    await authorizeOwner(request, env);
    const partners = await overview(db, Date.now() - onlineWindow);
    const totals = {
      partners: partners.length,
      environments: 0,
      published: 0,
      activeRooms: 0,
      activeParticipants: 0,
    };
    for (const partner of partners) {
      totals.environments += partner.environmentCount;
      totals.published += partner.publishedCount;
      totals.activeRooms += partner.activeRooms;
      totals.activeParticipants += partner.activeParticipants;
    }
    return json({ partners, totals });
  }
  if (path === '/api/partners') {
    const name = cleanText(
      body.name,
      100,
      'Nama lembaga harus berisi 1–100 karakter.',
    );
    const id = crypto.randomUUID(),
      key = mintToken();
    await db
      .prepare(
        'INSERT INTO studio_partners(id,name,key_hash,created_at) VALUES (?,?,?,?)',
      )
      .bind(id, name, await digest(key), Date.now())
      .run();
    return json({ id, name, key }, 201);
  }
  if (path === '/api/partners/teacher-preview') {
    if (typeof body.invite !== 'string' || !VALID_TOKEN.test(body.invite))
      throw new RoomError(400, 'Tautan mengajar tidak valid.');
    const row = await db
      .prepare(
        `SELECT t.snapshot AS environment_snapshot,p.name AS partner_name
      FROM studio_teacher_invites t JOIN studio_environments e ON e.id=t.environment_id
      JOIN studio_partners p ON p.id=e.partner_id WHERE t.token_hash=? AND t.expires_at>? AND t.consumed_at IS NULL`,
      )
      .bind(await digest(body.invite), Date.now())
      .first();
    if (!row)
      throw new RoomError(
        410,
        'Tautan mengajar sudah digunakan atau kedaluwarsa.',
      );
    return json(roomSnapshot(row));
  }
  if (path === '/api/partners/access')
    return json(await authenticatePartner(db, body.id, body.key));
  const selected = /^\/api\/partners\/([^/]+)\/environments$/.exec(path);
  if (selected) {
    const partner = await authenticatePartner(db, selected[1], bearer(request));
    return studioAction(db, partner, body, Date.now(), onlineWindow);
  }
  throw new RoomError(404, 'Alamat studio tidak ditemukan.');
}

// The caller batches these statements with host insertion so invite consumption is atomic.
export async function roomCreation(db, request, body, code, now) {
  if (body.teacherInvite !== undefined) {
    if (
      body.partnerId !== undefined ||
      body.environmentId !== undefined ||
      typeof body.teacherInvite !== 'string' ||
      !VALID_TOKEN.test(body.teacherInvite)
    ) {
      throw new RoomError(400, 'Tautan mengajar tidak valid.');
    }
    const hash = await digest(body.teacherInvite);
    return [
      db
        .prepare(
          `INSERT INTO classroom_rooms(code,created_at,partner_id,environment_id,environment_snapshot)
      SELECT ?,?,e.partner_id,e.id,t.snapshot FROM studio_teacher_invites t
      JOIN studio_environments e ON e.id=t.environment_id
      WHERE t.token_hash=? AND t.consumed_at IS NULL AND t.expires_at>?`,
        )
        .bind(code, now, hash, now),
      db
        .prepare(
          `UPDATE studio_teacher_invites SET consumed_at=? WHERE token_hash=? AND consumed_at IS NULL AND EXISTS
        (SELECT 1 FROM classroom_rooms WHERE code=?)`,
        )
        .bind(now, hash, code),
    ];
  }
  if (body.partnerId !== undefined || body.environmentId !== undefined) {
    const partner = await authenticatePartner(
      db,
      body.partnerId,
      bearer(request),
    );
    const id = environmentId(body.environmentId);
    return [
      db
        .prepare(
          `INSERT INTO classroom_rooms(code,created_at,partner_id,environment_id,environment_snapshot)
      SELECT ?,?,partner_id,id,published FROM studio_environments
      WHERE partner_id=? AND id=? AND published IS NOT NULL`,
        )
        .bind(code, now, partner.id, id),
    ];
  }
  return [
    db
      .prepare('INSERT INTO classroom_rooms(code,created_at) VALUES (?,?)')
      .bind(code, now),
  ];
}

export const snapshotSelect = `SELECT r.focus,r.environment_snapshot,p.name AS partner_name FROM classroom_rooms r
  LEFT JOIN studio_partners p ON p.id=r.partner_id WHERE r.code=?`;

export function roomSnapshot(row) {
  return {
    environment: row?.environment_snapshot
      ? JSON.parse(row.environment_snapshot)
      : null,
    partnerName: row?.partner_name ?? null,
  };
}
