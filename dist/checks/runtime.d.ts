import { CapturedScreenshot, CheckResult, Finding, ProjectContext } from '../types';
export interface RuntimeAuditOptions {
    targetUrl?: string;
    timeoutMs?: number;
    lcpThresholdMs?: number;
    clsThreshold?: number;
    inpThresholdMs?: number;
    ttfbThresholdMs?: number;
    tlsMinDaysRemaining?: number;
    crawl?: boolean;
    maxCrawlPages?: number;
    captureScreenshots?: boolean;
}
export interface RuntimeAuditOutput {
    playwrightAvailable: boolean;
    loadSpeed: CheckResult;
    colorContrast: CheckResult;
    mobileTest: CheckResult;
    brokenLinks: CheckResult;
    multiPageCrawl: CheckResult;
    runtimeErrors: CheckResult;
    securityHeaders: CheckResult;
    coreWebVitals: CheckResult;
    compressionCaching: CheckResult;
    cookieSecurity?: CheckResult;
    tlsAndRedirects: CheckResult;
    liveHttpsOverride?: CheckResult;
    liveImgAltFindings?: Finding[];
    liveIndexabilityFindings?: Finding[];
    liveMixedContentFindings?: Finding[];
    liveExposureFindings?: Finding[];
    probedLive: boolean;
    crawledUrls: string[];
    screenshots: CapturedScreenshot[];
}
/**
 * Static fallback for Check #13: flag known low-contrast utility classes or light-on-white hex pairs
 */
export declare function checkColorContrastStatic(ctx: ProjectContext): CheckResult;
/**
 * Static check for Check #14: viewport meta tag
 */
export declare function checkMobileViewportStatic(ctx: ProjectContext): {
    hasViewport: boolean;
    sourceFile?: string;
};
/**
 * Static scan for Check #16: placeholder or dead href attributes
 */
export declare function checkBrokenLinksStatic(ctx: ProjectContext): Finding[];
/**
 * Runs Playwright browser checks (#12, #13, #14, #16, #21, #22, #23 + live #4 & #10)
 * when --url is provided and Playwright is available; otherwise gracefully falls back.
 */
export declare function runRuntimeChecks(ctx: ProjectContext, options?: RuntimeAuditOptions): Promise<RuntimeAuditOutput>;
