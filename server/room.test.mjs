import test from 'node:test';
import assert from 'node:assert/strict';
import { openLocalDB } from './local-db.mjs';
import { handleRoom } from './room.mjs';

test('real participants, proximity, focus, signals, refresh, expiry and separate rooms', async (t) => {
  const db = openLocalDB();
  t.after(() => db.close());

  async function post(path = '', body = {}, token) {
    const headers = {'Content-Type':'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    const request = new Request('https://kelas.test/api/rooms' + path, {
      method:'POST', headers, body:JSON.stringify(body),
    });
    const response = await handleRoom(request, db);
    return {status:response.status, body:await response.json()};
  }
  const profile = (name, avatar='lumut') => ({name, avatar});
  const host = (await post('', profile('Bu Maya'))).body;
  assert.match(host.code,/^[A-HJ-NP-Z2-9]{10}$/);
  assert.equal(host.role,'guru');
  const join = async (room, name, avatar) => {
    const result = await post('/'+room.code.toLowerCase()+'/join', {...profile(name,avatar),role:'guru'});
    assert.equal(result.status,201);
    assert.equal(result.body.role,'murid');
    return result.body;
  };
  const call = (user, route, data={}) => post('/'+user.code+'/'+route,data,user.token);
  const sync = async (user,data) => {
    const r = await call(user,'sync',data);
    assert.equal(r.status,200);
    return r.body;
  };
  const chat = (who,scope,text) => call(who,'action',{type:'chat',scope,text});
  const nara = await join(host,'Nara','nila');
  const alya = await join(host,'Alya','madu');
  const other = (await post('',profile('Pak Feri','laut'))).body;
  assert.notEqual(nara.token,alya.token);
  assert.notEqual(host.code,other.code);

  const teacherState = await sync(host,{x:65,y:20});
  assert.equal(teacherState.participants.length,3);
  assert.equal(teacherState.participants[0].role,'guru');
  assert.equal(teacherState.selfId,host.id);
  assert.ok(!JSON.stringify(teacherState).includes(host.token));
  await sync(nara,{x:35,y:60,hand:true,mic:true});
  await sync(alya,{x:58,y:60}); // on the exact 23-unit boundary
  assert.ok((await sync(host)).participants.find(p => p.id===nara.id).hand);

  const whispered = await chat(nara,'dekat','Coba meja hijau.');
  assert.equal(whispered.status,200);
  const msg = (await sync(alya)).messages.at(-1);
  assert.equal(msg.id,whispered.body.id);
  assert.equal(msg.from,nara.id);
  assert.equal(msg.name,'Nara');
  await sync(host,{x:35,y:60});
  assert.deepEqual((await sync(host)).messages,[]);
  await sync(alya,{x:95,y:95});
  assert.equal((await sync(alya)).messages.length,1);
  assert.deepEqual((await sync(alya,{since:msg.id})).messages,[]);
  await chat(host,'kelas','Kita mulai.');
  const late = await join(host,'Dina','mawar');
  assert.equal((await sync(late)).messages.length,0);
  const out = await chat(host,'kelas','Semua lihat papan.');
  assert.equal((await sync(late)).messages[0].id,out.body.id);
  assert.deepEqual((await sync(other)).messages,[]);

  assert.equal((await call(nara,'action',{type:'focus',value:true})).status,403);
  assert.equal((await call(host,'action',{type:'focus',value:true})).status,200);
  assert.equal((await sync(alya)).focus,true);
  assert.equal((await sync(other)).focus,false);

  const signal = {description:{type:'offer',sdp:'test'}};
  assert.equal((await call(nara,'action',{type:'signal',to:alya.id,data:signal})).status,200);
  const sigState = await sync(alya);
  assert.deepEqual(sigState.signals[0].data,signal);
  assert.equal(sigState.signals[0].from,nara.id);
  assert.deepEqual((await sync(alya,{afterSignal:sigState.signals[0].id})).signals,[]);
  assert.deepEqual((await sync(host)).signals,[]);
  assert.equal((await call(nara,'action',{type:'signal',to:other.id,data:signal})).status,404);
  assert.equal((await post('/'+other.code+'/sync',{},nara.token)).status,401);
  assert.equal((await post('/'+host.code+'/sync',{})).status,401);
  assert.equal((await call(nara,'sync',{x:-1})).status,400);

  db.prepare('UPDATE classroom_members SET seen_at=? WHERE id=?').bind(Date.now()-17000,nara.id).run();
  assert.ok(!(await sync(host)).participants.some(p => p.id===nara.id));
  const restored = await sync(nara);
  assert.equal(restored.participants.find(p=>p.id===nara.id).x,35);
  assert.ok((await sync(host)).participants.some(p => p.id===nara.id));
  assert.equal((await call(nara,'leave')).status,200);
  assert.equal((await call(nara,'sync')).status,401);
  assert.ok(!(await sync(host)).participants.some(p => p.id===nara.id));
  db.prepare('UPDATE classroom_members SET seen_at=? WHERE id=?').bind(Date.now()-17000,host.id).run();
  assert.equal((await sync(alya)).focus,false);
  assert.equal((await sync(host)).focus,true);
  assert.equal((await call(host,'leave')).status,200);
  assert.equal((await sync(alya)).focus,false);
  assert.equal((await post('/AAAAAAAAAA/join',profile('Nara'))).status,404);
  assert.equal((await post('',profile('','madu'))).status,400);
});
