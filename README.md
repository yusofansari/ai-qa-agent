# ai-qa-agent

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE) &nbsp; **100% free & open-source**

**An autonomous AI QA agent that tests any web-app dashboard for you.** Point it at a dashboard, give it a login, and it drives the product like a real user — logging in, walking every page, and capturing screenshots — then does the job you ask for:

- 🐞 **Bug hunt / QA your own product** — walk every flow, catch console errors, broken buttons, dead links, and layout breaks, and get a bug report with repro steps + screenshots.
- 🔍 **Tear down a competitor's product** — explore their app and get a structured teardown: features, UX flows, pricing, onboarding, strengths & gaps.
- 📖 **Auto-generate a user manual** — a Markdown guide + a self-contained interactive HTML micro-site (+ optional `llms.txt`).

Built as a **Claude Code plugin**. There's **no per-site hardcoding** — the AI decides where to click and what to check, so it works on any dashboard.

---

## Install (as a Claude Code plugin)

```
/plugin marketplace add yusofansari/ai-qa-agent
/plugin install ai-qa-agent@yusof-tools
```

Then just ask, for example:
- *“test this dashboard and find bugs: https://app.mysite.com”*
- *“do a teardown of this competitor: https://app.competitor.com”*
- *“make a user manual for this app”*

### Alternative: copy the skill only (no plugin)

```bash
cp -r skills/ai-qa-agent ~/.claude/skills/ai-qa-agent
```

---

## How it works

The agent runs three generic Puppeteer tools and drives them adaptively — it never follows a hardcoded page list:

| Tool | What it does |
|------|--------------|
| `browse.js` | Opens a URL with a **persistent login profile**, dismisses cookie/onboarding modals, screenshots the page, and dumps its links / buttons / inputs / text so the AI can pick the next move. |
| `login.js` | Heuristic email + password login that saves the session into the profile — **log in once**, every later run is authenticated. Adapts to account-menu / OAuth / 2FA flows. |
| `blur-region.js` | Blurs sensitive regions (credit balances, emails, API keys) in a screenshot before it's shared. |

The persistent browser profile is the trick: one login, then the AI crawls the whole product authenticated, and turns what it finds into a bug report, a competitor teardown, or a polished manual.

## What it needs

- Node.js (the skill runs `npm install` for Puppeteer on first use).
- A product **you own or are authorized to access** — it logs into a real account.
- Login credentials in a local `.env` (see `.env.example`), or log in once yourself in a headed session.

## Privacy & safety

- Credentials live **only** in your local `.env` and the browser `.profile` — both are git-ignored and never committed or printed.
- Screenshots can be sanitized with `blur-region.js` before publishing.
- Only use it on products you own or have permission to test.

## What's inside

```
.claude-plugin/            # plugin + marketplace manifest
skills/ai-qa-agent/
├── SKILL.md               # the workflow the AI follows (3 modes)
├── package.json           # puppeteer dependency
├── scripts/
│   ├── browse.js          # authenticated page crawler + inspector
│   ├── login.js           # heuristic login → persistent profile
│   └── blur-region.js     # blur sensitive regions in screenshots
└── reference/
    └── example-manual.html # a real finished guide, used as the manual template
```

## Author

**Yusof Ansari-Renani** — [saveyourclicks.com](https://saveyourclicks.com) · [LinkedIn](https://linkedin.com/in/yusof-ansari-renani-325319222) · [Telegram](https://t.me/yusofansari)

## License

MIT — see [LICENSE](LICENSE).

---

*Keywords: ai qa agent, ai testing agent, autonomous testing, ai agent, puppeteer, web app testing, dashboard testing, competitor teardown, product qa, bug finder, user manual generator, claude code plugin, browser automation agent.*
