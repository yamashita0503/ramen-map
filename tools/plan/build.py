# 麺歴 事業計画書（plan.html）を組み立てる
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import html, math, sys
from model import run, yearly, summary, BASE, CONS, OPT, ret, ym

OUT = sys.argv[1]
SC = [('base', BASE), ('cons', CONS), ('opt', OPT)]
SCN = {'base': '標準', 'cons': '保守', 'opt': '強気'}
R = {k: run(p) for k, p in SC}
Y = {k: yearly(R[k]) for k, _ in SC}
S = {k: summary(R[k]) for k, _ in SC}
YEARS = [d['y'] for d in Y['base']]

def esc(s): return html.escape(str(s), quote=True)
def man(v): return f"{v / 1e4:,.0f}"
def man_s(v):  # 符号つき（会計の▲表記）
    t = f"{abs(v) / 1e4:,.0f}"
    return ('▲' + t) if round(v / 1e4) < 0 else t
def big(v):
    return f"{v / 1e8:.2f}億円" if v >= 1e8 else f"{v / 1e4:,.0f}万円"
def ppl(v):
    return f"{v / 1e4:.1f}万人" if v >= 1e4 else f"{v:,.0f}人"
def ymj(t): return f"{t[0]}年{t[1]}月" if t else '期間内なし'
def nice_step(v, n=4):
    raw = max(v, 1e-9) / n; mag = 10 ** math.floor(math.log10(raw))
    for f in (1, 2, 2.5, 5, 10):
        if raw <= f * mag + 1e-9: return f * mag
def tick_lbl(v, unit):
    if unit == 'man': return f"{v:,.0f}"
    if unit == 'ppl': return '0' if v == 0 else (f"{v / 1e4:g}万")
    return f"{v:g}"

# ---------- 用語へのリンク ----------
GL = {}
def g(term, gid, label=None):
    GL[gid] = term
    return f'<a class="gl" href="#g-{gid}">{esc(label or term)}</a>'

# ---------- 図：売上の積み上げ棒（年） ----------
STREAMS = [('t', '過去写真チケット', 's1'), ('p', '麺歴プレミアム', 's2'), ('s', '店舗向けプラン', 's3'), ('a', 'タイアップ・紹介料', 's4')]
def legend(items):
    return '<div class="lg">' + ''.join(f'<span><i class="sw {c}"></i>{esc(n)}</span>' for n, c in items) + '</div>'

def rev_chart(k):
    yrs = Y[k]; W, H, L, Rr, T, B = 720, 300, 64, 20, 26, 34
    mx = max(d['rev'] for d in yrs) / 1e4; st = nice_step(mx); top = st * math.ceil(mx / st)
    sy = lambda v: T + (H - T - B) * (1 - v / top)
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="{SCN[k]}シナリオの年別売上高（内訳つき）">']
    v = 0
    while v <= top + 1e-9:
        y = sy(v); o.append(f'<line class="gr" x1="{L}" x2="{W - Rr}" y1="{y:.1f}" y2="{y:.1f}"/><text class="ax" x="{L - 8}" y="{y + 4:.1f}" text-anchor="end">{tick_lbl(v, "man")}</text>'); v += st
    o.append(f'<text class="ax" x="{L - 8}" y="{T - 12}" text-anchor="end">万円</text>')
    band = (W - L - Rr) / len(yrs); bw = 24
    for i, d in enumerate(yrs):
        cx = L + band * (i + .5); x = cx - bw / 2; base = sy(0)
        segs = [(key, n, c, d[key] / 1e4) for key, n, c in STREAMS if d[key] > 0]
        cur = base
        for j, (key, n, c, val) in enumerate(segs):
            h = (H - T - B) * val / top; y1 = cur - h; gap = 2 if j > 0 else 0
            yy, hh = y1, max(h - gap, 0.5)
            tip = f'{d["y"]}年 {n}：{val:,.0f}万円'
            if j == len(segs) - 1 and hh > 4:
                r = 4
                o.append(f'<path class="{c} mk" tabindex="0" data-tip="{esc(tip)}" d="M{x:.1f},{yy + hh:.1f}V{yy + r:.1f}Q{x:.1f},{yy:.1f} {x + r:.1f},{yy:.1f}H{x + bw - r:.1f}Q{x + bw:.1f},{yy:.1f} {x + bw:.1f},{yy + r:.1f}V{yy + hh:.1f}Z"/>')
            else:
                o.append(f'<rect class="{c} mk" tabindex="0" data-tip="{esc(tip)}" x="{x:.1f}" y="{yy:.1f}" width="{bw}" height="{hh:.1f}"/>')
            cur = y1
        o.append(f'<text class="vl" x="{cx:.1f}" y="{cur - 8:.1f}" text-anchor="middle">{d["rev"] / 1e4:,.0f}</text>')
        o.append(f'<text class="ax" x="{cx:.1f}" y="{H - 10}" text-anchor="middle">{d["y"]}年</text>')
    o.append(f'<line class="bl" x1="{L}" x2="{W - Rr}" y1="{sy(0):.1f}" y2="{sy(0):.1f}"/></svg>')
    return ''.join(o)

# ---------- 図：折れ線（月次・十字線つき） ----------
def line_chart(series, unit, aria, H=300, zero=False, notes=()):
    """series: [(name, cls, values[60], endlabel)]"""
    W, L, Rr, T, B = 720, 64, 128, 26, 34
    n = len(series[0][2]); allv = [v for s in series for v in s[2]]
    lo, hi = min(0, min(allv)), max(allv)
    st = nice_step(hi - lo); top = st * math.ceil(hi / st); bot = st * math.floor(lo / st) if lo < 0 else 0
    sx = lambda i: L + (W - L - Rr) * i / (n - 1)
    sy = lambda v: T + (H - T - B) * (top - v) / (top - bot)
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="{esc(aria)}">']
    v = bot
    while v <= top + 1e-9:
        y = sy(v)
        o.append(f'<line class="{"bl" if abs(v) < 1e-9 else "gr"}" x1="{L}" x2="{W - Rr}" y1="{y:.1f}" y2="{y:.1f}"/><text class="ax" x="{L - 8}" y="{y + 4:.1f}" text-anchor="end">{tick_lbl(v, unit)}</text>')
        v += st
    if unit == 'man': o.append(f'<text class="ax" x="{L - 8}" y="{T - 12}" text-anchor="end">万円</text>')
    for i in range(0, n, 12):
        o.append(f'<line class="gr" x1="{sx(i):.1f}" x2="{sx(i):.1f}" y1="{T}" y2="{H - B}"/><text class="ax" x="{sx(i) + 4:.1f}" y="{H - 10}">{ym(i)[0]}年</text>')
    o.append(f'<line class="xh" x1="0" x2="0" y1="{T}" y2="{H - B}"/>')
    for name, cls, vals, endl in series:
        pts = ' '.join(f'{sx(i):.1f},{sy(v):.1f}' for i, v in enumerate(vals))
        o.append(f'<polyline class="ln {cls}" points="{pts}"/>')
        o.append(f'<circle class="dt {cls}" cx="{sx(n - 1):.1f}" cy="{sy(vals[-1]):.1f}" r="4"/>')
    # 端のラベル（重なりを避けて上下にずらし、引き出し線をつける）
    ends = sorted([(sy(s[2][-1]), s) for s in series])
    placed = []
    for y, s in ends:
        ty = max(y, (placed[-1] + 18) if placed else -1e9); placed.append(ty)
        if abs(ty - y) > 2: o.append(f'<line class="ld" x1="{sx(n - 1) + 6:.1f}" y1="{y:.1f}" x2="{sx(n - 1) + 14:.1f}" y2="{ty:.1f}"/>')
        o.append(f'<text class="lb" x="{sx(n - 1) + 16:.1f}" y="{ty + 4:.1f}">{esc(s[3])}</text>')
    for (i, label, anchor) in notes:
        x, yv = sx(i), sy(series[0][2][i])
        o.append(f'<circle class="dt s1 ring" cx="{x:.1f}" cy="{yv:.1f}" r="5"/>')
        dy = 22 if anchor == 'below' else -14
        o.append(f'<text class="lb nt" x="{x + 8:.1f}" y="{yv + dy:.1f}">{esc(label)}</text>')
    zw = (W - L - Rr) / (n - 1)
    for i in range(n):
        y_, m_ = ym(i)
        parts = [f'{y_}年{m_}月'] + [f'{s[0]} {fmt_v(s[2][i], unit)}' for s in series]
        o.append(f'<rect class="hz" x="{sx(i) - zw / 2:.1f}" y="{T}" width="{zw:.1f}" height="{H - T - B}" data-cx="{sx(i):.1f}" data-tip="{esc("｜".join(parts))}"/>')
    o.append('</svg>')
    return ''.join(o)

def fmt_v(v, unit):
    if unit == 'man': return ('▲' if round(v) < 0 else '') + f'{abs(v):,.0f}万円'
    return f'{v:,.0f}人'

# ---------- 図：シナリオ別の売上（年・折れ線） ----------
def scen_chart():
    W, H, L, Rr, T, B = 720, 280, 64, 130, 26, 34
    data = [('強気', 's3', [d['rev'] / 1e4 for d in Y['opt']]), ('標準', 's1', [d['rev'] / 1e4 for d in Y['base']]), ('保守', 's2', [d['rev'] / 1e4 for d in Y['cons']])]
    mx = max(max(v) for _, _, v in data); st = nice_step(mx); top = st * math.ceil(mx / st)
    sx = lambda i: L + 30 + (W - L - Rr - 60) * i / 4
    sy = lambda v: T + (H - T - B) * (1 - v / top)
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="シナリオ別の売上高">']
    v = 0
    while v <= top + 1e-9:
        y = sy(v); o.append(f'<line class="{"bl" if v == 0 else "gr"}" x1="{L}" x2="{W - Rr}" y1="{y:.1f}" y2="{y:.1f}"/><text class="ax" x="{L - 8}" y="{y + 4:.1f}" text-anchor="end">{v:,.0f}</text>'); v += st
    o.append(f'<text class="ax" x="{L - 8}" y="{T - 12}" text-anchor="end">万円</text>')
    for i, yv in enumerate(YEARS): o.append(f'<text class="ax" x="{sx(i):.1f}" y="{H - 10}" text-anchor="middle">{yv}年</text>')
    for name, c, vals in data:
        o.append(f'<polyline class="ln {c}" points="{" ".join(f"{sx(i):.1f},{sy(v):.1f}" for i, v in enumerate(vals))}"/>')
        for i, v in enumerate(vals):
            o.append(f'<circle class="dt {c} ring mk" tabindex="0" cx="{sx(i):.1f}" cy="{sy(v):.1f}" r="4.5" data-tip="{esc(f"{name}シナリオ {YEARS[i]}年：{v:,.0f}万円")}"/>')
        lab = f'{name} {big(vals[-1] * 1e4)}'
        o.append(f'<text class="lb" x="{sx(4) + 12:.1f}" y="{sy(vals[-1]) + 4:.1f}">{esc(lab)}</text>')
    o.append('</svg>')
    return ''.join(o)

