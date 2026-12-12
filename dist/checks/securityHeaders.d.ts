import { CheckResult } from '../types';
export interface SecurityHeaderEvalInput {
    url: string;
    headers: Record<string, string>;
}
/**
 * Pure evaluator for HTTP security headers (Check #23).
 */
export declare function evaluateSecurityHeaders(input: SecurityHeaderEvalInput): CheckResult;
/**
 * Fetches HTTP headers directly when --url is provided without Playwright, or returns WARN if no --url.
 */
export declare function checkSecurityHeaders(targetUrl?: string, preFetchedHeaders?: Record<string, string>, timeoutMs?: number): Promise<CheckResult>;
