#!/usr/bin/env python3
"""별우물 아래 그림 만들기.

src/ 의 CC0 점그림(출처는 web/art/LICENSE.txt)을 자르고 다시 칠해
web/art/scene.webp(지역 여섯 곳), web/art/cast.webp(주인공·적·보스·효과)와 좌표표 web/js/data/art-map.js 를 쓴다.

    python3 -I artwork-source/build.py          모두
    python3 -I artwork-source/build.py cast     움직이는 것만 (scene 은 배경만)

모든 조각은 점 하나가 게임 화면(480×272)의 점 하나다. 크기를 바꾸지 않는다.
"""
import json
import os
import random

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')
OUT = os.path.join(HERE, '..', 'web', 'art')
MAP = os.path.join(HERE, '..', 'web', 'js', 'data', 'art-map.js')
W, H, T = 480, 272, 16

BAYER = np.array([[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38],
                  [60, 28, 52, 20, 62, 30, 54, 22], [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25],
                  [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]) / 64.0


# ── 그림 다루기 ──────────────────────────────────────────
def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def load(name):
    a = np.array(Image.open(os.path.join(SRC, name + '.png')).convert('RGBA'))
    a[a[..., 3] < 128] = 0
    a[a[..., 3] >= 128, 3] = 255
    return a


def blank(w, h, color=None):
    a = np.zeros((h, w, 4), np.uint8)
    if color:
        a[..., :3] = rgb(color)
        a[..., 3] = 255
    return a


def crop(a, x, y, w, h):
    out = blank(w, h)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(a.shape[1], x + w), min(a.shape[0], y + h)
    out[y0 - y:y1 - y, x0 - x:x1 - x] = a[y0:y1, x0:x1]
    return out


def over(base, top, x=0, y=0):
    """top 을 base 위에 얹는다(투명은 0 아니면 255)."""
    h, w = top.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(base.shape[1], x + w), min(base.shape[0], y + h)
    if x1 <= x0 or y1 <= y0:
        return base
    part = top[y0 - y:y1 - y, x0 - x:x1 - x]
    m = part[..., 3] > 0
    base[y0:y1, x0:x1][m] = part[m]
    return base


def lum(a):
    return a[..., 0] * .3 + a[..., 1] * .59 + a[..., 2] * .11


def swap(a, table):
    """색을 하나씩 바꾼다. None 이면 투명."""
    out = a.copy()
    for src, dst in table.items():
        m = (a[..., 3] > 0) & (np.abs(a[..., :3].astype(int) - np.array(rgb(src))).sum(-1) <= 6)
        if dst is None:
            out[m] = 0
        else:
            out[m, :3] = rgb(dst)
    return out


def tone(a, stops, lo=None, hi=None, mask=None):
    """밝기 순서대로 stops 의 색을 입힌다."""
    out = a.copy()
    on = a[..., 3] > 0
    if mask is not None:
        on = on & mask
    if not on.any():
        return out
    v = lum(a)
    lo = v[on].min() if lo is None else lo
    hi = v[on].max() if hi is None else hi
    t = np.clip((v - lo) / max(1e-6, hi - lo), 0, 1)
    xs = np.linspace(0, 1, len(stops))
    cols = np.array([rgb(s) for s in stops], float)
    for k in range(3):
        ch = np.interp(t, xs, cols[:, k])
        out[..., k][on] = np.round(ch[on])
    return out


def is_green(a):
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    return (g > r - 24) & (g > b + 30)


def is_red(a):
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    return (r > g + 40) & (r > b + 12)


def is_gold(a):
    r, g, b = [a[..., i].astype(int) for i in range(3)]
    return (r > b + 30) & (r > 90)


def flipx(a):
    return a[:, ::-1].copy()


def flipy(a):
    return a[::-1].copy()


def rot(a, k):
    return np.rot90(a, k).copy()


def hcat(*ps):
    h = max(p.shape[0] for p in ps)
    out = blank(sum(p.shape[1] for p in ps), h)
    x = 0
    for p in ps:
        out[h - p.shape[0]:, x:x + p.shape[1]] = p
        x += p.shape[1]
    return out


def pad(a, top=0, bottom=0, color=None):
    """위아래를 단색(없으면 가장자리 줄)으로 늘린다."""
    w = a.shape[1]
    up = blank(w, top, color) if color else np.repeat(a[:1], top, 0)
    dn = blank(w, bottom, color) if color else np.repeat(a[-1:], bottom, 0)
    return np.concatenate([up, a, dn], 0)


def bands(w, h, stops):
    """세로로 물드는 하늘. 색 사이는 점을 섞어(디더) 잇는다. stops: [(y, 색), ...]"""
    ys = [s[0] for s in stops]
    out = blank(w, h, stops[0][1])
    cols = [np.array(rgb(s[1])) for s in stops]
    for y in range(h):
        i = 0
        while i < len(ys) - 2 and y >= ys[i + 1]:
            i += 1
        f = np.clip((y - ys[i]) / max(1, ys[i + 1] - ys[i]), 0, 1)
        row = BAYER[y % 8][np.arange(w) % 8]
        # 사이를 네 단계로 나눠 넓은 띠가 생기지 않게 한다
        q = f * 4
        k = np.floor(q)
        step = np.clip(k + (q - k > row), 0, 4) / 4
        out[y, :, :3] = np.round(cols[i] * (1 - step[:, None]) + cols[i + 1] * step[:, None])
    return out


def glow(w, h, cx, cy, r, steps, power=1.0):
    """둥근 빛. steps 는 바깥에서 안쪽 순서의 색. 바깥은 투명."""
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.hypot(xx - cx, yy - cy) / r
    v = np.clip(1 - d, 0, 1) ** power * len(steps)
    k = np.floor(v).astype(int)
    k = np.clip(k + ((v - k) > BAYER[yy % 8, xx % 8]).astype(int), 0, len(steps))
    out = blank(w, h)
    for i, c in enumerate(steps, 1):
        out[k == i, :3] = rgb(c)
        out[k == i, 3] = 255
    return out


def grid(rows, pal):
    out = blank(len(rows[0]), len(rows))
    for y, r in enumerate(rows):
        assert len(r) == len(rows[0]), (y, r)
        for x, ch in enumerate(r):
            if ch != '.':
                out[y, x, :3] = rgb(pal[ch])
                out[y, x, 3] = 255
    return out


def dim(a, color, k):
    """color 쪽으로 k 만큼 묻는다(뒤에 있는 물건)."""
    out = a.copy()
    m = a[..., 3] > 0
    out[m, :3] = np.round(a[m, :3] * (1 - k) + np.array(rgb(color)) * k)
    return out


def trim(a):
    ys, xs = np.where(a[..., 3] > 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def cut(a, colors):
    return swap(a, {c: None for c in colors})


# ── 여러 지역이 함께 쓰는 조각 ─────────────────────────────
def crumbs(parts, base, ramp):
    """바위 속 자갈. 가장 흔한 색(바탕)은 빼서 네모 자국이 안 보인다."""
    out = []
    for p in parts:
        q = p.reshape(-1, 4)
        cols, n = np.unique(q[q[:, 3] > 0][:, :3], axis=0, return_counts=True)
        bg = cols[n.argmax()]
        m = np.abs(p[..., :3].astype(int) - bg).sum(-1) < 10
        t = tone(p, ramp, mask=~m)
        t[m] = 0
        out.append(t)
    return out


def smooth_block(ramp):
    """못 오르는 매끈한 돌: 네모로 파낸 무늬"""
    return tone(crop(load('grotto-tiles'), 64, 112, 16, 16), ramp)


def spikes(tip, body, shade, root):
    """가시 한 칸. 가장 높은 가시 끝은 칸 위에서 다섯 점 아래, 너비는 칸 전체다."""
    a = blank(16, 16)
    for ax, ay, x0, x1 in ((8, 8, 5, 11), (3, 5, 0, 6), (12, 6, 9, 15)):
        for y in range(ay, 16):
            f = (y - ay + 1) / (16 - ay)
            l, r = round(ax - (ax - x0) * f), round(ax + (x1 - ax) * f)
            for x in range(l, r + 1):
                a[y, x, :3] = rgb(tip if x <= ax - (1 if y > ay + 5 else 0) else body if x < r else shade)
                a[y, x, 3] = 255
    a[15, :, :3] = rgb(root)
    a[15, :, 3] = 255
    a[14, ::3, :3] = rgb(root)
    return a


CRACK = ['................', '...o............', '...oo.......o...', '....oo.....oo...', '.....oo...oo....', '......oooooo....',
         '.......ooo.oo...', '......oo.....oo.', '.....oo.......o.', '....oo..........', '....oo....o.....', '.....ooo..oo....',
         '.......ooo.oo...', '.........ooo....', '..........ooo...', '............oo..']


def crack(color, shade):
    a = grid(CRACK, {'o': color})
    b = blank(16, 16)
    over(b, grid(CRACK, {'o': shade}), 1, 1)
    return over(b, a)


def plate(lo, mid, hi, line, ink):
    """내려찍어 깨는 쇠판: 못 네 개와 지그재그 금"""
    a = blank(16, 16, mid)
    a[0, :, :3] = rgb(hi)
    a[:, 0, :3] = rgb(hi)
    a[15, :, :3] = rgb(lo)
    a[:, 15, :3] = rgb(lo)
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        a[y, x, :3] = rgb(hi)
        a[y + (1 if y < 8 else -1), x, :3] = rgb(lo)
    z = ['................', '................', '................', '................', '.l..........l...', '.ll........ll...',
         '..ll...l..ll.l..', '...ll.lll.l..ll.', '....lll.lll...l.', '....ll...l......', '...ll...........', '..ll......l.....',
         '..l......ll.....', '................', '................', '................']
    over(a, grid(z, {'l': ink}), 0, 1)
    return over(a, grid(z, {'l': line}))


def ice():
    pal = {'w': '#ffffff', 'l': '#dff6ff', 'm': '#a9def5', 'd': '#74bfe4', 'k': '#4a95c4'}
    r = ['kddddddddddddddk', 'dlllllllllllllmd', 'dlwwllmmmmmmmmmd', 'dlwllmmmmmmmlmmd', 'dllllmmmmmmlwmmd', 'dllmmmmmmmlwlmmd',
         'dlmmmmmmmlwlmmmd', 'dlmmmmmmmllmmmmd', 'dlmmmmlmmmmmmmdd', 'dlmmmlwlmmmmmddd', 'dlmmlwlmmmmmdddd', 'dlmmllmmmmmddddd',
         'dlmmmmmmmmdddddd', 'dmmmmmmmdddddddd', 'dmmmmdddddddddkd', 'kddddddddddddddk']
    return grid(r, pal)


def door(bar, lit, dark, knob):
    """잠긴 문 한 칸: 위아래·양옆으로 이어지는 창살"""
    a = blank(16, 16, dark)
    for x in (3, 11):
        a[:, x - 1:x + 2, :3] = rgb(bar)
        a[:, x - 1, :3] = rgb(lit)
        a[:, x + 2, :3] = (np.array(rgb(dark)) * .5).astype(int)
    a[6:9, :, :3] = rgb(bar)
    a[6, :, :3] = rgb(lit)
    a[9, :, :3] = (np.array(rgb(dark)) * .5).astype(int)
    for x in (3, 11):
        a[5:10, x - 2:x + 3, :3] = rgb(bar)
        a[6:9, x - 1:x + 2, :3] = rgb(knob)
        a[6, x - 1, :3] = rgb('#ffffff')
    return a


def keydoor():
    a = door('#c8962e', '#ffe08a', '#3a2c10', '#ffd86b')
    k = ['......hhhh......', '.....hggggh.....', '....hgggggdh....', '...hggkkkggdh...', '...hggkkkggdh...', '...hgggkgggdh...',
         '...hggkkkggdh...', '....hgggggdh....', '.....hdddd......', '................', '................']
    return over(a, grid(k, {'h': '#fff4c2', 'g': '#ffd86b', 'd': '#c8962e', 'k': '#3a2c10'}), 0, 2)


def save_stone(lit):
    """별돌: 받침 위의 푸른 돌. 켜지면 가운데 별이 밝다."""
    pal = {'k': '#1d2340', 'a': '#3a4a78', 'b': '#5570a6', 'c': '#7f9fd0', 'h': '#b8d4f4',
           's': '#9ff0ff' if lit else '#4f6a94', 'w': '#ffffff' if lit else '#6f8ab4', 'g': '#4a4560', 'G': '#6d678a', 'd': '#322e46'}
    r = ['..........kk..........', '.........kbak.........', '........kchbak........', '.......kchbbaak.......', '......kchbbbaaak......',
         '......kcbbbbbaak......', '.....kchbbsbbaaak.....', '.....kcbbbsbbbaak.....', '.....kcbbswsbbaak.....', '.....kcbswwwsbaak.....',
         '.....kcsswwwssaak.....', '.....kcbswwwsbaak.....', '.....kcbbswsbbaak.....', '.....kcbbbsbbbaak.....', '.....kcbbbsbbaaak.....',
         '......kcbbbbbaak......', '......kcbbbbaaak......', '......kcbbbbaaak......', '.....kkaabbaaaakk.....', '...kGGGGGGGGGGggdk....',
         '..kGGGGGGGGGGGGggdk...', '..kgggggggggggggddk...', '.kGGGGGGGGGGGGGGGgdk..', '.kggggggggggggggggddk.']
    return grid([x.ljust(22, '.')[:22] for x in r], pal)


def plank(top_rows, under, line, ends=True):
    """발판 한 칸(위 두께만). 끝 칸은 모서리를 깎는다."""
    mid = top_rows.copy()
    w = mid.shape[1]
    foot = blank(w, 2)
    foot[0, :, :3] = rgb(under)
    foot[0, :, 3] = 255
    foot[1, :, :3] = rgb(line)
    foot[1, ::2, 3] = 255
    return np.concatenate([mid, foot], 0)


def rim(a, light, px=1):
    """보이는 윗선을 밝게"""
    out = a.copy()
    for x in range(a.shape[1]):
        ys = np.where(a[:, x, 3] > 0)[0]
        if len(ys):
            out[ys[0]:ys[0] + px, x, :3] = rgb(light)
    return out


def slab_common(spec):
    return {'smooth': [smooth_block(spec['smooth'])], 'spike': [spikes(*spec['spike'])], 'crack': [crack(*spec['crack'])],
            'plate': [plate('#23232e', '#3c3d4c', '#6d7088', '#e4e6f2', '#15151c')], 'ice': [ice()],
            'bossdoor': [door('#b23256', '#ff8aa8', '#2a0c18', '#ffd0dc')], 'keydoor': [keydoor()],
            'save': [save_stone(False)], 'saveLit': [save_stone(True)]}


# ── 지역별 그림 ────────────────────────────────────────────
def zone1():
    """뿌리 마을터: 우물 빛이 닿는 먼 마을, 굽은 나무와 뿌리, 이끼 흙벽"""
    sky = bands(512, H, [(0, '#0f1c12'), (40, '#1d3420'), (96, '#4a6c3e'), (150, '#86a45c'), (176, '#5e8048'), (H, '#1c2c1a')])
    town = load('z1-town')
    body = {'#153635': '#22381f', '#4e5440': '#3a5630', '#5f6946': '#466a38', '#878b58': '#5a8046'}
    dark = swap(town, {**body, '#bbac5c': '#2a4427', '#eccd85': '#1b2e1a'})
    lamps = swap(town, {**{k: None for k in body}, '#bbac5c': '#e0a94a', '#eccd85': '#ffe9a0'})
    # 두 번째 마을은 뒤집고 종탑을 지워 되풀이가 보이지 않게 한다
    two, two_l = flipx(dark), flipx(lamps)
    two[:86, :78] = 0
    two_l[:86, :78] = 0
    far, lights = sky.copy(), blank(512, H)
    for img, lit, x, y in ((dark, lamps, 0, 34), (two, two_l, 256, 42)):
        over(far, img, x, y)
        over(lights, lit, x, y)
    far[208:, :, :3] = rgb('#22381f')
    roots = swap(load('z1-roots'), {'#4b3916': '#17200f', '#5f501a': '#263118', '#5a5525': '#223519', '#747029': '#142411', '#877020': '#3b4a24', '#968a2b': '#3f5e2b'})
    roots = pad(roots, 0, 40)

    src = load('z1-tiles')
    moss = is_green(src)
    t = tone(src, ['#1d1410', '#33231a', '#5c4128', '#8a6438', '#b98d52', '#dcb878'], 30, 200, ~moss)
    t = tone(t, ['#2c4a20', '#4a7630', '#6fa544', '#9dcc62', '#d2ee98'], 75, 190, moss)
    inner = '#1d1410'

    def key(a):
        out = a.copy()
        out[(np.abs(a[..., :3].astype(int) - np.array([0x25, 0x19, 0x13])).sum(-1) < 26)] = 0
        return out

    def wall(x, y, outside):
        """옆면 한 칸. 벽 밖으로 나온 잎은 어둡게 한다."""
        a = key(crop(t, x, y, 24, 16))
        part = a[:, :8] if outside < 0 else a[:, 16:]
        part[:] = dim(part.copy(), '#16240f', .42)
        return a
    top = [key(crop(t, 128, 48, 16, 32)), key(crop(t, 144, 48, 16, 32))]
    top += [flipx(top[0]), flipx(top[1])]
    left = [wall(104, y, -1) for y in (64, 80, 96, 96, 112)]
    right = [wall(160, y, 1) for y in (64, 80, 96, 96, 112)]
    bl, br = key(crop(t, 112, 112, 16, 16)), key(crop(t, 160, 112, 16, 16))
    fill = crumbs([crop(src, x, y, 16, 16) for x, y in ((128, 176), (208, 112), (224, 96), (272, 128), (208, 128))], inner, ['#2a1d16', '#3a281c'])
    props = load('z1-props')
    pm = is_green(props) & (lum(props) > 70)
    cap = is_red(props)
    props = tone(props, ['#1a1510', '#2c2318', '#46341f', '#5e4a2a', '#7c6638'], 30, 180, ~pm & ~cap)
    props = tone(props, ['#5a2a1c', '#7c3b24', '#94562f'], 60, 140, cap)
    props = tone(props, ['#223c1b', '#355a27', '#4a7636', '#649347'], 75, 160, pm)
    house = [tone(load(n), ['#121a0f', '#1a2414', '#24301a', '#333c22', '#444a2b']) for n in ('z1-house-a', 'z1-house-c')]
    well = tone(load('z1-well'), ['#121a0f', '#1e281a', '#303b26', '#454f32', '#5f6a42'])
    planks = [plank(crop(t, x, 0, 16, 6), '#241812', '#140d0a') for x in (64, 80, 96)]
    vine = crop(props, 63, 96, 37, 53)
    strand = trim(crop(props, 63, 96, 13, 53))
    return {
        'layers': [{'img': far, 's': .05, 'v': .02, 'y': 0}, {'img': lights, 's': .05, 'v': .02, 'y': 0, 'lamps': 1}, {'img': roots, 's': .16, 'v': .05, 'y': -14}],
        'base': inner, 'meta': {'sideOut': 8},
        'tiles': {'top': top, 'left': left, 'right': right, 'bottomL': [bl], 'bottomR': [br], 'bottom': [bl, br], 'fill': fill, 'plat': planks},
        'props': {
            'floor': [trim(crop(t, 128, 32, 16, 16)), trim(crop(t, 144, 32, 16, 16)), trim(crop(t, 128, 32, 16, 16)), crop(props, 57, 45, 36, 35), crop(props, 31, 201, 22, 23)],
            'ceil': [vine, flipx(vine), strand, flipx(strand)], 'back': [house[0], house[1], well],
        },
        'common': slab_common({'smooth': ['#2a2f1c', '#4b5630', '#76844a', '#a9b56a', '#dfe6a0'], 'spike': ('#fff6dc', '#d8c69a', '#94805a', '#4d3a24'), 'crack': ('#f3e7c4', '#120c08')}),
    }


def zone2():
    """수정 동굴: 자줏빛 굴 너머의 수정 무리, 푸른 이끼가 앉은 보랏빛 바위"""
    cave = swap(load('z2-cave'), {'#e964f7': '#1e1440', '#f77fed': '#271b52', '#ff9ebb': '#34276e', '#f7c8ba': '#47389a', '#fddfc5': '#5f51bd'})
    cave = pad(cave, 40, H - 216)
    crys = {'#64214d': '#2f4a9c', '#4e2e58': '#33307a', '#832a46': '#3f7cc4', '#bf6382': '#83d0ea'}
    back = swap(load('grotto-back'), {'#151123': None, '#241733': '#1c1340', '#391d45': '#2c2058', **crys})
    back = pad(back, 0, 0)
    mid = load('grotto-middle')
    gems = is_red(mid)
    rock = tone(mid, ['#0e0920', '#170f30', '#211744', '#32255f', '#46367e', '#5d4c9e'], 15, 160, ~gems)
    rock = tone(rock, ['#4a2480', '#7a3cbc', '#b06cf0', '#ecd2ff'], 50, 200, gems)
    src = load('z2-tiles')
    b = src[..., 2].astype(int)
    cyan = (src[..., 1].astype(int) > src[..., 0].astype(int) + 40) & (b > 100)
    t = tone(src, ['#160d2b', '#291a4c', '#3e2c74', '#5b459f', '#8871d8', '#c6b8ff'], 25, 150, ~cyan)
    t = tone(t, ['#1f5c86', '#3a92bc', '#66cce4', '#c4fbff'], 85, 215, cyan)
    inner = '#160d2b'

    def key(a):
        out = a.copy()
        out[np.abs(a[..., :3].astype(int) - np.array(rgb(inner))).sum(-1) < 12] = 0
        return out
    top = [key(crop(t, x, 104, 16, 24)) for x in (224, 240, 224, 240, 160, 176, 96, 128)]
    fill = crumbs([crop(src, x, y, 16, 16) for x, y in ((224, 144), (112, 160), (208 + 16, 160 - 16), (160 + 16, 160))], inner, ['#22153f', '#302057'])
    slabs = [plank(crop(t, x, 107, 16, 7), '#241746', '#120a24') for x in (160, 176)]
    comps = [(92, 102, 20, 42), (114, 92, 16, 32), (142, 141, 31, 28)]
    only = blank(mid.shape[1], mid.shape[0])
    only[gems] = rock[gems]
    c1, c2, c3 = [trim(crop(only, *c)) for c in comps]
    dark = lambda a, k=.34: dim(a, '#1a1138', k)
    plant_b, plant_s = [tone(load(n), ['#23407a', '#2f78a8', '#58b4d0', '#a8eaf4']) for n in ('z2-plant-big', 'z2-plant-small')]
    spire = tone(load('z2-stalactite'), ['#160d2b', '#291a4c', '#3e2c74', '#5b459f', '#7d6ac8'])
    # 수정 무리: 크기가 다른 수정을 겹쳐 세운다
    heap = blank(92, 62)
    for g, x, y in ((c2, 14, 26), (flipx(c1), 58, 20), (c1, 34, 14), (flipx(c2), 48, 32), (c3, 0, 38), (flipx(c3), 62, 40), (c2, 26, 34)):
        over(heap, g, x, y)
    heap = heap[:58]
    small = blank(34, 34)
    for g, x, y in ((c2, 4, 6), (flipx(c2), 16, 12)):
        over(small, g, x, y)
    return {
        'layers': [{'img': cave, 's': .04, 'v': .02, 'y': 0}, {'img': back, 's': .09, 'v': .03, 'y': 16}, {'img': rock, 's': .18, 'v': .05, 'y': 14}],
        'base': inner, 'meta': {'topUp': 8, 'sideOut': 4, 'bottomOut': 7},
        'tiles': {'top': top, 'left': [key(crop(t, 204, y, 20, 16)) for y in (128, 144)], 'right': [key(crop(t, 256, y, 20, 16)) for y in (128, 144)],
                  'bottomL': [key(crop(t, 208, 160, 16, 23))], 'bottomR': [key(crop(t, 256, 160, 16, 23))], 'bottom': [key(crop(t, 224, 160, 16, 23)), key(crop(t, 240, 160, 16, 23))], 'fill': fill, 'plat': slabs},
        'props': {'floor': [dark(trim(plant_s), .2), dark(trim(plant_b), .2), dark(trim(small)), dark(trim(c1)[:34])],
                  'ceil': [dark(trim(spire), .1), dark(trim(crop(t, 256, 48, 32, 30)), .15), dark(trim(crop(t, 304, 48, 32, 30)), .15)],
                  'back': [dark(heap, .45), flipx(dark(heap, .45))]},
        'common': slab_common({'smooth': ['#1c1438', '#43348a', '#7a66cf', '#b3a4f6', '#efe8ff'], 'spike': ('#ffffff', '#e2c8ff', '#9a7ad0', '#3a2768'), 'crack': ('#f1e6ff', '#0c0618')}),
    }


def zone3():
    """잠긴 물길: 물빛이 새는 어둠, 잠긴 수도교와 산호 굴, 젖은 벽돌"""
    deep = swap(load('z3-water'), {'#234a7d': '#0d2a3c', '#244b7e': '#0d2a3c', '#2567a1': '#134156', '#2668a1': '#134156', '#3c8ad0': '#1f647c', '#7bebf3': '#5cc0d0'})
    deep = pad(deep, 0, H - 256)
    for y in range(H):  # 아래로 갈수록 짙게
        deep[y, :, :3] = np.round(deep[y, :, :3] * (1.18 - .42 * y / H))
    props = load('z3-props')
    ruin = blank(640, 200)
    arch = crop(props, 752, 70, 245, 186)
    idol = crop(props, 432, 41, 92, 231)
    over(ruin, arch, 10, 14)
    over(ruin, flipx(arch), 330, 14)
    over(ruin, idol[:196], 262, 4)
    ruin = tone(ruin, ['#0c2433', '#123244', '#184253', '#215767', '#2f7283'])
    reef = load('z3-reef')
    reef = swap(crop(reef, 0, 226, 500, 272), {'#13283c': '#081722', '#183543': '#0d222e', '#184d4c': '#12343f', '#2c6b65': '#1b4c58', '#2d6c66': '#1b4c58', '#67ada0': '#3a8492'})
    reef = np.concatenate([reef, flipx(reef)], 1)
    t = load('grotto-tiles')
    mossy = is_green(t)
    s = tone(t, ['#0a171f', '#102833', '#173c4a', '#235866', '#397f8c', '#69b3bc', '#b9ecec'], 18, 190, ~mossy & ~is_gold(t))
    s = tone(s, ['#1f4a38', '#2f6b48', '#4f9560', '#8cc878'], 80, 160, mossy)
    inner = '#0a171f'

    def key(a):
        out = a.copy()
        out[np.abs(a[..., :3].astype(int) - np.array(rgb(inner))).sum(-1) < 8] = 0
        return out
    bricks = [crop(s, x, 64, 16, 32) for x in (16, 32, 48, 64)]
    # 이끼가 흘러내린 벽돌
    drip = grid(['g.gGg..ggGg.g..g', 'ggGGgggGGgggGgGg', '.gg.gGg.g.gg.g.g', '.g...g....g....g', '.....g....g.....'], {'g': '#3f8457', 'G': '#7cc07c'})
    top = [rim(b, '#b9ecec') for b in bricks]
    top += [over(b.copy(), d) for b, d in zip(top, (drip, flipx(drip), np.roll(drip, 5, 1), np.roll(flipx(drip), 3, 1)))]
    top = [key(b) for b in top]
    left = [key(rot(b, 1)[:, :16]) for b in bricks]
    right = [key(rot(b, 3)[:, 16:]) for b in bricks]
    bottom = [key(dim(flipy(b)[16:], inner, .3)) for b in bricks]
    fill = crumbs([crop(t, 240 + i * 16, 112 + j * 16, 16, 16) for i in range(4) for j in range(3)], inner, ['#0f222c', '#17323e'])
    slabs = [plank(rim(crop(s, x, 33, 16, 7), '#c6f2f0'), '#0f2630', '#07121a') for x in (208, 224, 256, 272)]
    kelp = tone(crop(props, 614, 317, 52, 67), ['#12403c', '#1f6354', '#3a8c6c'])
    coral = tone(crop(props, 514, 327, 48, 56), ['#3b2a50', '#6a4274', '#965f8e'])
    bush = tone(crop(props, 434, 332, 46, 51), ['#1c4a44', '#357560', '#6aa874'])
    weed = trim(crop(kelp, 0, 0, 30, 67))
    hang = flipy(trim(crop(kelp, 26, 8, 26, 46)))
    dark = lambda a, k=.3: dim(a, '#0c2230', k)
    broken = tone(trim(crop(t, 128, 64, 48, 96)), ['#0a1c27', '#102c3a', '#184252', '#24606e', '#347c88'])
    return {
        'layers': [{'img': deep, 's': .03, 'v': .02, 'y': 0}, {'img': ruin, 's': .09, 'v': .03, 'y': 66}, {'img': reef, 's': .18, 'v': .05, 'y': 4}],
        'base': inner, 'meta': {},
        'tiles': {'top': top, 'left': left, 'right': right, 'bottom': bottom, 'fill': fill, 'plat': slabs},
        'props': {'floor': [dark(weed), dark(flipx(weed)), dark(coral, .35), dark(bush)], 'ceil': [dark(hang), dark(flipx(hang))], 'back': [dark(broken, .25), dim(tone(idol, ['#0c2433', '#123244', '#184253', '#215767', '#2f7283']), '#0c2230', .1)]},
        'common': slab_common({'smooth': ['#0c2430', '#1f5c72', '#4098ac', '#8fdde4', '#e8ffff'], 'spike': ('#f6ffff', '#bfe0e2', '#6fa0a8', '#1c4450'), 'crack': ('#e8fbff', '#04090d')}),
    }


def zone4():
    """불씨 대장간: 쇳물 빛 하늘 아래 굴뚝과 작업장, 달아오른 바위에 덮은 쇠판"""
    sky = bands(544, H, [(0, '#180b0a'), (60, '#2c110d'), (120, '#561f12'), (170, '#9a3c18'), (204, '#d8691f'), (226, '#8a3416'), (H, '#2a100c')])
    stacks = tone(load('z4-stacks'), ['#3f1810', '#3f1810'])
    far = sky.copy()
    for x in (0, 213, 426):
        over(far, stacks, x, 78)
    far[218:] = blank(544, H - 218, '#3f1810')
    frames = tone(load('z4-frames'), ['#26100c', '#26100c'])
    frames = pad(np.concatenate([frames, flipx(frames)], 1), 0, 60)
    w = load('z4-works')
    lamps = lum(w) > 118
    works = tone(w, ['#140908', '#1d0e0b', '#2c1610', '#422217', '#5e3220', '#7a4429'], 24, 112, ~lamps)
    works = tone(works, ['#c4631f', '#ff9a34', '#ffd879', '#fff4cc'], 118, 240, lamps)
    works = pad(np.concatenate([works, flipx(works)], 1), 0, 60, '#140908')
    src = load('z4-tiles')
    t = tone(src, ['#150b0a', '#3a1c14', '#642b18', '#9e4420', '#e07a28', '#ffc46e'], 20, 170)
    inner = '#150b0a'

    def key(a):
        out = a.copy()
        out[np.abs(a[..., :3].astype(int) - np.array(rgb(inner))).sum(-1) < 12] = 0
        return out

    def plated(a):
        """윗면에 못 박은 쇠판을 덮는다."""
        a = a.copy()
        for y, c in enumerate(('#f0c49a', '#a8806c', '#7d5c50', '#64483f', '#4b3530', '#1c100e')):
            a[y, :, :3] = rgb(c)
            a[y, :, 3] = 255
        for x in (3, 11):
            a[2, x:x + 2, :3] = rgb('#d6a98c')
            a[3, x:x + 2, :3] = rgb('#3a2824')
        return a
    raw = [crop(t, x, y, 16, 32) for x, y in ((48, 16), (16, 80), (32, 80), (48, 80))]
    seam = [plated(r) for r in raw]
    for a in seam[::2]:  # 판과 판이 만나는 틈
        a[0:5, 15, :3] = rgb('#2c1c18')
        a[1:5, 0, :3] = rgb('#b48c78')
    left = [key(rot(r[4:], 1)[:, :16]) for r in raw]
    right = [key(rot(r[4:], 3)[:, 12:]) for r in raw]
    bottom = [key(dim(flipy(r[4:])[12:], inner, .25)) for r in raw]
    fill = crumbs([crop(src, x, y, 16, 16) for x, y in ((48, 48), (16, 48), (80, 48), (16, 112), (32, 112))], inner, ['#23110e', '#331812'])
    grate = grid(['wwwwwwwwwwwwwwww', 'hhhhhhhhhhhhhhhh', 'mkkmkkmkkmkkmkkm', 'mmkkmmkkmmkkmmkk', 'dkkdkkdkkdkkdkkd', 'dddddddddddddddd', 'oooooooooooooooo'],
                 {'w': '#ffd2a0', 'h': '#b88c74', 'm': '#8a6656', 'k': '#2a1814', 'd': '#5c4238', 'o': '#c4561e'})
    warm = ['#1c0e0b', '#33190f', '#4f2916', '#6f3d1e', '#93592c']
    barrel, crates, wagon = [tone(load(n), warm) for n in ('town-barrel', 'town-crates', 'town-wagon')]
    anvil = grid(['..hhhhhhhhhhhhhhhhh.....', 'mmmmmmmmmmmmmmmmmmmhhh..', '.mmmmmmmmmmmmmmmmmmmmmmm', '...mmmmmmmmmmmmmmmmm....', '......mmmmmmmmmm........', '.......mmmmmmmm.........', '.......ddmmmmdd.........',
                  '.......ddmmmmdd.........', '......ddmmmmmmdd........', '....ddddmmmmmmdddd......', '....bbbbbbbbbbbbbb......', '...bbBBbbbbbbBBbbbb.....', '...bbBBbbbbbbBBbbbb.....', '...bbBBbbbbbbBBbbbb.....'],
                 {'h': '#a88474', 'm': '#5a443e', 'd': '#3a2a28', 'b': '#4a2814', 'B': '#6b3d1e'})
    chain = tone(trim(crop(cut(load('z5-tiles'), ['#0c1d1c', '#0c231f']), 720, 48, 16, 64)), ['#2c1a16', '#5a4038', '#8d6a58'])
    # 화덕: 벽돌 아치 안에서 쇳물이 빛난다
    kiln = crop(load('z5-tiles'), 80, 144, 96, 48)
    hole = (kiln[..., 3] > 0) & (kiln[..., 0].astype(int) > kiln[..., 1].astype(int))
    hearth = tone(kiln, ['#1a0d0b', '#2b1510', '#472416', '#6a381f'], mask=~hole)
    heat = bands(96, 48, [(0, '#3a1208'), (18, '#8c2e10'), (32, '#e8701c'), (48, '#ffd672')])
    hearth[hole] = heat[hole]
    hood = blank(96, 96)
    brick = tone(crop(load('grotto-tiles'), 16, 64, 64, 16), ['#1a0d0b', '#2b1510', '#472416', '#6a381f'])
    for i in range(4):
        w_ = 64 - i * 10
        over(hood, crop(brick, i * 7, 0, w_, 13), 16 + i * 5, 36 - i * 12)
    over(hood, hearth, 0, 48)
    dark = lambda a, k=.25: dim(a, '#26100c', k)
    return {
        'layers': [{'img': far, 's': .04, 'v': .02, 'y': 0}, {'img': frames, 's': .1, 'v': .03, 'y': 74}, {'img': works, 's': .19, 'v': .05, 'y': 128}],
        'base': inner, 'meta': {},
        'tiles': {'top': [key(a) for a in seam], 'left': left, 'right': right, 'bottom': bottom, 'fill': fill, 'plat': [grate]},
        'props': {'floor': [dark(barrel), dark(anvil, .12), dark(trim(crop(crates, 0, 34, 39, 34)))], 'ceil': [dark(chain, .15), dark(chain[:38], .15)], 'back': [dark(hood, .12), dark(wagon, .3), dark(crates, .3), dark(hood, .12)]},
        'common': slab_common({'smooth': ['#1d1210', '#54403a', '#8f746a', '#cbb0a2', '#fff0e2'], 'spike': ('#fff4e2', '#e0b48c', '#96603e', '#3c1c12'), 'crack': ('#ffe2b8', '#0a0404')}),
    }


def zone5():
    """바람 첨탑: 큰 창 너머로 구름이 흐르는 탑 안, 닳은 옥빛 돌"""
    sky = swap(load('z5-sky'), {'#703e59': '#27525a', '#713f5a': '#27525a', '#854a62': '#326770', '#9e5b66': '#4a8488', '#ba666b': '#6da8a4', '#c9706d': '#9accc0', '#c9716e': '#9accc0'})
    sky = sky[:H]
    hall = load('z5-hall')
    wall = {'#0f2229': '#13282d', '#153333': '#1c3a3e', '#1f5033': '#28525a', '#2a524c': '#376a70', '#4e7e4c': '#5a9490', '#5f9906': '#2f6a58', '#a3cc29': '#58a084', '#a3cc2a': '#58a084',
            '#23291f': '#22343a', '#292c21': '#2a3b3e', '#2c2f23': '#2e4042', '#403d26': '#45534c', '#464b27': '#4d5c50', '#5a502f': '#667060', '#839565': '#8fa88c', '#a19636': '#ffdf8c', '#f5f3f0': None}
    hall = swap(hall, wall)
    hall = hall[16:16 + H]
    src = load('z5-tiles')
    gold = is_gold(src) & (lum(src) > 66)
    t = tone(src, ['#0c191c', '#13282c', '#1e3c40', '#2f585b', '#477c7c'], 18, 66, ~gold)
    t = tone(t, ['#4d7a74', '#7fb0a4', '#b4ddcd', '#effff4'], 72, 180, gold)
    inner = '#0c191c'

    def key(a):
        out = a.copy()
        out[np.abs(a[..., :3].astype(int) - np.array([0x0e, 0x1d, 0x20])).sum(-1) < 12] = 0
        return out
    top = [key(crop(t, x, 157, 16, 32)) for x in (464, 480, 512, 528, 608, 624, 416, 432)]
    for a in top:  # 앞면 아래로는 벽돌 결만 옅게 남긴다
        a[24:] = 0
    flat = [rim(a, '#e6fff2') for a in top]
    left = [key(crop(t, 536, y, 16, 16)) for y in (80, 96)]
    right = [key(crop(t, 632, y, 16, 16)) for y in (80, 96)]
    for a in left:
        a[:, :2, :3] = rgb('#5d9490')
        a[:, :2, 3] = 255
        a[::5, 0, :3] = rgb('#8cc4bb')
    for a in right:
        a[:, 14:, :3] = rgb('#4a7c7a')
        a[:, 14:, 3] = 255
        a[2::6, 15, :3] = rgb('#7cb4ab')
    bottom = [key(crop(t, x, 98, 16, 16)) for x in (332, 344, 372, 380, 402, 416)]
    fill = crumbs([crop(src, x, y, 16, 16) for x, y in ((48, 144), (48, 176), (224, 208), (240, 208))], inner, ['#122428', '#1b3438'])
    slabs = [plank(rim(crop(t, x, 157, 16, 8), '#f4fff6'), '#1e3c40', '#0a1416') for x in (464, 480, 608, 624)]
    chain = tone(trim(crop(cut(src, ['#0c1d1c', '#0c231f']), 720, 48, 16, 64)), ['#1e3c40', '#3a6668', '#64989a'])
    door = tone(crop(src, 656, 48, 48, 64), ['#0f2024', '#1c3a3e', '#335c5e', '#4e8480', '#7fb0a4'])
    banner = grid(['wwwwwwwwwwwwwwww', '.rrrrrrrrrrrrrr.', '.rRRRRRRRRRRRRr.', '.rRRRRRggRRRRRr.', '.rRRRRgggggRRRr.', '.rRRRRRggRRRRRr.', '.rRRRgRggRgRRRr.', '.rRRRRgggggRRRr.', '.rRRRRRggRRRRRr.', '.rRRRRRRRRRRRRr.'] +
                  ['.rRRRRRRRRRRRdr.', '.rRdRRRRRRRRRdr.', '.rRdRRRRdRRRRdr.'] * 5 + ['.rRRRRRRRRRRRRr.', '.rrRRRRRRRRRRrr.', '..rrRRRRRRRRrr..', '...rrRRRRRRrr...', '.....rrRRrr.....', '.......rr.......'],
                  {'w': '#8fb8ac', 'r': '#1c4a50', 'R': '#2b6a70', 'd': '#225860', 'g': '#d9c98a'})
    urn = grid(['...hhhhhh...', '..mddddddm..', '...mmmmmm...', '....hmmm....', '..hhmmmmdd..', '.hhmmmmmmdd.', '.hmmmmmmmdd.', '.hmmggggmdd.', '.hmmmmmmmdd.', '..mmmmmmdd..', '...mmmmdd...', '....mmdd....', '...mmmmdd...', '..hhmmmmdd..'],
               {'h': '#8fc0b4', 'm': '#5c8c86', 'd': '#355c5c', 'g': '#d9c98a'})
    rubble = trim(crop(t, 560, 144, 32, 14))
    dark = lambda a, k=.2: dim(a, '#13282d', k)
    return {
        'layers': [{'img': sky, 's': .03, 'v': .03, 'y': 0, 'drift': 3}, {'img': hall, 's': .14, 'v': .04, 'y': 0}],
        'base': inner, 'meta': {'topUp': 0},
        'tiles': {'top': flat, 'left': left, 'right': right, 'bottom': bottom, 'fill': fill, 'plat': slabs},
        'props': {'floor': [dark(urn), dark(rubble, .3)], 'ceil': [dark(chain), dark(banner, .15), dark(chain[:36]), dark(banner, .15)], 'back': [dark(door, .1)]},
        'common': slab_common({'smooth': ['#173236', '#3f7274', '#7db4ac', '#c4ecde', '#ffffff'], 'spike': ('#ffffff', '#cfe6e0', '#7fa8a2', '#28484a'), 'crack': ('#f2fff8', '#050c0d')}),
    }


def zone6():
    """별 심장: 우물 바닥의 밤하늘과 먼 별 심장, 금줄을 두른 검은 돌"""
    rng = np.random.default_rng(7)
    sw = 640
    yy, xx = np.mgrid[0:H, 0:sw]
    v = np.zeros((H, sw))
    for cx, cy, rx, ry, k in ((120, 70, 190, 50, .55), (330, 150, 240, 70, .7), (560, 90, 180, 60, .6), (470, 210, 200, 40, .4), (40, 200, 170, 50, .45)):
        for ox in (-sw, 0, sw):
            v += k * np.exp(-(((xx - cx - ox) / rx) ** 2 + ((yy - cy + .22 * (xx - cx - ox)) / ry) ** 2))
    tones = ['#0a0915', '#100e22', '#181433', '#231d47', '#332a62', '#463a80']
    q = np.clip(v, 0, .999) * (len(tones) - 1)
    k = np.floor(q)
    idx = (k + (q - k > BAYER[yy % 8, xx % 8])).astype(int)
    sky = blank(sw, H)
    sky[..., :3] = np.array([rgb(c) for c in tones], np.uint8)[idx]
    sky[..., 3] = 255
    for n, c in ((190, '#4d4786'), (110, '#8a82c4'), (46, '#d8d0ff'), (16, '#fff3c4')):
        for x, y in zip(rng.integers(0, sw, n), rng.integers(0, H, n)):
            sky[y, x, :3] = rgb(c)
    for x, y in ((70, 40), (212, 96), (430, 52), (596, 150), (508, 28)):  # 큰 별
        for dx, dy, c in ((0, 0, '#ffffff'), (1, 0, '#d8d0ff'), (-1, 0, '#d8d0ff'), (0, 1, '#d8d0ff'), (0, -1, '#d8d0ff'), (2, 0, '#6d64a8'), (-2, 0, '#6d64a8'), (0, 2, '#6d64a8'), (0, -2, '#6d64a8')):
            sky[y + dy, x + dx, :3] = rgb(c)
    halo = glow(sw, H, 330, 112, 100, ['#2a2044', '#3c2c4c', '#5a4252', '#80603f', '#b08a42'], 1.25)
    halo[lum(halo) <= lum(sky)] = 0
    over(sky, halo)
    core = blank(61, 61)
    for y in range(61):  # 네 갈래 별
        for x in range(61):
            dx, dy = abs(x - 30), abs(y - 30)
            d = (dx + .001) ** .55 + (dy + .001) ** .55
            for lim, c in ((6.4, '#d9a948'), (5.2, '#ffdf86'), (3.9, '#fffbe2')):
                if d < lim:
                    core[y, x, :3] = rgb(c)
                    core[y, x, 3] = 255
    over(sky, core, 300, 82)
    ruins = swap(load('grotto-far'), {'#151123': '#0b0916', '#251e4c': '#1a1633', '#332967': '#2a2349', '#503f86': '#7a6238'})
    t = load('grotto-tiles')
    gold, moss = is_gold(t), is_green(t)
    s = tone(t, ['#0d0b1a', '#17132b', '#241f40', '#373058', '#544a7e', '#8276b4', '#c9bdf4'], 18, 190, ~gold & ~moss)
    s = tone(s, ['#2a2340', '#4a3f6a'], mask=moss)
    s = tone(s, ['#5e4522', '#a87e34', '#ffd86b', '#fff2bc'], 70, 190, gold)
    inner = '#0d0b1a'

    def key(a):
        out = a.copy()
        out[np.abs(a[..., :3].astype(int) - np.array(rgb(inner))).sum(-1) < 8] = 0
        return out

    def inlaid(a):
        """윗면 아래에 금줄을 한 줄 넣는다."""
        a = a.copy()
        a[0, :, :3] = rgb('#e6dcff')
        a[8, :, :3] = rgb('#ffd86b')
        a[9, :, :3] = rgb('#8a642a')
        a[8:10, :, 3] = 255
        return a
    top = [inlaid(crop(s, 208 + i * 16, 32, 16, 32)) for i in range(8)]
    for a in top:
        for y in range(16, 32):  # 아래로 갈수록 바탕색에 묻힌다
            a[y] = dim(a[y:y + 1], inner, min(1, (y - 14) / 16))[0]
    right = [crop(s, 214, 80 + i * 16, 16, 16) for i in range(6)]
    left = [flipx(a) for a in right]
    bottom = [dim(flipy(crop(s, 208 + i * 16, 48, 16, 16)), inner, .25) for i in range(8)]
    fill = crumbs([crop(t, 240 + i * 16, 112 + j * 16, 16, 16) for i in range(4) for j in range(3)], inner, ['#15112a', '#211b3c'])
    slabs = []
    for x in (208, 224, 256, 272):
        a = crop(s, x, 33, 16, 7)
        a[0, :, :3] = rgb('#fff2bc')
        a[1, :, :3] = rgb('#c99a40')
        slabs.append(plank(a, '#17132b', '#07060f'))
    column = trim(crop(s, 128, 64, 48, 96))
    crystal = load('grotto-middle')
    only = blank(crystal.shape[1], crystal.shape[0])
    g = is_red(crystal)
    only[g] = tone(crystal, ['#5e4522', '#b8873a', '#ffdc7c', '#fff8dc'], 50, 200, g)[g]
    c1, c2 = trim(crop(only, 92, 102, 20, 42)), trim(crop(only, 114, 92, 16, 32))
    pair = blank(34, 34)
    over(pair, c2, 4, 6)
    over(pair, flipx(c2), 16, 12)
    star = grid(['.......c.......', '.......c.......', '.......c.......', '.......c.......', '.......c.......', '.......c.......', '......ggg......', '.....gwwwg.....', '....gwwwwwg....', '...ggwwwwwgg...', '..g.gwwwwwg.g..', '.....gwwwg.....', '......ggg......', '.......g.......', '.......g.......'],
                {'c': '#544a7e', 'g': '#c99a40', 'w': '#fff2bc'})
    dark = lambda a, k=.3: dim(a, '#14112a', k)
    return {
        'layers': [{'img': sky, 's': .03, 'v': .02, 'y': 0}, {'img': ruins, 's': .12, 'v': .04, 'y': 26}],
        'base': inner, 'meta': {'run': 1},
        'tiles': {'top': top, 'left': left, 'right': right, 'bottom': bottom, 'fill': fill, 'plat': slabs},
        'props': {'floor': [dark(trim(pair), .25), dark(c1[:32], .25)], 'ceil': [dark(star, .1)], 'back': [dark(column, .3), dark(column, .3)]},
        'common': slab_common({'smooth': ['#1a1630', '#4a3f74', '#8c7ec0', '#d2c6f6', '#fff2bc'], 'spike': ('#fffdf0', '#e8d49a', '#a08a5a', '#2a2248'), 'crack': ('#fff2cc', '#04030a')}),
    }


ZONES = {1: zone1, 2: zone2, 3: zone3, 4: zone4, 5: zone5, 6: zone6}


# ── 한 장으로 묶기 ─────────────────────────────────────────
def pack(entries, width):
    """높이가 큰 것부터 줄에 채운다."""
    order = sorted(range(len(entries)), key=lambda i: (-entries[i].shape[0], -entries[i].shape[1]))
    x = y = rowh = 0
    pos = [None] * len(entries)
    seen = {}
    for i in order:
        a = entries[i]
        k = (a.shape, a.tobytes())
        if k in seen:
            pos[i] = seen[k]
            continue
        h, w = a.shape[:2]
        if x + w > width:
            x, y, rowh = 0, y + rowh, 0
        pos[i] = seen[k] = (x, y, w, h)
        x += w
        rowh = max(rowh, h)
    sheet = blank(width, y + rowh)
    for a, (px, py, w, h) in zip(entries, pos):
        sheet[py:py + h, px:px + w] = a
    return sheet, pos


# ── 움직이는 것(src/cast.png) ───────────────────────────────
INK = (26, 14, 26)
LEAF, LEAF2, TUNIC, TUNIC2 = rgb('#a9df5c'), rgb('#549c3e'), rgb('#c83c5a'), rgb('#96283c')


def spread(m):
    """네 방향으로 한 점 넓힌다."""
    o = m.copy()
    o[1:] |= m[:-1]
    o[:-1] |= m[1:]
    o[:, 1:] |= m[:, :-1]
    o[:, :-1] |= m[:, 1:]
    return o


def blobs(m):
    """이어진 덩어리마다 번호와 크기."""
    lab = np.zeros(m.shape, np.int32)
    size = [0]
    for y, x in zip(*np.nonzero(m)):
        if lab[y, x]:
            continue
        n = len(size)
        st, k = [(y, x)], 0
        lab[y, x] = n
        while st:
            j, i = st.pop()
            k += 1
            for b in range(max(0, j - 1), min(m.shape[0], j + 2)):
                for a in range(max(0, i - 1), min(m.shape[1], i + 2)):
                    if m[b, a] and not lab[b, a]:
                        lab[b, a] = n
                        st.append((b, a))
        size.append(k)
    return lab, np.array(size)


def edged(a, color, least=26):
    """어느 배경에서도 보이게 한 점 테두리를 두른다. 흩어진 불티에는 두르지 않는다."""
    b = blank(a.shape[1] + 2, a.shape[0] + 2)
    b[1:-1, 1:-1] = a
    m = b[..., 3] > 0
    lab, size = blobs(m)
    ring = spread(size[lab] >= least) & ~m
    b[ring] = (*color, 255)
    return b


def hsv(a):
    c = a[..., :3].astype(float) / 255
    mx, mn = c.max(-1), c.min(-1)
    d = np.where(mx - mn == 0, 1, mx - mn)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return np.where(mx == mn, 0, h), np.where(mx == 0, 0, (mx - mn) / np.where(mx == 0, 1, mx)), mx


def unhsv(h, s, v):
    h = (h % 360) / 60
    i = np.floor(h).astype(int) % 6
    f = h - np.floor(h)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    r = np.choose(i, [v, q, p, p, t, v])
    g = np.choose(i, [t, v, v, q, p, p])
    b = np.choose(i, [p, p, t, v, v, q])
    return (np.stack([r, g, b], -1) * 255).round().astype(np.uint8)


def hue(a, lo, hi, to, sat=1.0, val=1.0, least=0.12):
    """색상이 lo~hi 도인 점을 to 도로 옮긴다."""
    h, s, v = hsv(a)
    m = (a[..., 3] > 0) & (s > least) & (((h - lo) % 360) <= ((hi - lo) % 360))
    a[..., :3][m] = unhsv(np.full(h.shape, float(to)), np.clip(s * sat, 0, 1), np.clip(v * val, 0, 1))[m]
    return a


def shear(a, k):
    """윗몸을 앞으로 기울인다."""
    h, w = a.shape[:2]
    pad = int(abs(k) * h) + 1
    b = blank(w + pad * 2, h)
    for y in range(h):
        d = pad + round((h / 2 - y) * k)
        b[y, d:d + w] = a[y]
    return b


def dye_moa(a, name):
    """토끼 귀는 새싹 잎, 머리와 살은 흙, 옷은 표시색(놀이 중에 목도리 색으로 바꾼다)."""
    c = a[..., :3].astype(int)
    is_ = lambda *hs: (a[..., 3] > 0) & np.any([np.abs(c - rgb(x)).sum(-1) < 8 for x in hs], 0)
    ink, light, dark = is_('#47191b'), is_('#e8c8b3'), is_('#b37e6d')
    hair, hair2, blush = is_('#d96725'), is_('#b03114'), is_('#d98993')
    skin = light | dark
    ys = np.nonzero(blush)[0]
    if name == 'climb':
        low = np.nonzero((hair | hair2).sum(1) >= 8)[0][0]
    elif name == 'duck':
        low = a.shape[0] - 4
    else:
        low = (ys.min() if len(ys) else np.nonzero(hair.sum(1))[0][0] + 6) - 5
    ear = np.zeros(ink.shape, bool)
    lab, _ = blobs(skin & (np.arange(a.shape[0])[:, None] < low))
    top = np.nonzero(lab.any(1))[0]
    for n in np.unique(lab[top[0]:top[0] + 4]):
        ear |= (lab == n) & (n > 0)
    if name in ('duck', 'hurt', 'climb', 'fall'):
        for n in range(1, lab.max() + 1):
            ys2 = np.nonzero(lab == n)
            if len(ys2[0]) > 14 and (name == 'duck' or ys2[0].min() < low - 5):
                ear |= lab == n
    a[light] = (*rgb('#f3cfa2'), 255)
    a[dark] = (*rgb('#c88f63'), 255)
    a[hair] = (*rgb('#d9915a'), 255)
    a[hair2] = (*rgb('#a9623a'), 255)
    a[blush] = (*rgb('#ec9a7c'), 255)
    a[ink] = (*rgb('#2c1622'), 255)
    a[ear & light] = (*LEAF, 255)
    a[ear & dark] = (*LEAF2, 255)
    # 옷: 테두리와 같은 색으로 칠해진 안쪽 덩어리
    inner = ink.copy()
    inner[0] = inner[-1] = inner[:, 0] = inner[:, -1] = False
    solid = a[..., 3] > 0
    n8 = sum(np.roll(np.roll(ink, i, 0), j, 1).astype(int) for i in (-1, 0, 1) for j in (-1, 0, 1))
    n4 = np.roll(solid, 1, 0) & np.roll(solid, -1, 0) & np.roll(solid, 1, 1) & np.roll(solid, -1, 1)
    cloth = inner & (n8 >= 6) & n4 & (np.arange(a.shape[0])[:, None] > low + 3)
    lab, size = blobs(cloth)
    cloth &= size[lab] >= 10
    under = cloth & ~np.roll(cloth, -1, 0)
    a[cloth] = (*TUNIC, 255)
    a[under] = (*TUNIC2, 255)
    return a


def ember_face(a):
    """불씨새 얼굴: 뼈 모양을 노란 얼굴로 덮고 주황 부리와 동그란 두 눈을 그린다."""
    h, sa, v = hsv(a)
    m = a[..., 3] > 0
    lab, size = blobs(m & (sa < 0.45) & (v > 0.35))
    if len(size) < 2 or size[1:].max() < 12:
        return a
    n = 1 + int(np.argmax(size[1:]))
    ys, xs = np.nonzero(lab == n)
    y0, y1 = ys.min(), ys.max()
    for y in range(y0, y1 + 1):
        r = xs[ys == y]
        if len(r):
            lo, hi = r.min(), r.max()
            beak = y > y0 + (y1 - y0) * .62
            for x in range(lo, hi + 1):
                if m[y, x]:
                    a[y, x] = (*((244, 138, 36) if beak else (255, 232, 140)), 255)
    top = ys < y0 + (y1 - y0) * .6
    cx, cy = int(round(xs[top].mean())), int(y0 + (y1 - y0) * .28)
    for d in (-4, 2):
        a[cy:cy + 3, cx + d:cx + d + 2] = (58, 20, 30, 255)
        a[cy, cx + d] = (255, 255, 255, 255)
    return a


def crystal_lines(a):
    """뼈처럼 보이는 흰 줄을 수정 빛으로 바꾼다."""
    h, sa, v = hsv(a)
    m = (a[..., 3] > 0) & (sa < .3) & (v > .42)
    a[..., :3][m] = unhsv(np.full(h.shape, 188.0), np.full(h.shape, .62) - v * .25, np.clip(v * 1.05, 0, 1))[m]
    return a


def pixels(rows, ink):
    a = blank(max(map(len, rows)), len(rows))
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in ink:
                a[y, x] = (*rgb(ink[ch]), 255)
    return a


ICON = {
    'heart': (['..11...11..', '.1ww1.1rr1.', '1wwrr1rrrr1', '1wrrrrrrrr1', '1rrrrrrrrd1', '.1rrrrrrd1.', '..1rrrrd1..', '...1rrd1...', '....1d1....', '.....1.....'],
              {'1': '#3c1020', 'w': '#ffd6d6', 'r': '#f2506c', 'd': '#b8304c'}),
    'orb': (['..111..', '.1wrr1.', '1wwrrr1', '1wrrrd1', '1rrrdd1', '.1rdd1.', '..111..'], {'1': '#5a1c30', 'w': '#ffe6e6', 'r': '#ff8da0', 'd': '#d85a78'}),
    'key': (['..1111..', '.1yyyy1.', '1yy11yy1', '1yy11yy1', '.1yyyy1.', '..1yy1..', '...1y1..', '..1yy1..', '...1yy1.', '..1yyy1.', '...111..'], {'1': '#4a3208', 'y': '#ffd86b'}),
    'mush': (['.....111111.....', '...11rrwrrr11...', '..1rwwrrrrrwr1..', '.1rrwwrrwwrrrr1.', '1rrrrrrrwwrrrrr1', '1rwrrrrrrrrrwwr1', '1ddrrrrrrrrrrdd1', '.11dddddddddd11.', '...111ssss111...', '.....1swss1.....', '.....1swss1.....', '....1sswsss1....', '....11111111....'],
             {'1': '#3c1420', 'r': '#e2483e', 'd': '#a82a38', 'w': '#fff2dc', 's': '#f0d8ae'}),
    'icicle': (['111111111111', '1bbwbbbcbbd1', '1bwwbbccbbd1', '1bwbbbccbdd1', '.1wbbccbbd1.', '.1wbbccbdd1.', '.1wbbcbbdd1.', '.1wbbcbbd1..', '..1wbcbbd1..', '..1wbcbdd1..', '..1wbbbdd1..', '..1wbbbd1...', '...1wbbd1...', '...1wbdd1...', '...1wbdd1...', '...1wbd1....', '....1bd1....', '....1bd1....', '....1wd1....', '....1d1.....', '.....11.....', '.....1......'],
               {'1': '#1d1640', 'b': '#8f7be8', 'c': '#b9f0ff', 'd': '#5a47ae', 'w': '#ece6ff'}),
    'pot': (['..11111111..', '..1ccccdd1..', '...111111...', '..1bbbbbd1..', '.1bwbbbbbd1.', '1bwwbbbbbdd1', '1bwbbbbbbdd1', '1yybyybyybd1', '1byybyybyyd1', '1bbbbbbbddd1', '.1bbbbbddd1.', '..1bbbddd1..', '...111111...'],
            {'1': '#2c1622', 'b': '#c98a5a', 'c': '#e0a672', 'd': '#8f5638', 'w': '#f3cfa2', 'y': '#ffd86b'}),
    'vent': (['1111111111111111', '1ggwggggggggwgd1', '.1gg11111111gd1.', '..1d1oooooo1d1..', '...1111111111...'], {'1': '#1a0c0c', 'g': '#8a7f78', 'w': '#d0c4b8', 'd': '#5a4c48', 'o': '#ff8a2a'}),
    'geyser': (['...1111111111...', '.11bbwbbbbwbb11.', '1ssbbbbbbbbbbss1', '1dsssssssssssdd1', '.11111111111111.'], {'1': '#10283a', 'b': '#4fc0e8', 'w': '#dff6ff', 's': '#7f9aa4', 'd': '#4e6872'}),
    'plate': (['1111111111111111', '1wyyyyywwyyyyyw1', '1yyoooyyyyoooyy1', '.1oo11oooo11oo1.', '..11..1111..11..'], {'1': '#4a3208', 'y': '#ffd86b', 'w': '#fff8d0', 'o': '#d99a34'}),
    'fan': (['..111111111111..', '.1ggwggggggwggd1', '1gg1..1..1..1gd1', '1d1111111111dd1.', '.11111111111111.'], {'1': '#16302e', 'g': '#9fc8c0', 'w': '#eafff8', 'd': '#5e8a84'}),
    'dust': (['..1..', '.1y1.', '1ywy1', '.1y1.', '..1..'], {'1': '#8a5a10', 'y': '#ffd23c', 'w': '#fff8d0'}),
}
FACE_LEFT = {'snail', 'bee', 'plant', 'frog', 'eagle', 'crab', 'octo', 'ant', 'hopper'}
NO_RIM = {'puff', 'got', 'boom', 'smoke', 'burst', 'flame', 'twister', 'spray', 'void', 'hitblue', 'moa', 'snail', 'bee', 'plant', 'frog', 'star', 'chest'}
RIM = {'shade': rgb('#b9a2ff'), 'boss6': rgb('#7a5cc0'), 'boss4': rgb('#1a0c0c')}


def cast():
    src = load('cast')
    spec = json.load(open(os.path.join(SRC, 'cast.json'), encoding='utf-8'))
    out = {}
    for name, anims in spec.items():
        if name in ('angler', 'twister'):  # 너무 커서 쓰지 않는다
            continue
        out[name] = {}
        for an, frames in anims.items():
            row = []
            for f in frames:
                if not f:
                    row.append(None)
                    continue
                x, y, w, h, ox, oy = f
                a = src[y:y + h, x:x + w].copy()
                if name == 'moa':
                    a = dye_moa(a, an)
                elif name == 'boss3':
                    a = hue(hue(a, 330, 8, 186, .8, 1.15), 9, 75, 192, 1, 1)
                elif name == 'boss4':
                    a = hue(a, 200, 275, 22, 1.6, 1.0, .35)
                elif name == 'boss6':
                    a = hue(a, 345, 40, 44, .8, 1.15, .4)
                elif name == 'ember' and an != 'die':
                    a = ember_face(a)
                elif name == 'boss2':
                    a = crystal_lines(a)
                elif name == 'crab':
                    a = hue(hue(a, 200, 240, 188, .7, 1.25), 300, 350, 352, .9, 1.15)
                elif name == 'eagle':
                    a = hue(a, 240, 340, 28, 1.25, 1.45, .02)
                elif name == 'hopper':
                    a = hue(a, 60, 160, 96, .85, 1.55, .1)
                elif name == 'mine':
                    a = hue(a, 60, 200, 96, 1.0, 1.3, .1)
                if name in FACE_LEFT:
                    a, ox = a[:, ::-1].copy(), -ox - w
                if name not in NO_RIM:
                    a, ox, oy = edged(a, RIM.get(name, INK)), ox - 1, oy - 1
                row.append((a, ox, oy))
            out[name][an] = row
    m = out['moa']
    lean = lambda f, k: (shear(f[0], k), f[1] - int(abs(k) * f[0].shape[0]) - 1, f[2])
    m['dash'] = [lean(m['run'][i], .42) for i in (1, 2)]
    m['swim'] = [lean(m['fall'][i], .3) for i in (0, 1, 2, 3)]
    hurt = m['hurt']
    for i, (a, ox, oy) in enumerate(hurt):  # 떠다니는 네모 조각을 뺀다
        lab, size = blobs(a[..., 3] > 0)
        a = a.copy()
        a[(lab > 0) & (size[lab] < 40)] = 0
        hurt[i] = (a, ox, oy)
    m['pound'] = [hurt[1]]
    m['shoot'] = [m['idle'][1], m['idle'][0]]
    a, ox, oy = m['fall'][0]  # 위로 쏘기: 팔을 든 윗몸 + 선 다리
    b, bx, by = m['idle'][0]
    up = blank(60, 48)
    over(up, b, 30 + bx, 44 + by)
    up[:44 - 8] = 0
    over(up, a[:-8 - oy], 30 + ox, 44 + oy)
    m['up'] = [(up, -30, -44)]
    for name, an in (('frog', 'idle'), ('hopper', 'idle'), ('hopper', 'jump'), ('hopper', 'fall')):  # 발이 땅에 닿게 내린다
        row = out[name][an]
        low = max(oy + a[..., 3].any(1).nonzero()[0].max() + 1 for a, _, oy in row)
        out[name][an] = [(a, ox, oy + (0 if name == 'frog' else 1) - low) for a, ox, oy in row]
    out['puff']['play'] = out['puff']['play'][1:]  # 첫 장은 검은 조각이라 뺀다
    out['boss6']['die'] = [f for i, f in enumerate(out['boss6']['die']) if i not in (3, 4, 5, 6)]  # 큰 손이 솟는 장면은 뺀다
    out['keeper']['die'] = [out['keeper']['die'][i] for i in (0, 1, 2, 3, 4, 6, 7)]
    for k, (rows, ink) in ICON.items():
        a = pixels(rows, ink)
        out[k] = {'play': [(a, -(a.shape[1] // 2), -a.shape[0])]}
    entries, where = [], {}
    for name, anims in out.items():
        where[name] = {}
        for an, row in anims.items():
            cells = []
            for f in row:
                if f is None:
                    cells.append(0)
                    continue
                a, ox, oy = f
                ys, xs = np.nonzero(a[..., 3])
                y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
                entries.append(a[y0:y1, x0:x1])
                cells.append([len(entries) - 1, int(ox + x0), int(oy + y0)])
            where[name][an] = cells
    order = sorted(range(len(entries)), key=lambda i: (-entries[i].shape[0], i))
    sheet, pos = pack([entries[i] for i in order], 1400)
    at = {i: list(map(int, p)) for i, p in zip(order, pos)}
    Image.fromarray(sheet).save(os.path.join(OUT, 'cast.webp'), lossless=True, quality=100, method=6)
    print('cast', sheet.shape[1], sheet.shape[0], os.path.getsize(os.path.join(OUT, 'cast.webp')) // 1024, 'KB')
    return {n: {a: [0 if not c else [*at[c[0]], c[1], c[2]] for c in row] for a, row in an.items()} for n, an in where.items()}


def scenes():
    """지역 여섯 곳의 겹·조각·장식을 scene.webp 한 장에 위아래로 쌓는다."""
    table, sheets, top = {}, [], 0
    for z, fn in ZONES.items():
        d = fn()
        entries = []

        def put(a):
            entries.append(a)
            return len(entries) - 1
        layers = [{**{k: v for k, v in l.items() if k != 'img'}, 'at': put(l['img'])} for l in d['layers']]
        tiles = {k: [put(p) for p in v] for k, v in {**d['tiles'], **d['common']}.items()}
        props = {k: [put(p) for p in v] for k, v in d['props'].items()}
        sheet, pos = pack(entries, max(960, max(e.shape[1] for e in entries)))

        def rect(i, y0=top):
            x, y, w, h = map(int, pos[i])
            return [x, y + y0, w, h]
        table[z] = {'base': d['base'], **d['meta'], 'layers': [{**l, 'at': rect(l['at'])} for l in layers],
                    'tiles': {k: [rect(i) for i in v] for k, v in tiles.items()}, 'props': {k: [rect(i) for i in v] for k, v in props.items()}}
        sheets.append((sheet, top))
        top += sheet.shape[0]
    full = blank(max(s.shape[1] for s, _ in sheets), top)
    for s, y in sheets:
        full[y:y + s.shape[0], :s.shape[1]] = s
    Image.fromarray(full).save(os.path.join(OUT, 'scene.webp'), lossless=True, quality=100, method=6)
    print('scene', full.shape[1], full.shape[0], os.path.getsize(os.path.join(OUT, 'scene.webp')) // 1024, 'KB')
    return table


def build(only=None):
    os.makedirs(OUT, exist_ok=True)
    old = open(MAP, encoding='utf-8').read() if os.path.exists(MAP) else ''
    part = {}
    for k, fn in (('ART', scenes), ('ACT', cast)):
        if only and k != only:
            i = old.index(f'export const {k} = ')
            part[k] = old[i:old.index('\n};\n', i) + 4]
            continue
        t = fn()
        part[k] = f'export const {k} = {{\n' + ',\n'.join(f'  "{n}": {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for n, v in t.items()) + '\n};\n'
    with open(MAP, 'w', encoding='utf-8') as f:
        f.write('// 자동 생성(artwork-source/build.py) — 손으로 고치지 말 것.\n// ART: 지역 그림 [x, y, 너비, 높이]. ACT: 움직이는 것 [x, y, 너비, 높이, 발에서 왼쪽 위까지 dx, dy]\n')
        f.write(part['ART'] + part['ACT'])


if __name__ == '__main__':
    import sys
    random.seed(1)
    build({'scene': 'ART', 'cast': 'ACT'}.get((sys.argv[1:] or [''])[0]))
