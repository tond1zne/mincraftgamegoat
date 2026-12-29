// Nový vzhled: profil týmu a žebříček. Funkce board a prof běží v prohlížeči.
export function board() {
  const $ = i => document.getElementById(i); let data = [], only = false;
  const LIVE = ['hraje', 'pauza'];
  function draw() {
    const q = $('find').value.toLowerCase();
    const list = data.map((r, i) => ({ ...r, rank: i + 1 })).filter(r => (r.name + ' ' + r.players).toLowerCase().includes(q) && (!only || LIVE.includes(r.state)));
    const heads = r => String(r.players || '?').split(', ').map(face).join('');
    const html = list.map(r => '<a class="row r' + r.rank + '" href="/tym/' + r.id + '"><b class="rank">' + (['🥇', '🥈', '🥉'][r.rank - 1] || r.rank + '.') + '</b><span class="heads">' + heads(r) + '</span><span class="who"><strong>' + x(r.name) + '</strong><small>' + x(r.players) + '</small><span class="bar"><i style="width:' + 100 * r.progress / r.total + '%"></i></span><small>Bossové ' + r.progress + ' z ' + r.total + '</small></span><span class="res"><strong>' + (r.best == null ? 'bez času' : t(r.best)) + '</strong><span class="pill' + (LIVE.includes(r.state) ? ' live' : '') + '">' + x(r.state) + '</span>' + (r.pending ? '<small>čeká na ověření</small>' : '') + '</span></a>').join('') || '<p>' + (data.length ? 'Nic neodpovídá hledání.' : 'Zatím žádný tým. Založ první!') + '</p>';
    if ($('b').dataset.h !== html) { $('b').innerHTML = html; $('b').dataset.h = html; }
  }
  $('find').oninput = draw;
  $('only').onclick = () => { only = !only; $('only').classList.toggle('alt', only); draw(); };
  async function load() {
    try { const r = await fetch('/api/leaderboard'); if (!r.ok) throw 0; data = await r.json(); draw(); $('e').textContent = ''; }
    catch { $('e').textContent = 'Spojení vypadlo, zkouším znovu.'; }
  }
  load(); setInterval(() => document.hidden || load(), 10000);
}

