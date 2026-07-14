// Generic authenticated page inspector — the workhorse of the skill.
// Opens a URL using a PERSISTENT browser profile (so a prior login is reused),
// dismisses cookie/onboarding modals, takes a full-page screenshot, and dumps
// the page's links / buttons / inputs / visible text so the model can decide
// where to go next.
//
// Usage:  node browse.js <URL> <TAG> [WAIT_MS]
//   URL      page to open
//   TAG      basename for the screenshot -> ./shots/<TAG>.png
//   WAIT_MS  ms to wait after load for SPA content (default 7000)
//
// Env:
//   PROFILE_DIR  persistent Chromium user-data dir (default ./.profile)
//   SHOTS_DIR    screenshot output dir (default ./shots)
//   VIEWPORT     "WxH" (default 1440x900)
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const URL = process.argv[2];
const TAG = process.argv[3] || 'page';
const WAIT = parseInt(process.argv[4] || '7000', 10);
const PROFILE_DIR = process.env.PROFILE_DIR || path.resolve('./.profile');
const SHOTS_DIR = process.env.SHOTS_DIR || path.resolve('./shots');
const [VW, VH] = (process.env.VIEWPORT || '1440x900').split('x').map(Number);

if (!URL) { console.error('usage: node browse.js <URL> <TAG> [WAIT_MS]'); process.exit(1); }
fs.mkdirSync(SHOTS_DIR, { recursive: true });

(async () => {
  const b = await puppeteer.launch({
    headless: 'new', userDataDir: PROFILE_DIR,
    args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu',`--window-size=${VW},${VH}`],
  });
  const p = await b.newPage(); await p.setViewport({ width: VW, height: VH });
  await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 }).catch(e => console.log('goto warn:', e.message));
  await sleep(WAIT);

  // best-effort dismissal of cookie banners + onboarding/role modals
  await p.evaluate(() => {
    const els = [...document.querySelectorAll('button,[role=button]')];
    const acc = els.find(e => /^(accept all|accept|got it|agree)$/i.test((e.innerText||'').trim()));
    if (acc) acc.click();
  });
  await sleep(500);
  await p.keyboard.press('Escape').catch(()=>{});
  await p.evaluate(() => {
    const x = [...document.querySelectorAll('button,[role=button],[aria-label]')].find(e =>
      /^(close|×|✕|skip|dismiss)$/i.test((e.getAttribute('aria-label')||e.innerText||'').trim()));
    if (x) x.click();
  });
  await sleep(1000);

  await p.screenshot({ path: path.join(SHOTS_DIR, `${TAG}.png`), fullPage: true });

  const data = await p.evaluate(() => {
    const txt = el => (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().slice(0, 70);
    const links = [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))].filter(Boolean);
    const buttons = [...new Set([...document.querySelectorAll('button,[role=button],input[type=submit]')].map(txt))].filter(Boolean).slice(0, 80);
    const inputs = [...document.querySelectorAll('input,textarea,select')].map(el => ({
      tag: el.tagName.toLowerCase(), type: el.type, name: el.name, id: el.id,
      placeholder: el.placeholder, ariaLabel: el.getAttribute('aria-label'),
    }));
    return { url: location.href, title: document.title, links, buttons, inputs, text: document.body.innerText };
  });
  console.log('URL:', data.url);
  console.log('TITLE:', data.title);
  console.log('SHOT:', path.join(SHOTS_DIR, `${TAG}.png`));
  console.log('LINKS:', JSON.stringify(data.links));
  console.log('BUTTONS:', JSON.stringify(data.buttons));
  console.log('INPUTS:', JSON.stringify(data.inputs));
  console.log('TEXT:\n' + data.text.slice(0, 3000));
  await b.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