# ---------- 図：ガントチャート ----------
def mi(y, m): return (y - 2026) * 12 + (m - 12)
GROUPS = [('プロダクト', 's1'), ('基盤・サーバー', 's2'), ('iPhoneアプリ', 's3'), ('Android', 's4'), ('収益化', 's5'), ('マーケティング', 's6'), ('法務・管理', 's7')]
TASKS = {
 'プロダクト': [('ウェブ版MVP 公開・改善', (2026, 12), (2027, 3), None),
              ('友人テスト（5〜10人・2週間）', (2026, 12), (2027, 1), None),
              ('ランキング（年間部門・通算部門）', (2027, 6), (2027, 11), None),
              ('麺歴診断（写真の杯数スキャン）', (2027, 8), (2027, 10), None),
              ('好みの近い人・公開プロフィール', (2028, 2), (2028, 6), None)],
 '基盤・サーバー': [('アカウント（本登録）・同期サーバー', (2027, 1), (2027, 4), None),
                ('不正チェック（AI・移動速度など）', (2027, 3), (2027, 7), None),
                ('「確認済みのお店」の仕組み', (2027, 5), (2027, 8), None)],
 'iPhoneアプリ': [('iPhoneアプリ開発（コード流用）', (2027, 3), (2027, 6), None),
                 ('App Store 審査 → 公開', (2027, 6), (2027, 6), (2027, 7))],
 'Android': [('テスター募集（ウェブ版で告知）', (2027, 8), (2027, 10), None),
             ('Google Play クローズドテスト', (2027, 11), (2027, 12), (2028, 1))],
 '収益化': [('過去写真チケット（アプリ内課金）', (2027, 5), (2027, 6), (2027, 7)),
           ('麺歴プレミアム（月額）', (2028, 1), (2028, 3), (2028, 4)),
           ('店舗向けプラン β（無料）→ 正式', (2028, 1), (2028, 6), (2028, 7)),
           ('タイアップ・紹介料', (2028, 7), (2028, 12), None)],
 'マーケティング': [('SNS発信・初期コミュニティ', (2026, 12), (2028, 12), None),
                 ('1万人記念 YouTube TOP10 発表', (2027, 11), (2027, 12), (2028, 1)),
                 ('麺歴アワード（店舗ステッカー）', (2027, 12), (2028, 2), None),
                 ('麺歴アワード 2028 準備', (2028, 10), (2028, 12), None)],
 '法務・管理': [('ドメイン取得・商標出願 → 登録', (2027, 1), (2027, 1), (2027, 11)),
              ('利用規約・プライバシー・特商法表記', (2027, 2), (2027, 4), None),
              ('資金決済法の確認（チケット設計）', (2027, 4), (2027, 6), None),
              ('法人化の準備（合同会社）', (2028, 10), (2028, 12), None)],
}
GATES = [('G1', (2027, 1), '友人テストで「毎週記録したい」7割以上'),
         ('G2', (2027, 6), '本登録1,000人・4週継続率30%以上'),
         ('G3', (2027, 10), 'チケット購入率（新規登録比）4%以上'),
         ('G4', (2027, 12), '累計1万人・週次記録者2,000人以上'),
         ('G5', (2028, 6), '店舗β 30店・有料継続意向50%以上')]
MSN = {(2027, 7): 'iPhone版 公開', (2028, 1): '公開・発表', (2028, 4): '開始', (2028, 7): '正式開始', (2027, 11): '登録'}

def gantt():
    LW, CW, RH, TOP = 270, 23, 24, 52
    rows = []
    for gname, c in GROUPS:
        rows.append(('g', gname, c, None))
        for t in TASKS[gname]: rows.append(('t', t, c, None))
    rows.append(('gate', '関門（ステージゲート）', None, None))
    W = LW + CW * 25 + 16; H = TOP + RH * len(rows) + 26
    cx = lambda i: LW + CW * i
    o = [f'<svg viewBox="0 0 {W} {H}" class="gt" width="{W}" role="img" aria-label="2026年12月から2028年12月までのガントチャート">']
    for i in range(25):
        y_, m_ = 2026 + (i + 11) // 12, (i + 11) % 12 + 1
        if i % 2 == 0: o.append(f'<rect class="zb" x="{cx(i)}" y="{TOP - 20}" width="{CW}" height="{H - TOP + 8}"/>')
        o.append(f'<text class="ax" x="{cx(i) + CW / 2}" y="{TOP - 6}" text-anchor="middle">{m_}</text>')
        if m_ == 1:
            o.append(f'<text class="yr" x="{cx(i) + 3}" y="{TOP - 28}">{y_}年</text><line class="bl" x1="{cx(i)}" x2="{cx(i)}" y1="{TOP - 40}" y2="{H - 4}"/>')
    tx = cx(0) + CW * 17 / 31
    for r, (kind, item, c, _) in enumerate(rows):
        y = TOP + RH * r
        if kind == 'g':
            o.append(f'<rect class="sw {c}" x="8" y="{y + 7}" width="10" height="10" rx="2"/><text class="gh" x="24" y="{y + 16}">{esc(item)}</text><line class="gr" x1="8" x2="{W - 8}" y1="{y + RH - 1}" y2="{y + RH - 1}"/>')
        elif kind == 't':
            name, s, e, ms = item
            o.append(f'<text class="tl" x="24" y="{y + 16}">{esc(name)}</text>')
            x1, x2 = cx(mi(*s)) + 2, cx(mi(*e) + 1) - 2
            span = f'{s[0]}年{s[1]}月〜{e[0]}年{e[1]}月' if s != e else f'{s[0]}年{s[1]}月'
            o.append(f'<rect class="{c} mk" tabindex="0" x="{x1}" y="{y + 5}" width="{x2 - x1}" height="14" rx="4" data-tip="{esc(name + "｜" + span)}"/>')
            if ms:
                mx_ = cx(mi(*ms)) + CW / 2; lab = MSN.get(ms, '')
                o.append(f'<path class="{c} mk ring" tabindex="0" d="M{mx_},{y + 3}l9,9l-9,9l-9,-9z" data-tip="{esc(name + "｜" + f"{ms[0]}年{ms[1]}月 " + lab)}"/>')
                if lab: o.append(f'<text class="ms" x="{mx_ + 12}" y="{y + 16}">{esc(lab)}</text>')
        else:
            o.append(f'<text class="gh" x="24" y="{y + 16}">{esc(item)}</text>')
            for gname, gm, cond in GATES:
                gx = cx(mi(*gm)) + CW / 2
                o.append(f'<path class="gate mk" tabindex="0" d="M{gx},{y + 2}l10,10l-10,10l-10,-10z" data-tip="{esc(f"{gname}（{gm[0]}年{gm[1]}月）：{cond}")}"/><text class="gtx" x="{gx}" y="{y + 16}" text-anchor="middle">{gname[1]}</text>')
    o.append(f'<line class="today" x1="{tx:.1f}" x2="{tx:.1f}" y1="{TOP - 40}" y2="{H - 20}"/><text class="tdl" x="{tx:.1f}" y="{H - 6}" text-anchor="middle">今日（12/17）</text>')
    o.append('</svg>')
    return ''.join(o)

def gantt_table():
    o = ['<table class="tb"><thead><tr><th>分野</th><th>項目</th><th>期間</th><th>節目</th></tr></thead><tbody>']
    for gname, _ in GROUPS:
        for name, s, e, ms in TASKS[gname]:
            span = f'{s[0]}年{s[1]}月〜{e[0]}年{e[1]}月' if s != e else f'{s[0]}年{s[1]}月'
            o.append(f'<tr><td>{esc(gname)}</td><td>{esc(name)}</td><td>{span}</td><td>{f"{ms[0]}年{ms[1]}月 {MSN.get(ms, "")}" if ms else ""}</td></tr>')
    o.append('</tbody></table>')
    return ''.join(o)

# ---------- 図：TAM / SAM / SOM ----------
def tam():
    W, H = 720, 300; cx, cy = 170, 160
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="TAM・SAM・SOMの同心円">']
    for r, cl in ((140, 'q1'), (92, 'q2'), (44, 'q3')):
        o.append(f'<circle class="{cl}" cx="{cx}" cy="{cy + 140 - r}" r="{r}"/>')
    lab = [(cy + 140 - 140 - 110 + 30, 'TAM', '約4,000万人', '月1回以上ラーメンを食べる人（15〜69歳 約8,000万人 × 約5割）'),
           (cy - 10, 'SAM', '約1,200万人', '週1回以上食べる「よく食べる層」（TAMの約3割）'),
           (cy + 96, 'SOM', '50万人', '2031年末の累計登録（標準シナリオ・SAMの約4%）')]
    targets = [(cx, cy - 120), (cx, cy - 18), (cx, cy + 96)]
    for (ty, k, v, d), (px, py) in zip(lab, targets):
        o.append(f'<line class="ld" x1="{px + 30}" y1="{py}" x2="{340}" y2="{ty - 4}"/><circle class="dt ink" cx="{px + 30}" cy="{py}" r="3"/>')
        o.append(f'<text class="kk" x="350" y="{ty}">{k}　{v}</text><text class="ax2" x="350" y="{ty + 20}">{esc(d)}</text>')
    o.append('</svg>')
    return ''.join(o)

# ---------- 図：ポジショニングマップ ----------
def posmap():
    W, H, P = 720, 400, 50
    pts = [('ラーメン手帳', .14, .16, 'e'), ('家系マニア', .34, .22, 'e'), ('毎日がラーメン', .44, .31, 'e'), ('ラーメンデータベース', .66, .22, 's'), ('食べログ・Googleマップ', .90, .36, 'e'), ('麺歴', .55, .88, 's')]
    sx = lambda v: P + (W - 2 * P) * v; sy = lambda v: H - P - (H - 2 * P) * v
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="競合とのポジショニングマップ">']
    o.append(f'<rect class="qd" x="{sx(0)}" y="{sy(1)}" width="{sx(1) - sx(0)}" height="{sy(.5) - sy(1)}"/>')
    o.append(f'<line class="bl" x1="{sx(0)}" x2="{sx(1)}" y1="{sy(.5)}" y2="{sy(.5)}"/><line class="bl" x1="{sx(.5)}" x2="{sx(.5)}" y1="{sy(0)}" y2="{sy(1)}"/>')
    o.append(f'<text class="ax" x="{sx(0)}" y="{sy(.5) + 18}">自分の記録が中心</text><text class="ax" x="{sx(1)}" y="{sy(.5) + 18}" text-anchor="end">店探しが中心</text>')
    o.append(f'<text class="ax" x="{sx(.5) + 6}" y="{sy(1) + 14}">実食の証明あり（位置×時刻）</text><text class="ax" x="{sx(.5) + 6}" y="{sy(0) - 6}">自己申告</text>')
    o.append(f'<text class="ax" x="{sx(.02)}" y="{sy(.95)}">空いている領域＝「信頼できる記録」</text>')
    for n, x, y, an in pts:
        me = n == '麺歴'
        o.append(f'<circle class="dt {"s1" if me else "nu"} ring mk" tabindex="0" cx="{sx(x):.1f}" cy="{sy(y):.1f}" r="{9 if me else 6}" data-tip="{esc(n)}"/>')
        o.append(f'<text class="{"kk" if me else "lb"}" x="{sx(x) + (14 if an == "s" else -12):.1f}" y="{sy(y) + 5:.1f}" text-anchor="{"start" if an == "s" else "end"}">{esc(n)}</text>')
    o.append('</svg>')
    return ''.join(o)

