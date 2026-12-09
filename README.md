# pre-launch-web-checker (v2.0)

> `developed by buildwithzeke & zypher studio - developer group`

An open-source, production-ready **autonomous pre-launch diagnostic CLI** and **AI Agent Skill (`SKILL.md`)** built for developers, students, and young professionals to audit web projects before shipping to production.

Supports **Next.js (App & Pages Router), React/Vite, Astro, Vue/Nuxt, SvelteKit, Laravel/Blade, and static HTML/CSS/JS** with zero mandatory runtime dependencies and optional **Playwright** headless Chromium auditing.

---

## Prerequisites

- **Node.js v18 or higher** — Check your version by running `node -v` in your terminal. (Download from [nodejs.org](https://nodejs.org) if needed.)
- **Optional (for live browser checks):** Playwright + Chromium (`npm install -D playwright && npx playwright install chromium`). Without Playwright, the CLI still runs all static checks and clearly marks runtime checks as `WARN`.

---

## How to Access & Run the Script

Choose whichever method fits your workflow:

### Option 1: Run Instantly with `npx` (Recommended — No Setup Required)
Open a terminal inside your web project folder and run:

```bash
npx pre-launch-web-checker --dir .
```

Or point it to any folder on your machine:

```bash
npx pre-launch-web-checker --dir ./path/to/your-website
```

### Option 2: Install Globally (Use Anywhere on Your Computer)
Install once so you can run `pre-launch-web-checker` from any project directory:

```bash
npm install -g pre-launch-web-checker
```

Then run it inside any web project:

```bash
pre-launch-web-checker --dir .
```

### Option 3: Add to Your Web Project (`package.json`)
Install as a dev dependency in your project:

```bash
npm install -D pre-launch-web-checker
```

Add a script to your project's `package.json`:

```json
{
  "scripts": {
    "audit:prelaunch": "pre-launch-web-checker --dir .",
    "audit:live": "pre-launch-web-checker --dir . --url http://localhost:3000 --crawl 10 --report html --out prelaunch-report.html"
  }
}
```

Then run:

```bash
npm run audit:prelaunch
```

### Option 4: Clone & Run Directly from This Open-Source Repo
If you cloned the repository from GitHub (or want to contribute / customize the tool):

```bash
# 1. Clone the repository
git clone https://github.com/itsZekiee/Pre-Launch-Web-Checker-CLI-and-Agent-Skill.git
cd Pre-Launch-Web-Checker-CLI-and-Agent-Skill

# 2. Install dev dependencies and compile TypeScript to dist/
npm install
npm run build

# 3. Run the CLI script directly against any target web project
node ./bin/cli.js --dir ../my-web-project

# (Optional) Link it globally on your machine so you can type `pre-launch-web-checker` anywhere
npm link
pre-launch-web-checker --dir ../my-web-project
```

---

## Step-by-Step Commands for Common Workflows

### 1. Basic Static Audit (Fastest — No Dev Server Needed)
Scans your source files, configs, SEO tags, secrets, images, forms, and production hygiene:

```bash
npx pre-launch-web-checker --dir ./my-web-app
```

### 2. Full Live Runtime Audit + Multi-Page Crawl (Playwright)
Checks real LCP load speed (`<= 2.5s`), computed WCAG 2.1 AA color contrast, mobile horizontal overflow (`375x812`), live broken links, console/network errors, and HTTP security headers:

```bash
# Step 1: Install Playwright once (if not installed yet)
npm install -D playwright
npx playwright install chromium

# Step 2: Start your local dev server in another terminal (e.g., npm run dev)

# Step 3: Run the full live audit & crawl up to 10 routes
npx pre-launch-web-checker --dir ./my-web-app --url http://localhost:3000 --crawl 10
```

### 3. Safe Auto-Scaffolding (`--fix`)
Automatically creates missing **non-design** boilerplate (`robots.txt`, starter `sitemap.xml`, `<meta name="viewport">` in static HTML, and `.env` entries in `.gitignore`). Never touches visual design files:

```bash
npx pre-launch-web-checker --dir ./my-web-app --fix
```

### 4. Generate a Shareable HTML Report (`--report html`)
Creates a clean, self-contained black-and-white HTML audit report with a **0–100 Launch Readiness Score**, status filters, and embedded Playwright screenshots:

```bash
npx pre-launch-web-checker --dir ./my-web-app --report html --out prelaunch-report.html
```

Then double-click `prelaunch-report.html` (or open it in your browser) to view and share with your team or client.

### 5. Machine-Readable JSON & Baseline Diffing (CI/CD)
Save a baseline report today, then fail CI **only** if a PR introduces **new** regressions:

```bash
# Save your current baseline
npx pre-launch-web-checker --dir ./my-web-app --json > baseline.json

# Later, compare against the baseline (exits with code 1 only on NEW failures)
npx pre-launch-web-checker --dir ./my-web-app --baseline ./baseline.json
```

### 6. Check Help & Version
```bash
npx pre-launch-web-checker --help
npx pre-launch-web-checker --version
```

---

## CLI Options Reference

| Flag | Alias | Description | Default |
|------|-------|-------------|---------|
| `--dir <path>` | `-d` | Target web project directory | Current directory |
| `--url <url>` | `-u` | Live URL for Playwright runtime audit | _(static only)_ |
| `--crawl [maxPages]` | | Crawl `sitemap.xml` / same-origin links | `10` |
| `--config <path>` | `-c` | Path to `.prelaunchrc.json` | Auto-discovered in `--dir` |
| `--fix` | | Safely scaffold missing non-design boilerplate | `false` |
| `--report <format>` | | `terminal` \| `json` \| `html` | `terminal` |
| `--out <path>` | `-o` | Output file path for `--report html` | `prelaunch-report.html` |
| `--baseline <path>` | | Compare against previous JSON report (fail only on new regressions) | |
| `--json` | | Shortcut for `--report json` (outputs valid JSON to `stdout`) | `false` |
| `--timeout <ms>` | | Playwright navigation timeout | `15000` |
| `--version` | `-v` | Show CLI version | |
| `--help` | `-h` | Show help message | |

---

## What It Checks (Core 20 + 4 Extended v2.0 Checks)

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

### Extended v2.0 Production Checks
21. **Multi-page crawl audit (`--crawl`)** — Route discovery via `sitemap.xml` / same-origin links with per-page duplicate metadata, contrast, mobile overflow, and CTA checks.
22. **Runtime console & network errors** — Captures `pageerror`, `console.error`, and failed `4xx/5xx` asset/API requests.
23. **Security headers audit** — Audits `Content-Security-Policy`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Strict-Transport-Security`.
24. **Production hygiene** — Flags leftover `debugger` statements, excessive `console.log` calls, missing `.env` / `.env.local` in `.gitignore`, and runs an optional non-blocking `npm audit --audit-level=high`.

---

## Optional Configuration (`.prelaunchrc.json`)

Create a `.prelaunchrc.json` file in your project root (or pass `--config <path>`) to customize thresholds or waive checks with reasons:

```json
{
  "maxImageSizeKb": 250,
  "lcpThresholdMs": 2500,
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

You can plug this tool directly into **Claude Code, Cursor, Gemini, or Antigravity** so your AI coding assistant runs the audit, auto-detects your framework, fixes issues one by one in severity order (Blockers → High → Polish), and asks for your approval before any visual/design change.

Copy the [`skill/`](./skill/) folder into your agent's skills directory:
- **Claude Code:** `.claude/skills/pre-launch-web-checker/`
- **Cursor:** `.cursor/skills/pre-launch-web-checker/`
- **Antigravity / Gemini:** `.agents/skills/pre-launch-web-checker/`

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
