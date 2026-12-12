import { CheckResult } from '../types';
export interface ObservedAssetResponse {
    url: string;
    resourceType: string;
    headers: Record<string, string>;
    bodyBytes?: number;
}
export interface CompressionCachingEvalInput {
    url: string;
    documentHeaders: Record<string, string>;
    documentBytes?: number;
    assets?: ObservedAssetResponse[];
}
/**
 * Pure evaluator for Check #26: Asset Compression & Caching Headers.
 */
export declare function evaluateCompressionAndCaching(input: CompressionCachingEvalInput): CheckResult;
/**
 * Direct HTTP fallback when --url is provided without Playwright.
 */
export declare function checkCompressionAndCachingFallback(targetUrl?: string, timeoutMs?: number): Promise<CheckResult>;
