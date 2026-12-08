# 화면 모음 그림: python3 qa/sheet.py  (qa/shots/의 그림을 쓴다)
from PIL import Image, ImageDraw, ImageFont
D = 'qa/shots/'
F = lambda s: ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', s, index=1)
cells = [('60-ready.png', '첫 화면 (데스크톱 1280)'), ('61-pickS.png', '전장 고르기 (다섯 칸)'), ('62-pickW.png', '전투장비 고르기 (진주성)'),
         ('s1w1-2.png', '봉의산성 · K9 자주포'), ('s2w2-2.png', '진주성 · K2 흑표'), ('s3w3-1.png', '칠천량 · 대호김종서함'),
         ('s4w4-1.png', '남한산성 · 쌍령 · LAH-1 미르온'), ('s5w3-2.png', '강화도 갑곶 · 대호김종서함'), ('z-jinju.png', '확대: 진가사를 쓴 일본군과 조총수, 빨간 색연필 피'),
         ('z-gapgot.png', '확대: 꼭지 달린 투구의 청군'), ('43-fete.png', '다섯 전장을 지킨 뒤의 승리 카드와 꽃비'), ('55-land-full.png', '휴대폰 가로 전체 화면 (844×390)')]
cw, ch, pad, cap = 745, 419, 24, 44
W = pad + 3 * (cw + pad); H = 70 + 4 * (ch + cap + pad) + 10
sheet = Image.new('RGB', (W, H), '#f4ede0'); d = ImageDraw.Draw(sheet)
d.text((pad, 18), '동현맅 v0.01 화면 모음', font=F(30), fill='#201a14')
for i, (f, t) in enumerate(cells):
    im = Image.open(D + f).convert('RGB'); r = min(cw / im.width, ch / im.height); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    x = pad + (i % 3) * (cw + pad); y = 70 + (i // 3) * (ch + cap + pad)
    d.rectangle([x - 1, y - 1, x + cw, y + ch], fill='#e9e0cf', outline='#b9ad96')
    sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
    d.text((x, y + ch + 8), t, font=F(20), fill='#3a3128')
sheet.save('qa/donghyunret-sheet.png'); print(sheet.size)
