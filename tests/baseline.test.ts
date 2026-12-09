import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeBaselineDiff, loadAndDiffBaseline } from '../src/baseline';
import { formatHtmlReport } from '../src/reporters/html';
import { ATTRIBUTION_TEXT } from '../src/banner';
import { calculateLaunchScore, runAudit } from '../src/index';
import { CheckResult } from '../src/types';

function makeCheck(id: number, key: string, status: CheckResult['status']): CheckResult {
  return {
    id,
    key,
    title: key,
    category: 'SEO & Metadata',
    severity: 'high',
    status,
    affectsDesign: false,
    mode: 'static',
    summary: `${key}: ${status}`,
    findings: status === 'FAIL' ? [{ message: `${key} failed` }] : [],
  };
}

test('computeBaselineDiff accurately identifies new regressions, fixed items, and pre-existing failures', () => {
  const baseline: CheckResult[] = [
    makeCheck(1, 'privacy-policy', 'FAIL'),
    makeCheck(2, 'terms-page', 'FAIL'),
    makeCheck(8, 'favicon', 'PASS'),
    makeCheck(9, 'sitemap-and-robots', 'PASS'),
  ];

  const current: CheckResult[] = [
    makeCheck(1, 'privacy-policy', 'FAIL'),    // Pre-existing failure
    makeCheck(2, 'terms-page', 'PASS'),        // Fixed!
    makeCheck(8, 'favicon', 'FAIL'),           // New regression!
    makeCheck(9, 'sitemap-and-robots', 'PASS'),// Still passing
  ];

  const diff = computeBaselineDiff(current, baseline, 'baseline.json');
  assert.equal(diff.newFailures.length, 1);
  assert.equal(diff.newFailures[0].key, 'favicon');

  assert.equal(diff.fixedItems.length, 1);
  assert.equal(diff.fixedItems[0].key, 'terms-page');

  assert.equal(diff.preExistingFailures.length, 1);
  assert.equal(diff.preExistingFailures[0].key, 'privacy-policy');
});

test('loadAndDiffBaseline reads baseline JSON file and HTML report includes attribution & score', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plwc-base-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'index.html'),
      '<!doctype html><html><head><title>Test</title><meta name="description" content="Desc"></head><body><button>Go</button></body></html>'
    );

    const firstReport = await runAudit({ dir: tmpDir, json: true, timeoutMs: 5000 });
    const baselinePath = path.join(tmpDir, 'baseline.json');
    fs.writeFileSync(baselinePath, JSON.stringify(firstReport, null, 2));

    // Second run with no changes -> 0 new regressions
    const secondReport = await runAudit({
      dir: tmpDir,
      json: false,
      timeoutMs: 5000,
      baselinePath,
    });
    assert.ok(secondReport.baselineDiff);
    assert.equal(secondReport.baselineDiff.newFailures.length, 0);
    assert.equal(secondReport.baselineDiff.preExistingFailures.length, firstReport.summary.failed);

    // Direct loadAndDiffBaseline test
    const loaded = loadAndDiffBaseline(secondReport.checks, baselinePath);
    assert.equal(loaded.newFailures.length, 0);

    // HTML report verification (HTML-escaped '&' renders as exact attribution text)
    const html = formatHtmlReport(secondReport);
    assert.ok(html.includes(ATTRIBUTION_TEXT.replace(/&/g, '&amp;')));
    assert.ok(html.includes('Launch Score / 100'));
    assert.ok(html.includes('Baseline Diff Summary'));

    // Score calculation bounds
    assert.ok(secondReport.score >= 0 && secondReport.score <= 100);
    assert.equal(calculateLaunchScore([makeCheck(1, 'a', 'PASS'), makeCheck(2, 'b', 'SKIPPED')]), 100);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