# ---------- 図：感応度（トルネード図） ----------
def tornado():
    import copy
    base_rev = Y['base'][2]['rev']
    drivers = [('新規登録数', 'user_mult'), ('継続率', ('ret_floor', 'ret_top')), ('チケット初回購入率', 't_first'),
               ('チケットの追加購入率', 't_rep'), ('プレミアム加入率', 'p_rate'), ('店舗の契約ペース', 's_k')]
    res = []
    for name, key in drivers:
        vals = []
        for f in (0.8, 1.2):
            p = dict(BASE)
            for kk in (key if isinstance(key, tuple) else (key,)): p[kk] = BASE[kk] * f
            vals.append(yearly(run(p))[2]['rev'])
        res.append((name, vals[0], vals[1]))
    res.sort(key=lambda r: -(abs(r[2] - r[1])))
    W, RH, L, T = 720, 34, 190, 30; H = T + RH * len(res) + 20
    span = max(max(abs(a - base_rev), abs(b - base_rev)) for _, a, b in res) * 1.25
    cx = L + (W - L - 20) / 2; sc = (W - L - 20) / 2 / span
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="2029年売上高の感応度（トルネード図）">']
    o.append(f'<text class="ax" x="{cx}" y="{T - 12}" text-anchor="middle">基準：{base_rev / 1e4:,.0f}万円（標準・2029年）</text>')
    for i, (n, lo, hi) in enumerate(res):
        y = T + RH * i
        o.append(f'<text class="tl" x="{L - 12}" y="{y + 18}" text-anchor="end">{esc(n)}</text>')
        for v, cl, lab in ((lo, 'dn', '−20%'), (hi, 'up', '+20%')):
            d = (v - base_rev) * sc; x = cx + min(0, d); w = abs(d)
            o.append(f'<rect class="{cl} mk" tabindex="0" x="{x:.1f}" y="{y + 6}" width="{max(w, 1):.1f}" height="16" rx="3" data-tip="{esc(f"{n} {lab} → {v / 1e4:,.0f}万円（{(v - base_rev) / 1e4:+,.0f}万円）")}"/>')
            tx = cx + d + (6 if d >= 0 else -6)
            o.append(f'<text class="vl2" x="{tx:.1f}" y="{y + 19}" text-anchor="{"start" if d >= 0 else "end"}">{("+" if v >= base_rev else "−")}{abs(v - base_rev) / 1e4:,.0f}</text>')
    o.append(f'<line class="bl" x1="{cx}" x2="{cx}" y1="{T - 4}" y2="{H - 14}"/></svg>')
    return ''.join(o), res, base_rev

# ---------- 表：PL・KPI ----------
def pl_table(k):
    yrs = Y[k]
    def row(label, key=None, fn=None, cls=''):
        cells = ''.join(f'<td>{fn(d) if fn else man_s(d[key])}</td>' for d in yrs)
        return f'<tr class="{cls}"><th>{label}</th>{cells}</tr>'
    rate = lambda a, b: (lambda d: '—' if d[b] == 0 else ('▲' if d[a] < 0 else '') + f'{abs(d[a] / d[b] * 100):.0f}%')
    o = ['<div class="tw"><table class="tb num"><thead><tr><th>万円</th>' + ''.join(f'<th>{d["y"]}年</th>' for d in yrs) + '</tr></thead><tbody>',
         row('売上高', 'rev', cls='em'), row('　過去写真チケット', 't'), row('　麺歴プレミアム', 'p'), row('　店舗向けプラン', 's'), row('　タイアップ・紹介料', 'a'),
         row('売上原価', fn=lambda d: man_s(d['fee'] + d['infra'])), row('　決済手数料（ストア・カード）', 'fee'), row('　インフラ・AI', 'infra'),
         row('売上総利益（粗利）', 'gross', cls='em'), row('　粗利率', fn=rate('gross', 'rev')),
         row('販売費及び一般管理費', 'sga'), row('　マーケティング', 'mkt'), row('　人件費・業務委託・役員報酬', 'ppl'), row('　パートナー報酬（売上の10%）', 'partner'),
         row('　法務・登録・設立', 'legal'), row('　ツール・雑費', 'other'),
         row('営業利益', 'op', cls='em'), row('　営業利益率', fn=rate('op', 'rev')), row('累積損益', 'cum'),
         '</tbody></table></div>']
    return ''.join(o)

def kpi_table(k):
    yrs = Y[k]
    rows = [('新規登録（年）', lambda d: f'{d["new"]:,.0f}'), ('累計登録（年末）', lambda d: f'{d["reg"]:,.0f}'), ('MAU（年末）', lambda d: f'{d["mau"]:,.0f}'),
            ('プレミアム会員（年末）', lambda d: f'{d["prem"]:,.0f}'), ('有料店舗（年末）', lambda d: f'{d["shops"]:,.0f}'),
            ('ARPU（MAU1人・月）', lambda d: f'{d["rev"] / (d["mau_avg"] * 12):,.0f}円'), ('売上高（万円）', lambda d: man(d['rev']))]
    o = ['<div class="tw"><table class="tb num"><thead><tr><th>指標</th>' + ''.join(f'<th>{d["y"]}年</th>' for d in yrs) + '</tr></thead><tbody>']
    for n, f in rows: o.append(f'<tr><th>{n}</th>' + ''.join(f'<td>{f(d)}</td>' for d in yrs) + '</tr>')
    o.append('</tbody></table></div>')
    return ''.join(o)

def scen_table():
    o = ['<div class="tw"><table class="tb num"><thead><tr><th>万円</th>' + ''.join(f'<th>{y}年</th>' for y in YEARS) + '</tr></thead><tbody>']
    for k in ('opt', 'base', 'cons'):
        o.append(f'<tr class="em"><th>{SCN[k]}：売上高</th>' + ''.join(f'<td>{man(d["rev"])}</td>' for d in Y[k]) + '</tr>')
        o.append(f'<tr><th>　営業利益</th>' + ''.join(f'<td>{man_s(d["op"])}</td>' for d in Y[k]) + '</tr>')
    o.append('</tbody></table></div>')
    return ''.join(o)

def scn_switch():
    return '<div class="seg" role="group" aria-label="シナリオ">' + ''.join(
        f'<button type="button" data-set-scn="{k}" aria-pressed="{"true" if k == "base" else "false"}">{SCN[k]}</button>' for k in ('cons', 'base', 'opt')) + '</div>'

def per_scn(fn):
    return ''.join(f'<div data-scn="{k}"{"" if k == "base" else " hidden"}>{fn(k)}</div>' for k, _ in SC)

# ---------- ユニットエコノミクス ----------
b29 = Y['base'][2]
arpu29 = b29['rev'] / (b29['mau_avg'] * 12)
act_months = sum(ret(BASE, k) for k in range(36))
recurring = (b29['p'] + b29['a'] - 0) / (b29['mau_avg'] * 12) + BASE['t_rep'] * BASE['t_rep_yen']
ltv_rev = BASE['t_first'] * BASE['t_first_yen'] + recurring * act_months
gm29 = b29['gross'] / b29['rev']
ltv = ltv_rev * gm29 * (1 - 0.10)
cac_blend = b29['mkt'] / b29['new']
prem_ltv = BASE['p_yen'] * (1 - 0.15) / BASE['p_churn']
shop_ltv = BASE['s_yen'] * (1 - 0.036) / BASE['s_churn']

def charts_month(k, key):
    return [r[key] for r in R[k]]

def jcurve(k):
    vals = [r['cum'] / 1e4 for r in R[k]]
    s = S[k]
    i_min = min(range(len(vals)), key=lambda i: vals[i])
    notes = [(i_min, f'最大累積赤字 ▲{abs(vals[i_min]):,.0f}万円（{ymj(s["min_cum_at"])}）', 'below')]
    if s['cum_pos']:
        i_pos = next(i for i in range(i_min, len(vals)) if vals[i] > 0)
        notes.append((i_pos, f'累積黒字化（{ymj(s["cum_pos"])}）', 'above'))
    return line_chart([('累積損益', 's1', vals, f'{fmt_v(vals[-1], "man")}')], 'man', f'{SCN[k]}シナリオの累積損益（月次）', notes=notes)

def users_chart(k):
    return line_chart([('累計登録', 's1', charts_month(k, 'reg'), f'累計登録 {ppl(R[k][-1]["reg"])}'),
                       ('MAU', 's2', charts_month(k, 'mau'), f'MAU {ppl(R[k][-1]["mau"])}')], 'ppl', f'{SCN[k]}シナリオの累計登録とMAU（月次）')

TOR, TOR_RES, TOR_BASE = tornado()

# ====================== ページ本体 ======================
b = {d['y']: d for d in Y['base']}
c_ = {d['y']: d for d in Y['cons']}
o_ = {d['y']: d for d in Y['opt']}
first_op_year = next(d['y'] for d in Y['base'] if d['op'] > 0)
share31 = {key: b[2031][key] / b[2031]['rev'] for key, _, _ in STREAMS}

def tile(label, value, note=''):
    return f'<div class="tile"><div class="l">{label}</div><div class="v">{value}</div><div class="d">{note}</div></div>'

