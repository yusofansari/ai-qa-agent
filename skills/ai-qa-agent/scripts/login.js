// Generic email/password login that persists the session into a Chromium
// profile, so every later `browse.js` call is already authenticated.
//
// This is a HEURISTIC login that works for standard email+password forms
// (it auto-finds the email field, the password field, and the submit button).
// Many dashboards hide the form behind an "account menu" or a "Log in with
// Email" step first — for those, the skill drives login adaptively instead
// (see SKILL.md → "When heuristic login fails"). You rarely need to edit this
// file; you adapt around it.
//
// Usage:  node login.js
// Env (required):
//   LOGIN_URL   page that shows (or leads to) the login form
//   EMAIL       account email / username
//   PASSWORD    account password
// Env (optional):
//   PROFILE_DIR persistent Chromium user-data dir (default ./.profile)
//   SHOTS_DIR   screenshot dir (default ./shots)
//   PRE_STEPS   JSON array of text labels to click before the form appears,
//               e.g. '["Login","Log in with Email"]'
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const { LOGIN_URL, EMAIL, PASSWORD } = process.env;
const PROFILE_DIR = process.env.PROFILE_DIR || path.resolve('./.profile');
const SHOTS_DIR = process.env.SHOTS_DIR || path.resolve('./shots');
const PRE_STEPS = JSON.parse(process.env.PRE_STEPS || '[]');
if (!LOGIN_URL || !EMAIL || !PASSWORD) { console.error('set LOGIN_URL, EMAIL, PASSWORD env vars'); process.exit(1); }
fs.mkdirSync(SHOTS_DIR, { recursive: true });

// click an element whose OWN text equals `text` (case-insensitive), wide enough to be a control
const clickText = (page, text) => page.evaluate((text) => {
  const els = [...document.querySelectorAll('button,[role=menuitem],[role=button],a,div,span')];
  const el = els.find(e => {
    const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    return own.toLowerCase() === text.toLowerCase() && e.getBoundingClientRect().width > 40;
  });
  if (el) { el.click(); return true; } return false;
}, text);

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new', userDataDir: PROFILE_DIR,
    args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--window-size=1440,900'],
  });
  const page = await browser.newPage(); await page.setViewport({ width: 1440, height: 900 });
  await page.goto(LOGIN_URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(3000);
  await clickText(page, 'Accept all').catch(()=>{}); await sleep(800);

  for (const label of PRE_STEPS) { const ok = await clickText(page, label); console.log('pre-step', label, ok ? 'clicked' : 'not found'); await sleep(2500); }

  await page.screenshot({ path: path.join(SHOTS_DIR, 'login-form.png'), fullPage: true });

  // find + fill the email and password fields heuristically
  const fill = async (val, kind) => {
    const sel = await page.evaluate((kind) => {
      const ins = [...document.querySelectorAll('input')];
      const match = ins.find(i => {
        const hay = `${i.type} ${i.name} ${i.id} ${i.placeholder} ${i.getAttribute('autocomplete')||''}`.toLowerCase();
        return kind === 'email'
          ? (i.type === 'email' || /email|user|login/.test(hay))
          : (i.type === 'password' || /pass/.test(hay));
      });
      if (!match) return null;
      match.setAttribute('data-manual-target', kind);
      return `input[data-manual-target=${kind}]`;
    }, kind);
    if (!sel) { console.log('!! could not find', kind, 'field — adaptive login needed'); return false; }
    const el = await page.$(sel); await el.click({ clickCount: 3 }); await sleep(150);
    await page.keyboard.type(val, { delay: 25 }); await sleep(250); return true;
  };
  const okE = await fill(EMAIL, 'email');
  const okP = await fill(PASSWORD, 'password');
  await page.screenshot({ path: path.join(SHOTS_DIR, 'login-filled.png'), fullPage: true });

  if (okE && okP) {
    for (const t of ['Log in','Login','Sign in','Sign In','Continue','Submit']) {
      if (await clickText(page, t)) { console.log('submit:', t); break; }
    }
    await sleep(7000);
  }
  await page.screenshot({ path: path.join(SHOTS_DIR, 'login-after.png'), fullPage: true });
  console.log('FINAL URL:', page.url());
  console.log('BODY:', (await page.evaluate(() => document.body.innerText)).slice(0, 600));
  await browser.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
