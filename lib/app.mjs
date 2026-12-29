import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { page } from './ui.mjs';
import { profile, profilePage, adminAction, adminPage } from './more.mjs';

const SCHEMA = `
create table if not exists users(id serial primary key, name text unique, pass text);
create table if not exists teams(id serial primary key, name text unique, invite text unique, code_hash text unique, token_hash text);
create table if not exists members(user_id int primary key, team_id int, mc_name text, mc_uuid text unique);
create table if not exists servers(team_id int, server_id text, last_seq bigint, primary key(team_id,server_id));
create table if not exists events(team_id int, server_id text, seq bigint, type text, run_id text, active_ms bigint, data jsonb, received timestamptz default now(), primary key(team_id,server_id,seq));
create table if not exists runs(team_id int, run_id text, server_id text, status text, invalid text, active_ms bigint default 0, time_ms bigint, ended_at timestamptz, killed jsonb default '{}', flags jsonb default '[]', review text default 'pending', seen timestamptz default now(), primary key(team_id,run_id));
create table if not exists hits(k text primary key, n int);
create table if not exists online(team_id int primary key, seen timestamptz, status text);
alter table online add column if not exists data jsonb;
alter table members add column if not exists alt_uuid text;
create unique index if not exists members_name on members(lower(mc_name));
create table if not exists settings(id int primary key, data jsonb)`;
const sha = s => createHash('sha256').update(s).digest('hex');
const DEFAULT_BOSSES = '{"minecraft:ender_dragon":1,"minecraft:wither":1,"minecraft:elder_guardian":1,"minecraft:warden":1}';
const live = s => s === 'RUNNING' || s === 'PAUSED';
class Fail extends Error { constructor(m, code = 400) { super(m); this.code = code; } }