def bm_diagram():
    W, H = 720, 360
    box = {'U': (10, 40, 210, 64, 'ラーメン好き（無料）', '記録する・探す'),
           'P': (10, 276, 210, 64, '有料ユーザー', '過去写真・もっと深く'),
           'C': (290, 158, 140, 68, '麺歴', '実食データの蓄積'),
           'S': (500, 40, 210, 64, 'ラーメン店', '本物の評価で集客'),
           'E': (500, 276, 210, 64, '企業・スポンサー', '食品・お取り寄せなど'),
           'A': (290, 10, 140, 44, 'Apple・Google', '')}
    o = [f'<svg viewBox="0 0 {W} {H}" class="ch" role="img" aria-label="お金と価値の流れ">',
         '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" class="ahm"/></marker>'
         '<marker id="ahy" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" class="ahy"/></marker></defs>']
    def line(x1, y1, x2, y2, money, both=False):
        m = 'ahy' if money else 'ah'
        o.append(f'<line class="{"fm" if money else "fv"}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" marker-end="url(#{m})"{f' marker-start="url(#{m})"' if both else ''}/>')
    def cap(x, y, text, money, anchor='start'):
        o.append(f'<text class="{"flm" if money else "flv"}" x="{x}" y="{y}" text-anchor="{anchor}">{esc(text)}</text>')
    line(222, 76, 290, 170, False, True)
    line(222, 306, 290, 214, True)
    line(500, 76, 432, 168, True); line(432, 184, 500, 92, False)
    line(500, 300, 432, 206, True); line(432, 220, 500, 316, False)
    line(360, 158, 360, 56, True)
    cap(10, 126, '麺歴へ：写真と記録（UGC）', False); cap(10, 144, '麺歴から：記録・順位・制覇マップ', False)
    cap(10, 262, '麺歴へ：¥ チケット・プレミアム', True)
    cap(710, 126, '麺歴へ：¥ 店舗向けプラン', True, 'end'); cap(710, 144, '麺歴から：実食データの分析・送客', False, 'end')
    cap(710, 244, '麺歴から：熱心なファンとの接点', False, 'end'); cap(710, 262, '麺歴へ：¥ 協賛・紹介料', True, 'end')
    cap(280, 30, '麺歴から：¥ 手数料15%', True, 'end')
    for k, (x, y, w, h, t, sub) in box.items():
        me = k == 'C'
        o.append(f'<rect class="{"bxm" if me else "bx"}" x="{x}" y="{y}" width="{w}" height="{h}" rx="10"/>')
        o.append(f'<text class="{"bxtm" if me else "bxt"}" x="{x + w / 2}" y="{y + (h / 2 + 5 if not sub else 28)}" text-anchor="middle">{esc(t)}</text>')
        if sub: o.append(f'<text class="{"bxsm" if me else "bxs"}" x="{x + w / 2}" y="{y + 48}" text-anchor="middle">{esc(sub)}</text>')
    o.append('</svg>')
    return ''.join(o)

TOC = [('sum', 'エグゼクティブサマリー'), ('biz', '事業概要'), ('mkt', '市場分析'), ('cmp', '競合分析'), ('bm', 'ビジネスモデル'),
       ('gtm', '成長戦略（GTM）'), ('road', 'ロードマップ（ガントチャート）'), ('kpi', 'KPI設計'), ('rev', '売上予測'), ('pl', '費用・損益計画（PL）'),
       ('ue', 'ユニットエコノミクス'), ('sens', '感応度分析'), ('risk', 'リスクと対策'), ('org', '体制と資金計画'), ('next', '直近90日のアクション'), ('gloss', '用語集')]
def h2(i):
    sid, t = TOC[i]
    return f'<h2 id="{sid}"><span class="no">{i + 1:02d}</span>{t}</h2>'

