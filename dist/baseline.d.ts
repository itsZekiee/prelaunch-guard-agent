import { BaselineDiff, CheckResult } from './types';
/**
 * Compares current checks against a previous baseline report's checks.
 */
export declare function computeBaselineDiff(currentChecks: CheckResult[], baselineChecks: CheckResult[], baselinePath: string): BaselineDiff;
/**
 * Loads a saved JSON report file and computes the BaselineDiff.
 */
export declare function loadAndDiffBaseline(currentChecks: CheckResult[], baselineFilePath: string): BaselineDiff;
