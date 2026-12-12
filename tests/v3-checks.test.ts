import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  ATTRIBUTION_TEXT,
  buildAgentPrompt,
  checkCanonicalAndIndexabilityStatic,
  checkCookieSecurityStatic,
  evaluateCompressionAndCaching,
  evaluateCookieSecurity,
  evaluateCoreWebVitals,
  evaluateLiveIndexability,
  evaluateMixedContentUrls,
  evaluateTlsAndRedirects,
  formatMainMenu,
  hasBlanketRobotsDisallow,
  installAgentSkill,
  isGitRepoUrl,
  parseArgs,
  parseGitRepoSpec,
  parseSetCookieHeader,
  probeExposedSensitiveFiles,
  resolveUserPath,
  runAudit,
  scanMixedContentAndExposureStatic,
  SENSITIVE_FILE_PROBES,
} from '../src/index';
import { createProjectContext, isSystemOrHomeDirectory } from '../src/utils';

test('Check #25 evaluateCoreWebVitals evaluates CLS, INP, and TTFB thresholds', () => {
  const pass = evaluateCoreWebVitals({
    url: 'https://example.com',
    cls: 0.04,
    inpMs: 85,
    ttfbMs: 240,
  });
  assert.equal(pass.status, 'PASS');
  assert.equal(pass.id, 25);

  const fail = evaluateCoreWebVitals({
    url: 'https://example.com',
    cls: 0.28,
    inpMs: 360,
    ttfbMs: 1200,
  });
  assert.equal(fail.status, 'FAIL');
  assert.equal(fail.findings.length, 3);

  const partial = evaluateCoreWebVitals({
    url: 'https://example.com',
    cls: null,
    inpMs: null,
    ttfbMs: 180,
  });
  assert.equal(partial.status, 'WARN');
});

test('Check #26 evaluateCompressionAndCaching validates Content-Encoding and Cache-Control', () => {
  const pass = evaluateCompressionAndCaching({
    url: 'https://app.example.com/',
    documentBytes: 8192,
    documentHeaders: {
      'content-encoding': 'br',
      'cache-control': 'public, max-age=0, must-revalidate',
    },
    assets: [
      {
        url: 'https://app.example.com/assets/main.js',
        resourceType: 'script',
        bodyBytes: 42000,
        headers: {
          'content-type': 'application/javascript',
          'content-encoding': 'br',
          'cache-control': 'public, max-age=31536000, immutable',
        },
      },
    ],
  });
  assert.equal(pass.status, 'PASS');

  const fail = evaluateCompressionAndCaching({
    url: 'https://app.example.com/',
    documentBytes: 8192,
    documentHeaders: {},
    assets: [
      {
        url: 'https://app.example.com/assets/main.js',
        resourceType: 'script',
        bodyBytes: 42000,
        headers: {
          'content-type': 'application/javascript',
          'cache-control': 'no-store',
        },
      },
    ],
  });
  assert.equal(fail.status, 'FAIL');
  assert.ok(fail.findings.length >= 3);

  // Localhost degrades to WARN instead of hard FAIL
  const localWarn = evaluateCompressionAndCaching({
    url: 'http://localhost:3000/',
    documentBytes: 8192,
    documentHeaders: {},
    assets: [],
  });
  assert.equal(localWarn.status, 'WARN');
});

