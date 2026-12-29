/* 動作確認用（お店に出すアプリには入れない）。仮のiPhoneの中で自動で画面を回り、結果を「CHK …」の形で書き出す。
   「CHK SHOT 名前」が出たら、外側の手順（.github/workflows/iphone.yml）が画面を写真に撮る */
(() => {
const say = (k, v) => console.log('CHK ' + k + ' ' + (typeof v === 'string' ? v : JSON.stringify(v)));
const wait = ms => new Promise(o => setTimeout(o, ms));
const lim = (p, ms) => Promise.race([p, wait(ms).then(() => { throw new Error('時間切れ'); })]);
const tryIt = async (k, f, ms = 15000) => { try { say(k, {ok: true, v: await lim(f(), ms)}); } catch (e) { say(k, {ok: false, e: String(e && (e.message || e.code) || e), code: e && e.code}); } };
let round = 0, shots = 0;
/* 仮のiPhoneは絵が出るのが遅いので、絵が変わるのを待ってから撮る */
const shot = async n => { await wait(12000); await new Promise(o => requestAnimationFrame(() => requestAnimationFrame(o))); shots++; say('SHOT', n); for (let i = 0; i < 300; i++) { await wait(500); try { const r = await fetch(`ok-${round}-${shots}.txt?${Date.now()}`); if ((await r.text()).trim() === 'ok') return; } catch (e) {} } say('SHOTLATE', n); };
addEventListener('error', e => say('ERROR', String(e.message)));
addEventListener('unhandledrejection', e => say('REJECT', String(e.reason && e.reason.message || e.reason)));
/* 前に開いたときの数。閉じて開き直しても残っていれば、記録も残る */
const count = () => new Promise((ok, ng) => { const r = indexedDB.open('menreki-check', 1); r.onupgradeneeded = () => r.result.createObjectStore('n'); r.onerror = () => ng(r.error);
 r.onsuccess = () => { const t = r.result.transaction('n', 'readwrite'), s = t.objectStore('n'), g = s.get('c'); let n = 0; g.onsuccess = () => { n = (g.result || 0) + 1; s.put(n, 'c'); }; t.oncomplete = () => ok(n); t.onerror = () => ng(t.error); }; });
const status = async (u, o) => (await fetch(u, o)).status;
/* 作り物の写真で、一杯の記録画面まで進める */
const photo = () => tryIt('RECORD', async () => {
 const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d');
 x.fillStyle = '#7a4a22'; x.fillRect(0, 0, 1200, 900); x.fillStyle = '#f7f2e6'; x.beginPath(); x.arc(600, 450, 330, 0, 7); x.fill(); x.fillStyle = '#9c5a22'; x.beginPath(); x.arc(600, 450, 285, 0, 7); x.fill();
 const b = await new Promise(o => c.toBlob(o, 'image/jpeg', .9)), d = new DataTransfer(); d.items.add(new File([b], 'check.jpg', {type: 'image/jpeg', lastModified: Date.now()}));
 const i = document.querySelector('#cam'); i.files = d.files; i.dispatchEvent(new Event('change')); await wait(3500);
 return {perm: await Capacitor.Plugins.Geolocation.checkPermissions().then(r => r.location, e => String(e && e.code || e)), geoDialog: document.querySelector('#dGeo').open, rec: document.querySelector('#dRec').open};
});
/* 昔の写真を探して、記録に入れるところまで（写真は check/photos.py が作ったもの） */
const $ = s => document.querySelector(s), oldT = () => $('#odH').textContent, until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms; await wait(300)) if (f()) return Date.now() - t; throw new Error('時間切れ ' + oldT()); };
const oldL = () => [...document.querySelectorAll('.ods')].map(d => ({t: d.querySelector('summary').textContent, r: [...d.querySelectorAll('.odr')].map(r => r.querySelector('.tx').innerText.replace(/\n/g, ' ') + (r.querySelector('input').checked ? ' [x]' : ''))}));
async function old() {
 const P = Capacitor.Plugins.RamenPhotos; await tryIt('OLD access', () => P.access({})); P.addListener('scan', e => { if (e.found.length || e.done === e.total) say('OLD found', e); });
 $('#oldGo').click(); await wait(1500);
 await tryIt('OLD scan', async () => { $('#dOld [data-a=go]').click(); return until(() => /見つかった|調べました/.test(oldT()), 240000); }, 250000);
 say('OLD list', oldL()); say('OLD text', $('#odB').innerText.slice(0, 200)); await wait(3000); say('OLD thumbs', [document.querySelectorAll('.odr img[src]').length, document.querySelectorAll('.odr img').length]); await shot('old-list');
 if (!/見つかった/.test(oldT())) return;
 await tryIt('OLD pick', async () => { const r = $('.ods[data-s=pick] .odr'); r.querySelector('[data-e]').click(); await wait(800); const o = $('.ods[data-s=pick] .odo'), n = [...o.querySelectorAll('.chip')].map(b => b.innerText.replace(/\n/g, ' ')); o.querySelector('.chip').click(); return {n, foot: $('#odF').innerText, toast: $('#toast').innerText}; });
 await tryIt('OLD put', async () => { $('#dOld [data-a=put]').click(); return until(() => /入れました/.test(oldT()), 90000); }, 95000);
 say('OLD done', $('#odB').innerText); await shot('old-done'); $('#dOld [data-a=map]').click(); await wait(6000); say('OLD map', {pend: $('#pend').innerText, cnt: $('#cnt').innerText}); await shot('old-map');
 await tryIt('OLD again', async () => { $('#pickPh').click(); await wait(1500); $('#dOld [data-a=go]').click(); const ms = await until(() => /見つかった|調べました/.test(oldT()), 60000); return {ms, l: oldL()}; }, 70000);
}
async function run() {
 round = await count().catch(e => { say('IDB', String(e)); return 0; });
 say('OPENED', String(round));
 say('ENV', {origin: location.origin, secure: isSecureContext, native: !!(window.Capacitor && Capacitor.isNativePlatform()), idb: !!window.indexedDB, geo: !!navigator.geolocation, share: !!navigator.share,
  shareFile: !!(navigator.canShare && navigator.canShare({files: [new File(['a'], 'a.png', {type: 'image/png'})]})), clip: !!(navigator.clipboard && navigator.clipboard.writeText), dialog: !!window.HTMLDialogElement,
  gzip: !!window.CompressionStream, lightDark: CSS.supports('color', 'light-dark(#fff,#000)'), leaflet: window.L && L.version, w: innerWidth, h: innerHeight, over: document.documentElement.scrollWidth - innerWidth});
 await wait(9000);
 if (round === 2) { await shot('reopen'); say('DONE', '2'); return; }
 if (round === 5) { await photo(); await shot('geo-explain'); document.querySelector('#dGeo [value=ok]').click(); await wait(5000); await shot('geo-prompt'); say('DONE', '5'); return; }
 if (round === 4) { document.querySelector('#oldGo').click(); await wait(3000); await shot('old-intro'); document.querySelector('#dOld [data-a=go]').click(); await wait(8000); await shot('old-ask'); say('DONE', '4'); return; }
 if (round === 3) { await old(); say('DONE', '3'); return; }
 say('FONT', {zen: document.fonts.check('16px "Zen Kaku Gothic New"'), dela: document.fonts.check('16px "Dela Gothic One"')});
 say('MAP', {tiles: document.querySelectorAll('#map .leaflet-tile-loaded').length, acct: !document.querySelector('#acct').hidden, iab: !document.querySelector('#iab').hidden});
 await shot('map');
 for (const v of ['ranking', 'stats']) { document.querySelector(`#nav [data-v=${v}]`).click(); await wait(5000); say('PAGE', {v, over: document.documentElement.scrollWidth - innerWidth}); await shot(v); }
 await Promise.all([
  tryIt('NET 地図', () => status('https://cyberjapandata.gsi.go.jp/xyz/pale/12/3637/1612.png')),
  tryIt('NET 市区町村', () => status('https://cdn.jsdelivr.net/npm/jpn-atlas@1.0.2/japan/japan.json')),
  tryIt('NET お店', () => status('https://overpass.private.coffee/api/interpreter', {method: 'POST', body: 'data=' + encodeURIComponent('[out:json][timeout:10];node(1);out;'), headers: {'Content-Type': 'application/x-www-form-urlencoded'}}), 20000),
  tryIt('NET サーバー', () => status('https://xjywnrojfosfpsimhcgu.supabase.co/auth/v1/settings', {headers: {apikey: 'sb_publishable_ZUju8apWHRky1tuRIL6LBA_G6msL8bO'}}))
 ]);
 await photo();
 for (let i = 0; i < 80 && !document.querySelector('#rCand button'); i++) await wait(500);
 say('REC', {open: document.querySelector('#dRec').open, st: document.querySelector('#rSt').textContent, cand: document.querySelectorAll('#rCand button').length, loc: document.querySelector('#rLoc').textContent, top: Math.round(document.querySelector('#dRec').getBoundingClientRect().top)});
 await shot('record');
 await tryIt('GEO', () => Capacitor.Plugins.Geolocation.getCurrentPosition({timeout: 12000}).then(p => ({lat: +p.coords.latitude.toFixed(3), lng: +p.coords.longitude.toFixed(3), acc: Math.round(p.coords.accuracy)})), 14000);
 say('DONE', '1');
}
if (document.readyState === 'complete') run(); else addEventListener('load', run);
})();