export function prof(id) {
  const el = document.getElementById('p');
  const N = { RUNNING: 'Právě hrají', PAUSED: 'Pauza', OFFLINE: 'Offline', FAILED: 'Neúspěch', SUCCESS: 'Dokončeno', INVALID: 'Neplatný', NO_RUN: 'Bez RUNu' };
  const ICON = { ender_dragon: '🐉', wither: '💀', elder_guardian: '🐡', warden: '🦇' };
  let tab = 'now', filter = 'all', d, rank, last = '', got = 0, open = {};
  const nice = b => x(b.split(':').pop().replace(/_/g, ' '));
  const clock = () => d.live.activeMs + (d.status === 'RUNNING' ? Math.min(Date.now() - got, 10000) : 0);
  const chip = (k, v, l, on) => '<button type="button" data-' + k + '="' + v + '"' + (on ? ' class="on"' : '') + '>' + l + '</button>';
  const stat = (i, l, v) => '<div class="stat"><span>' + i + '</span><b>' + v + '</b>' + l + '</div>';
  function render() {
    const bosses = Object.entries(d.bosses), total = bosses.reduce((s, e) => s + e[1], 0);
    const score = k => bosses.reduce((s, [b, n]) => s + Math.min(k[b] || 0, n), 0);
    const ok = d.runs.filter(r => r.status === 'SUCCESS' && r.review === 'approved').sort((a, b) => a.ms - b.ms)[0];
    const top = Math.max(0, ...d.runs.filter(r => r.status !== 'INVALID').map(r => score(r.killed)));
    const fail = d.runs.find(r => r.status === 'FAILED'), k = d.live?.killed || {};
    const players = (d.live ? d.live.players : d.members.map(name => ({ name }))).map(p => {
      const hp = Number(p.health) || 0, extra = p.health == null ? '<small>Teď nehraje</small>' :
        '<div class="hearts" title="' + hp.toFixed(1) + ' HP">' + Array.from({ length: 10 }, (_, i) => '<i class="' + (hp >= 2 * i + 2 ? 'f' : hp > 2 * i ? 'h' : '') + '">♥</i>').join('') + '</div><span class="pill' + (p.online ? ' live' : '') + '">' + (p.online ? 'online' : 'odpojen') + '</span>' +
        (open[p.name] ? '<p>Zdraví ' + hp.toFixed(1) + '<br>Zranění ' + Number(p.damage).toFixed(1) + '<br>Vyléčeno ' + Number(p.healed).toFixed(1) + '</p>' : '<small>Klikni pro detaily</small>');
      return '<button type="button" class="player" data-p="' + x(p.name) + '">' + face(p.name) + '<b>' + x(p.name) + '</b>' + extra + '</button>';
    }).join('');
    const tiles = bosses.map(([b, n]) => {
      const have = Math.min(k[b] || 0, n), wins = d.runs.filter(r => (r.killed[b] || 0) >= n).length;
      return '<div class="tile' + (have >= n ? ' done' : '') + '"><span class="ico">' + (ICON[b.split(':')[1]] || '👹') + '</span><b>' + nice(b) + '</b><div class="bar"><i style="width:' + 100 * have / n + '%"></i></div><small>' + (d.live ? (have >= n ? 'Poražen!' : have + ' z ' + n) + ', ' : '') + 'celkem v ' + wins + ' RUNech</small></div>';
    }).join('');
    const events = (filter === 'big' ? d.big : d.events).map(e => '<li class="' + e.kind + '"><span>' + (e.kind === 'death' ? '💀' : e.kind === 'boss' ? '🏆' : '⛏') + '</span><time>' + t(e.ms) + '</time>' + x(e.text) + '</li>').join('');
    const runs = d.runs.map((r, i) => ({ ...r, no: d.runs.length - i })).filter(r => filter !== 'SUCCESS' && filter !== 'FAILED' || r.status === filter).map(r =>
      '<details data-r="' + r.no + '"' + (open['r' + r.no] ? ' open' : '') + '><summary><b>Pokus ' + r.no + '</b><span class="pill ' + r.status + '">' + (N[r.status] || x(r.status)) + '</span><span>' + t(r.ms) + '</span></summary><p>Bossové ' + score(r.killed) + ' z ' + total + (r.reason ? '<br>' + x(r.reason) : '') + (r.status === 'SUCCESS' ? '<br>' + (r.review === 'approved' ? 'Čas schválen' : 'Čeká na ověření') : '') + '</p></details>').join('');
    const pane = tab === 'now' ? (d.live ? '<div class="timer">Čas RUNu <b id="clock">' + t(clock()) + '</b></div>' : '') + '<div class="players">' + players + '</div><h3>Bossové ' + score(k) + ' z ' + total + '</h3><div class="bosses">' + tiles + '</div>'
      : tab === 'log' ? '<div class="chips">' + chip('f', 'all', 'Všechno', filter !== 'big') + chip('f', 'big', 'Hlavní momenty', filter === 'big') + '</div><ul class="feed">' + (events || '<li>Zatím žádné události.</li>') + '</ul>'
      : '<div class="chips">' + chip('f', 'all', 'Všechny', filter !== 'SUCCESS' && filter !== 'FAILED') + chip('f', 'SUCCESS', 'Dokončené', filter === 'SUCCESS') + chip('f', 'FAILED', 'Neúspěšné', filter === 'FAILED') + '</div>' + (runs || '<p>Tady zatím žádný RUN není.</p>');
    const html = '<header class="hero ' + d.status + '"><div class="heads">' + d.members.map(face).join('') + '</div><div><h2>' + x(d.name) + '</h2><p>' + d.members.map(x).join(' a ') + '</p><span class="pill' + (d.status === 'RUNNING' ? ' live' : '') + '">' + (N[d.status] || 'Online') + '</span></div></header>' + (d.lastFailed ? '<p class="note">Poslední RUN skončil neúspěchem. Další pokus může být ten vítězný!</p>' : '') +
      '<div class="stats">' + stat('🏅', 'Pořadí', rank ? rank + '.' : '?') + stat('⏱', 'Nejlepší čas', ok ? t(ok.ms) : 'zatím nic') + stat('🔥', 'Nejvyšší progres', top + ' z ' + total) + stat('🎲', 'Počet pokusů', d.runs.length) + stat('💀', 'Poslední neúspěch', fail ? t(fail.ms) : 'žádný') + '</div>' +
      '<div class="chips big">' + chip('v', 'now', 'Teď', tab === 'now') + chip('v', 'log', 'Události', tab === 'log') + chip('v', 'hist', 'Historie', tab === 'hist') + '</div>' + pane;
    const key = html.replace(/<b id="clock">[^<]*/, '');
    if (key !== last) { el.innerHTML = html; last = key; }
  }
  el.onclick = e => {
    const v = e.target.closest('[data-v]'), f = e.target.closest('[data-f]'), p = e.target.closest('[data-p]'), s = e.target.closest('summary'), face_ = e.target.closest('.face');
    if (face_) face_.animate([{ translate: '0 0' }, { translate: '0 -18px', rotate: '12deg' }, { translate: '0 0' }], 400);
    if (s) { const n = 'r' + s.parentNode.dataset.r; open[n] = !open[n]; return; }
    if (v) { tab = v.dataset.v; filter = 'all'; } else if (f) filter = f.dataset.f; else if (p) open[p.dataset.p] = !open[p.dataset.p]; else return;
    render();
  };
  async function load() {
    try {
      const r = await fetch('/api/team/' + id);
      if (r.status === 404) { el.textContent = 'Tento tým neexistuje.'; return; }
      if (!r.ok) throw 0;
      d = await r.json(); got = Date.now();
      const b = await fetch('/api/leaderboard').then(a => a.json()).catch(() => []);
      rank = b.findIndex(a => a.id == id) + 1; render();
    } catch { if (!d) el.textContent = 'Nepodařilo se načíst, zkouším znovu.'; }
  }
  load(); setInterval(() => document.hidden || load(), 5000);
  setInterval(() => { const c = document.getElementById('clock'); if (c && d?.live) c.textContent = t(clock()); }, 1000);
}

