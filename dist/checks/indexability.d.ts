import { CheckResult, Finding, ProjectContext } from '../types';
export interface LiveIndexabilityInput {
    url: string;
    xRobotsTag?: string;
    metaRobotsValues: string[];
    canonicalHrefs: string[];
    robotsTxtContent?: string;
}
/**
 * Checks whether a robots.txt file blocks all crawlers from indexing the root site (`Disallow: /`).
 */
export declare function hasBlanketRobotsDisallow(robotsTxt: string): boolean;
/**
 * Pure evaluator for live indexability & canonical checks (Check #27).
 */
export declare function evaluateLiveIndexability(input: LiveIndexabilityInput): Finding[];
/**
 * Static check for Check #27: Canonical URLs & Accidental noindex Guard.
 */
export declare function checkCanonicalAndIndexabilityStatic(ctx: ProjectContext): CheckResult;
/**
 * Fetches live headers, HTML meta/canonical tags, and /robots.txt when --url is provided without Playwright.
 */
export declare function checkLiveIndexabilityFallback(targetUrl: string, timeoutMs?: number): Promise<Finding[]>;
