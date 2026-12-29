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
<section><h2>Žebříček</h2><table><thead><tr><th>#<th>Tým<th>Nejlepší čas<th>Bossové<th>Stav</thead><tbody id="b"><tr><td colspan="5">Načítám…</tbody></table><p id="e"></p></section>
<div class="panel">${panel}</div><script>
async function load(){try{const r=await fetch('/api/leaderboard');if(!r.ok)throw 0;const d=await r.json();
document.getElementById('b').innerHTML=d.map((r,i)=>'<tr><td>'+(i+1)+'<td><a href="/tym/'+r.id+'">'+x(r.name)+'</a><small>'+x(r.players)+'</small><td>'+(r.best==null?'—':t(r.best))+(r.pending?'<small>čeká na ověření</small>':'')+'<td>'+r.progress+'/'+r.total+'<td>'+x(r.state)).join('')||'<tr><td colspan="5">Zatím žádný tým. Založ první!';
document.getElementById('e').textContent=''}catch{document.getElementById('e').textContent='Spojení vypadlo, zkouším znovu.'}}
load();setInterval(()=>document.hidden||load(),10000)</script>`);
}
export function shell(body) {
  return `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ultimátní Minecraft Hardcore</title>
<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;700&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box}body{margin:0;font:18px 'Pixelify Sans',monospace;color:#fff;min-height:100vh;background:#10204a radial-gradient(#fff 1.5px,transparent 2px) 0 0/90px 70px;animation:snow 14s linear infinite}
@keyframes snow{to{background-position:90px 700px}}@media(prefers-reduced-motion:reduce){body{animation:none}}
header{text-align:center;padding:36px 12px 46px;background:linear-gradient(transparent calc(100% - 22px),#fff 0)}
h1{margin:0;font-size:clamp(30px,6vw,58px);text-shadow:4px 4px #7a1414}
main{max-width:900px;margin:auto;padding:16px;display:grid;gap:20px}
section,form{background:#c6c6c6;color:#222;padding:14px;border:4px solid;border-color:#fff #555 #555 #fff;box-shadow:0 0 0 3px #000;overflow-x:auto}
.panel{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}h2,h3{margin:0 0 10px}
label{display:block;margin-bottom:8px}input{display:block;width:100%;font:inherit;padding:6px;background:#000;color:#fff;border:3px solid #777}
button{font:inherit;color:#fff;background:#a32626;border:4px solid;border-color:#e56b6b #5c1010 #5c1010 #e56b6b;padding:6px 16px;cursor:pointer}button:hover{background:#2e7d32;border-color:#7ccf80 #134a17 #134a17 #7ccf80}
table{width:100%;border-collapse:collapse}td,th{padding:8px;text-align:left;border-bottom:3px solid #8b8b8b}small{display:block}
.lights{height:14px;background:radial-gradient(circle,#ff4d4d 6px,transparent 7px) 0 0/80px 14px,radial-gradient(circle,#ffd83d 6px,transparent 7px) 20px 0/80px 14px,radial-gradient(circle,#4dff6a 6px,transparent 7px) 40px 0/80px 14px,radial-gradient(circle,#4db8ff 6px,transparent 7px) 60px 0/80px 14px}
footer{height:72px;margin-top:30px;background:linear-gradient(#fff 14px,#5a9e32 14px 28px,transparent 28px),repeating-conic-gradient(#7a5232 0 25%,#62402a 0 50%) 0 0/24px 24px}
a{color:inherit}.hp{color:#b00;letter-spacing:-2px}.boss{display:inline-block;margin:2px;padding:2px 8px;background:#555;color:#fff;border:3px solid #222}.boss.done{background:#2e7d32}.in{display:inline-block;box-shadow:none;border:0;padding:2px}input[type=checkbox]{display:inline;width:auto}.msg{background:#ffe27a;color:#222;padding:12px;overflow-wrap:anywhere}</style>
<header><h1><a href="/">🎄 Ultimátní Minecraft Hardcore</a></h1><p>Dva hráči, sdílené zranění, jediný život.</p><div class="lights"></div></header><main>
<script>const x=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');const t=ms=>[ms/36e5,ms/6e4%60,ms/1e3%60].map(v=>String(Math.floor(v)).padStart(2,'0')).join(':');</script>
${body}</main><footer></footer></html>`;
}
