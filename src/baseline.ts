import fs from 'fs';
import path from 'path';
import { AuditReport, BaselineDiff, CheckResult } from './types';

/**
 * Compares current checks against a previous baseline report's checks.
 */
export function computeBaselineDiff(
  currentChecks: CheckResult[],
  baselineChecks: CheckResult[],
  baselinePath: string
): BaselineDiff {
  const prevByKey = new Map<string, CheckResult>();
  for (const prev of baselineChecks) {
    prevByKey.set(prev.key || String(prev.id), prev);
  }

  const newFailures: CheckResult[] = [];
  const fixedItems: CheckResult[] = [];
  const preExistingFailures: CheckResult[] = [];

  for (const curr of currentChecks) {
    const key = curr.key || String(curr.id);
    const prev = prevByKey.get(key);
    const wasFailed = prev?.status === 'FAIL';
    const isFailed = curr.status === 'FAIL';

    if (isFailed && !wasFailed) {
      newFailures.push(curr);
    } else if (isFailed && wasFailed) {
      preExistingFailures.push(curr);
    } else if (!isFailed && wasFailed && curr.status === 'PASS') {
      fixedItems.push(curr);
    }
  }

  return {
    baselinePath,
    newFailures,
    fixedItems,
    preExistingFailures,
  };
}

/**
 * Loads a saved JSON report file and computes the BaselineDiff.
 */
export function loadAndDiffBaseline(
  currentChecks: CheckResult[],
  baselineFilePath: string
): BaselineDiff {
  const resolved = path.resolve(baselineFilePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Baseline report not found: ${resolved}`);
  }

  let parsed: Partial<AuditReport>;
  try {
    const buf = fs.readFileSync(resolved);
    let rawText: string;
    if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
      rawText = buf.slice(2).toString('utf16le');
    } else if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
      rawText = buf.slice(3).toString('utf8');
    } else {
      rawText = buf.toString('utf8');
    }
    parsed = JSON.parse(rawText) as Partial<AuditReport>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse baseline JSON ${resolved}: ${msg}`);
  }

  if (!Array.isArray(parsed.checks)) {
    throw new Error(`Invalid baseline report ${resolved}: missing "checks" array.`);
  }

  return computeBaselineDiff(currentChecks, parsed.checks, resolved);
}