P = []
P.append(f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>麺歴 事業計画書（2026年12月版）</title>
<meta name="description" content="実食認証つきラーメン記録アプリ「麺歴」の5か年事業計画。市場分析、ロードマップ、売上予測、損益計画、リスクと対策。">
<meta property="og:title" content="麺歴 事業計画書（2026年12月版）">
<meta property="og:description" content="一杯ずつ、麺歴を刻め。実食認証つきラーメン記録アプリの5か年事業計画。">
<meta property="og:image" content="https://yamashita0503.github.io/ramen-map/icons/og.png?v=3">
<link rel="icon" href="icons/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&text=%E9%BA%BA%E6%AD%B4&display=swap" rel="stylesheet">
<link rel="stylesheet" href="plan.css?v=2">
</head>
<body>
<header class="cover"><div class="wrap">
<p class="kick">事業計画書　2026年12月17日　第1版</p>
<h1><span class="logo">麺歴</span><span class="yomi">めんれき</span></h1>
<p class="tag">一杯ずつ、麺歴を刻め。</p>
<p class="lead">実食認証つきラーメン記録・発見アプリ　5か年事業計画（2027年1月〜2031年12月）</p>
</div></header>
<main class="wrap">
<nav class="toc" aria-label="目次"><p>目次</p><ol>{''.join(f'<li><a href="#{s}">{t}</a></li>' for s, t in TOC)}</ol></nav>
''')

# 01 サマリー
P.append(f'''<section>{h2(0)}
<p class="conclusion"><b>結論：</b>小さく始めて早く黒字化し、まねされにくい「実食データ」を積み上げる計画です。広告費に頼らず、シェア画像と「麺歴アワード」による口コミで伸ばします。</p>
<div class="tiles t5">
{tile('5年目（2031年）の売上高', big(b[2031]['rev']), f'保守 {big(c_[2031]["rev"])}／強気 {big(o_[2031]["rev"])}')}
{tile('3年目（2029年）の売上高', big(b[2029]['rev']), f'営業利益 {man_s(b[2029]["op"])}万円')}
{tile('営業黒字化', f'{first_op_year}年', '通年で営業利益がプラス')}
{tile('最大累積赤字', f'▲{abs(S["base"]["min_cum"]) / 1e4:,.0f}万円', f'{ymj(S["base"]["min_cum_at"])}。保守でも ▲{abs(S["cons"]["min_cum"]) / 1e4:,.0f}万円')}
{tile('2031年末の累計登録', ppl(b[2031]['reg']), f'{g("MAU", "mau")} {ppl(b[2031]["mau"])}')}
</div>
<p class="note">金額は税抜・円。特に断りがない数字は「標準シナリオ」です。代表の人件費は2029年まで0円（自己資金・兼業で運営）とし、2030年から役員報酬を計上しています。</p>
<ul class="pts">
<li><b>事業：</b>撮るだけで記録が残り、撮った位置と時刻が店と一致した一杯にだけ「{g('実食認証', 'verify')}」が付くラーメン記録・発見アプリ。自己申告の口コミが中心の市場で、確かめられる一次データそのものが{g('参入障壁（モート）', 'moat')}になります。</li>
<li><b>市場機会：</b>ラーメン店市場は2025年度見込みで8,855億円と過去最高。2027年度にも1兆円台に届く見通しです<sup><a href="#src1">1</a></sup>。価格上昇（「千円の壁」）で「一杯を外したくない」需要が強まっています。</li>
<li><b>収益モデル：</b>{g('フリーミアム', 'freemium')}。①過去写真チケット ②麺歴プレミアム ③店舗向けプラン ④タイアップ・紹介料の4本柱。<b>ランキングの順位はお金で売りません。</b></li>
<li><b>数値計画：</b>売上高は {YEARS[0]}年 {man(b[2027]['rev'])}万円 → 2029年 {man(b[2029]['rev'])}万円 → 2031年 {man(b[2031]['rev'])}万円。{first_op_year}年に通年で営業黒字になり、累積黒字化は{ymj(S['base']['cum_pos'])}です。</li>
<li><b>進め方：</b>5つの関門（{g('ステージゲート', 'gate')}）を置き、{g('KPI', 'kpi')}に届かなければ次の投資をしません。小さく試して直す{g('リーンスタートアップ', 'lean')}の進め方です。</li>
</ul>
</section>''')

# 02 事業概要
P.append(f'''<section>{h2(1)}
<div class="mvv">
<div><p class="l">ミッション</p><p>「本当に食べた一杯」を、一生の記録と、次の一杯の道しるべにする。</p></div>
<div><p class="l">ビジョン</p><p>日本でいちばん信頼される、ラーメンの実食データベースになる。</p></div>
</div>
<h3>{g('バリュープロポジション', 'vp')}（誰に、何を）</h3>
<div class="cards3">
<div class="card"><p class="l">ラーメン好き</p><p><b>記録の手間がほぼゼロ。</b>撮った場所から近くの店が候補に出て、品名と系統も入る。自分だけの採点、ランキング画像、制覇マップで「食べた歴史」を誇れる。</p></div>
<div class="card"><p class="l">ラーメン店</p><p><b>本当に来店した人だけの評価。</b>実食認証つきの点数と順位、常連の数が分かる。アワードのステッカーで店頭でもアピールできる。</p></div>
<div class="card"><p class="l">企業・スポンサー</p><p><b>熱量の高いラーメンファンとの接点。</b>食べた記録に基づく、うそのない好みの傾向に届けられる。</p></div>
</div>
<h3>{g('ペルソナ', 'persona')}</h3>
<div class="tw"><table class="tb"><thead><tr><th></th><th>どんな人</th><th>困りごと・ほしいもの</th><th>麺歴での価値</th></tr></thead><tbody>
<tr><th>コア層<br>「ラーメンフリーク」</th><td>30〜40代が中心。月8杯以上、遠征もする。SNSに写真を上げる</td><td>記録が面倒。食べた数や実績を、うそのない形で誇りたい</td><td>撮るだけ記録、実食認証、称号、制覇マップ</td></tr>
<tr><th>ライト層</th><td>月1〜3杯。友達の投稿を見て店を選ぶ</td><td>高くなった一杯で失敗したくない</td><td>好みの近い人の、実食に基づくランキング</td></tr>
<tr><th>店舗</th><td>個人経営の人気店・新店</td><td>口コミサイトの評価に不満。本当の常連を知りたい</td><td>実食認証つきの評価・分析、アワードの掲示物</td></tr>
</tbody></table></div>
<h3>現状（2026年12月）</h3>
<p>{g('MVP', 'mvp')}（ウェブ版）を<a href="./">公開中</a>です。運営費はほぼ0円です（GitHub Pages、地理院タイル、{g('OpenStreetMap', 'osm')}）。</p>
<ul class="chk">
<li>「一杯を撮る」で、近くの店を自動で候補表示</li><li>実食認証（撮影時の位置・時刻と店の位置を照合）</li>
<li>自分で項目と重みを決める採点と、ランキング画像</li><li>市区町村を塗る制覇マップ（画像でシェア）</li>
<li>行きたい店リスト、バックアップの書き出し</li><li>アプリ名「麺歴」・キャッチコピー決定、商標の事前調査済み</li>
</ul>
</section>''')

# 03 市場
P.append(f'''<section>{h2(2)}
<div class="tiles">
{tile('ラーメン店の市場規模', '8,855億円', '2025年度見込み・過去最高。前年度7,900億円から約12%増<sup><a href="#src1">1</a></sup>')}
{tile('月1回以上ラーメンを食べる人', '約5割', '49.6%<sup><a href="#src2">2</a></sup>')}
{tile('週1回以上食べる人', '3割超', 'ふだんラーメンを食べる人のうち<sup><a href="#src3">3</a></sup>')}
{tile('記録のあるラーメン店', '約2.4万軒', '大手記録アプリの説明より<sup><a href="#src6">6</a></sup>')}
</div>
<h3>{g('TAM・SAM・SOM', 'tam')}</h3>
<div class="cw">{tam()}</div>
<p>店舗向けの市場（B2B）は、記録のある約2.4万軒 × 月3,000円 × 12か月 ＝ <b>年約8.6億円</b>が上限の目安です。個人向けは、SAM約1,200万人 × 2031年の想定{g('ARPU', 'arpu')}（年約{b[2031]['rev'] / b[2031]['mau_avg']:,.0f}円）で、<b>年約{1200e4 * b[2031]['rev'] / b[2031]['mau_avg'] / 1e8:,.0f}億円</b>が参考値になります。</p>
<p class="note">TAMは「15〜69歳 約8,000万人 × 月1回以上食べる割合 約5割」、SAMは「TAM × 週1回以上の割合 約3割」で出した推計です。</p>
<h3>{g('PEST分析', 'pest')}</h3>
<div class="tw"><table class="tb"><thead><tr><th>観点</th><th>変化</th><th>麺歴への意味</th></tr></thead><tbody>
<tr><th>政治・法規</th><td>{g('スマホ新法', 'smartphone')}の全面施行（2025年12月）で、日本のApp Storeの手数料体系が変わった<sup><a href="#src4">4</a></sup>。{g('ステマ規制', 'stema')}で広告の表示が厳しくなった</td><td>アプリ内課金の手取りが増える（機会）。ランキングの公正さが信用の源になる（機会）</td></tr>
<tr><th>経済</th><td>市場は拡大する一方、原材料高で一杯の値段が上がり「千円の壁」が話題に<sup><a href="#src1">1</a></sup></td><td>「外したくない」ので、信頼できる評価の価値が上がる（機会）</td></tr>
<tr><th>社会</th><td>食べた記録をSNSで見せる文化、コレクション・推し活、遠征の楽しみ方</td><td>制覇マップ・称号・ランキング画像が自然に共有される（機会）</td></tr>
<tr><th>技術</th><td>写真の位置・時刻情報、画像AIの低価格化（写真の判定は1枚1円未満）、無料の地図データ</td><td>実食認証と自動入力を安く実現できる（機会）。位置の偽装には対策が必要（脅威）</td></tr>
</tbody></table></div>
</section>''')

# 04 競合
P.append(f'''<section>{h2(3)}
<div class="tw"><table class="tb"><thead><tr><th>サービス</th><th>主な用途</th><th>記録の手間</th><th>実食の証明</th><th>規模の目安</th></tr></thead><tbody>
<tr class="em"><th>麺歴</th><td>記録＋発見</td><td>撮るだけ（店は自動候補）</td><td>あり（位置×時刻）</td><td>MVP公開中</td></tr>
<tr><th>毎日がラーメン</th><td>記録＋店探し</td><td>手入力</td><td>なし</td><td>App Store評価 約1.2万件・★4.6<sup><a href="#src6">6</a></sup></td></tr>
<tr><th>ラーメン手帳</th><td>自分の記録帳</td><td>手入力</td><td>なし</td><td>評価 2,323件・★4.4</td></tr>
<tr><th>家系マニア</th><td>家系に特化したSNS</td><td>決まった項目を入力</td><td>なし</td><td>評価 43件・★4.8</td></tr>
<tr><th>ラーメンデータベース</th><td>レビューとランキング</td><td>手入力</td><td>なし</td><td>評価 335件・★2.0</td></tr>
<tr><th>食べログ・Googleマップ</th><td>飲食店全般の店探し</td><td>口コミを書く</td><td>なし</td><td>非常に大きい</td></tr>
</tbody></table></div>
<p class="note">評価件数と「実食の証明」の有無は、2026年12月に各App Storeページと紹介記事で確かめた範囲です。</p>
<h3>{g('ポジショニングマップ', 'pos')}</h3>
<div class="cw">{posmap()}</div>
<p>「実食の証明あり」の領域には競合がいません。ここを先に取り、記録が増えるほど価値が上がる{g('ネットワーク効果', 'network')}を効かせます。</p>
<h3>{g('SWOT分析', 'swot')}</h3>
<div class="swot">
<div class="sw-s"><p class="l">強み（S）</p><ul><li>実食認証という独自の信頼性</li><li>入力の手間がほぼゼロ</li><li>自分だけの採点・制覇マップ</li><li>無料の地図・店データで固定費が低い</li></ul></div>
<div class="sw-w"><p class="l">弱み（W）</p><ul><li>個人開発で体制が薄い</li><li>店のデータがOpenStreetMap頼み</li><li>iPhoneのウェブ版では過去写真を認証できない</li><li>認知がゼロ</li></ul></div>
<div class="sw-o"><p class="l">機会（O）</p><ul><li>市場は過去最高で1兆円目前</li><li>値上がりで「外したくない」需要</li><li>スマホ新法でアプリ手数料が低下</li><li>記録・コレクション文化</li></ul></div>
<div class="sw-t"><p class="l">脅威（T）</p><ul><li>大手アプリによる機能のまね</li><li>位置の偽装などの不正</li><li>ステマ規制・景品表示法</li><li>アプリストアの規約変更</li></ul></div>
</div>
</section>''')

# 05 ビジネスモデル
rows_bm = [('①', '過去写真チケット', 'スマホに残る昔のラーメン写真を、サーバーの検証（位置・日付・同じ写真の使い回しなど）に通ったものだけ「実食認証（過去の写真）」にする', '最初の30枚は無料（15枚案も検討中）。1枚100円／10枚900円／100枚5,000円', '2027年7月', 't'),
           ('②', '麺歴プレミアム', '詳しい統計、1年の「麺歴レポート」、写真の高画質保存、制覇マップの高画質出力と着せ替え', '月400円', '2028年4月', 'p'),
           ('③', '店舗向けプラン', '自店の評価・系統別順位の分析、実食認証ベースの常連数、店頭POP・アワードのステッカー、お知らせ掲載', '月3,000円', '2028年7月（β版は1月から無料）', 's'),
           ('④', 'タイアップ・紹介料', '麺歴アワードの協賛、お取り寄せラーメンなどの紹介料（成果報酬）', '協賛は個別。紹介料は購入額の8%前後', '2028年7月', 'a')]
P.append(f'''<section>{h2(4)}
<p>{g('フリーミアム', 'freemium')}です。記録・実食認証・ランキング・制覇マップは無料のまま、深く使いたい人と店舗・企業から収益を得ます。個人向けは{g('B2C', 'b2c')}、店舗向けは月額の{g('SaaS', 'saas')}です。</p>
<div class="cw">{bm_diagram()}</div>
<p class="note">青い実線（¥）はお金、灰色の点線は価値・データの流れです。スマホアプリ内の支払いはApple・Googleの{g('アプリ内課金', 'iap')}を使い、手数料15%を見込みます。</p>
<div class="tw"><table class="tb"><thead><tr><th></th><th>収益源</th><th>中身</th><th>価格（仮）</th><th>開始</th><th>2031年の構成比</th></tr></thead><tbody>
{''.join(f'<tr><th>{n}</th><td><i class="sw {STREAMS[i][2]}"></i><b>{t}</b></td><td>{d}</td><td>{pr}</td><td>{st}</td><td class="r">{share31[k] * 100:.0f}%</td></tr>' for i, (n, t, d, pr, st, k) in enumerate(rows_bm))}
</tbody></table></div>
<div class="rule"><p class="l">守ること</p><ul>
<li><b>順位と評価はお金で動かさない。</b>店舗向けプランやスポンサーは、ランキングに一切影響しません（ステマ規制・{g('景品表示法', 'keihyo')}への対応であり、信用そのものを守るため）。</li>
<li><b>有料の過去写真は「通算部門」だけ。</b>年間ランキングは、その場で撮った実食認証だけで決めます。お金で上位に入れない形にします。</li>
<li><b>買う前に、場所の情報がない写真は認証されないことをはっきり示す。</b>選んだ写真を先に判定して「場所あり 32枚／場所なし 8枚」のように見せ、必要な分だけ買えるようにします。</li>
</ul></div>
<p class="note">チケットの値段と無料の枚数はまだ決まっていません。この計画では上の値段で、初回の平均購入額を1,800円（10枚パック2つ分）としています。</p>
</section>''')

# 06 GTM
PH = [('p1', 'Phase 1　検証', '2027年1〜6月', '友人テスト、本登録、規約', '本登録 1,000人'),
      ('p2', 'Phase 2　立ち上げ', '2027年7〜12月', 'iPhone版、チケット、ランキング', '累計 1万人'),
      ('p3', 'Phase 3　拡大', '2028年', 'Android版、アワード、プレミアム、店舗β', '累計 5万人'),
      ('p4', 'Phase 4　多角化', '2029年', '店舗プラン本格化、協賛、法人化', '累計 15万人'),
      ('p5', 'Phase 5　スケール', '2030〜2031年', '体制強化、全国アワード', '累計 50万人')]
P.append(f'''<section>{h2(5)}
<p>広告費で人を集めるのではなく、使うほど外に広がる仕組み（{g('グロースループ', 'loop')}）で伸ばします。{g('GTM', 'gtm')}は5つのフェーズで段階的に広げます。</p>
<div class="phases">{''.join(f'<div class="ph {c}"><p class="pt">{t}</p><p class="pd">{d}</p><p class="px">{x}</p><p class="pk">目標：{k}</p></div>' for c, t, d, x, k in PH)}</div>
<h3>2つのグロースループ</h3>
<div class="loops">
<div class="loop"><p class="l">ループA：シェア画像（個人）</p><ol><li>一杯を撮る</li><li>ランキング・制覇マップの画像ができる</li><li>SNSに投稿（アプリ名とURL入り）</li><li>見た人が始める</li></ol><p class="back">↺ 最初に戻る</p></div>
<div class="loop"><p class="l">ループB：麺歴アワード（店舗）</p><ol><li>実食認証の記録がたまる</li><li>年に一度「麺歴アワード」を発表</li><li>受賞店がステッカー掲示・告知</li><li>来店客が知って始める</li></ol><p class="back">↺ 最初に戻る</p></div>
</div>
<div class="tw"><table class="tb"><thead><tr><th>チャネル</th><th>やること</th><th>見る数字</th></tr></thead><tbody>
<tr><th>発信パートナー・SNS</th><td>ラーメン系アカウント（フォロワー約4,000人）を起点に、得意な系統・地域に絞って熱心な仲間を集める</td><td>初期登録数、投稿数</td></tr>
<tr><th>シェア画像（{g('UGC', 'ugc')}）</th><td>ランキング・制覇マップ画像にアプリ名とURLを入れる</td><td>シェア数、{g('K係数', 'viral')}（目標0.3以上）</td></tr>
<tr><th>YouTube TOP10</th><td>累計1万人の時点で「人気店TOP10」「いちばん店を巡った人」を発表</td><td>再生数、発表月の新規登録</td></tr>
<tr><th>麺歴アワード</th><td>受賞店にステッカー・POPを配り、店頭とお店のSNSで広げてもらう</td><td>掲示店舗数、店舗経由の登録</td></tr>
<tr><th>{g('PR', 'pr')}・{g('ASO', 'aso')}</th><td>アワード発表のプレスリリース。App Storeの検索語と画像を整える</td><td>掲載数、ストアの転換率</td></tr>
</tbody></table></div>
<p class="callout"><b>広告に頼らない理由：</b>登録者1人あたりの{g('LTV', 'ltv')}（3年・粗利）は約{ltv:,.0f}円です。{g('LTV/CAC', 'ltvcac')}を3倍以上に保つには、1人を集める費用（{g('CAC', 'cac')}）を約{ltv / 3:,.0f}円以内に抑える必要があり、ネット広告では届きません。だから口コミとPRを主役にします（詳しくは<a href="#ue">ユニットエコノミクス</a>）。</p>
</section>''')

# 07 ロードマップ
P.append(f'''<section>{h2(6)}
<p>2026年12月から2028年12月までの工程です。横棒は作業の期間、ひし形は{g('マイルストーン', 'milestone')}、黒いひし形は関門（{g('ステージゲート', 'gate')}）です。棒にカーソルを合わせるか、タップすると期間が出ます。</p>
<div class="cw gtw">{gantt()}</div>
<details><summary>表で見る</summary>{gantt_table()}</details>
<h3>関門（Go／No-Go の基準）</h3>
<div class="tw"><table class="tb"><thead><tr><th>関門</th><th>時期</th><th>Goの基準</th><th>届かないとき</th></tr></thead><tbody>
<tr><th>G1</th><td>2027年1月</td><td>友人テストで「毎週記録したい」が7割以上</td><td>撮影から保存までの流れを直して再テスト</td></tr>
<tr><th>G2</th><td>2027年6月</td><td>本登録1,000人、4週後の{g('継続率', 'retention')}30%以上</td><td>iPhone版を延期し、通知・称号など続ける理由を足す</td></tr>
<tr><th>G3</th><td>2027年10月</td><td>過去写真チケットの購入率（新規登録比）4%以上</td><td>無料枠・値段・見せ方を見直す（{g('ピボット', 'pivot')}も検討）</td></tr>
<tr><th>G4</th><td>2027年12月</td><td>累計1万人、週次の記録者2,000人以上</td><td>YouTube発表を延期し、コア層の獲得に集中</td></tr>
<tr><th>G5</th><td>2028年6月</td><td>店舗β版30店、有料で続けたい店が5割以上</td><td>店舗向けの中身を作り直し、正式開始を延期</td></tr>
</tbody></table></div>
</section>''')

# 08 KPI
FUN = [('サイト・ストアへの訪問', 10000, '100%'), ('最初の一杯を撮る', 3500, '35%'), ('本登録', 2100, '撮った人の60%'), ('4週後も記録している', 840, '本登録の40%'), ('有料（チケット・プレミアム）', 126, '本登録の6%')]
P.append(f'''<section>{h2(7)}
<div class="nsm"><p class="l">{g('ノーススターメトリック', 'nsm')}</p><p class="v">週に1杯以上、実食認証つきで記録した人の数</p><p class="d">「本当に食べた一杯」が毎週たまっていることが、利用者の満足・ランキングの信頼・店舗への価値のすべてにつながるため、これを全員が追う1つの数字にします。</p></div>
<h3>{g('KPIツリー', 'tree')}</h3>
<div class="tree"><div class="node root">売上高（{g('KGI', 'kgi')}）</div>
<div class="branches">
<div class="br"><div class="node">個人向け売上<br><small>＝ MAU × 課金率 × ARPPU</small></div><ul>
<li><b>{g('MAU', 'mau')}</b> ＝ 新規登録 × 継続率（{g('コホート', 'cohort')}の積み上げ）<ul><li>新規登録 ← シェア画像・アワード・SNS</li><li>継続率 ← 実食認証・称号・年間レポート</li></ul></li>
<li><b>{g('課金率', 'cvr')}</b> ← 過去写真の枚数、プレミアムの中身</li>
<li><b>{g('ARPPU', 'arppu')}</b> ← チケットの単価・まとめ買い</li></ul></div>
<div class="br"><div class="node">店舗向け売上<br><small>＝ 有料店舗数 × 月3,000円</small></div><ul><li>有料店舗数 ← 実食データの量、アワード</li><li>{g('チャーンレート', 'churn')} ← 分析の役立ち度</li></ul></div>
<div class="br"><div class="node">協賛・紹介料</div><ul><li>協賛 ← アワードの知名度</li><li>紹介料 ← MAU × 購入率</li></ul></div>
</div></div>
<h3>{g('ファネル', 'funnel')}（目標の転換率・訪問1万人あたり）</h3>
<div class="funnel">{''.join(f'<div class="fr"><span class="fl">{n}</span><span class="fb"><i class="f{i}" style="width:{max(v / 100, 1.2):.1f}%"></i></span><span class="fnv">{v:,}人<small>{r}</small></span></div>' for i, (n, v, r) in enumerate(FUN))}</div>
<h3>利用者数の見通し</h3>
{scn_switch()}
{legend([('累計登録', 's1'), ('MAU', 's2')])}
<div class="cw">{per_scn(users_chart)}</div>
<p class="note">線にカーソルを合わせるか、タップすると月ごとの人数が出ます。冬にラーメンを食べる人が増える季節の波を入れています。</p>
<h3>年ごとのKPI</h3>
{per_scn(kpi_table)}
<p class="note">{g('ARPU', 'arpu')}は売上高 ÷（その年の平均MAU × 12か月）です。</p>
</section>''')

# 09 売上予測
def r12(p): return f"{ret(p, 12) * 100:.0f}%"
P.append(f'''<section>{h2(8)}
<p>月ごとの収支モデル（2027年1月〜2031年12月の60か月）で計算しました。前提を変えた3つの筋書きで比べる{g('シナリオ分析', 'scenario')}です。</p>
{scn_switch()}
{legend([(n, c) for _, n, c in STREAMS])}
<div class="cw">{per_scn(rev_chart)}</div>
<p class="note">棒の上の数字は売上高（万円）です。棒にカーソルを合わせるか、タップすると内訳が出ます。</p>
<h3>シナリオ別の売上高</h3>
{legend([('標準', 's1'), ('保守', 's2'), ('強気', 's3')])}
<div class="cw">{scen_chart()}</div>
{scen_table()}
<h3>前提条件</h3>
<div class="tw"><table class="tb"><thead><tr><th>項目</th><th>保守</th><th>標準</th><th>強気</th></tr></thead><tbody>
<tr><th>新規登録（2028年 → 2031年、年間）</th><td>2万 → 10万人</td><td>4万 → 20万人</td><td>7.2万 → 36万人</td></tr>
<tr><th>2027年末の累計登録</th><td>5,000人</td><td>1万人</td><td>1.8万人</td></tr>
<tr><th>登録12か月後の継続率</th><td>{r12(CONS)}</td><td>{r12(BASE)}</td><td>{r12(OPT)}</td></tr>
<tr><th>チケットの初回購入率（新規登録比）</th><td>4%</td><td>6%</td><td>7.5%</td></tr>
<tr><th>チケット初回の平均額／追加購入</th><td colspan="3">1,800円／MAUの0.6%が毎月900円（10枚）</td></tr>
<tr><th>プレミアムの加入率（MAU比・月）／解約率</th><td>0.14%／5%</td><td>0.2%／5%</td><td>0.25%／5%</td></tr>
<tr><th>店舗の新規契約（累計登録1,000人あたり・月）</th><td>0.07店</td><td>0.12店</td><td>0.16店</td></tr>
<tr><th>アワード協賛（2029年 → 2031年）</th><td>15万 → 150万円</td><td>50万 → 500万円</td><td>75万 → 750万円</td></tr>
<tr><th>マーケティング費・人件費</th><td>標準の40%・30%</td><td>PLのとおり</td><td>標準の150%・130%</td></tr>
<tr><th>共通</th><td colspan="3">ストア手数料15%（スマホ新法後の手数料10%＋決済5%<sup><a href="#src4">4</a></sup>）、カード決済3.6%、インフラ・AIはMAU1人あたり月6円＋固定費、店舗の解約率は月3%、Android版公開（2028年1月）まではiPhone利用者を65%、季節変動（冬に多い）を反映</td></tr>
</tbody></table></div>
</section>''')

# 10 PL
P.append(f'''<section>{h2(9)}
{scn_switch()}
{per_scn(pl_table)}
<p class="note">▲はマイナスです。{g('売上総利益（粗利）', 'gross')}＝売上高 − 売上原価、{g('営業利益', 'op')}＝粗利 − {g('販管費', 'sga')}。表全体は{g('PL（損益計算書）', 'pl')}の形です。</p>
<h3>累積損益（{g('Jカーブ', 'jcurve')}）</h3>
<div class="cw">{per_scn(jcurve)}</div>
<p class="note">1月の段差は、麺歴アワードの協賛（2029年から）を1月に計上しているためです。線にカーソルを合わせるか、タップすると月ごとの値が出ます。</p>
<h3>費用の考え方</h3>
<ul class="pts">
<li><b>2027年の費用は約90万円：</b>iPhoneアプリを作るためのMac（約10万円）、利用規約などの専門家確認（約20万円）、資金決済法などの相談（約10万円）、商標の出願と登録（2区分で約8.6万円<sup><a href="#src7">7</a></sup>）、Apple Developer（年約1.5万円）、SNSでの少額の告知。</li>
<li><b>変動費は小さい：</b>地図は地理院タイル、店はOpenStreetMapで無料。サーバーと写真のAI判定は、MAU1人あたり月6円程度です。</li>
<li><b>人を増やすのは数字を見てから：</b>2028年に業務委託（問い合わせ対応・投稿の見回り・デザイン）、2030年にエンジニアと役員報酬。保守シナリオでは人件費を3割、広告費を4割に抑えます。</li>
</ul>
</section>''')

# 11 ユニットエコノミクス
P.append(f'''<section>{h2(10)}
<p>顧客1人あたりの採算（{g('ユニットエコノミクス', 'unit')}）です。標準シナリオの2029年の数字から出しています。</p>
<div class="tiles t3">
{tile(g('ARPU', 'arpu') + '（MAU1人・月）', f'{arpu29:,.0f}円', '売上高 ÷ 平均MAU ÷ 12')}
{tile('登録者1人の' + g('LTV', 'ltv'), f'{ltv:,.0f}円', '3年間・粗利とパートナー報酬を引いた後')}
{tile('平均の' + g('CAC', 'cac'), f'{cac_blend:,.0f}円', 'マーケティング費 ÷ 新規登録（口コミ込み）')}
{tile(g('LTV/CAC', 'ltvcac'), f'{ltv / cac_blend:.1f}倍', '3倍以上が健全の目安')}
{tile('プレミアム会員のLTV', f'{prem_ltv:,.0f}円', '月400円 × 手取り85% ÷ 解約率5%')}
{tile('店舗1店のLTV', f'{shop_ltv:,.0f}円', '月3,000円 × 手取り96.4% ÷ 解約率3%')}
</div>
<ul class="pts">
<li><b>個人の採算は「口コミ前提」で成り立つ：</b>LTVが約{ltv:,.0f}円なので、LTV/CACを3倍以上に保つには、1人を集める費用を約{ltv / 3:,.0f}円以内にする必要があります。ネット広告ではほぼ届かないため、広告は検証用の少額に限ります。</li>
<li><b>継続課金の1人あたり価値は大きい：</b>プレミアム会員は約{prem_ltv:,.0f}円、店舗は約{shop_ltv / 1e4:.1f}万円。中期的には、この2つの比率を上げるほど売上が安定します。</li>
<li><b>{g('ペイバック期間', 'payback')}：</b>チケットは買った月に回収できるため、個人向けの獲得費用はほぼその月のうちに戻ります。</li>
</ul>
</section>''')

# 12 感応度
top = TOR_RES[0]
P.append(f'''<section>{h2(11)}
<p>前提を1つずつ ±20% 動かしたとき、2029年の売上高がどれだけ動くかを比べました（{g('感応度分析・トルネード図', 'sensitivity')}）。</p>
<div class="lg"><span><i class="sw dn"></i>前提を20%下げたとき</span><span><i class="sw up"></i>前提を20%上げたとき</span></div>
<p class="note">棒の端の数字は、基準からの増減（万円）です。</p>
<div class="cw">{TOR}</div>
<ul class="pts">
<li><b>いちばん効くのは新規登録数：</b>±20%で、売上が約{(top[2] - top[1]) / 2e4:,.0f}万円上下します。シェア画像とアワードの効果を毎月測ります。</li>
<li><b>継続率の影響が小さく見えるのは、売上の多くがチケットの初回購入（新規）から来るため</b>です。新規が鈍ると売上も鈍る構造なので、継続課金（プレミアム・店舗向け）の比率を上げることが中期の課題です。</li>
</ul>
</section>''')

# 13 リスク
RISKS = [(1, '大手アプリによる機能のまね', 3, 2, '早く出してコア層を先に固める。実食データの蓄積とアワードのブランドは後から追いつきにくい'),
         (2, '位置の偽装・写真の改ざんによる不正', 3, 2, 'サーバーでAI判定・移動速度・同じ写真の使い回しを確認。過去写真は月150枚まで、別の印にする'),
         (3, '継続率が想定を下回る', 3, 2, '関門G2で早く見つける。通知・称号・年間レポートで続ける理由を足す'),
         (4, 'OpenStreetMapにない店で認証できない', 2, 3, 'その場で撮った最初の一杯で店の基準点を作る。2人目の現地確認で「確認済みのお店」にする'),
         (5, 'iPhoneのウェブ版では写真の場所が消える', 2, 3, '発生済み。iPhoneアプリで写真ライブラリから読む。ウェブ版は「一杯を撮る」へ案内'),
         (6, '低い点をつけられた店からの苦情', 2, 2, '公開は点数と順位だけ。感想の文章は本人だけに見せる。通報と削除の窓口を作る'),
         (7, 'ストア審査・手数料・規約の変更', 2, 2, 'ウェブ版を並行して持つ。店舗向けはウェブで決済する'),
         (8, '景品表示法・ステマ規制', 3, 1, '順位を売らない。お金に関わる部門と年間部門を分ける。賞品は称号が中心'),
         (9, 'プライバシー（記録から生活圏が分かる）', 3, 1, '公開は本人の同意制。日時をぼかし、自宅の近くを隠す設定'),
         (10, '資金決済法（チケットの未使用残高）', 2, 1, '基準日（3月末・9月末）の残高を見張る。1,000万円を超えそうなら届出と供託、または有効期限6か月以内に'),
         (11, 'AI・サーバー費のふくらみ', 1, 2, '1人1日の上限と、月の予算を超えたら止める仕組み')]
def risk_grid():
    lv = {1: '低', 2: '中', 3: '高'}
    o = ['<div class="rg" role="table" aria-label="リスクの重大度マップ"><div class="rh"></div>']
    for l in (1, 2, 3): o.append(f'<div class="rh" role="columnheader">発生の可能性：{lv[l]}</div>')
    for im in (3, 2, 1):
        o.append(f'<div class="rh rv" role="rowheader">影響：{lv[im]}</div>')
        for l in (1, 2, 3):
            sc = im * l; cls, tag = ('hi', '優先度 高') if sc >= 6 else ('md', '優先度 中') if sc >= 3 else ('lo', '優先度 低')
            chips = ''.join(f'<span class="chip" data-tip="{esc(f"R{n} {t}")}" tabindex="0">R{n}</span>' for n, t, i_, l_, _ in RISKS if i_ == im and l_ == l)
            o.append(f'<div class="rc {cls}" role="cell"><span class="rt">{tag}</span>{chips}</div>')
    o.append('</div>')
    return ''.join(o)
lvj = {1: '低', 2: '中', 3: '高'}
P.append(f'''<section>{h2(12)}
{risk_grid()}
<div class="tw"><table class="tb"><thead><tr><th>No.</th><th>リスク</th><th>影響</th><th>可能性</th><th>対策</th></tr></thead><tbody>
{''.join(f'<tr><th>R{n}</th><td>{esc(t)}</td><td>{lvj[i]}</td><td>{lvj[l]}</td><td>{esc(m)}</td></tr>' for n, t, i, l, m in RISKS)}
</tbody></table></div>
<p class="note">{g('資金決済法', 'shikin')}、{g('特定商取引法の表記', 'tokusho')}、利用規約は、公開前に専門家に確認します。</p>
</section>''')

# 14 体制と資金
P.append(f'''<section>{h2(13)}
<h3>体制</h3>
<div class="tw"><table class="tb"><thead><tr><th>役割</th><th>担当</th><th>時期</th></tr></thead><tbody>
<tr><th>代表（企画・開発・運営）</th><td>プロダクトの責任者。数字を見て関門の判断をする</td><td>2026年〜</td></tr>
<tr><th>発信パートナー</th><td>ラーメン系SNSアカウントの運営者。初期の認知とコミュニティ作り。取り分は売上の10%を仮置きし、書面で決める</td><td>2027年〜</td></tr>
<tr><th>開発支援AI</th><td>設計・実装・文書作成の支援</td><td>2026年〜</td></tr>
<tr><th>業務委託</th><td>問い合わせ対応、投稿の見回り、デザイン</td><td>2028年〜</td></tr>
<tr><th>エンジニア・CS</th><td>規模に合わせて業務委託から始める</td><td>2030年〜</td></tr>
<tr><th>専門家</th><td>弁護士（規約・資金決済法）、税理士（法人化後）</td><td>必要に応じて</td></tr>
</tbody></table></div>
<h3>資金計画</h3>
<div class="tiles">
{tile('手元に用意する資金（推奨）', '200万円', f'保守シナリオの最大累積赤字 ▲{abs(S["cons"]["min_cum"]) / 1e4:,.0f}万円＋予備')}
{tile('2027年の費用', '約90万円', 'Mac・専門家確認・商標・SNS告知など')}
{tile('法人化', '2029年1月', '合同会社。設立費用は約10万円')}
{tile('外部からの資金', 'G4のあと検討', '日本政策金融公庫の創業融資、エンジェル投資など')}
</div>
<p>立ち上げは自己資金で行う{g('ブートストラップ', 'bootstrap')}です。毎月出ていくお金（{g('バーンレート', 'burn')}）が小さいため、売上が想定を下回っても長く続けられます。外から資金を入れるのは、関門G4（累計1万人）を越え、広げる速さを上げたいときだけにします。</p>
</section>''')

# 15 直近90日
P.append(f'''<section>{h2(14)}
<div class="tw"><table class="tb"><thead><tr><th>時期</th><th>やること</th><th>担当</th><th>終わりの目安</th></tr></thead><tbody>
<tr><td>2026年12月〜2027年1月</td><td>友人テスト（5〜10人・2週間）と感想の回収</td><td>代表</td><td>関門G1の判定</td></tr>
<tr><td>2027年1月</td><td>ドメイン（menreki.jp など）を取る</td><td>代表</td><td>新しいURLで開ける</td></tr>
<tr><td>2027年1月</td><td>商標を出願する（第9類・第42類）</td><td>代表</td><td>出願番号の取得</td></tr>
<tr><td>2027年1月</td><td>チケットの値段と無料の枚数（15枚か30枚か）を決める</td><td>代表</td><td>価格表の確定</td></tr>
<tr><td>2027年1月</td><td>発信パートナーとの取り分を書面で決める</td><td>代表</td><td>合意書</td></tr>
<tr><td>2027年1〜4月</td><td>アカウント（本登録）と同期サーバーを作る</td><td>代表・開発支援AI</td><td>スマホとウェブで記録が同期</td></tr>
<tr><td>2027年2〜4月</td><td>利用規約・プライバシーポリシー・特商法表記を改める</td><td>代表・専門家</td><td>専門家の確認済み</td></tr>
<tr><td>2027年3月</td><td>Macを用意し、Apple Developerに登録する</td><td>代表</td><td>iPhoneアプリの試作が動く</td></tr>
</tbody></table></div>
</section>''')

# 16 用語集
GLOSS = [
 ('戦略・市場', [
  ('tam', 'TAM・SAM・SOM', 'TAM（Total Addressable Market）は理論上届きうる市場全体、SAM（Serviceable Available Market）は自社の商品と届け方で狙える市場、SOM（Serviceable Obtainable Market）は計画期間内に実際に取りにいく分。'),
  ('pest', 'PEST分析', '政治・法規（Politics）、経済（Economy）、社会（Society）、技術（Technology）の4つの外部環境から、機会と脅威を整理する手法。'),
  ('swot', 'SWOT分析', '自社の強み（Strengths）・弱み（Weaknesses）と、外部の機会（Opportunities）・脅威（Threats）を4つの枠で整理する手法。'),
  ('pos', 'ポジショニングマップ', '2つの軸で競合と自社の位置を図にし、まだ誰もいない領域を見つける図。'),
  ('moat', '参入障壁（モート）', '他社がまねしにくい優位性。城の堀（moat）のたとえ。麺歴では、たまっていく実食データ。'),
  ('vp', 'バリュープロポジション', '顧客が「ほかではなく、これを選ぶ理由」になる提供価値。'),
  ('persona', 'ペルソナ', '代表的な顧客像を、年齢や行動まで具体的な一人の人物として描いたもの。'),
  ('gtm', 'GTM（Go-To-Market）', '誰に、どの経路で、どう届けて広げるかという市場投入の計画。'),
  ('mvp', 'MVP（Minimum Viable Product）', '仮説を確かめられる最小限の製品。麺歴では今のウェブ版。'),
  ('lean', 'リーンスタートアップ', '小さく作り、測り、学んで直すサイクルを速く回す事業の進め方。'),
  ('pivot', 'ピボット', '検証の結果を受けて、狙う顧客や提供価値の方向を切り替えること。'),
  ('ugc', 'UGC（User Generated Content）', '利用者が作るコンテンツ。麺歴では写真・記録・ランキング画像など。'),
  ('viral', 'バイラル・K係数', '利用者が新しい利用者を連れてくる広がり方。K係数は「1人が平均何人を連れてくるか」。1を超えると広告なしでも増え続ける。'),
  ('loop', 'グロースループ', '利用 → 成果物の共有 → 新しい利用者 → 利用…と、成長が自分で回り続ける仕組み。'),
  ('network', 'ネットワーク効果', '利用者や記録が増えるほど、サービスの価値が上がる効果。'),
  ('pr', 'PR（パブリックリレーションズ）', '報道や記事など、広告以外の方法で知ってもらう活動。'),
  ('aso', 'ASO（App Store Optimization）', 'アプリストアの検索や一覧で見つけてもらうための、名前・説明・画像などの最適化。'),
 ]),
 ('収益モデル', [
  ('freemium', 'フリーミアム', '基本は無料で使ってもらい、一部の高度な機能や追加分でお金をいただくモデル。'),
  ('b2c', 'B2C・B2B', 'B2C（Business to Consumer）は個人向けの取引、B2B（Business to Business）は企業・店舗向けの取引。'),
  ('saas', 'SaaS（Software as a Service）', 'インターネット経由で、月額などで提供するソフトウェア。店舗向けプランがこれにあたる。'),
  ('iap', 'アプリ内課金（IAP）', 'アプリの中で、AppleやGoogleの決済を通して売る方法。使うとなくなる「消費型」（チケットなど）と、毎月自動で更新される「サブスクリプション」がある。'),
 ]),
 ('指標（KPI）', [
  ('kgi', 'KGI（Key Goal Indicator）', '最終的な目標の数字。この計画では売上高。'),
  ('kpi', 'KPI（Key Performance Indicator）', 'KGIを達成するために追う途中の数字。継続率や課金率など。'),
  ('nsm', 'ノーススターメトリック（NSM）', '顧客が受け取っている価値をいちばんよく表す1つの数字。チーム全員が目指す「北極星」。'),
  ('tree', 'KPIツリー', 'KGIを掛け算・足し算で分解し、どのKPIを動かせばよいかを木の形で示した図。'),
  ('funnel', 'ファネル', '訪問 → 利用 → 登録 → 継続 → 課金と、段階ごとに人数が絞られていく様子。漏斗（じょうご）のたとえ。'),
  ('mau', 'MAU・WAU・DAU', 'それぞれ1か月・1週間・1日のあいだに使った人の数（アクティブユーザー数）。'),
  ('retention', '継続率（リテンション）', '登録してから一定期間たっても使い続けている人の割合。'),
  ('churn', 'チャーンレート（解約率）', '有料会員や契約店舗が、一定期間にやめる割合。'),
  ('cohort', 'コホート', '同じ時期に登録した利用者のまとまり。継続率はコホートごとに追う。'),
  ('cvr', 'CVR・課金率', 'CVR（Conversion Rate）は次の段階に進んだ人の割合。課金率はお金を払った人の割合。'),
  ('arpu', 'ARPU（Average Revenue Per User）', '利用者1人あたりの平均売上。'),
  ('arppu', 'ARPPU（Average Revenue Per Paying User）', 'お金を払った人1人あたりの平均売上。'),
  ('ltv', 'LTV（Life Time Value）', '1人の顧客が、使い始めてからやめるまでにもたらす利益（または売上）の合計。'),
  ('cac', 'CAC（Customer Acquisition Cost）', '顧客1人を獲得するのにかかった費用。'),
  ('ltvcac', 'LTV/CAC', '獲得にかけた費用の何倍を回収できるかを表す比率。3倍以上が健全の目安。'),
  ('payback', 'ペイバック期間', '顧客の獲得にかけた費用を、その顧客からの利益で取り戻すまでの期間。'),
  ('unit', 'ユニットエコノミクス', '顧客1人（1単位）あたりで見た採算。'),
 ]),
 ('財務・計画', [
  ('pl', 'PL（損益計算書）', '一定期間の売上・費用・利益をまとめた表。Profit and Loss statement。'),
  ('gross', '売上総利益（粗利）', '売上高から売上原価（決済手数料・サーバー代など）を引いた利益。'),
  ('sga', '販管費（販売費及び一般管理費）', '広告費・人件費・事務費など、売るためと会社を回すための費用。'),
  ('op', '営業利益', '粗利から販管費を引いた、本業でのもうけ。'),
  ('jcurve', 'Jカーブ', '立ち上げ期に累積損益がいったんマイナスに沈み、その後に上がっていく、アルファベットのJに似た形。'),
  ('burn', 'バーンレート・ランウェイ', 'バーンレートは毎月出ていく現金の額。ランウェイは手元の資金があと何か月もつか。'),
  ('bootstrap', 'ブートストラップ', '外から資金を集めず、自己資金と売上だけで事業を回すこと。'),
  ('scenario', 'シナリオ分析', '前提を変えた複数の筋書き（保守・標準・強気）で数字を比べる手法。'),
  ('sensitivity', '感応度分析・トルネード図', '前提を1つずつ動かし、結果がどれだけ変わるかを比べる手法。影響の大きい順に横棒を並べた図が、竜巻の形に似るのでトルネード図と呼ぶ。'),
  ('gate', 'ステージゲート（Go／No-Go判断）', '段階の終わりに関門を置き、基準を満たせば次へ進み（Go）、満たさなければ止める・直す（No-Go）と判断する仕組み。'),
  ('milestone', 'マイルストーン', '計画の中の重要な節目（公開日など）。ガントチャートではひし形で示す。'),
 ]),
 ('法律・制度', [
  ('stema', 'ステマ規制', '広告であることを隠した宣伝（ステルスマーケティング）を、景品表示法の不当表示として禁止する規制。2023年10月施行。'),
  ('keihyo', '景品表示法', '実際よりよく見せる表示や、過大な景品を禁止する法律。懸賞の景品には金額の上限がある。'),
  ('shikin', '資金決済法（前払式支払手段）', '先に代金を受け取るチケットやポイントのルール。自社だけで使えるものは、基準日（3月末・9月末）の未使用残高が1,000万円を超えると届出と供託が必要。有効期限が6か月以内なら対象外。'),
  ('tokusho', '特定商取引法の表記', 'ネットで物やサービスを売る事業者が、名前・連絡先・返品条件などを示す義務。'),
  ('smartphone', 'スマホ新法', 'スマートフォンソフトウェア競争促進法。スマホのアプリストアや決済に競争を促す法律で、2025年12月に全面施行。これを受けてAppleは日本のApp Storeの手数料体系を変えた。'),
 ]),
 ('技術・麺歴の用語', [
  ('osm', 'OpenStreetMap（OSM）', '誰でも編集できる、無料の世界地図データ。麺歴は店の位置の基準に使う。'),
  ('verify', '実食認証', '麺歴独自の仕組み。撮影したときの位置と時刻が店と一致した一杯にだけ付く印。過去の写真はサーバーの検証を通ったものに別の印が付く。'),
 ]),
]
ids = {i for _, items in GLOSS for i, _, _ in items}
missing = set(GL) - ids
assert not missing, missing
P.append(f'''<section>{h2(15)}
<p>本文の下線つきの言葉は、ここにつながっています。</p>
{''.join(f'<h3>{esc(grp)}</h3><dl class="gloss">' + ''.join(f'<div id="g-{i}"><dt>{esc(t)}</dt><dd>{esc(d)}</dd></div>' for i, t, d in items) + '</dl>' for grp, items in GLOSS)}
</section>''')

# 出典・注意書き
P.append('''<section class="src"><h2 id="src">出典</h2><ol>
<li id="src1">帝国データバンク「ラーメン店市場、25年度は8855億円」（<a href="https://prtimes.jp/main/html/rd/p/000001375.000043465.html" rel="noopener">PR TIMES</a>）、同「ラーメン店市場、2024年度は7900億円」（<a href="https://www.zaikei.co.jp/releases/2992555/" rel="noopener">財経新聞</a>）</li>
<li id="src2"><a href="https://www.nippon.com/ja/japan-data/h02466/" rel="noopener">nippon.com「Japan Data」</a>（ラーメンを食べる頻度：月1回以上 49.6%）</li>
<li id="src3">NEXER・一蘭「ラーメンの利用実態調査」（<a href="https://koubo.jp/press-release/prtimes/c44800_r3009" rel="noopener">プレスリリース</a>）</li>
<li id="src4"><a href="https://www.apple.com/newsroom/2025/12/apple-announces-changes-to-ios-in-japan/" rel="noopener">Apple Newsroom（2025年12月）</a>：日本のiOSとApp Storeの変更</li>
<li id="src5"><a href="https://developer.apple.com/jp/app-store/small-business-program/" rel="noopener">App Store Small Business Program</a></li>
<li id="src6">毎日がラーメン（<a href="https://apps.apple.com/jp/app/id791934029" rel="noopener">App Store</a>／<a href="https://apps.apple.com/app/id1037158229" rel="noopener">店舗用アプリ</a>：2万4千軒・26万件以上の記録）</li>
<li id="src7"><a href="https://www.jpo.go.jp/system/process/tesuryo/hyou.html" rel="noopener">特許庁「産業財産権関係料金一覧」</a>（商標の出願料・登録料）</li>
</ol>
<p class="note">市場・競合の情報は2026年12月に確認したものです。売上・費用の数字は、上の前提に基づく試算であり、将来の成果を約束するものではありません。</p>
</section>
</main>
<footer><div class="wrap"><p><a href="./">麺歴を開く</a>　／　<a href="#top" onclick="scrollTo(0,0);return false">ページの先頭へ</a></p></div></footer>
<div id="tip" role="tooltip" hidden></div>
<script>
(() => {
 const tip = document.getElementById('tip');
 const place = (e, el) => {
  let x, y;
  if (e && e.clientX != null && e.type !== 'focusin') { x = e.clientX; y = e.clientY; }
  else { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, x - w / 2)) + 'px';
  tip.style.top = (y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px';
 };
 const cross = el => {
  document.querySelectorAll('.xh').forEach(l => l.style.opacity = 0);
  if (el && el.dataset.cx) { const l = el.ownerSVGElement.querySelector('.xh'); l.setAttribute('x1', el.dataset.cx); l.setAttribute('x2', el.dataset.cx); l.style.opacity = 1; }
 };
 const show = (e, el) => { tip.textContent = el.dataset.tip; tip.hidden = false; place(e, el); cross(el); };
 const hide = () => { tip.hidden = true; cross(null); };
 document.addEventListener('pointerover', e => { const el = e.target.closest('[data-tip]'); el ? show(e, el) : hide(); });
 document.addEventListener('pointermove', e => { const el = e.target.closest('[data-tip]'); if (el) place(e, el); });
 document.addEventListener('focusin', e => { const el = e.target.closest('[data-tip]'); if (el) show(e, el); });
 document.addEventListener('focusout', hide);
 addEventListener('scroll', hide, {passive: true});
 const setScn = k => {
  document.querySelectorAll('[data-scn]').forEach(el => el.hidden = el.dataset.scn !== k);
  document.querySelectorAll('[data-set-scn]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setScn === k)));
 };
 document.querySelectorAll('[data-set-scn]').forEach(b => b.addEventListener('click', () => setScn(b.dataset.setScn)));
 addEventListener('beforeprint', () => document.querySelectorAll('details').forEach(d => d.open = true));
})();
</script>
</body>
</html>
''')

open(OUT, 'w', encoding='utf-8', newline='\n').write(''.join(P))
init27 = sum(r['legal'] + r['mkt'] + r['other'] + r['infra'] for r in R['base'] if r['y'] == 2027)
print('written', OUT, len(''.join(P)), 'init2027', round(init27))
