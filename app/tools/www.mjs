/* ウェブ版のファイルを、アプリの中に入れる形（www フォルダ）にそろえる。
   ・地図の部品（Leaflet）は、よそから読まずにアプリの中に入れる
   ・CHECK=1 のときだけ、動作確認用の app/check/check.js も入れる（お店に出すアプリには入れない） */
import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..'), web = join(app, '..'), out = join(app, 'www');
await rm(out, {recursive: true, force: true});
await mkdir(join(out, 'vendor'), {recursive: true});
for (const f of ['app.js', 'style.css', 'privacy.html', 'contact.html', 'icons']) await cp(join(web, f), join(out, f), {recursive: true});
await cp(join(app, 'node_modules/leaflet/dist'), join(out, 'vendor/leaflet'), {recursive: true, filter: s => !/\.map$|-src/.test(s)});

let h = await readFile(join(web, 'index.html'), 'utf8');
const rep = (re, to) => { if (!re.test(h)) throw new Error('index.html の中に見つかりません: ' + re); h = h.replace(re, to); };
rep(/<link rel="stylesheet" href="https:\/\/unpkg\.com\/leaflet[^>]*>/, '<link rel="stylesheet" href="vendor/leaflet/leaflet.css">');
rep(/<script src="https:\/\/unpkg\.com\/leaflet[^>]*><\/script>/, '<script src="vendor/leaflet/leaflet.js" defer></script>');
rep(/<link rel="manifest"[^>]*>\s*/, '');
if (process.env.CHECK === '1') {
  await cp(join(app, 'check/check.js'), join(out, 'check.js'));
  rep(/<\/head>/, '<script src="check.js" defer></script>\n</head>');
}
await writeFile(join(out, 'index.html'), h);
console.log('www をそろえました' + (process.env.CHECK === '1' ? '（動作確認用）' : ''));