test('Check #27 canonical URLs and accidental noindex / robots.txt guard', () => {
  assert.equal(hasBlanketRobotsDisallow('User-agent: *\nDisallow: /\n'), true);
  assert.equal(hasBlanketRobotsDisallow('User-agent: *\nAllow: /\nDisallow: /admin\n'), false);

  const liveIssues = evaluateLiveIndexability({
    url: 'https://prod.example.com/',
    xRobotsTag: 'noindex, nofollow',
    metaRobotsValues: ['noindex'],
    canonicalHrefs: ['/relative-path'],
    robotsTxtContent: 'User-agent: *\nDisallow: /\n',
  });
  assert.ok(liveIssues.length >= 4);

  const cleanLive = evaluateLiveIndexability({
    url: 'https://prod.example.com/',
    metaRobotsValues: ['index, follow'],
    canonicalHrefs: ['https://prod.example.com/'],
    robotsTxtContent: 'User-agent: *\nAllow: /\n',
  });
  assert.equal(cleanLive.length, 0);

  // Static check catches accidental noindex & missing canonical
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-idx-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      '<!doctype html><html><head><meta name="robots" content="noindex"><title>Staging</title></head><body></body></html>'
    );
    const res = checkCanonicalAndIndexabilityStatic(createProjectContext(tmpDir));
    assert.equal(res.status, 'FAIL');
    assert.ok(res.findings.some((f) => f.message.includes('Disallow: /')));
    assert.ok(res.findings.some((f) => f.message.includes('noindex')));
    assert.ok(res.findings.some((f) => f.message.includes('canonical')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Check #28 cookie security flags parser, live evaluator, and static scanner', () => {
  const parsed = parseSetCookieHeader('session_id=abc123; Path=/; HttpOnly; Secure; SameSite=Lax');
  assert.ok(parsed);
  assert.equal(parsed.name, 'session_id');
  assert.equal(parsed.httpOnly, true);
  assert.equal(parsed.secure, true);
  assert.equal(parsed.sameSite, 'lax');

  const securePass = evaluateCookieSecurity({
    url: 'https://example.com',
    setCookieHeaders: [
      'session_id=abc; Path=/; HttpOnly; Secure; SameSite=Lax',
      'XSRF-TOKEN=xyz; Path=/; Secure; SameSite=Lax',
    ],
  });
  assert.equal(securePass.status, 'PASS');

  const insecureFail = evaluateCookieSecurity({
    url: 'https://example.com',
    setCookieHeaders: ['auth_token=secret123; Path=/'],
  });
  assert.equal(insecureFail.status, 'FAIL');
  assert.ok(insecureFail.findings[0].message.includes('missing HttpOnly'));
  assert.ok(insecureFail.findings[0].message.includes('missing Secure'));
  assert.ok(insecureFail.findings[0].message.includes('missing SameSite'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-cookie-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'auth.ts'),
      'export function save() { document.cookie = "auth_token=xyz; path=/"; }\n'
    );
    const staticRes = checkCookieSecurityStatic(createProjectContext(tmpDir));
    assert.equal(staticRes.status, 'FAIL');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Check #29 mixed content, public webroot exposure, and SPA false-positive guard', () => {
  const mixed = evaluateMixedContentUrls('https://secure.example.com/', [
    'http://cdn.insecure.net/script.js',
    'https://cdn.secure.net/app.js',
    'http://localhost:3000/dev.js',
  ]);
  assert.equal(mixed.length, 1);
  assert.ok(mixed[0].message.includes('cdn.insecure.net'));

  // Verify SPA HTML catch-all does NOT trigger /.env or /.git/config probes
  const envProbe = SENSITIVE_FILE_PROBES.find((p) => p.path === '/.env')!;
  assert.equal(
    envProbe.matchesContent('<!doctype html><html><body>App</body></html>', 'text/html'),
    false
  );
  assert.equal(
    envProbe.matchesContent('DATABASE_URL=postgres://user:pass@host/db\n', 'text/plain'),
    true
  );

  // Static check flags public/.env and hardcoded http:// image
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-mix-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'public'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'public', '.env'), 'SECRET=123\n');
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      '<html><body><img src="http://cdn.oldsite.com/hero.jpg" alt="Hero"></body></html>'
    );
    const findings = scanMixedContentAndExposureStatic(createProjectContext(tmpDir));
    assert.ok(findings.some((f) => f.file === 'public/.env'));
    assert.ok(findings.some((f) => f.message.includes('cdn.oldsite.com')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Check #30 TLS/SSL & domain redirect sanity evaluator', () => {
  const now = Date.parse('2026-06-01T00:00:00Z');
  const pass = evaluateTlsAndRedirects({
    url: 'https://example.com',
    nowMs: now,
    tls: {
      authorized: true,
      protocol: 'TLSv1.3',
      validTo: '2026-09-01T00:00:00Z',
    },
    targetRedirectHops: [],
    httpUpgradeResult: {
      testedUrl: 'http://example.com/',
      status: 301,
      location: 'https://example.com/',
    },
    altHostResult: {
      testedUrl: 'https://www.example.com/',
      hops: [{ url: 'https://www.example.com/', status: 301, location: 'https://example.com/' }],
      finalUrl: 'https://example.com/',
    },
  });
  assert.equal(pass.status, 'PASS');

  const fail = evaluateTlsAndRedirects({
    url: 'https://example.com',
    nowMs: now,
    tls: {
      authorized: false,
      authorizationError: 'CERT_HAS_EXPIRED',
      protocol: 'TLSv1.1',
      validTo: '2026-05-01T00:00:00Z',
    },
    httpUpgradeResult: {
      testedUrl: 'http://example.com/',
      status: 200,
    },
  });
  assert.equal(fail.status, 'FAIL');
  assert.ok(fail.findings.length >= 4);
});

