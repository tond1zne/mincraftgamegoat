import { esc, shell } from './ui.mjs';
import { sentence, cause, mainDeaths } from './text.mjs';
const PUBLIC = "('RUN_START','PAUSE','RESUME','DAMAGE','SHARED_DAMAGE','HEAL','DEATH','BOSS_KILLED','RUN_END','JOIN','LEAVE','WORLD_RESET')";

export async function profile(q, id, bosses) {
  const [t] = await q('select t.name,o.status,o.data,extract(epoch from now()-o.seen) as age from teams t left join online o on o.team_id=t.id where t.id=$1', [id]);
  if (!t) return null;
  const members = await q('select mc_name,mc_uuid,alt_uuid from members where team_id=$1', [id]);
  const name = u => members.find(m => m.mc_uuid === u || m.alt_uuid === u)?.mc_name ?? '?';
  const runs = await q('select run_id,status,invalid,review,time_ms,active_ms,killed,ended_at from runs where team_id=$1 order by seen desc', [id]);
  const main = mainDeaths(await q("select run_id,data from events where team_id=$1 and type='DEATH' order by received,seq", [id]),
    await q("select run_id,data from events where team_id=$1 and type='DAMAGE' and (data->>'health')::float<=0", [id]));
  const raw = await q(`select type,run_id,active_ms,data from events where team_id=$1 and type in ${PUBLIC} order by received desc,seq desc limit 300`, [id]);
  // smrt spoluhráče ze sdíleného zranění se nevypisuje
  const all = raw.filter(e => e.type !== 'DEATH' || main.get(e.run_id)?.player === e.data.player).map(e => ({ kind: e.type === 'DEATH' ? 'death' : e.type === 'BOSS_KILLED' ? 'boss' : '', ms: Number(e.active_ms), text: sentence(e.type, e.data, name(e.data.player), main.has(e.run_id) ? name(main.get(e.run_id).player) : '') }));
  const events = all.slice(0, 20), big = all.filter(e => e.kind).slice(0, 10);
  const d = t.data ?? {}, offline = t.age == null || t.age > 15;
  return {
    name: t.name, members: members.map(m => m.mc_name), status: offline ? 'OFFLINE' : t.status, lastFailed: runs.find(r => r.status !== 'RUNNING' && r.status !== 'PAUSED')?.status === 'FAILED', bosses,
    live: !offline && d.runId ? { activeMs: d.activeMs, killed: d.killed, players: (d.players ?? []).map(p => ({ name: name(p.uuid), health: p.health, damage: p.damageTaken, healed: p.healed, deaths: main.get(d.runId)?.player === p.uuid ? 1 : 0, online: d.online?.includes(p.uuid) })) } : null,
    events, big,
    runs: runs.map(r => ({ status: r.status, review: r.review, reason: r.invalid ?? (main.has(r.run_id) ? `zemřel ${name(main.get(r.run_id).player)}: ${cause(main.get(r.run_id))}` : ''), ms: Number(r.time_ms ?? r.active_ms), killed: r.killed, at: r.ended_at })),
  };
}

