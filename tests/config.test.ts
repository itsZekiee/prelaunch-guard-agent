import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyIgnoreChecks, loadConfig, parseConfigObject } from '../src/config';
import { applySafeFixes } from '../src/fixer';
import { evaluateSecurityHeaders } from '../src/checks/securityHeaders';
import { checkProductionHygiene } from '../src/checks/hygiene';
import { createProjectContext } from '../src/utils';
import { CheckResult } from '../src/types';

test('parseConfigObject validates options and applies defaults', () => {
  const cfg = parseConfigObject({
    maxImageSizeKb: 500,
    lcpThresholdMs: 3000,
    maxCrawlPages: 15,
    ignoreChecks: ['cookie-banner', { check: 'analytics', reason: 'Internal tool' }],
    ignorePaths: ['legacy/**'],
  });

  assert.equal(cfg.maxImageSizeKb, 500);
  assert.equal(cfg.lcpThresholdMs, 3000);
  assert.equal(cfg.maxCrawlPages, 15);
  assert.equal(cfg.ignoreChecks.length, 2);
  assert.deepEqual(cfg.ignorePaths, ['legacy/**']);

  assert.throws(() => parseConfigObject({ maxImageSizeKb: -10 }), /maxImageSizeKb/);
});

test('loadConfig auto-discovers .prelaunchrc.json and applyIgnoreChecks marks waived items SKIPPED', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-cfg-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, '.prelaunchrc.json'),
      JSON.stringify({
        maxImageSizeKb: 300,
        ignoreChecks: [
          'analytics',
          { check: 5, reason: 'No marketing trackers used' },
        ],
      })
    );

    const { config, configPath } = loadConfig(tmpDir);
    assert.ok(configPath?.endsWith('.prelaunchrc.json'));
    assert.equal(config.maxImageSizeKb, 300);

    const sampleChecks: CheckResult[] = [
      {
        id: 5,
        key: 'cookie-banner',
        title: 'Cookie banner',
        category: 'Legal & Privacy',
        status: 'FAIL',
        affectsDesign: true,
        mode: 'static',
        summary: 'Missing cookie banner',
        findings: [{ message: 'Missing' }],
      },
      {
        id: 19,
        key: 'analytics',
        title: 'Analytics',
        category: 'UX, Links & Forms',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'Missing analytics',
        findings: [{ message: 'Missing' }],
      },
    ];

    const updated = applyIgnoreChecks(sampleChecks, config.ignoreChecks);
    assert.equal(updated[0].status, 'SKIPPED');
    assert.equal(updated[0].skippedReason, 'No marketing trackers used');
    assert.equal(updated[1].status, 'SKIPPED');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('applySafeFixes scaffolds non-design boilerplate and never touches design items', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-fix-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      '<!doctype html><html><head><title>App</title></head><body><h1>Hello</h1></body></html>'
    );

    const ctx = createProjectContext(tmpDir);
    const designFail: CheckResult = {
      id: 13,
      key: 'color-contrast',
      title: 'Color contrast',
      category: 'Accessibility & Mobile',
      status: 'FAIL',
      affectsDesign: true,
      mode: 'static',
      summary: 'Low contrast',
      findings: [],
    };

    const result = applySafeFixes(ctx, [designFail]);
    assert.ok(fs.existsSync(path.join(tmpDir, 'robots.txt')));
    assert.ok(fs.existsSync(path.join(tmpDir, 'sitemap.xml')));
    assert.ok(fs.existsSync(path.join(tmpDir, '.gitignore')));

    const updatedHtml = fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
    assert.ok(updatedHtml.includes('name="viewport"'));

    const gi = fs.readFileSync(path.join(tmpDir, '.gitignore'), 'utf8');
    assert.ok(gi.includes('.env'));
    assert.ok(gi.includes('.env.local'));

    // Design safeguard verified
    assert.equal(result.skippedDesignItems.length, 1);
    assert.equal(result.skippedDesignItems[0].key, 'color-contrast');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('evaluateSecurityHeaders flags missing headers and passes complete headers', () => {
  const missing = evaluateSecurityHeaders({
    url: 'https://example.com',
    headers: {},
  });
  assert.equal(missing.status, 'FAIL');
  assert.equal(missing.findings.length, 5);

  const complete = evaluateSecurityHeaders({
    url: 'https://example.com',
    headers: {
      'content-security-policy': "default-src 'self'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
    },
  });
  assert.equal(complete.status, 'PASS');
});

test('checkProductionHygiene flags leftover debugger statements and missing .gitignore', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-hygiene-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'app.js'), 'function run() {\n  debugger;\n}\n');
    const ctx = createProjectContext(tmpDir);
    const res = checkProductionHygiene(ctx, { runNpmAudit: false });
    assert.equal(res.status, 'FAIL');
    assert.ok(res.findings.some((f) => f.message.includes('debugger')));
    assert.ok(res.findings.some((f) => f.file === '.gitignore'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
