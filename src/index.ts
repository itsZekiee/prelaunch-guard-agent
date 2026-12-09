import fs from 'fs';
import path from 'path';
import { ATTRIBUTION_TEXT, printBanner } from './banner';
import { loadAndDiffBaseline } from './baseline';
import { checkProductionHygiene } from './checks/hygiene';
import { checkCookieBanner, checkPrivacyPolicy, checkTermsPage } from './checks/legal';
import { checkCompressImages, checkImageAltTextStatic } from './checks/media';
import { runRuntimeChecks } from './checks/runtime';
import { checkApiKeysOffFrontend, checkForceHttpsStatic } from './checks/security';
import {
  checkFavicon,
  checkMetaTitleAndDescription,
  checkSitemapAndRobots,
  checkSocialPreviewImage,
} from './checks/seo';
import {
  checkAnalytics,
  checkClearCtaPerPage,
  checkCustom404Page,
  checkFormValidation,
  checkSpamProtection,
} from './checks/uxAndForms';
import { applyIgnoreChecks, loadConfig } from './config';
import { applySafeFixes } from './fixer';
import { formatHtmlReport } from './reporters/html';
import { formatJsonReport } from './reporters/json';
import { formatTerminalReport } from './reporters/terminal';
import { AuditReport, CheckResult, CheckSeverity, CLIOptions, FixResult } from './types';
import { createProjectContext } from './utils';

export const TOOL_NAME = 'pre-launch-web-checker';
export const TOOL_VERSION = '2.0.0';

const DEFAULT_SEVERITY_BY_ID: Record<number, CheckSeverity> = {
  1: 'blocker', // Privacy policy
  2: 'blocker', // Terms page
  3: 'blocker', // API keys off front end
  4: 'high',    // Force HTTPS
  5: 'high',    // Cookie banner
  6: 'high',    // Meta title & description
  7: 'polish',  // Social preview image
  8: 'polish',  // Favicon
  9: 'high',    // Sitemap & robots
  10: 'high',   // Alt text
  11: 'high',   // Compress images
  12: 'high',   // Load speed LCP
  13: 'high',   // Color contrast
  14: 'high',   // Test on mobile
  15: 'polish', // Custom 404
  16: 'high',   // Broken links
  17: 'blocker',// Form validation
  18: 'blocker',// Spam protection
  19: 'polish', // Analytics
  20: 'polish', // One clear CTA
  21: 'high',   // Multi-page crawl
  22: 'blocker',// Runtime console & network errors
  23: 'high',   // Security headers
  24: 'polish', // Production hygiene
};

const SEVERITY_WEIGHT: Record<CheckSeverity, number> = {
  blocker: 6,
  high: 4,
  polish: 2,
};

/**
 * Computes weighted 0-100 Launch Readiness Score (Blockers weighted highest).
 */
export function calculateLaunchScore(checks: CheckResult[]): number {
  let maxPoints = 0;
  let earnedPoints = 0;

  for (const check of checks) {
    if (check.status === 'SKIPPED') continue;
    const sev: CheckSeverity = check.severity || DEFAULT_SEVERITY_BY_ID[check.id] || 'high';
    const weight = SEVERITY_WEIGHT[sev];
    maxPoints += weight;
    if (check.status === 'PASS') {
      earnedPoints += weight;
    } else if (check.status === 'WARN') {
      earnedPoints += weight * 0.5;
    }
  }

  if (maxPoints === 0) return 100;
  return Math.round((earnedPoints / maxPoints) * 100);
}

function attachDefaultSeverity(checks: CheckResult[]): CheckResult[] {
  return checks.map((c) => ({
    ...c,
    severity: c.severity || DEFAULT_SEVERITY_BY_ID[c.id] || 'high',
  }));
}

function runStaticChecks(
  ctx: ReturnType<typeof createProjectContext>,
  maxImageSizeKb: number,
  runNpmAudit: boolean
) {
  return {
    check1: checkPrivacyPolicy(ctx),
    check2: checkTermsPage(ctx),
    check3: checkApiKeysOffFrontend(ctx),
    check4: checkForceHttpsStatic(ctx),
    check5: checkCookieBanner(ctx),
    check6: checkMetaTitleAndDescription(ctx),
    check7: checkSocialPreviewImage(ctx),
    check8: checkFavicon(ctx),
    check9: checkSitemapAndRobots(ctx),
    check10: checkImageAltTextStatic(ctx),
    check11: checkCompressImages(ctx, maxImageSizeKb),
    check15: checkCustom404Page(ctx),
    check17: checkFormValidation(ctx),
    check18: checkSpamProtection(ctx),
    check19: checkAnalytics(ctx),
    check20: checkClearCtaPerPage(ctx),
    check24: checkProductionHygiene(ctx, { runNpmAudit }),
  };
}

