// Renders the six Hebrew titles as transparent 1920x1080 PNGs.
// Usage: node titles.js Heebo.ttf OUTDIR
const { chromium } = require('playwright');
const fs = require('fs');

const [fontPath, out] = process.argv.slice(2);
const LINES = [
  'כאן לא משננים. כאן חושבים בידיים.',
  'מהסקיצה – לאב-טיפוס מחומר.',
  'חושבים ומעצבים בתלת-ממד.',
  'מהמסך – אל העולם האמיתי.',
  'חוקרים, מתמידים – ומדליקים את הרעיון.',
];
const END = ['מגמת אומנות ועיצוב', 'הכלים של המחר, בידיים שלכם.'];

(async () => {
  const font = fs.readFileSync(fontPath).toString('base64');
  const css = `
    @font-face{font-family:H;src:url(data:font/ttf;base64,${font});font-weight:100 900}
    html,body{margin:0;width:1920px;height:1080px;background:transparent}
    body{direction:rtl;font-family:H;color:#fff;text-align:center;position:relative}
    .scrim{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(transparent,rgba(18,12,6,.55))}
    .t{position:absolute;left:0;right:0;text-shadow:0 2px 4px rgba(0,0,0,.55),0 4px 22px rgba(0,0,0,.45)}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const shot = async (body, name) => {
    await page.setContent(`<!DOCTYPE html><style>${css}</style>${body}`);
    await page.evaluate(async () => { await document.fonts.load('600 60px H', 'אב'); await document.fonts.ready; });
    if (!(await page.evaluate(() => [...document.fonts].some(f => f.status === 'loaded'))))
      throw new Error('Heebo did not load');
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: true });
  };
  for (let i = 0; i < LINES.length; i++) {
    await shot(`<div class="scrim" style="height:330px"></div>
      <div class="t" style="bottom:112px;font-size:66px;font-weight:600">${LINES[i]}</div>`, `t${i + 1}`);
  }
  await shot(`<div class="scrim" style="height:520px"></div>
    <div class="t" style="bottom:128px">
      <div style="font-size:108px;font-weight:800;line-height:1.15">${END[0]}</div>
      <div style="width:120px;height:5px;background:#f2a541;margin:18px auto 20px;border-radius:3px"></div>
      <div style="font-size:58px;font-weight:500">${END[1]}</div>
    </div>`, 't6');
  await browser.close();
})();
