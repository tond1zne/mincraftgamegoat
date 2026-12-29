import { VIDEO, PRAVIDLA } from './obsah.mjs';
import { CSS, fx } from './fx.mjs';
export const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const form = (action, title, fields, button) => `<form method="post" action="${action}"><h3>${title}</h3>${fields.map(([n, l, t = 'text']) =>
  `<label>${l}<input name="${n}" type="${t}" required></label>`).join('')}<button>${button}</button></form>`;
const user = [['name', 'Uživatelské jméno'], ['password', 'Heslo (min. 8 znaků)', 'password']];
const mc = ['mc', 'Tvé Minecraft jméno'];

// Vlastní kostičková postavička s čepicí, barvy podle jména.
export function face(name) {
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const r = (x, y, w, H, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + H + '" fill="' + c + '"/>';
  const skin = ['#f1c27d', '#c68642', '#e0ac69', '#8d5524'][h % 4], hair = ['#3b2414', '#111', '#b5651d', '#d9b44a'][(h >> 3) % 4], eye = ['#2a5bd7', '#2f8f3a', '#5a3825'][(h >> 6) % 3];
  return '<svg class="face" viewBox="0 0 8 9" shape-rendering="crispEdges" aria-hidden="true">' + r(0,2,8,7,skin) + r(0,2,8,2,hair) + r(1,0,5,1,'#d33') + r(0,1,7,2,'#d33') + r(6,0,2,2,'#fff') + r(0,3,8,1,'#fff') + r(1,5,2,1,'#fff') + r(5,5,2,1,'#fff') + r(2,5,1,1,eye) + r(5,5,1,1,eye) + r(3,6,2,1,'#0003') + r(2,7,4,1,'#6b2b22') + '</svg>';
}
const video = () => {
  const id = /(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/.exec(VIDEO)?.[1];
  return id ? `<iframe class="video" src="https://www.youtube-nocookie.com/embed/${id}" title="Video návod" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>` : '<div class="video">🎬 Video návod brzy doplníme</div>';
};
const tabs = list => `<div class="tabs">${list.map(([id, label], i) => `<button type="button" data-t="${id}"${i ? '' : ' class="on"'}>${label}</button>`).join('')}</div>`;
export function page({ uid, team, msg, admin }) {
  const opened = !!msg;
  if (admin) return shell((msg ? `<div class="msg">${esc(msg)}</div>` : '') + `<form method="post" action="/admin"><input type="hidden" name="act" value="signin"><label>Heslo správce<input name="password" type="password" required></label><button>Vstoupit</button></form>`);
  const account = `<form method="post" action="/password"><h3>Změna hesla</h3><label>Nové heslo<input name="password" type="password" minlength="8" required></label><button>Změnit heslo</button></form><form method="post" action="/logout"><h3>Odhlášení</h3><button class="alt">Odhlásit se</button></form>`;
  let panel;
  if (!uid) panel = `<h2>Vstup do turnaje</h2>${tabs([['in', 'Přihlášení'], ['up', 'Nový účet']])}<div class="tab on" id="in">${form('/signin', 'Už mám účet', user, 'Přihlásit')}</div><div class="tab" id="up">${form('/register', 'Nový účet', user, 'Vytvořit účet')}</div>`;
  else if (!team) panel = `<h2>Sežeň si tým</h2>${tabs([['new', 'Založit tým'], ['join', 'Mám pozvánku'], ['acc', 'Účet']])}<div class="tab on" id="new">${form('/team', 'Založit tým', [['team', 'Název týmu'], mc], 'Založit tým')}</div><div class="tab" id="join">${form('/join', 'Přidat se k týmu', [['invite', 'Kód pozvánky'], mc], 'Přidat se')}</div><div class="tab" id="acc">${account}</div>`;
  else {
    const card = m => `<div class="player">${face(m)}<b>${esc(m)}</b><small>Připraven do boje</small></div>`;
    const copy = v => `<div class="copy"><code>${esc(v)}</code><button type="button" data-copy="${esc(v)}">Kopírovat</button></div>`;
    const test = msg?.startsWith('Zkouška');
    const first = test ? 'code' : 'team';
    panel = `<div class="head"><h2>${esc(team.name)}</h2><a class="go" href="/tym/${team.id}">Profil týmu</a></div>${tabs([['team', 'Tým'], ['code', 'Přístup do hry'], ['acc', 'Účet']])}
<div class="tab on" id="team"><div class="players">${team.members.map(card).join('')}${team.members.length < 2 ? `<div class="player empty">${face('?')}<b>Volné místo</b><small>Pošli spoluhráči pozvánku:</small>${copy(team.invite)}</div>` : ''}</div></div>
<div class="tab" id="code"><p>Váš stálý kód. Oba hráči ho ve hře napíšou takto a nemění se ani po novém RUNu.</p>${copy('/uh login ' + team.code)}${form('/test-login', 'Zkouška přihlášení (jde i před turnajem)', [['code', 'Přístupový kód'], ['mc', 'Jméno hráče přesně jako ve hře']], 'Vyzkoušet')}</div>
<div class="tab" id="acc">${account}<form method="post" action="/leave"><h3>Odchod z týmu</h3><label><input type="checkbox" required> opravdu chci odejít</label><button class="alt">Opustit tým</button></form></div>`;
    if (first === 'code') panel = panel.replace('data-t="team" class="on"', 'data-t="team"').replace('data-t="code"', 'data-t="code" class="on"').replace('class="tab on" id="team"', 'class="tab" id="team"').replace('class="tab" id="code"', 'class="tab on" id="code"');
  }
  return shell(`${msg ? `<div class="msg" role="status">${esc(msg)}</div>` : ''}
<section class="pane" id="zebricek"><h2>🏆 Žebříček</h2><div class="podium" id="pod"></div><table><thead><tr><th>#<th>Tým<th>Nejlepší čas<th>Bossové<th>Stav</thead><tbody id="b"><tr><td colspan="5">Načítám…</tbody></table><p id="e"></p></section>
<section class="pane${opened ? ' open' : ''}" id="ucet">${panel}</section>
<section class="pane" id="pravidla"><h2>📜 Pravidla</h2><ol>${PRAVIDLA.map(p => `<li>${esc(p)}</li>`).join('')}</ol></section>
<section class="pane" id="navod"><h2>📖 Návod</h2>${video()}<ol><li>Vytvoř si účet v záložce Můj tým.</li><li>Založ tým a pošli spoluhráči pozvánku.</li><li>Ve hře oba napište <b>/uh login kód</b>.</li><li>RUN spustíte příkazem <b>/uh start</b>.</li></ol></section>
${[['zebricek', '🏆', 'Žebříček', '11,-10,14'], ['ucet', '❤', 'Můj tým', '2,3,11'], ['pravidla', '📜', 'Pravidla', '-16,-5,11'], ['navod', '📖', 'Návod', '14,8,4']].map(([h, i, l, at]) => `<a class="mark" href="#${h}" data-at="${at}" hidden><i>${i}</i>${l}</a>`).join('')}
<aside class="promo"><h2>Máš parťáka?</h2><p>Založ tým, pozvi spoluhráče a přežijte spolu.</p><a class="go" href="#ucet">Hrát turnaj</a></aside>
<script>
async function load(){try{const r=await fetch('/api/leaderboard');if(!r.ok)throw 0;const d=await r.json();
document.getElementById('pod').innerHTML=[1,0,2].filter(i=>d[i]).map(i=>'<a class="p'+(i+1)+'" href="/tym/'+d[i].id+'">'+String(d[i].players||'?').split(', ').map(face).join('')+'<div class="step">'+(i+1)+'. '+x(d[i].name)+'<small>'+(d[i].best==null?d[i].progress+'/'+d[i].total+' bossů':t(d[i].best))+'</small></div></a>').join('');
document.getElementById('b').innerHTML=d.map((r,i)=>'<tr><td>'+(i+1)+'<td><a href="/tym/'+r.id+'">'+x(r.name)+'</a><small>'+x(r.players)+'</small><td>'+(r.best==null?'—':t(r.best))+(r.pending?'<small>čeká na ověření</small>':'')+'<td>'+r.progress+'/'+r.total+'<td>'+x(r.state)).join('')||'<tr><td colspan="5">Zatím žádný tým. Založ první!';
document.getElementById('e').textContent=''}catch{document.getElementById('e').textContent='Spojení vypadlo, zkouším znovu.'}}
load();setInterval(()=>document.hidden||load(),10000)</script>`);
}
export function shell(body) {
  return `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ultimátní Minecraft Hardcore</title>
<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box}html{background:#0d1a3a}body{margin:0;font:17px/1.4 'Pixelify Sans',monospace;color:#f4edd2;min-height:100vh}
canvas{position:fixed;inset:0;width:100%;height:100%;z-index:-2;image-rendering:pixelated}
.snow{position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(#fff 2px,transparent 3px) 0 0/130px 110px,radial-gradient(#fff 1.5px,transparent 2px) 40px 60px/90px 80px;animation:s 20s linear infinite}
@keyframes s{to{background-position:130px 1100px,-50px 860px}}@media(prefers-reduced-motion:reduce){.snow{animation:none}}
.logo{position:absolute;left:24px;top:18px;text-decoration:none;font-weight:700;font-size:clamp(24px,3.4vw,44px);line-height:.95;color:#ff5a67;text-shadow:-2px -2px #4a0d14,2px -2px #4a0d14,-2px 2px #4a0d14,3px 5px #4a0d14}
.logo small{color:#fff;font-size:.42em}
main{max-width:860px;margin:auto;padding:130px 14px 130px;display:grid;gap:18px}
section,form,.msg,.promo{background:#26240f;border:4px solid #000;box-shadow:inset 0 0 0 3px #77724a,0 6px 0 #0006;padding:18px;overflow-x:auto}
h2,h3{margin:0 0 10px;color:#fff}.panel{grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:18px}
.pane{display:none}.pane:target,.pane.open{display:block}.panel:target,.panel.open{display:grid}
label{display:block;margin-bottom:10px}input{display:block;width:100%;font:inherit;padding:7px;background:#0d0c05;color:#fff;border:3px solid #77724a}
button,.go{display:block;font:inherit;font-weight:700;color:#14300a;background:linear-gradient(#a5ec5a,#63bd2e);border:3px solid #0d2205;box-shadow:inset 0 -5px 0 #3f8a1c;padding:8px 18px;cursor:pointer;text-align:center;text-decoration:none}
button:hover,.go:hover{filter:brightness(1.12)}:focus-visible{outline:3px solid #ffd83d}
.promo{position:fixed;left:24px;bottom:24px;width:300px;background:radial-gradient(#8c2b3c,#2c0a11);box-shadow:inset 0 0 0 3px #ff5a6e}
main:has(.pane:target,.pane.open) .promo{display:none}
nav{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:6px;padding:6px;background:#000;z-index:2}
nav a{width:84px;padding:8px 2px;text-align:center;text-decoration:none;font-size:14px;color:#f4edd2;background:#26240f;border:3px solid #6d6942}
nav a:hover{border-color:#ffd83d;background:#3a3718}nav span{display:block;font-size:24px;line-height:1.1;color:#ffd166}
table{width:100%;border-collapse:collapse}td,th{padding:8px;text-align:left;border-bottom:3px solid #4d4a2b}small{display:block;color:#c5bd92}
a{color:inherit}.hp{color:#ff5a67}.boss{display:inline-block;margin:2px;padding:2px 8px;background:#4d4a2b;border:3px solid #000}.boss.done{background:#3f8a1c}
.in{display:inline-block;box-shadow:none;border:0;padding:2px;background:none}input[type=checkbox]{display:inline;width:auto}.msg{color:#ffd83d;overflow-wrap:anywhere}
.tab{display:none}.tab.on{display:block}.tab form{box-shadow:none;border:3px solid #4d4a2b;margin-bottom:12px;background:#1d1c0b}
.tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:4px solid #77724a;margin-bottom:16px}.tabs button{background:#14130a;color:#c5bd92;box-shadow:none;border:3px solid #000;border-bottom:0}.tabs button.on{background:#77724a;color:#fff}
button.alt{background:#a32626;border-color:#2a0505;box-shadow:inset 0 -5px 0 #6d1414;color:#fff}
.head{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px}.head h2{margin:0;font-size:32px}
.players,.stats,.bosses{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px}
.player,.stat,.tile{background:#1d1c0b;border:3px solid #000;box-shadow:inset 0 0 0 3px #4d4a2b;padding:16px;text-align:center}.player b{display:block;font-size:21px}.player.empty{border-style:dashed;border-color:#77724a}.player.empty .face{filter:grayscale(1);opacity:.4}
.face{width:72px;height:81px;display:block;margin:0 auto 8px}.stat b{display:block;font-size:28px;color:#ffd166;font-variant-numeric:tabular-nums}
.tile.done{background:#2c5a16;box-shadow:inset 0 0 0 3px #8fdc4c}.bar{height:12px;background:#000;border:2px solid #000;margin-top:8px}.bar i{display:block;height:100%;background:#8fdc4c}
.copy{display:flex;gap:8px;margin:10px 0}.copy code{flex:1;min-width:0;font:inherit;background:#000;padding:8px;overflow-wrap:anywhere;text-align:left}
.feed{margin-bottom:16px}.feed tr.death{background:#8c1c1c;color:#fff;font-weight:700;font-size:20px}.feed tr.boss{background:#8a6a0d;color:#fff;font-weight:700;font-size:20px}
.badge{padding:6px 14px;border:3px solid #000;background:#55532f}.badge.RUNNING{background:#3f8a1c}.badge.PAUSED{background:#a87b12}.badge.FAILED,.badge.INVALID{background:#a32626}
@media(max-width:900px){.promo{position:static;width:auto;margin-top:45vh}nav a{width:62px;font-size:11px}}.step small{color:#222}${CSS}</style>
<canvas id="w" aria-hidden="true"></canvas><div class="snow"></div>
<a class="logo" href="/"><small>Ultimátní Minecraft</small>HARDCORE<br>TURNAJ</a>
<nav aria-label="Menu"><a href="/#"><b>1</b><span>▦</span>Mapa</a><a href="/#zebricek"><b>2</b><span>🏆</span>Žebříček</a><a href="/#ucet"><b>3</b><span>❤</span>Můj tým</a><a href="/#pravidla"><b>4</b><span>📜</span>Pravidla</a><a href="/#navod"><b>5</b><span>📖</span>Návod</a></nav><div class="splash">Jeden život pro dva!</div><div class="hud"><span></span><button type="button" aria-label="Zvuk"></button></div><div class="toast" role="status"></div><main>
<script>const x=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');const t=ms=>[ms/36e5,ms/6e4%60,ms/1e3%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');${face}</script>
${body}</main><script>(${world})();(${fx})();
addEventListener('click',e=>{const b=e.target.closest('[data-t]'),c=e.target.closest('[data-copy]');
if(b){const s=b.closest('section');s.querySelectorAll('[data-t]').forEach(i=>i.classList.toggle('on',i===b));s.querySelectorAll('.tab').forEach(i=>i.classList.toggle('on',i.id===b.dataset.t))}
if(c)navigator.clipboard.writeText(c.dataset.copy).then(()=>c.textContent='Zkopírováno')})</script></html>`;
}

// Vlastní izometrický svět z kostek, kreslený na plátno.
function world() {
  const c = document.getElementById('w'), g = c.getContext('2d');
  const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  function draw() {
    const W = c.width = innerWidth, H = c.height = innerHeight, u = Math.max(7, Math.min(W / 92, H / 50));
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#070b22'); sky.addColorStop(.5, '#16224f'); sky.addColorStop(1, '#0d1a3a');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const poly = (color, p, lit) => { g.fillStyle = color; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill(); if (!lit) { g.fillStyle = '#0a1040' + '80'; g.fill(); } };
    const glow = (X, Y, w, color) => { g.shadowColor = color; g.shadowBlur = u * 1.4; g.fillStyle = color; g.fillRect(X, Y, w, w); g.shadowBlur = 0; };
    for (let i = 0; i < 160; i++) { const n = rnd(i, 3) > .9 ? 3 : 1.5; g.fillStyle = '#ffffffc0'; g.fillRect(rnd(i, 1) * W, rnd(i, 2) * H * .7, n, n); }
    glow(W * .76, H * .08, u * 4, '#f3f0d0');
    g.fillStyle = '#d5d0ac'; g.fillRect(W * .76 + u, H * .08 + u, u, u); g.fillRect(W * .76 + u * 2.4, H * .08 + u * 2.4, u * .8, u * .8);
    const cube = (x, y, z, top, side, h = 1, s = 1) => {
      const X = W / 2 + (x - y) * u, Y = H * .52 + (x + y) * u / 2 - z * u, a = u * s, d = h * u;
      poly(side, [[X - a, Y], [X, Y + a / 2], [X, Y + a / 2 + d], [X - a, Y + d]]);
      poly(side, [[X + a, Y], [X, Y + a / 2], [X, Y + a / 2 + d], [X + a, Y + d]]);
      poly('#0003', [[X + a, Y], [X, Y + a / 2], [X, Y + a / 2 + d], [X + a, Y + d]]);
      poly(top, [[X, Y - a / 2], [X + a, Y], [X, Y + a / 2], [X - a, Y]]);
    };
    const tree = (x, y, z, snowy, lights) => {
      cube(x, y, z + 1, '#6b4a2b', '#4f351f', 1, .4);
      [1.5, 1.2, .9, .6, .3].forEach((s, i) => {
        cube(x, y, z + 2 + i * .8, snowy && i > 2 ? '#f4f8ff' : '#3f7a45', '#2c5a36', .8, s);
        if (lights) { const X = W / 2 + (x - y) * u, Y = H * .52 + (x + y) * u / 2 - (z + 1.5 + i * .8) * u;
          [-.7, .5].forEach((o, k) => { glow(X + o * s * u, Y + k * u * .2, u * .3, ['#ff4d4d', '#ffd83d', '#4db8ff'][(i + k) % 3]); }); }
      });
      if (lights) glow(W / 2 + (x - y) * u - u * .35, H * .52 + (x + y) * u / 2 - (z + 7) * u, u * .7, '#fff2a0');
    };
    // [střed x, střed y, poloměr, výška, biom]
    const isles = [[-8, 8, 11, 2, 'grass'], [3, 1, 12, 2, 'snow'], [11, -10, 9, 3, 'peak'], [14, 8, 9, 1, 'sand'], [-16, -5, 5, 8, 'end']];
    const cells = [];
    for (let x = -26; x <= 26; x++) for (let y = -26; y <= 26; y++) {
      for (const [a, b, r, h, k] of isles) {
        const d = Math.hypot(x - a, y - b) + rnd(x, y) * 1.6;
        if (d < r) { cells.push([x, y, k === 'peak' ? h + Math.floor((r - d) * 1.1) : k === 'end' ? h : h + (rnd(x >> 2, y >> 2) > .6 ? 1 : 0), k, d, r]); break; }
      }
    }
    const occupied = new Set(cells.map(q => q[0] + ',' + q[1]));
    for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) if (!occupied.has(x + ',' + y) && Math.hypot(x, y) < 27) cells.push([x, y, 0, 'water']);
    cells.sort((p, q) => (p[3] === 'end') - (q[3] === 'end') || p[0] + p[1] - q[0] - q[1]);
    const look = { grass: ['#7cb342', '#8a5a36'], snow: ['#f4f8ff', '#8d98ab'], peak: ['#f4f8ff', '#7d879b'], sand: ['#ecd28e', '#c39a5c'], end: ['#e6e3a8', '#b9b67c'], water: ['#6fb7c9', '#4f8fa8'] };
    for (const [x, y, z, k, d, r] of cells) {
      if (k === 'water') { cube(x, y, -.4, rnd(x, y) > .85 ? '#8acbd9' : '#6fb7c9', '#4f8fa8', .3); continue; }
      cube(x, y, z, rnd(y, x) > .7 && k === 'grass' ? '#6fa53a' : look[k][0], look[k][1], k === 'end' ? Math.max(1, (r - d) * .8) : z + .5);
      const n = rnd(x + 9, y + 5);
      if (k === 'end') { if (d < 2) cube(x, y, z + .3, '#7a3fd0', '#3d7a6a', .3); else if (n > .88) cube(x, y, z + 5, '#4a2a55', '#35203f', 5, .7); continue; }
      if (x === 2 && y === 3) tree(x, y, z, true, true);
      else if (Math.abs(x - 2) + Math.abs(y - 3) < 4) continue;
      else if (k === 'grass' && x > -11 && x < -5 && y > 7 && y < 13) cube(x, y, z + .5, '#d9b844', '#7d8a2c', .5, .7);
      else if (k === 'sand') { if (n > .93) cube(x, y, z + 2, '#5f9e4a', '#417a34', 2, .4); }
      else if (n > (k === 'grass' ? .86 : .92) && d < r - 1) tree(x, y, z, k !== 'grass');
      else if (k === 'snow' && n < .025) { cube(x, y, z + 1.3, '#a8743f', '#8a5a36', 1.3); cube(x, y, z + 2.1, '#f4f8ff', '#a32626', .8, 1.3); glow(W / 2 + (x - y) * u - u * .7, H * .52 + (x + y) * u / 2 - (z + .7) * u, u * .45, '#ffc94d'); }
    }
    for (const [a, b, s] of [[.06, .4, 3], [.86, .16, 2.4], [.7, .82, 2], [.3, .1, 1.6]])
      for (let i = 0; i < 4; i++) { const n = u * s; g.fillStyle = '#aab6e040'; g.fillRect(a * W + i * n * .8, b * H - (i % 3) * n * .4, n * 1.6, n * .8); }
    const p = Math.max(14, u * 1.6); g.fillStyle = '#1b2244';
    for (let i = 0; i * p < Math.max(W, H); i++) for (let k = 0; k < 2; k++) {
      if (!k || rnd(i, k) > .5) { g.fillRect(i * p, k * p, p, p); g.fillRect(i * p, H - (k + 1) * p, p, p); g.fillRect(k * p, i * p, p, p); g.fillRect(W - (k + 1) * p, i * p, p, p); }
    }
  }
  draw(); addEventListener('resize', draw);
}