export async function runAudit(options: CLIOptions): Promise<AuditReport> {
  const { config, configPath } = loadConfig(options.dir, options.configPath);
  let ctx = createProjectContext(options.dir, config.ignorePaths);

  let fixResult: FixResult | undefined;
  let statics = runStaticChecks(ctx, config.maxImageSizeKb, config.runNpmAudit !== false);

  // Safe --fix non-design scaffolding (re-scan project afterward so report reflects fixes)
  if (options.fix) {
    const preFixChecks = Object.values(statics);
    fixResult = applySafeFixes(ctx, preFixChecks);
    if (fixResult.applied.length > 0) {
      ctx = createProjectContext(options.dir, config.ignorePaths);
      statics = runStaticChecks(ctx, config.maxImageSizeKb, config.runNpmAudit !== false);
    }
  }

  let { check4, check10 } = statics;

  const effectiveMaxCrawl = options.maxCrawlPages ?? config.maxCrawlPages;
  const runtime = await runRuntimeChecks(ctx, {
    targetUrl: options.url,
    timeoutMs: options.timeoutMs,
    lcpThresholdMs: config.lcpThresholdMs,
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
  } else if (runtime.playwrightAvailable && options.url && check10.status === 'PASS') {
    check10 = {
      ...check10,
      mode: 'hybrid',
      summary: 'All static and live DOM <img> / <Image> elements include alt attributes.',
    };
  }

  const rawChecks: CheckResult[] = [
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
  ].sort((a, b) => a.id - b.id);

  const checks = applyIgnoreChecks(attachDefaultSeverity(rawChecks), config.ignoreChecks);

  const passed = checks.filter((c) => c.status === 'PASS').length;
  const failed = checks.filter((c) => c.status === 'FAIL').length;
  const warnings = checks.filter((c) => c.status === 'WARN').length;
  const skipped = checks.filter((c) => c.status === 'SKIPPED').length;
  const missingTasks = checks.filter((c) => c.status === 'FAIL');
  const designImpactingFailures = missingTasks.filter((c) => c.affectsDesign).length;
  const score = calculateLaunchScore(checks);

  const baselineDiff = options.baselinePath
    ? loadAndDiffBaseline(checks, options.baselinePath)
    : undefined;

  return {
    attribution: ATTRIBUTION_TEXT,
    tool: TOOL_NAME,
    version: TOOL_VERSION,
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

export interface ParsedCLI {
  options: CLIOptions;
  showHelp: boolean;
  showVersion: boolean;
}

export function parseArgs(argv: string[]): ParsedCLI {
  const options: CLIOptions = {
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
  };
  let showHelp = false;
  let showVersion = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      showHelp = true;
    } else if (arg === '--version' || arg === '-v') {
      showVersion = true;
    } else if (arg === '--json') {
      options.json = true;
      options.reportFormat = 'json';
    } else if (arg === '--fix') {
      options.fix = true;
    } else if (arg === '--crawl') {
      options.crawl = true;
      const peek = argv[i + 1];
      if (peek && /^\d+$/.test(peek)) {
        options.maxCrawlPages = Number(peek);
        i++;
      }
    } else if (arg.startsWith('--crawl=')) {
      options.crawl = true;
      const val = Number(arg.slice('--crawl='.length));
      if (Number.isNaN(val) || val <= 0) throw new Error('Invalid --crawl page limit');
      options.maxCrawlPages = val;
    } else if (arg === '--dir' || arg === '-d') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --dir');
      options.dir = path.resolve(next);
    } else if (arg.startsWith('--dir=')) {
      options.dir = path.resolve(arg.slice('--dir='.length));
    } else if (arg === '--url' || arg === '-u') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --url');
      options.url = next;
    } else if (arg.startsWith('--url=')) {
      options.url = arg.slice('--url='.length);
    } else if (arg === '--config' || arg === '-c') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --config');
      options.configPath = path.resolve(next);
    } else if (arg.startsWith('--config=')) {
      options.configPath = path.resolve(arg.slice('--config='.length));
    } else if (arg === '--report') {
      const next = argv[++i];
      if (next !== 'terminal' && next !== 'json' && next !== 'html') {
        throw new Error('Invalid --report format: expected terminal, json, or html');
      }
      options.reportFormat = next;
      if (next === 'json') options.json = true;
    } else if (arg.startsWith('--report=')) {
      const next = arg.slice('--report='.length);
      if (next !== 'terminal' && next !== 'json' && next !== 'html') {
        throw new Error('Invalid --report format: expected terminal, json, or html');
      }
      options.reportFormat = next;
      if (next === 'json') options.json = true;
    } else if (arg === '--out' || arg === '-o') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --out');
      options.outPath = path.resolve(next);
    } else if (arg.startsWith('--out=')) {
      options.outPath = path.resolve(arg.slice('--out='.length));
    } else if (arg === '--baseline') {
      const next = argv[++i];
      if (!next) throw new Error('Missing value for --baseline');
      options.baselinePath = path.resolve(next);
    } else if (arg.startsWith('--baseline=')) {
      options.baselinePath = path.resolve(arg.slice('--baseline='.length));
    } else if (arg === '--timeout') {
      const next = Number(argv[++i]);
      if (Number.isNaN(next) || next <= 0) throw new Error('Invalid --timeout value');
      options.timeoutMs = next;
    } else if (!arg.startsWith('-')) {
      options.dir = path.resolve(arg);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return { options, showHelp, showVersion };
}

