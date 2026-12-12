"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOOL_VERSION = exports.TOOL_NAME = void 0;
exports.calculateLaunchScore = calculateLaunchScore;
exports.runAudit = runAudit;
exports.parseArgs = parseArgs;
exports.runCli = runCli;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const agent_1 = require("./agent");
const banner_1 = require("./banner");
const baseline_1 = require("./baseline");
const cookieSecurity_1 = require("./checks/cookieSecurity");
const hygiene_1 = require("./checks/hygiene");
const indexability_1 = require("./checks/indexability");
const legal_1 = require("./checks/legal");
const media_1 = require("./checks/media");
const mixedContentAndExposure_1 = require("./checks/mixedContentAndExposure");
const runtime_1 = require("./checks/runtime");
const security_1 = require("./checks/security");
const seo_1 = require("./checks/seo");
const uxAndForms_1 = require("./checks/uxAndForms");
const config_1 = require("./config");
const fixer_1 = require("./fixer");
const installer_1 = require("./installer");
const html_1 = require("./reporters/html");
const json_1 = require("./reporters/json");
const terminal_1 = require("./reporters/terminal");
const repo_1 = require("./repo");
const utils_1 = require("./utils");
exports.TOOL_NAME = 'prelaunch-guard';
exports.TOOL_VERSION = '3.0.0';
const DEFAULT_SEVERITY_BY_ID = {
    1: 'blocker', // Privacy policy
    2: 'blocker', // Terms page
    3: 'blocker', // API keys off front end
    4: 'high', // Force HTTPS
    5: 'high', // Cookie banner
    6: 'high', // Meta title & description
    7: 'polish', // Social preview image
    8: 'polish', // Favicon
    9: 'high', // Sitemap & robots
    10: 'high', // Alt text
    11: 'high', // Compress images
    12: 'high', // Load speed LCP
    13: 'high', // Color contrast
    14: 'high', // Test on mobile
    15: 'polish', // Custom 404
    16: 'high', // Broken links
    17: 'blocker', // Form validation
    18: 'blocker', // Spam protection
    19: 'polish', // Analytics
    20: 'polish', // One clear CTA
    21: 'high', // Multi-page crawl
    22: 'blocker', // Runtime console & network errors
    23: 'high', // Security headers
    24: 'polish', // Production hygiene
    25: 'high', // Core Web Vitals (CLS, INP & TTFB)
    26: 'high', // Asset compression & caching headers
    27: 'blocker', // Canonical URLs & accidental noindex guard
    28: 'high', // Cookie security flags
    29: 'blocker', // Mixed content & exposed sensitive files
    30: 'high', // TLS/SSL & domain redirect sanity
};
const SEVERITY_WEIGHT = {
    blocker: 6,
    high: 4,
    polish: 2,
};
/**
 * Computes weighted 0-100 Launch Readiness Score (Blockers weighted highest).
 */