export function createApp(q, env, lookup = mojang) {
  if (!env.APP_SECRET) throw new Error('APP_SECRET chybí');
  const settings = async () => ({ bosses: JSON.parse(env.BOSSES || DEFAULT_BOSSES), start: env.SEASON_START || '2000-01-01', end: env.SEASON_END || '2100-01-01', ...(await q('select data from settings'))[0]?.data });
  const hmac = s => createHmac('sha256', env.APP_SECRET).update(s).digest('base64url');
  // Víc instancí může schéma zakládat naráz: kolizi v katalogu Postgresu přeskočíme, po jiné chybě zkusíme příště znovu.
  const race = e => ['42P07', '42701', '42710'].includes(e.code) || (e.code === '23505' && String(e.constraint).startsWith('pg_'));
  const teamCode = id => hmac('code:' + id).slice(0, 16);
  const setCode = id => q('update teams set code_hash=$2 where id=$1 and code_hash is distinct from $2', [id, sha(teamCode(id))]);
  let ready;
  const init = () => ready ??= (async () => {
    for (const s of SCHEMA.split(';')) await q(s).catch(e => { if (!race(e)) throw e; });
    for (const t of await q('select id from teams')) await setCode(t.id);
  })().catch(e => { ready = null; throw e; });
  const one = async (t, p) => (await q(t, p))[0];

  async function limit(key, max) {
    const k = `${key}:${Math.floor(Date.now() / 60000)}`;
    const r = await one('insert into hits values($1,1) on conflict(k) do update set n=hits.n+1 returning n', [k]);
    if (r.n > max) throw new Fail('Příliš mnoho pokusů, počkej minutu.', 429);
  }

  // Stejná kontrola pro mod i pro zkoušku na webu. Kód se do logu nikdy nezapisuje.
  async function checkLogin(code, uuid, playerName) {
    code = String(code ?? '').trim().replace(/^\/uh\s+login\s+/i, '');
    const name = String(playerName ?? '').trim();
    if (!code || !(uuid || name)) return { why: 'chybí kód nebo hráč' };
    const t = await one('select id,name from teams where code_hash=$1', [sha(code)]);
    if (!t) return { why: `neznámý kód (délka ${code.length}): překlep, nebo starý kód z dřívější verze webu` };
    const members = await q('select user_id,mc_uuid,mc_name from members where team_id=$1', [t.id]);
    const m = members.find(x => x.mc_uuid === uuid) ?? members.find(x => name && x.mc_name.toLowerCase() === name.toLowerCase());
    if (!m) return { why: `hráč ${name.slice(0, 20)} není v týmu ${t.name}, na webu jsou jen: ${members.map(x => x.mc_name).join(', ') || 'nikdo'}` };
    return { t, m };
  }
  const logLogin = (text, ip) => console.log(`[uh-login] ${text} (ip ${ip || '?'})`);

  async function mcLogin(b, ip) {
    try { await limit('mc:' + ip, 10); } catch (e) { logLogin('ODMÍTNUTO: víc než 10 pokusů za minutu', ip); throw e; }
    const { why, t, m } = await checkLogin(b.code, b.playerUuid, b.playerName);
    if (why) { logLogin('ODMÍTNUTO: ' + why, ip); throw new Fail(why, 403); }
    if (b.playerUuid && m.mc_uuid !== b.playerUuid) await q('update members set alt_uuid=$2 where user_id=$1', [m.user_id, b.playerUuid]);
    const token = hmac('team:' + t.id);
    await q('update teams set token_hash=$2 where id=$1', [t.id, sha(token)]);
    logLogin(`OK: ${m.mc_name}, tým ${t.name}`, ip);
    return { teamId: String(t.id), teamName: t.name, token, bosses: (await settings()).bosses };
  }

  async function sync(b, auth) {
    const team = await one('select id from teams where token_hash=$1', [sha(auth.replace(/^Bearer /, ''))]);
    if (!team || String(team.id) !== b.teamId) throw new Fail('neplatný token', 401);
    const cfg = await settings(), bosses = cfg.bosses;
    const id = team.id, sid = String(b.serverId), events = b.events ?? [];
    if (!Array.isArray(events) || events.length > 200) throw new Fail('špatné události');
    const srv = await one('select last_seq from servers where team_id=$1 and server_id=$2', [id, sid]);
    let bad = srv && b.lastSeq < Number(srv.last_seq) ? 'vracena_zaloha_seq' : null;

    if (events.length) await q(`insert into events(team_id,server_id,seq,type,run_id,active_ms,data)
      select $1,$2,e.seq,e.type,e."runId",e."activeMs",e.data from jsonb_to_recordset($3::jsonb)
      as e(seq bigint,type text,"runId" text,"activeMs" bigint,data jsonb) on conflict do nothing`, [id, sid, JSON.stringify(events)]);
    await q('insert into servers values($1,$2,$3) on conflict(team_id,server_id) do update set last_seq=greatest(servers.last_seq,$3)', [id, sid, b.lastSeq]);

    const members = await q('select mc_uuid,mc_name from members where team_id=$1', [id]);
    const offline = b.onlineMode === false;
    const isMember = p => members.some(m => offline ? m.mc_name.toLowerCase() === String(p.name).toLowerCase() : m.mc_uuid === p.uuid);
    const ids = new Set(events.map(e => e.runId).filter(Boolean));
    if (b.runId) ids.add(b.runId);
    let reason = bad;
    const prev = await one('select data from online where team_id=$1', [id]);
    const mods = events.findLast(e => e.type === 'SERVER_START')?.data?.mods ?? prev?.data?.mods ?? {};
    for (const rid of ids) {
      const current = rid === b.runId;
      const old = await one('select *, extract(epoch from now()-seen) as gap from runs where team_id=$1 and run_id=$2', [id, rid]);
      let invalid = old?.invalid ?? null;
      if (current && !invalid) {
        const other = !old && await one("select 1 from runs where team_id=$1 and status in ('RUNNING','PAUSED')", [id]);
        if (bad) invalid = bad;
        else if (old && live(b.status) && !live(old.status)) invalid = 'run_uz_skoncil';
        else if (old && b.activeMs < Number(old.active_ms)) invalid = 'vraceny_cas';
        else if (other) invalid = 'druhy_aktivni_run';
        else if (Object.keys({ ...bosses, ...b.requiredBosses }).some(k => bosses[k] !== b.requiredBosses?.[k])) invalid = 'jini_bossove';
        else if ((b.players ?? []).some(p => !isMember(p))) invalid = 'cizi_hrac';
      }
      const ev = await q(`select type,active_ms,data,received,server_id from events where team_id=$1 and run_id=$2
        and type in ('RUN_START','BOSS_KILLED','DEATH','RUN_END','VIOLATION') order by received,seq`, [id, rid]);
      const end = ev.find(e => e.type === 'RUN_END'), dead = ev.some(e => e.type === 'DEATH');
      const killed = {};
      for (const e of ev) if (e.type === 'BOSS_KILLED') killed[e.data.boss] = Math.max(killed[e.data.boss] ?? 0, e.data.count);
      const start = ev.find(e => e.type === 'RUN_START');
      let status = current ? b.status : old?.status ?? 'RUNNING';
      if (dead) status = 'FAILED';
      else if (end) {
        status = end.data.result;
        if (status === 'SUCCESS' && (!start || start.data.testMode || Object.entries(bosses).some(([k, n]) => (killed[k] ?? 0) < n))) invalid ??= 'neuplny_uspech';
      }
      if (ev.some(e => e.type === 'VIOLATION')) invalid ??= 'poruseni_hlasene_modem';
      if (invalid) status = 'INVALID';

      const flags = new Set(old?.flags ?? []);
      if (current) {
        if (offline) flags.add('OFFLINE_REZIM');
        if (b.uncleanRestarts > 2) flags.add('vice_nez_2_pady');
        if (old?.status === 'RUNNING' && Number(old.gap) > 60) flags.add('mezera_v_synchronizaci');
        if (b.activeMs > 60000 && b.activeTicks / (b.activeMs / 1000) < 18) flags.add('nizke_tps');
      }
      if (current && cfg.sha && mods.uhardcore && mods.uhardcore !== cfg.sha) flags.add('jiny_hash_modu');
      if (current && cfg.api && mods['fabric-api'] && mods['fabric-api'] !== cfg.api) flags.add('jiny_hash_fabric_api');
      await q(`insert into runs(team_id,run_id,server_id,status,invalid,active_ms,time_ms,ended_at,killed,flags) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        on conflict(team_id,run_id) do update set status=$4,invalid=$5,active_ms=greatest(runs.active_ms,$6),time_ms=$7,ended_at=$8,killed=$9,flags=$10,
        seen=case when $11 then now() else runs.seen end`,
        [id, rid, sid, status, invalid, current ? b.activeMs : end?.active_ms ?? 0, end?.active_ms ?? null, end?.received ?? null,
          JSON.stringify(killed), JSON.stringify([...flags]), current]);
      if (current) reason = invalid;
    }
    const snap = { mods, runId: b.runId, activeMs: b.activeMs, killed: b.killedBosses, players: b.players, online: b.online };
    await q('insert into online values($1,now(),$2,$3) on conflict(team_id) do update set seen=now(),status=$2,data=$3', [id, b.status, JSON.stringify(snap)]);
    const ackSeq = events.reduce((m, e) => Math.max(m, e.seq), 0);
    return reason ? { ackSeq, directive: 'INVALIDATE', reason } : { ackSeq, directive: 'CONTINUE', reason: '' };
  }

  async function leaderboard() {
    const { bosses, start, end } = await settings();
    const rows = await q(`select t.id, t.name,
      (select string_agg(mc_name, ', ') from members m where m.team_id=t.id) as players,
      (select min(time_ms) from runs r where r.team_id=t.id and status='SUCCESS' and review='approved' and ended_at between $1 and $2) as best,
      (select count(*) from runs r where r.team_id=t.id and status='SUCCESS' and review='pending') as pending,
      (select coalesce(jsonb_agg(killed),'[]') from runs r where r.team_id=t.id and status<>'INVALID') as kills,
      o.status, extract(epoch from now()-o.seen) as age from teams t left join online o on o.team_id=t.id`,
      [start, end]);
    const total = Object.values(bosses).reduce((a, b) => a + b, 0);
    return rows.map(r => ({
      id: r.id, name: r.name, players: r.players, best: r.best == null ? null : Number(r.best), pending: Number(r.pending), total,
      progress: Math.max(0, ...r.kills.map(k => Object.entries(bosses).reduce((s, [b, n]) => s + Math.min(k[b] ?? 0, n), 0))),
      state: r.age == null || r.age > 15 ? 'offline' : { RUNNING: 'hraje', PAUSED: 'pauza', FAILED: 'RUN neúspěšný', SUCCESS: 'dokončeno', INVALID: 'neplatný RUN' }[r.status] ?? 'online',
    })).sort((a, b) => (a.best ?? Infinity) - (b.best ?? Infinity) || b.progress - a.progress || a.name.localeCompare(b.name, 'cs'));
  }

  // ---------- web ----------
  const session = req => {
    const [id, sig] = (/s=([\w.-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '').split('.');
    return sig && sig === hmac('s:' + id) ? Number(id) : null;
  };
  const hashPw = (pw, salt = randomBytes(16).toString('hex')) => salt + ':' + scryptSync(String(pw), salt, 32).toString('hex');
  // admin cookie platí 12 hodin a změnou hesla správce se zruší
  const adminSig = exp => hmac(`admin:${exp}:${env.ADMIN_PASSWORD}`);
  const isAdmin = req => { const [, exp, sig] = /(?:^|; )a=(\d+)\.([\w-]+)/.exec(req.headers.cookie ?? '') ?? []; return env.ADMIN_PASSWORD && exp > Date.now() && sig === adminSig(exp) ? hmac('csrf:' + exp) : null; };
  async function admin(req, f, ip, res) {
    let csrf = isAdmin(req), msg = '';
    if (req.method === 'POST') {
      if (f.act === 'signin') {
        await limit('admin:' + ip, 5);
        if (env.ADMIN_PASSWORD && sha(String(f.password)) === sha(env.ADMIN_PASSWORD)) {
          const exp = Date.now() + 432e5;
          res.setHeader('Set-Cookie', `a=${exp}.${adminSig(exp)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`);
          res.statusCode = 303; res.setHeader('Location', '/admin'); return null;
        }
        msg = 'Špatné heslo.';
      } else if (!csrf || f.csrf !== csrf) throw new Fail('Nepovoleno.', 403);
      else try { msg = await adminAction(q, f, hashPw); } catch (e) { if (!(e instanceof SyntaxError)) throw e; msg = 'Bossové nejsou platný JSON.'; }
    }
    return csrf ? adminPage(q, csrf, await settings(), msg)
      : page({ admin: true, msg });
  }
  async function action(path, f, uid, ip, res) {
    const login = id => { res.setHeader('Set-Cookie', `s=${id}.${hmac('s:' + id)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`); };
    if (path === '/register' || path === '/signin') {
      await limit('web:' + ip, 10);
      const name = String(f.name ?? '').trim().toLowerCase(), pw = String(f.password ?? '');
      if (!/^[a-z0-9_.-]{3,30}$/.test(name) || pw.length < 8) throw new Fail('Jméno 3–30 znaků bez diakritiky, heslo aspoň 8 znaků.');
      const hash = salt => salt + ':' + scryptSync(pw, salt, 32).toString('hex');
      if (path === '/register') {
        const u = await one('insert into users(name,pass) values($1,$2) on conflict do nothing returning id', [name, hash(randomBytes(16).toString('hex'))]);
        if (!u) throw new Fail('Jméno je obsazené.');
        return login(u.id);
      }
      const u = await one('select * from users where name=$1', [name]);
      if (!u || !timingSafeEqual(Buffer.from(hash(u.pass.split(':')[0])), Buffer.from(u.pass))) throw new Fail('Špatné jméno nebo heslo.');
      return login(u.id);
    }
    if (!uid) throw new Fail('Nejdřív se přihlas.', 401);
    const me = await one('select * from members where user_id=$1', [uid]);
    if (path === '/password') {
      if (String(f.password).length < 8) throw new Fail('Heslo musí mít aspoň 8 znaků.');
      await q('update users set pass=$2 where id=$1', [uid, hashPw(f.password)]);
      return 'Heslo změněno.';
    }
    if (path === '/leave' && me) {
      if (await one("select 1 from runs where team_id=$1 and status in ('RUNNING','PAUSED')", [me.team_id])) throw new Fail('Během aktivního RUNu nelze odejít.');
      await q('delete from members where user_id=$1', [uid]);
      return;
    }
    if (path === '/logout') return void res.setHeader('Set-Cookie', 's=; Path=/; Max-Age=0');
    if (path === '/team' || path === '/join') {
      if (me) throw new Fail('Už jsi v týmu.');
      const p = await lookup(String(f.mc ?? ''));
      if (!p) throw new Fail('Minecraft jméno neexistuje nebo Mojang neodpovídá.');
      if (await one('select 1 from members where mc_uuid=$1', [p.uuid])) throw new Fail('Tento hráč už v týmu je.');
      let team;
      if (path === '/join') team = await one('select id from teams where invite=$1 and (select count(*) from members where team_id=teams.id)<2', [String(f.invite).trim()]);
      else {
        const n = String(f.team ?? '').trim();
        if (n.length < 3 || n.length > 30) throw new Fail('Název týmu má mít 3–30 znaků.');
        team = await one('insert into teams(name,invite) values($1,$2) on conflict do nothing returning id', [n, randomBytes(9).toString('base64url')]);
      }
      if (!team) throw new Fail(path === '/join' ? 'Pozvánka neplatí nebo je tým plný.' : 'Název je obsazený.');
      await setCode(team.id);
      await q('insert into members values($1,$2,$3,$4)', [uid, team.id, p.name, p.uuid]);
      return;
    }
    if (path === '/test-login' && me) {
      await limit('test:' + uid, 10);
      const { why, t, m } = await checkLogin(f.code, null, f.mc);
      if (!why && t.id !== me.team_id) return 'Zkouška: tenhle kód patří jinému týmu.';
      return why ? 'Zkouška neprošla: ' + why : `Zkouška prošla: ${m.mc_name} se s tímto kódem může přihlásit. Pokud to ve hře nejde, zkontroluj webUrl v config.json.`;
    }
    throw new Fail('Neznámá akce.', 404);
  }

  return async function (req, res) {
    const path = new URL(req.url, 'http://x').pathname;
    const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0];
    const send = (code, type, body, cache = 'no-store') => { res.statusCode = code; res.setHeader('Content-Type', type + '; charset=utf-8'); res.setHeader('Cache-Control', cache); res.end(body); };
    const json = (code, o, cache) => send(code, 'application/json', JSON.stringify(o), cache);
    try {
      await init();
      let body = {};
      if (req.method === 'POST') {
        let raw = req.body;
        if (raw === undefined) { raw = ''; for await (const c of req) { raw += c; if (raw.length > 3e5) throw new Fail('příliš velké', 413); } }
        if (typeof raw === 'object' && !Buffer.isBuffer(raw)) body = raw;
        else body = path.startsWith('/api/') ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(String(raw)));
        if (path === '/api/mc/v1/login') return json(200, await mcLogin(body, ip));
        if (path === '/api/mc/v1/sync') return json(200, await sync(body, req.headers.authorization ?? ''));
      }
      const [, tid] = /^\/tym\/(\d{1,9})$/.exec(path) ?? [], [, aid] = /^\/api\/team\/(\d{1,9})$/.exec(path) ?? [];
      if (tid) return send(200, 'text/html', profilePage(tid));
      if (aid) { const p = await profile(q, aid, (await settings()).bosses); return json(p ? 200 : 404, p ?? {}, 's-maxage=4'); }
      if (path === '/admin') { const html = await admin(req, body, ip, res); return html ? send(200, 'text/html', html) : res.end(); }
      if (path === '/api/leaderboard') return json(200, await leaderboard(), 's-maxage=5');
      if (path !== '/' && req.method !== 'POST') return send(404, 'text/plain', 'Nenalezeno');
      const webPost = ['/register', '/signin', '/team', '/join', '/test-login', '/password', '/leave', '/logout', '/'];
      if (req.method === 'POST' && !webPost.includes(path)) {
        console.log(`[uh] neznámá adresa POST ${path.slice(0, 80)}: zkontroluj webUrl v config.json`);
        return json(404, { error: 'neznámá adresa' });
      }
      let uid = session(req), msg = '';
      if (req.method === 'POST') {
        try {
          msg = await action(path, body, uid, ip, res);
          if (!msg) { res.statusCode = 303; res.setHeader('Location', path === '/logout' ? '/' : '/#ucet'); return res.end(); }
        } catch (e) { if (!(e instanceof Fail)) throw e; msg = e.message; }
      }
      const team = uid && await one('select t.id, t.name, t.invite, (select jsonb_agg(mc_name) from members x where x.team_id=t.id) as members from members m join teams t on t.id=m.team_id where m.user_id=$1', [uid]);
      if (team) team.code = teamCode(team.id);
      send(200, 'text/html', page({ uid, team, msg }));
    } catch (e) {
      if (!(e instanceof Fail)) console.error(e);
      if (path === '/api/mc/v1/login' && !(e instanceof Fail)) logLogin('CHYBA: ' + (e instanceof SyntaxError ? 'neplatný JSON' : e.message), ip);
      json(e.code >= 400 && e.code < 500 ? e.code : e instanceof SyntaxError ? 400 : 500, { error: e instanceof Fail ? e.message : 'chyba serveru' });
    }
  };
}

async function mojang(name) {
  if (!/^\w{3,16}$/.test(name)) return null;
  const r = await fetch('https://api.mojang.com/users/profiles/minecraft/' + name);
  if (r.status !== 200) return null;
  const p = await r.json();
  return { name: p.name, uuid: p.id.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') };
}
