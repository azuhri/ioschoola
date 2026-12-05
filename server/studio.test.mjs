import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openLocalDB } from './local-db.mjs';
import { handleRoom } from './room.mjs';

const profile = { name: 'Ibu Maya', avatar: 'lumut' };
const design = {
  name: 'Taman membaca',
  welcome: 'Selamat datang!',
  theme: 'hutan',
  accent: '#567856',
  objects: [
    { id: 'kursi-1', asset: 'kursi', x: 36, y: 43, rotation: 90 },
    {
      id: 'papan-1',
      asset: 'papan',
      x: 50,
      y: 10,
      rotation: 0,
      interaction: {
        kind: 'note',
        label: 'Baca petunjuk',
        text: 'Periksa globe di meja.',
      },
    },
  ],
};

function setup(db, env = {}) {
  return async (path, body = {}, token, headers = {}) => {
    const request = new Request('https://ruang.test/api' + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });
    const response = await handleRoom(request, db, env);
    return { status: response.status, body: await response.json() };
  };
}

test('studio ownership, published snapshots, validated assets, scoped invitations, and aggregate metrics', async (t) => {
  const db = openLocalDB();
  t.after(() => db.close());
  const env = {
    STUDIO_OWNER_EMAIL: 'owner@example.test',
    OWNER_KEY: 'owner-only-test-key',
  };
  const post = setup(db, env);
  const makePartner = async (name) => (await post('/partners', { name })).body;
  const a = await makePartner('Rumah Belajar Melati'),
    b = await makePartner('Studio Angkasa');
  assert.match(a.key, /^[0-9a-f]{64}$/);
  assert.notEqual(a.key, b.key);
  assert.equal(
    (await post('/partners/access', { id: a.id, key: b.key })).status,
    401,
  );
  assert.deepEqual(
    (await post('/partners/access', { id: a.id, key: a.key })).body,
    { id: a.id, name: a.name },
  );
  const studio = (id, key, action, body = {}) =>
    post('/partners/' + id + '/environments', { action, ...body }, key);
  const pub = (p, id) => studio(p.id, p.key, 'publish', { id });
  const save = (p, data) => studio(p.id, p.key, 'save', data);
  const list = (p) => studio(p.id, p.key, 'list');
  const roomCall = (r, op, body) =>
    post('/rooms/' + r.code + '/' + op, body, r.token);
  assert.equal((await studio(a.id, b.key, 'list')).status, 401);
  assert.deepEqual((await list(b)).body.environments, []);
  for (const interaction of [
    null,
    'invalid',
    { kind: 'url', label: 'Buka' },
    { kind: 'note', label: ' ' },
    { kind: 'note', label: 'abc', text: 'x'.repeat(451) },
  ]) {
    const environment = {
      ...design,
      objects: [{ ...design.objects[0], interaction }],
    };
    assert.equal((await save(a, { environment })).status, 400);
  }
  const first = (await save(a, { environment: design })).body.environment;
  assert.deepEqual(first.draft, design);
  assert.equal(first.published, null);
  const bound = { partnerId: a.id, environmentId: first.id, ...profile };
  assert.equal((await post('/rooms', bound, a.key)).status, 404);
  assert.equal((await pub(b, first.id)).status, 404);
  assert.equal(
    (
      await save(b, {
        id: first.id,
        environment: { ...design, name: 'overlap' },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await save(a, {
        environment: {
          ...design,
          objects: [{ ...design.objects[0], x: 1000 }],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (await save(a, { environment: { ...design, accent: 'red;display:none' } }))
      .status,
    400,
  );
  assert.equal(
    (
      await save(a, {
        environment: {
          ...design,
          objects: [...design.objects, ...design.objects],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await save(a, {
        environment: {
          ...design,
          objects: [{ ...design.objects[0], asset: 'invalid' }],
        },
      })
    ).status,
    400,
  );
  assert.equal((await list(a)).body.environments.length, 1);
  assert.deepEqual((await pub(a, first.id)).body.environment.published, design);
  assert.equal((await post('/rooms', bound)).status, 401);
  assert.equal((await post('/rooms', bound, b.key)).status, 401);
  assert.equal(
    (await post('/rooms', { ...bound, partnerId: b.id }, b.key)).status,
    404,
  );
  const issued = (await studio(a.id, a.key, 'teacherInvite', { id: first.id }))
    .body;
  assert.equal(issued.invite.length, 64);
  assert.ok(issued.expiresAt > Date.now());
  const teacherPreview = () =>
    post('/partners/teacher-preview', { invite: issued.invite });
  assert.deepEqual((await teacherPreview()).body, {
    environment: design,
    partnerName: a.name,
  });
  assert.deepEqual((await teacherPreview()).body, {
    environment: design,
    partnerName: a.name,
  });
  const newlyPublished = {
    ...design,
    name: 'Atelier',
    theme: 'senja',
    accent: '#faeabc',
  };
  await save(a, { id: first.id, environment: newlyPublished });
  assert.deepEqual((await list(a)).body.environments[0].published, design);
  const host = (await post('/rooms', bound, a.key)).body;
  assert.equal(host.partnerName, a.name);
  await pub(a, first.id);
  assert.deepEqual((await post('/rooms/' + host.code + '/preview')).body, {
    environment: design,
    partnerName: a.name,
  });
  const student = (
    await post('/rooms/' + host.code + '/join', { ...profile, name: 'Nisa' })
  ).body;
  assert.deepEqual(student.environment, design);
  const peerState = await roomCall(student, 'sync', {
    camera: true,
    mic: false,
  });
  assert.deepEqual(peerState.body.environment, design);
  const viewer = (await roomCall(host, 'sync')).body.participants.find(
    (p) => p.id === student.id,
  );
  assert.equal(viewer.camera, true);
  assert.equal(viewer.mic, false);
  assert.equal(
    (await roomCall(student, 'sync', { camera: 'truthy' })).status,
    400,
  );
  const requests = Array.from({ length: 2 }, () =>
    post('/rooms', { teacherInvite: issued.invite, ...profile }),
  );
  const results = await Promise.all(requests);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 410]);
  assert.deepEqual(
    results.find((r) => r.status === 201).body.environment,
    design,
  );
  assert.equal((await teacherPreview()).status, 410);
  assert.deepEqual(
    (await post('/rooms', bound, a.key)).body.environment,
    newlyPublished,
  );
  const expire = (await studio(a.id, a.key, 'teacherInvite', { id: first.id }))
    .body;
  db.prepare(
    'UPDATE studio_teacher_invites SET expires_at=? WHERE consumed_at IS NULL',
  )
    .bind(Date.now() - 1)
    .run();
  assert.equal(
    (await post('/rooms', { teacherInvite: expire.invite, ...profile })).status,
    410,
  );
  assert.equal((await post('/owner/overview')).status, 401);
  assert.equal((await post('/owner/overview', {}, a.key)).status, 403);
  assert.equal(
    (
      await post('/owner/overview', {}, undefined, {
        'oai-authenticated-user-email': env.STUDIO_OWNER_EMAIL,
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await post('/owner/overview', {}, undefined, {
        'oai-authenticated-user-id': 'acct-x',
        'oai-authenticated-user-email': 'another@example.test',
      })
    ).status,
    403,
  );
  const owner = await post('/owner/overview', {}, undefined, {
    'oai-authenticated-user-id': 'acct-x',
    'oai-authenticated-user-email': 'OWNER@EXAMPLE.TEST',
  });
  assert.equal(owner.status, 200);
  assert.equal(owner.body.totals.partners, 2);
  assert.equal(owner.body.totals.environments, 1);
  assert.equal(owner.body.totals.activeRooms, 3);
  assert.equal(owner.body.totals.activeParticipants, 4);
  assert.deepEqual(
    (await post('/owner/overview', {}, env.OWNER_KEY)).body,
    owner.body,
  );
  assert.deepEqual(
    (await studio(a.id, a.key, 'overview')).body.partner,
    owner.body.partners.find((v) => v.id === a.id),
  );
  for (const sensitive of [
    a.key,
    b.key,
    issued.invite,
    host.code,
    host.token,
    student.name,
    'Nisa',
  ].filter(Boolean))
    assert.ok(!JSON.stringify(owner.body).includes(sensitive));
  assert.equal((await setup(db)('/owner/overview')).status, 503);
  await roomCall(student, 'leave');
  assert.equal(
    db
      .prepare('SELECT camera FROM classroom_members WHERE id=?')
      .bind(student.id)
      .first().camera,
    0,
  );
  assert.equal((await list(b)).body.environments.length, 0);
});

test('room-scoped short-lived TURN credentials and STUN fallback', async (t) => {
  const db = openLocalDB();
  t.after(() => db.close());
  const post = setup(db, {
    TURN_URLS: 'turn:turn.test:3478?transport=udp,turns:turn.test:5349',
    TURN_SHARED_SECRET: 'relay-credential-for-tests',
  });
  const host = (await post('/rooms', profile)).body;
  const url = '/rooms/' + host.code + '/ice';
  assert.equal((await post(url)).status, 401);
  const other = (await post('/rooms', profile)).body;
  assert.equal((await post(url, {}, other.token)).status, 401);
  const response = await post(url, {}, host.token);
  assert.equal(response.status, 200);
  const [stun, turn] = response.body.iceServers;
  assert.match(stun.urls, /^stun:/);
  assert.equal(turn.urls.length, 2);
  assert.equal(turn.username.split(':')[1], host.id);
  assert.ok(Number(turn.username.split(':')[0]) > Date.now() / 1000 + 3500);
  assert.equal(
    turn.credential,
    createHmac('sha1', 'relay-credential-for-tests')
      .update(turn.username)
      .digest('base64'),
  );
  assert.equal(
    (await setup(db)(url, {}, host.token)).body.iceServers.length,
    1,
  );
  await post('/rooms/' + host.code + '/leave', {}, host.token);
  assert.equal((await post(url, {}, host.token)).status, 401);
});

test('existing SQLite rooms acquire new fields and survive reopening', async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'studio-db-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filename = path.join(dir, 'kelas.sqlite');
  const old = new DatabaseSync(filename);
  old.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  old
    .prepare('INSERT INTO classroom_rooms(code,created_at) VALUES (?,?)')
    .run('KELASABCDE', Date.now());
  old.close();
  for (let i = 0; i < 2; i++) {
    const db = openLocalDB(filename);
    const pre = await setup(db)('/rooms/KELASABCDE/preview');
    assert.deepEqual(pre.body, { environment: null, partnerName: null });
    const joined = await setup(db)('/rooms/KELASABCDE/join', profile);
    assert.equal(joined.status, 201);
    db.close();
  }
});