test('installAgentSkill installs SKILL.md and references for project and global targets', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-skill-'));
  try {
    const res = installAgentSkill({
      targetDir: tmpDir,
      agent: 'claude',
      global: false,
    });
    assert.equal(res.scope, 'project');
    assert.equal(res.installed.length, 1);
    assert.equal(res.installed[0].agent, 'claude');
    assert.ok(fs.existsSync(path.join(tmpDir, '.claude', 'skills', 'pre-launch-web-checker', 'SKILL.md')));
    assert.ok(
      fs.existsSync(
        path.join(
          tmpDir,
          '.claude',
          'skills',
          'pre-launch-web-checker',
          'references',
          'security-headers.md'
        )
      )
    );

    const allGlobal = installAgentSkill({
      targetDir: tmpDir,
      agent: 'all',
      global: true,
      homeDir: tmpDir,
    });
    assert.equal(allGlobal.scope, 'global');
    assert.equal(allGlobal.installed.length, 7);
    assert.ok(fs.existsSync(path.join(tmpDir, '.agents', 'skills', 'pre-launch-web-checker', 'SKILL.md')));
    assert.ok(fs.existsSync(path.join(tmpDir, '.cursor', 'skills', 'pre-launch-web-checker', 'SKILL.md')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parseArgs handles install-skill and agent subcommands and buildAgentPrompt includes attribution', async () => {
  const installParsed = parseArgs(['install-skill', '--agent', 'all', '--global']);
  assert.equal(installParsed.options.command, 'install-skill');
  assert.equal(installParsed.options.installAgent, 'all');
  assert.equal(installParsed.options.installGlobal, true);

  const agentParsed = parseArgs(['agent', '--dir', '.', '--prompt', '--handoff', 'claude']);
  assert.equal(agentParsed.options.command, 'agent');
  assert.equal(agentParsed.options.promptOnly, true);
  assert.equal(agentParsed.options.handoffAgent, 'claude');

  // prelaunch-guard binary defaults to interactive agent, with smart routing for audit-only flags
  assert.equal(parseArgs([], 'agent').options.command, 'agent');
  assert.equal(parseArgs(['--dir', '.', '--url', 'http://localhost:3000'], 'agent').options.command, 'agent');
  assert.equal(parseArgs(['audit', '--dir', '.'], 'agent').options.command, 'audit');
  assert.equal(parseArgs(['install-skill', '--global'], 'agent').options.command, 'install-skill');
  assert.equal(parseArgs(['--json'], 'agent').options.command, 'audit');
  assert.equal(parseArgs(['--report', 'html'], 'agent').options.command, 'audit');
  assert.equal(parseArgs(['--baseline', 'baseline.json'], 'agent').options.command, 'audit');
  assert.equal(parseArgs(['--fix'], 'agent').options.command, 'audit');

  // plwc / pre-launch-web-checker binary defaults to audit, with smart routing for agent-only flags
  assert.equal(parseArgs(['--dir', '.'], 'audit').options.command, 'audit');
  assert.equal(parseArgs(['--dir', '.'], 'audit').options.dirExplicit, true);
  assert.equal(parseArgs([], 'agent').options.dirExplicit, undefined);
  assert.equal(parseArgs(['--prompt'], 'audit').options.command, 'agent');
  assert.equal(parseArgs(['--handoff', 'claude'], 'audit').options.command, 'agent');

  // Home/system directory guard, path resolver, and interactive main menu formatting
  assert.equal(isSystemOrHomeDirectory(os.homedir()), true);
  assert.equal(isSystemOrHomeDirectory(path.parse(os.homedir()).root), true);
  assert.equal(isSystemOrHomeDirectory(path.join(os.tmpdir(), 'my-web-project')), false);
  assert.equal(resolveUserPath('"~/my-app"'), path.join(os.homedir(), 'my-app'));

  const menu = formatMainMenu({
    targetDir: os.homedir(),
    detectedAgents: ['claude', 'codex'],
    isHomeOrRoot: true,
    selectedIndex: 0,
    useColor: false,
    maxWidth: 114,
  });
  assert.ok(menu.includes('Prelaunch Guard – Investigator Menu'));
  assert.ok(menu.includes('▸    1. Quick Audit (Folder / Repo)'));
  assert.ok(menu.includes('3. Set Target (Folder / GitHub)'));
  assert.ok(menu.includes('6. AI Prompt & Agent Handoff'));
  assert.ok(menu.includes('↑/↓ Move'));
  assert.ok(menu.includes('Q Exit'));
  assert.ok(menu.includes('home/system'));
  // Every box row has identical visible width so in-place ANSI redraw never wraps
  const menuRows = menu.split('\n');
  assert.ok(menuRows[0].startsWith('╭') && menuRows[0].endsWith('╮'));
  assert.ok(menuRows[menuRows.length - 1].startsWith('╰') && menuRows[menuRows.length - 1].endsWith('╯'));
  assert.ok(menuRows.every((row) => row.length === menuRows[0].length));

  // GitHub repository URL detection, parsing, and CLI arg routing
  assert.equal(isGitRepoUrl('https://github.com/itsZekiee/prelaunch-guard-agent'), true);
  assert.equal(isGitRepoUrl('github.com/owner/repo'), true);
  assert.equal(isGitRepoUrl('github:owner/repo#main'), true);
  assert.equal(isGitRepoUrl('git@github.com:owner/repo.git'), true);
  assert.equal(isGitRepoUrl('./my-local-app'), false);
  assert.equal(isGitRepoUrl('C:\\Users\\hp\\Documents\\app'), false);

  const parsedTree = parseGitRepoSpec('https://github.com/vercel/next.js/tree/canary/examples/hello-world');
  assert.equal(parsedTree.cloneUrl, 'https://github.com/vercel/next.js.git');
  assert.equal(parsedTree.branch, 'canary');
  assert.equal(parsedTree.subdir, 'examples/hello-world');
  assert.equal(parsedTree.displayName, 'github.com/vercel/next.js@canary/examples/hello-world');

  assert.equal(
    parseArgs(['https://github.com/owner/repo'], 'agent').options.repoUrl,
    'https://github.com/owner/repo'
  );
  assert.equal(
    parseArgs(['audit', '--repo', 'https://github.com/owner/repo'], 'agent').options.repoUrl,
    'https://github.com/owner/repo'
  );
  assert.equal(
    parseArgs(['--dir', 'https://github.com/owner/repo'], 'agent').options.repoUrl,
    'https://github.com/owner/repo'
  );

  const repoMenu = formatMainMenu({
    targetDir: '/tmp/fake',
    repoLabel: 'github.com/owner/repo',
    detectedAgents: [],
    isHomeOrRoot: false,
    useColor: false,
    maxWidth: 114,
  });
  assert.ok(repoMenu.includes('Target: github.com/owner/repo (GitHub clone)'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-prompt-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'index.html'), '<html><head><title>Test</title></head><body></body></html>');
    const report = await runAudit({ dir: tmpDir, json: false, timeoutMs: 5000 });
    const prompt = buildAgentPrompt(report);
    assert.ok(prompt.includes(ATTRIBUTION_TEXT));
    assert.ok(prompt.includes('Severity-First Order'));
    assert.ok(prompt.includes('DESIGN SAFEGUARD'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('live local HTTP probe detects exposed /.env while ignoring SPA 200 HTML routes', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/.env') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('STRIPE_SECRET_KEY=sk_test_123456\nDATABASE_URL=postgres://localhost/app\n');
      return;
    }
    // Simulate SPA catch-all returning 200 HTML for all other paths
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><html><body><div id="root">SPA</div></body></html>');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const findings = await probeExposedSensitiveFiles(baseUrl, 4000);
    assert.equal(findings.length, 1);
    assert.ok(findings[0].url?.endsWith('/.env'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