export const LOOK = `
body{font-family:Nunito,system-ui,sans-serif;font-size:17px;line-height:1.55}h2,h3,.logo,nav a,button,.go,.rank,.stat b,.timer b,.splash{font-family:'Pixelify Sans',monospace}
.snow{top:-880px;animation:snow 24s linear infinite;will-change:transform}@keyframes snow{to{transform:translateY(880px)}}
.face{position:relative;width:72px;height:72px;flex:none}.face svg,.face img{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.chips button{background:#3a3718;color:#fff;box-shadow:none}.chips button.on{background:#ffd83d;color:#241c00}.chips.big button{flex:1;font-size:20px}
#find{max-width:280px;display:inline-block;margin:0 8px 12px 0}#only{display:inline-block}
.row{display:flex;gap:14px;align-items:center;text-decoration:none;padding:14px;margin-bottom:10px;background:#1d1c0b;border:3px solid #000;box-shadow:inset 0 0 0 3px #4d4a2b;transition:translate .15s}.row:hover{translate:6px 0;background:#343217}
.r1{box-shadow:inset 0 0 0 3px #f2c94c}.r2{box-shadow:inset 0 0 0 3px #d5d9de}.r3{box-shadow:inset 0 0 0 3px #c98a52}
.rank{font-size:30px;width:46px;text-align:center}.row .face{width:46px;height:46px;margin:0}.heads{display:flex;gap:6px}.who{flex:1;min-width:0}.who strong,.res strong{display:block;font-size:20px}.res{text-align:right}
.bar{display:block}.bar i{transition:width .5s}
.pill{display:inline-block;padding:2px 12px;border-radius:20px;background:#55532f;font-weight:800;font-size:14px}.pill.live,.pill.SUCCESS,.pill.RUNNING{background:#2f8f2a}.pill.live:before{content:'● ';color:#c8ff9a}.pill.FAILED,.pill.INVALID{background:#a32626}
.hero{display:flex;flex-wrap:wrap;gap:20px;align-items:center;padding:20px;border:3px solid #000;background:linear-gradient(120deg,#3b2f7a,#1f6f78)}.hero.RUNNING{background:linear-gradient(120deg,#1f7a3a,#1f6f78)}.hero h2{font-size:38px;margin:0}.hero p{margin:0 0 8px}.hero .face{width:88px;height:88px;cursor:pointer;margin:0;border:3px solid #000}
.note{background:#5a2330;padding:10px 14px}
.stats{grid-template-columns:repeat(auto-fit,minmax(135px,1fr));margin-top:14px}.stat span{font-size:26px;display:block}.stat b{font-size:24px}
.timer{text-align:center;margin:8px 0 14px}.timer b{display:block;font-size:52px;color:#ffd83d;font-variant-numeric:tabular-nums}
button.player{width:100%;color:#fff;background:#1d1c0b;font-family:Nunito,system-ui,sans-serif}.player .face{width:96px;height:96px;margin:0 auto 8px}
.hearts i{font-style:normal;font-size:22px;color:#4a4a4a}.hearts .f{color:#ff4d5e}.hearts .h{background:linear-gradient(90deg,#ff4d5e 50%,#4a4a4a 50%);-webkit-background-clip:text;background-clip:text;color:transparent}
.ico{font-size:40px;display:block}.tile.done .ico{animation:hop 1s ease-in-out 3}@keyframes hop{50%{translate:0 -8px}}
.feed{list-style:none;padding:0}.feed li{display:flex;gap:12px;padding:8px 10px;border-bottom:2px solid #4d4a2b}.feed li.death{background:#8c1c1c}.feed li.boss{display:flex;margin:0;border:0;border-bottom:2px solid #000;background:#7a5c0d}.feed time{font-variant-numeric:tabular-nums;color:#ffd166}
details{background:#1d1c0b;border:3px solid #000;margin-bottom:8px;padding:10px 14px}summary{display:flex;gap:12px;justify-content:space-between;cursor:pointer}
.us{display:flex;flex-wrap:wrap;gap:16px}.us>div{flex:1;min-width:220px;text-align:center;padding:20px;background:#1d1c0b;border:3px solid #000}.us .face{width:160px;height:160px;margin:0 auto}.us .photo{width:160px;height:160px;object-fit:cover;border:4px solid #ffd83d;display:block;margin:0 auto}
nav a{width:82px}@media(max-width:900px){nav{gap:2px;padding:3px}nav a{width:56px;font-size:10px}}
@media(max-width:600px){.row{flex-wrap:wrap}.res{width:100%;text-align:left}}
@media(prefers-reduced-motion:reduce){.snow,.ico{animation:none!important}}`;
