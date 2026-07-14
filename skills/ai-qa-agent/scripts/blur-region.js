// Blur (or preview) rectangular regions of a PNG via a Chromium canvas — used
// to hide credits balances, emails, API keys, or personal data in screenshots
// before they go into a public manual.
// Usage: node blur-region.js <img.png> <preview|blur> x,y,w,h [x,y,w,h ...]
//   preview  paints translucent red boxes so you can check the coords first
//   blur     permanently blurs those regions in place (overwrites the file)
const puppeteer = require('puppeteer');
const fs = require('fs');
const imgPath = process.argv[2];
const mode = process.argv[3];
const regions = process.argv.slice(4).map(s => { const [x, y, w, h] = s.split(',').map(Number); return { x, y, w, h }; });
if (!imgPath || !mode || !regions.length) { console.error('usage: node blur-region.js <img> <preview|blur> x,y,w,h ...'); process.exit(1); }
(async () => {
  const b = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox','--disable-setuid-sandbox','--disable-gpu','--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.goto('about:blank');
  const srcDataUrl = 'data:image/png;base64,' + fs.readFileSync(imgPath).toString('base64');
  const dataUrl = await p.evaluate(async (imgUrl, regions, mode) => {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = imgUrl; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    for (const r of regions) {
      if (mode === 'preview') { ctx.fillStyle = 'rgba(255,0,0,.5)'; ctx.fillRect(r.x, r.y, r.w, r.h); }
      else {
        const pad = 22;
        const off = document.createElement('canvas'); off.width = r.w + pad * 2; off.height = r.h + pad * 2;
        const octx = off.getContext('2d'); octx.filter = 'blur(9px)';
        octx.drawImage(img, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, 0, 0, r.w + pad * 2, r.h + pad * 2);
        ctx.drawImage(off, pad, pad, r.w, r.h, r.x, r.y, r.w, r.h);
      }
    }
    return c.toDataURL('image/png');
  }, srcDataUrl, regions, mode);
  const out = mode === 'preview' ? imgPath.replace(/\.png$/, '.preview.png') : imgPath;
  fs.writeFileSync(out, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log('wrote', out, 'regions:', JSON.stringify(regions));
  await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
