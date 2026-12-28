# 麺歴 事業計画の収支モデル（月次・2027年1月〜2031年12月）
import math

Y0 = 2027
N = 60  # months
SEAS = [1.3, 1.15, 1.0, 0.9, 0.85, 0.8, 0.8, 0.8, 0.9, 1.05, 1.15, 1.3]

def ym(m):
    return Y0 + m // 12, m % 12 + 1

BASE = dict(
    name='標準',
    new_2027=[0, 0, 0, 300, 300, 400, 1200, 1300, 1400, 1500, 1700, 1900],  # 新規登録（月）
    new_year={2028: 40000, 2029: 100000, 2030: 150000, 2031: 200000},
    user_mult=1.0,
    ret_floor=0.20, ret_top=0.35,     # 継続率 r(k)=floor+top*exp(-(k-1)/4)
    ios_share=0.65,                   # Androidアプリ公開前のiPhone比率
    t_first=0.06, t_first_yen=1800,   # チケット初回購入率（新規比）と平均額
    t_rep=0.006, t_rep_yen=900,       # チケット追加購入率（MAU比・月）と平均額
    p_rate=0.002, p_churn=0.05, p_yen=400,  # プレミアム 新規加入率（MAU比・月）、解約率、月額
    s_k=0.12, s_churn=0.03, s_yen=3000,     # 店舗 新規契約（累計登録1,000人あたり・月）、解約率、月額
    aff_rate=0.003, aff_order=3000, aff_take=0.08,  # 紹介：MAU比の購入率、注文額、料率
    sponsor={2029: 500000, 2030: 2000000, 2031: 5000000},  # 麺歴アワード協賛（1月計上）
    sponsor_mult=1.0,
    ad_yen=60,                        # アプリ内広告：1,000回表示あたりの受取額（円）
)
CONS = dict(BASE, name='保守', mkt_mult=0.4, ppl_mult=0.3, user_mult=0.5, ret_floor=0.14, ret_top=0.33, t_first=0.04, p_rate=0.0014,
            s_k=0.07, sponsor_mult=0.3, ad_yen=30)
OPT = dict(BASE, name='強気', mkt_mult=1.5, ppl_mult=1.3, user_mult=1.8, ret_floor=0.24, ret_top=0.36, t_first=0.075, p_rate=0.0025,
           s_k=0.16, sponsor_mult=1.5, ad_yen=90)

FEE_IAP = 0.15   # App Store / Google Play（スマホ新法後の手数料10%＋決済5%、Google Playは15%）
FEE_CARD = 0.036 # 店舗向けのカード決済
PARTNER = 0.10   # 発信パートナーへのレベニューシェア（仮置き）

AD_OPEN, AD_SHOW = 4, 4   # アプリ内広告：1人が月に開く回数、1回あたりの表示回数（小さな枠だけ。仮置き）
AD_START = (2028, 7)      # 4〜6月に半分の人で試し、7月から本開始
AD_FULL_YEN = 1500        # 参考：全画面広告の1,000回表示あたり（円）。この計画では使わない

def ret(p, k):
    if k <= 0:
        return 1.0
    return p['ret_floor'] + p['ret_top'] * math.exp(-(k - 1) / 4)

# デプスインタビューの謝礼（個人3,000円、店舗5,000円）
RESEARCH = {(2027, 1): 8 * 3000, (2027, 2): (6 + 5) * 3000,             # コア層8人／ライト層6人・試してもらう5人
            (2027, 7): 2 * 5000, (2027, 8): 2 * 5000, (2027, 9): 2 * 5000,  # ラーメン店6軒
            (2027, 10): 5 * 3000, (2027, 11): 5 * 3000}                  # 続けた人5人・やめた人5人

STICKER_N = 50           # 無料の認証ステッカーを配る店の数
STICKER = STICKER_N * 500  # 印刷と郵送で1店500円（仮置き）

def fixed_costs(m):
    """販管費（シナリオ共通）。戻り値: dict"""
    y, mo = ym(m)
    c = dict(mkt=0, ppl=0, dev=0, legal=0, research=RESEARCH.get((y, mo), 0), other=0)  # dev：開発費は0円（代表が自分で開発する前提）
    # マーケティング
    if y == 2027:
        c['mkt'] += 20000 if mo >= 4 else 0
    elif y == 2028:
        c['mkt'] += 100000
    elif y == 2029:
        c['mkt'] += 300000
    elif y == 2030:
        c['mkt'] += 600000
    else:
        c['mkt'] += 1000000
    if (y, mo) == (2027, 10):
        c['mkt'] += STICKER           # 無料の認証ステッカー
    if y >= 2028 and mo == 1:
        c['mkt'] += 100000            # アワードのステッカー・POP
    if (y, mo) == (2028, 1):
        c['mkt'] += 300000            # 1万人記念 YouTube TOP10 動画
    # 人件費・業務委託
    if y == 2028:
        c['ppl'] += 50000 + (50000 if mo >= 4 else 0)
    elif y == 2029:
        c['ppl'] += 300000
    elif y == 2030:
        c['ppl'] += 400000 + 300000   # CS・見回り・デザインの委託 ＋ 代表報酬
    elif y == 2031:
        c['ppl'] += 700000 + 400000
    # 法務・登録・一時費用
    one = {(2027, 1): 20600 + 5000,           # 商標出願（2区分）＋ドメイン
           (2027, 3): 15000 + 200000,          # Apple Developer・規約類の専門家確認
           (2027, 6): 100000,                  # 資金決済法などの相談
           (2027, 9): 4000,                    # Google Play 登録
           (2027, 11): 65800,                  # 商標登録料（2区分）
           (2029, 1): 100000}                  # 法人設立（合同会社）
    c['legal'] += one.get((y, mo), 0)
    if mo == 3 and y >= 2028:
        c['legal'] += 15000                    # Apple Developer 更新
    if mo == 1 and y >= 2028:
        c['legal'] += 5000                     # ドメイン更新
    if y >= 2029:
        c['legal'] += 30000                    # 税理士
    # ツール・雑費
    c['other'] += 5000 if y == 2027 else 20000 if y == 2028 else 50000
    return c

