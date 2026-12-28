"""Overture Maps の店データから、アプリが読む shops/ を作る。
使い方: python build.py 読み取った店データのフォルダ(q*.json) 出力先(shops) 版(例 2026-12-16)
  shops/a/緯度_経度.json … 近くに行くと自動で候補に出す店（ラーメン店の分類、または名前にラーメン・麺が入る飲食店）
  shops/b/緯度_経度.json … 店名で探したときだけ見る店（名前だけではラーメン店と分からない和食・中華の店）
  1つのファイルは 0.125度四方。中身は [店名, 緯度, 経度, 番号]（緯度・経度は四角の南西の角からの差、0.00001度単位）"""
import sys,os,re,json,glob,math,unicodedata,collections,gzip,shutil
src,out,ver=sys.argv[1:4]; ST=0.125
nk=lambda s: unicodedata.normalize('NFKC',s)
VT=str.maketrans('麵㐂髙﨑龍鷄濵','麺喜高崎竜鶏浜')
W=re.compile('ラーメン|らーめん|らあめん|らぁめん|らぁ麺|拉麺|ramen'); PN=re.compile(r'[・･\-‐－_.,。、()（）「」『』"\'!！?？&＆~〜/／|｜\s]')
core=lambda s: PN.sub('',W.sub('',nk(s).translate(VT).lower()))
STR=re.compile('ラーメン|らーめん|らあめん|らぁめん|らぁ麺|らー麺|らー麵|拉麺|中華そば|中華蕎麦|つけ麺|つけめん|まぜそば|油そば|担々麺|担担麺|タンメン|湯麺|ramen',re.I)
WK=re.compile('麺|麵'); HARD=re.compile('麺街道|ラーメン横[丁町]$|ラーメン横[丁町]入口|ラーメン(?:街道|ストリート)$|博物館|ミュージアム|ラリー|フェス|まつり|祭り|選手権|協会|組合|株式会社|有限会社|（株）|\\(株\\)|㈱|スクール|学校|教室|工場|倉庫|直売|自販機|自動販売機|卸|売店|跡地|閉店|予定地|研究会|同好会|愛好会|駐車場|無人|冷凍ラーメン|通販')
NG=re.compile('うどん|饂飩|パスタ|スパゲ|洋麺|讃岐|素麺|そうめん|ソーメン|冷麺|刀削麺|蘭州|米線|ビーフン|沖縄そば|すば|焼きそば|焼そば|瓦そば|ちゃんぽん|フォー|サガミ|(?<!中華)蕎麦|(?<!自家)製麺|丸亀')
REST=re.compile(r'restaurant|food_and_drink|casual_eatery|food_truck|^bar\||^cafe\||food_court|^\|$')
CNG=re.compile('寿司|寿し|すし|鮨|鮓|うどん|饂飩|そば処|蕎麦|そば切|焼肉|焼き肉|ホルモン|焼鳥|焼き鳥|やきとり|炭火|串|とんかつ|かつや|トンカツ|居酒屋|酒場|酒蔵|酒房|天ぷら|天婦羅|てんぷら|うなぎ|鰻|しゃぶ|すき焼|お好み焼|たこ焼|もんじゃ|鉄板|ステーキ|カフェ|cafe|coffee|珈琲|喫茶|懐石|会席|割烹|料亭|日本料理|和食|ホテル|hotel|旅館|弁当|パン|ベーカリー|おでん|海鮮|魚|ふぐ|かに|カニ|蟹|牡蠣|カレー|丼|牛|ダイニング|dining|キッチン|kitchen|ピザ|レストラン|restaurant|ビストロ|バル|bar|イタリ|フレンチ|茶屋|茶房|甘味|スナック|株式会社|有限会社|sushi|soba|udon|tempura|yakiniku|izakaya|吉野家|すき家|松屋|なか卯|ガスト|大戸屋|やよい軒|ほっともっと|くら寿司|マクドナルド|デニーズ|サイゼ|和民|鳥貴族|宅配|仕出|給食|バイキング|ビュッフェ|ゴルフ|サービスエリア|道の駅',re.I)
ja=lambda s: bool(re.search('[\u3040-\u30ff\u3400-\u9fff]',s))
def km(a,b): r=math.pi/180; h=math.sin((b[1]-a[1])*r/2)**2+math.cos(a[1]*r)*math.cos(b[1]*r)*math.sin((b[2]-a[2])*r/2)**2; return 12742*math.asin(min(1,math.sqrt(h)))
rows=[]; tot=0
for f in sorted(glob.glob(f'{src}/q*.json')):
    m=json.load(open(f,encoding='utf-8'))
    if m.get('err') or m.get('bad'): raise SystemExit(f'読めていない所があります: {f} {m.get("err")} {m.get("bad")}')
    rows+=m['out']; tot+=m['total']
