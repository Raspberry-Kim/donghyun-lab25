// node qa/glyph.cjs [file://…/index.html] -- 게임 화면에 쓰는 한글이 모두 손글씨(Gaegu)로 나오는지 본다
// 같은 글자를 손글씨와 그 뒤 글꼴로 따로 그려 점이 같으면, 손글씨에 없는 글자다.
const fs = require('fs'), path = require('path');
const { chromium } = require('/home/user/node_modules/playwright');
(async () => {
  const root = path.join(__dirname, '..'), url = process.argv[2] || 'file://' + path.join(root, 'index.html');
  const chars = [...new Set(['level.js', 'game.js', 'render.js', 'app.js', 'sketch.js'].map(n => fs.readFileSync(path.join(root, 'src', n), 'utf8')).join(''))].filter(c => c >= '가' && c <= '힣');
  const b = await chromium.launch(), p = await b.newPage();
  await p.goto(url); await p.waitForSelector('body.ready', { timeout: 30000 });
  const bad = await p.evaluate(async (chars) => {
    await document.fonts.load("700 30px Gaegu", chars.join('')); await document.fonts.load("400 30px Gaegu", chars.join(''));
    const c = document.createElement('canvas'); c.width = 48; c.height = 48; const x = c.getContext('2d', { willReadFrequently: true });
    const dots = (font, ch) => { x.clearRect(0, 0, 48, 48); x.font = font; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(ch, 24, 24); return x.getImageData(0, 0, 48, 48).data.join(','); };
    const rest = "'Nanum Pen Script', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif", out = [];
    for (const w of [400, 700]) for (const ch of chars) if (dots(w + ' 30px Gaegu, ' + rest, ch) === dots(w + ' 30px ' + rest, ch)) out.push(ch + w);
    return out;
  }, chars);
  console.log((bad.length ? 'BAD ' : 'OK  ') + '한글 ' + chars.length + '자 · 손글씨로 나오지 않는 글자 ' + bad.length + (bad.length ? ' : ' + bad.join(' ') : ''));
  await b.close(); process.exit(bad.length ? 1 : 0);
})();