def run(p):
    rows = []
    news = []
    prem = 0.0
    shops = 0.0
    cum = 0.0
    reg = 0.0
    for m in range(N):
        y, mo = ym(m)
        if y == 2027:
            n = p['new_2027'][mo - 1] * p['user_mult']
        else:
            n = p['new_year'][y] * SEAS[mo - 1] / 12 * p['user_mult']
        news.append(n)
        reg += n
        mau = sum(news[j] * ret(p, m - j) for j in range(m + 1))
        # 対象になる人の割合（チケットはスマホアプリのみ）
        ios_live = (y, mo) >= (2027, 7)
        and_live = (y, mo) >= (2028, 1)
        elig = (p['ios_share'] if ios_live else 0) + ((1 - p['ios_share']) if and_live else 0)
        t_rev = n * elig * p['t_first'] * p['t_first_yen'] + mau * elig * p['t_rep'] * p['t_rep_yen']
        # プレミアム（2028年4月〜）
        if (y, mo) >= (2028, 4):
            prem = prem * (1 - p['p_churn']) + mau * p['p_rate']
        p_rev = prem * p['p_yen']
        # 店舗向け（2028年7月〜）
        if (y, mo) >= (2028, 7):
            shops = shops * (1 - p['s_churn']) + reg / 1000 * p['s_k']
        s_rev = shops * p['s_yen']
        # 紹介料（2028年7月〜）・協賛（1月）
        a_rev = mau * p['aff_rate'] * p['aff_order'] * p['aff_take'] if (y, mo) >= (2028, 7) else 0
        if mo == 1:
            a_rev += p['sponsor'].get(y, 0) * p['sponsor_mult']
        # アプリ内広告（プレミアム会員には出さない。広告会社の取り分を引いたあとの受取額）
        ad_rev = (mau - prem) * AD_OPEN * AD_SHOW * p['ad_yen'] / 1000 if (y, mo) >= AD_START else 0
        rev = t_rev + p_rev + s_rev + a_rev + ad_rev
        # 売上原価
        fee = (t_rev + p_rev) * FEE_IAP + s_rev * FEE_CARD
        base = 0 if (y, mo) < (2027, 4) else 5000 if y == 2027 else 25000
        infra = base + 6 * mau
        partner = rev * PARTNER
        fc = fixed_costs(m)
        fc['mkt'] *= p.get('mkt_mult', 1); fc['ppl'] *= p.get('ppl_mult', 1)
        sga = partner + sum(fc.values())
        gross = rev - fee - infra
        op = gross - sga
        cum += op
        rows.append(dict(m=m, y=y, mo=mo, new=n, reg=reg, mau=mau, prem=prem, shops=shops,
                         t=t_rev, p=p_rev, s=s_rev, a=a_rev, ad=ad_rev, rev=rev, fee=fee, infra=infra,
                         gross=gross, partner=partner, sga=sga, op=op, cum=cum, **fc))
    return rows

def yearly(rows):
    out = {}
    for r in rows:
        d = out.setdefault(r['y'], dict(y=r['y']))
        for k in ('new', 't', 'p', 's', 'a', 'ad', 'rev', 'fee', 'infra', 'gross', 'partner', 'sga', 'op',
                  'mkt', 'ppl', 'dev', 'legal', 'research', 'other'):
            d[k] = d.get(k, 0) + r[k]
        d['reg'] = r['reg']; d['mau'] = r['mau']; d['prem'] = r['prem']; d['shops'] = r['shops']; d['cum'] = r['cum']
        d['mau_avg'] = d.get('mau_avg', 0) + r['mau'] / 12
    return [out[y] for y in sorted(out)]

def summary(rows):
    first_pos = next((r for r in rows if r['op'] > 0 and all(x['op'] > 0 for x in rows[r['m']:r['m'] + 3])), None)
    min_cum = min(rows, key=lambda r: r['cum'])
    cum_pos = next((r for r in rows if r['cum'] > 0 and r['m'] > min_cum['m']), None)
    return dict(first_pos=first_pos and (first_pos['y'], first_pos['mo']),
                min_cum=min_cum['cum'], min_cum_at=(min_cum['y'], min_cum['mo']),
                cum_pos=cum_pos and (cum_pos['y'], cum_pos['mo']))

if __name__ == '__main__':
    for p in (CONS, BASE, OPT):
        rows = run(p)
        print('==', p['name'], summary(rows))
        for d in yearly(rows):
            print(d['y'], 'reg %7.0f mau %7.0f prem %5.0f shops %4.0f | t %6.1f p %6.1f s %6.1f a %6.1f ad %5.1f rev %7.1f | gross %7.1f sga %7.1f op %7.1f cum %7.1f (万円)' % (
                d['reg'], d['mau'], d['prem'], d['shops'], d['t'] / 1e4, d['p'] / 1e4, d['s'] / 1e4, d['a'] / 1e4, d['ad'] / 1e4,
                d['rev'] / 1e4, d['gross'] / 1e4, d['sga'] / 1e4, d['op'] / 1e4, d['cum'] / 1e4))
