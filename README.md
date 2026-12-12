# prelaunch-guard (v3.0)

> `developed by buildwithzeke & zypher studio - developer group`

An open-source, production-ready **interactive CMD remediation agent (`prelaunch-guard`)**, **autonomous 30-point pre-launch diagnostic CLI**, and **one-command AI Agent Skill installer (`prelaunch-guard install-skill`)** built for developers, students, and young professionals to audit web projects before shipping to production.

Supports **Next.js (App & Pages Router), React/Vite, Astro, Vue/Nuxt, SvelteKit, Laravel/Blade, and static HTML/CSS/JS** with zero mandatory runtime dependencies and optional **Playwright** headless Chromium auditing.

---

## Prerequisites

- **Node.js v18 or higher** — Check your version by running `node -v` in your terminal. (Download from [nodejs.org](https://nodejs.org) if needed.)
- **Optional (for live browser checks):** Playwright + Chromium (`npm install -D playwright && npx playwright install chromium`). Without Playwright, the CLI still runs all static checks and clearly marks runtime checks as `WARN`.

---

## How to Install & Run `prelaunch-guard` in CMD

Choose whichever method fits your workflow:

### Option 1: Install Globally (Recommended — Run `prelaunch-guard` Anywhere in CMD)
Install once from npm (after publishing) or directly from GitHub so you can run `prelaunch-guard` from Command Prompt, PowerShell, or Terminal inside any web project:

```bash
# From npm registry (once published)
npm install -g prelaunch-guard

# Or directly from GitHub (works immediately without npmjs.org or git)
npm install -g https://github.com/itsZekiee/prelaunch-guard-agent/archive/refs/heads/master.tar.gz
```

Then open CMD inside any web project folder and run:

```bash
# Launch the interactive CMD remediation agent (default)
prelaunch-guard

# Or audit a GitHub repository directly by pasting its link!
prelaunch-guard https://github.com/owner/my-web-app

# Or point it to a specific local folder / live URL
prelaunch-guard --dir ./path/to/your-website --url http://localhost:3000

# Run a one-shot 30-point audit (no interactive prompt)
prelaunch-guard audit --dir .
prelaunch-guard audit --repo https://github.com/owner/my-web-app

# Install the AI Agent Skill (SKILL.md) for Claude Code, Cursor, Gemini, Antigravity, Codex, Copilot, or Windsurf
prelaunch-guard install-skill --agent all --global
```

> `prelaunch-guard` defaults to the interactive CMD remediation agent (and automatically switches to `audit` when you pass `--json`, `--report`, `--out`, `--baseline`, or `--fix`). The aliases `plwc` and `pre-launch-web-checker` are also installed and default to one-shot `audit`.

### Option 2: Run Instantly with `npx` (No Global Install Needed)
Open a terminal inside your web project folder and run:

```bash
npx prelaunch-guard --dir .
```

Or run a one-shot audit without interactive mode:

```bash
npx prelaunch-guard audit --dir ./path/to/your-website
```

### Option 3: Add to Your Web Project (`package.json`)
Install as a dev dependency in your project:

```bash
npm install -D prelaunch-guard
```

Add a script to your project's `package.json`:

```json
{
  "scripts": {
    "audit:prelaunch": "prelaunch-guard audit --dir .",
    "audit:live": "prelaunch-guard audit --dir . --url http://localhost:3000 --crawl 10 --report html --out prelaunch-report.html"
  }
}
```

Then run:

```bash
npm run audit:prelaunch
```

### Option 4: Clone & Install Locally from Source
If you cloned the repository from GitHub (or want to contribute / customize the agent):

```bash
# 1. Clone the repository
git clone https://github.com/itsZekiee/prelaunch-guard-agent.git
cd prelaunch-guard-agent

# 2. Install dev dependencies, build, and link `prelaunch-guard` globally in CMD
npm install
npm run install:global

# 3. Now run `prelaunch-guard` from any folder in CMD!
prelaunch-guard --dir ../my-web-project
```

To unlink later: `npm run uninstall:global`

---

## Step-by-Step Commands for Common Workflows

### 1. Launch the Interactive CMD Agent (Default)
Scans your project and walks you through failed checks in severity order (Blockers → High → Polish), with one-key auto-fix, re-audit, AI prompt copy, and direct CLI agent handoff:

```bash
# Inside your web project folder
prelaunch-guard

# Or with a live dev/staging server URL
prelaunch-guard --dir ./my-web-app --url https://staging.example.com

# Generate a ready-to-paste AI Agent prompt (pipe to clipboard on Windows: | clip)
prelaunch-guard --dir ./my-web-app --prompt

# Hand off directly to an installed CLI coding agent (claude, gemini, codex, agy)
prelaunch-guard --dir ./my-web-app --handoff claude
```

### 2. Basic One-Shot Static Audit (Fastest — No Dev Server Needed)
Scans your source files, configs, SEO tags, secrets, images, forms, and production hygiene:

```bash
prelaunch-guard audit --dir ./my-web-app
```

### 3. Full Live Runtime Audit + Multi-Page Crawl (Playwright)
Checks real LCP load speed (`<= 2.5s`), computed WCAG 2.1 AA color contrast, mobile horizontal overflow (`375x812`), live broken links, console/network errors, and HTTP security headers:

```bash
# Step 1: Install Playwright once (if not installed yet)
npm install -D playwright
npx playwright install chromium

# Step 2: Start your local dev server in another terminal (e.g., npm run dev)

# Step 3: Run the full live audit & crawl up to 10 routes
prelaunch-guard audit --dir ./my-web-app --url http://localhost:3000 --crawl 10
```

### 4. Safe Auto-Scaffolding (`--fix`)
Automatically creates missing **non-design** boilerplate (`robots.txt`, starter `sitemap.xml`, `<meta name="viewport">` in static HTML, and `.env` entries in `.gitignore`). Never touches visual design files:

```bash
prelaunch-guard --dir ./my-web-app --fix
```

### 5. Generate a Shareable HTML Report (`--report html`)
Creates a clean, self-contained black-and-white HTML audit report with a **0–100 Launch Readiness Score**, status filters, and embedded Playwright screenshots:

```bash
prelaunch-guard --dir ./my-web-app --report html --out prelaunch-report.html
```

Then double-click `prelaunch-report.html` (or open it in your browser) to view and share with your team or client.

### 6. Machine-Readable JSON & Baseline Diffing (CI/CD)
Save a baseline report today, then fail CI **only** if a PR introduces **new** regressions:

```bash
# Save your current baseline
prelaunch-guard --dir ./my-web-app --json > baseline.json

# Later, compare against the baseline (exits with code 1 only on NEW failures)
prelaunch-guard --dir ./my-web-app --baseline ./baseline.json
```

### 7. One-Command AI Agent Skill Installer (`prelaunch-guard install-skill`)
Automatically install `SKILL.md` + `references/` into your coding agent's skill directory — no manual folder copying:

```bash
# Auto-detect installed agents in the current project (or install to .agents, .claude, .cursor)
prelaunch-guard install-skill --dir ./my-web-app

# Install globally for ALL supported agents (antigravity, claude, cursor, gemini, codex, copilot, windsurf)
prelaunch-guard install-skill --agent all --global

# Install for a specific agent
prelaunch-guard install-skill --agent claude --global
```

### 8. Check Help & Version
```bash
prelaunch-guard --help
prelaunch-guard --version
```

---

## CLI Commands & Options Reference

| Command | Description |
|---------|-------------|
| `agent` *(default for `prelaunch-guard`)* | Launch interactive CMD remediation walkthrough, generate AI prompt (`--prompt`), or hand off to a local CLI agent (`--handoff`) |
| `audit` *(default for `plwc`)* | Run the one-shot 30-point pre-launch audit |
| `install-skill` | Install bundled `SKILL.md` + `references/` into coding agent skill directories |

| Flag | Alias | Description | Default |
|------|-------|-------------|---------|
| `--dir <path\|repo>` | `-d` | Target web project directory or GitHub repo URL | Current directory |
| `--repo <url>` | `-r` | GitHub/Git repository URL to shallow-clone and audit (supports `/tree/<branch>`) | |
| `--url <url>` | `-u` | Live URL for Playwright & HTTP runtime audit | _(static only)_ |
| `--crawl [maxPages]` | | Crawl `sitemap.xml` / same-origin links | `10` |
| `--config <path>` | `-c` | Path to `.prelaunchrc.json` | Auto-discovered in `--dir` |
| `--fix` | | Safely scaffold missing non-design boilerplate | `false` |
| `--report <format>` | | `terminal` \| `json` \| `html` | `terminal` |
| `--out <path>` | `-o` | Output file path for `--report html` | `prelaunch-report.html` |
| `--baseline <path>` | | Compare against previous JSON report (fail only on new regressions) | |
| `--json` | | Shortcut for `--report json` (outputs valid JSON to `stdout`) | `false` |
| `--timeout <ms>` | | Playwright & HTTP timeout | `15000` |
| `--agent <target>` | | Target agent for `install-skill` (`all`, `antigravity`, `claude`, `cursor`, `gemini`, `codex`, `copilot`, `windsurf`) | Auto-detect |
| `--global` | `-g` | Install agent skill globally in user home directory | `false` |
| `--prompt` | | Output a copy-paste AI remediation prompt (`agent` command) | `false` |
| `--handoff <cli>` | | Launch local CLI agent directly (`claude`, `gemini`, `codex`, `agy`) | |
| `--version` | `-v` | Show CLI version | |
| `--help` | `-h` | Show help message | |

---

## What It Checks (Core 20 + 10 Extended v3.0 Checks)

### Core 20-Point Checklist
1. **Privacy policy page** — Data Privacy Act compliance route/page.
2. **Terms page** — Terms of Service / Terms & Conditions route/page.
3. **API keys off the front end** — Detects hardcoded secrets (`sk_live_`, `AIza`, `AKIA`, `ghp_`, PEM blocks) and sensitive `NEXT_PUBLIC_`/`VITE_`/`REACT_APP_` env vars with exact file paths and line numbers.
4. **Force HTTPS** — Checks `vercel.json`, `netlify.toml`, `next.config.*`, `.htaccess`, `nginx.conf`, middleware, and live HTTPS/HSTS headers.
5. **Cookie banner** *(design)* — Flags tracking/ad scripts (`gtag`, GTM, `fbq`, `adsbygoogle`, Clarity, Hotjar) missing a consent banner; passes automatically if no trackers exist.
6. **Meta title & description** — Verifies `<title>` and `<meta name="description">` or framework metadata exports.
7. **Social preview image** — Verifies `og:image`, `twitter:image`, or `opengraph-image.*`.
8. **Favicon** — Verifies `favicon.ico`, `icon.svg`/`png`, or `<link rel="icon">`.
9. **Sitemap & `robots.txt`** — Verifies both sitemap and robots files/generators exist.
10. **Alt text on images** — Flags `<img>` and `<Image>` tags missing `alt` attributes.
11. **Compress images** — Flags raster images exceeding `250 KB` (customizable via `.prelaunchrc.json`).
12. **Load speed (LCP <= 2.5s)** — Measures real Largest Contentful Paint via `PerformanceObserver` in Chromium.
13. **Color contrast (Autonomous WCAG AA)** *(design)* — Computes WCAG 2.1 contrast (`>= 4.5:1` normal, `>= 3.0:1` large text) in Chromium with static low-contrast fallback.
14. **Test on mobile** *(design)* — Verifies `<meta name="viewport">` and checks `375x812` horizontal overflow.
15. **Custom 404 page** *(design)* — Verifies a custom `404` / `not-found` page with a clear link/button back to `/`.
16. **Broken links** — Flags placeholder/dead `href`s statically and verifies live HTTP `< 400`.
17. **Form validation** — Verifies both client-side and server-side validation when `<form>` exists.
18. **Spam protection** — Verifies honeypot, Cloudflare Turnstile, reCAPTCHA, hCaptcha, or server rate limiting when `<form>` exists.
19. **Analytics** — Verifies GA4, Plausible, Umami, PostHog, Vercel Analytics, Clarity, etc.
20. **One clear CTA per page** *(design)* — Verifies pages contain a clear primary call-to-action.

### Extended v3.0 Production Checks
21. **Multi-page crawl audit (`--crawl`)** — Route discovery via `sitemap.xml` / same-origin links with per-page duplicate metadata, contrast, mobile overflow, and CTA checks.
22. **Runtime console & network errors** — Captures `pageerror`, `console.error`, and failed `4xx/5xx` asset/API requests.
23. **Security headers audit** — Audits `Content-Security-Policy`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Strict-Transport-Security`.
24. **Production hygiene** — Flags leftover `debugger` statements, excessive `console.log` calls, missing `.env` / `.env.local` in `.gitignore`, and runs an optional non-blocking `npm audit --audit-level=high`.
25. **Core Web Vitals (CLS, INP & TTFB)** — Measures Cumulative Layout Shift (`<= 0.1`), Interaction to Next Paint (`<= 200ms`), and Time to First Byte (`<= 800ms`) in Chromium (with live TTFB fallback without Playwright).
26. **Asset compression & caching headers** — Audits `Content-Encoding` (`br`/`gzip`/`zstd`) and `Cache-Control` (`max-age` / `immutable`) across the HTML document and same-origin JS/CSS/image/font assets.
27. **Canonical URLs & accidental `noindex` guard** — Blocks launch if staging `noindex` meta tags, `X-Robots-Tag: noindex`, or blanket `User-agent: *` + `Disallow: /` exist, and validates absolute `<link rel="canonical">` tags.
28. **Cookie security flags** — Inspects live `Set-Cookie` headers and static cookie code for missing `HttpOnly` (on session/auth cookies), `Secure`, and `SameSite` attributes.
29. **Mixed content & exposed sensitive files** — Detects insecure `http://` subresources on HTTPS pages/source, sensitive files inside `public/`/`static/`, and probes live origins with content-signature checks for `/.env`, `/.git/config`, `/.git/HEAD`, `/phpinfo.php`, `/backup.sql`, and `/wp-config.php.bak`.
30. **TLS/SSL & domain redirect sanity** — Inspects TLS certificate validity, expiry countdown (`< 14` days threshold), minimum TLS 1.2 protocol, HTTP→HTTPS 301/308 upgrade, redirect loops/excessive hops, and `www`/apex canonical redirect consistency.

---

## Optional Configuration (`.prelaunchrc.json`)

Create a `.prelaunchrc.json` file in your project root (or pass `--config <path>`) to customize thresholds or waive checks with reasons:

```json
{
  "maxImageSizeKb": 250,
  "lcpThresholdMs": 2500,
  "clsThreshold": 0.1,
  "inpThresholdMs": 200,
  "ttfbThresholdMs": 800,
  "tlsMinDaysRemaining": 14,
  "maxCrawlPages": 10,
  "ignoreChecks": [
    "cookie-banner",
    { "check": "analytics", "reason": "Internal dashboard — no external analytics" }
  ],
  "ignorePaths": ["legacy/**", "scripts/tmp"]
}
```

---

## Using the AI Agent Skill (`skill/SKILL.md`)

You can plug this tool directly into **Claude Code, Cursor, Gemini, Antigravity, Codex, GitHub Copilot, or Windsurf** so your AI coding assistant runs the 30-point audit, auto-detects your framework, fixes issues one by one in severity order (Blockers → High → Polish), and asks for your approval before any visual/design change.

Install it with one command from your terminal:
```bash
prelaunch-guard install-skill --agent all --global
```
(Or project-local inside your repo: `prelaunch-guard install-skill --dir .`, or via `npx prelaunch-guard install-skill --agent all --global`)

Then prompt your agent:
> *"Run the pre-launch-web-checker skill on this project and help me fix the failed checks."*

---

## CI/CD & Automation Integrations

- **GitHub Actions (PR Comments + HTML Artifacts):** Copy [`integrations/github-action.yml`](./integrations/github-action.yml) to `.github/workflows/pre-launch-audit.yml` in your repository.
- **n8n Alert Router (Discord / Slack / Email):** Import [`integrations/n8n-workflow.json`](./integrations/n8n-workflow.json) into n8n and POST the CLI `--json` output to the webhook.

---

## Contributing, Development & Testing

Contributions from developers and young professionals are welcome!

```bash
npm install
npm run build
npm test
```

## License

MIT — `developed by buildwithzeke & zypher studio - developer group`
