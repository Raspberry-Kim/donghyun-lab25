#!/usr/bin/env python3
"""'맅'(U+B9C5) 한 글자짜리 글꼴을 만든다. 검은고딕과 개구에는 이 글자가 없다.
   같은 글꼴의 다른 글자에서 ㄹ·ㅣ와 받침 ㅌ의 윤곽을 가져와 한 글자로 맞춘다.
   python3 tools/make-rit.py <Gaegu-Regular.ttf> <Gaegu-Bold.ttf>
   검은고딕은 fonts/BlackHanSans.woff2에서 읽는다. 원본 글꼴 파일은 고치지 않는다."""
import sys, os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RIT = 0xB9C5
def contours(font, ch):
    gs = font.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[font.getBestCmap()[ord(ch)]].draw(pen)
    out, cur = [], []
    for op, args in pen.value:
        cur.append((op, args))
        if op in ('closePath', 'endPath'): out.append(cur); cur = []
    return out
def box(c):
    xs = [p[0] for op, a in c for p in a]; ys = [p[1] for op, a in c for p in a]
    return min(xs), min(ys), max(xs), max(ys)
def squash(c, top, k):      # 위쪽 끝을 그대로 두고 세로로 k배
    return [(op, tuple((x, round(top - (top - y) * k)) for x, y in a)) for op, a in c]
def make(src, out, family, style, top_from, squash_to=None):
    font = TTFont(src)
    upper = [c for c in contours(font, top_from) if box(c)[1] > 200]          # ㄹ과 ㅣ
    lower = [c for c in contours(font, '밑') if box(c)[1] < 200]              # 받침 ㅌ
    assert len(upper) == 2 and len(lower) == 1, (len(upper), len(lower))
    if squash_to:      # 받침이 높은 글꼴: 위쪽을 '밑'의 ㅁ·ㅣ 높이에 맞춘다
        ref = sorted([c for c in contours(font, '밑') if box(c)[1] > 200 and box(c)[3] > 700], key=lambda c: box(c)[0])
        for i, c in enumerate(sorted(upper, key=lambda c: box(c)[0])):
            b = box(c); r = box(ref[0] if i == 0 else ref[-1]); upper[upper.index(c)] = squash(c, b[3], (b[3] - r[1]) / (b[3] - b[1]))
    opt = subset.Options(); opt.flavor = 'woff2'; opt.notdef_outline = True; opt.name_IDs = ['*']; opt.layout_features = []
    s = subset.Subsetter(opt); s.populate(unicodes=[ord('밑')]); s.subset(font)
    gname = font.getBestCmap()[ord('밑')]
    pen = TTGlyphPen(None)
    for c in upper + lower:
        for op, a in c: getattr(pen, op)(*a)
    font['glyf'][gname] = pen.glyph()
    for t in font['cmap'].tables: t.cmap = {RIT: gname}
    for n in list(font['name'].names):
        if n.nameID in (1, 16): font['name'].setName(family, n.nameID, n.platformID, n.platEncID, n.langID)
        elif n.nameID in (3, 4): font['name'].setName(family + ' ' + style, n.nameID, n.platformID, n.platEncID, n.langID)
        elif n.nameID == 6: font['name'].setName((family + '-' + style).replace(' ', ''), n.nameID, n.platformID, n.platEncID, n.langID)
    font.flavor = 'woff2'; font.save(os.path.join(root, 'fonts', out))
    print(out, os.path.getsize(os.path.join(root, 'fonts', out)), 'bytes')
make(os.path.join(root, 'fonts', 'BlackHanSans.woff2'), 'DonghyunRit-Display.woff2', 'Donghyun Rit Display', 'Regular', '릴', True)
make(sys.argv[1], 'DonghyunRit-Hand-Regular.woff2', 'Donghyun Rit Hand', 'Regular', '립')
make(sys.argv[2], 'DonghyunRit-Hand-Bold.woff2', 'Donghyun Rit Hand', 'Bold', '립')