function printHelp(): void {
  process.stdout.write(
    [
      'Usage:',
      '  pre-launch-web-checker [options]',
      '',
      'Options:',
      '  --dir, -d <path>         Target web project directory (default: current directory)',
      '  --url, -u <url>          Live URL for Playwright runtime audit (e.g., http://localhost:3000)',
      '  --crawl [maxPages]       Crawl sitemap.xml / same-origin links (default: 10 pages)',
      '  --config, -c <path>      Path to .prelaunchrc.json config file',
      '  --fix                    Safely scaffold missing non-design boilerplate (robots.txt, sitemap.xml, viewport, .gitignore)',
      '  --report <format>        Report format: terminal | json | html (default: terminal)',
      '  --out, -o <path>         Output file path for --report html (default: prelaunch-report.html)',
      '  --baseline <path>        Compare against previous JSON report; fail CI only on new regressions',
      '  --json                   Shortcut for --report json (machine-readable JSON to stdout)',
      '  --timeout <ms>           Page load timeout for Playwright audit (default: 15000)',
      '  --version, -v            Show CLI version',
      '  --help, -h               Show this help message',
      '',
      'Examples:',
      '  npx pre-launch-web-checker --dir ./my-app',
      '  npx pre-launch-web-checker --dir ./my-app --url http://localhost:3000 --crawl 10',
      '  npx pre-launch-web-checker --dir ./my-app --fix --report html --out report.html',
      '  npx pre-launch-web-checker --dir ./my-app --baseline ./baseline.json --json',
      '',
    ].join('\n')
  );
}

export async function runCli(argv: string[]): Promise<number> {
  let parsed: ParsedCLI;
  try {
    parsed = parseArgs(argv);
  } catch (err) {
    printBanner(process.stderr);
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${msg}\nRun with --help for usage.\n`);
    return 1;
  }

  // Mandatory attribution banner on every execution
  if (parsed.options.json) {
    printBanner(process.stderr);
  } else {
    printBanner(process.stdout);
  }

  if (parsed.showVersion) {
    process.stdout.write(`${TOOL_NAME} v${TOOL_VERSION}\n`);
    return 0;
  }

  if (parsed.showHelp) {
    printHelp();
    return 0;
  }

  try {
    const report = await runAudit(parsed.options);

    if (parsed.options.reportFormat === 'html') {
      const outFile = parsed.options.outPath || path.resolve(process.cwd(), 'prelaunch-report.html');
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, formatHtmlReport(report), 'utf8');
      process.stdout.write(`${formatTerminalReport(report)}\n`);
      process.stdout.write(`\nHTML report written to: ${outFile}\n`);
    } else if (parsed.options.json || parsed.options.reportFormat === 'json') {
      process.stdout.write(`${formatJsonReport(report)}\n`);
    } else {
      process.stdout.write(`${formatTerminalReport(report)}\n`);
    }

    // Exit code 1 only on new regressions when --baseline is active
    if (report.baselineDiff) {
      return report.baselineDiff.newFailures.length > 0 ? 1 : 0;
    }

    return report.summary.failed > 0 ? 1 : 0;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Audit failed: ${msg}\n`);
    return 1;
  }
}

export * from './types';
export * from './banner';
export * from './config';
export * from './baseline';
export * from './fixer';
export * from './checks/contrast';
export * from './checks/security';
export * from './checks/securityHeaders';
export * from './checks/hygiene';
export * from './checks/crawler';
export * from './reporters/html';
export * from './reporters/json';
export * from './reporters/terminal';