A=[];B=[];c=collections.Counter()
for n,y,x,cat,i,cf,ost,ds,up in rows:
    n=re.sub(r'\s+',' ',nk(n) if re.search('[Ａ-Ｚａ-ｚ０-９]',n) else n.replace('　',' ')).strip()
    n=re.sub('[\u0400-\u04ff\u0e00-\u0e7f\uac00-\ud7af].*$','',n).strip(' (（-/|') # 後ろに付いた外国語の名前を外す
    if '閉' in n and re.search('閉店|閉業|閉鎖',n): c['名前に閉店']+=1; continue
    if 'closed' in ost: c['休業・閉店']+=1; continue
    if not n or len(n)>60 or HARD.search(n): c['店ではなさそう']+=1; continue
    ram='ramen' in cat; s=bool(STR.search(n)); w=bool(WK.search(n)); ng=bool(NG.search(n)); p=(n,y,x,i,cf,ds,up,ram)
    if cf<.5: c['確からしさが低い']+=1; continue
    if up and up<'2023-01-01' and 'meta' not in ds: c['古い']+=1; continue
    if ram and not (ng and not s): A.append(p)
    elif (s or (w and not ng)) and REST.search(cat): A.append(p)
    elif ram: c['うどんなど']+=1
    elif re.search('japanese_restaurant|chinese_restaurant',cat) and not CNG.search(n) and not ng and len(core(n))>=2: B.append(p)
    else: c['対象外']+=1
def dedupe(L,base=()):
    """同じ店が別の出どころから2つ入っているので、120m以内で名前の芯が重なるものは1つにする"""
    L=sorted(L,key=lambda p:(not p[7],not ja(p[0]),-p[4])); G=collections.defaultdict(list); K=[]
    cell=lambda p:(int(p[1]/.002),int(p[2]/.002))
    for k in base: G[cell(k)].append((core(k[0]),None,k))
    dup=0
    for p in L:
        a,b=cell(p); q=core(p[0]); hit=None
        for u in range(a-1,a+2):
            for v in range(b-1,b+2):
                for t in G[(u,v)]:
                    z=t[0]
                    if (q==z or (len(q)>=2 and len(z)>=2 and (q in z or z in q))) and km(p,t[2])<.12: hit=t; break
                if hit: break
            if hit: break
        if hit:
            dup+=1; j=hit[1]
            if j is not None and ja(p[0]) and p[0].endswith('店') and not K[j][0].endswith('店') and hit[0] and hit[0] in q and len(p[0])<=30: K[j]=(p[0],)+K[j][1:]
            continue
        K.append(p); G[(a,b)].append((q,len(K)-1,p))
    return K,dup
A,da=dedupe(A)
# 英字だけの名前は、すぐ近く（50m以内）に日本語の名前の店があれば、同じ店の英語名かもしれないので「名前で探す」のほうへ回す
g=collections.defaultdict(list)
for p in A:
    if ja(p[0]): g[(int(p[1]/.002),int(p[2]/.002))].append(p)
mv=[p for p in A if not ja(p[0]) and any(km(p,q)<.05 for a in (-1,0,1) for b in (-1,0,1) for q in g[(int(p[1]/.002)+a,int(p[2]/.002)+b)])]; ms={p[3] for p in mv}; A=[p for p in A if p[3] not in ms]; B+=mv; print('英字だけで近くに店',len(mv))
B,db=dedupe(B,A)
print('読んだ店',tot,'候補',len(rows),dict(c)); print('自動で出す店',len(A),'重なり',da,'／名前で探す店',len(B),'重なり',db)
S={}
for p in A+B:
    k=p[3].replace('-','')[:12]
    if S.setdefault(k,p) is not p: raise SystemExit('番号がぶつかった '+k)
if os.path.isdir(out): shutil.rmtree(out+'/a',ignore_errors=True); shutil.rmtree(out+'/b',ignore_errors=True)
z=0; big=[]
for d,L in (('a',A),('b',B)):
    os.makedirs(f'{out}/{d}',exist_ok=True); C=collections.defaultdict(list)
    for p in L: C[(math.floor(p[1]/ST),math.floor(p[2]/ST))].append(p)
    for (a,b),v in C.items():
        v.sort(key=lambda p:(p[1],p[2])); t=json.dumps([[p[0],round((p[1]-a*ST)*1e5),round((p[2]-b*ST)*1e5),p[3].replace('-','')[:12]] for p in v],ensure_ascii=False,separators=(',',':')).replace('],[','],\n['); 
        open(f'{out}/{d}/{a}_{b}.json','w',encoding='utf-8',newline='\n').write(t); g=len(gzip.compress(t.encode(),6)); z+=g; big.append((g//1024,d,a,b,len(v)))
json.dump({'v':ver,'step':ST,'a':sorted(f'{a}_{b}' for a,b in {(math.floor(p[1]/ST),math.floor(p[2]/ST)) for p in A}),'b':sorted(f'{a}_{b}' for a,b in {(math.floor(p[1]/ST),math.floor(p[2]/ST)) for p in B}),'n':[len(A),len(B)]},open(f'{out}/index.json','w',encoding='utf-8'),separators=(',',':'))
print('ファイル',len(big),'圧縮した合計',z//1024,'KB 大きい順',sorted(big,reverse=True)[:6],[x for x in sorted(big,reverse=True) if x[1]=='a'][:3])
