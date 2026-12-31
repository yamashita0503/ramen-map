'use strict';
/* 麺歴（めんれき）｜食べた一杯で埋まるラーメン地図 — 端末の中だけで動くラーメン記録アプリ
   地図: 地理院タイル / お店さがし: OpenStreetMap (Overpass API) と Overture Maps の店データ (shops/) / 地名さがし: Nominatim・地理院
   市区町村の判定: jpn-atlas (国土数値情報) と地理院の市区町村コード表 */
(() => {
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* iPhoneアプリの中で動いているか。アプリの中では、共有のリンクはウェブ版のものにする */
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const APP_URL = NATIVE ? 'https://yamashita0503.github.io/ramen-map/' : location.origin + location.pathname;
/* LINEで開いたとき、外のブラウザ（Safari・Chrome）で開かせる印。ほかのブラウザでは何も起きない */
const SHARE_URL = APP_URL + '?openExternalBrowser=1';

/* ---------- 系統・見た目 ---------- */
const STY = [['醤油','#6b3416','mcne'],['塩','#e6c15c','cnr'],['味噌','#c26a24','cbn'],['豚骨','#efe3c6','ckn'],['家系','#9c5a22','scpn'],['二郎系','#4a2e18','j'],['煮干し','#857766','cnm'],['鶏白湯','#f0d49a','cnv'],['担々麺','#d43d1a','d'],['つけ麺','#2f2119','tc'],['まぜそば','#b0802e','pny'],['その他','#8a8a8a','cn']];
const SC = {}, TP = {};
STY.forEach(([n, c, t]) => { SC[n] = c; TP[n] = t; });
const col = s => SC[s] || SC['その他'];
const lite = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * 299 + (n >> 8 & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
const PREF = '北海道,青森県,岩手県,宮城県,秋田県,山形県,福島県,茨城県,栃木県,群馬県,埼玉県,千葉県,東京都,神奈川県,新潟県,富山県,石川県,福井県,山梨県,長野県,岐阜県,静岡県,愛知県,三重県,滋賀県,京都府,大阪府,兵庫県,奈良県,和歌山県,鳥取県,島根県,岡山県,広島県,山口県,徳島県,香川県,愛媛県,高知県,福岡県,佐賀県,長崎県,熊本県,大分県,宮崎県,鹿児島県,沖縄県'.split(',');
const PT = {
 c:'<circle cx="36" cy="38" r="13" fill="#b9805c"/><circle cx="36" cy="38" r="8" fill="#d8a27e"/>',
 e:'<ellipse cx="64" cy="37" rx="10" ry="8" fill="#f7f2e6"/><circle cx="64" cy="37" r="5" fill="#ee9b1e"/>',
 p:'<rect x="58" y="20" width="16" height="26" rx="1" fill="#1f2a22" transform="rotate(14 66 33)"/><rect x="64" y="24" width="16" height="26" rx="1" fill="#26332a" transform="rotate(24 72 37)"/>',
 n:'<g fill="#79b34f"><circle cx="45" cy="62" r="2.8"/><circle cx="51" cy="67" r="2.8"/><circle cx="40" cy="57" r="2.8"/><circle cx="56" cy="60" r="2.8"/><circle cx="47" cy="71" r="2.8"/></g>',
 m:'<g fill="#c99a4f"><rect x="25" y="55" width="5" height="15" rx="1" transform="rotate(-20 27 62)"/><rect x="32" y="57" width="5" height="15" rx="1" transform="rotate(-6 34 64)"/></g>',
 s:'<path d="M27 56c9-5 18 0 15 9s-13 10-18 4-4-10 3-13z" fill="#2e6b2b"/>',
 j:'<circle cx="52" cy="46" r="27" fill="#f2ecd9"/><g stroke="#d6cba8" stroke-width="1.8" fill="none"><path d="M33 40q8-6 16 0t16 0"/><path d="M30 48q9-6 18 0t18 0"/><path d="M35 56q8-5 16 0t16 0"/></g><rect x="20" y="58" width="22" height="14" rx="4" fill="#8a573a"/><rect x="58" y="64" width="18" height="12" rx="4" fill="#7a4b30"/>',
 b:'<g fill="#f2c21b"><circle cx="58" cy="60" r="2.8"/><circle cx="63" cy="64" r="2.8"/><circle cx="60" cy="68" r="2.8"/><circle cx="67" cy="58" r="2.8"/><circle cx="55" cy="66" r="2.8"/></g><rect x="60" y="28" width="12" height="12" rx="1.5" fill="#fff0a6"/>',
 k:'<g fill="#2a1d17"><path d="M58 56q6-5 11 1q-5 5-11-1z"/><path d="M52 66q6-4 10 2q-5 4-10-2z"/></g>',
 r:'<circle cx="64" cy="40" r="8" fill="#fbf7f0"/><path d="M64 40m-4 0a4 4 0 1 1 4 4a2.5 2.5 0 1 1-2.5-2.5" fill="none" stroke="#e05a8a" stroke-width="1.8"/>',
 v:'<g fill="#fffdf6" opacity=".75"><circle cx="40" cy="62" r="3"/><circle cx="60" cy="46" r="2.5"/><circle cx="66" cy="62" r="2"/></g>',
 d:'<g fill="#a5200d" opacity=".85"><circle cx="34" cy="36" r="5"/><circle cx="64" cy="64" r="4"/><circle cx="68" cy="38" r="3.5"/><circle cx="34" cy="64" r="3.5"/></g><circle cx="50" cy="50" r="11" fill="#6d3d22"/><g fill="#7a9f3a"><circle cx="46" cy="47" r="2"/><circle cx="54" cy="53" r="2"/></g>',
 t:'<g stroke="#ead28a" stroke-width="3.2" fill="none" stroke-linecap="round"><path d="M24 38q13-8 26 0t26 0"/><path d="M22 47q14-8 28 0t28 0"/><path d="M22 56q14-8 28 0t28 0"/><path d="M26 65q12-8 24 0t24 0"/></g>',
 y:'<circle cx="50" cy="52" r="9" fill="#fff6dd"/><circle cx="50" cy="52" r="6" fill="#f2a516"/>'
};
const bowl = (st, sz) => `<svg class="th" viewBox="0 0 100 100" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#161412"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="#c8161d" stroke-width="2.4" stroke-dasharray="5 3"/><circle cx="50" cy="50" r="41" fill="${col(st)}"/>${[...(TP[st] || TP['その他'])].map(k => PT[k] || '').join('')}</svg>`;
const okImg = s => typeof s === 'string' && s.length < 400000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
const th = (b, sz) => b && okImg(b.img) ? `<img class="th" src="${b.img}" alt="" width="${sz}" height="${sz}">` : bowl(b && b.style, sz);

/* 品名・店名から系統を推測（候補を出すだけ） */
const GUESS = [
 ['つけ麺', /つけ麺|つけめん|付け麺|ざる中華/],
 ['まぜそば', /まぜそば|混ぜそば|油そば|あぶらそば|汁なし/],
 ['担々麺', /担々|担担|坦々|坦坦|タンタン/],
 ['二郎系', /二郎|ジロー|豚山|ラーメン小|小ラーメン|ヤサイ|マシ/],
 ['家系', /家系|吉村家|壱系|武蔵家|杉田家|王道家|魂心家|町田商店|[^\s　家]家$/],
 ['鶏白湯', /鶏白湯|鶏パイタン|とりぱいたん/],
 ['煮干し', /煮干|にぼし|ニボ/],
 ['味噌', /味噌|みそ|ミソ/],
 ['豚骨', /豚骨|とんこつ|トンコツ|博多|長浜|久留米/],
 ['塩', /塩/],
 ['醤油', /醤油|醬油|しょうゆ|しょう油|中華そば|支那そば/]
];
const guess = t => { for (const [s, re] of GUESS) if (re.test(t || '')) return s; return ''; };

/* ---------- 小道具 ---------- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fd = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? (+m[1] !== new Date().getFullYear() ? m[1] + '/' : '') + (+m[2]) + '/' + (+m[3]) : ''; };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nm = s => String(s || '').replace(/[\s　]+/g, '').toLowerCase();
/* 店名の芯：「ラーメン」などの言葉や記号を外して比べる（例：「ラーメン 杉田家 千葉祐光店」と「杉田家千葉祐光店」は同じ）。「麵」と「麺」のような字の違いもそろえる */
const VAR = {'麵': '麺', '㐂': '喜', '髙': '高', '﨑': '崎', '嵜': '崎', '龍': '竜', '鷄': '鶏', '濱': '浜', '濵': '浜', '齋': '斎', '齊': '斎', '斉': '斎', '邊': '辺', '邉': '辺', '國': '国', '澤': '沢', '廣': '広', '榮': '栄', '壽': '寿', '萬': '万', '寶': '宝', '會': '会', '黑': '黒', '眞': '真'};
const VRE = new RegExp('[' + Object.keys(VAR).join('') + ']', 'g'), unv = s => s.replace(VRE, c => VAR[c]);
/* 字の違いを区別しないで探すための正規表現（例：「麺」→「[麺麵]」） */
const anyv = s => [...s].map(c => { const o = Object.keys(VAR).filter(k => VAR[k] === c); return o.length ? `[${c}${o.join('')}]` : c; }).join('');
const core = s => unv(nm(String(s || '').normalize('NFKC'))).replace(/ラーメン|らーめん|らあめん|らぁめん|らぁ麺|拉麺|ramen/g, '').replace(/[・･\-‐－_.,。、()（）「」『』"'!！?？&＆~〜]/g, '');
/* 入れた店名が、候補の店名と同じお店を指していそうか（例：「杉田家祐光」→「ラーメン 杉田家 千葉祐光店」） */
function nameLike(typed, cand) {
 const cq = core(typed), ck = core(cand); if (cq.length < 2 || ck.length < 2) return false;
 if (ck.includes(cq) || cq.includes(ck)) return true;
 const tk = String(cand).normalize('NFKC').split(/[\s　]+/).map(core).filter(x => x.length >= 2);
 return tk.some(t => { if (!cq.includes(t)) return false; const rest = cq.replace(t, '').replace(/店$/, ''); return !rest || (rest.length >= 2 && tk.some(u => u !== t && u.includes(rest))); });
}
const num = v => typeof v === 'number' && isFinite(v);
const inJp = (la, ln) => num(la) && num(ln) && la > 20 && la < 46.5 && ln > 122 && ln < 154.5;
const R = Math.PI / 180;
const km = (a, b) => { const h = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lng - a.lng) * R / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
/* 地図のデータの番号：OpenStreetMap は node/123、Overture Maps は ov/番号の先頭12けた */
const okOsm = v => /^(?:(?:node|way|relation)\/\d+|ov\/[0-9a-f]{12})$/.test(v || '') ? v : '';
const str = (v, n) => String(v ?? '').slice(0, n);
function fetchT(url, opt = {}, ms = 15000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(url, {...opt, signal: c.signal}).finally(() => clearTimeout(t)); }

/* ---------- 採点 ---------- */
const DEF_SC = {mode: 'items', items: [{k:'soup',n:'スープ',w:1},{k:'men',n:'麺',w:1},{k:'gu',n:'具',w:1},{k:'bal',n:'全体のバランス',w:1}]};
const PRE = [['基本',['スープ','麺','具','全体のバランス']],['二郎系向け',['スープ','麺','豚','ヤサイ','量']],['こだわり',['スープ','麺','チャーシュー','味玉','香り','コスパ']]];
const calc = ps => { let a = 0, b = 0; for (const p of ps) { a += p.w * p.v; b += p.w * 5; } return b ? Math.round(a / b * 100) : 0; };
function cfg() { const c = S.meta.sc; if (c && Array.isArray(c.items) && c.items.length) return {mode: c.mode === 'simple' ? 'simple' : 'items', items: c.items.filter(i => i && i.k).slice(0, 6).map(i => ({k: String(i.k), n: str(i.n || '項目', 12), w: [1,2,3].includes(+i.w) ? +i.w : 1}))}; return DEF_SC; }
const okParts = b => b && Array.isArray(b.parts) && b.parts.length ? b.parts : null;
const partsTxt = b => { const p = okParts(b); return p ? p.map(x => `${x.n}${x.v}`).join(' ') : ''; };
/* 値段と待ち時間は、数字を打たずにボタンで選ぶ（入れなくてもよい） */
const PRICE = ['', '〜900円', '〜1,000円', '〜1,200円', '1,200円超'], WAITL = ['', 'なし', '〜15分', '〜30分', '〜1時間', '1時間超'];
const pwTxt = b => [b.pr ? PRICE[b.pr] : '', b.wt ? (b.wt === 1 ? '待ちなし' : '待ち' + WAITL[b.wt]) : ''].filter(Boolean).join(' · ');
/* お店の値段と待ち時間：いちばん新しく入れたもの（記録は新しい順に並んでいる） */
const pwOf = s => ({pr: (s.bowls.find(b => b.pr) || {}).pr || 0, wt: (s.bowls.find(b => b.wt) || {}).wt || 0});
const scEm = b => b.pend ? '<em class="pd">未採点</em>' : `<em>${b.score | 0}<small>点</small></em>`;

/* ---------- 状態 ---------- */
const S = {shops: new Map(), bowls: new Map(), meta: {}};
const DS = [['d1','試作家','神奈川県','横浜市',35.4652,139.6196],['d2','中華そば ためし','東京都','杉並区',35.7046,139.6208],['d3','豚山盛','東京都','港区',35.6489,139.7458],['d4','味噌処 みほん','北海道','札幌市',43.0566,141.3527],['d5','煮干し 見習い','東京都','新宿区',35.6934,139.7019],['d6','塩らぁ麺 仮名','東京都','渋谷区',35.6603,139.6992],['d7','とんこつ 例示','福岡県','福岡市',33.5902,130.4207],['d8','つけ麺 下書き','東京都','豊島区',35.7293,139.7109]];
const DBW = [['d1','ラーメン並 海苔増し','家系',[5,5,4,5],'2026-12-06',1],['d1','チャーシューメン','家系',[4,5,5,4],'2026-11-15',1],['d2','特製中華そば','醤油',[5,4,4,5],'2026-12-01',1],['d3','小ラーメン ニンニク少し','二郎系',[4,5,5,3],'2026-11-28',0],['d4','札幌味噌ラーメン','味噌',[5,4,5,4],'2026-10-12',1],['d5','濃厚煮干しそば','煮干し',[4,4,3,4],'2026-11-20',0],['d6','塩らぁ麺','塩',[5,4,3,4],'2026-12-10',1],['d7','ラーメン バリカタ','豚骨',[5,5,3,4],'2026-09-30',0],['d8','濃厚つけ麺 大盛り','つけ麺',[4,5,4,3],'2026-11-05',1]];
const DPW = [[2, 3], [3, 2], [3, 2], [2, 4], [3, 3], [3, 1], [3, 2], [1, 1], [4, 3]];
const DEMO = {
 shops: new Map(DS.map(([id, name, pref, area, lat, lng]) => [id, {id, name, pref, area, lat, lng, muni: ''}])),
 bowls: new Map(DBW.map(([sid, dish, style, pv, date, v], i) => { const parts = pv.map((x, j) => ({k: DEF_SC.items[j].k, n: DEF_SC.items[j].n, w: 1, v: x})); return ['e' + i, {id: 'e' + i, sid, dish, style, score: calc(parts), parts, memo: '', date, img: '', ts: i, v, pr: DPW[i][0], wt: DPW[i][1]}]; }))
};
let ready = false, demo = false, A = [], RK = [], sel = null, fq = '', rkS = '', rkK = '', ov = null, rec = null, pickCb = null, rkEdited = false, view = null, curSec = 'map', smZ = 'me';
let selW = null, near = null, sideL = 'ate', PB = [];
const fS = new Set();
const box = $('#mapbox'), dRec = $('#dRec');

/* ---------- 保存（IndexedDB、使えなければ localStorage） ---------- */
const store = (() => {
 let idb = null; const LS = 'ramen-map.v1';
 const open = () => new Promise((ok, ng) => { const r = indexedDB.open('ramen-map', 1); r.onupgradeneeded = () => { const d = r.result; for (const s of ['shops', 'bowls', 'meta']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, {keyPath: 'id'}); }; r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); r.onblocked = () => ng(new Error('blocked')); });
 const run = (st, mode, f) => new Promise((ok, ng) => { const t = idb.transaction(st, mode); const q = f(t.objectStore(st)); t.oncomplete = () => ok(q && q.result); t.onerror = () => ng(t.error); t.onabort = () => ng(t.error); });
 const lsSave = () => { try { localStorage.setItem(LS, JSON.stringify({shops: [...S.shops.values()], bowls: [...S.bowls.values()], meta: S.meta})); } catch (e) { toast('この端末に保存できませんでした。容量が足りないかもしれません。'); } };
 return {
  async load() {
   try {
    idb = await open();
    const [sh, bw, me] = await Promise.all([run('shops', 'readonly', s => s.getAll()), run('bowls', 'readonly', s => s.getAll()), run('meta', 'readonly', s => s.get('meta'))]);
    sh.forEach(s => S.shops.set(s.id, s)); bw.forEach(b => S.bowls.set(b.id, b));
    if (me) { const {id, ...m} = me; S.meta = m; }
   } catch (e) {
    idb = null;
    try { const o = JSON.parse(localStorage.getItem(LS) || '{}'); (o.shops || []).forEach(s => S.shops.set(s.id, s)); (o.bowls || []).forEach(b => S.bowls.set(b.id, b)); S.meta = o.meta && typeof o.meta === 'object' ? o.meta : {}; } catch (_) {}
   }
  },
  async put(c, o) { if (idb) { try { await run(c, 'readwrite', s => s.put(o)); } catch (e) { toast('保存できませんでした。端末の空き容量を確かめてください。'); } } else lsSave(); },
  async del(c, id) { if (idb) { try { await run(c, 'readwrite', s => s.delete(id)); } catch (e) { toast('消せませんでした'); } } else lsSave(); },
  async meta() { if (idb) { try { await run('meta', 'readwrite', s => s.put({...S.meta, id: 'meta'})); } catch (e) { toast('設定を保存できませんでした'); } } else lsSave(); },
  async clear() { if (idb) { try { await run('shops', 'readwrite', s => s.clear()); await run('bowls', 'readwrite', s => s.clear()); } catch (e) {} } else lsSave(); }
 };
})();
/* 直した時刻（up）を付けて保存し、ログイン中ならサーバーへ送る列に入れる */
async function put(c, o) { o.up = Date.now(); S[c].set(o.id, o); render(); await store.put(c, o); mark(c, o.id, o.up); }
async function del(c, id) { S[c].delete(id); render(); await store.del(c, id); mark(c, id, -Date.now()); }
/* 端末をまたいで同期する設定：採点のしかた・行きたいリスト・保存したランキング。ほかの設定（案内を閉じたかなど）はこの端末だけ */
const SYNC_META = ['sc', 'wants', 'got'];
async function saveMeta(p) {
 const ch = SYNC_META.filter(k => k in p), t = Date.now();
 if (ch.length) p = {...p, mu: {...(S.meta.mu || {}), ...Object.fromEntries(ch.map(k => [k, t]))}};
 S.meta = {...S.meta, ...p}; await store.meta(); ch.forEach(k => mark('meta', k, t)); return true;
}

/* ---------- 市区町村の判定（jpn-atlas と同じ正積方位図法） ---------- */
const raw = (l, p) => { const cl = Math.cos(l), cp = Math.cos(p), k = Math.sqrt(2 / (1 + cp * cl)); return [k * cp * Math.sin(l), k * Math.sin(p)]; };
const C0 = raw(138.5 * R, 35.7 * R), DP = -35.7 * R, CD = Math.cos(DP), SD = Math.sin(DP);
function proj(lng, lat) { const l = (lng - 138.5) * R, p = lat * R, cp = Math.cos(p), x = Math.cos(l) * cp, y = Math.sin(l) * cp, z = Math.sin(p); const q = raw(Math.atan2(y, x * CD - z * SD), Math.asin(z * CD + x * SD)); return [2500 + 1700 * (q[0] - C0[0]), -1930 - 1700 * (q[1] - C0[1])]; }
const inPoly = (x, y, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) c = !c; } return c; };
let atlas = null, atlasP = null, names = null;
function loadAtlas() {
 if (!atlasP) atlasP = (async () => {
  const [J, tj] = await Promise.all([fetchT('https://cdn.jsdelivr.net/npm/jpn-atlas@1.0.2/japan/japan.json', {}, 30000).then(r => r.json()), import('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/+esm')]);
  const O = J.objects, f1 = v => Math.round(v * 10) / 10;
  const dOf = g => { const poly = /Polygon/.test(g.type), rs = g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : g.coordinates; return rs.map(r => 'M' + r.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + (poly ? 'Z' : '')).join(''); };
  const munis = tj.feature(J, O.municipalities).features.filter(f => f.geometry).map(f => {
   const g = f.geometry, ps = g.type === 'Polygon' ? [g.coordinates] : g.coordinates; const bb = [1e9, 1e9, -1e9, -1e9];
   for (const pl of ps) for (const [x, y] of pl[0]) { if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y; }
   return {id: String(f.id).padStart(5, '0'), ps, bb, g};
  });
  const all = [1e9, 1e9, -1e9, -1e9]; for (const m of munis) { if (m.id === '13421') continue; all[0] = Math.min(all[0], m.bb[0]); all[1] = Math.min(all[1], m.bb[1]); all[2] = Math.max(all[2], m.bb[2]); all[3] = Math.max(all[3], m.bb[3]); }
  const pad = 10, jp = [all[0] - pad, all[1] - pad, all[2] - all[0] + pad * 2, all[3] - all[1] + pad * 2];
  atlas = {land: tj.feature(J, O.country).features.map(f => dOf(f.geometry)).join(''), pref: dOf(tj.mesh(J, O.prefectures, (a, b) => a !== b)), munis, byId: new Map(munis.map(m => [m.id, m])), dOf, jp};
  return atlas;
 })().catch(e => { atlasP = null; throw e; });
 return atlasP;
}
async function loadNames() {
 if (names) return names;
 try { const c = JSON.parse(localStorage.getItem('ramen-map.muni.v1') || 'null'); if (c && c.n > 1000) return names = new Map(Object.entries(c.m)); } catch (e) {}
 const tx = await (await fetchT('https://maps.gsi.go.jp/js/muni.js', {}, 20000)).text();
 const m = {}; let n = 0;
 for (const x of tx.matchAll(/MUNI_ARRAY\["\d+"\]\s*=\s*'\d+,[^,']+,(\d+),([^']+)'/g)) { m[x[1].padStart(5, '0')] = x[2].replace(/[\s　]+/g, ''); n++; }
 if (n < 1000) throw new Error('names');
 try { localStorage.setItem('ramen-map.muni.v1', JSON.stringify({n, m})); } catch (e) {}
 return names = new Map(Object.entries(m));
}
/* 政令市は区ごとの名前しかないので、区の名前から「〇〇市」を取り出す */
function nameOf(id, nmap) {
 if (!nmap || !id) return ''; const n = nmap.get(id); if (n) return n;
 const base = +id; for (let k = base + 1; k < base + 40; k++) { const w = nmap.get(String(k).padStart(5, '0')); const m = w && /^(.+?市)/.exec(w); if (m) return m[1]; }
 return '';
}
function muniOf(lat, lng) { if (!atlas || !num(lat)) return ''; const [x, y] = proj(lng, lat); for (const m of atlas.munis) { const b = m.bb; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; for (const pl of m.ps) if (inPoly(x, y, pl)) return m.id; } return ''; }
const prefOf = code => code && code !== '-' ? PREF[+code.slice(0, 2) - 1] || '' : '';
let enriching = false;
async function enrich() {
 if (enriching) return; const need = [...S.shops.values()].filter(s => num(s.lat) && (!s.muni || (s.muni !== '-' && !s.area)));
 const wn = () => wants().some(w => num(w.lat) && !w.muni);
 if (!need.length && !wn()) return; enriching = true;
 try {
  await loadAtlas(); let nmap = null; try { nmap = await loadNames(); } catch (e) {}
  for (const s0 of need) { const s = S.shops.get(s0.id); if (!s || !num(s.lat)) continue; const id = muniOf(s.lat, s.lng); if (!id) { await put('shops', {...s, muni: '-'}); continue; } if (!nmap && s.muni === id) continue; await put('shops', {...s, muni: id, pref: prefOf(id), area: nameOf(id, nmap)}); }
  /* 行きたいお店にも都道府県と市区町村を入れる（地名が読めなかったときは、あとでもう一度） */
  if (wn()) { await saveMeta({wants: wants().map(w => { if (!num(w.lat) || w.muni) return w; const id = muniOf(w.lat, w.lng); return {...w, muni: nmap ? id || '-' : '', pref: prefOf(id), area: nameOf(id, nmap)}; })}); render(); }
 } catch (e) {} finally { enriching = false; }
}

/* ---------- 集計 ---------- */
function agg(d = demo ? DEMO : S) { const m = new Map(); for (const s of d.shops.values()) m.set(s.id, {...s, bowls: []}); for (const b of d.bowls.values()) { const s = m.get(b.sid); if (s) s.bowls.push(b); } const out = []; for (const s of m.values()) { if (!s.bowls.length) continue; s.bowls.sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.ts - a.ts); s.best = s.bowls.filter(b => !b.pend).reduce((a, b) => !a || b.score > a.score ? b : a, null) || s.bowls[0]; s.styles = new Set(s.bowls.map(b => b.style)); out.push(s); } return out; }
const where = s => [s.pref, s.area].filter(Boolean).join(' ') || (num(s.lat) ? '' : '場所未設定');
const gm = s => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([s.name, s.pref, s.area].filter(Boolean).join(' '));
const match = s => (!fS.size || [...s.styles].some(x => fS.has(x))) && (!fq || [s.name, s.pref, s.area, ...s.bowls.map(b => b.dish)].join(' ').toLowerCase().includes(fq));
const byName = n => { const k = nm(n); if (!k) return null; for (const s of S.shops.values()) if (nm(s.name) === k) return s; return null; };
const vb = b => b && b.v ? '<i class="vb">実食</i>' : '';

/* ---------- 行きたいリスト（設定と同じ場所に保存） ---------- */
const wants = () => Array.isArray(S.meta.wants) ? S.meta.wants : [];
const wantsF = () => wants().filter(w => !fq || [w.n, w.pref, w.area].join(' ').toLowerCase().includes(fq));
/* 同じお店か：地図のデータの番号、店名、または60m以内で店名の一部が同じ */
const wantHit = (w, x) => { const a = nm(w.n), b = nm(x.name); return !!(x.osm && w.osm === x.osm) || (!!a && a === b) || (!!a && !!b && num(w.lat) && num(x.lat) && km(w, x) < 0.06 && (a.includes(b) || b.includes(a))); };
const isWant = x => wants().find(w => wantHit(w, x)) || null;
const ateShop = x => [...S.shops.values()].some(s => (x.osm && s.osm === x.osm) || nm(s.name) === nm(x.name));
async function addWant(x) {
 if (isWant(x)) return; const ok = inJp(+x.lat, +x.lng);
 const w = {id: nid(), n: str(x.name, 60), lat: ok ? +x.lat : null, lng: ok ? +x.lng : null, osm: okOsm(x.osm), pref: '', area: '', muni: '', at: Date.now()};
 await saveMeta({wants: [w, ...wants()].slice(0, 300)}); render();
 toast(`「${w.n}」を行きたいリストに入れました`, () => rmWant(w.id, true)); enrich();
}
async function rmWant(id, quiet) {
 const w = wants().find(x => x.id === id); if (!w) return;
 await saveMeta({wants: wants().filter(x => x.id !== id)}); if (selW === id) selW = null; render();
 if (!quiet) toast(`「${w.n}」を行きたいリストから外しました`, async () => { await saveMeta({wants: [w, ...wants()]}); render(); });
}

function render() {
 iabUI();
 demo = ready && !S.meta.started && !S.bowls.size; A = agg(); $('#demo').hidden = !demo; $('#first').hidden = !ready || demo || !!S.meta.firstOk; bkUI(); camUI(); acctUI(); $('#oldTip').hidden = !PHO || !ready || !!S.meta.oldOk;
 const F = A.filter(match), cnt = n => A.filter(s => s.styles.has(n)).length;
 $('#chips').innerHTML = `<button class="chip" type="button" data-s="" aria-pressed="${!fS.size}">すべて</button>` + STY.map(([n, c]) => { const k = cnt(n); return `<button class="chip${k ? '' : ' z'}" type="button" data-s="${n}" aria-pressed="${fS.has(n)}" style="--c:${c}"><i></i>${n}<small>${k}</small></button>`; }).join('');
 renderPins(F);
 $('#cnt').textContent = `${F.length}軒 · ${F.reduce((n, s) => n + s.bowls.length, 0)}杯` + (fS.size || fq ? '（絞り込み中）' : '');
 $('#list').innerHTML = [...F].sort((a, b) => String(b.bowls[0].date).localeCompare(String(a.bowls[0].date))).map(s => `<li><button type="button" data-sid="${esc(s.id)}">${th(s.best, 56)}<span class="tx"><b>${esc(s.name)}${vb(s.bowls.find(b => b.v))}</b><small>${esc(s.best.dish || s.best.style)} · ${esc(s.best.style)}</small><small>${esc(where(s))}${s.bowls.length > 1 ? ' · ' + s.bowls.length + '杯' : ''}</small></span>${scEm(s.best)}</button></li>`).join('') || `<li class="empty">${A.length ? '条件に合うお店がありません。' : 'まだ記録がありません。下の「一杯を撮る」から、最初の一杯をどうぞ。'}</li>`;
 const W = wantsF();
 $$('#sideV button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.l === sideL); if (b.dataset.l === 'want') b.textContent = `行きたい ${wants().length}`; });
 $('#list').hidden = sideL !== 'ate'; $('#wlist').hidden = sideL !== 'want';
 if (sideL === 'want') $('#cnt').textContent = `行きたいお店 ${W.length}軒` + (fq ? '（絞り込み中）' : '');
 $('#wlist').innerHTML = W.map(w => `<li><button type="button" class="wn" data-w="${esc(w.id)}"><span class="wi" aria-hidden="true">★</span><span class="tx"><b>${esc(w.n)}</b><small>${esc([w.pref, w.area].filter(Boolean).join(' ') || (num(w.lat) ? '' : '場所未設定'))}</small></span></button><button type="button" class="x" data-wx="${esc(w.id)}" aria-label="${esc(w.n)}を行きたいから外す">×</button></li>`).join('') || `<li class="empty">${wants().length ? '条件に合うお店がありません。' : '行きたいお店はまだありません。地図の「このあたりのお店をさがす」や、送られてきたランキングの★から入れられます。'}</li>`;
 PB = demo ? [] : [...S.bowls.values()].filter(b => b.pend).sort((a, b) => b.ts - a.ts);
 $('#pend').hidden = !PB.length; $('#pendT').textContent = `採点していない一杯が${PB.length}杯あります。`;
 renderCard(); renderRank(); renderGot(); renderStats(); renderView();
 $('#shopDl').innerHTML = [...S.shops.values()].map(s => `<option value="${esc(s.name)}"></option>`).join('');
 $('#ovbar').hidden = !ov; if (ov) $('#ovbar').textContent = `「${ov.t}」を重ねて表示中　×`;
}

/* ---------- 地図（Leaflet + 地理院タイル） ---------- */
let map = null, pinLayer = null, ovLayer = null, meMark = null, fitted = false;
function initMap() {
 if (!window.L) { $('#mapmsg').textContent = '地図を読み込めませんでした。通信を確かめて、開き直してください。'; return; }
 map = L.map('map', {zoomControl: false, minZoom: 5, maxZoom: 18, zoomSnap: 0.5}).setView([36.4, 137.8], 5);
 map.attributionControl.setPrefix(false);
 L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {minZoom: 5, maxZoom: 18, maxNativeZoom: 18, attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a> | 店舗 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>・<a href="privacy.html#src" target="_blank" rel="noopener">Overture</a>'}).addTo(map);
 pinLayer = L.layerGroup().addTo(map); ovLayer = L.layerGroup().addTo(map);
 const lo = () => box.classList.toggle('lo', map.getZoom() < 14);
 map.on('zoomend', lo); lo();
 map.on('click', () => { if ((sel || selW) && !pickCb) { sel = null; selW = null; render(); } });
 $('#mapmsg').hidden = true;
}
const icon = (cls, txt, c, z) => L.divIcon({className: 'pinw', html: `<span class="pin ${cls}" style="--c:${c};--t:${lite(c) ? '#161412' : '#fff'}">${esc(txt)}</span>`, iconSize: [z, z], iconAnchor: [z / 2, z / 2]});
function renderPins(F) {
 if (!map) return; pinLayer.clearLayers(); ovLayer.clearLayers();
 for (const s of F) if (num(s.lat)) {
  const on = s.id === sel, z = on ? 42 : 30;
  const m = L.marker([s.lat, s.lng], {icon: icon(on ? 'on' : '', s.best.style[0], col(s.best.style), z), title: s.name, zIndexOffset: on ? 1000 : 0, riseOnHover: true});
  m.bindTooltip(esc(s.name), {permanent: true, direction: 'right', offset: [z / 2, 0], className: 'pt'});
  m.on('click', () => { sel = s.id; selW = null; near = null; render(); });
  pinLayer.addLayer(m);
 }
 if (!fS.size) for (const w of wantsF()) if (num(w.lat)) {
  const on = w.id === selW, z = on ? 40 : 28;
  const m = L.marker([w.lat, w.lng], {icon: icon(on ? 'wt on' : 'wt', '★', '#ffb703', z), title: w.n, zIndexOffset: on ? 1000 : -100, riseOnHover: true});
  m.bindTooltip(esc(w.n), {permanent: true, direction: 'right', offset: [z / 2, 0], className: 'pt'});
  m.on('click', () => { selW = w.id; sel = null; near = null; render(); });
  pinLayer.addLayer(m);
 }
 if (near) near.list.forEach((x, k) => {
  const m = L.marker([x.lat, x.lng], {icon: icon('nr', k + 1, '#ffffff', 28), title: x.name, zIndexOffset: 500});
  m.bindTooltip(esc(x.name), {permanent: true, direction: 'right', offset: [14, 0], className: 'pt'});
  m.on('click', () => isWant(x) ? toast(`「${x.name}」は行きたいリストに入っています`) : toast(x.name, () => addWant(x), '行きたいに入れる'));
  ovLayer.addLayer(m);
 });
 if (ov) for (const i of ov.i) if (num(i.lat)) {
  const m = L.marker([i.lat, i.lng], {icon: icon('ov', i.r, col(i.s), 30), title: i.n});
  m.bindTooltip(esc(`${i.r}位 ${i.n}`), {permanent: true, direction: 'right', offset: [15, 0], className: 'pt'});
  const x = {name: i.n, lat: i.lat, lng: i.lng};
  m.on('click', () => toast(`${i.r}位 ${i.n}${i.d ? '　' + i.d : ''}　${i.sc}点`, isWant(x) ? null : () => addWant(x), '行きたいに入れる'));
  ovLayer.addLayer(m);
 }
}
function fitPts(P) { if (!map) return; if (!P.length) { map.setView([36.4, 137.8], 5); return; } if (P.length === 1) { map.setView(P[0], 15); return; } map.fitBounds(L.latLngBounds(P).pad(0.15), {maxZoom: 16}); }
const ptsOf = F => F.filter(s => num(s.lat)).map(s => [s.lat, s.lng]);
function fitDense(F) { const P = F.filter(s => num(s.lat)); let best = []; for (const p of P) { const n = P.filter(q => km(p, q) < 40); if (n.length > best.length) best = n; } fitPts(ptsOf(best)); }
function centerOn(s, z) { if (!map) return; map.setView([s.lat, s.lng], Math.max(map.getZoom(), z), {animate: false}); if ((sel || selW) && !pickCb) map.panBy([0, box.clientHeight * 0.18], {animate: false}); }
/* 地図の真ん中のあたりのラーメン店を出して、行きたいリストに入れられるようにする */
$('#nearB').onclick = async () => {
 if (!map) return; const z = map.getZoom();
 if (z < 14) { toast('さがしたいあたりまで地図を拡大してから押してください'); return; }
 const c = map.getCenter(), b = $('#nearB'); b.disabled = true; b.textContent = 'さがしています…';
 try {
  const list = await osmNear({lat: c.lat, lng: c.lng}, z >= 16 ? 450 : z >= 15 ? 800 : 1200, 40);
  near = list.length ? {list} : null; sel = null; selW = null; render();
  if (!list.length) toast('このあたりにはラーメン店が見つかりませんでした');
 } catch (e) { toast('お店の検索が混み合っています。少し待ってから、もう一度押してください。'); }
 b.disabled = false; b.textContent = 'このあたりのお店をさがす';
};
$('#zin').onclick = () => map && map.zoomIn();
$('#zout').onclick = () => map && map.zoomOut();
$('#fit').onclick = () => fitPts([...ptsOf(A.filter(match)), ...(ov ? ov.i.filter(i => num(i.lat)).map(i => [i.lat, i.lng]) : [])]);
$('#loc').onclick = async () => { const b = $('#loc'); b.disabled = true; try { const h = await here(); showMe(h); map.setView([h.lat, h.lng], 16); } catch (e) { toast(geoErr(e)); } b.disabled = false; };
$('#ovbar').onclick = () => { ov = null; render(); };
function showMe(h) { if (!map) return; if (meMark) meMark.remove(); meMark = L.marker([h.lat, h.lng], {icon: L.divIcon({className: '', html: '<div class="me-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8]}), interactive: false, keyboard: false}).addTo(map); }

/* ---------- 一覧・カード ---------- */
$('#chips').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; const s = b.dataset.s; if (!s) fS.clear(); else fS.has(s) ? fS.delete(s) : fS.add(s); render(); const P = ptsOf(A.filter(match)); if (P.length) fitPts(P); };
$('#q').oninput = e => { fq = e.target.value.trim().toLowerCase(); render(); };
$('#list').onclick = e => { const b = e.target.closest('[data-sid]'); if (b) selShop(b.dataset.sid); };
$('#sideV').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { sideL = b.dataset.l; render(); } };
$('#wlist').onclick = e => {
 const x = e.target.closest('[data-wx]'); if (x) { rmWant(x.dataset.wx); return; }
 const b = e.target.closest('[data-w]'), w = b && wants().find(v => v.id === b.dataset.w); if (!w) return;
 selW = w.id; sel = null; near = null; toMap(num(w.lat) ? () => centerOn(w, 16) : null); if (!num(w.lat)) toast('このお店は場所が分かりません'); box.scrollIntoView({behavior: 'smooth', block: 'nearest'});
};
function selShop(id) { sel = id; selW = null; near = null; const s = A.find(x => x.id === id); toMap(s && num(s.lat) ? () => centerOn(s, 16) : null); box.scrollIntoView({behavior: 'smooth', block: 'nearest'}); }
function renderCard() {
 const c = $('#card'), s = sel && A.find(x => x.id === sel), w = !s && selW && wants().find(x => x.id === selW);
 if (pickCb || (!s && !w && !near)) { c.hidden = true; return; } c.hidden = false; c.classList.toggle('nc', !s && !w);
 if (w) { c.innerHTML = `<div class="ch"><div><h3>${esc(w.n)}</h3><p>行きたいお店${[w.pref, w.area].filter(Boolean).length ? ' · ' + esc([w.pref, w.area].filter(Boolean).join(' ')) : ''}</p></div><button type="button" class="x" data-a="x" aria-label="閉じる">×</button></div><p class="mut" style="margin:6px 0 8px">このお店で一杯を記録すると、自動で行きたいリストから外れます。</p><div class="row">${num(w.lat) ? `<a class="btn" href="${esc(gm({name: w.n, pref: w.pref, area: w.area}))}" target="_blank" rel="noopener">Googleマップで見る</a>` : ''}<button type="button" class="btn" data-a="wx">行きたいから外す</button></div>`; return; }
 if (!s) { c.innerHTML = `<div class="ch"><div><h3>このあたりのラーメン店</h3><p>${near.list.length >= 40 ? '近い順に40軒' : near.list.length + '軒'} · ★を押すと行きたいリストに入ります</p></div><button type="button" class="x" data-a="x" aria-label="閉じる">×</button></div><div class="bw">${near.list.map((x, i) => { const on = !!isWant(x); return `<div class="nrw"><span class="nn">${i + 1}</span><span class="tx"><b>${esc(x.name)}</b><small>${ateShop(x) ? '食べたことあり · ' : ''}地図の真ん中から${Math.round(x.d * 1000)}m</small></span><button type="button" class="wb" data-ni="${i}" aria-pressed="${on}" aria-label="${esc(x.name)}を行きたいリストに入れる">★</button></div>`; }).join('')}</div>`; return; }
 c.innerHTML = `<div class="ch"><div><h3>${esc(s.name)}</h3><p>${esc(where(s) || '場所未設定')} · ${s.bowls.length}杯 · ${s.best.pend ? '未採点' : `最高 ${s.best.score | 0}点`}</p>${rgTx(s) ? `<p class="rg">${esc(rgTx(s))}</p>` : ''}</div><button type="button" class="x" data-a="x" aria-label="閉じる">×</button></div><div class="bw">${s.bowls.map(b => `<button type="button" class="b" data-bid="${esc(b.id)}">${th(b, 52)}<span><b>${esc(b.dish || '品名なし')}${vb(b)}</b><small>${esc(b.style)} · ${fd(b.date)}${partsTxt(b) ? ' · ' + esc(partsTxt(b)) : ''}${pwTxt(b) ? ' · ' + esc(pwTxt(b)) : ''}${b.memo ? ' · ' + esc(b.memo) : ''}</small></span>${b.pend ? '<em class="pd">未採点</em>' : `<em>${b.score | 0}</em>`}</button>`).join('')}</div><div class="row">${num(s.lat) ? `<a class="btn" href="${esc(gm(s))}" target="_blank" rel="noopener">Googleマップで見る</a>` : ''}${demo ? '' : `<button type="button" class="btn" data-a="loc">${num(s.lat) ? '場所を直す' : '場所を決める'}</button>`}</div>`;
}
$('#card').onclick = e => { const t = e.target.closest('[data-a],[data-bid],[data-ni]'); if (!t) return; if (t.dataset.a === 'x') { sel = null; selW = null; near = null; render(); } else if (t.dataset.a === 'wx') rmWant(selW); else if (t.dataset.ni) { const x = near && near.list[+t.dataset.ni]; if (!x) return; const w = isWant(x); if (w) rmWant(w.id); else addWant(x); } else if (t.dataset.a === 'loc') fixLoc(sel); else if (t.dataset.bid) { if (demo) toast('見本の記録は直せません。自分の一杯を撮ると記録が始まります。'); else openEdit(t.dataset.bid); } };
/* お店のピンはいつでも直せる。実食認証の基準点は動かない（載っていないお店で100m以上動かしたときだけ、次にその場で撮った一杯で決め直す） */
function fixLoc(id) { const s = S.shops.get(id); if (!s) return; startPick(num(s.lat) ? s : null, async ll => { const n = {...s, lat: ll.lat, lng: ll.lng, muni: '', pref: '', area: ''}, cl = n.va && n.va.k === 'ev' && km(ll, n.va) > 0.1; if (cl) delete n.va; sel = id; await put('shops', n); if (cl) await recheck(n); enrich(); render(); toast(cl ? '場所を保存しました。地図のデータにないお店なので、次にお店で撮った一杯の場所が、実食認証の基準になります' : '場所を保存しました'); }); }

/* ---------- 地図で場所を選ぶ ---------- */
function startPick(ll, cb, cancel) {
 pickCb = {cb, cancel}; box.classList.add('picking'); $('#pickbar').hidden = false; $('#cross').hidden = false; $('#dock').hidden = true; $('#goQ').value = '';
 toMap(() => { if (ll && num(ll.lat)) map.setView([ll.lat, ll.lng], 17, {animate: false}); box.scrollIntoView({block: 'nearest'}); });
}
function endPick(ok) {
 const p = pickCb; if (!p) return; const c = map ? map.getCenter() : null;
 if (ok && (!c || !inJp(c.lat, c.lng))) { toast('日本の中で選んでください'); return; }
 pickCb = null; box.classList.remove('picking'); $('#pickbar').hidden = true; $('#cross').hidden = true; $('#dock').hidden = false; render();
 if (ok) p.cb({lat: c.lat, lng: c.lng}); else if (p.cancel) p.cancel();
}
$('#pickOk').onclick = () => endPick(true);
$('#pickNo').onclick = () => endPick(false);
async function geocode(q) {
 try { const r = await fetchT(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=jp&accept-language=ja&q=${encodeURIComponent(q)}`, {}, 10000); const j = await r.json(); const a = j.map(x => ({lat: +x.lat, lng: +x.lon})).filter(x => inJp(x.lat, x.lng)); if (a.length) return a[0]; } catch (e) {}
 try { const r = await fetchT('https://msearch.gsi.go.jp/address-search/AddressSearch?q=' + encodeURIComponent(q), {}, 10000); const j = await r.json(); const a = j.map(x => ({lat: x.geometry.coordinates[1], lng: x.geometry.coordinates[0]})).filter(x => inJp(x.lat, x.lng)); if (a.length) return a[0]; } catch (e) {}
 return null;
}
$('#goF').onsubmit = async e => {
 e.preventDefault(); const q = $('#goQ').value.trim(); if (!q || !map) return;
 const m = /(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/.exec(q); if (m && inJp(+m[1], +m[2])) { map.setView([+m[1], +m[2]], 17); return; }
 const b = $('#goF button'); b.disabled = true; b.textContent = '探し中…';
 const r = await geocode(q.slice(0, 60)); if (r) map.setView([r.lat, r.lng], 16); else toast('場所が見つかりませんでした。別の言い方で試してください。');
 b.disabled = false; b.textContent = '移動';
};

/* ---------- 位置とお店さがし ---------- */
/* お店の中はGPSが届きにくいので、正確な場所が取れなければ、Wi-Fiや電波からの場所で取り直す */
/* 場所を調べる窓口。アプリの中ではiPhoneの仕組みを直接使う（画面の中の仕組みだと、「localhost」という名前で、もう一度許可を聞かれる） */
const GEO = (() => {
 const P = NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation; if (!P) return navigator.geolocation;
 const er = e => ({code: /000[378]$/.test(e && e.code || '') ? 1 : /0010$/.test(e && e.code || '') ? 3 : 2, message: e && e.message || ''});
 return {
  getCurrentPosition: (ok, ng, o) => { P.getCurrentPosition(o || {}).then(ok, e => { if (ng) ng(er(e)); }); },
  watchPosition: (ok, ng, o) => Promise.resolve(P.watchPosition(o || {}, (p, e) => { if (e) { if (ng) ng(er(e)); } else if (p) ok(p); })),
  clearWatch: w => { w.then(id => P.clearWatch({id})).catch(() => {}); },
  state: () => P.checkPermissions().then(r => r.location, () => 'denied')
 };
})();
const geo1 = o => new Promise((ok, ng) => GEO.getCurrentPosition(p => ok({lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy}), ng, o));
const GEO_LOW = {enableHighAccuracy: false, timeout: 12000, maximumAge: 300000};
function here() {
 if (!GEO) return Promise.reject({code: 9});
 return geo1({enableHighAccuracy: true, timeout: 10000, maximumAge: 120000}).catch(e => e && e.code === 1 ? Promise.reject(e) : geo1(GEO_LOW));
}
/* 記録用：最初の場所はおおまかなことが多いので、数秒はかり続けて、いちばん誤差の小さいものを使う */
function hereBest(prog) {
 if (!GEO) return Promise.reject({code: 9});
 if (!GEO.watchPosition) return here();
 return new Promise((ok, ng) => {
  let best = null, wid = null, end = false, tMore = 0;
  const stop = () => { end = true; clearTimeout(tAll); clearTimeout(tMore); if (wid != null) GEO.clearWatch(wid); };
  const fin = () => { if (end) return; stop(); if (best) ok(best); else geo1(GEO_LOW).then(ok, ng); };
  const tAll = setTimeout(fin, 12000);
  wid = GEO.watchPosition(p => {
   if (end) return; const c = p.coords, x = {lat: c.latitude, lng: c.longitude, acc: c.accuracy};
   if (!best || x.acc < best.acc) { best = x; if (prog) prog(x); }
   if (best.acc <= 25) fin(); else if (!tMore) tMore = setTimeout(fin, 5000);
  }, e => { if (e && e.code === 1 && !end) { stop(); ng(e); } }, {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000});
 });
}
const accTx = x => x && num(x.acc) ? `誤差 約${x.acc < 1000 ? Math.round(x.acc) + 'm' : (x.acc / 1000).toFixed(1) + 'km'}` : '';
const locProg = tk => x => { if (rec === tk) st(`今いる場所を調べています（${accTx(x)}）`, true); };
/* 位置情報がもう許可されていれば、カメラを開いた時点で場所を調べ始めておく（撮り終わるころには分かっている） */
function warmLoc() { geoState().then(s => { if (s === 'granted') GEO.getCurrentPosition(() => {}, () => {}, {enableHighAccuracy: true, timeout: 30000, maximumAge: 0}); }); }
/* 今いる場所を初めて使う前に、何のために使うかを1画面で伝える（ブラウザの「許可しますか？」は、そのあとに出る）。
   「使わずに記録する」を選んだ人には、次からたずねない。「今いる場所で探す」を押せば、いつでも使える */
const geoState = async () => { try { return GEO && GEO.state ? await GEO.state() : (await navigator.permissions.query({name: 'geolocation'})).state; } catch (e) { return ''; } };
async function askGeo(img) {
 if (S.meta.geoOk || !GEO) return true;
 const s = await geoState(); if (s === 'granted' || s === 'denied') return true;
 if (S.meta.geoNo) return false;
 return new Promise(ok => {
  const d = $('#dGeo'); d.returnValue = ''; $('#geoPh').src = img;
  d.addEventListener('close', async () => { const v = d.returnValue; if (v === 'ok') await saveMeta({geoOk: true}); else if (v === 'no') await saveMeta({geoNo: true}); ok(v === 'ok'); }, {once: true});
  d.showModal();
 });
}
const geoErr = e => e && e.code === 1
 ? '位置情報が許可されていません。' + (/iPhone|iPad/.test(navigator.userAgent) ? '設定アプリの「プライバシーとセキュリティ」→「位置情報サービス」で、' + (NATIVE ? '「麺歴」' : '「Safariのサイト」（Chromeなら「Chrome」）') + 'を「使用中のみ」にしてください。' : 'アドレスバーの左のマークを押して、このサイトの位置情報を「許可」にしてください。スマホの位置情報もオンにしてください。') + 'お店の名前を入れれば、このままでも保存できます。場所は「地図で選ぶ」で決められます。'
 : '今いる場所が分かりませんでした。もう一度「今いる場所で探す」を押すか、お店の名前を入れてください。名前だけでも保存できます。';
/* 公開の Overpass サーバーは日によって混んだり止まったりするので、順番に試して最初に答えたものを使う */
const OVP = ['https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
function firstOk(fns, gap) {
 return new Promise((ok, ng) => {
  let left = fns.length, done = false, nx = 0, tm = 0;
  const start = () => { clearTimeout(tm); if (done || nx >= fns.length) return; const i = nx++;
   fns[i]().then(v => { if (!done) { done = true; clearTimeout(tm); ok(v); } }, () => { if (--left === 0 && !done) { done = true; ng(new Error('all')); } else start(); });
   tm = setTimeout(start, gap); };
  start();
 });
}
/* 店名は日本語を優先する。英語の名前しかなくても、ブランドの日本語名があればそれを使う（例: Ippudo → 一風堂） */
const hasJa = s => /[\u3040-\u30ff\u3400-\u9fff]/.test(s || '');
const shopOf = (e, t) => {
 let n = t['name:ja'] || t.name || '';
 if (!hasJa(n) && hasJa(t['brand:ja']) && [t.name, t['name:en'], t.brand, t['brand:en']].some(x => x && nm(x) === nm(n))) n = t['brand:ja'];
 const b = t['branch:ja'] || (hasJa(t.branch) ? t.branch : '');
 if (b && !n.includes(b)) n += ' ' + b;
 return n.trim();
};
const ovp = q => { const body = 'data=' + encodeURIComponent(q); return firstOk(OVP.map(ep => () => fetchT(ep, {method: 'POST', body, headers: {'Content-Type': 'application/x-www-form-urlencoded'}}, 20000).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { if (!j || !Array.isArray(j.elements) || (j.remark && /error/i.test(j.remark) && !j.elements.length)) throw 0; return j.elements; })), 4000); };
const osmItem = e => { const t = e.tags || {}; return {osm: e.type + '/' + e.id, name: str(shopOf(e, t), 60), lat: e.lat ?? (e.center && e.center.lat), lng: e.lon ?? (e.center && e.center.lon), cu: t.cuisine || ''}; };
const notRamen = x => (/udon|soba|sushi|pasta|italian|spaghetti/.test(x.cu) && !/ramen/.test(x.cu)) || /パスタ|スパゲッティ|洋麺|うどん|蕎麦/.test(x.name);
/* ---------- お店のデータ（shops/） ----------
   OpenStreetMap に載っていないお店を補う、Overture Maps の店データ。0.125度四方ごとのファイルで、要る所だけ読む。
   a … 近くに行くと候補に出すお店　b … 店名で探したときだけ見るお店（名前だけではラーメン店と分からない和食・中華の店）
   作り方は tools/shops/README.md、使用条件は shops/NOTICE.txt */
const SH = {ix: null, c: new Map()};
const getJ = (u, ms) => fetchT(u, {}, ms).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
const shIx = () => SH.ix || (SH.ix = getJ('shops/index.json', 8000).then(j => ({v: j.v, st: j.step, a: new Set(j.a), b: new Set(j.b)})).catch(e => { SH.ix = null; throw e; }));
function shCell(k, id, ix) {
 const u = `${k}/${id}`; if (SH.c.has(u)) return SH.c.get(u);
 const [a, b] = id.split('_').map(Number), p = getJ(`shops/${u}.json?${ix.v}`, 12000).then(L => L.map(x => ({osm: 'ov/' + x[3], name: str(x[0], 60), lat: +(a * ix.st + x[1] / 1e5).toFixed(5), lng: +(b * ix.st + x[2] / 1e5).toFixed(5), cu: ''}))).catch(e => { SH.c.delete(u); throw e; });
 SH.c.set(u, p); return p;
}
async function shopsIn(k, ll, m) {
 const ix = await shIx(), dy = m / 111000, dx = dy / Math.cos(ll.lat * R), ids = [];
 for (let a = Math.floor((ll.lat - dy) / ix.st); a <= Math.floor((ll.lat + dy) / ix.st); a++) for (let b = Math.floor((ll.lng - dx) / ix.st); b <= Math.floor((ll.lng + dx) / ix.st); b++) if (ix[k].has(`${a}_${b}`)) ids.push(`${a}_${b}`);
 const L = (await Promise.all(ids.map(i => shCell(k, i, ix)))).flat();
 return L.filter(x => Math.abs(x.lat - ll.lat) <= dy && Math.abs(x.lng - ll.lng) <= dx && km(x, ll) <= m / 1000);
}
/* 2つのデータに同じお店があるか：近くにあって、店名の芯が同じか、片方がもう片方を含む */
const sameShop = (a, b) => { const p = core(a.name), q = core(b.name), d = km(a, b); return d < .3 && (p ? p === q : nm(a.name) === nm(b.name)) || d < .15 && p.length > 1 && q.length > 1 && (p.includes(q) || q.includes(p)) && !!(p.length < q.length ? p : q).replace(GEN, ''); };
/* OpenStreetMap の返事と shops/ を合わせる。同じお店は OpenStreetMap のほうを残す。
   Overpass は混むと遅いので、shops/ にお店があれば wait ミリ秒で切り上げる */
async function bothShops(osmP, shP, wait) {
 let oe = null; const op = osmP.catch(e => { oe = e; return null; }), sh = await shP.catch(() => null);
 const os = sh && sh.length ? await Promise.race([op, new Promise(o => setTimeout(o, wait, null))]) : await op;
 if (!os && !(sh && sh.length)) throw oe || new Error('shops');
 const L = os || [], gone = goneSet();
 return [...L, ...(sh || []).filter(x => !L.some(y => sameShop(y, x)))].filter(x => !gone.has(x.osm));
}
/* 候補から外した（閉店した）お店 */
const goneSet = () => new Set((Array.isArray(S.meta.gone) ? S.meta.gone : []).map(g => g.o));
const GEN = /^(?:麺屋|麺や|麺家|麺処|麺匠|中華そば|中華蕎麦|支那そば|つけ麺|つけめん|らー麺|自家製麺|煮干し?|味噌|みそ|元祖|札幌|博多|横浜家系)+/;
/* 店名で探す：まわり5kmの地図のデータから、名前の合うお店を探す（位置がずれて違うお店に付いた記録を直すときにも使う） */
async function osmByName(ll, name) {
 const cq = core(name) || nm(name), w0 = cq.replace(/[^\p{L}\p{N}]/gu, ''), w1 = w0.replace(GEN, ''), w = w1.length >= 2 ? w1 : w0, key = w.slice(0, /^[\x00-\x7f]/.test(w) ? 3 : 2); if (key.length < 2) return [];
 const score = x => { const k = core(x.name); return !k ? 0 : k === cq ? 3 : nameLike(name, x.name) ? 2 : 0; };
 const osm = async () => {
  try {
   const q = `[out:json][timeout:20];nwr(around:5000,${ll.lat.toFixed(5)},${ll.lng.toFixed(5)})["amenity"~"^(restaurant|fast_food)$"][~"^(name|name:ja|brand|brand:ja|branch|branch:ja)$"~"${anyv(key)}",i];out center 200;`;
   return (await ovp(q)).map(osmItem);
  } catch (e) {
   const d = 0.05, r = await fetchT(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=20&accept-language=ja&countrycodes=jp&bounded=1&viewbox=${ll.lng - d},${ll.lat + d},${ll.lng + d},${ll.lat - d}&q=${encodeURIComponent(name)}`, {}, 10000);
   const j = await r.json(); if (!Array.isArray(j)) throw e;
   return j.filter(x => x.category === 'amenity').map(x => ({osm: x.osm_type + '/' + x.osm_id, name: str(x.name || '', 60), lat: +x.lat, lng: +x.lon, cu: ''}));
  }
 };
 const ok = x => x.name && num(x.lat) && !notRamen(x) && score(x), seen = new Set();
 const list = await bothShops(osm().then(L => L.filter(ok)), Promise.all([shopsIn('a', ll, 5000), shopsIn('b', ll, 5000)]).then(L => L.flat().filter(ok)), 5000);
 return list.filter(x => !seen.has(x.osm) && seen.add(x.osm))
  .map(x => ({...x, d: km(x, ll), sc: score(x)})).sort((a, b) => b.sc - a.sc || a.d - b.d).slice(0, 12);
}
async function osmNear(ll, rad = 350, lim = 8) {
 const a = `(around:${rad},${ll.lat.toFixed(5)},${ll.lng.toFixed(5)})`, am = '["amenity"~"^(restaurant|fast_food)$"]';
 const q = `[out:json][timeout:15];(nwr${a}${am}["cuisine"~"ramen",i];nwr${a}${am}["name"~"ラーメン|らーめん|らあめん|らぁ麺|拉麺|中華そば|つけ麺|まぜそば|油そば|[麺麵]"];);out center 300;`;
 const osm = async () => {
  try {
   return (await ovp(q)).map(osmItem);
  } catch (e) {
   /* 予備：Nominatim で「ラーメン」を名前に含むお店だけ探す（少なめだが止まりにくい） */
   const d = Math.max(0.0045, rad / 100000), r = await fetchT(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=20&accept-language=ja&bounded=1&viewbox=${ll.lng - d},${ll.lat + d},${ll.lng + d},${ll.lat - d}&q=${encodeURIComponent('ラーメン')}`, {}, 10000);
   const j = await r.json(); if (!Array.isArray(j)) throw e;
   const L = j.filter(x => x.category === 'amenity').map(x => ({osm: x.osm_type + '/' + x.osm_id, name: str(x.name || '', 60), lat: +x.lat, lng: +x.lon, cu: ''}));
   if (!L.length) throw e; return L;
  }
 };
 const ok = x => x.name && num(x.lat) && !notRamen(x), seen = new Set();
 return (await bothShops(osm().then(L => L.filter(ok)), shopsIn('a', ll, rad), 5000))
  .map(x => ({...x, d: km(x, ll)})).sort((a, b) => a.d - b.d)
  .filter(x => { const k = nm(x.name); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, lim);
}

/* ---------- 写真から記録 ---------- */
/* 「一杯を撮る」はカメラを開く。前に撮った写真は「写真から」で選ぶ */
$('#shoot').onclick = () => { warmLoc(); $('#cam').value = ''; $('#cam').click(); };
$('#pickPh').onclick = () => { if (PHO) { odOpen(); return; } $('#file').value = ''; $('#file').click(); };
$('#cam').onchange = () => { const f = $('#cam').files[0]; if (f) openNew(f, true); };
$('#file').onchange = () => { const f = $('#file').files[0]; if (f) openNew(f); };
function loadImg(src) { return new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ng; im.src = src; }); }
function cut(im, max, sq) { const w = im.naturalWidth, h = im.naturalHeight; let sx = 0, sy = 0, sw = w, sh = h; if (sq) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; } const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k)); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height); return c; }
function exif(buf) {
 const v = new DataView(buf); if (v.byteLength < 12) return {};
 if (v.getUint16(0) === 0xFFD8) { let o = 2; while (o + 10 < v.byteLength) { const mk = v.getUint16(o); if ((mk & 0xFF00) !== 0xFF00) break; const len = v.getUint16(o + 2); if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10); o += 2 + len; } return {}; }
 /* HEIC（iPhoneの写真の形式）：中にある「Exif」の印と、そのあとのTIFFの頭を探して読む */
 if (v.getUint32(4) !== 0x66747970) return {};
 const b = new Uint8Array(buf), n = Math.min(b.length - 10, 8e6);
 for (let i = 8; i < n; i++) if (b[i] === 0x45 && b[i + 1] === 0x78 && b[i + 2] === 0x69 && b[i + 3] === 0x66 && b[i + 4] === 0 && b[i + 5] === 0 && ((b[i + 6] === 0x49 && b[i + 7] === 0x49 && b[i + 8] === 0x2A && b[i + 9] === 0) || (b[i + 6] === 0x4D && b[i + 7] === 0x4D && b[i + 8] === 0 && b[i + 9] === 0x2A))) return tiff(v, i + 6);
 return {};
}
function tiff(v, t) {
 const le = v.getUint16(t) === 0x4949, u16 = p => v.getUint16(p, le), u32 = p => v.getUint32(p, le);
 const ifd = p => { const n = u16(t + p), r = {}; for (let i = 0; i < n; i++) { const e = t + p + 2 + i * 12; r[u16(e)] = {ty: u16(e + 2), n: u32(e + 4), o: e + 8}; } return r; };
 const val = e => { const sz = {1:1,2:1,3:2,4:4,5:8,7:1}[e.ty] || 1, p = sz * e.n > 4 ? t + u32(e.o) : e.o; if (e.ty === 2) { let s = ''; for (let i = 0; i < e.n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; } if (e.ty === 5) { const a = []; for (let i = 0; i < e.n; i++) a.push(u32(p + i * 8) / (u32(p + i * 8 + 4) || 1)); return a; } if (e.ty === 3) return u16(p); if (e.ty === 4) return u32(p); return null; };
 const out = {}, i0 = ifd(u32(t + 4)); let ds = '';
 if (i0[0x8769]) { const x = ifd(val(i0[0x8769])); if (x[0x9003]) ds = val(x[0x9003]); } if (!ds && i0[0x132]) ds = val(i0[0x132]);
 const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(ds || '');
 if (m) { out.date = `${m[1]}-${m[2]}-${m[3]}`; out.time = new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime(); }
 if (i0[0x8825]) { const g = ifd(val(i0[0x8825])); if (g[2] && g[4]) { const dm = a => a[0] + a[1] / 60 + a[2] / 3600; let la = dm(val(g[2])), ln = dm(val(g[4])); if (g[1] && val(g[1]) === 'S') la = -la; if (g[3] && val(g[3]) === 'W') ln = -ln; if (inJp(la, ln)) { out.lat = la; out.lng = ln; } } }
 return out;
}
function st(t, busy) { const p = $('#rSt'); p.textContent = t || ''; p.classList.toggle('busy', !!busy); }
const isIOS = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
async function openNew(f, cam) {
 let im, url = URL.createObjectURL(f); try { im = await loadImg(url); } catch (e) { URL.revokeObjectURL(url); toast('この写真は読み込めませんでした。JPEGかPNGの写真で試してください。'); return; }
 let ex = {}; try { ex = exif(await f.arrayBuffer()); } catch (e) {}
 /* カメラで撮った写真は、いまその場で撮ったもの。写真から選んだときは、写真の中の撮影日時が20分以内のときだけ。
    ファイルの日時は使わない（iPhoneのSafariは選んだ時刻になるため、古い写真を今撮ったと誤解してしまう） */
 const now = Date.now(), fresh = !!cam || (ex.time ? Math.abs(now - ex.time) < 20 * 60e3 : false);
 rec = {id: null, ts: null, img: cut(im, 320, true).toDataURL('image/jpeg', .72), style: '', here: null, ev: null, found: null, cand: null, cands: null, map: null, fresh, touched: new Set(), oldSid: null, mode: cfg().mode, parts: {}, v: 0, vd: null, pr: 0, wt: 0, pend: 0};
 URL.revokeObjectURL(url);
 /* rec.ev：実食認証の証拠になる「撮った場所」。写真の位置情報か、その場で撮ったときの今いる場所。あとから直せない */
 if (num(ex.lat)) { rec.here = {lat: ex.lat, lng: ex.lng, acc: 30, src: 'photo'}; rec.ev = {lat: ex.lat, lng: ex.lng, acc: 30}; }
 rec.d0 = ex.date || today(); fillRec({title: '一杯を記録', date: ex.date});
 const tk = rec;
 /* 説明は記録画面の前に出す。重ねて出すと、「戻る」やEscで両方が一度に閉じて、撮った写真が消えてしまう */
 const use = !fresh || !!rec.here || await askGeo(rec.img); if (rec !== tk) return;
 dRec.showModal();
 Promise.allSettled([loadAtlas(), loadNames()]).then(() => { if (rec === tk) locUI(); });
 if (fresh && !rec.here) {
  if (!use) { tk.noGeo = true; st('お店の名前を入れるだけで保存できます。「今いる場所で探す」を押すと、近くのお店が出て、実食認証も付けられます。'); candUI(); locUI(); return; }
  st('今いる場所を調べています', true); try { const h = await hereBest(locProg(tk)); if (rec !== tk) return; tk.here = {...h, src: 'live'}; tk.ev = {lat: h.lat, lng: h.lng, acc: h.acc}; } catch (e) { if (rec !== tk) return; tk.locErr = true; st(geoErr(e)); locUI(); return; }
 }
 /* iPhoneのSafariは、写真を選ぶと撮った場所を消して渡す（2026-12に実機で確認） */
 if (tk.here) findNear(tk); else st((NATIVE ? 'この写真には、撮った場所が入っていません。' : isIOS() ? 'iPhoneのSafariでは、写真を選ぶと撮った場所が消されるため、この写真の場所は分かりません。' : 'この写真には位置情報が入っていません（スマホのブラウザで選んだ写真は、位置情報が消されることが多いです）。') + 'お店にいるなら「今いる場所で探す」、別の日の写真なら「地図で選ぶ」を使ってください。' + (isIOS() ? '実食認証は、お店で「一杯を撮る」から撮ると付きます。' : ''));
}
/* 今いる場所の誤差が大きいほど広く探す。誤差の円の中のお店は、どれも「いるかもしれない店」として扱う */
async function findNear(tk) {
 if (rec !== tk || !tk.here) return; locUI();
 const acc = Math.min(num(tk.here.acc) ? tk.here.acc : 50, 3000), rad = Math.round(Math.max(350, Math.min(1500, acc * 1.5 + 200)));
 st(`近くのラーメン店を探しています${tk.here.src === 'live' ? `（${accTx(tk.here)}）` : ''}`, true);
 const near = x => ({...x, d: km(x, tk.here)});
 const mine = [...S.shops.values()].filter(s => num(s.lat)).map(s => near({name: s.name, lat: s.lat, lng: s.lng, osm: s.osm || '', mine: true, sid: s.id})).filter(x => x.d < rad / 1000).sort((a, b) => a.d - b.d);
 const wl = wants().filter(w => num(w.lat)).map(w => near({name: w.n, lat: w.lat, lng: w.lng, osm: w.osm || '', wsrc: !w.osm})).filter(x => x.d < rad / 1000);
 let osm = []; let failed = false;
 try { osm = await osmNear(tk.here, rad, 120); } catch (e) { failed = true; }
 if (rec !== tk) return;
 const seen = new Set(), pool = [];
 for (const x of [...mine, ...osm, ...wl]) { const k = nm(x.name); if (!k || seen.has(k) || (!x.mine && pool.some(y => y.mine && sameShop(y, x)))) continue; seen.add(k); pool.push({...x, want: !!isWant(x)}); }
 /* 誤差の円の中：行きたいリストの店 → 記録したことのある店 → 近い順。円の外は近い順 */
 const R = Math.max(0.05, Math.min(0.8, acc / 1000 + 0.03)), tier = x => x.d <= R ? (x.want ? 0 : x.mine ? 1 : 2) : 3;
 pool.sort((a, b) => tier(a) - tier(b) || a.d - b.d);
 tk.pool = pool; tk.cands = pool.slice(0, 8);
 if (!pool.length) { st(failed ? 'お店の検索が混み合っています。店名を入れれば、このまま保存できます。少し待って「今いる場所で探す」をもう一度押すこともできます。' : '近くにラーメン店が見つかりませんでした。店名を入れれば、このまま保存できます。'); candUI(); locUI(); return; }
 /* 自動で選ぶのは、まちがえにくいときだけ */
 const byD = [...pool].sort((a, b) => a.d - b.d), wIn = pool.filter(x => x.want && x.d <= R);
 let auto = -1;
 if (wIn.length === 1) auto = pool.indexOf(wIn[0]);
 else if (acc <= 60 && byD[0].d <= 0.06 && (!byD[1] || byD[1].d - byD[0].d > 0.04)) auto = pool.indexOf(byD[0]);
 const picked = auto >= 0 && !tk.touched.has('shop') && !$('#rShop').value.trim();
 if (picked) { tk.shown = pool; pickCand(auto); }
 const ac = tk.here.src === 'live' ? `（${accTx(tk.here)}）` : '';
 st(picked ? `いちばん当てはまりそうなお店を選びました${ac}。違っていたら下から選び直すか、店名を入れてください。` : `近くのお店が${pool.length}軒見つかりました${ac}。食べたお店を選んでください。下にないときは、店名を入れて「店名で探す」を押すと、まわり5kmから探します。`);
 candUI(); locUI();
}
/* 店名を入れると、探した範囲のお店から名前で絞り込む */
/* 入れた店名に結びつくお店：押した候補と名前が同じならそれ。違っても、撮った場所のすぐ近くに名前の芯が合うお店があればそれ */
function linked() {
 if (!rec) return null; const name = $('#rShop').value;
 if (rec.cand && nm(rec.cand.name) === nm(name)) return rec.cand;
 const q = core(name), pool = rec.pool; if (q.length < 2 || !pool || !pool.length || !rec.here) return null;
 const acc = Math.min(num(rec.here.acc) ? rec.here.acc : 50, 3000), lim = Math.max(0.05, Math.min(0.8, acc / 1000 + 0.03), (150 + Math.min(acc, 100)) / 1000);
 const ok = x => x.d <= lim;
 return pool.find(x => ok(x) && core(x.name) === q) || pool.find(x => ok(x) && nameLike(name, x.name)) || null;
}
function candUI() {
 const el = $('#rCand'); if (!rec) return;
 const raw = $('#rShop').value.trim(), q = nm(raw), pool = rec.pool || rec.cands || [], lk = linked(), F = rec.found;
 let list = rec.cands || [], lab = '近くのお店', more = 0;
 if (F && (F.q === q || (rec.cand && F.list.includes(rec.cand)))) { list = F.list; lab = '店名で見つけたお店'; }
 else if (q && !list.some(x => nm(x.name) === q)) { const hit = pool.filter(x => { const k = nm(x.name); return k.includes(q) || (q.length >= 2 && q.includes(k)) || nameLike(raw, x.name); }); if (lk && !hit.includes(lk)) hit.unshift(lk); if (hit.length) { list = hit.slice(0, 8); lab = '名前が合うお店'; } }
 if (list === rec.cands && rec.pool && rec.pool.length > list.length) { if (rec.all) list = rec.pool.slice(0, 60); else more = Math.min(rec.pool.length, 60) - list.length; }
 const rep = !!rec.rep && list.some(x => x.osm && !x.mine); if (rep) { list = list.filter(x => x.osm && !x.mine); lab = '閉店したお店、または、ここにないお店を押してください'; more = 0; }
 rec.shown = list; el.classList.toggle('rep', rep);
 const fb = (core(raw) || q).length >= 2 && !(F && F.q === q) && !(lk && nm(lk.name) === q) ?`<button type="button" class="lk fnd" data-find>「${esc(raw)}」を店名で探す（まわり5km）</button>` : '';
 el.innerHTML = (list.length ? `<span class="cl">${lab}</span>` + list.map((x, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="${!rep && (x === lk || q === nm(x.name))}">${rep ? '<b class="rx" aria-hidden="true">×</b>' : ''}${esc(x.name)}<small>${x.want ? '行きたい · ' : x.mine ? '記録済み · ' : ''}${x.d < 1 ? Math.round(x.d * 1000) + 'm' : x.d.toFixed(1) + 'km'}</small></button>`).join('') : '')
  + (more > 0 ? `<button type="button" class="chip mo" data-more>ほかの${more}軒も見る</button>` : '') + (rep ? '' : fb)
  + (list.some(x => x.osm && !x.mine) ? `<button type="button" class="lk rpb" data-rep>${rep ? 'やめて、候補に戻る' : syUser ? '閉店したお店を知らせる' : '閉店したお店を候補から外す'}</button>` : '')
  + (rec.bk && !rep ? `<button type="button" class="lk rpb" data-undo>「${esc(rec.bk.n)}」を候補に戻す</button>` : '');
 /* 候補に出ないお店で手が止まらないように、店名だけで保存できることを伝える */
 const nt = $('#rNm'), show = !rec.id && !lk && !rep; nt.hidden = !show;
 if (show) nt.textContent = raw ? `候補になくても、「${raw}」のまま保存できます。${shopLoc() ? '' : '場所はあとから地図で決められます。'}` : '候補にないお店も、店名を入れるだけで保存できます。';
}
/* 店名で探す：探す中心は、撮った場所 → 今いる場所 → お店のピン → 地図の真ん中 */
async function findByName() {
 const tk = rec; if (!tk) return; const name = $('#rShop').value.trim(); if ((core(name) || nm(name)).length < 2) return;
 const L0 = shopLoc(), mc = map ? map.getCenter() : null, c = tk.ev || tk.here || (L0 && {lat: L0.lat, lng: L0.lng}) || (mc && {lat: mc.lat, lng: mc.lng}); if (!c) return;
 st(`「${name}」をまわり5kmで探しています`, true);
 let list; try { list = await osmByName(c, name); } catch (e) { if (rec === tk) st('お店の検索が混み合っています。少し待ってから、もう一度「店名で探す」を押してください。'); return; }
 if (rec !== tk) return;
 tk.found = {q: nm(name), list};
 st(list.length ? `「${name}」に合うお店が${list.length}軒見つかりました（${tk.ev ? '撮った場所' : '探した場所'}からの距離）。食べたお店を押してください。` : `まわり5kmの地図のデータに「${name}」は見つかりませんでした。このまま保存すると、新しいお店として記録します。`);
 candUI(); locUI();
}
function pickCand(i) { const x = rec && rec.shown && rec.shown[i]; if (!x) return; $('#rShop').value = x.name; $('#rShopErr').hidden = true; rec.cand = x; rec.map = null; autoStyle(); candUI(); locUI(); }
$('#rCand').onclick = e => { if (e.target.closest('[data-find]')) { findByName(); return; } if (e.target.closest('[data-more]')) { rec.all = true; candUI(); return; } if (e.target.closest('[data-undo]')) { undoDrop(); return; } if (e.target.closest('[data-rep]')) { rec.rep = !rec.rep; candUI(); return; } const b = e.target.closest('[data-i]'); if (b) { if (rec.rep) dropShop(rec.shown[+b.dataset.i]); else pickCand(+b.dataset.i); } };
/* 閉店したお店を、この端末の候補から外す。記録の画面を閉じるまでは戻せる。ログイン中なら、閉じたあとでサーバーにも知らせる（r：送る人のID）。ログインしていなければ、どこにも送らない */
async function dropShop(x) {
 const tk = rec, u = syUser && syUser.id; if (!x || !x.osm) return;
 if (!await conf(u ? `「${x.name}」を、閉店した（または、ここにない）お店として候補から外し、運営者に知らせますか？店名とお店の番号をあなたのアカウントから送り、お店の一覧を直すのに使います。` : `「${x.name}」を、閉店した（または、ここにない）お店として、この端末の候補から外しますか？`, u ? '外して知らせる' : '外す')) return;
 await saveMeta({gone: [{o: x.osm, n: x.name, at: Date.now(), ...(u ? {r: u} : {})}, ...(Array.isArray(S.meta.gone) ? S.meta.gone : []).filter(g => g.o !== x.osm)].slice(0, 300)});
 if (rec !== tk) return;
 const out = L => L && L.filter(y => y.osm !== x.osm);
 tk.bk = {o: x.osm, n: x.name, pool: tk.pool, cands: tk.cands, found: tk.found};
 tk.pool = out(tk.pool); tk.cands = tk.pool ? tk.pool.slice(0, 8) : out(tk.cands); if (tk.found) tk.found = {...tk.found, list: out(tk.found.list)};
 if (tk.cand && tk.cand.osm === x.osm) { tk.cand = null; $('#rShop').value = ''; }
 tk.rep = false; st(`「${x.name}」を、この端末の候補から外しました。${u ? 'お知らせは、この画面を閉じたあとに送ります。' : ''}`); candUI(); locUI();
}
/* 閉店のお知らせを送る。送れなかったら残しておいて、次に同期したときにもう一度。サーバーが受け取らない内容（上限をこえたなど）は、あきらめて印を外す */
let goneBusy = false;
async function sendGone() {
 if (goneBusy || pickCb || !sb || !syUser) return; goneBusy = true;
 const all = () => Array.isArray(S.meta.gone) ? S.meta.gone : [];
 try {
  for (;;) {
   const g = all().find(g => g.r && syUser && g.r === syUser.id && !(rec && rec.bk && rec.bk.o === g.o)); if (!g) break;
   const {error} = await sb.rpc('report_shop', {p_id: g.o, p_name: g.n}); if (error && !/^(P0001|23514)$/.test(error.code || '')) break;
   await saveMeta({gone: all().map(x => { if (x.o !== g.o) return x; const y = {...x}; delete y.r; return y; })});
  }
 } catch (e) {} finally { goneBusy = false; }
}
async function undoDrop() {
 const tk = rec, k = tk && tk.bk; if (!k) return;
 await saveMeta({gone: (S.meta.gone || []).filter(g => g.o !== k.o)}); if (rec !== tk) return;
 tk.pool = k.pool; tk.cands = k.cands; tk.found = k.found; tk.bk = null; st(`「${k.n}」を候補に戻しました。`); candUI(); locUI();
}
function autoStyle() { if (!rec || rec.touched.has('style')) return; const g = guess($('#rDish').value) || guess($('#rShop').value); if (g && g !== rec.style) { rec.style = g; styUI(); $('#rGuess').textContent = '品名や店名から推測しました'; } }
function fillRec(o) { $('#rShopErr').hidden = true; $('#rT').textContent = o.title; $('#rShop').value = o.shop || ''; $('#rDish').value = o.dish || ''; $('#rSc').value = o.score || 80; $('#rScV').textContent = $('#rSc').value; $('#rDate').value = o.date || today(); $('#rMemo').value = o.memo || ''; $('#rDel').hidden = !o.del; $('#rGuess').textContent = ''; st(''); styUI(); candUI(); locUI(); scUI(); pwUI(); $('#rLater').hidden = !!rec.id; }
function pwUI() {
 if (!rec) return;
 $('#rPr').innerHTML = '<span class="cl">値段</span>' + PRICE.slice(1).map((t, i) => `<button type="button" class="chip" data-p="${i + 1}" aria-pressed="${rec.pr === i + 1}">${t}</button>`).join('');
 $('#rWt').innerHTML = '<span class="cl">待ち時間</span>' + WAITL.slice(1).map((t, i) => `<button type="button" class="chip" data-w="${i + 1}" aria-pressed="${rec.wt === i + 1}">${t}</button>`).join('');
}
$('#rPr').onclick = e => { const b = e.target.closest('[data-p]'); if (!b || !rec) return; const v = +b.dataset.p; rec.pr = rec.pr === v ? 0 : v; pwUI(); };
$('#rWt').onclick = e => { const b = e.target.closest('[data-w]'); if (!b || !rec) return; const v = +b.dataset.w; rec.wt = rec.wt === v ? 0 : v; pwUI(); };
$('#rLater').onclick = () => save(true);
$('#rDate').addEventListener('change', () => { if (rec) locUI(); });
function shopLoc() {
 if (!rec) return null; const name = $('#rShop').value;
 if (rec.map) return {...rec.map, src: 'map'};
 const c = linked(); if (c) return {lat: c.lat, lng: c.lng, src: c.mine ? 'mine' : c.wsrc ? 'want' : 'osm', name: c.name};
 const s = curShop(name); if (s && num(s.lat)) return {lat: s.lat, lng: s.lng, src: 'mine'};
 if (rec.here) return {lat: rec.here.lat, lng: rec.here.lng, src: rec.here.src};
 return null;
}
/* 入れた店名のお店：直している記録のお店と同じ名前ならそれ（同じ名前の別の支店に移らないように） */
const curShop = name => { const o = rec && rec.oldSid && S.shops.get(rec.oldSid); return o && nm(o.name) === nm(name) ? o : byName(name); };
const isOv = v => /^ov\//.test(v || '');
/* 保存先のお店。同じ名前でも、別の支店（地図のデータで別のお店・300m以上離れたお店）にはまとめない */
function target() {
 const name = $('#rShop').value.trim(), lc = rec.map ? null : linked(), osm = lc && lc.osm || '';
 let old = (lc && lc.sid && S.shops.get(lc.sid)) || (osm && [...S.shops.values()].find(s => s.osm === osm)) || null;
 if (!old) { const bn = curShop(name); if (bn && (!osm || ((!bn.osm || isOv(bn.osm) !== isOv(osm)) && (!num(bn.lat) || km(bn, lc) < 0.3)))) old = bn; }
 return {name, lc, osm, old};
}
/* 実食認証で比べる場所（お店の基準点）。地図のピンとは別で、手で動かせない
   ・地図のデータ（OpenStreetMap・Overture Maps）にあるお店：そのお店の場所
   ・載っていないお店：最初にその場で撮った一杯の場所（誤差100m以内、ピンから100m以内のときだけ） */
const vaOf = s => s ? (s.va || (s.osm && num(s.lat) ? {lat: s.lat, lng: s.lng, k: 'osm'} : null)) : null;
const thr = e => 150 + Math.min(e.acc || 0, 100);
function anchor(L0, t) {
 if (!L0) return null;
 if (L0.src === 'osm' && t.lc && t.osm) return {lat: t.lc.lat, lng: t.lc.lng, k: 'osm'};
 const va = vaOf(t.old), moved = rec.map && va && va.k === 'ev' && km(rec.map, va) > 0.1;
 if (va && !moved) return va;
 const e = rec.old ? null : rec.ev; if (!e || (e.acc || 0) > 100 || km(e, L0) > 0.1) return null;
 return {lat: e.lat, lng: e.lng, k: 'ev'};
}
const dateOk = () => !rec.d0 || $('#rDate').value === rec.d0;
function verified() { if (!rec || !rec.ev || rec.old || !dateOk()) return null; const A = anchor(shopLoc(), target()); if (!A) return null; const d = km(rec.ev, A) * 1000; return d <= thr(rec.ev) ? Math.round(d) : null; }
function locUI() {
 if (!rec) return; const L0 = shopLoc();
 const t = L0 ? {map: '地図で選んだ場所', osm: '地図のデータにあるお店の場所', mine: '記録済みのお店の場所', want: '行きたいリストのお店の場所', live: '今いる場所', photo: '写真の位置情報'}[L0.src] : 'まだ決まっていません';
 const id = L0 && atlas ? muniOf(L0.lat, L0.lng) : '', w = id ? [prefOf(id), nameOf(id, names)].filter(Boolean).join(' ') : '';
 const ln = L0 && L0.name && nm(L0.name) !== nm($('#rShop').value) ? `（${L0.name}）` : '';
 $('#rLoc').textContent = (w ? w + ' · ' : '') + t + ln; $('#rPick').textContent = L0 ? '地図で直す' : '地図で選ぶ';
 const v = verified(), p = $('#rVer'), why = noVer(L0);
 /* 撮った場所を残していない前の記録：お店と日付を変えなければ、付いている印はそのまま */
 const legacy = rec.id && rec.v && !rec.ev, keep = legacy && dateOk() && (target().old || {}).id === rec.oldSid;
 if (v != null) { const t = target(), A = anchor(L0, t); p.hidden = false; p.className = 'ver'; p.textContent = A && A.k === 'ev' && !vaOf(t.old) ? '実食認証：お店で撮った写真です（地図のデータにないお店なので、この場所をお店の基準にします）' : `実食認証：お店から約${v}mの場所で撮った写真です`; }
 else if (legacy) { p.hidden = false; p.className = keep ? 'ver' : 'ver no'; p.textContent = keep ? '実食認証ずみの記録です' : !dateOk() ? '日付を変えると、実食認証が外れます（撮った日の記録にだけ付きます）' : 'お店を変えると、実食認証が外れます'; }
 else if (why) { p.hidden = false; p.className = 'ver no'; p.textContent = '実食認証なし：' + why; }
 else p.hidden = true;
}
/* 実食認証が付かない理由を、そのつど具体的に出す */
function noVer(L0) {
 const e = rec.ev;
 if (rec.old) return '昔の写真から入れた記録です（昔の写真用の印は準備中です）';
 if (!e) return rec.id ? '' : rec.locErr ? '今いる場所が分からなかったため' : rec.noGeo ? '今いる場所を使っていないため（お店にいるなら「今いる場所で探す」で付けられます）' : rec.fresh ? '' : rec.here ? '前に撮った写真のため（お店で「一杯を撮る」で撮ると付きます）' : '写真に撮った場所が入っていないため（その場で「一杯を撮る」で撮ると付きます）';
 if (!dateOk()) return '日付を撮った日から変えています';
 if (!L0 || !$('#rShop').value.trim()) return '';
 const A = anchor(L0, target());
 if (A) return `撮った場所とお店が約${Math.round(km(e, A) * 1000)}m離れています`;
 const hint = rec.pool && rec.pool.length && !['osm', 'mine'].includes(L0.src) ? '。下の候補に食べたお店があれば押してください' : '';
 if ((e.acc || 0) > 100) return `撮ったときの位置の誤差が大きいため（${accTx(e)}）${hint}`;
 return `撮った場所と、お店の場所（地図のピン）が約${Math.round(km(e, L0) * 1000)}m離れています${hint}`;
}
$('#rHere').onclick = async () => { const tk = rec; if (!tk) return; st('今いる場所を調べています', true); try { const h = await hereBest(locProg(tk)); if (rec !== tk) return; tk.here = {...h, src: 'live'}; if (!tk.id && tk.fresh && !tk.ev) tk.ev = {lat: h.lat, lng: h.lng, acc: h.acc}; tk.locErr = tk.noGeo = false; tk.map = null; if (!S.meta.geoOk) saveMeta({geoOk: true, geoNo: false}); findNear(tk); } catch (e) { if (rec === tk) st(geoErr(e)); } };
const curParts = () => cfg().items.filter(i => rec.parts[i.k]).map(i => ({k: i.k, n: i.n, w: i.w, v: rec.parts[i.k]}));
function scUI() {
 if (!rec) return; const c = cfg(), it = rec.mode === 'items';
 $$('#rMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === rec.mode)); $('#rSc').hidden = it; $('#rItems').hidden = !it;
 if (it) { $('#rItems').innerHTML = c.items.map(i => { const v = rec.parts[i.k] || 0; return `<div class="it"><span>${esc(i.n)}${i.w > 1 ? ` <small>×${i.w}</small>` : ''}</span><div class="stars" data-k="${esc(i.k)}">${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}"${n - .5 === v ? ' class="hf"' : ''} aria-pressed="${n - .5 <= v}" aria-label="${esc(i.n)} ★${n}">★</button>`).join('')}</div></div>`; }).join('') + '<p class="sth">★の左半分を押すと、0.5きざみで付けられます</p>'; const ps = curParts(); $('#rScV').textContent = ps.length ? calc(ps) : '—'; }
 else $('#rScV').textContent = $('#rSc').value;
}
$('#rMode').onclick = e => { const b = e.target.closest('[data-m]'); if (!b || !rec) return; if (b.dataset.m === 'simple' && rec.mode === 'items') { const ps = curParts(); if (ps.length) $('#rSc').value = calc(ps); } rec.mode = b.dataset.m; scUI(); };
$('#rItems').onclick = e => {
 const b = e.target.closest('[data-v]'); if (!b || !rec) return; const k = b.parentElement.dataset.k, n = +b.dataset.v, r = b.getBoundingClientRect();
 const v = e.detail > 0 && e.clientX < r.left + r.width / 2 ? n - .5 : n; /* 左半分を押したら0.5（キーボードでは1きざみ） */
 rec.parts[k] = rec.parts[k] === v ? 0 : v; scUI();
};
$('#rCfg').onclick = () => openCfg();
function styUI() { $('#rSty').innerHTML = STY.map(([n, c]) => `<button type="button" class="chip" data-s="${n}" aria-pressed="${rec.style === n}" style="--c:${c}"><i></i>${n}</button>`).join(''); $('#rPh').innerHTML = okImg(rec.img) ? `<img src="${rec.img}" alt="">` : bowl(rec.style, 112); }
$('#rSty').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; rec.style = b.dataset.s; rec.touched.add('style'); $('#rGuess').textContent = ''; styUI(); };
$('#rShop').oninput = () => { $('#rShopErr').hidden = true; rec.touched.add('shop'); autoStyle(); candUI(); locUI(); };
$('#rDish').oninput = () => { rec.touched.add('dish'); autoStyle(); };
$('#rSc').oninput = e => { $('#rScV').textContent = e.target.value; };
$('#rX').onclick = $('#rNo').onclick = () => { dRec.close(); rec = null; };
dRec.addEventListener('cancel', () => { rec = null; });
dRec.addEventListener('close', () => { sendGone(); });
$('#rPick').onclick = () => { const r = rec, L0 = shopLoc(); dRec.close(); startPick(L0, p => { rec = r; r.map = p; dRec.showModal(); locUI(); }, () => { rec = r; dRec.showModal(); }); };
$('#fRec').onsubmit = e => { e.preventDefault(); save(); };
/* 入力欄で改行を押しても保存しない（キーボードを閉じるだけ） */
$('#fRec').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
function openEdit(id) { const b = S.bowls.get(id); if (!b) return; const s = S.shops.get(b.sid), ps = okParts(b); rec = {id: b.id, ts: b.ts, img: b.img, style: b.style, here: null, ev: b.ev ? {...b.ev} : null, found: null, cand: null, cands: null, map: null, fresh: false, touched: new Set(['shop', 'dish', 'style']), oldSid: b.sid, mode: ps ? 'items' : b.pend ? cfg().mode : 'simple', parts: ps ? Object.fromEntries(ps.map(p => [p.k, p.v])) : {}, v: b.v || 0, vd: b.vd ?? null, pr: b.pr || 0, wt: b.wt || 0, old: b.old ? 1 : 0, pend: b.pend ? 1 : 0, d0: b.ev && b.ev.d || b.date}; fillRec({title: b.pend ? '採点する' : '記録を直す', shop: s ? s.name : '', dish: b.dish, score: b.pend ? 80 : b.score, date: b.date, memo: b.memo, del: true}); dRec.showModal(); }
$('#pendGo').onclick = () => { if (PB[0]) openEdit(PB[0].id); };
async function save(later) {
 const r = rec; if (!r) return; const name = $('#rShop').value.trim(); if (!name) { $('#rShopErr').hidden = false; $('#rShop').scrollIntoView({block: 'center', behavior: 'smooth'}); return; }
 let score = +$('#rSc').value || 80, parts = [], pend = 0;
 if (later) { score = 0; pend = 1; }
 else if (r.mode === 'items') { parts = curParts(); if (parts.length) score = calc(parts); else if (r.pend) { score = 0; pend = 1; } else { toast('どれか1つの項目に★をつけてください。あとで採点するなら、上の「採点はあとで」を押してください'); return; } }
 const L0 = shopLoc(), t = target(), A = anchor(L0, t), v = verified(), {osm, old} = t;
 const s = old ? {...old} : {id: nid(), name, lat: null, lng: null, pref: '', area: '', muni: '', osm: '', ts: Date.now()}; const was = JSON.stringify(s);
 if (L0 && (L0.src === 'map' || !num(s.lat) || (L0.src === 'osm' && !s.osm)) && (s.lat !== L0.lat || s.lng !== L0.lng)) Object.assign(s, {lat: L0.lat, lng: L0.lng, muni: '', pref: '', area: ''});
 if (osm && !s.osm) s.osm = osm;
 /* 実食認証の基準点：決まればしまう。載っていないお店のピンを100m以上動かしたら、次にその場で撮った一杯で決め直す */
 const va0 = JSON.stringify(vaOf(old) || null);
 if (A) s.va = {lat: A.lat, lng: A.lng, k: A.k}; else if (r.map && s.va && s.va.k === 'ev' && km(r.map, s.va) > 0.1) delete s.va;
 const vaNew = JSON.stringify(vaOf(s) || null) !== va0;
 const b0date = $('#rDate').value || today();
 /* 撮った場所と日は、記録の中にしまって直せないようにする（あとでお店を直したときに、認証を計算し直すため） */
 const ev = r.ev ? {lat: +r.ev.lat.toFixed(5), lng: +r.ev.lng.toFixed(5), acc: Math.round(r.ev.acc || 0), d: r.ev.d || r.d0} : null;
 const keepOld = !r.ev && r.v && b0date === r.d0 && (!r.oldSid || s.id === r.oldSid);
 const b = {id: r.id || nid(), sid: s.id, dish: $('#rDish').value.trim().slice(0, 60), style: r.style || 'その他', score, parts, memo: $('#rMemo').value.trim().slice(0, 200), date: $('#rDate').value || today(), img: r.img || '', ts: r.ts || Date.now(), v: v != null || keepOld ? 1 : 0, vd: v != null ? v : keepOld ? r.vd ?? null : null, pend, pr: r.pr || 0, wt: r.wt || 0, ...(r.old ? {old: 1} : {}), ...(ev ? {ev} : {})};
 dRec.close(); rec = null; const g0 = gains();
 if (!S.meta.started) { await saveMeta({started: true}); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
 if (!old || JSON.stringify(s) !== was) await put('shops', s);
 await put('bowls', b);
 const up = vaNew ? await recheck(s, b.id) : 0;
 if (r.oldSid && r.oldSid !== s.id && ![...S.bowls.values()].some(x => x.sid === r.oldSid)) await del('shops', r.oldSid);
 const ws = wants(), keep = ws.filter(w => !wantHit(w, s)); if (keep.length < ws.length) await saveMeta({wants: keep});
 sel = s.id; selW = null; near = null; sideL = 'ate'; fq = ''; $('#q').value = ''; fS.clear(); toMap(num(s.lat) ? () => centerOn(s, 16) : null);
 const g1 = gains(), nw = [...g1].filter(([k]) => !g0.has(k)).map(([, t]) => t);
 const sA = agg(S).find(x => x.id === s.id), vn = !r.id && sA && sA.bowls.filter(x => x.date === b.date).length === 1 ? visits(sA) : 0;
 const tg = [vn >= 2 ? `${vn}回目` : '', b.v && (!r.id || !r.v) ? '実食認証つき' : '', r.id && r.v && !b.v ? '実食認証は外れました' : ''].filter(Boolean).join('・');
 let m = num(s.lat) ? `「${s.name}」を${pend ? '保存しました。採点はあとでどうぞ' : '記録しました'}${tg ? `（${tg}）` : ''}` : `「${s.name}」を記録しました${tg ? `（${tg}）` : ''}。場所はお店のカードから決められます`;
 if (up) m += `。前の記録${up}杯にも実食認証がつきました`;
 if (keep.length < ws.length) m += '。行きたいリストから外しました';
 if (nw.length) m += '　' + nw.join('　');
 toast(m); render(); enrich();
}
/* お店の基準点が変わったら、撮った場所が残っている記録の実食認証を計算し直す。新しく付いた杯数を返す */
async function recheck(s, skip) {
 const va = vaOf(s); let up = 0;
 for (const x of [...S.bowls.values()]) {
  if (x.sid !== s.id || !x.ev || x.old || x.id === skip) continue;
  const d = va ? km(x.ev, va) * 1000 : Infinity, ok = !!va && x.date === x.ev.d && d <= thr(x.ev), nv = ok ? 1 : 0, nd = ok ? Math.round(d) : null;
  if ((x.v || 0) !== nv || (x.vd ?? null) !== nd) { if (nv && !x.v) up++; await put('bowls', {...x, v: nv, vd: nd}); }
 }
 return up;
}
$('#rDel').onclick = async () => {
 const id = rec && rec.id; if (!id) return; if (!await conf('この一杯の記録を消しますか？')) return; const b = S.bowls.get(id); if (!b) return; const s = S.shops.get(b.sid); dRec.close(); rec = null;
 await del('bowls', id); const gone = ![...S.bowls.values()].some(x => x.sid === b.sid); if (gone) await del('shops', b.sid);
 toast('消しました', async () => { if (gone && s) await put('shops', s); await put('bowls', b); });
};

/* ---------- 昔のラーメン写真を取り込む（iPhoneアプリだけ） ----------
   写真を調べるのは app/ios/App/App/RamenPhotos.swift（iPhoneの中だけで調べる）。
   ここでは、見つかった写真を一杯ごとにまとめ、撮った場所とお店の一覧（shops/。アプリの中に入っている）から
   店名を決めて、選んだものだけを「未採点」の記録に入れる。
   取り込んだ記録には old の印が付く。昔の写真の実食認証は、サーバーで確かめてから付ける決まりなので、ここでは付けない */
const PHO = NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.RamenPhotos || null;
const dOld = $('#dOld'), OD_HI = .5, OD_RA = .8;
let od = null;
/* 前に取り込んだ写真（1）と、ラーメンではないと答えた写真（0）。この端末だけに残す */
const phSeen = () => S.meta.ph && typeof S.meta.ph === 'object' ? S.meta.ph : {};
/* 90分以内に300m以内で撮った写真は、同じ一杯とみなす */
function meals(L) {
 const out = [];
 for (const x of [...L].sort((a, b) => b.t - a.t)) {
  const g = out[out.length - 1], at = inJp(x.lat, x.lng) ? {lat: x.lat, lng: x.lng, acc: Math.min(num(x.acc) ? x.acc : 30, 5000)} : null;
  if (g && g.ph[g.ph.length - 1].t - x.t < 90 * 60e3 && (!at || !g.at || km(at, g.at) < .3)) { g.ph.push(x); if (x.s > g.best.s) g.best = x; if (at && !g.at) g.at = at; }
  else out.push({ph: [x], best: x, at, sel: false, shop: null, cs: [], note: ''});
 }
 return out;
}
/* 撮った場所のまわりのお店。記録したことのあるお店を先に見て、同じお店は1つにする */
async function oldNear(p) {
 const rad = Math.max(200, Math.min(p.acc, 300) * 1.5 + 150), near = x => ({...x, d: km(x, p)});
 const mine = [...S.shops.values()].filter(s => num(s.lat)).map(s => near({name: s.name, lat: s.lat, lng: s.lng, osm: s.osm || '', sid: s.id})).filter(x => x.d < rad / 1000);
 const L = (await shopsIn('a', p, rad).catch(() => [])).filter(x => !mine.some(m => sameShop(m, x))).map(near), seen = new Set();
 return [...mine, ...L].sort((a, b) => a.d - b.d).filter(x => { const k = nm(x.name); return !seen.has(k) && seen.add(k); }).slice(0, 12);
}
const odDate = g => ymd(g.best.t);
const odSame = (g, s) => { const d = odDate(g); return [...S.bowls.values()].some(b => { if (b.date !== d) return false; const o = S.shops.get(b.sid); return o && (nm(o.name) === nm(s.name) || (s.osm && o.osm === s.osm)); }); };
function odSet(g, s, sel) { g.shop = s; g.note = s && odSame(g, s) ? 'この日の記録があります' : ''; g.sel = !!s && sel && !g.note; }
async function odMatch() {
 const no = phSeen(), G = meals([...od.hit.values()].filter(x => !(x.id in no))), gone = goneSet();
 for (const g of G) {
  if (g.at) g.cs = await oldNear(g.at);
  /* 自動で決めるのは、まちがえにくいときだけ（記録の画面と同じ決め方） */
  const [a, b] = g.cs, by = !!a && a.d <= .06, sure = by && g.at.acc <= 100 && (!b || b.d - a.d > .04) && !gone.has(a.osm), hi = g.best.s >= OD_HI;
  if (sure) odSet(g, a, hi);
  /* 「ラーメン」と判定されていない丼（うどんやみそ汁も混ざる）は、近くにラーメン店があるときだけ上に出す。ただの食べ物は、すぐそばにないと出さない */
  g.sec = !hi ? by ? 'low' : 'no' : g.best.s < OD_RA && !(a && a.d <= .12) ? 'low' : sure ? 'ok' : a ? 'pick' : 'none';
 }
 od.G = G.filter(g => g.sec !== 'no');
}
const odEl = h => { $('#odB').innerHTML = h; };
function odUI() {
 if (!od) return; const f = $('#odF'), s = od.step; f.hidden = s === 'intro' || s === 'no';
 $('#odH').textContent = {intro: '昔のラーメン写真を入れる', no: '写真を見る許可が要ります', scan: 'ラーメンを探しています', match: 'お店を調べています', list: '見つかったラーメン', none: '写真を調べました', put: '記録に入れています', done: '記録に入れました'}[s];
 if (s === 'intro') odEl(`<ul class="geoU"><li><b>写真を自動で探します</b>iPhoneの中から、ラーメンらしい写真を見つけます</li><li><b>店名も自動で入ります</b>撮った場所から、近くのラーメン店を調べます</li><li><b>確かめてから、まとめて記録</b>点数は、あとからゆっくり付けられます</li></ul>
  <p class="mut">写真を調べるのは、このiPhoneの中だけです。探しているあいだ、写真も撮った場所も外に送りません。<a href="privacy.html#old" target="_blank" rel="noopener">くわしく</a></p>${od.ask ? '<p class="mut">次に写真へのアクセスをたずねられたら、「フルアクセスを許可」を押してください。「アクセスを制限」を選ぶと、選んだ写真だけを調べます。</p>' : ''}
  <button type="button" class="btn pri" data-a="go">ラーメンの写真を探す</button><button type="button" class="btn" data-a="one">写真を1枚だけ選んで記録する</button>`);
 if (s === 'no') odEl(`<p>設定アプリで「麺歴」の「写真」を「フルアクセス」にしてください。もどったら、もう一度「ラーメンの写真を探す」を押してください。</p><button type="button" class="btn pri" data-a="set">設定を開く</button><button type="button" class="btn" data-a="one">写真を1枚だけ選んで記録する</button>`);
 if (s === 'scan') { if (!$('#odN')) odEl('<p id="odN" class="odn"></p><div class="pb"><i id="odP"></i></div><p id="odC" class="mut"></p><div id="odT" class="odt"></div>'); odScan(); f.innerHTML = '<span class="sp"></span><button type="button" class="btn" data-a="stop">ここまでで見る</button>'; }
 if (s === 'match') { odEl('<p class="mut">撮った場所の近くのラーメン店を調べています…</p>'); f.innerHTML = ''; }
 if (s === 'none') { odEl(`<p>${od.unread && od.unread >= od.done ? '写真を読めませんでした。' : `${(od.done - od.unread).toLocaleString()}枚を調べましたが、${Object.keys(phSeen()).length ? '新しい' : ''}ラーメンらしい写真は見つかりませんでした。`}</p>${odLim()}`); f.innerHTML = '<span class="sp"></span><button type="button" class="btn pri" data-a="x">閉じる</button>'; }
 if (s === 'list') odList();
 if (s === 'put') { odEl(`<p id="odN" class="odn"></p><div class="pb"><i id="odP"></i></div>`); f.innerHTML = '<span class="sp"></span><button type="button" class="btn" data-a="halt">ここでやめる</button>'; }
 if (s === 'done') { const n = od.made.b.length; odEl(`<p class="odn"><b>${n}</b>杯</p><p>${od.made.n}軒のラーメンが、地図に入りました。${od.miss ? `写真を読めなかった${od.miss}杯は、写真なしで入れました。` : ''}</p>${od.nw.length ? `<p><b>${od.nw.map(esc).join('<br>')}</b></p>` : ''}<p class="mut">点数はまだ付いていません。上に出る「採点する」や、お店のカードから、いつでも付けられます。</p><button type="button" class="lk" data-a="undo">今の${n}杯を取り消す</button>`); f.innerHTML = '<span class="sp"></span><button type="button" class="btn pri" data-a="map">地図で見る</button>'; }
}
const odLim = () => od.state === 'limited' ? '<p class="mut">いまは、選んだ写真だけを調べています。<button type="button" class="lk" data-a="more">見せる写真を増やす</button></p>' : od.unread ? `<p class="mut">読めなかった写真が${od.unread.toLocaleString()}枚あります。iCloudにだけある写真は、Wi-Fiにつないで写真アプリを開いてから、もう一度ためすと読めることがあります。</p>` : '';
function odScan() {
 const n = od.hit.size; $('#odN').innerHTML = `<b>${n.toLocaleString()}</b>枚のラーメン`; $('#odP').style.width = (od.total ? od.done / od.total * 100 : 0).toFixed(1) + '%';
 $('#odC').textContent = od.total ? `${od.total.toLocaleString()}枚のうち${od.done.toLocaleString()}枚を調べました${od.early ? `（${od.early}まで）` : ''}。画面は開いたままにしてください。` : '写真を数えています…';
}
/* 小さな写真は、見えたものから4枚ずつ読む */
const TH = {c: new Map(), q: [], n: 0};
function thGo() { while (TH.n < 4 && TH.q.length) { const im = TH.q.shift(), id = im.dataset.ph; if (!im.isConnected) continue; TH.n++; PHO.image({id, size: 144, fast: true}).then(r => { if (okImg(r.d)) { TH.c.set(id, r.d); im.src = r.d; } }, () => {}).finally(() => { TH.n--; thGo(); }); } }
const thIO = PHO && new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { thIO.unobserve(e.target); TH.q.push(e.target); } thGo(); }, {rootMargin: '300px'});
const thImg = id => `<img class="th" alt="" width="60" height="60" data-ph="${esc(id)}"${TH.c.has(id) ? ` src="${TH.c.get(id)}"` : ''}>`;
const thWatch = el => el.querySelectorAll('img[data-ph]:not([src])').forEach(i => thIO.observe(i));
const odRow = (g, i) => {
 const s = g.shop, far = s && num(s.d) ? ` · お店から約${Math.round(s.d * 1000)}m` : '';
 return `<li class="odr" data-g="${i}"><div class="odm"><input type="checkbox" data-c aria-label="この一杯を記録に入れる"${g.sel ? ' checked' : ''}${s ? '' : ' disabled'}>${thImg(g.best.id)}<button type="button" class="tx" data-e aria-expanded="${!!g.op}"><b${s ? '' : ' class="odq"'}>${s ? esc(s.name) : g.cs.length ? 'お店を選ぶ' : '店名を入れる'}</b><small>${fd(odDate(g))}${far}${g.ph.length > 1 ? ` · 写真${g.ph.length}枚` : ''}</small>${g.note ? `<small class="odw">${g.note}</small>` : ''}</button></div>${g.op ? `<div class="odo"><div class="chips wrap">${g.cs.map((c, k) => `<button type="button" class="chip" data-k="${k}" aria-pressed="${s === c}">${esc(c.name)}<small>${Math.round(c.d * 1000)}m</small></button>`).join('')}</div><div class="odi"><input placeholder="店名を入れる" list="shopDl" maxlength="60" enterkeyhint="done" aria-label="店名"${s && !g.cs.includes(s) ? ` value="${esc(s.name)}"` : ''}><button type="button" class="btn" data-n>決める</button></div><button type="button" class="lk" data-no>これはラーメンではない</button></div>` : ''}</li>`;
};
const OSEC = [['ok', 'お店が分かりました', '違うものがあれば、店名を押して直せます'], ['pick', 'お店を選んでください', '近くに何軒かあるので、店名を押して選んでください'], ['none', 'お店が分からない写真', '撮った場所が残っていないか、近くにラーメン店がありません。店名を入れると記録できます'], ['low', 'ラーメンではないかもしれない写真', '']];
function odList() {
 const has = k => od.G.some(g => g.sec === k && !g.no), n = od.G.filter(g => !g.no && g.sec !== 'low').length;
 odEl(`<p class="mut">${(od.done - (od.unread || 0)).toLocaleString()}枚を調べて、${n.toLocaleString()}杯見つかりました。</p>${odLim()}` + OSEC.filter(([k]) => has(k)).map(([k, t, d]) => { const L = od.G.map((g, i) => [g, i]).filter(([g]) => g.sec === k && !g.no); return `<details class="ods" data-s="${k}"${k === 'ok' || k === 'pick' || !has('ok') && !has('pick') ? ' open' : ''}><summary>${t}<span>${L.length}杯</span></summary>${d ? `<p class="mut">${d}</p>` : ''}<ul>${L.map(([g, i]) => odRow(g, i)).join('')}</ul></details>`; }).join(''));
 thWatch($('#odB')); odFoot();
}
function odFoot() { const n = od.G.filter(g => g.sel && !g.no).length; $('#odF').innerHTML = `<button type="button" class="btn" data-a="x">やめる</button><span class="sp"></span><button type="button" class="btn pri" data-a="put"${n ? '' : ' disabled'}>${n ? `${n}杯を記録に入れる` : '入れる写真を選んでください'}</button>`; }
function odDraw(i) { const li = $(`#odB [data-g="${i}"]`); if (!li) return; li.outerHTML = odRow(od.G[i], i); thWatch($('#odB')); }
/* お店を決めたら、すぐ近くで撮った、まだ決まっていない写真にも同じお店を入れる（よく行くお店を何度も選ばなくてすむように） */
function odPick(i, s) {
 const g = od.G[i]; odSet(g, s, true); g.op = false; odDraw(i); let n = 0;
 if (s && g.at) od.G.forEach((x, k) => { if (k === i || x.no || x.shop || x.sec === 'low' || !x.at || km(x.at, g.at) > .05) return; const c = x.cs.find(c => nm(c.name) === nm(s.name)) || (s.typed ? {...s, d: undefined} : null); if (c) { odSet(x, c, true); odDraw(k); n++; } });
 if (n) toast(`同じ場所で撮った${n}杯にも「${s.name}」を入れました`); odFoot();
}
async function odGo() {
 let a = await PHO.access({ask: true}).catch(() => ({state: 'no'})); if (!od) return;
 od.state = a.state; if (a.state !== 'full' && a.state !== 'limited') { od.step = 'no'; odUI(); return; }
 const me = od; Object.assign(od, {step: 'scan', total: a.n, done: 0, hit: new Map(), early: '', unread: 0}); odUI();
 const seen = phSeen(), h = await PHO.addListener('scan', e => {
  if (od !== me || od.step !== 'scan') return; od.done = e.done; od.total = e.total; const nw = (e.found || []).filter(x => !(x.id in seen)); for (const x of nw) od.hit.set(x.id, x);
  const last = nw[nw.length - 1]; if (last) { od.early = fd(ymd(last.t)); const t = $('#odT'); for (const x of nw.filter(x => x.s >= OD_HI)) t.insertAdjacentHTML('afterbegin', thImg(x.id)); while (t.children.length > 12) t.lastChild.remove(); thWatch(t); }
  odScan();
 });
 let r = {}; try { r = await PHO.scan(); } catch (e) { toast('写真を調べられませんでした。もう一度ためしてください。'); } finally { h.remove(); }
 if (od !== me) return; od.done = r.done ?? od.done; od.unread = r.unread || 0; od.step = 'match'; odUI();
 await odMatch(); if (od !== me) return; od.step = od.G.length ? 'list' : 'none'; odUI(); dOld.scrollTop = 0;
}
/* 保存先のお店：地図のデータの番号が同じか、同じ名前で300m以内。なければ作る */
function oldShop(g) {
 const s = g.shop, L = [...S.shops.values()], pos = num(s.lat) ? s : g.at;
 const o = (s.sid && S.shops.get(s.sid)) || (s.osm && L.find(x => x.osm === s.osm)) || L.find(x => nm(x.name) === nm(s.name) && (!pos || !num(x.lat) || km(x, pos) < .3)); if (o) return [o, false];
 return [{id: nid(), name: str(s.name, 60), lat: pos ? pos.lat : null, lng: pos ? pos.lng : null, pref: '', area: '', muni: '', osm: s.osm || '', ts: Date.now(), ...(s.osm && num(s.lat) ? {va: {lat: s.lat, lng: s.lng, k: 'osm'}} : {})}, true];
}
const putQ = async (c, o) => { o.up = Date.now(); S[c].set(o.id, o); await store.put(c, o); mark(c, o.id, o.up); };
async function odPut() {
 const L = od.G.filter(g => g.sel && g.shop && !g.no), me = od, g0 = gains(), sh = new Set(), ph = {...phSeen()}; Object.assign(od, {step: 'put', halt: false, miss: 0, made: {b: [], s: [], ph: [], n: 0}}); odUI();
 if (!S.meta.started) await saveMeta({started: true});
 for (let i = 0; i < L.length && !me.halt; i++) {
  const g = L[i]; if ($('#odN')) { $('#odN').innerHTML = `<b>${i + 1}</b> / ${L.length}杯`; $('#odP').style.width = ((i + 1) / L.length * 100).toFixed(1) + '%'; }
  const img = await PHO.image({id: g.best.id, size: 320}).then(r => okImg(r.d) ? r.d : '', () => ''), [s, nw] = oldShop(g), date = odDate(g); if (!img) me.miss++;
  if (nw) { await putQ('shops', s); me.made.s.push(s.id); } sh.add(s.id);
  const b = {id: nid(), sid: s.id, dish: '', style: guess(s.name) || 'その他', score: 0, parts: [], memo: '', date, img, ts: g.best.t || Date.now(), v: 0, vd: null, pend: 1, pr: 0, wt: 0, old: 1, ...(g.at ? {ev: {lat: +g.at.lat.toFixed(5), lng: +g.at.lng.toFixed(5), acc: Math.round(g.at.acc), d: date}} : {})};
  await putQ('bowls', b); me.made.b.push(b.id); for (const x of g.ph) { ph[x.id] = 1; me.made.ph.push(x.id); }
 }
 me.made.n = sh.size; await saveMeta({ph, oldOk: true}); render();
 const g1 = gains(); me.nw = [...new Set([...g1].filter(([k]) => !g0.has(k)).map(([, t]) => t))]; if (me.nw.length > 4) me.nw = [...me.nw.slice(0, 3), `ほか${me.nw.length - 3}個も達成！`]; me.step = 'done'; if (od === me) odUI(); enrich();
}
async function odUndo() {
 const m = od.made, ph = {...phSeen()}; if (!await conf(`今入れた${m.b.length}杯を取り消しますか？ 写真は消えません。`, '取り消す')) return;
 for (const id of m.b) { S.bowls.delete(id); await store.del('bowls', id); mark('bowls', id, -Date.now()); }
 for (const id of m.s) if (![...S.bowls.values()].some(b => b.sid === id)) { S.shops.delete(id); await store.del('shops', id); mark('shops', id, -Date.now()); }
 m.ph.forEach(id => delete ph[id]); await saveMeta({ph}); render(); dOld.close(); toast(`${m.b.length}杯を取り消しました`);
}
async function odOpen() { const a = await PHO.access({}).catch(() => ({state: 'no'})); od = {step: 'intro', ask: a.state === 'ask', state: a.state, done: 0, unread: 0, G: []}; odUI(); if (!dOld.open) dOld.showModal(); dOld.scrollTop = 0; }
if (PHO) {
 dOld.addEventListener('close', () => { if (od && od.step === 'scan') PHO.stop().catch(() => {}); if (od) od.halt = true; od = null; });
 $('#odX').onclick = () => dOld.close();
 $('#oldGo').onclick = odOpen; $('#oldX').onclick = async () => { await saveMeta({oldOk: true}); render(); toast('昔の写真は、下の「写真から」でいつでも入れられます'); };
 dOld.onclick = e => {
  const a = e.target.closest('[data-a]'), li = e.target.closest('[data-g]');
  if (a) ({go: odGo, one: () => { dOld.close(); $('#file').value = ''; $('#file').click(); }, set: () => { PHO.settings().catch(() => {}); od.step = 'intro'; odUI(); }, stop: () => { a.disabled = true; PHO.stop().catch(() => {}); }, x: () => dOld.close(), more: () => PHO.more().then(odGo, () => {}), put: odPut, halt: () => { od.halt = true; a.disabled = true; }, undo: odUndo, map: () => { dOld.close(); fS.clear(); fq = ''; $('#q').value = ''; sel = null; selW = null; toMap(() => fitPts(ptsOf(A))); }})[a.dataset.a]();
  else if (li) {
   const i = +li.dataset.g, g = od.G[i], k = e.target.closest('[data-k]');
   if (e.target.closest('[data-e]') || (e.target.closest('.th') && !g.shop)) { g.op = !g.op; odDraw(i); }
   else if (k) odPick(i, g.cs[+k.dataset.k]);
   else if (e.target.closest('[data-n]')) { const v = li.querySelector('.odi input').value.trim(); if (!v) return; odPick(i, g.cs.find(c => nm(c.name) === nm(v)) || {name: str(v, 60), typed: true, osm: ''}); }
   else if (e.target.closest('[data-no]')) { g.no = true; g.sel = false; const ph = {...phSeen()}; g.ph.forEach(x => { ph[x.id] = 0; }); saveMeta({ph}); li.remove(); odFoot(); }
  }
 };
 dOld.addEventListener('change', e => { const li = e.target.closest('[data-g]'); if (!li || !e.target.matches('[data-c]')) return; const g = od.G[+li.dataset.g]; g.sel = e.target.checked && !!g.shop; odFoot(); });
 dOld.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && e.target.matches('.odi input')) { e.preventDefault(); e.target.blur(); e.target.closest('.odi').querySelector('[data-n]').click(); } });
}

/* ---------- 採点のしかた ---------- */
const dSc = $('#dSc'); let scD = null;
function openCfg() { const c = cfg(); scD = {mode: c.mode, items: c.items.map(i => ({...i}))}; scDraw(); dSc.showModal(); }
function scDraw() {
 $('#scPre').innerHTML = PRE.map(([n, a], i) => `<button type="button" class="chip" data-p="${i}">${n}<small>${a.join('・')}</small></button>`).join('');
 $('#scItems').innerHTML = scD.items.map((i, n) => `<div class="sci" data-n="${n}"><input value="${esc(i.n)}" maxlength="12" placeholder="項目名" aria-label="項目名"><select aria-label="重み">${[[1,'ふつう'],[2,'重視 ×2'],[3,'最重視 ×3']].map(([v, t]) => `<option value="${v}"${i.w === v ? ' selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="x" data-del aria-label="${esc(i.n)}を消す">×</button></div>`).join('');
 $('#scAdd').hidden = scD.items.length >= 6; $$('#scMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === scD.mode));
}
$('#scItems').oninput = e => { const row = e.target.closest('.sci'); if (!row) return; const it = scD.items[+row.dataset.n]; if (e.target.tagName === 'INPUT') it.n = e.target.value; else it.w = +e.target.value; };
$('#scItems').onclick = e => { const d = e.target.closest('[data-del]'); if (!d) return; if (scD.items.length <= 1) { toast('項目は1つ以上必要です'); return; } scD.items.splice(+d.closest('.sci').dataset.n, 1); scDraw(); };
$('#scAdd').onclick = () => { scD.items.push({k: nid(), n: '', w: 1}); scDraw(); const ins = $$('#scItems input'); ins[ins.length - 1].focus(); };
$('#scPre').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; scD.items = PRE[+b.dataset.p][1].map(n => { const o = scD.items.find(i => i.n === n) || cfg().items.find(i => i.n === n) || DEF_SC.items.find(i => i.n === n); return {k: o ? o.k : nid(), n, w: o ? o.w : 1}; }); scDraw(); };
$('#scMode').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { scD.mode = b.dataset.m; scDraw(); } };
$('#scX').onclick = $('#scNo').onclick = () => dSc.close();
$('#fSc').onsubmit = async e => {
 e.preventDefault(); const items = scD.items.map(i => ({k: i.k, n: String(i.n).trim().slice(0, 12), w: i.w})).filter(i => i.n); if (!items.length) { toast('項目の名前を入れてください'); return; }
 const seen = new Set(); if (items.some(i => seen.has(i.n) || !seen.add(i.n))) { toast('同じ名前の項目があります'); return; }
 dSc.close(); await saveMeta({sc: {mode: scD.mode, items}}); scUI(); render(); toast('採点のしかたを保存しました');
};

/* ---------- ランキング ---------- */
const rkItem = () => rkK ? cfg().items.find(i => i.k === rkK) || null : null;
function rkVal(b) { if (b.pend) return -1; if (!rkK) return b.score; const p = okParts(b), x = p && p.find(q => q.k === rkK); return x ? +x.v : -1; }
const pwLine = x => { const t = pwTxt(x); return t ? `<small class="pw">${t}</small>` : ''; };
function renderRank() {
 const s0 = rkS, c = cfg(); if (rkK && !rkItem()) rkK = ''; const ki = rkItem();
 RK = A.filter(s => !s0 || s.styles.has(s0)).map(s => { const bs = (s0 ? s.bowls.filter(b => b.style === s0) : s.bowls).filter(b => rkVal(b) >= 0); if (!bs.length) return null; const b = bs.reduce((a, b) => rkVal(b) > rkVal(a) || rkVal(b) === rkVal(a) && b.score > a.score ? b : a); return {s, b, v: rkVal(b), n: bs.length}; }).filter(Boolean).sort((a, b) => b.v - a.v || b.b.score - a.b.score || b.n - a.n);
 $('#rkBy').hidden = !A.some(s => s.bowls.some(okParts));
 $('#rkBy').innerHTML = `<span class="cl">並べ方</span><button class="chip" type="button" data-k="" aria-pressed="${!rkK}">総合点</button>` + c.items.map(i => `<button class="chip" type="button" data-k="${esc(i.k)}" aria-pressed="${rkK === i.k}">${esc(i.n)}</button>`).join('');
 $('#rchips').innerHTML = `<button class="chip" type="button" data-s="" aria-pressed="${!s0}">すべて</button>` + STY.filter(([n]) => A.some(s => s.styles.has(n))).map(([n, cc]) => `<button class="chip" type="button" data-s="${n}" aria-pressed="${s0 === n}" style="--c:${cc}"><i></i>${n}</button>`).join('');
 const t = `わたしの${s0 || 'ラーメン'}ランキング${ki ? `（${ki.n}部門）` : ''}`; $('#rkH').textContent = t; if (!rkEdited) $('#rkT').value = t;
 $('#rank').innerHTML = RK.map((r, i) => `<li><button type="button" data-sid="${esc(r.s.id)}"><span class="no">${i + 1}</span>${th(r.b, 60)}<span class="tx"><b>${esc(r.s.name)}${vb(r.b)}</b><small>${esc(r.b.dish)}</small><small>${esc(where(r.s))}${r.n > 1 ? ' · ' + r.n + '杯' : ''}${ki ? ' · 総合' + (r.b.score | 0) + '点' : ''}</small>${pwLine(pwOf(r.s))}</span><em>${ki ? `${r.v}<small>/5</small>` : `${r.b.score | 0}<small>点</small>`}</em></button></li>`).join('') || `<li class="empty">${ki ? `「${esc(ki.n)}」に★をつけた記録はまだありません。` : s0 ? s0 + 'の記録はまだありません。' : 'まだ記録がありません。'}</li>`;
 $('#rkV').hidden = !RK.some(r => r.b.v);
}
$('#rchips').onclick = e => { const b = e.target.closest('.chip'); if (b) { rkS = b.dataset.s; render(); } };
$('#rkBy').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { rkK = b.dataset.k; render(); } };
$('#rkCfg').onclick = () => openCfg();
$('#rank').onclick = e => { const b = e.target.closest('[data-sid]'); if (b) selShop(b.dataset.sid); };
$('#rkT').oninput = () => { rkEdited = true; };
const rkTitle = () => $('#rkT').value.trim() || $('#rkH').textContent;
const rkLine = (r, i) => `${i + 1}位 ${r.s.name}（${where(r.s) || '場所未設定'}）${r.b.dish ? ' ' + r.b.dish : ''} ${rkItem() ? `${rkItem().n}★${r.v}（総合${r.b.score}点）` : r.b.score + '点'}`;
$('#copyRk').onclick = () => { if (!RK.length) { toast('まだランキングがありません'); return; } copy(`【${rkTitle()}】\n` + RK.slice(0, 10).map(rkLine).join('\n') + `\n${SHARE_URL}`); };
function copy(t, msg) { const fb = () => { $('#cpT').value = t; $('#dCopy').showModal(); $('#cpT').select(); }; try { navigator.clipboard.writeText(t).then(() => toast(msg || 'コピーしました。LINEやSNSに貼り付けられます。'), fb); } catch (e) { fb(); } }

/* リンクで共有：ランキングをURLの中に詰める（サーバーなし） */
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = t => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
async function zz(u8, on) { const cs = on ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer()); }
async function pack(o) { const u = new TextEncoder().encode(JSON.stringify(o)); if (window.CompressionStream) { try { return 'z' + b64u(await zz(u, true)); } catch (e) {} } return 'j' + b64u(u); }
async function unpack(t) { if (t.length > 30000) throw 0; const u = unb64u(t.slice(1)); const raw0 = t[0] === 'z' ? await zz(u, false) : t[0] === 'j' ? u : null; if (!raw0) throw 0; return JSON.parse(new TextDecoder().decode(raw0)); }
function cleanView(o) {
 if (!o || typeof o !== 'object' || !Array.isArray(o.i)) throw 0;
 const i = o.i.slice(0, 30).filter(Array.isArray).map((x, k) => { const lat = +x[5], lng = +x[6], okl = inJp(lat, lng); return {r: k + 1, n: str(x[0], 60), d: str(x[1], 60), s: SC[x[2]] ? x[2] : 'その他', sc: Math.max(0, Math.min(100, +x[3] || 0)) | 0, ar: str(x[4], 40), lat: okl ? lat : null, lng: okl ? lng : null, v: x[7] ? 1 : 0, ...(PRICE[x[8]] ? {pr: +x[8]} : {}), ...(WAITL[x[9]] ? {wt: +x[9]} : {})}; }).filter(x => x.n);
 if (!i.length) throw 0; return {t: str(o.t || 'ラーメンランキング', 40), i};
}
$('#linkRk').onclick = async () => {
 if (!RK.length) { toast('まだランキングがありません'); return; }
 const t = rkTitle(), code = await pack({t, i: RK.slice(0, 20).map(r => [r.s.name, r.b.dish, r.b.style, r.b.score, where(r.s), num(r.s.lat) ? +r.s.lat.toFixed(5) : null, num(r.s.lng) ? +r.s.lng.toFixed(5) : null, r.b.v ? 1 : 0, pwOf(r.s).pr, pwOf(r.s).wt])});
 const url = SHARE_URL + '#r=' + code;
 if (navigator.share) { try { await navigator.share({title: t, text: `【${t}】`, url}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
 copy(url, 'リンクをコピーしました。LINEやSNSに貼り付けられます。');
};

/* 好みの近さ：同じお店を2軒ずつくらべて、「どちらが上か」が自分と同じだった割合。
   点数の甘い辛いは人によって違うので、点数そのものではなく順番をくらべる */
function taste(v) {
 const mine = agg(S).filter(s => !s.best.pend), used = new Set(), P = [];
 const same = (i, s) => { const a = nm(i.n), b = nm(s.name), d = num(i.lat) && num(s.lat) ? km(i, s) : null; return !!a && !!b && (a === b ? d == null || d < .5 : d != null && d < .06 && (a.includes(b) || b.includes(a))); };
 for (const i of v.i) { const s = mine.find(s => !used.has(s.id) && same(i, s)); if (s) { used.add(s.id); P.push([i.sc, s.best.score]); } }
 let ok = 0, all = 0;
 for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = Math.sign(P[i][0] - P[j][0]), b = Math.sign(P[i][1] - P[j][1]); all++; ok += a === b ? 1 : a && b ? 0 : .5; }
 return {n: P.length, r: all ? ok / all : 0};
}
const tasteTx = t => t.n >= 3 ? `好みの近さ：${t.r >= .85 ? 'とても近い' : t.r >= .65 ? '近い' : t.r >= .4 ? 'ふつう' : '違うタイプ'}（同じお店${t.n}軒の順番をくらべました）` : S.bowls.size ? `あなたも記録した同じお店が3軒になると、好みの近さが出ます（いま${t.n}軒）。` : '自分も記録をつけると、この人と好みが近いか分かります。';
/* 送られてきたランキング */
function renderView() {
 if (!view) return; $('#vwT').textContent = view.t; const ts = taste(view); $('#vwTa').textContent = tasteTx(ts); $('#vwTa').classList.toggle('on', ts.n >= 3); $('#vwV').hidden = !view.i.some(i => i.v);
 $('#vwList').innerHTML = view.i.map((i, k) => { const on = !!isWant({name: i.n, lat: i.lat, lng: i.lng}); return `<li><div class="rr"><span class="no">${i.r}</span>${bowl(i.s, 52)}<span class="tx"><b>${esc(i.n)}${i.v ? '<i class="vb">実食</i>' : ''}</b><small>${esc(i.d)}</small><small>${esc(i.s)}${i.ar ? ' · ' + esc(i.ar) : ''}</small>${pwLine(i)}</span><em>${i.sc}<small>点</small></em><button type="button" class="wb" data-vk="${k}" aria-pressed="${on}" aria-label="${esc(i.n)}を行きたいリストに入れる">★</button></div></li>`; }).join('');
 const saved = (S.meta.got || []).some(g => g.t === view.t && JSON.stringify(g.i) === JSON.stringify(view.i)); $('#vwSave').disabled = saved; $('#vwSave').textContent = saved ? '保存ずみ' : '保存しておく';
}
$('#vwMap').onclick = () => { if (!view) return; ov = view; toMap(() => { const P = view.i.filter(i => num(i.lat)).map(i => [i.lat, i.lng]); if (P.length) fitPts(P); else toast('このランキングには場所の入ったお店がありません'); }); };
$('#vwSave').onclick = async () => { if (!view) return; await saveMeta({got: [{id: nid(), at: Date.now(), t: view.t, i: view.i}, ...(S.meta.got || [])].slice(0, 20)}); render(); toast('保存しました。ランキング画面の下から見られます'); };
$('#vwGo').onclick = () => { go('map'); $('#shoot').click(); };
$('#vwList').onclick = e => { const b = e.target.closest('[data-vk]'), i = b && view && view.i[+b.dataset.vk]; if (!i) return; const x = {name: i.n, lat: i.lat, lng: i.lng}, w = isWant(x); if (w) rmWant(w.id); else addWant(x); };
function renderGot() { const g = Array.isArray(S.meta.got) ? S.meta.got : []; $('#gotBox').hidden = !g.length; $('#got').innerHTML = g.map(x => `<li><button type="button" data-g="${esc(x.id)}"><span class="tx"><b>${esc(x.t)}</b><small>${x.i.length}軒 · ${esc(x.i.slice(0, 3).map(i => i.n).join('、'))}</small></span></button></li>`).join(''); }
$('#got').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = (S.meta.got || []).find(x => x.id === b.dataset.g); if (g) { try { view = cleanView({t: g.t, i: g.i.map(i => [i.n, i.d, i.s, i.sc, i.ar, i.lat, i.lng, i.v, i.pr, i.wt])}); go('view'); } catch (e) {} } };

/* ---------- 画像づくり ---------- */
async function fontsReady(txt) { try { await Promise.all([document.fonts.load('400 60px "Dela Gothic One"', txt), document.fonts.load('700 40px "Zen Kaku Gothic New"', txt), document.fonts.load('400 28px "Zen Kaku Gothic New"', txt)]); } catch (e) {} }
const fitTx = (ctx, t, w) => { t = String(t); if (ctx.measureText(t).width <= w) return t; while (t.length > 1 && ctx.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
const FONT_D = '"Dela Gothic One", sans-serif', FONT_G = '"Zen Kaku Gothic New", sans-serif';
function frame(ctx, W, H, title, sub) {
 ctx.fillStyle = '#fbf7f0'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#c8161d'; ctx.fillRect(0, 0, W, 230);
 ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
 ctx.font = `400 60px ${FONT_D}`; ctx.fillText(fitTx(ctx, title, W - 120), 60, 120);
 ctx.font = `400 30px ${FONT_G}`; ctx.fillText(fitTx(ctx, sub, W - 120), 60, 178);
 ctx.fillStyle = '#c8161d'; ctx.font = `400 46px ${FONT_D}`; ctx.fillText('麺歴', 60, H - 52); const bw = ctx.measureText('麺歴').width; ctx.fillStyle = '#161412'; ctx.font = `700 22px ${FONT_G}`; ctx.fillText('一杯ずつ、麺歴を刻め。', 60 + bw + 16, H - 58);
 ctx.fillStyle = '#6b645c'; ctx.font = `400 22px ${FONT_G}`; ctx.textAlign = 'right'; ctx.fillText(fitTx(ctx, APP_URL.replace(/^https?:\/\//, ''), W - 560), W - 60, H - 60); ctx.textAlign = 'left';
}
async function rankImage() {
 const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
 const rows = RK.slice(0, 8), ki = rkItem(), title = rkTitle(), sub = `${A.length}軒・${A.reduce((n, s) => n + s.bowls.length, 0)}杯の中から　自分で決めた採点で`;
 await fontsReady(title + sub + rows.map(r => r.s.name + r.b.dish + where(r.s)).join('') + '0123456789点位麺歴/5…・実食一杯ずつ、麺歴を刻め。');
 frame(ctx, W, H, title, sub);
 const y0 = 262, rh = 126;
 for (let i = 0; i < rows.length; i++) {
  const r = rows[i], y = y0 + i * rh, cy = y + rh / 2;
  if (i) { ctx.strokeStyle = '#e6e1d9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke(); }
  ctx.fillStyle = i < 3 ? '#c8161d' : '#8a8178'; ctx.font = `400 56px ${FONT_D}`; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), 100, cy + 20); ctx.textAlign = 'left';
  ctx.save(); ctx.beginPath(); ctx.arc(200, cy, 46, 0, Math.PI * 2); ctx.closePath(); ctx.fillStyle = col(r.b.style); ctx.fill(); ctx.clip();
  if (okImg(r.b.img)) { try { const im = await loadImg(r.b.img); const m = Math.min(im.width, im.height); ctx.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 154, cy - 46, 92, 92); } catch (e) {} }
  ctx.restore(); ctx.lineWidth = 5; ctx.strokeStyle = '#161412'; ctx.beginPath(); ctx.arc(200, cy, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#161412'; ctx.font = `700 38px ${FONT_G}`; ctx.fillText(fitTx(ctx, r.s.name, 560), 272, cy - 6);
  ctx.fillStyle = '#6b645c'; ctx.font = `400 25px ${FONT_G}`; ctx.fillText(fitTx(ctx, [r.b.dish, where(r.s), r.b.v ? '実食' : ''].filter(Boolean).join('・'), 560), 272, cy + 34);
  const sc = ki ? String(r.v) : String(r.b.score | 0), unit = ki ? '/5' : '点';
  ctx.font = `700 26px ${FONT_G}`; const uw = ctx.measureText(unit).width; ctx.fillStyle = '#6b645c'; ctx.fillText(unit, W - 60 - uw, cy + 18);
  ctx.font = `400 58px ${FONT_D}`; ctx.fillStyle = '#c8161d'; ctx.textAlign = 'right'; ctx.fillText(sc, W - 66 - uw, cy + 20); ctx.textAlign = 'left';
 }
 if (!rows.length) { ctx.fillStyle = '#6b645c'; ctx.font = `400 34px ${FONT_G}`; ctx.fillText('まだ記録がありません', 60, 340); }
 return c;
}
let imBlob = null, imUrl = '', imName = '';
async function showImage(c, title, file) {
 imBlob = await new Promise(r => c.toBlob(r, 'image/png')); if (!imBlob) { toast('画像を作れませんでした'); return; }
 if (imUrl) URL.revokeObjectURL(imUrl); imUrl = URL.createObjectURL(imBlob); imName = file;
 $('#imT').textContent = title; $('#imP').src = imUrl; $('#imDl').href = imUrl; $('#imDl').download = file;
 const f = new File([imBlob], file, {type: 'image/png'}); $('#imSh').hidden = !(navigator.canShare && navigator.canShare({files: [f]}));
 $('#dImg').showModal();
}
$('#imSh').onclick = async () => { if (!imBlob) return; try { await navigator.share({files: [new File([imBlob], imName, {type: 'image/png'})]}); } catch (e) { if (!e || e.name !== 'AbortError') toast('共有できませんでした。「画像を保存」から保存してください。'); } };
$('#imgRk').onclick = async () => { if (!RK.length) { toast('まだランキングがありません'); return; } const b = $('#imgRk'); b.disabled = true; try { await showImage(await rankImage(), 'ランキング画像', 'menreki-ranking.png'); } catch (e) { toast('画像を作れませんでした'); } b.disabled = false; };

/* ---------- 称号（数えるのは杯数ではなく、別々のお店の数） ---------- */
const SH_T = [[1, 'はじめの一杯'], [10, '麺食い'], [50, '食べ歩き名人'], [100, '百麺達成'], [300, '麺の求道者', 150], [500, '麺の達人', 250], [1000, '千麺の主', 1000]];
const PF_T = [[5, '旅する麺好き'], [24, '日本の半分を制覇'], [47, '全国麺行脚', 47]];
const ST_N = {'二郎系': ['二郎系見習い', '二郎系常連', '二郎系の主'], '煮干し': ['ニボラー見習い', 'ニボラー', '煮干しの主']};
const STYS = STY.map(x => x[0]).filter(n => n !== 'その他');
/* 同じお店に通った回数（同じ日に何杯食べても1回と数える） */
const visits = s => new Set(s.bowls.map(b => b.date)).size;
const RG_T = [[5, '常連'], [15, '看板客'], [30, '猛者']];
const rgTx = s => { const v = visits(s); if (v < 2) return ''; const cur = [...RG_T].reverse().find(([n]) => v >= n), nx = RG_T.find(([n]) => v < n); return `通った回数 ${v}回${cur ? `・${cur[1]}` : ''}${nx ? `（${nx[1]}まであと${nx[0] - v}回）` : ''}`; };
const pfOf = s => s.pref || prefOf(s.muni);
function titles(D) {
 const vs = D.filter(s => s.bowls.some(b => b.v)), P = new Set(D.map(pfOf).filter(Boolean)), PV = new Set(vs.map(pfOf).filter(Boolean)), cnt = {}, fam = [];
 fam.push(SH_T.map(([need, n, vn]) => ({k: 'sh' + need, n, have: D.length, need, unit: '軒', vh: vs.length, vn: vn || 0})));
 fam.push(PF_T.map(([need, n, vn]) => ({k: 'pf' + need, n, have: P.size, need, unit: '都道府県', vh: PV.size, vn: vn || 0})));
 for (const st of STYS) { cnt[st] = D.filter(s => s.styles.has(st)).length; const nn = ST_N[st] || [st + '好き', st + '通', st + 'の主']; fam.push([10, 50, 100].map((need, i) => ({k: 'st' + st + need, n: nn[i], have: cnt[st], need, unit: '軒'}))); }
 fam.push([{k: 'all10', n: '全系統踏破', have: STYS.filter(x => cnt[x] >= 10).length, need: STYS.length, unit: '系統', hint: 'どの系統も10軒以上'}]);
 fam.push([{k: 'crown3', n: '三冠', have: STYS.filter(x => cnt[x] >= 100).length, need: 3, unit: '系統', hint: '3つの系統で「◯◯の主」'}]);
 for (const s of D) { const v = visits(s); if (v >= 2) fam.push(RG_T.map(([need, n]) => ({k: `rg${s.id}-${need}`, n: `${s.name}の${n}`, have: v, need, unit: '回', rg: 1}))); }
 for (const f of fam) for (const t of f) { t.done = t.have >= t.need && (!t.vn || t.vh >= t.vn); t.r = Math.min(t.have / t.need, t.vn ? t.vh / t.vn : 1); }
 /* 通った回数の称号は、そのお店でいちばん上のものだけ見せる */
 for (const f of fam) if (f[0].rg) f.filter(t => t.done).slice(0, -1).forEach(t => { t.sup = 1; });
 return {fam, done: fam.flat().filter(t => t.done)};
}
const leftTx = t => t.have < t.need ? `あと${t.need - t.have}${t.unit}` : `実食認証があと${t.vn - t.vh}${t.unit}`;

/* ---------- 今月のお題（月ごとに決まったお題。端末の中で達成を数える） ---------- */
const MON = [null, ['味噌', '味噌月間'], ['担々麺', '担々麺月間'], ['鶏白湯', '鶏白湯月間'], ['塩', '塩月間'], ['醤油', '醤油月間'], ['まぜそば', 'まぜそば月間'], ['つけ麺', 'つけ麺月間'], ['new', '新しいお店開拓月間'], ['煮干し', '煮干し月間'], ['家系', '家系月間'], ['豚骨', '豚骨月間'], ['mix', '食べ比べ月間']];
function odai(ym, D) {
 const [k, n] = MON[+ym.slice(5, 7)], bs = D.flatMap(s => s.bowls.filter(b => String(b.date).startsWith(ym)));
 let have, need, txt;
 if (k === 'new') { have = D.filter(s => String(s.bowls[s.bowls.length - 1].date).startsWith(ym)).length; need = 5; txt = 'はじめてのお店に5軒行く'; }
 else if (k === 'mix') { have = new Set(bs.map(b => b.style).filter(x => x !== 'その他')).size; need = 5; txt = 'ちがう系統を5つ食べる'; }
 else { have = bs.filter(b => b.style === k).length; need = 3; txt = `${k}を3杯食べる`; }
 return {ym, n, txt, have: Math.min(have, need), need, done: have >= need};
}
const odaiAll = D => [...new Set(D.flatMap(s => s.bowls.map(b => String(b.date).slice(0, 7))).filter(x => /^\d{4}-\d\d$/.test(x)))].sort().reverse().map(ym => odai(ym, D));
const ymTx = ym => `${+ym.slice(0, 4)}年${+ym.slice(5)}月`;
/* 記録の前後で、新しく手に入った称号・達成したお題を見つける */
function gains() { const D = agg(S), m = new Map(); for (const t of titles(D).done) m.set(t.k, `称号「${t.n}」を手に入れました！`); for (const o of odaiAll(D)) if (o.done) m.set('od' + o.ym, `お題「${o.n}」達成！`); return m; }

/* ---------- 制覇 ---------- */
let stCodes = new Set(), stPrefs = new Set();
function visit() {
 stCodes = new Set(); stPrefs = new Set();
 for (const s of A) { let c = s.muni && s.muni !== '-' ? s.muni : ''; if (!c && atlas && num(s.lat)) { c = muniOf(s.lat, s.lng); if (demo) s.muni = c; } if (c) { stCodes.add(c); stPrefs.add(prefOf(c)); } else if (s.pref) stPrefs.add(s.pref); }
}
function smBox() {
 if (smZ === 'jp' || !stCodes.size || !atlas) return atlas ? atlas.jp : [0, 0, 1000, 1000];
 let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const c of stCodes) { const m = atlas.byId.get(c); if (!m) continue; x0 = Math.min(x0, m.bb[0]); y0 = Math.min(y0, m.bb[1]); x1 = Math.max(x1, m.bb[2]); y1 = Math.max(y1, m.bb[3]); }
 if (x0 > x1) return atlas ? atlas.jp : [0, 0, 1000, 1000]; const w = Math.max(x1 - x0, 24), h = Math.max(y1 - y0, 24), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = 1.35; return [cx - w * k / 2, cy - h * k / 2, w * k, h * k];
}
const visitedC = () => [...stCodes].map(c => atlas.byId.get(c)).filter(Boolean).map(m => [(m.bb[0] + m.bb[2]) / 2, (m.bb[1] + m.bb[3]) / 2]);
const visitedD = () => [...stCodes].map(c => atlas.byId.get(c)).filter(Boolean).map(m => atlas.dOf(m.g)).join('');
function renderStats() {
 if (curSec !== 'stats') return; visit();
 const bowls = A.reduce((n, s) => n + s.bowls.length, 0), ver = A.reduce((n, s) => n + s.bowls.filter(b => b.v).length, 0);
 $('#stats').innerHTML = [[bowls, '杯', '食べた杯数'], [A.length, '軒', 'お店'], [ver, '杯', '実食認証'], [stPrefs.size, '/47', '都道府県'], [stCodes.size, '', '市区町村']].map(([n, u, l]) => `<div class="stat"><b>${n}<small>${u}</small></b><span>${l}</span></div>`).join('');
 $('#prefs').textContent = PREF.filter(p => stPrefs.has(p)).join('・') || 'まだありません';
 const ym = today().slice(0, 7), o = odai(ym, A), past = odaiAll(A).filter(x => x.done && x.ym !== ym);
 $('#odai').innerHTML = `<div class="od"><span class="odk">今月のお題</span><b>${+ym.slice(5)}月　${esc(o.n)}</b><span>${esc(o.txt)}</span><div class="pb" role="img" aria-label="${o.have}/${o.need}"><i style="width:${Math.round(o.have / o.need * 100)}%"></i></div><small${o.done ? ' class="ok"' : ''}>${o.have}/${o.need}${o.done ? '　達成！' : '　今月中に達成すると記録に残ります'}</small></div>` + (past.length ? `<p class="mut odp">達成したお題：${past.map(x => esc(ymTx(x.ym) + ' ' + x.n)).join('・')}</p>` : '');
 const T = titles(A);
 $('#ttls').innerHTML = T.done.filter(t => !t.sup).map(t => `<span class="ttl">${esc(t.n)}</span>`).join('') || '<p class="mut" style="margin:0">まだありません。最初の一杯で「はじめの一杯」が手に入ります。</p>';
 const nxt = T.fam.map(f => f.find(t => !t.done)).filter(t => t && (t.have > 0 || t.k === 'sh1' || /^sh/.test(t.k))).sort((a, b) => b.r - a.r).slice(0, 4), wn = wants().length;
 $('#soon').innerHTML = nxt.map(t => `<li><div class="sn"><b>${esc(t.n)}</b><span>${leftTx(t)}</span></div><div class="pb"><i style="width:${Math.round(t.r * 100)}%"></i></div><small class="mut">${t.hint ? esc(t.hint) + ' · ' : ''}${t.have}/${t.need}${t.unit}${t.vn ? `（うち実食認証 ${t.vh}/${t.vn}）` : ''}${/^sh/.test(t.k) && wn ? ` · <button type="button" class="lk" data-gw>行きたいリストに${wn}軒</button>` : ''}</small></li>`).join('');
 $$('#smZ button').forEach(b => b.setAttribute('aria-pressed', b.dataset.z === smZ));
 if (!atlas) { $('#smap').innerHTML = '<p class="mut">地図を読み込んでいます…</p>'; loadAtlas().then(() => render()).catch(() => { $('#smap').innerHTML = '<p class="mut">地図を読み込めませんでした。通信を確かめてください。</p>'; }); return; }
 const v = smBox(), sw = v[2] / 600;
 $('#smap').innerHTML = `<svg viewBox="${v.join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="制覇マップ：${stCodes.size}市区町村"><path class="ld" stroke-width="${sw}" d="${atlas.land}"/><path class="vs" stroke-width="${sw * .6}" d="${visitedD()}"/><path class="pf" stroke-width="${sw * 1.2}" d="${atlas.pref}"/>${v[2] > 200 ? visitedC().map(([x, y]) => `<circle class="vd" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(sw * 6).toFixed(2)}" stroke-width="${(sw * 1.5).toFixed(2)}"/>`).join('') : ''}</svg>`;
}
$('#soon').onclick = e => { if (e.target.closest('[data-gw]')) { sideL = 'want'; sel = null; near = null; toMap(() => { const P = wantsF().filter(w => num(w.lat)).map(w => [w.lat, w.lng]); if (P.length) fitPts(P); }); } };
$('#smZ').onclick = e => { const b = e.target.closest('[data-z]'); if (b) { smZ = b.dataset.z; render(); } };
async function mapImage() {
 await loadAtlas(); visit();
 const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
 const bowls = A.reduce((n, s) => n + s.bowls.length, 0), title = 'ラーメン制覇マップ', sub = `${stPrefs.size}都道府県・${stCodes.size}市区町村・${bowls}杯`;
 await fontsReady(title + sub + '麺歴一杯ずつ、麺歴を刻め。');
 frame(ctx, W, H, title, sub);
 const v = smBox(), bx = 60, by = 262, bw = W - 120, bh = H - 262 - 130, k = Math.min(bw / v[2], bh / v[3]), ox = bx + (bw - v[2] * k) / 2 - v[0] * k, oy = by + (bh - v[3] * k) / 2 - v[1] * k;
 ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip(); ctx.setTransform(k, 0, 0, k, ox, oy);
 ctx.lineWidth = 1.5 / k; ctx.fillStyle = '#ebe5dc'; ctx.strokeStyle = '#bfb5a6'; const land = new Path2D(atlas.land); ctx.fill(land); ctx.stroke(land);
 const vd = visitedD(); if (vd) { const p = new Path2D(vd); ctx.fillStyle = '#c8161d'; ctx.strokeStyle = '#c8161d'; ctx.lineWidth = 1 / k; ctx.fill(p); ctx.stroke(p); }
 ctx.strokeStyle = '#a99e8e'; ctx.lineWidth = 2 / k; ctx.stroke(new Path2D(atlas.pref));
 if (v[2] > 200) for (const [x, y] of visitedC()) { ctx.beginPath(); ctx.arc(x, y, 11 / k, 0, Math.PI * 2); ctx.fillStyle = '#c8161d'; ctx.fill(); ctx.lineWidth = 3 / k; ctx.strokeStyle = '#fff'; ctx.stroke(); }
 ctx.restore();
 return c;
}
$('#imgMap').onclick = async () => { const b = $('#imgMap'); b.disabled = true; try { await showImage(await mapImage(), '制覇マップの画像', 'menreki-seiha.png'); } catch (e) { toast('画像を作れませんでした。通信を確かめてください。'); } b.disabled = false; };

/* ---------- バックアップ ---------- */
$('#exp').onclick = async () => {
 if (!S.bowls.size && !wants().length) { toast('まだ記録がありません'); return; }
 const data = {app: 'ramen-map', v: 1, at: new Date().toISOString(), shops: [...S.shops.values()], bowls: [...S.bowls.values()], meta: {sc: S.meta.sc || null, wants: wants()}};
 const u = URL.createObjectURL(new Blob([JSON.stringify(data)], {type: 'application/json'})), a = document.createElement('a'); a.href = u; a.download = `menreki-${today()}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
 await saveMeta({bk: {at: Date.now(), n: S.bowls.size}, bkSnooze: null}); render();
 toast('書き出しました。スマホをなくしたときのために、ファイルはiCloud DriveやGoogleドライブなど、スマホの外にも保存しておくと安心です。');
};
/* ときどきバックアップを勧める。記録はこの端末のブラウザの中だけにあり、iPhoneのSafariは7日間開かないサイトのデータを消すことがある
   ・まだ書き出していない：3杯たまったら
   ・書き出したあと：10杯増えたら、または1杯以上増えて30日たったら
   ・「あとで」：7日たつか、あと5杯記録するまで出さない */
const ymd = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const homeApp = () => NATIVE || navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
function bkState() { const b = S.meta.bk, at = b && num(b.at) ? b.at : 0, bs = [...S.bowls.values()]; return {at, nw: bs.filter(x => (x.ts || 0) > at).length, total: bs.length}; }
function bkUI() {
 const {at, nw, total} = bkState(), now = Date.now(), z = S.meta.bkSnooze;
 const need = ready && !demo && !syUser && total > 0 && (at ? nw >= 10 || (nw > 0 && now - at >= 30 * 864e5) : total >= 3);
 const snoozed = z && num(z.t) && now - z.t < 7 * 864e5 && nw < (z.n || 0) + 5;
 $('#bk').hidden = !need || !!snoozed || !$('#first').hidden;
 if (!$('#bk').hidden) $('#bkT').textContent = (at ? `前のバックアップ（${fd(ymd(at))}）から${nw}杯増えました。` : `記録が${total}杯たまりました。`) + '機種変更やブラウザのデータ削除で消えないよう、書き出して保存しておきましょう。' + (/iPhone|iPad/.test(navigator.userAgent) && !homeApp() ? 'ホーム画面に追加すると、さらに消えにくくなります。' : '');
 $('#bkInfo').textContent = at ? `前回のバックアップ：${fd(ymd(at))}（${nw ? `そのあと${nw}杯記録` : 'そのあとの記録はありません'}）` : total ? 'まだ書き出したことがありません' : '';
}
$('#bkGo').onclick = () => $('#exp').click();
/* カメラの位置情報の案内：写真に撮った場所が残っていれば、将来の「昔の写真で実食認証」で使える。
   スマホで1杯以上記録した人に、ほかの案内が出ていないときに一度だけ出す */
const isAndroid = () => /Android/.test(navigator.userAgent);
function camUI() {
 const k = isIOS() ? '設定アプリ →「プライバシーとセキュリティ」→「位置情報サービス」→「カメラ」を「このAppの使用中のみ許可」にし、「正確な位置情報」もオンにします。' : isAndroid() ? 'カメラアプリの設定にある「位置情報を保存」や「位置タグ」（機種によって名前が違います）をオンにします。' : '';
 const show = ready && !demo && !!k && S.bowls.size > 0 && !S.meta.camOk && $('#first').hidden && $('#bk').hidden;
 $('#camTip').hidden = !show;
 if (show) $('#camT').textContent = (PHO ? '写真に撮った場所を残しておくと、あとから昔の写真を記録に入れるとき、店名が自動で入ります。' : '写真に撮った場所を残しておきましょう。今後予定している「昔の写真で実食認証」で使えます。') + k;
}
$('#camOk').onclick = async () => { await saveMeta({camOk: true}); render(); };
$('#bkX').onclick = async () => { await saveMeta({bkSnooze: {t: Date.now(), n: bkState().nw}}); render(); toast('7日たつか、あと5杯記録したら、またお知らせします'); };
$('#imp').onclick = () => { $('#impF').value = ''; $('#impF').click(); };
const cleanShop = s => s && typeof s.id === 'string' && s.name ? {id: str(s.id, 40), name: str(s.name, 60), lat: inJp(s.lat, s.lng) ? s.lat : null, lng: inJp(s.lat, s.lng) ? s.lng : null, pref: PREF.includes(s.pref) ? s.pref : '', area: str(s.area, 30), muni: /^\d{5}$|^-$/.test(s.muni || '') ? s.muni : '', osm: okOsm(s.osm), ts: num(s.ts) ? s.ts : Date.now(), ...(s.va && inJp(s.va.lat, s.va.lng) && ['osm', 'ev'].includes(s.va.k) ? {va: {lat: s.va.lat, lng: s.va.lng, k: s.va.k}} : {})} : null;
const cleanBowl = b => b && typeof b.id === 'string' && typeof b.sid === 'string' ? {id: str(b.id, 40), sid: str(b.sid, 40), dish: str(b.dish, 60), style: SC[b.style] ? b.style : 'その他', score: Math.max(0, Math.min(100, +b.score || 0)) | 0, parts: Array.isArray(b.parts) ? b.parts.slice(0, 6).filter(p => p && p.k).map(p => ({k: str(p.k, 40), n: str(p.n, 12), w: [1,2,3].includes(+p.w) ? +p.w : 1, v: Math.round(Math.max(.5, Math.min(5, +p.v || 1)) * 2) / 2})) : [], memo: str(b.memo, 200), date: /^\d{4}-\d\d-\d\d$/.test(b.date || '') ? b.date : today(), img: okImg(b.img) ? b.img : '', ts: num(b.ts) ? b.ts : Date.now(), v: b.v ? 1 : 0, vd: num(b.vd) ? b.vd : null, pend: b.pend ? 1 : 0, pr: [1,2,3,4].includes(+b.pr) ? +b.pr : 0, wt: [1,2,3,4,5].includes(+b.wt) ? +b.wt : 0, ...(b.old ? {old: 1} : {}), ...(b.ev && inJp(b.ev.lat, b.ev.lng) && /^\d{4}-\d\d-\d\d$/.test(b.ev.d || '') ? {ev: {lat: b.ev.lat, lng: b.ev.lng, acc: Math.max(0, Math.min(5000, +b.ev.acc || 0)), d: b.ev.d}} : {})} : null;
const cleanWant = w => w && typeof w.n === 'string' && w.n.trim() ? {id: typeof w.id === 'string' ? str(w.id, 40) : nid(), n: str(w.n, 60), lat: inJp(w.lat, w.lng) ? w.lat : null, lng: inJp(w.lat, w.lng) ? w.lng : null, osm: okOsm(w.osm), pref: PREF.includes(w.pref) ? w.pref : '', area: str(w.area, 30), muni: /^\d{5}$|^-$/.test(w.muni || '') ? w.muni : '', at: num(w.at) ? w.at : Date.now()} : null;
$('#impF').onchange = async () => {
 const f = $('#impF').files[0]; if (!f) return;
 try {
  const o = JSON.parse(await f.text()); if (!o || o.app !== 'ramen-map' || !Array.isArray(o.shops) || !Array.isArray(o.bowls)) throw 0;
  const sh = o.shops.map(cleanShop).filter(Boolean), ids = new Set([...sh.map(s => s.id), ...S.shops.keys()]), bw = o.bowls.map(cleanBowl).filter(b => b && ids.has(b.sid));
  if (!await conf(`${bw.length}杯の記録を読み込みますか？ 同じ記録は上書きされます。`, '読み込む')) return;
  for (const s of sh) await put('shops', s); for (const b of bw) await put('bowls', b);
  if (!S.meta.sc && o.meta && o.meta.sc) await saveMeta({sc: o.meta.sc});
  if (o.meta && Array.isArray(o.meta.wants)) { const ws = [...wants()]; for (const w of o.meta.wants.slice(0, 300).map(cleanWant).filter(Boolean)) if (!ws.some(v => v.id === w.id || wantHit(v, {name: w.n, osm: w.osm, lat: w.lat, lng: w.lng}))) ws.push(w); await saveMeta({wants: ws.slice(0, 300)}); }
  if (!S.meta.started) await saveMeta({started: true});
  render(); toast(`${bw.length}杯を読み込みました`); enrich();
 } catch (e) { toast('このファイルは読み込めませんでした。書き出したファイルか確かめてください。'); }
};

/* ---------- LINE・インスタの中のブラウザ ----------
   アプリの中のブラウザは「カメラで撮る」の指定を無視し、記録も Safari・Chrome とは別の場所にたまって消えやすい */
const UA = navigator.userAgent, IAB = /\bLine\//i.test(UA) ? 'LINE' : /Instagram/i.test(UA) ? 'インスタ' : /FBAN|FBAV|FB_IAB/.test(UA) ? 'Facebook' : '';
let iabOff = false; try { iabOff = !!sessionStorage.getItem('ramen-map.iab'); } catch (e) {}
function iabUI() {
 const p = $('#iab'); p.hidden = !IAB || iabOff; if (p.hidden) return;
 $('#iabT').textContent = `${IAB}の中で開いています。ここでは「一杯を撮る」でカメラがすぐ開かず、記録も消えやすいです。SafariやChromeで開き直してください。` + (IAB === 'LINE' ? '' : '右上の「…」か「︙」のメニューから、ブラウザで開けます。') + (S.bowls.size ? 'ここで付けた記録は、先に「制覇」画面の「書き出す」で保存し、開き直した先で「読み込む」を押すと移せます。' : '');
 $('#iabGo').hidden = IAB !== 'LINE';
}
$('#iabGo').onclick = () => { const u = new URL(location.href); u.searchParams.set('openExternalBrowser', '1'); location.href = u.toString(); };
$('#iabX').onclick = () => { iabOff = true; try { sessionStorage.setItem('ramen-map.iab', '1'); } catch (e) {} iabUI(); };

/* ---------- アカウントと同期（Supabase） ----------
   ログインすると、記録をサーバーにも保存する。ログインしなければ、これまでどおり端末の中だけで動く。
   ・ここに置くのは公開してよい値だけ（プロジェクトのURLと publishable key）。記録は行単位のセキュリティ（RLS）で本人しか読めない
   ・端末で直した記録は「送る列」（SQ）に入れ、少し待ってからまとめて送る。受け取るのは前回から変わった分だけ
   ・同じ記録を2台で直したときは、あとで直したほう（up が大きいほう）を残す
   ・写真はサーバーの bowl-img に「ユーザーID/記録ID_写真の印.jpg」で置く。写真を撮り直すと印が変わり、古い写真は消す */
const SBC = {url: 'https://xjywnrojfosfpsimhcgu.supabase.co', key: 'sb_publishable_ZUju8apWHRky1tuRIL6LBA_G6msL8bO'};
const SB_JS = {src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js', sri: 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7'};
const LSY = 'ramen-map.sync', LSQ = 'ramen-map.syncq', LSI = 'ramen-map.syncimg', KIND = {shops: 'shop', bowls: 'bowl'}, COLL = {shop: 'shops', bowl: 'bowls', meta: 'meta'};
const lsGet = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let sb = null, sbP = null, syUser = null, syBusy = null, syAgain = false, syT = 0, syErr = '', syMsg = '', imgBusy = false;
/* SY：この端末がつながっているアカウント {uid, cur：受け取りの目印, at：最後に同期した時刻}
   SQ：送る列 {"bowls<TAB>記録ID": 直した時刻（消したときはマイナス）}　SI：サーバーにある写真の印 {記録ID: 印} */
let SY = lsGet(LSY), SQ = lsGet(LSQ) || {}, SI = lsGet(LSI) || {};
/* アプリの中では、Googleが中の画面でのログインを断るため、専用の開き方を作るまで出さない */
const acctOn = () => !NATIVE && !!(SBC.url && SBC.key);
const acLinked = () => !!(SY && SY.uid);
const saveSy = () => { lsSet(LSY, SY); lsSet(LSQ, SQ); lsSet(LSI, SI); };
function mark(c, id, t) { if (!acLinked()) return; SQ[c + '\t' + id] = t; lsSet(LSQ, SQ); clearTimeout(syT); syT = setTimeout(() => { sync(); }, 2500); }
const ihash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36) + s.length.toString(36); };
const imgPath = (id, ih) => `${SY.uid}/${/^[A-Za-z0-9_-]+$/.test(id) ? id : 'h' + ihash(id)}_${ih}.jpg`;
const okGot = x => x && typeof x.id === 'string' && typeof x.t === 'string' && Array.isArray(x.i);
const fdt = t => { const d = new Date(t); return `${fd(ymd(t))} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const authErr = e => e && (e.status === 401 || e.code === 'PGRST301' || /JWT|not signed in/i.test(e.message || ''));

function loadSB() {
 if (!sbP) sbP = new Promise((ok, ng) => { const s = document.createElement('script'); s.src = SB_JS.src; s.integrity = SB_JS.sri; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error('load')); }; document.head.append(s); })
  .then(() => { sb = window.supabase.createClient(SBC.url, SBC.key, {auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'menreki-auth'}}); return sb; })
  .catch(e => { sbP = null; throw e; });
 return sbP;
}

/* 起動したとき：Googleから戻ってきたところか、前にログインした端末なら、つなぎ直して同期する */
async function acctInit() {
 if (!acctOn()) { acctUI(); return; }
 // サーバー側で失敗したときは、「#error=…」の形で戻ってくる
 const h = new URLSearchParams(location.hash.slice(1));
 if (h.has('error') || h.has('error_description')) {
  history.replaceState(null, '', location.pathname + location.search + '#stats'); go('stats');
  toast(h.get('error') === 'access_denied' ? 'ログインを取りやめました' : 'ログインを最後まで終えられませんでした。少し待ってから、もう一度「Googleでログイン」を押してください。');
 }
 const q = new URLSearchParams(location.search), back = q.has('code') || q.has('error') || q.has('error_description');
 if (!back && !acLinked()) { acctUI(); return; }
 try { await loadSB(); } catch (e) { syErr = 'net'; acctUI(); return; }
 let ses = null; try { ses = (await sb.auth.getSession()).data.session; } catch (e) {}
 if (back) {
  const u = new URL(location.href); ['code', 'error', 'error_code', 'error_description', 'state'].forEach(k => u.searchParams.delete(k)); history.replaceState(null, '', u.pathname + u.search + u.hash);
  if (ses) go('stats'); else toast(q.get('error') === 'access_denied' ? 'ログインを取りやめました' : 'ログインを最後まで終えられませんでした。もう一度「Googleでログイン」を押してください。');
 }
 sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT') { syUser = null; acctUI(); } else if (s && s.user) syUser = s.user; });
 document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && syUser) sync(); });
 addEventListener('online', () => { if (syUser) sync(); });
 await onSession(ses);
}
async function onSession(ses) {
 const u = ses && ses.user;
 if (u && acLinked() && SY.uid !== u.id) {
  const keep = await conf('この端末には、前にログインしていた別のアカウントの記録があります。いまのアカウントにも入れますか？「やめる」を選ぶと、この端末の記録を消してから、いまのアカウントの記録を受け取ります。', '入れる');
  if (!keep) await wipeLocal();
  SY = null;
 }
 if (u && !acLinked()) { SY = {uid: u.id, cur: '', at: 0}; SQ = {}; SI = {}; saveSy(); }
 syUser = u || null; acctUI();
 if (u) { await sync(); loadProf().catch(() => {}); if (SY && SY.at && !S.meta.acctHi) { await saveMeta({acctHi: true}); toast('ログインしました。記録はサーバーにも保存されます。'); } }
}

/* 同期：受け取る → 送る。同期中に呼ばれたら、終わってからもう一度 */
function sync() {
 if (!sb || !syUser || !acLinked()) return Promise.resolve();
 if (syBusy) { syAgain = true; return syBusy; }
 clearTimeout(syT);
 syBusy = (async () => {
  try { syErr = ''; syMsg = '同期しています…'; acctUI(); await pull(); await push(); SY.at = Date.now(); }
  catch (e) { if (authErr(e)) { syUser = null; syErr = 'login'; } else syErr = 'net'; }
  finally { saveSy(); syBusy = null; syMsg = ''; acctUI(); if (syAgain) { syAgain = false; setTimeout(() => { sync(); }, 300); } else { getImgs(); sendGone(); } }
 })();
 return syBusy;
}
async function pull() {
 const first = !SY.cur;
 /* 目印より少し前から受け取り直す（ほぼ同時に届いた記録を取りこぼさないため）。同じ記録は二度目は何もしない */
 const since = first ? '1970-01-01T00:00:00Z' : new Date(Date.parse(SY.cur.slice(0, 19) + 'Z') - 120000).toISOString();
 const rows = [];
 for (let from = 0; ; from += 1000) {
  const {data, error} = await sb.from('records').select('kind,id,data,deleted,up,updated_at').gt('updated_at', since).order('updated_at').order('kind').order('id').range(from, from + 999);
  if (error) throw error; rows.push(...data); if (data.length < 1000) break;
 }
 let max = SY.cur || '', got = 0;
 for (const r of rows) { if (r.updated_at > max) max = r.updated_at; if (await apply(r, first)) got++; }
 if (first) queueAll(rows);
 /* 何も受け取らなかったら、次はサーバーの時計で目印を付け直すため、いちばん古い時刻にしておく */
 SY.cur = max || '1970-01-01T00:00:00Z';
 if (got) { if (S.bowls.size && !S.meta.started) await saveMeta({started: true}); render(); enrich(); }
}
/* サーバーの1件を端末に入れる。入れたら true */
async function apply(r, first) {
 const c = COLL[r.kind]; if (!c) return false;
 const qk = c + '\t' + r.id, q = SQ[qk];
 if (q && Math.abs(q) > r.up) return false; // 端末のほうが新しく直している（このあと送る）
 if (c === 'meta') return applyMeta(r, first);
 const loc = S[c].get(r.id), lup = loc ? loc.up || loc.ts || 0 : 0;
 if (loc && lup >= r.up) return false;
 delete SQ[qk];
 if (r.deleted) { if (!loc) return false; S[c].delete(r.id); await store.del(c, r.id); if (c === 'bowls') delete SI[r.id]; return true; }
 const x = c === 'shops' ? cleanShop(r.data) : cleanBowl(r.data); if (!x || x.id !== r.id) return false;
 x.up = r.up;
 if (c === 'bowls') { const ih = r.data && typeof r.data.ih === 'string' ? r.data.ih.slice(0, 24) : ''; if (ih) { x.ih = ih; SI[r.id] = ih; if (loc && loc.img && ihash(loc.img) === ih) x.img = loc.img; } else delete SI[r.id]; }
 S[c].set(x.id, x); await store.put(c, x); return true;
}
async function applyMeta(r, first) {
 const k = r.id; if (!SYNC_META.includes(k)) return false;
 const lup = (S.meta.mu || {})[k] || 0, raw = r.deleted || !r.data ? null : r.data.v;
 const val = k === 'wants' ? (Array.isArray(raw) ? raw.slice(0, 300).map(cleanWant).filter(Boolean) : null) : k === 'got' ? (Array.isArray(raw) ? raw.filter(okGot).slice(0, 20) : null) : raw && typeof raw === 'object' ? raw : null;
 let v = val, up = r.up;
 /* 初めての同期では、行きたいリストと保存したランキングは、端末とサーバーの両方を合わせる */
 if (first && k !== 'sc' && Array.isArray(S.meta[k]) && S.meta[k].length) {
  const mine = S.meta[k], ids = new Set(mine.map(x => x.id)), add = (val || []).filter(x => !ids.has(x.id));
  v = [...mine, ...add].slice(0, k === 'wants' ? 300 : 20);
  if (v.length > (val || []).length) { up = Date.now(); SQ['meta\t' + k] = up; }
 } else if (lup >= r.up) return false;
 S.meta = {...S.meta, [k]: v, mu: {...(S.meta.mu || {}), [k]: up}};
 if (up === r.up) delete SQ['meta\t' + k];
 await store.meta(); return true;
}
/* 初めての同期：サーバーにない記録と、端末のほうが新しい記録を、送る列に入れる */
function queueAll(rows) {
 const rem = new Map(rows.map(r => [r.kind + '\t' + r.id, r]));
 for (const c of ['shops', 'bowls']) for (const o of S[c].values()) { const r = rem.get(KIND[c] + '\t' + o.id), u = o.up || o.ts || 1; if (!r || u > r.up) SQ[c + '\t' + o.id] = u; }
 const mu = {...(S.meta.mu || {})};
 for (const k of SYNC_META) { if (S.meta[k] == null || SQ['meta\t' + k]) continue; const r = rem.get('meta\t' + k), u = mu[k] || Date.now(); if (!r || u > r.up) { SQ['meta\t' + k] = u; mu[k] = u; } }
 S.meta = {...S.meta, mu}; store.meta();
}
async function push() {
 const keys = Object.keys(SQ); if (!keys.length) return;
 const rows = [], snap = {};
 for (const k of keys) {
  const t = SQ[k], i = k.indexOf('\t'), c = k.slice(0, i), id = k.slice(i + 1); snap[k] = t;
  if (c === 'meta') { const v = S.meta[id]; rows.push({kind: 'meta', id, data: v == null ? null : {v}, deleted: v == null, up: Math.abs(t)}); continue; }
  if (!KIND[c]) { delete SQ[k]; continue; }
  const o = t > 0 ? S[c].get(id) : null;
  if (!o) { if (c === 'bowls' && SI[id]) await imgDel(id); rows.push({kind: KIND[c], id, data: null, deleted: true, up: Math.abs(t)}); continue; }
  const d = {...o}; delete d.img; delete d.up; delete d.ih;
  if (c === 'bowls') { const ih = o.img ? ihash(o.img) : o.ih || ''; if (ih) { d.ih = ih; if (o.img && SI[id] !== ih) await imgUp(id, o.img, ih); } else if (SI[id]) await imgDel(id); }
  rows.push({kind: KIND[c], id, data: d, deleted: false, up: o.up || Math.abs(t)});
 }
 for (let i = 0; i < rows.length; i += 100) {
  const part = rows.slice(i, i + 100), {error} = await sb.rpc('push_records', {rows: part}); if (error) throw error;
  for (const r of part) { const k = COLL[r.kind] + '\t' + r.id; if (SQ[k] === snap[k]) delete SQ[k]; }
  lsSet(LSQ, SQ);
 }
}
async function imgUp(id, img, ih) {
 const blob = await (await fetch(img)).blob();
 const {error} = await sb.storage.from('bowl-img').upload(imgPath(id, ih), blob, {upsert: true, contentType: 'image/jpeg'}); if (error) throw error;
 const old = SI[id]; SI[id] = ih; lsSet(LSI, SI);
 if (old && old !== ih) await sb.storage.from('bowl-img').remove([imgPath(id, old)]);
}
async function imgDel(id) { const ih = SI[id]; if (!ih) return; const {error} = await sb.storage.from('bowl-img').remove([imgPath(id, ih)]); if (error) throw error; delete SI[id]; lsSet(LSI, SI); }
/* ほかの端末で撮った写真を受け取る（4枚ずつ並べて） */
const imgMiss = new Set();
async function getImgs() {
 if (imgBusy || !sb || !syUser) return;
 const need = [...S.bowls.values()].filter(b => b.ih && !b.img && !imgMiss.has(b.id + b.ih)); if (!need.length) return;
 imgBusy = true; let n = 0;
 const one = async b => {
  const {data, error} = await sb.storage.from('bowl-img').download(imgPath(b.id, b.ih));
  n++; if (n % 4 === 0) { syMsg = `写真を受け取っています（${n}/${need.length}）`; acctUI(); }
  if (error || !data) { imgMiss.add(b.id + b.ih); return; }
  const url = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(''); fr.readAsDataURL(new Blob([data], {type: 'image/jpeg'})); });
  const cur = S.bowls.get(b.id); if (!cur || cur.ih !== b.ih || cur.img || !okImg(url)) return;
  const x = {...cur, img: url}; S.bowls.set(x.id, x); await store.put('bowls', x);
 };
 try { for (let i = 0; i < need.length; i += 4) { await Promise.all(need.slice(i, i + 4).map(b => one(b).catch(() => imgMiss.add(b.id + b.ih)))); if (i % 20 === 0) render(); } }
 finally { imgBusy = false; syMsg = ''; render(); }
}
/* この端末から記録を消す（ログアウトのとき・別のアカウントに切り替えるとき） */
async function wipeLocal() {
 S.shops.clear(); S.bowls.clear(); await store.clear(); lsSet(LAV, null);
 const m = {...S.meta}; [...SYNC_META, 'mu', 'bk', 'bkSnooze', 'acctHi'].forEach(k => delete m[k]); S.meta = m; await store.meta();
 sel = null; render();
}
async function login() {
 if (IAB) { toast(`${IAB}の中ではGoogleでログインできません。SafariやChromeで開き直してください。`); return; }
 const b = $('#acGo'); b.disabled = true;
 try { await loadSB(); const {error} = await sb.auth.signInWithOAuth({provider: 'google', options: {redirectTo: APP_URL}}); if (error) throw error; }
 catch (e) { b.disabled = false; toast('ログインを始められませんでした。通信を確かめてください。'); }
}
async function logout() {
 if (!await conf('ログアウトすると、この端末からは記録が消えます。記録はサーバーに残っていて、もう一度ログインすると戻ります。', 'ログアウト')) return;
 await sync();
 if (Object.keys(SQ).length) { toast('まだサーバーに送れていない記録があります。通信できるところで、もう一度ためしてください。'); return; }
 try { await sb.auth.signOut({scope: 'local'}); } catch (e) {}
 SY = null; SQ = {}; SI = {}; saveSy(); syUser = null; await wipeLocal(); toast('ログアウトしました');
}
async function delAcct() {
 if (!await conf('アカウントと、サーバーに保存した記録・写真をすべて消します。元に戻せません。この端末の記録は残ります。', 'アカウントを消す')) return;
 const B = sb.storage.from('bowl-img');
 try {
  for (const Bk of [B, sb.storage.from('avatar')]) for (;;) { const {data, error} = await Bk.list(SY.uid, {limit: 1000}); if (error) throw error; if (!data.length) break; const r = await Bk.remove(data.map(f => SY.uid + '/' + f.name)); if (r.error) throw r.error; if (data.length < 1000) break; }
  const {error} = await sb.rpc('delete_my_account'); if (error) throw error;
 } catch (e) { toast('消せませんでした。通信を確かめて、もう一度ためしてください。'); return; }
 try { await sb.auth.signOut({scope: 'local'}); } catch (e) {}
 SY = null; SQ = {}; SI = {}; saveSy(); syUser = null; render(); toast('アカウントを消しました。この端末の記録は残っています。');
}
function acctUI() {
 const box = $('#acct'); if (!box) return;
 const inn = !!syUser, lost = !inn && acLinked();
 $('#bkLead').textContent = inn ? '記録はサーバーにも保存されています。念のため、ファイルに書き出しておくこともできます。' : '記録はこの端末のブラウザの中だけにあります。機種変更やブラウザのデータ削除で消えるので、ときどき書き出して保存してください。';
 if (acctOn()) $('#firstT').textContent = inn ? '記録はサーバーにも保存されています。' : '記録はこの端末のブラウザの中だけに保存されます。「制覇」画面からGoogleでログインすると、サーバーにも保存されて、機種変更をしても消えません。';
 box.hidden = !acctOn(); if (box.hidden) return;
 $('#acOut').hidden = inn; $('#acIn').hidden = !inn;
 if (!inn) {
  const n = Object.keys(SQ).length;
  $('#acLead').textContent = lost ? `ログインが切れています。もう一度ログインすると、${n ? `この端末で付けた${n}件の記録も` : '記録が'}サーバーに保存されます。` : 'ログインすると、記録がサーバーにも保存されます。機種変更やブラウザのデータ削除でも消えず、ほかのスマホやパソコンでも同じ記録を使えます。';
  $('#acGo').textContent = lost ? 'もう一度ログイン' : 'Googleでログイン';
  return;
 }
 const m = syUser.user_metadata || {}, n = Object.keys(SQ).length;
 $('#acWho').textContent = [m.full_name || m.name || '', syUser.email || ''].filter(Boolean).join('　');
 $('#acSt').textContent = syMsg || (syErr === 'net' ? `通信できず、まだ${n}件を送れていません。電波のよいところで「今すぐ同期」を押してください。` : n ? `送る準備をしています（${n}件）` : SY && SY.at ? `サーバーに保存ずみ（${fdt(SY.at)}に同期）` : '');
 $('#acSync').disabled = !!syBusy;
 const p = prof(), dm = daime(p);
 $('#pcIc').innerHTML = pfBowl(p ? p.rim : 0, p ? avUrl(p.av) : '', 56);
 $('#pcNo').textContent = dm; $('#pcNo').hidden = !dm;
 $('#pcNick').textContent = p ? p.nick : 'あだ名はまだありません'; $('#pcNick').classList.toggle('mut', !p);
 $('#pcTi').textContent = p && p.title || ''; $('#pcTi').hidden = !(p && p.title);
 $('#pfEd').textContent = p ? '変える' : 'あだ名を決める';
}
$('#acGo').onclick = login;
$('#acSync').onclick = () => { syErr = ''; sync(); };
$('#acOutB').onclick = logout;
$('#acDel').onclick = delAcct;

/* ---------- プロフィール（ほかの人に見える顔：あだ名・どんぶり・称号） ----------
   ・サーバーの save_profile / my_profile / delete_profile だけで読み書きする。今は本人しか読めない
   ・同じあだ名の人が2人以上いると、付けた順に「初代」「2代目」…と出す（番号は使い回さない）
   ・どんぶりの縁は、見せる称号の格で決まる。中の写真は、自分の記録の写真から選ぶ（avatar/ユーザーID/印.jpg） */
const LAV = 'ramen-map.avatar';
const RIMS = [['白無地', '#efefef', ''], ['赤の雷紋', '#a32d2d', '#fcebeb'], ['藍の雷紋', '#185fa5', '#e6f1fb'], ['金の雷紋', '#ba7517', '#fac775'], ['黒漆に金', '#2c2c2c', '#ef9f27'], ['朱塗りに金', '#d85a30', '#fac775'], ['金の龍', '#ef9f27', '#412402']];
const RIM_K = {sh1: 0, sh10: 1, sh50: 2, sh100: 3, sh300: 4, sh500: 5, sh1000: 6, pf5: 1, pf24: 2, pf47: 3, all10: 3, crown3: 4};
const rimOf = k => { if (!k) return 0; if (k in RIM_K) return RIM_K[k]; const m = /^st.+?(10|50|100)$/.exec(k); return m ? {10: 1, 50: 2, 100: 3}[m[1]] : 0; };
const prof = () => SY && SY.prof || null;
const avUrl = av => { const c = lsGet(LAV); return av && c && c.av === av && okImg(c.url) ? c.url : ''; };
const daime = p => p && p.of >= 2 ? (p.no === 1 ? '初代' : `${p.no}代目`) : '';
const toData = bl => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(''); fr.readAsDataURL(bl); });
let bwN = 0;
function pfBowl(rim, img, px) {
 const [n, c, p] = RIMS[rim] || RIMS[0], id = 'pfc' + (++bwN);
 return `<svg class="pfb" width="${px}" height="${px}" viewBox="0 0 64 64" role="img" aria-label="${n}のどんぶり"><circle cx="32" cy="32" r="31" fill="${c}"${p ? '' : ' stroke="#b3b3b3"'}/>`
  + (p ? `<circle cx="32" cy="32" r="27.5" fill="none" stroke="${p}" stroke-width="2.5" stroke-dasharray="3 2.2"/>` : '') + (rim === 6 ? '<circle cx="32" cy="32" r="30" fill="none" stroke="#854f0b"/>' : '')
  + (okImg(img) ? `<clipPath id="${id}"><circle cx="32" cy="32" r="24"/></clipPath><image href="${img}" x="8" y="8" width="48" height="48" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
   : '<circle cx="32" cy="32" r="24" fill="#fac775"/><path d="M16 34q8-6 16 0t16 0M17 40q8-6 15 0t15 0" stroke="#ef9f27" stroke-width="2" fill="none"/><circle cx="25" cy="25" r="5" fill="#fff"/><path d="M23 25a2 2 0 1 1 3 1" stroke="#ed93b1" stroke-width="1.4" fill="none"/><ellipse cx="39" cy="24" rx="6" ry="4.5" fill="#993c1d"/><rect x="36" y="38" width="9" height="9" rx="1" fill="#2c2c2c" transform="rotate(-12 40 42)"/>')
  + '</svg>';
}
/* あだ名の形をそろえて確かめる（サーバーでも同じように確かめる） */
const nkNorm = s => String(s || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
const NK_BAD = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>@/\\]/;
const NK_RES = /麺歴|めんれき|メンレキ|menreki|運営|公式|管理|admin|official|staff|support|supabase|google|ちんこ|チンコ|ちんぽ|チンポ|まんこ|マンコ|sex|fuck|死ね|殺す/;
function nkCheck(s) {
 const n = [...s].length;
 if (n < 2) return 'あだ名は2文字以上にしてください。';
 if (n > 12) return `あだ名は12文字までです（いま${n}文字）。`;
 if (NK_BAD.test(s)) return '使えない文字が入っています（< > @ / \\ など）。';
 if (NK_RES.test(s.replace(/ /g, '').toLowerCase())) return 'そのあだ名は使えません。ほかの名前にしてください。';
 return '';
}
/* 本名を付けさせない。ログインに使ったアカウントの名前（この端末の中だけで比べる）と同じなら止める。
   ほかは機械では決められないので、名字と名前に見えるときに一度たずねる */
const NK_SEI = /^(?:佐藤|鈴木|高橋|田中|伊藤|渡辺|渡邊|渡部|山本|中村|小林|加藤|吉田|山田|佐々木|山口|松本|井上|木村|斎藤|斉藤|齋藤|清水|山崎|阿部|池田|橋本|山下|石川|中島|前田|藤田|小川|後藤|岡田|長谷川|村上|近藤|石井|坂本|遠藤|青木|藤井|西村|福田|太田|三浦|藤原|岡本|松田|中川|中野|原田|小野|田村|竹内|金子|和田|中山|石田|上田|森田|柴田|酒井|工藤|横山|宮崎|宮本|内田|高木|安藤|谷口|大野|丸山|今井|高田|藤本|武田|村田|上野|杉山|増田|平野|大塚|千葉|久保|松井|小島|岩崎|桜井|野口|松尾|野村|木下|菊地|菊池|佐野|大西|杉本|新井|浜田|古川|市川|水野|小松|島田|小山|高野|西田|山内|西川|五十嵐|北村|安田|中田|川口|平田|川崎|飯田|本田|久保田|吉川|沢田|関口|服部|川上|永井|松岡|田口|山中|森本|土屋|矢野|秋山|石原|松下|大橋|荒井|吉村|馬場|小池|浅野|荒木|大久保|野田|田辺|川村|星野|黒田|尾崎|望月|永田|熊谷|内藤|松村|西山|大谷|平井|大島|岩田|片山|本間|早川|横田|岡崎|荒川|大石|鎌田|成田|宮田|小田|石橋|篠原|高山|須藤|萩原|大沢|小沢|小西|栗原|伊東|松原|三宅|福井|大森|奥村|内山|片岡)[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]{1,4}$/u;
const nkFlat = s => nkNorm(s).toLowerCase().replace(/[\s・.,_\-]/g, '');
function nkReal(s) {
 const m = syUser && syUser.user_metadata || {}, k = nkFlat(s);
 for (const v of [m.full_name, m.name, `${m.family_name || ''} ${m.given_name || ''}`]) {
  const ps = nkNorm(v).split(/[\s・.,_\-]+/).map(nkFlat).filter(x => [...x].length > 1);
  if (ps.includes(k) || [ps, [...ps].reverse()].some(a => a.join('').length > 3 && k.includes(a.join('')))) return true;
 }
 return false;
}
const nkLike = s => /^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]{1,5} [\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]{1,5}$/u.test(s) || NK_SEI.test(s);
const pfMsg = e => { const m = e && e.message || ''; return /nick_len/.test(m) ? 'あだ名は2〜12文字にしてください。' : /nick_chars/.test(m) ? '使えない文字が入っています。' : /nick_reserved/.test(m) ? 'そのあだ名は使えません。ほかの名前にしてください。' : authErr(e) ? 'ログインが切れています。もう一度ログインしてください。' : '保存できませんでした。通信を確かめて、もう一度ためしてください。'; };

/* サーバーからプロフィールを受け取る。写真が変わっていたら受け取り直す */
async function loadProf() {
 if (!sb || !syUser || !SY) return;
 const {data, error} = await sb.rpc('my_profile'); if (error) return;
 SY.prof = data || null; saveSy();
 const p = SY.prof;
 if (p && p.av && !avUrl(p.av)) {
  const r = await sb.storage.from('avatar').download(`${SY.uid}/${p.av}.jpg`);
  if (!r.error && r.data) { const url = await toData(new Blob([r.data], {type: 'image/jpeg'})); if (okImg(url)) lsSet(LAV, {av: p.av, url}); }
 }
 acctUI();
}
/* 選んだ写真を、まんなかの正方形に切って小さくする */
function sqJpeg(src, px) {
 return new Promise((ok, ng) => { const im = new Image(); im.onload = () => { const s = Math.min(im.width, im.height), cv = document.createElement('canvas'); cv.width = cv.height = px; cv.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, px, px); cv.toBlob(b => b ? ok(b) : ng(new Error('jpeg')), 'image/jpeg', .85); }; im.onerror = () => ng(new Error('img')); im.src = src; });
}

let pfD = null, nkOk = '';
function openPf() {
 if (!syUser || !SY) return;
 const p = prof() || {}, D = agg(S);
 const ts = titles(D).done.filter(t => !t.rg).map(t => ({k: t.k, n: t.n, rim: rimOf(t.k), need: t.need})).sort((a, b) => b.rim - a.rim || b.need - a.need);
 const bs = [...S.bowls.values()].filter(b => okImg(b.img)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.ts - a.ts).slice(0, 60);
 pfD = {ts, bs, n: D.length, tk: ts.some(t => t.k === p.title_k) ? p.title_k : '', av: p.av || null, img: avUrl(p.av), pick: null};
 $('#pfIn').value = p.nick || ''; $('#pfDel').hidden = !p.nick; $('#pfErr').hidden = true;
 $('#pfTis').innerHTML = `<button type="button" class="chip" data-k="">出さない</button>` + ts.map(t => `<button type="button" class="chip" data-k="${esc(t.k)}">${pfBowl(t.rim, '', 20)}${esc(t.n)}</button>`).join('');
 $('#pfTiNone').hidden = ts.length > 0;
 const box = $('#pfPhs'); box.textContent = '';
 const add = (img, lab) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pfPh'; b.setAttribute('aria-label', lab); b.innerHTML = img ? '' : pfBowl(0, '', 44); if (img) { const i = document.createElement('img'); i.src = img; i.alt = ''; b.append(i); } box.append(b); return b; };
 add('', '絵のどんぶり').dataset.pk = '';
 if (pfD.img) add(pfD.img, 'いまの写真').dataset.pk = 'cur';
 bs.forEach((b, i) => { const s = S.shops.get(b.sid); add(b.img, `${s ? s.name : ''} ${b.dish || b.style}`).dataset.pk = String(i); });
 $('#pfPhNone').hidden = bs.length > 0;
 pfUI(); $('#dPf').showModal();
}
const pfImg = () => pfD.pick === null ? pfD.img : pfD.pick === '' ? '' : pfD.pick === 'cur' ? pfD.img : pfD.bs[+pfD.pick].img;
function pfUI() {
 const p = prof(), s = nkNorm($('#pfIn').value), rim = rimOf(pfD.tk), t = pfD.ts.find(x => x.k === pfD.tk), pk = pfD.pick === null ? (pfD.img ? 'cur' : '') : pfD.pick;
 $('#pvIc').innerHTML = pfBowl(rim, pfImg(), 40);
 $('#pvNick').textContent = s || 'あだ名';
 const dm = p && s && nkNorm(p.nick).replace(/ /g, '').toLowerCase() === s.replace(/ /g, '').toLowerCase() ? daime(p) : '';
 $('#pvNo').textContent = dm; $('#pvNo').hidden = !dm;
 $('#pvTi').textContent = t ? t.n : ''; $('#pvTi').hidden = !t;
 $('#pvCnt').textContent = pfD.n + '軒';
 $$('#pfTis .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === pfD.tk));
 $$('#pfPhs .pfPh').forEach(b => b.setAttribute('aria-pressed', b.dataset.pk === pk));
}
const pfErr = m => { $('#pfErr').textContent = m; $('#pfErr').hidden = !m; };
$('#pfEd').onclick = openPf;
$('#pfIn').oninput = () => { pfErr(''); pfUI(); };
$('#pfTis').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; pfD.tk = b.dataset.k; pfUI(); };
$('#pfPhs').onclick = e => { const b = e.target.closest('.pfPh'); if (!b) return; pfD.pick = b.dataset.pk; pfUI(); };
$('#pfX').onclick = $('#pfCancel').onclick = () => $('#dPf').close();
$('#fPf').onsubmit = async ev => {
 ev.preventDefault();
 const s = nkNorm($('#pfIn').value), e = nkCheck(s) || (nkReal(s) ? '本名は使えません。ログインに使ったアカウントの名前とは別の、あだ名にしてください。' : ''); if (e) { pfErr(e); $('#pfIn').focus(); return; }
 if (nkLike(s) && s !== nkOk) { if (!await conf(`「${s}」は、名字と名前のように見えます。本名は使えません。本名でなければ、このまま使えます。`, 'このまま使う')) { $('#pfIn').focus(); return; } nkOk = s; }
 const btn = $('#pfOk'), old = prof() && prof().av, t = pfD.ts.find(x => x.k === pfD.tk);
 let up = null, av = pfD.av, url = pfD.img;
 btn.disabled = true;
 try {
  if (pfD.pick !== null && pfD.pick !== 'cur') {
   if (pfD.pick === '') { av = null; url = ''; }
   else { const bl = await sqJpeg(pfImg(), 240); up = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); const r = await sb.storage.from('avatar').upload(`${SY.uid}/${up}.jpg`, bl, {contentType: 'image/jpeg', upsert: false}); if (r.error) throw r.error; av = up; url = await toData(bl); }
  }
  const {data, error} = await sb.rpc('save_profile', {p_nick: s, p_title_k: t ? t.k : null, p_title: t ? t.n : null, p_rim: rimOf(t && t.k), p_av: av});
  if (error) throw error;
  SY.prof = data; saveSy();
  if (av && okImg(url)) lsSet(LAV, {av, url}); else lsSet(LAV, null);
  if (old && old !== av) sb.storage.from('avatar').remove([`${SY.uid}/${old}.jpg`]).catch(() => {});
  acctUI(); $('#dPf').close();
  toast(`プロフィールを保存しました。${daime(data) ? `あなたは「${daime(data)} ${data.nick}」です。` : ''}`);
 } catch (err) {
  if (up) sb.storage.from('avatar').remove([`${SY.uid}/${up}.jpg`]).catch(() => {});
  pfErr(pfMsg(err));
 } finally { btn.disabled = false; }
};
$('#pfDel').onclick = async () => {
 if (!await conf('プロフィールを消しますか？あだ名とどんぶりの写真が消えます。同じあだ名をあとで付け直すと、新しい「◯代目」になります。', '消す')) return;
 const old = prof() && prof().av, btn = $('#pfDel');
 btn.disabled = true;
 try { const {error} = await sb.rpc('delete_profile'); if (error) throw error; }
 catch (e) { pfErr('消せませんでした。通信を確かめて、もう一度ためしてください。'); return; }
 finally { btn.disabled = false; }
 if (old) sb.storage.from('avatar').remove([`${SY.uid}/${old}.jpg`]).catch(() => {});
 SY.prof = null; saveSy(); lsSet(LAV, null); acctUI(); $('#dPf').close(); toast('プロフィールを消しました');
};

/* ---------- 通知・確認 ---------- */
let tT = 0, tU = null;
function toast(m, u, lab) { $('#tMsg').textContent = m; tU = u || null; $('#tUndo').hidden = !u; $('#tUndo').textContent = lab || '元に戻す'; $('#toast').hidden = false; clearTimeout(tT); tT = setTimeout(() => { $('#toast').hidden = true; tU = null; }, u || m.length > 40 ? 6000 : 3800); }
$('#tUndo').onclick = () => { const f = tU; $('#toast').hidden = true; tU = null; if (f) f(); };
function conf(msg, ok) { return new Promise(r => { const d = $('#dConf'); $('#cfM').textContent = msg; $('#cfOk').textContent = ok || '消す'; d.returnValue = ''; d.onclose = () => r(d.returnValue === 'ok'); d.showModal(); }); }
$('#hideDemo').onclick = async () => { await saveMeta({started: true}); render(); fitPts([]); };
$('#firstOk').onclick = async () => { await saveMeta({firstOk: true}); render(); };

/* ---------- 画面の切り替え ---------- */
const SECS = ['map', 'ranking', 'stats', 'view'];
function show(v) {
 if (!SECS.includes(v) || (v === 'view' && !view)) v = 'map'; if (pickCb && v !== 'map') endPick(false);
 curSec = v; SECS.forEach(x => { $('#v-' + x).hidden = x !== v; }); $$('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === v ? 'page' : 'false'));
 render();
 if (v === 'map' && map) requestAnimationFrame(() => { map.invalidateSize(); const f = pendFit; pendFit = null; if (f) { fitted = true; f(); } else if (!fitted && ready) { fitted = true; fitDense(A.filter(match)); } });
}
/* 地図の画面に移ってから、地図の大きさが決まったあとで動かす */
let pendFit = null;
function toMap(fn) { pendFit = fn || null; go('map'); }
function go(v) { if (location.hash.slice(1) !== v) location.hash = v; else show(v); }
async function route() {
 const h = location.hash.slice(1);
 if (h.startsWith('r=')) { try { view = cleanView(await unpack(h.slice(2))); show('view'); } catch (e) { toast('ランキングのリンクを読めませんでした'); show('map'); } return; }
 show(h);
}
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
addEventListener('hashchange', route);

/* ---------- はじめに ---------- */
(async () => {
 initMap();
 await store.load(); ready = true;
 await route();
 enrich();
 acctInit();
})();
})();
