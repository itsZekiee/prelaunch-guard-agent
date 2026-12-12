import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  compositeOver,
  evaluateWCAGAA,
  getContrastRatio,
  getRelativeLuminance,
  parseColor,
} from '../src/checks/contrast';
import { scanContentForSecrets } from '../src/checks/security';
import { ATTRIBUTION_TEXT, formatBanner } from '../src/banner';
import { runAudit } from '../src/index';

test('parseColor parses hex, rgb, rgba, and named colors', () => {
  assert.deepEqual(parseColor('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(parseColor('#000000'), { r: 0, g: 0, b: 0, a: 1 });
  assert.deepEqual(parseColor('rgb(17, 34, 51)'), { r: 17, g: 34, b: 51, a: 1 });
  assert.deepEqual(parseColor('rgba(0, 0, 0, 0.5)'), { r: 0, g: 0, b: 0, a: 0.5 });
  assert.deepEqual(parseColor('white'), { r: 255, g: 255, b: 255, a: 1 });
  assert.equal(parseColor('not-a-color'), null);
});

test('WCAG 2.1 relative luminance and contrast ratio match standard benchmarks', () => {
  const black = parseColor('#000000')!;
  const white = parseColor('#ffffff')!;

  assert.equal(getRelativeLuminance(black), 0);
  assert.equal(getRelativeLuminance(white), 1);
  assert.equal(Math.round(getContrastRatio(black, white) * 100) / 100, 21);

  // Mid gray #767676 on white is the classic WCAG AA boundary (~4.54:1)
  const aaGray = parseColor('#767676')!;
  const aaEval = evaluateWCAGAA(aaGray, white, 16, 400);
  assert.equal(aaEval.passesAA, true);
  assert.ok(aaEval.ratio >= 4.5);

  // Light gray #cccccc on white fails normal and large text (~1.61:1)
  const lightGray = parseColor('#cccccc')!;
  const failEval = evaluateWCAGAA(lightGray, white, 16, 400);
  assert.equal(failEval.passesAA, false);
  assert.equal(failEval.required, 4.5);

  // Large bold text (>= 18.66px bold) only requires 3.0:1 (#949494 on white is ~3.03:1)
  const largeGray = parseColor('#949494')!;
  const normalFail = evaluateWCAGAA(largeGray, white, 16, 400);
  const largePass = evaluateWCAGAA(largeGray, white, 19, 700);
  assert.equal(normalFail.passesAA, false);
  assert.equal(largePass.passesAA, true);
  assert.equal(largePass.required, 3.0);
});

test('compositeOver blends translucent foreground over opaque background', () => {
  const semiBlack = { r: 0, g: 0, b: 0, a: 0.5 };
  const white = { r: 255, g: 255, b: 255, a: 1 };
  const blended = compositeOver(semiBlack, white);
  assert.equal(blended.r, 128);
  assert.equal(blended.g, 128);
  assert.equal(blended.b, 128);
  assert.equal(blended.a, 1);
});

test('scanContentForSecrets flags hardcoded keys, PEM blocks, and sensitive public env vars with line numbers', () => {
  // Construct synthetic test tokens dynamically so GitHub Push Protection never flags test fixtures
  const fakeStripe = ['sk', 'live', '51AbCdEfGhIjKlMnOpQrStUv'].join('_');
  const fakeGoogle = ['AIza', 'SyD-1234567890abcdef1234567890abcde'].join('');
  const fakeAws = ['AKIA', '1234567890ABCDEF'].join('');
  const fakeGh = ['ghp', '1234567890abcdef1234567890abcdef1234'].join('_');
  const fakePem = ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('');

  const sampleClientFile = [
    'const apiUrl = process.env.NEXT_PUBLIC_API_URL;',
    'const badEnv = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;',
    `const stripe = "${fakeStripe}";`,
    `const google = "${fakeGoogle}";`,
    `const aws = "${fakeAws}";`,
    `const gh = "${fakeGh}";`,
    `const pem = "${fakePem}";`,
  ].join('\n');

  const findings = scanContentForSecrets('src/components/Checkout.tsx', sampleClientFile);
  assert.ok(findings.length >= 6, `Expected at least 6 secret findings, got ${findings.length}`);

  const lines = findings.map((f) => f.line);
  assert.ok(lines.includes(2), 'Should flag line 2 (NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY)');
  assert.ok(lines.includes(3), 'Should flag line 3 (Stripe live key)');
  assert.ok(lines.includes(4), 'Should flag line 4 (Google API key)');
  assert.ok(lines.includes(5), 'Should flag line 5 (AWS key)');
  assert.ok(lines.includes(6), 'Should flag line 6 (GitHub PAT)');
  assert.ok(lines.includes(7), 'Should flag line 7 (PEM private key)');

  // Clean client code should produce 0 findings
  const cleanFile = 'export const appName = process.env.NEXT_PUBLIC_APP_NAME || "Demo";';
  assert.equal(scanContentForSecrets('src/config.ts', cleanFile).length, 0);
});

test('banner always includes mandatory attribution text', () => {
  assert.equal(
    ATTRIBUTION_TEXT,
    'developed by buildwithzeke & zypher studio - developer group'
  );
  assert.ok(formatBanner(false).includes(ATTRIBUTION_TEXT));
  assert.ok(formatBanner(true).includes(ATTRIBUTION_TEXT));
});

test('runAudit returns all 20 checks and flags missing items accurately on a fixture project', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-fixture-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      `<!doctype html>
<html>
<head>
  <title>Demo App</title>
  <meta name="description" content="A demo web app for pre-launch auditing.">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
  <img src="/hero.png">
  <a href="#">Broken Placeholder</a>
  <button>Get Started</button>
</body>
</html>`
    );

    const report = await runAudit({
      dir: tmpDir,
      json: false,
      timeoutMs: 5000,
    });

    assert.equal(report.attribution, ATTRIBUTION_TEXT);
    assert.equal(report.checks.length, 30);
    assert.equal(report.summary.total, 30);
    assert.ok(report.score >= 0 && report.score <= 100);

    const byId = new Map(report.checks.map((c) => [c.id, c]));
    assert.equal(byId.get(1)?.status, 'FAIL'); // Missing privacy policy
    assert.equal(byId.get(2)?.status, 'FAIL'); // Missing terms page
    assert.equal(byId.get(3)?.status, 'PASS'); // No exposed secrets
    assert.equal(byId.get(5)?.status, 'PASS'); // No tracking scripts -> cookie banner not required
    assert.equal(byId.get(6)?.status, 'PASS'); // Meta title & description present
    assert.equal(byId.get(10)?.status, 'FAIL'); // <img> missing alt
    assert.equal(byId.get(12)?.status, 'WARN'); // LCP needs --url
    assert.equal(byId.get(15)?.status, 'FAIL'); // Missing 404 page
    assert.equal(byId.get(16)?.status, 'FAIL'); // Dead href="#"
    assert.equal(byId.get(20)?.status, 'PASS'); // Has CTA button
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
