import { CheckResult, Finding, ProjectContext } from '../types';
export interface SensitiveProbeSpec {
    path: string;
    label: string;
    matchesContent: (body: string, contentType: string) => boolean;
}
/**
 * High-signal sensitive file probes with strict content signatures so SPA HTML catch-alls
 * (HTTP 200 returning index.html) NEVER cause false positives.
 */
export declare const SENSITIVE_FILE_PROBES: SensitiveProbeSpec[];
/**
 * Pure helper to detect mixed-content subresource URLs loaded on an HTTPS page.
 */
export declare function evaluateMixedContentUrls(pageUrl: string, resourceUrls: string[]): Finding[];
/**
 * Static scan for Check #29:
 * - Hardcoded insecure `http://` subresource URLs in markup/CSS
 * - Sensitive files placed inside `public/` / `static/` webroots
 */
export declare function scanMixedContentAndExposureStatic(ctx: ProjectContext): Finding[];
/**
 * Safely probes a live origin for accidentally exposed sensitive files (e.g., /.env, /.git/config).
 */
export declare function probeExposedSensitiveFiles(targetUrl: string, timeoutMs?: number): Promise<Finding[]>;
/**
 * Builds Check #29 result from static findings, live mixed-content URLs, and live probe findings.
 */
export declare function buildMixedContentAndExposureResult(options: {
    staticFindings: Finding[];
    liveMixedFindings?: Finding[];
    liveExposureFindings?: Finding[];
    probedLive: boolean;
}): CheckResult;
