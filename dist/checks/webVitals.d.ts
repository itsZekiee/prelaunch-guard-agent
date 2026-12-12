import { CheckResult } from '../types';
export interface CoreWebVitalsThresholds {
    clsThreshold?: number;
    inpThresholdMs?: number;
    ttfbThresholdMs?: number;
}
export interface CoreWebVitalsEvalInput {
    url: string;
    cls: number | null;
    inpMs: number | null;
    ttfbMs: number | null;
    thresholds?: CoreWebVitalsThresholds;
}
/**
 * Pure evaluator for Check #25: Full Core Web Vitals (CLS + INP + TTFB).
 */
export declare function evaluateCoreWebVitals(input: CoreWebVitalsEvalInput): CheckResult;
/**
 * Fallback live TTFB probe when --url is provided without Playwright.
 */
export declare function checkCoreWebVitalsFallback(targetUrl?: string, thresholds?: CoreWebVitalsThresholds, timeoutMs?: number): Promise<CheckResult>;
