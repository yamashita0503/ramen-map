"""仮のiPhoneの写真アプリに入れる、昔のラーメン写真を作る（動作確認用。お店に出すアプリには入れない）。
使い方：python3 check/photos.py <出す先> [点を出すプログラム（check/score.swift）]
写真はウィキメディア・コモンズの、自由に使えるもの（CC0・パブリックドメイン）だけ。撮った場所と日時は、shops/ のお店に合わせて書き込む"""
import json, math, os, struct, subprocess, sys, time, urllib.parse, urllib.request
OUT = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shops'); H = {'User-Agent': 'ramen-map-check/1.0'}
os.makedirs(OUT, exist_ok=True); STEP = json.load(open(os.path.join(ROOT, 'index.json'), encoding='utf-8'))['step']

def cell(la, ln):
    a, b = math.floor(la / STEP), math.floor(ln / STEP)
    return [(x[0], a * STEP + x[1] / 1e5, b * STEP + x[2] / 1e5) for x in json.load(open(os.path.join(ROOT, 'a', f'{a}_{b}.json'), encoding='utf-8'))]
def m(p, q): return math.hypot((p[1] - q[1]) * 111000, (p[2] - q[2]) * 111000 * math.cos(math.radians(p[1])))
def alone(L): return [p for p in L if all(q is p or m(p, q) > 150 for q in L)]
def crowd(L): return [p for p in L if sum(q is not p and m(p, q) < 30 for q in L) >= 2]
TK = cell(35.7038, 139.5995); A = alone(TK); C = crowd(TK)[0]; KY = alone(cell(35.0, 135.76))[0]; SP = alone(cell(43.05, 141.35))[0]

def exif(at, when):
    """JPEGに入れる、撮った日時と場所"""
    asc = lambda s: s.encode() + b'\0'; rat = lambda *v: b''.join(struct.pack('>II', round(x * 10000), 10000) for x in v)
    dms = lambda d: (int(abs(d)), int(abs(d) * 60 % 60), abs(d) * 3600 % 60)
    def ifd(ent, base):
        head = struct.pack('>H', len(ent)); body = b''; pos = base + 2 + 12 * len(ent) + 4
        for tag, typ, n, val in ent:
            if len(val) <= 4: head += struct.pack('>HHI', tag, typ, n) + val.ljust(4, b'\0')
            else: head += struct.pack('>HHII', tag, typ, n, pos + len(body)); body += val + b'\0' * (len(val) % 2)
        return head + b'\0\0\0\0' + body
    dt = asc(when); sub = [(0x9003, 2, len(dt), dt), (0x9004, 2, len(dt), dt)]
    gps = [] if not at else [(0, 1, 4, bytes([2, 3, 0, 0])), (1, 2, 2, asc('N' if at[0] >= 0 else 'S')), (2, 5, 3, rat(*dms(at[0]))), (3, 2, 2, asc('E' if at[1] >= 0 else 'W')), (4, 5, 3, rat(*dms(at[1]))), (31, 5, 1, rat(12))]
    root = lambda e, g: [(0x0132, 2, len(dt), dt), (0x8769, 4, 1, struct.pack('>I', e))] + ([(0x8825, 4, 1, struct.pack('>I', g))] if gps else [])
    e = 8 + len(ifd(root(0, 0), 8)); s = ifd(sub, e); g = e + len(s)
    t = b'Exif\0\0MM\0*\0\0\0\x08' + ifd(root(e, g), 8) + s + (ifd(gps, g) if gps else b'')
    return b'\xff\xe1' + struct.pack('>H', len(t) + 2) + t
def stamp(b, at, when):
    """前からある撮影情報は外して、新しく入れる"""
    out, i = b'\xff\xd8' + exif(at, when), 2
    while b[i] == 0xff and b[i + 1] != 0xda:
        n = struct.unpack('>H', b[i + 2:i + 4])[0]
        if b[i + 1] != 0xe1: out += b[i:i + 2 + n]
        i += 2 + n
    return out + b[i:]
def get(u):
    for k in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=30).read()
        except Exception as e: err = e; time.sleep(2 * (k + 1))
    raise err

near = lambda p, k: (p[1] + k / 111000, p[2])
W = [('Dosanko Akaneri.jpg', near(A[0], 12), '2025:11:20 12:30:00'), ('Miso ramen (M) - Goemon Ramen Bar 2025-12-10.jpg', near(A[0], 14), '2025:11:20 12:36:00'),   # 同じ一杯の2枚
     ('Hidakaya Chuka-soba.jpg', near(A[3], 15), '2025:06:08 19:10:00'), ('Tsukemen bowls.jpg', near(KY, 10), '2024:05:03 13:00:00'), ('Butter Corn Ramen.JPG', near(SP, 10), '2019:08:10 12:00:00'),
     ('Tsukemen (Dipping Ramen) - Goemon Ramen Bar 2023-06-06.jpg', near(C, 5), '2025:09:01 12:00:00'), ('Tsukemen (Dipping Ramen) - Goemon Ramen Bar 2023-07-16.jpg', near(C, 5), '2025:03:02 12:00:00'),   # お店が集まっている場所
     ('Butter corn miso ramen of Yokohama Hakkeirou.jpg', None, '2023:02:11 12:00:00'),                                    # 場所なし
     ('Engaru station05.JPG', (35.36, 138.73), '2022:07:01 12:00:00'),                                                       # そば。近くにラーメン店はない
     ('Agokatsu Burger.jpg', near(A[6], 10), '2024:01:05 12:00:00'), ('First-kitchen - Bacon egg hamburger.JPG', None, '2024:01:06 12:00:00'), ('Shibuya Crossing Kis-My-Ft2 album billboard 2024.jpg', (35.6595, 139.7005), '2024:07:01 12:00:00')]   # ラーメンではない
q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url', 'iiurlwidth': 960, 'titles': '|'.join('File:' + n for n, _, _ in W)})
U = {p['title'][5:]: p['imageinfo'][0].get('thumburl') or p['imageinfo'][0]['url'] for p in json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))['query']['pages'].values() if p.get('imageinfo')}
P = [os.path.join(OUT, f'{i:02d}.jpg') for i in range(len(W))]
for p, (n, _, _) in zip(P, W): open(p, 'wb').write(get(U[n]))
S = dict(l.split() for l in subprocess.run([sys.argv[2], OUT], capture_output=True, text=True, check=True).stdout.splitlines()) if len(sys.argv) > 2 else {}
for i, (p, (n, at, when)) in enumerate(zip(P, W)):
    s = float(S.get(f'{i:02d}.jpg', 0)); b = open(p, 'rb').read(); print(f'{s:.2f}', n)
    open(p, 'wb').write(stamp(b, at, when[:-2] + f'{round(s * 50):02d}'))   # 点は、撮った時刻の秒で仮のiPhoneに渡す
print(len(W), '枚。お店：', A[0][0], '/', A[3][0], '/', KY[0], '/', SP[0], '/ 集まっている場所：', C[0])
