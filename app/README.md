# 麺歴のiPhoneアプリ（土台）

ウェブ版の画面（ひとつ上のフォルダの `index.html`・`app.js`・`style.css` など）を、[Capacitor](https://capacitorjs.com/) でiPhoneアプリの中に入れています。

- 手元にMacはいりません。`iphone-app` の枝に送ると、GitHubのMacが組み立てて、仮のiPhoneで動かします（`.github/workflows/iphone.yml`）。画面の写真と結果は、実行の「Artifacts」の `screens` に残ります。
- `tools/www.mjs`：ウェブ版のファイルを `www` にそろえます。地図の部品はアプリの中に入れます。
- `check/check.js`：動作確認用です。`CHECK=1` のときだけ入り、お店に出すアプリには入りません。
- `ios/App`：iPhone側のプログラムです。名前、許可をたずねる文、アイコンはここにあります。

まだできていないこと：アプリの中でのログイン、昔の写真の取り込み、署名（アップルへの登録が必要）。
