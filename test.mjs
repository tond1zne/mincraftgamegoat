import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from './lib/app.mjs';

const db = new PGlite();
const app = createApp(async (t, p) => (await db.query(t, p)).rows, { APP_SECRET: 'test', ADMIN_PASSWORD: 'spravce123', BOSSES: '{"minecraft:wither":1}' },
  async n => ({ name: n, uuid: 'uuid-' + n }));
const srv = createServer(app).listen(0);
const url = 'http://localhost:' + srv.address().port;
const form = (p, data, cookie = '') => fetch(url + p, { method: 'POST', redirect: 'manual', headers: { cookie }, body: new URLSearchParams(data) });
const api = (p, body, token) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify(body) });

const cookie = async n => { const r = await form('/register', { name: n, password: 'heslo1234' }); assert.equal(r.status, 303); return r.headers.get('set-cookie').split(';')[0]; };
const a = await cookie('alice'), b = await cookie('bob');
await form('/team', { team: 'Sobi', mc: 'Alice' }, a);
const invite = (await db.query('select invite from teams')).rows[0].invite;
await form('/join', { invite, mc: 'Bob' }, b);
const myCode = async c => /\/uh login ([\w-]{16})/.exec(await (await fetch(url, { headers: { cookie: c } })).text())[1];
const code = await myCode(a);
assert.equal(await myCode(b), code);
assert.equal((await api('/api/mc/v1/login', { code: 'spatny', playerUuid: 'uuid-Alice' })).status, 403);
const login = await (await api('/api/mc/v1/login', { code, playerUuid: 'uuid-Alice', serverId: 's1' })).json();
assert.deepEqual(login.bosses, { 'minecraft:wither': 1 });

let seq = 0;
const ev = (type, runId, activeMs, data = {}) => ({ seq: ++seq, type, at: Date.now(), runId, activeMs, data });
const sync = async (runId, status, activeMs, events = [], extra = {}) => (await api('/api/mc/v1/sync', {
  serverId: 's1', teamId: login.teamId, runId, status, activeMs, activeTicks: activeMs / 50, uncleanRestarts: 0,
  requiredBosses: login.bosses, players: [{ uuid: 'uuid-Alice' }], lastSeq: seq, events, ...extra }, login.token)).json();
const board = async () => (await (await fetch(url + '/api/leaderboard')).json())[0];
const run = async id => (await db.query('select * from runs where run_id=$1', [id])).rows[0];

// úspěch: čeká na ověření, po schválení je v pořadí, opakování nic nemění
await sync('r1', 'RUNNING', 1000, [ev('RUN_START', 'r1', 0, { testMode: false })]);
assert.equal((await board()).state, 'hraje');
await sync('r1', 'PAUSED', 2000);
assert.equal((await board()).state, 'pauza');
const win = [ev('BOSS_KILLED', 'r1', 5000, { boss: 'minecraft:wither', count: 1 }), ev('RUN_END', 'r1', 5000, { result: 'SUCCESS' })];
for (let i = 0; i < 2; i++) assert.equal((await sync('r1', 'SUCCESS', 5000, win)).directive, 'CONTINUE');
assert.equal((await board()).best, null);
assert.equal((await board()).pending, 1);
await db.query("update runs set review='approved' where run_id='r1'");
assert.equal((await board()).best, 5000);
assert.equal((await sync('r1', 'RUNNING', 6000)).reason, 'run_uz_skoncil');