export const profilePage = id => shell(`<section id="p">Načítám…</section><script>
const N={RUNNING:'Hraje',PAUSED:'Pauza',OFFLINE:'Offline',FAILED:'RUN neúspěšný',SUCCESS:'Dokončeno',INVALID:'Neplatný',NO_RUN:'Bez RUNu',RUN_START:'Start RUNu',RUN_END:'Konec RUNu',PAUSE:'Pauza',RESUME:'Pokračuje se',DAMAGE:'Zranění',SHARED_DAMAGE:'Sdílené zranění',HEAL:'Léčení',DEATH:'Smrt',BOSS_KILLED:'Boss poražen',JOIN:'Připojení',LEAVE:'Odpojení',WORLD_RESET:'Nový svět',approved:'schváleno',pending:'čeká na ověření'};
let tab='now';addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)tab=b.dataset.t});
async function load(){const el=document.getElementById('p');try{const r=await fetch('/api/team/${id}');if(r.status===404){el.textContent='Tento tým neexistuje.';return}if(!r.ok)throw 0;const d=await r.json();
const have=(k,b,n)=>Math.min(k[b]||0,n),total=Object.values(d.bosses).reduce((a,b)=>a+b,0),score=k=>Object.entries(d.bosses).reduce((s,[b,n])=>s+have(k,b,n),0),nice=b=>x(b.split(':').pop().replace(/_/g,' '));
const ok=d.runs.filter(r=>r.status==='SUCCESS'&&r.review==='approved').sort((a,b)=>a.ms-b.ms)[0],fail=d.runs.find(r=>r.status==='FAILED'),top=Math.max(0,...d.runs.filter(r=>r.status!=='INVALID').map(r=>score(r.killed)));
const k=d.live?d.live.killed||{}:{},stat=(l,v)=>'<div class="stat">'+l+'<b>'+v+'</b></div>';
const players=d.live?d.live.players.map(p=>'<div class="player">'+face(p.name)+'<b>'+x(p.name)+'</b><div class="hp">'+'♥'.repeat(Math.max(0,Math.ceil(p.health/2)))+'</div>'+Number(p.health).toFixed(1)+' HP<small>'+(p.online?'online':'odpojen')+', zranění '+Number(p.damage).toFixed(1)+', vyléčeno '+Number(p.healed).toFixed(1)+', smrti '+p.deaths+'</small></div>'):d.members.map(m=>'<div class="player">'+face(m)+'<b>'+x(m)+'</b><small>Právě nehraje</small></div>');
const feed=l=>'<table class="feed">'+l.map(e=>'<tr class="'+e.kind+'"><td>'+t(e.ms)+'<td>'+x(e.text)).join('')+'</table>';
const panes={now:(d.live?'<div class="stats">'+stat('Čas RUNu',t(d.live.activeMs))+stat('Bossové',score(k)+'/'+total)+'</div>':'')+'<div class="players">'+players.join('')+'</div><h3>Bossové</h3><div class="bosses">'+Object.entries(d.bosses).map(([b,n])=>'<div class="tile'+(have(k,b,n)>=n?' done':'')+'">'+nice(b)+'<small>'+have(k,b,n)+' z '+n+'</small><div class="bar"><i style="width:'+100*have(k,b,n)/n+'%"></i></div></div>').join('')+'</div>',
log:d.events.length?(d.big.length?'<h3>Hlavní momenty</h3>'+feed(d.big):'')+'<h3>Všechno, co se dělo</h3>'+feed(d.events):'<p>Zatím žádné události.</p>',
hist:d.runs.length?'<table><tr><th>Výsledek<th>Čas<th>Bossové'+d.runs.map(r=>'<tr><td>'+(N[r.status]||x(r.status))+(r.status==='SUCCESS'?'<small>'+(N[r.review]||'')+'</small>':'')+'<small>'+x(r.reason)+'</small><td>'+t(r.ms)+'<td>'+score(r.killed)+'/'+total).join('')+'</table>':'<p>Tým zatím nemá žádný RUN.</p>'};
el.innerHTML='<div class="head"><h2>'+x(d.name)+'</h2><span class="badge '+d.status+'">'+(N[d.status]||'Online')+'</span></div>'+(d.lastFailed?'<p>Poslední RUN skončil neúspěchem.</p>':'')+'<div class="stats">'+stat('Nejlepší čas',ok?t(ok.ms):'—')+stat('Nejvyšší progres',top+'/'+total)+stat('Poslední neúspěch',fail?t(fail.ms):'—')+'</div><div class="tabs">'+[['now','Teď'],['log','Události'],['hist','Historie']].map(([i,l])=>'<button type="button" data-t="'+i+'"'+(i===tab?' class="on"':'')+'>'+l+'</button>').join('')+'</div>'+Object.entries(panes).map(([i,h])=>'<div class="tab'+(i===tab?' on':'')+'" id="'+i+'">'+h+'</div>').join('')}catch{}}
load();setInterval(()=>document.hidden||load(),5000)</script>`);

const btn = (csrf, act, label, hidden = {}, fields = '') => `<form class="in" method="post" action="/admin"><input type="hidden" name="csrf" value="${csrf}"><input type="hidden" name="act" value="${act}">${Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}${fields}<button>${label}</button></form>`;
const table = rows => `<table>${rows.map(r => `<tr>${r.map(c => `<td>${c}`).join('')}`).join('')}</table>`;

