# お店の一覧（shops/）の作り方

[Overture Maps](https://docs.overturemaps.org/guides/places/) の places データ（無料、月に1回更新）から、日本のラーメン店などを選んで作ります。

1. `get.html` の `url` を、新しいリリースの「日本が入っているファイル」に直す（リリースは60日ほどで消える）。日本が入っている行グループの範囲も確かめる（2026-12-16.0 では 87〜511）。
2. ブラウザで `get.html?l=87,104,121,…`（17ずつ）を開く。ページは読み取った結果を `q番号.json` として、同じ置き場所へ POST する（受け取って保存する小さなサーバーが要る）。全部で5分ほど。
3. `python tools/shops/build.py q*.jsonのフォルダ shops 2027-01-20` のように、最後にリリースの日付を付けて実行する。`shops/index.json` の `v` が変わるので、アプリは新しいファイルを読む。
4. `shops/NOTICE.txt` のリリース名と作った日を直す。
5. 利用者からの「閉店のお知らせ」（サーバーの表 `shop_reports`）を見て、本当に閉店しているお店を一覧から外す。自動では外れない。管理画面で `select shop_id, name, count(*) from public.shop_reports group by 1, 2 order by 3 desc` を実行すると、知らせた人の多い順に出る。`ov/` は、その番号の行を `shops/a` と `shops/b` から消す。`node/` などは OpenStreetMap のお店なので、ここでは直せない。

- お店の番号（`ov/` の後ろ）は Overture の番号（GERS ID）の先頭12けたです。リリースが変わっても同じお店なら同じ番号のことが多いので、記録とのつながりが残ります。
- OpenStreetMap のデータはこの一覧に混ぜません（使用条件が違うため）。アプリの画面の上で並べるだけにします。
