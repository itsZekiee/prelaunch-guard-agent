"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateCoreWebVitals = evaluateCoreWebVitals;
exports.checkCoreWebVitalsFallback = checkCoreWebVitalsFallback;
/**
 * Pure evaluator for Check #25: Full Core Web Vitals (CLS + INP + TTFB).
 */
function evaluateCoreWebVitals(input) {
    const clsThreshold = input.thresholds?.clsThreshold ?? 0.1;
    const inpThresholdMs = input.thresholds?.inpThresholdMs ?? 200;
    const ttfbThresholdMs = input.thresholds?.ttfbThresholdMs ?? 800;
    const hardFindings = [];
    const warnFindings = [];
    const metricSummary = [];
    if (input.cls !== null) {
        const roundedCls = Math.round(input.cls * 1000) / 1000;
        metricSummary.push(`CLS=${roundedCls}`);
        if (roundedCls > clsThreshold) {
            hardFindings.push({
                url: input.url,
                message: `Cumulative Layout Shift (CLS) is ${roundedCls} (exceeds <= ${clsThreshold} budget).`,
                suggestion: 'Reserve explicit width/height or aspect-ratio on images, embeds, and webfont fallbacks to eliminate layout shifts.',
            });
        }
    }
    else {
        warnFindings.push({
            url: input.url,
            message: 'CLS could not be measured (Playwright Chromium required for layout-shift telemetry).',
            suggestion: 'Run with Playwright installed alongside --url to measure CLS.',
        });
    }
    if (input.inpMs !== null) {
        const roundedInp = Math.round(input.inpMs);
        metricSummary.push(`INP=${roundedInp}ms`);
        if (roundedInp > inpThresholdMs) {
            hardFindings.push({
                url: input.url,
                message: `Interaction to Next Paint (INP) is ${roundedInp}ms (exceeds <= ${inpThresholdMs}ms budget).`,
                suggestion: 'Break up long main-thread tasks, defer heavy hydration/scripts, and keep event handlers lightweight.',
            });
        }
    }
    else {
        warnFindings.push({
            url: input.url,
            message: 'INP interaction timing was not observed (Playwright interaction telemetry required).',
            suggestion: 'Run with Playwright installed alongside --url to measure real interaction responsiveness (INP).',
        });
    }
    if (input.ttfbMs !== null) {
        const roundedTtfb = Math.round(input.ttfbMs);
        metricSummary.push(`TTFB=${roundedTtfb}ms`);
        if (roundedTtfb > ttfbThresholdMs) {
            hardFindings.push({
                url: input.url,
                message: `Time to First Byte (TTFB) is ${roundedTtfb}ms (exceeds <= ${ttfbThresholdMs}ms budget).`,
                suggestion: 'Enable edge caching / CDN, optimize server-side data queries, or pre-render static routes.',
            });
        }
    }
    else {
        warnFindings.push({
            url: input.url,
            message: 'TTFB could not be measured.',
        });
    }
    const metricsStr = metricSummary.length > 0 ? metricSummary.join(', ') : 'no metrics captured';
    if (hardFindings.length > 0) {
        return {
            id: 25,
            key: 'core-web-vitals',
            title: 'Core Web Vitals (CLS, INP & TTFB)',
            category: 'Media & Performance',
            severity: 'high',
            status: 'FAIL',
            affectsDesign: false,
            mode: input.cls !== null ? 'browser' : 'hybrid',
            extended: true,
            summary: `Core Web Vitals budget exceeded (${metricsStr}).`,
            findings: [...hardFindings, ...warnFindings],
        };
    }
    if (warnFindings.length > 0) {
        return {
            id: 25,
            key: 'core-web-vitals',
            title: 'Core Web Vitals (CLS, INP & TTFB)',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: input.cls !== null ? 'browser' : 'hybrid',
            extended: true,
            summary: `Partial Core Web Vitals measured (${metricsStr}); full browser telemetry needed for remaining vitals.`,
            findings: warnFindings,
        };
    }
    return {
        id: 25,
        key: 'core-web-vitals',
        title: 'Core Web Vitals (CLS, INP & TTFB)',
        category: 'Media & Performance',
        severity: 'high',
        status: 'PASS',
        affectsDesign: false,
        mode: 'browser',
        extended: true,
        summary: `Core Web Vitals within target budgets (${metricsStr}).`,
        findings: [],
    };
}
/**
 * Fallback live TTFB probe when --url is provided without Playwright.
 */
async function checkCoreWebVitalsFallback(targetUrl, thresholds, timeoutMs = 8000) {
    if (!targetUrl) {
        return {
            id: 25,
            key: 'core-web-vitals',
            title: 'Core Web Vitals (CLS, INP & TTFB)',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: 'Core Web Vitals measurement skipped (no --url provided).',
            findings: [
                {
                    message: 'Pass --url <http://...> (with Playwright for CLS & INP) to audit CLS, INP, and TTFB.',
                    suggestion: 'Run with --url against your running server or staging deployment.',
                },
            ],
        };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const start = performance.now();
        const res = await fetch(targetUrl, { method: 'GET', redirect: 'follow', signal: controller.signal });
        const ttfbMs = Math.round(performance.now() - start);
        return evaluateCoreWebVitals({
            url: res.url || targetUrl,
            cls: null,
            inpMs: null,
            ttfbMs,
            thresholds,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
            id: 25,
            key: 'core-web-vitals',
            title: 'Core Web Vitals (CLS, INP & TTFB)',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'hybrid',
            extended: true,
            summary: `Could not measure TTFB for ${targetUrl}: ${msg}`,
            findings: [
                {
                    url: targetUrl,
                    message: `Failed to fetch ${targetUrl}: ${msg}`,
                    suggestion: 'Verify the server is reachable and retry with --url.',
                },
            ],
        };
    }
    finally {
        clearTimeout(timer);
    }
}