export async function adminAction(q, f, hash) {
  if (f.act === 'settings') {
    const b = JSON.parse(f.bosses);
    if (!Object.keys(b).length || Object.values(b).some(n => !Number.isInteger(n) || n < 1) || !(Date.parse(f.start) < Date.parse(f.end))) return 'Neplatné nastavení.';
    await q('insert into settings values(1,$1) on conflict(id) do update set data=$1', [JSON.stringify({ bosses: b, start: f.start, end: f.end, sha: f.sha.trim(), api: f.api.trim() })]);
  } else if (f.act === 'approve') await q("update runs set review='approved' where team_id=$1 and run_id=$2 and status='SUCCESS'", [f.team, f.run]);
  else if (f.act === 'invalid') await q("update runs set status='INVALID',invalid=$3,review='rejected' where team_id=$1 and run_id=$2", [f.team, f.run, f.why || 'rozhodci']);
  else if (f.act === 'password') {
    if (String(f.password).length < 8) return 'Heslo musí mít aspoň 8 znaků.';
    await q('update users set pass=$2 where name=$1', [f.name, hash(f.password)]);
  } else if (f.act === 'kick') await q('delete from members where user_id=$1', [f.user]);
  else if (f.act === 'delete') for (const [t, c] of [['members', 'team_id'], ['runs', 'team_id'], ['events', 'team_id'], ['servers', 'team_id'], ['online', 'team_id'], ['teams', 'id']]) await q(`delete from ${t} where ${c}=$1`, [f.team]);
  return 'Uloženo.';
}

export async function adminPage(q, csrf, s, msg) {
  const runs = await q('select r.*,t.name from runs r join teams t on t.id=r.team_id order by (status=\'SUCCESS\' and review=\'pending\') desc,seen desc limit 100');
  const sus = await q("select t.name,e.type,e.data,e.received from events e join teams t on t.id=e.team_id where type in ('VIOLATION','UNCLEAN_RESTART','WORLD_RESET') order by received desc limit 30");
  const people = await q('select t.id,t.name team,m.user_id,m.mc_name,u.name login from teams t left join members m on m.team_id=t.id left join users u on u.id=m.user_id order by t.name');
  const input = (n, l, v) => `<label>${l}<input name="${n}" value="${esc(v ?? '')}"></label>`;
  return shell(`${msg ? `<div class="msg">${esc(msg)}</div>` : ''}
<section><h2>Turnaj</h2><p>Bossy neměň během soutěže: mod si je po přihlášení neobnoví.</p>${btn(csrf, 'settings', 'Uložit', {}, input('start', 'Začátek', s.start) + input('end', 'Konec', s.end) + input('bosses', 'Bossové (JSON)', JSON.stringify(s.bosses)) + input('sha', 'SHA-256 modu', s.sha) + input('api', 'SHA-256 Fabric API', s.api))}</section>
<section><h2>RUNy</h2>${table(runs.map(r => { const h = { team: r.team_id, run: r.run_id }; return [`${esc(r.name)}<small>${esc(r.run_id)}</small>`, `${r.status} ${r.review}<small>${r.time_ms ? (r.time_ms / 1000).toFixed(1) + ' s' : ''}</small>`, (r.flags.includes('OFFLINE_REZIM') ? '<b style="display:block;background:#a32626;padding:4px">⚠ OFFLINE REŽIM</b>' : '') + `<b>${esc([r.invalid, ...r.flags.filter(x => x !== 'OFFLINE_REZIM')].filter(Boolean).join(', '))}</b>`, (r.status === 'SUCCESS' && r.review === 'pending' ? btn(csrf, 'approve', 'Schválit', h) : '') + (r.status !== 'INVALID' ? btn(csrf, 'invalid', 'Zneplatnit', h, '<input name="why" placeholder="důvod">') : '')]; }))}</section>
<section><h2>Podezřelé události</h2>${table(sus.map(e => [esc(e.name), e.type, esc(JSON.stringify(e.data)), new Date(e.received).toLocaleString('cs-CZ', { timeZone: 'Europe/Prague' })]))}</section>
<section><h2>Týmy</h2>${table(people.map(p => [esc(p.team), esc(p.mc_name ?? ''), esc(p.login ?? ''), (p.user_id ? btn(csrf, 'kick', 'Odebrat hráče', { user: p.user_id }) : '') + btn(csrf, 'delete', 'Smazat tým', { team: p.id }, '<label><input type="checkbox" required> opravdu</label>')]))}</section>
<section><h2>Nové heslo hráči</h2>${btn(csrf, 'password', 'Nastavit', {}, input('name', 'Uživatelské jméno') + input('password', 'Nové heslo'))}</section>`);
}
