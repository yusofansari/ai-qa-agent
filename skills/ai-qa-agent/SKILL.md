---
name: ai-qa-agent
description: An autonomous AI QA agent that drives any web-app dashboard for you with Puppeteer — it logs in, walks every page, captures screenshots, and then does one of three jobs. (1) QA/bug-hunt your own product and report defects, (2) explore a competitor's product and return a structured teardown/feedback, or (3) auto-generate a user manual/guide. Trigger when the user says "test this dashboard", "find bugs in my product", "do a teardown of <competitor>", "make a user manual for this app", "این داشبورد رو تست کن", "باگ‌های پروداکتم رو پیدا کن", or invokes the skill.
---

# AI QA Agent — autonomous dashboard explorer & tester

You (Claude) act as a hands-on assistant that logs into a web-app dashboard and
drives it like a real user — **adaptively, with no per-site hardcoding**. The
bundled scripts are generic browser tools; you decide where to click, what to
check, and what to report.

## Pick a mode (ask if unclear)
1. **Bug hunt / QA** — test *your own* product. Walk every flow, try inputs/edge
   cases, and report defects (broken buttons, console errors, dead links, layout
   breaks, confusing states) with screenshots + repro steps.
2. **Competitor teardown** — explore a *competitor's* product and return
   structured feedback: features, UX flows, pricing, onboarding, strengths/gaps,
   and screenshots. (Only where you're authorized to sign up / log in.)
3. **User manual** — produce a polished guide: a Markdown manual + a
   self-contained interactive HTML micro-site + optional `llms.txt`.

All three share the same engine: **log in once → crawl adaptively → capture →
analyze → produce the mode's output.**

## Bundled tools (in `scripts/`)
- **`browse.js`** `<URL> <TAG> [WAIT_MS]` — the workhorse. Opens a URL with the
  persistent login profile, dismisses cookie/onboarding modals, screenshots to
  `shots/<TAG>.png`, and prints the page's links / buttons / inputs / visible
  text so you can decide the next move.
- **`login.js`** — heuristic email+password login that persists the session into
  the profile. Reads `LOGIN_URL`, `EMAIL`, `PASSWORD` (+ optional `PRE_STEPS`)
  from env.
- **`blur-region.js`** `<img> <preview|blur> x,y,w,h ...` — hide credits/emails/
  API keys in a screenshot before it goes public.

All scripts honor `PROFILE_DIR` (persistent Chromium profile, default `./.profile`)
and `SHOTS_DIR` (default `./shots`). Because the profile is persistent, **you log
in once** and every later `browse.js` call is already authenticated.

`reference/example-manual.html` is a real, finished guide — use it as the template
for **user-manual** mode (match its layout/CSS; swap brand, color, links, content).

---

## Workflow

### 0. Gather inputs
Ask only for what's missing: the **mode** (above), the **dashboard URL**, **how to
log in** (creds for `.env`, or the user logs in once themselves — see 2b), and for
manual mode the **product name / accent color**. For competitor mode, confirm the
user is authorized to access that account.

### 1. Set up (once per target)
Work in a fresh directory for this target (NOT inside the skill folder):
```bash
cp -r "$CLAUDE_PLUGIN_ROOT/skills/ai-qa-agent/scripts" ./scripts
cp "$CLAUDE_PLUGIN_ROOT/skills/ai-qa-agent/package.json" . && npm install
```
Create `.env` (never commit it):
```
LOGIN_URL=https://app.example.com/login
EMAIL=user@example.com
PASSWORD=••••••
PROFILE_DIR=./.profile
SHOTS_DIR=./shots
```
Load it before running scripts: `set -a && source .env && set +a`.

### 2. Log in (establish the session in the profile)
**2a. Heuristic:** `node scripts/login.js`. Read `shots/login-after.png` and the
printed FINAL URL. If it landed on an authenticated page, you're done.

**2b. When heuristic login fails** (account-menu-first flows, "Log in with Email"
steps, OAuth, captcha, 2FA):
- If the form is behind clicks: `PRE_STEPS='["Login","Log in with Email"]' node scripts/login.js`.
- Still stuck → **adapt**: `browse.js` the login page to read its real buttons/
  inputs, then write a tiny one-off Puppeteer snippet (same `userDataDir`) with the
  exact clicks/selectors this site needs.
- Un-scriptable auth (captcha/2FA/SSO) → ask the user to log in once **headed**
  (`headless:false`) with the same `PROFILE_DIR`; the saved cookie makes later
  headless runs authenticated.

### 3. Explore the whole product adaptively
Do **not** hardcode a page list:
1. `node scripts/browse.js "<home>" home` → read the printed LINKS/BUTTONS/TEXT.
2. Build an inventory of every meaningful destination: sections, each tool/feature,
   settings, billing/plans, API/docs, onboarding.
3. For each, run `browse.js <url> <tag>` with a descriptive tag (raise `WAIT_MS`
   for slow SPAs). For menus/popovers/modals with no URL, write a small snippet
   that opens them, then screenshots.
4. Keep going until every section a real user hits is covered. Note what each page
   does, its inputs, and its primary actions.

### 4. Produce the mode's output
- **Bug hunt:** while crawling, actively try edge cases and watch for console
  errors (`page.on('console'|'pageerror')`), 4xx/5xx, broken links, empty/error
  states, and layout breaks at mobile+desktop viewports. Deliver a **bug report**:
  each issue with severity, page/URL, repro steps, and a screenshot. End with a
  prioritized summary.
- **Competitor teardown:** deliver a structured **teardown**: feature map, key
  flows (with screenshots), pricing/plans, onboarding, UX strengths & gaps, and
  takeaways relevant to the user's own product.
- **User manual:** blur sensitive regions (`blur-region.js`), copy chosen shots
  into `manual/assets/`, write `AI-<Site>-User-Manual.md` (getting started → each
  section/tool as "what it is / when to use / step-by-step" → plans → API → FAQ),
  and generate `manual/index.html` modeled on `reference/example-manual.html`
  (swap brand name / accent `--acc` / links / `TOOLS` data / images). Optionally
  emit `llms.txt` + `llms-user-manual.txt`.

### 5. Deliver
Summarize what you covered and flag anything you couldn't reach (paywalled,
2FA-only, empty states). For manuals, open `manual/index.html`; for reports, give
the ranked list. If they want it hosted/shared, hand off to their publishing flow.

---

## Rules & guardrails
- **Never commit or print credentials.** They live only in `.env` / the local
  `.profile`; both are git-ignored.
- **Only drive products the user owns or is authorized to access.** This logs into
  a real account. For competitor mode, the user must have legitimate access.
- Prefer `headless:'new'`; only go headed for interactive/2FA login.
- If a run stalls, re-run `browse.js` with a larger `WAIT_MS` before assuming failure.
- Keep any HTML output a single self-contained file (inline CSS/JS).
