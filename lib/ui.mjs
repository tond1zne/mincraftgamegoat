export const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const form = (action, title, fields, button) => `<form method="post" action="${action}"><h3>${title}</h3>${fields.map(([n, l, t = 'text']) =>
  `<label>${l}<input name="${n}" type="${t}" required></label>`).join('')}<button>${button}</button></form>`;
const user = [['name', 'Uživatelské jméno'], ['password', 'Heslo (min. 8 znaků)', 'password']];
const mc = ['mc', 'Tvé Minecraft jméno'];

const account = `<form method="post" action="/password"><h3>Účet</h3><label>Nové heslo<input name="password" type="password" minlength="8" required></label><button>Změnit heslo</button></form><form method="post" action="/logout"><h3>Odhlášení</h3><button>Odhlásit</button></form>`;
export function page({ uid, team, msg, admin }) {
  if (admin) return shell((msg ? `<div class="msg">${esc(msg)}</div>` : '') + `<form method="post" action="/admin"><input type="hidden" name="act" value="signin"><label>Heslo správce<input name="password" type="password" required></label><button>Vstoupit</button></form>`);
  let panel = !uid ? form('/register', 'Nový účet', user, 'Vytvořit účet') + form('/signin', 'Už mám účet', user, 'Přihlásit')
    : !team ? form('/team', 'Založit tým', [['team', 'Název týmu'], mc], 'Založit tým') + form('/join', 'Přidat se k týmu', [['invite', 'Pozvánka'], mc], 'Přidat se')
    : `<form method="post" action="/code"><h3>${esc(team.name)}</h3><p>Pozvánka pro spoluhráče: <b>${esc(team.invite)}</b></p><button>Vygenerovat přístupový kód</button><p>Nový kód zruší platnost starého.</p></form><form method="post" action="/leave"><h3>Odchod z týmu</h3><label><input type="checkbox" required> opravdu chci odejít</label><button>Opustit tým</button></form>`;
  if (uid) panel += account;
  return shell(`${msg ? `<div class="msg" role="status">${esc(msg)}</div>` : ''}
<section class="pane" id="zebricek"><h2>Žebříček</h2><table><thead><tr><th>#<th>Tým<th>Nejlepší čas<th>Bossové<th>Stav</thead><tbody id="b"><tr><td colspan="5">Načítám…</tbody></table><p id="e"></p></section>
<div class="pane panel${msg ? ' open' : ''}" id="ucet">${panel}</div>
<section class="pane" id="pravidla"><h2>Pravidla</h2><p>Dva hráči porážejí všechny určené bossy v jednom RUNu. Zranění se sdílí, léčení ne. Smrt kteréhokoliv z vás RUN ukončí.</p><p>Pauza ani vypnutí serveru postup nemažou. Vyhrává nejrychlejší ověřený čas.</p><p>Ve hře: <b>/uh login kód</b>, potom <b>/uh start</b>.</p></section>
<aside class="promo"><h2>Máš parťáka?</h2><p>Založ tým, pozvi spoluhráče a přežijte spolu.</p><a class="go" href="#ucet">Hrát turnaj</a></aside>
<script>
async function load(){try{const r=await fetch('/api/leaderboard');if(!r.ok)throw 0;const d=await r.json();
document.getElementById('b').innerHTML=d.map((r,i)=>'<tr><td>'+(i+1)+'<td><a href="/tym/'+r.id+'">'+x(r.name)+'</a><small>'+x(r.players)+'</small><td>'+(r.best==null?'—':t(r.best))+(r.pending?'<small>čeká na ověření</small>':'')+'<td>'+r.progress+'/'+r.total+'<td>'+x(r.state)).join('')||'<tr><td colspan="5">Zatím žádný tým. Založ první!';
document.getElementById('e').textContent=''}catch{document.getElementById('e').textContent='Spojení vypadlo, zkouším znovu.'}}
load();setInterval(()=>document.hidden||load(),10000)</script>`);
}
export function shell(body) {
  return `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ultimátní Minecraft Hardcore</title>
<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box}html{background:#9fc9d8}body{margin:0;font:17px/1.4 'Pixelify Sans',monospace;color:#f4edd2;min-height:100vh}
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
@media(max-width:900px){.promo{position:static;width:auto;margin-top:45vh}nav a{width:66px;font-size:12px}}</style>
<canvas id="w" aria-hidden="true"></canvas><div class="snow"></div>
<a class="logo" href="/"><small>Ultimátní Minecraft</small>HARDCORE<br>TURNAJ</a>
<nav aria-label="Menu"><a href="/#"><span>▦</span>Mapa</a><a href="/#zebricek"><span>♛</span>Žebříček</a><a href="/#pravidla"><span>▤</span>Pravidla</a><a href="/#ucet"><span style="color:#ff5a67">♥</span>Můj tým</a></nav><main>
<script>const x=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');const t=ms=>[ms/36e5,ms/6e4%60,ms/1e3%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');</script>
${body}</main><script>(${world})()</script></html>`;
}

// Vlastní izometrický svět z kostek, kreslený na plátno.
function world() {
  const c = document.getElementById('w'), g = c.getContext('2d');
  const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  function draw() {
    const W = c.width = innerWidth, H = c.height = innerHeight, u = Math.max(7, Math.min(W / 92, H / 50));
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#e8d5a8'); sky.addColorStop(.3, '#a9d2df'); sky.addColorStop(1, '#4f8fa8');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const poly = (color, p) => { g.fillStyle = color; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.fill(); };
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
          [-.7, .5].forEach((o, k) => { g.fillStyle = ['#ff4d4d', '#ffd83d', '#4db8ff'][(i + k) % 3]; g.fillRect(X + o * s * u, Y + k * u * .2, u * .3, u * .3); }); }
      });
      if (lights) cube(x, y, z + 6.6, '#fff2a0', '#ffd83d', .6, .35);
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
      else if (k === 'snow' && n < .025) { cube(x, y, z + 1.3, '#a8743f', '#8a5a36', 1.3); cube(x, y, z + 2.1, '#f4f8ff', '#a32626', .8, 1.3); }
    }
    for (const [a, b, s] of [[.06, .4, 3], [.86, .16, 2.4], [.7, .82, 2], [.3, .1, 1.6]])
      for (let i = 0; i < 4; i++) { const n = u * s; g.fillStyle = '#ffffffb0'; g.fillRect(a * W + i * n * .8, b * H - (i % 3) * n * .4, n * 1.6, n * .8); }
    const p = Math.max(14, u * 1.6); g.fillStyle = '#b5a178';
    for (let i = 0; i * p < Math.max(W, H); i++) for (let k = 0; k < 2; k++) {
      if (!k || rnd(i, k) > .5) { g.fillRect(i * p, k * p, p, p); g.fillRect(i * p, H - (k + 1) * p, p, p); g.fillRect(k * p, i * p, p, p); g.fillRect(W - (k + 1) * p, i * p, p, p); }
    }
  }
  draw(); addEventListener('resize', draw);
}