// smrt je konečná (přihlášení po ní ověřeno níž)
await sync('r2', 'FAILED', 900, [ev('DEATH', 'r2', 900), ev('RUN_END', 'r2', 900, { result: 'FAILED' })]);
assert.equal((await sync('r2', 'RUNNING', 1000)).directive, 'INVALIDATE');
// po neúspěchu a resetu světa: stejný kód, stejné teamId, oba hráči opakovaně, i offline podle jména
for (const [uuid, playerName, serverId] of [['uuid-Alice', 'Alice', 's1'], ['uuid-Bob', 'Bob', 's1'], ['off-b', 'bob', 'novy-server'], ['off-a', 'ALICE', 'novy-server']]) {
  const again = await (await api('/api/mc/v1/login', { code, playerUuid: uuid, playerName, serverId })).json();
  assert.equal(again.teamId, login.teamId);
  assert.equal(again.token, login.token);
}
assert.equal(await myCode(a), code);
// pokles času, druhý aktivní run, cizí bossové
await sync('r3', 'RUNNING', 8000);
assert.equal((await sync('r4', 'RUNNING', 10)).reason, 'druhy_aktivni_run');
assert.equal((await sync('r3', 'RUNNING', 7000)).reason, 'vraceny_cas');
assert.equal((await sync('r5', 'RUNNING', 10, [], { requiredBosses: {} })).reason, 'jini_bossove');
// SUCCESS bez zabitého bosse
await sync('r6', 'SUCCESS', 100, [ev('RUN_START', 'r6', 0), ev('RUN_END', 'r6', 100, { result: 'SUCCESS' })]);
assert.equal((await run('r6')).status, 'INVALID');
// podezřelé
await sync('r7', 'RUNNING', 100000, [], { uncleanRestarts: 3, activeTicks: 100 });
assert.deepEqual((await run('r7')).flags.sort(), ['nizke_tps', 'vice_nez_2_pady']);
// vrácená záloha (lastSeq) a špatný token
assert.equal((await sync('r7', 'RUNNING', 100001, [], { lastSeq: 1 })).reason, 'vracena_zaloha_seq');
assert.equal((await api('/api/mc/v1/sync', { teamId: login.teamId }, 'x')).status, 401);
assert.match(await (await fetch(url)).text(), /Žebříček/);
// offline režim: jiné UUID, párování podle jména, označení v adminu
assert.equal((await api('/api/mc/v1/login', { code, playerUuid: 'off-1', playerName: 'aLiCe', serverId: 's1' })).status, 200);
assert.equal((await api('/api/mc/v1/login', { code, playerUuid: 'off-2', playerName: 'Cizinec', serverId: 's1' })).status, 403);
const off = { onlineMode: false, players: [{ uuid: 'off-1', name: 'ALICE' }] };
assert.equal((await sync('r8', 'PAUSED', 10, [], { ...off, lastSeq: 999 })).directive, 'CONTINUE');
assert.ok((await run('r8')).flags.includes('OFFLINE_REZIM'));
await db.query("update runs set status='FAILED' where run_id='r8'");
assert.equal((await sync('r9', 'RUNNING', 10, [], { players: off.players, lastSeq: 999 })).reason, 'cizi_hrac');
// zkouška přihlášení na webu, neznámá adresa
const zk = async (mcName, c = code) => (await form('/test-login', { code: c, mc: mcName }, a)).text();
assert.match(await zk('alice', '/uh login ' + code), /Zkouška prošla/);
assert.match(await zk('Nikdo'), /není v týmu/);
assert.match(await zk('Alice', 'spatnykod123'), /neznámý kód/);
assert.equal((await api('/api/mc/v1/login/', { code })).status, 404);
// smrt se přičte jen tomu, kdo dostal smrtelnou ránu
await sync('r10', 'FAILED', 500, [ev('DAMAGE', 'r10', 500, { player: 'uuid-Alice', amount: 20, source: 'explosion.player', health: 0 }),
  ev('DEATH', 'r10', 500, { player: 'uuid-Bob', source: 'generic' }), ev('DEATH', 'r10', 500, { player: 'uuid-Alice', source: 'explosion.player', attacker: 'minecraft:creeper' }),
  ev('RUN_END', 'r10', 500, { result: 'FAILED', reason: 'death:Bob' })], { lastSeq: 1100 });
const feed = (await (await fetch(url + '/api/team/' + login.teamId)).json()).big.map(e => e.text).join(' | ');
assert.match(feed, /Alice zemřel: výbuch, který někdo způsobil \(creeper\)/);
assert.doesNotMatch(feed, /Bob zemřel/);
// profil, administrace, odchod z týmu
const prof = await (await fetch(url + '/api/team/' + login.teamId)).json();
assert.equal(prof.live.players[0].name, 'Alice');
assert.ok(prof.runs.length > 3 && prof.events.length);
assert.equal((await form('/admin', { act: 'delete', team: login.teamId })).status, 403);
const adm = (await form('/admin', { act: 'signin', password: 'spravce123' })).headers.get('set-cookie').split(';')[0];
const html = await (await fetch(url + '/admin', { headers: { cookie: adm } })).text();
const csrf = /name="csrf" value="([\w-]+)/.exec(html)[1];
const act = d => form('/admin', { csrf, ...d }, adm);
await act({ act: 'invalid', team: login.teamId, run: 'r1' });
assert.equal((await board()).best, null);
await act({ act: 'settings', start: '2027-01-01', end: '2027-02-01', bosses: '{"minecraft:warden":1}', sha: '', api: '' });
assert.equal((await board()).total, 1);
assert.match(await (await act({ act: 'settings', bosses: 'x' })).text(), /platný JSON/);
await act({ act: 'password', name: 'bob', password: 'noveheslo1' });
const si = await form('/signin', { name: 'bob', password: 'noveheslo1' }); if (si.status !== 303) console.log(/class="msg"[^<]*<\/div>|class="msg".{0,200}/.exec(await si.text())?.[0]);
assert.equal(si.status, 303);
assert.equal((await form('/leave', {}, b)).status, 303); // žádný aktivní RUN, odchod projde
await act({ act: 'delete', team: login.teamId });
assert.equal(await board(), undefined);
// souběžné zakládání schématu nesmí shodit web
const racing = createApp(async (t, p) => {
  if (t.includes('members_name')) throw Object.assign(new Error('race'), { code: '23505', constraint: 'pg_class_relname_nsp_index' });
  return (await db.query(t, p)).rows;
}, { APP_SECRET: 'test' });
const srv2 = createServer(racing).listen(0);
assert.equal((await fetch('http://localhost:' + srv2.address().port + '/api/leaderboard')).status, 200);
srv2.close();
console.log('VŠECHNY TESTY PROŠLY');
srv.close();