function calculateLaunchScore(checks) {
    let maxPoints = 0;
    let earnedPoints = 0;
    for (const check of checks) {
        if (check.status === 'SKIPPED')
            continue;
        const sev = check.severity || DEFAULT_SEVERITY_BY_ID[check.id] || 'high';
        const weight = SEVERITY_WEIGHT[sev];
        maxPoints += weight;
        if (check.status === 'PASS') {
            earnedPoints += weight;
        }
        else if (check.status === 'WARN') {
            earnedPoints += weight * 0.5;
        }
    }
    if (maxPoints === 0)
        return 100;
    return Math.round((earnedPoints / maxPoints) * 100);
}
function attachDefaultSeverity(checks) {
    return checks.map((c) => ({
        ...c,
        severity: c.severity || DEFAULT_SEVERITY_BY_ID[c.id] || 'high',
    }));
}
function runStaticChecks(ctx, maxImageSizeKb, runNpmAudit) {
    return {
        check1: (0, legal_1.checkPrivacyPolicy)(ctx),
        check2: (0, legal_1.checkTermsPage)(ctx),
        check3: (0, security_1.checkApiKeysOffFrontend)(ctx),
        check4: (0, security_1.checkForceHttpsStatic)(ctx),
        check5: (0, legal_1.checkCookieBanner)(ctx),
        check6: (0, seo_1.checkMetaTitleAndDescription)(ctx),
        check7: (0, seo_1.checkSocialPreviewImage)(ctx),
        check8: (0, seo_1.checkFavicon)(ctx),
        check9: (0, seo_1.checkSitemapAndRobots)(ctx),
        check10: (0, media_1.checkImageAltTextStatic)(ctx),
        check11: (0, media_1.checkCompressImages)(ctx, maxImageSizeKb),
        check15: (0, uxAndForms_1.checkCustom404Page)(ctx),
        check17: (0, uxAndForms_1.checkFormValidation)(ctx),
        check18: (0, uxAndForms_1.checkSpamProtection)(ctx),
        check19: (0, uxAndForms_1.checkAnalytics)(ctx),
        check20: (0, uxAndForms_1.checkClearCtaPerPage)(ctx),
        check24: (0, hygiene_1.checkProductionHygiene)(ctx, { runNpmAudit }),
        check27: (0, indexability_1.checkCanonicalAndIndexabilityStatic)(ctx),
        check28: (0, cookieSecurity_1.checkCookieSecurityStatic)(ctx),
        check29StaticFindings: (0, mixedContentAndExposure_1.scanMixedContentAndExposureStatic)(ctx),
    };
}
async function runAudit(options) {
    const { config, configPath } = (0, config_1.loadConfig)(options.dir, options.configPath);
    let ctx = (0, utils_1.createProjectContext)(options.dir, config.ignorePaths);
    let fixResult;
    let statics = runStaticChecks(ctx, config.maxImageSizeKb, config.runNpmAudit !== false);
    // Safe --fix non-design scaffolding (re-scan project afterward so report reflects fixes)
    if (options.fix) {
        const preFixChecks = [
            statics.check1,
            statics.check2,
            statics.check3,
            statics.check4,
            statics.check5,
            statics.check6,
            statics.check7,
            statics.check8,
            statics.check9,
            statics.check10,
            statics.check11,
            statics.check15,
            statics.check17,
            statics.check18,
            statics.check19,
            statics.check20,
            statics.check24,
            statics.check27,
            statics.check28,
        ];
        fixResult = (0, fixer_1.applySafeFixes)(ctx, preFixChecks);
        if (fixResult.applied.length > 0) {
            ctx = (0, utils_1.createProjectContext)(options.dir, config.ignorePaths);
            statics = runStaticChecks(ctx, config.maxImageSizeKb, config.runNpmAudit !== false);
        }
    }
    let { check4, check10, check27, check28 } = statics;
    const effectiveMaxCrawl = options.maxCrawlPages ?? config.maxCrawlPages;
    const runtime = await (0, runtime_1.runRuntimeChecks)(ctx, {
        targetUrl: options.url,
        timeoutMs: options.timeoutMs,
        lcpThresholdMs: config.lcpThresholdMs,
        clsThreshold: config.clsThreshold,
        inpThresholdMs: config.inpThresholdMs,
        ttfbThresholdMs: config.ttfbThresholdMs,
        tlsMinDaysRemaining: config.tlsMinDaysRemaining,
        crawl: Boolean(options.crawl),
        maxCrawlPages: effectiveMaxCrawl,
        captureScreenshots: options.reportFormat === 'html',
    });
    if (runtime.liveHttpsOverride) {
        check4 = runtime.liveHttpsOverride;
    }
    if (runtime.liveImgAltFindings && runtime.liveImgAltFindings.length > 0) {
        const mergedFindings = [...check10.findings, ...runtime.liveImgAltFindings];
        check10 = {
            ...check10,
            status: 'FAIL',
            mode: 'hybrid',
            summary: `Found ${mergedFindings.length} image(s) missing alt attributes across static source and live DOM.`,
            findings: mergedFindings,
        };
    }
    else if (runtime.playwrightAvailable && options.url && check10.status === 'PASS') {
        check10 = {
            ...check10,
            mode: 'hybrid',
            summary: 'All static and live DOM <img> / <Image> elements include alt attributes.',
        };
    }
    // Merge #27 Canonical & Indexability (static + live)
    if (runtime.probedLive && runtime.liveIndexabilityFindings !== undefined) {
        const staticHardBlockers = check27.findings.filter((f) => !f.message.startsWith('No <link rel="canonical"> tag'));
        const mergedIndexability = [...staticHardBlockers, ...runtime.liveIndexabilityFindings];
        if (mergedIndexability.length > 0) {
            check27 = {
                ...check27,
                status: 'FAIL',
                mode: 'hybrid',
                summary: `Found ${mergedIndexability.length} canonical or indexability issue(s) across static and live checks.`,
                findings: mergedIndexability,
            };
        }
        else {
            check27 = {
                ...check27,
                status: 'PASS',
                mode: 'hybrid',
                summary: 'Verified live canonical URL, robots headers, and static source with zero accidental noindex blockers.',
                findings: [],
            };
        }
    }
    // Merge #28 Cookie Security Flags (static + live)
    if (runtime.cookieSecurity) {
        const staticCookieFails = check28.status === 'FAIL' ? check28.findings : [];
        const liveCookieFails = runtime.cookieSecurity.status === 'FAIL' ? runtime.cookieSecurity.findings : [];
        const mergedCookies = [...staticCookieFails, ...liveCookieFails];
        if (mergedCookies.length > 0) {
            check28 = {
                ...runtime.cookieSecurity,
                status: 'FAIL',
                mode: 'hybrid',
                summary: `Found ${mergedCookies.length} cookie security issue(s) across static code and live Set-Cookie headers.`,
                findings: mergedCookies,
            };
        }
        else {
            check28 = {
                ...runtime.cookieSecurity,
                mode: 'hybrid',
            };
        }
    }
    // Build #29 Mixed Content & Exposed Sensitive Files (static + live)
    const check29 = (0, mixedContentAndExposure_1.buildMixedContentAndExposureResult)({
        staticFindings: statics.check29StaticFindings,
        liveMixedFindings: runtime.liveMixedContentFindings,
        liveExposureFindings: runtime.liveExposureFindings,
        probedLive: runtime.probedLive,
    });
    const rawChecks = [
        statics.check1,
        statics.check2,
        statics.check3,
        check4,
        statics.check5,
        statics.check6,
        statics.check7,
        statics.check8,
        statics.check9,
        check10,
        statics.check11,
        runtime.loadSpeed,
        runtime.colorContrast,
        runtime.mobileTest,
        statics.check15,
        runtime.brokenLinks,
        statics.check17,
        statics.check18,
        statics.check19,
        statics.check20,
        runtime.multiPageCrawl,
        runtime.runtimeErrors,
        runtime.securityHeaders,
        statics.check24,
        runtime.coreWebVitals,
        runtime.compressionCaching,
        check27,
        check28,
        check29,
        runtime.tlsAndRedirects,
    ].sort((a, b) => a.id - b.id);
    const checks = (0, config_1.applyIgnoreChecks)(attachDefaultSeverity(rawChecks), config.ignoreChecks);
    const passed = checks.filter((c) => c.status === 'PASS').length;
    const failed = checks.filter((c) => c.status === 'FAIL').length;
    const warnings = checks.filter((c) => c.status === 'WARN').length;
    const skipped = checks.filter((c) => c.status === 'SKIPPED').length;
    const missingTasks = checks.filter((c) => c.status === 'FAIL');
    const designImpactingFailures = missingTasks.filter((c) => c.affectsDesign).length;
    const score = calculateLaunchScore(checks);
    const baselineDiff = options.baselinePath
        ? (0, baseline_1.loadAndDiffBaseline)(checks, options.baselinePath)
        : undefined;
    return {
        attribution: banner_1.ATTRIBUTION_TEXT,
        tool: exports.TOOL_NAME,
        version: exports.TOOL_VERSION,
        timestamp: new Date().toISOString(),
        targetDir: ctx.rootDir,
        targetUrl: options.url,
        frameworks: ctx.frameworks,
        playwrightAvailable: runtime.playwrightAvailable,
        score,
        configPath,
        crawledUrls: runtime.crawledUrls.length > 0 ? runtime.crawledUrls : undefined,
        screenshots: runtime.screenshots.length > 0 ? runtime.screenshots : undefined,
        summary: {
            total: checks.length,
            passed,
            failed,
            warnings,
            skipped,
            designImpactingFailures,
        },
        checks,
        missingTasks,
        baselineDiff,
        fixResult,
    };
}
function parseArgs(argv, defaultCommand = 'audit') {
    const options = {
        command: defaultCommand,
        dir: process.cwd(),
        url: undefined,
        json: false,
        timeoutMs: 15000,
        crawl: false,
        maxCrawlPages: undefined,
        configPath: undefined,
        fix: false,
        reportFormat: 'terminal',
        outPath: undefined,
        baselinePath: undefined,
        installAgent: undefined,
        installGlobal: false,
        promptOnly: false,
        handoffAgent: undefined,
    };
    let showHelp = false;
    let showVersion = false;
    let explicitCommand = false;
    let explicitReport = false;
    let startIndex = 0;
    if (argv[0] === 'audit' || argv[0] === 'install-skill' || argv[0] === 'agent') {
        options.command = argv[0];
        explicitCommand = true;
        startIndex = 1;
    }
    for (let i = startIndex; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--help' || arg === '-h') {
            showHelp = true;
        }
        else if (arg === '--version' || arg === '-v') {
            showVersion = true;
        }
        else if (arg === '--install-skill') {
            options.command = 'install-skill';
            explicitCommand = true;
        }
        else if (arg === '--global' || arg === '-g') {
            options.installGlobal = true;
        }
        else if (arg === '--agent') {
            const next = argv[++i];
            if (!next || !(0, installer_1.isValidAgentTarget)(next.toLowerCase())) {
                throw new Error('Invalid --agent value: expected all, antigravity, claude, cursor, gemini, codex, copilot, or windsurf');
            }
            options.installAgent = next.toLowerCase();
        }
        else if (arg.startsWith('--agent=')) {
            const next = arg.slice('--agent='.length).toLowerCase();
            if (!(0, installer_1.isValidAgentTarget)(next)) {
                throw new Error('Invalid --agent value: expected all, antigravity, claude, cursor, gemini, codex, copilot, or windsurf');
            }
            options.installAgent = next;
        }
        else if (arg === '--prompt') {
            options.promptOnly = true;
        }
        else if (arg === '--handoff') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --handoff (e.g., claude, gemini, codex, agy)');
            options.handoffAgent = next;
        }
        else if (arg.startsWith('--handoff=')) {
            options.handoffAgent = arg.slice('--handoff='.length);
        }
        else if (arg === '--json') {
            options.json = true;
            options.reportFormat = 'json';
        }
        else if (arg === '--fix') {
            options.fix = true;
        }
        else if (arg === '--crawl') {
            options.crawl = true;
            const peek = argv[i + 1];
            if (peek && /^\d+$/.test(peek)) {
                options.maxCrawlPages = Number(peek);
                i++;
            }
        }
        else if (arg.startsWith('--crawl=')) {
            options.crawl = true;
            const val = Number(arg.slice('--crawl='.length));
            if (Number.isNaN(val) || val <= 0)
                throw new Error('Invalid --crawl page limit');
            options.maxCrawlPages = val;
        }
        else if (arg === '--dir' || arg === '-d') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --dir');
            if ((0, repo_1.isGitRepoUrl)(next)) {
                options.repoUrl = next;
                options.dirExplicit = true;
            }
            else {
                options.dir = path_1.default.resolve(next);
                options.dirExplicit = true;
            }
        }
        else if (arg.startsWith('--dir=')) {
            const next = arg.slice('--dir='.length);
            if ((0, repo_1.isGitRepoUrl)(next)) {
                options.repoUrl = next;
                options.dirExplicit = true;
            }
            else {
                options.dir = path_1.default.resolve(next);
                options.dirExplicit = true;
            }
        }
        else if (arg === '--repo' || arg === '-r') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --repo');
            if (!(0, repo_1.isGitRepoUrl)(next)) {
                throw new Error(`Invalid --repo URL: "${next}" (expected a GitHub/Git repository URL)`);
            }
            options.repoUrl = next;
            options.dirExplicit = true;
        }
        else if (arg.startsWith('--repo=')) {
            const next = arg.slice('--repo='.length);
            if (!(0, repo_1.isGitRepoUrl)(next)) {
                throw new Error(`Invalid --repo URL: "${next}" (expected a GitHub/Git repository URL)`);
            }
            options.repoUrl = next;
            options.dirExplicit = true;
        }
        else if (arg === '--url' || arg === '-u') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --url');
            options.url = next;
        }
        else if (arg.startsWith('--url=')) {
            options.url = arg.slice('--url='.length);
        }
        else if (arg === '--config' || arg === '-c') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --config');
            options.configPath = path_1.default.resolve(next);
        }
        else if (arg.startsWith('--config=')) {
            options.configPath = path_1.default.resolve(arg.slice('--config='.length));
        }
        else if (arg === '--report') {
            const next = argv[++i];
            if (next !== 'terminal' && next !== 'json' && next !== 'html') {
                throw new Error('Invalid --report format: expected terminal, json, or html');
            }
            options.reportFormat = next;
            explicitReport = true;
            if (next === 'json')
                options.json = true;
        }
        else if (arg.startsWith('--report=')) {
            const next = arg.slice('--report='.length);
            if (next !== 'terminal' && next !== 'json' && next !== 'html') {
                throw new Error('Invalid --report format: expected terminal, json, or html');
            }
            options.reportFormat = next;
            explicitReport = true;
            if (next === 'json')
                options.json = true;
        }
        else if (arg === '--out' || arg === '-o') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --out');
            options.outPath = path_1.default.resolve(next);
        }
        else if (arg.startsWith('--out=')) {
            options.outPath = path_1.default.resolve(arg.slice('--out='.length));
        }
        else if (arg === '--baseline') {
            const next = argv[++i];
            if (!next)
                throw new Error('Missing value for --baseline');
            options.baselinePath = path_1.default.resolve(next);
        }
        else if (arg.startsWith('--baseline=')) {
            options.baselinePath = path_1.default.resolve(arg.slice('--baseline='.length));
        }
        else if (arg === '--timeout') {
            const next = Number(argv[++i]);
            if (Number.isNaN(next) || next <= 0)
                throw new Error('Invalid --timeout value');
            options.timeoutMs = next;
        }
        else if (!arg.startsWith('-')) {
            if ((0, repo_1.isGitRepoUrl)(arg)) {
                options.repoUrl = arg;
                options.dirExplicit = true;
            }
            else {
                options.dir = path_1.default.resolve(arg);
                options.dirExplicit = true;
            }
        }
        else {
            throw new Error(`Unknown option: ${arg}`);
        }
    }
    if (!explicitCommand) {
        if (defaultCommand === 'agent' &&
            (options.json ||
                explicitReport ||
                Boolean(options.outPath) ||
                Boolean(options.baselinePath) ||
                options.fix)) {
            options.command = 'audit';
        }
        else if (defaultCommand === 'audit' &&
            (options.promptOnly || Boolean(options.handoffAgent))) {
            options.command = 'agent';
        }
    }
    return { options, showHelp, showVersion };
}
function printHelp() {
    process.stdout.write([
        'Usage:',
        '  prelaunch-guard [command] [options]        (defaults to interactive CMD agent)',
        '  pre-launch-web-checker [command] [options] (alias; defaults to one-shot audit)',
        '  plwc [command] [options]                   (short alias; defaults to one-shot audit)',
        '',
        'Commands:',
        '  agent                    Launch interactive CMD remediation agent (default for prelaunch-guard)',
        '  audit                    Run the one-shot 30-point pre-launch audit (Core 20 + 10 Extended Checks)',
        '  install-skill            Install the bundled AI Agent Skill (SKILL.md) for Claude, Cursor, Gemini, Antigravity, etc.',
        '',
        'Audit Options:',
        '  --dir, -d <path|repo>    Target web project directory or GitHub repository URL (default: current directory)',
        '  --repo, -r <url>         GitHub/Git repository URL to shallow-clone and audit (supports /tree/<branch>)',
        '  --url, -u <url>          Live URL for Playwright & HTTP runtime audits (e.g., http://localhost:3000)',
        '  --crawl [maxPages]       Crawl sitemap.xml / same-origin links (default: 10 pages)',
        '  --config, -c <path>      Path to .prelaunchrc.json config file',
        '  --fix                    Safely scaffold missing non-design boilerplate (robots.txt, sitemap.xml, viewport, .gitignore)',
        '  --report <format>        Report format: terminal | json | html (default: terminal)',
        '  --out, -o <path>         Output file path for --report html (default: prelaunch-report.html)',
        '  --baseline <path>        Compare against previous JSON report; fail CI only on new regressions',
        '  --json                   Shortcut for --report json (machine-readable JSON to stdout)',
        '  --timeout <ms>           Page load timeout for runtime audit (default: 15000)',
        '',
        'Agent & Skill Options:',
        '  --agent <target>         Target agent for install-skill: all | antigravity | claude | cursor | gemini | codex | copilot | windsurf',
        '  --global, -g             Install skill globally in your user home directory instead of project-local',
        '  --prompt                 (agent) Output a copy-paste AI remediation prompt for your coding agent',
        '  --handoff <cli>          (agent) Launch a local CLI agent directly (claude | gemini | codex | agy)',
        '',
        'General:',
        '  --version, -v            Show CLI version',
        '  --help, -h               Show help message',
        '',
        'Examples:',
        '  prelaunch-guard',
        '  prelaunch-guard https://github.com/owner/my-web-app',
        '  prelaunch-guard --dir ./my-app --url http://localhost:3000 --crawl 10',
        '  prelaunch-guard --handoff claude',
        '  prelaunch-guard audit --repo https://github.com/owner/my-web-app --report html',
        '  prelaunch-guard install-skill --agent all --global',
        '',
    ].join('\n'));
}
async function runCli(argv, defaultCommand = 'audit') {
    let parsed;
    try {
        parsed = parseArgs(argv, defaultCommand);
    }
    catch (err) {
        (0, banner_1.printBanner)(process.stderr);
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(`Error: ${msg}\nRun with --help for usage.\n`);
        return 1;
    }
    // Mandatory attribution banner on every execution
    if (parsed.options.json || parsed.options.promptOnly) {
        (0, banner_1.printBanner)(process.stderr);
    }
    else {
        (0, banner_1.printBanner)(process.stdout);
    }
    if (parsed.showVersion) {
        process.stdout.write(`${exports.TOOL_NAME} v${exports.TOOL_VERSION}\n`);
        return 0;
    }
    if (parsed.showHelp) {
        printHelp();
        return 0;
    }
    try {
        if (parsed.options.repoUrl) {
            const spec = (0, repo_1.parseGitRepoSpec)(parsed.options.repoUrl);
            const logStream = parsed.options.json || parsed.options.promptOnly ? process.stderr : process.stdout;
            logStream.write(`Cloning ${spec.displayName}...\n`);
            const cloned = (0, repo_1.cloneGitRepo)(spec);
            parsed.options.dir = cloned.targetDir;
            parsed.options.repoLabel = spec.displayName;
            parsed.options.dirExplicit = true;
        }
        if (parsed.options.command === 'install-skill') {
            const result = (0, installer_1.installAgentSkill)({
                targetDir: parsed.options.dir,
                agent: parsed.options.installAgent,
                global: parsed.options.installGlobal,
            });
            if (parsed.options.json) {
                process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
            }
            else {
                process.stdout.write(`\nInstalled Pre-Launch Web Checker AI Agent Skill (${result.scope} scope):\n`);
                for (const entry of result.installed) {
                    process.stdout.write(`  ✓ [${entry.agent}] ${entry.destination} (${entry.filesCopied.length} file(s))\n`);
                }
                process.stdout.write('\nYou can now prompt your coding agent: "Run the pre-launch-web-checker skill on this project."\n' +
                    'Or launch the built-in CMD agent anytime with: prelaunch-guard --dir .\n');
            }
            return 0;
        }
        if (parsed.options.command === 'agent') {
            return await (0, agent_1.runAgentCommand)(parsed.options, runAudit);
        }
        const report = await runAudit(parsed.options);
        if (parsed.options.reportFormat === 'html') {
            const outFile = parsed.options.outPath || path_1.default.resolve(process.cwd(), 'prelaunch-report.html');
            fs_1.default.mkdirSync(path_1.default.dirname(outFile), { recursive: true });
            fs_1.default.writeFileSync(outFile, (0, html_1.formatHtmlReport)(report), 'utf8');
            process.stdout.write(`${(0, terminal_1.formatTerminalReport)(report)}\n`);
            process.stdout.write(`\nHTML report written to: ${outFile}\n`);
        }
        else if (parsed.options.json || parsed.options.reportFormat === 'json') {
            process.stdout.write(`${(0, json_1.formatJsonReport)(report)}\n`);
        }
        else {
            process.stdout.write(`${(0, terminal_1.formatTerminalReport)(report)}\n`);
        }
        // Exit code 1 only on new regressions when --baseline is active
        if (report.baselineDiff) {
            return report.baselineDiff.newFailures.length > 0 ? 1 : 0;
        }
        return report.summary.failed > 0 ? 1 : 0;
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        process.stderr.write(`Audit failed: ${msg}\n`);
        return 1;
    }
    finally {
        (0, repo_1.cleanupClonedRepos)();
    }
}
__exportStar(require("./types"), exports);
__exportStar(require("./banner"), exports);
__exportStar(require("./config"), exports);
__exportStar(require("./baseline"), exports);
__exportStar(require("./fixer"), exports);
__exportStar(require("./installer"), exports);
__exportStar(require("./agent"), exports);
__exportStar(require("./repo"), exports);
__exportStar(require("./checks/contrast"), exports);
__exportStar(require("./checks/security"), exports);
__exportStar(require("./checks/securityHeaders"), exports);
__exportStar(require("./checks/hygiene"), exports);
__exportStar(require("./checks/crawler"), exports);
__exportStar(require("./checks/webVitals"), exports);
__exportStar(require("./checks/compressionCaching"), exports);
__exportStar(require("./checks/indexability"), exports);
__exportStar(require("./checks/cookieSecurity"), exports);
__exportStar(require("./checks/mixedContentAndExposure"), exports);
__exportStar(require("./checks/tlsAndRedirects"), exports);
__exportStar(require("./reporters/html"), exports);
__exportStar(require("./reporters/json"), exports);
__exportStar(require("./reporters/terminal"), exports);
