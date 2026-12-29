export const CSS = `
canvas{inset:-20px!important;width:calc(100% + 40px);height:calc(100% + 40px);cursor:crosshair;z-index:-2;transition:transform .2s ease-out}
section,.tab form{background-image:repeating-conic-gradient(#ffffff08 0 25%,#00000018 0 50%);background-size:8px 8px}
.pane:target,.pane.open{animation:pop .25s steps(4)}@keyframes pop{from{transform:scale(.85);opacity:0}}
.mark{position:fixed;z-index:1;transform:translate(-50%,-100%);text-align:center;text-decoration:none;color:#fff;font-weight:700;animation:bob 2s ease-in-out infinite;text-shadow:2px 2px #000}
.mark i{display:block;width:54px;height:54px;margin:0 auto 4px;font:30px/46px monospace;font-style:normal;background:#8b8b8b;border:4px solid;border-color:#fff #444 #444 #fff;box-shadow:0 0 0 3px #000,0 0 22px #ffd83d}
.mark:hover{color:#ffd83d;animation-play-state:paused;scale:1.2}@keyframes bob{50%{margin-top:-12px}}body:has(.pane:target,.pane.open) .mark,body:has(.pane:target,.pane.open) .splash{display:none}
@media(max-width:1350px) and (min-width:901px){.promo{bottom:104px}}
.splash{position:absolute;left:150px;top:112px;rotate:-14deg;color:#ffff55;text-shadow:2px 2px #3f3f00;font-size:19px;animation:pulse .7s ease-in-out infinite alternate;pointer-events:none}@keyframes pulse{to{scale:1.12}}
nav a.on{border-color:#fff;background:#55532f}nav a{position:relative;transition:translate .1s}nav a:hover{translate:0 -8px}nav a b{position:absolute;left:3px;top:0;font-size:11px;color:#aaa}nav span{height:30px}
.hud{position:fixed;right:30px;top:26px;z-index:2;display:flex;gap:8px;align-items:center;background:#000a;padding:6px 10px}.hud button{padding:2px 10px}
.bit{position:fixed;width:8px;height:8px;pointer-events:none;z-index:5}
.toast{position:fixed;right:-360px;top:80px;width:300px;z-index:6;background:#212121;border:4px solid #555;box-shadow:0 0 0 3px #000;padding:10px 14px;transition:right .3s steps(6)}.toast.on{right:20px}.toast b{display:block;color:#ffff55}
.podium{display:flex;justify-content:center;align-items:flex-end;gap:8px;margin-bottom:18px}.podium a{flex:1;max-width:200px;text-align:center;text-decoration:none}.podium .face{width:40px;height:45px;display:inline-block;margin:2px}
.step{display:flex;flex-direction:column;justify-content:center;border:3px solid #000;background:#8b8b8b;box-shadow:inset 0 8px 0 #5a9e32;height:70px;color:#000;font-weight:700}.p1 .step{height:110px;background:#f2c94c}.p2 .step{height:88px;background:#d5d9de}.p3 .step{background:#c98a52}
tbody tr:hover,.player:hover,.tile:hover{background-color:#55532f}.player{transition:translate .15s}.player:hover{translate:0 -6px}
.video{aspect-ratio:16/9;width:100%;border:4px solid #000;background:#000;display:grid;place-items:center}
@media(max-width:900px){.splash,.hud span{display:none}.hud{top:8px;right:8px}}
@media(prefers-reduced-motion:reduce){.mark,.splash,.pane{animation:none!important}}`;

export function fx() {
  const $ = s => document.querySelector(s);
  let sound = true, mined = 0, audio;
  try { sound = localStorage.sound !== '0'; mined = +localStorage.mined || 0; } catch {}
  const save = () => { try { localStorage.sound = sound ? '1' : '0'; localStorage.mined = mined; } catch {} };
  const beep = (f, d = .08) => { if (!sound) return; audio ??= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.04, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + d); };
  const toast = (title, text) => { const el = $('.toast'); el.innerHTML = '<b>' + title + '</b>' + text; el.classList.add('on'); beep(660, .15); setTimeout(() => beep(880, .25), 120); clearTimeout(el.timer); el.timer = setTimeout(() => el.classList.remove('on'), 3200); };
  const hud = () => { $('.hud span').textContent = '⛏ Vytěženo: ' + mined; $('.hud button').textContent = sound ? '🔊' : '🔇'; };
  $('.hud button').onclick = () => { sound = !sound; save(); hud(); };
  addEventListener('click', e => {
    if (!e.target.closest('section,form,nav,a,button,.hud,.promo,.msg,header')) {
      for (let i = 0; i < 14; i++) { const p = document.createElement('i'); p.className = 'bit'; p.style.cssText = 'left:' + e.clientX + 'px;top:' + e.clientY + 'px;background:' + ['#7cb342', '#8a5a36', '#f4f8ff', '#8d98ab'][i % 4]; document.body.append(p);
        const dx = Math.random() * 120 - 60; p.animate([{ translate: '0 0' }, { translate: dx / 2 + 'px -50px' }, { translate: dx + 'px 70px', opacity: 0 }], 600).onfinish = () => p.remove(); }
      mined++; save(); hud(); beep(90 + Math.random() * 80);
      if ([10, 50, 100].includes(mined)) toast('Postup získán!', 'Vytěženo ' + mined + ' bloků');
    } else if (e.target.closest('button,a')) beep(420, .05);
  });
  addEventListener('keydown', e => { if (!e.target.closest('input') && !e.ctrlKey && !e.metaKey) document.querySelectorAll('nav a')[e.key - 1]?.click(); });
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) addEventListener('mousemove', e => $('#w').style.transform = 'translate(' + (.5 - e.clientX / innerWidth) * 24 + 'px,' + (.5 - e.clientY / innerHeight) * 24 + 'px)');
  const mark = () => document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === location.hash));
  addEventListener('hashchange', mark); mark(); hud();
  // značky nad mapou, stejná projekce jako při kreslení světa
  if (location.pathname === '/' || location.protocol === 'file:') {
    const place = () => { const u = Math.max(7, Math.min(innerWidth / 92, innerHeight / 50));
      document.querySelectorAll('.mark').forEach(m => { const [x, y, z] = m.dataset.at.split(','); m.style.left = Math.max(50, Math.min(innerWidth - 50, innerWidth / 2 + (x - y) * u)) + 'px'; m.style.top = Math.max(110, innerHeight * .52 + (+x + +y) * u / 2 - z * u) + 'px'; m.hidden = false; }); };
    place(); addEventListener('resize', place);
  }
}
