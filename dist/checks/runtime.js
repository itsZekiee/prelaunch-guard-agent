"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkColorContrastStatic = checkColorContrastStatic;
exports.checkMobileViewportStatic = checkMobileViewportStatic;
exports.checkBrokenLinksStatic = checkBrokenLinksStatic;
exports.runRuntimeChecks = runRuntimeChecks;
const utils_1 = require("../utils");
const compressionCaching_1 = require("./compressionCaching");
const contrast_1 = require("./contrast");
const cookieSecurity_1 = require("./cookieSecurity");
const crawler_1 = require("./crawler");
const indexability_1 = require("./indexability");
const mixedContentAndExposure_1 = require("./mixedContentAndExposure");
const securityHeaders_1 = require("./securityHeaders");
const tlsAndRedirects_1 = require("./tlsAndRedirects");
const webVitals_1 = require("./webVitals");
function tryLoadPlaywright() {
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        return require('playwright');
    }
    catch {
        return null;
    }
}
/**
 * Static fallback for Check #13: flag known low-contrast utility classes or light-on-white hex pairs
 */
function checkColorContrastStatic(ctx) {
    const findings = [];
    const lowContrastUtilityRegex = /\btext-(?:gray|slate|zinc|neutral|stone)-(?:100|200|300)\b/g;
    const lightHexColorRegex = /(?:^|[;{\s])color\s*:\s*(#[a-fA-F0-9]{3,6})\b/g;
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (/bg-(?:black|slate-[789]00|gray-[789]00|zinc-[789]00|neutral-[789]00|dark)/i.test(line)) {
                continue;
            }
            lowContrastUtilityRegex.lastIndex = 0;
            let match;
            while ((match = lowContrastUtilityRegex.exec(line)) !== null) {
                const before = line.slice(Math.max(0, match.index - 5), match.index);
                if (before.endsWith('dark:'))
                    continue;
                findings.push({
                    file: file.relPath,
                    line: i + 1,
                    message: `Potential low-contrast utility class "${match[0]}" on light background.`,
                    suggestion: 'Use a darker text shade (e.g., text-gray-600 or text-slate-700) to achieve >= 4.5:1 WCAG AA contrast.',
                });
            }
        }
        if (file.ext === '.css' || file.ext === '.scss') {
            const white = { r: 255, g: 255, b: 255, a: 1 };
            lightHexColorRegex.lastIndex = 0;
            let m;
            while ((m = lightHexColorRegex.exec(content)) !== null) {
                const parsed = (0, contrast_1.parseColor)(m[1]);
                if (!parsed)
                    continue;
                const evalResult = (0, contrast_1.evaluateWCAGAA)(parsed, white, 16, 400);
                if (!evalResult.passesAA && parsed.r > 150 && parsed.g > 150 && parsed.b > 150) {
                    findings.push({
                        file: file.relPath,
                        line: (0, utils_1.getLineNumber)(content, m.index),
                        message: `Light text color ${m[1]} has only ${evalResult.ratio}:1 contrast against white (requires >= 4.5:1).`,
                        suggestion: 'Darken the text color or ensure it is strictly rendered on a dark background.',
                    });
                }
            }
        }
    }
    if (findings.length > 0) {
        return {
            id: 13,
            key: 'color-contrast',
            title: 'Color contrast (Autonomous WCAG AA)',
            category: 'Accessibility & Mobile',
            severity: 'high',
            status: 'FAIL',
            affectsDesign: true,
            mode: 'static',
            summary: `Static scan flagged ${findings.length} potential low-contrast text style(s). Pass --url for full computed WCAG AA verification.`,
            findings: findings.slice(0, 25),
        };
    }
    return {
        id: 13,
        key: 'color-contrast',
        title: 'Color contrast (Autonomous WCAG AA)',
        category: 'Accessibility & Mobile',
        severity: 'high',
        status: 'WARN',
        affectsDesign: true,
        mode: 'static',
        summary: 'No obvious low-contrast classes detected statically, but full computed WCAG AA contrast requires --url with Playwright.',
        findings: [
            {
                message: 'Runtime computed color contrast was not executed (no --url or Playwright unavailable).',
                suggestion: 'Run with --url http://localhost:3000 (with playwright installed) for full WCAG AA contrast checks.',
            },
        ],
    };
}
/**
 * Static check for Check #14: viewport meta tag
 */
function checkMobileViewportStatic(ctx) {
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (/<meta\b[^>]*name\s*=\s*['"]viewport['"][^>]*width\s*=\s*device-width/i.test(content) ||
            /<meta\b[^>]*width\s*=\s*device-width[^>]*name\s*=\s*['"]viewport['"]/i.test(content) ||
            /export\s+const\s+viewport\b/i.test(content)) {
            return { hasViewport: true, sourceFile: file.relPath };
        }
    }
    return { hasViewport: false };
}
/**
 * Static scan for Check #16: placeholder or dead href attributes
 */
function checkBrokenLinksStatic(ctx) {
    const findings = [];
    const deadHrefRegex = /<a\b[^>]*\bhref\s*=\s*(['"])(.*?)\1/gi;
    for (const file of (0, utils_1.getMarkupFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        deadHrefRegex.lastIndex = 0;
        let match;
        while ((match = deadHrefRegex.exec(content)) !== null) {
            const href = (match[2] || '').trim();
            const isDead = href === '#' ||
                href === '' ||
                /^javascript\s*:\s*void\s*\(0\)/i.test(href) ||
                /^#?todo$/i.test(href) ||
                /^https?:\/\/(?:example\.com|localhost:\d+)/i.test(href);
            if (isDead) {
                findings.push({
                    file: file.relPath,
                    line: (0, utils_1.getLineNumber)(content, match.index),
                    message: `Placeholder or dead link detected: href="${href}"`,
                    suggestion: 'Replace with a valid destination URL or use a <button> for JS actions.',
                });
            }
        }
    }
    return findings;
}
async function checkUrlStatus(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        let res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
        if (res.status === 405 || res.status === 403 || res.status === 501) {
            res = await fetch(url, { method: 'GET', redirect: 'follow', signal: controller.signal });
        }
        return { ok: res.status < 400, status: res.status };
    }
    catch {
        return { ok: false, status: 0 };
    }
    finally {
        clearTimeout(timer);
    }
}
async function evaluatePageContrast(page, pageUrl) {
    const rawContrastNodes = await page.evaluate(() => {
        const results = [];
        const buildSelector = (el) => {
            if (el.id)
                return `#${el.id}`;
            const tag = el.tagName.toLowerCase();
            const cls = typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
                : '';
            return `${tag}${cls}`;
        };
        const elements = Array.from(document.querySelectorAll('body *')).slice(0, 400);
        for (const el of elements) {
            const htmlEl = el;
            const directText = Array.from(el.childNodes)
                .filter((n) => n.nodeType === Node.TEXT_NODE)
                .map((n) => (n.textContent || '').trim())
                .join(' ')
                .trim();
            if (!directText)
                continue;
            const style = window.getComputedStyle(htmlEl);
            if (style.display === 'none' ||
                style.visibility === 'hidden' ||
                parseFloat(style.opacity) === 0) {
                continue;
            }
            const rect = htmlEl.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0)
                continue;
            const bgStack = [];
            let cur = el;
            while (cur) {
                const curBg = window.getComputedStyle(cur).backgroundColor;
                if (curBg && curBg !== 'rgba(0, 0, 0, 0)' && curBg !== 'transparent') {
                    bgStack.push(curBg);
                }
                cur = cur.parentElement;
            }
            bgStack.push('rgb(255, 255, 255)');
            results.push({
                selector: buildSelector(el),
                text: directText.slice(0, 50),
                color: style.color,
                bgStack,
                fontSize: parseFloat(style.fontSize) || 16,
                fontWeight: style.fontWeight || '400',
            });
        }
        return results;
    });
    const findings = [];
    for (const node of rawContrastNodes) {
        const fg = (0, contrast_1.parseColor)(node.color);
        if (!fg)
            continue;
        let effectiveBg = { r: 255, g: 255, b: 255, a: 1 };
        for (let i = node.bgStack.length - 1; i >= 0; i--) {
            const layer = (0, contrast_1.parseColor)(node.bgStack[i]);
            if (layer) {
                effectiveBg = (0, contrast_1.compositeOver)(layer, effectiveBg);
            }
        }
        const evaluation = (0, contrast_1.evaluateWCAGAA)(fg, effectiveBg, node.fontSize, node.fontWeight);
        if (!evaluation.passesAA) {
            findings.push({
                url: pageUrl,
                selector: node.selector,
                message: `"${node.text}" has contrast ratio ${evaluation.ratio}:1 (needs >= ${evaluation.required}:1; fg ${(0, contrast_1.formatRgb)(fg)} on bg ${(0, contrast_1.formatRgb)(effectiveBg)})`,
                suggestion: 'Increase foreground/background luminance contrast to meet WCAG 2.1 AA.',
            });
        }
    }
    return { totalChecked: rawContrastNodes.length, findings };
}
async function evaluatePageMobileOverflow(page) {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(250);
    return page.evaluate(() => {
        const hasViewportMeta = Boolean(document.querySelector('meta[name="viewport"][content*="width=device-width"]'));
        const scrollWidth = document.documentElement.scrollWidth;
        const innerWidth = window.innerWidth;
        const overflowingSelectors = [];
        if (scrollWidth > innerWidth) {
            const all = Array.from(document.querySelectorAll('body *')).slice(0, 300);
            for (const el of all) {
                const rect = el.getBoundingClientRect();
                if (rect.right > innerWidth + 1) {
                    const tag = el.tagName.toLowerCase();
                    const id = el.id ? `#${el.id}` : '';
                    overflowingSelectors.push(`${tag}${id} (right=${Math.round(rect.right)}px)`);
                    if (overflowingSelectors.length >= 5)
                        break;
                }
            }
        }
        return { hasViewportMeta, scrollWidth, innerWidth, overflowingSelectors };
    });
}
async function tryCaptureScreenshot(page, label, url, viewport) {
    if (!page.screenshot)
        return null;
    try {
        const buf = await page.screenshot({ type: 'jpeg', quality: 60, fullPage: false });
        return {
            label,
            url,
            viewport,
            mimeType: 'image/jpeg',
            base64: buf.toString('base64'),
        };
    }
    catch {
        return null;
    }
}
/**
 * Runs Playwright browser checks (#12, #13, #14, #16, #21, #22, #23 + live #4 & #10)
 * when --url is provided and Playwright is available; otherwise gracefully falls back.
 */
async function runRuntimeChecks(ctx, options = {}) {
    const { targetUrl, timeoutMs = 15000, lcpThresholdMs = 2500, clsThreshold = 0.1, inpThresholdMs = 200, ttfbThresholdMs = 800, tlsMinDaysRemaining = 14, crawl = false, maxCrawlPages = 10, captureScreenshots = false, } = options;
    const staticViewport = checkMobileViewportStatic(ctx);
    const staticLinkFindings = checkBrokenLinksStatic(ctx);
    const fallbackOutput = async (reason, playwrightAvailable) => {
        const httpTimeout = Math.min(timeoutMs, 8000);
        const [securityHeaders, coreWebVitals, compressionCaching, tlsAndRedirects, liveIndexabilityFindings, liveExposureFindings, setCookies,] = await Promise.all([
            (0, securityHeaders_1.checkSecurityHeaders)(targetUrl, undefined, httpTimeout),
            (0, webVitals_1.checkCoreWebVitalsFallback)(targetUrl, { clsThreshold, inpThresholdMs, ttfbThresholdMs }, httpTimeout),
            (0, compressionCaching_1.checkCompressionAndCachingFallback)(targetUrl, httpTimeout),
            (0, tlsAndRedirects_1.checkTlsAndRedirects)(targetUrl, {
                minDaysRemaining: tlsMinDaysRemaining,
                timeoutMs: httpTimeout,
            }),
            targetUrl ? (0, indexability_1.checkLiveIndexabilityFallback)(targetUrl, httpTimeout) : Promise.resolve(undefined),
            targetUrl ? (0, mixedContentAndExposure_1.probeExposedSensitiveFiles)(targetUrl, httpTimeout) : Promise.resolve(undefined),
            targetUrl ? (0, cookieSecurity_1.fetchSetCookieHeaders)(targetUrl, httpTimeout) : Promise.resolve(null),
        ]);
        const cookieSecurity = targetUrl && setCookies !== null
            ? (0, cookieSecurity_1.evaluateCookieSecurity)({ url: targetUrl, setCookieHeaders: setCookies })
            : undefined;
        return {
            playwrightAvailable,
            probedLive: Boolean(targetUrl),
            crawledUrls: [],
            screenshots: [],
            coreWebVitals,
            compressionCaching,
            cookieSecurity,
            tlsAndRedirects,
            liveIndexabilityFindings,
            liveExposureFindings,
            loadSpeed: {
                id: 12,
                key: 'load-speed-lcp',
                title: `Load speed (LCP <= ${(lcpThresholdMs / 1000).toFixed(1)}s)`,
                category: 'Media & Performance',
                severity: 'high',
                status: 'WARN',
                affectsDesign: false,
                mode: 'static',
                summary: `LCP measurement skipped (${reason}).`,
                findings: [
                    {
                        message: `Runtime LCP check could not run: ${reason}.`,
                        suggestion: 'Pass --url http://localhost:3000 with Playwright installed to measure Largest Contentful Paint.',
                    },
                ],
            },
            colorContrast: checkColorContrastStatic(ctx),
            mobileTest: staticViewport.hasViewport
                ? {
                    id: 14,
                    key: 'test-on-mobile',
                    title: 'Test on mobile',
                    category: 'Accessibility & Mobile',
                    severity: 'high',
                    status: 'WARN',
                    affectsDesign: true,
                    mode: 'static',
                    summary: `Viewport meta tag found (${staticViewport.sourceFile}), but live 375x812 overflow check skipped (${reason}).`,
                    findings: [
                        {
                            message: `Mobile overflow check could not run: ${reason}.`,
                            suggestion: 'Run with --url http://localhost:3000 (with Playwright) to verify no horizontal overflow at 375x812.',
                        },
                    ],
                }
                : {
                    id: 14,
                    key: 'test-on-mobile',
                    title: 'Test on mobile',
                    category: 'Accessibility & Mobile',
                    severity: 'high',
                    status: 'FAIL',
                    affectsDesign: true,
                    mode: 'static',
                    summary: 'Missing <meta name="viewport" content="width=device-width, initial-scale=1"> tag.',
                    findings: [
                        {
                            message: 'No responsive viewport meta tag detected.',
                            suggestion: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to your document <head> (or run with --fix).',
                        },
                    ],
                },
            brokenLinks: staticLinkFindings.length > 0
                ? {
                    id: 16,
                    key: 'broken-links',
                    title: 'Broken links',
                    category: 'UX, Links & Forms',
                    severity: 'high',
                    status: 'FAIL',
                    affectsDesign: false,
                    mode: 'static',
                    summary: `Found ${staticLinkFindings.length} placeholder/dead href(s) in static markup.`,
                    findings: staticLinkFindings,
                }
                : {
                    id: 16,
                    key: 'broken-links',
                    title: 'Broken links',
                    category: 'UX, Links & Forms',
                    severity: 'high',
                    status: 'WARN',
                    affectsDesign: false,
                    mode: 'static',
                    summary: `No dead placeholder hrefs found statically; live HTTP link verification skipped (${reason}).`,
                    findings: [
                        {
                            message: `Live link HTTP verification skipped: ${reason}.`,
                            suggestion: 'Pass --url to verify all live internal and external links return HTTP < 400.',
                        },
                    ],
                },
            multiPageCrawl: {
                id: 21,
                key: 'multi-page-crawl',
                title: 'Multi-page crawl audit',
                category: 'Production Readiness & Runtime',
                severity: 'high',
                status: 'WARN',
                affectsDesign: false,
                mode: 'static',
                extended: true,
                summary: crawl
                    ? `Multi-page crawl skipped (${reason}).`
                    : 'Multi-page crawl not enabled (pass --url <url> --crawl to audit multiple routes).',
                findings: [
                    {
                        message: crawl
                            ? `Could not crawl multiple routes: ${reason}.`
                            : 'Pass --url and --crawl [maxPages] to audit meta uniqueness, WCAG contrast, mobile overflow, and CTAs across routes.',
                    },
                ],
            },
            runtimeErrors: {
                id: 22,
                key: 'runtime-console-network-errors',
                title: 'Runtime console & network errors',
                category: 'Production Readiness & Runtime',
                severity: 'blocker',
                status: 'WARN',
                affectsDesign: false,
                mode: 'static',
                extended: true,
                summary: `Runtime console & network error detection skipped (${reason}).`,
                findings: [
                    {
                        message: `Could not listen for pageerror, console.error, or failed asset requests: ${reason}.`,
                        suggestion: 'Pass --url with Playwright installed to catch runtime JS and 4xx/5xx asset errors.',
                    },
                ],
            },
            securityHeaders,
        };
    };
    const playwright = tryLoadPlaywright();
    if (!targetUrl) {
        return fallbackOutput('no --url provided', Boolean(playwright));
    }
    if (!playwright) {
        return fallbackOutput('playwright is not installed (install with `npm i -D playwright`)', false);
    }
    let browser = null;
    try {
        browser = await playwright.chromium.launch({ headless: true });
        const page = await browser.newPage();
        await page.setViewportSize({ width: 1280, height: 800 });
        const runtimeErrorFindings = [];
        const screenshots = [];
        const observedAssets = [];
        const observedResourceUrls = [];
        // Attach runtime listeners for homepage
        const attachListeners = (p, currentUrlRef) => {
            if (p.on) {
                p.on('pageerror', (err) => {
                    runtimeErrorFindings.push({
                        url: currentUrlRef.value,
                        message: `Uncaught page error: ${err.message}`,
                        suggestion: 'Fix the uncaught JavaScript exception before launch.',
                    });
                });
                p.on('console', (msg) => {
                    if (msg.type() === 'error') {
                        runtimeErrorFindings.push({
                            url: currentUrlRef.value,
                            message: `Console error: ${msg.text().slice(0, 200)}`,
                            suggestion: 'Resolve console.error output in production builds.',
                        });
                    }
                });
                p.on('response', (res) => {
                    const resType = res.request ? res.request().resourceType() : 'resource';
                    const resUrl = res.url();
                    observedResourceUrls.push(resUrl);
                    if (res.status() >= 200 && res.status() < 400 && resType !== 'document' && observedAssets.length < 80) {
                        observedAssets.push({
                            url: resUrl,
                            resourceType: resType,
                            headers: res.headers(),
                        });
                    }
                    if (res.status() >= 400) {
                        runtimeErrorFindings.push({
                            url: currentUrlRef.value,
                            message: `Failed ${resType} request (${res.status()}): ${resUrl}`,
                            suggestion: 'Ensure all scripts, stylesheets, images, fonts, and API endpoints return HTTP < 400.',
                        });
                    }
                });
            }
        };
        const activeUrlRef = { value: targetUrl };
        attachListeners(page, activeUrlRef);
        // Inject Core Web Vitals observers (LCP, CLS, INP) before navigation
        await page.addInitScript(() => {
            const w = window;
            w.__plwcLcp = 0;
            w.__plwcCls = 0;
            w.__plwcInp = 0;
            try {
                const lcpObserver = new PerformanceObserver((entryList) => {
                    const entries = entryList.getEntries();
                    const last = entries[entries.length - 1];
                    if (last) {
                        w.__plwcLcp = last.startTime;
                    }
                });
                lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
            }
            catch {
                // PerformanceObserver LCP not supported
            }
            try {
                const clsObserver = new PerformanceObserver((entryList) => {
                    for (const entry of entryList.getEntries()) {
                        const shift = entry;
                        if (!shift.hadRecentInput && typeof shift.value === 'number') {
                            w.__plwcCls = (w.__plwcCls || 0) + shift.value;
                        }
                    }
                });
                clsObserver.observe({ type: 'layout-shift', buffered: true });
            }
            catch {
                // PerformanceObserver CLS not supported
            }
            try {
                const inpObserver = new PerformanceObserver((entryList) => {
                    for (const entry of entryList.getEntries()) {
                        const dur = entry.duration;
                        if (typeof dur === 'number' && dur > (w.__plwcInp || 0)) {
                            w.__plwcInp = dur;
                        }
                    }
                });
                inpObserver.observe({
                    type: 'event',
                    buffered: true,
                    durationThreshold: 16,
                });
            }
            catch {
                // PerformanceObserver event timing not supported
            }
        });
        const response = await page.goto(targetUrl, {
            waitUntil: 'networkidle',
            timeout: timeoutMs,
        });
        await page.waitForTimeout(500);
        // Trigger a harmless trusted keyboard interaction so INP event timing can be observed without navigating
        if (page.keyboard) {
            await page.keyboard.press('Shift').catch(() => { });
            await page.waitForTimeout(120);
        }
        // #4 Live HTTPS & HSTS + #23 Security Headers
        let liveHttpsOverride;
        const responseHeaders = response ? response.headers() : undefined;
        const finalUrl = response ? response.url() : targetUrl;
        const securityHeaders = await (0, securityHeaders_1.checkSecurityHeaders)(finalUrl, responseHeaders, timeoutMs);
        if (response) {
            const headers = response.headers();
            const isHttps = finalUrl.startsWith('https://');
            const hasHsts = Boolean(headers['strict-transport-security']);
            const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(finalUrl);
            if (isHttps && hasHsts) {
                liveHttpsOverride = {
                    id: 4,
                    key: 'force-https',
                    title: 'Force HTTPS',
                    category: 'Security',
                    severity: 'high',
                    status: 'PASS',
                    affectsDesign: false,
                    mode: 'hybrid',
                    summary: `Live URL uses HTTPS with Strict-Transport-Security header (${headers['strict-transport-security']}).`,
                    findings: [],
                };
            }
            else if (isHttps && !hasHsts) {
                liveHttpsOverride = {
                    id: 4,
                    key: 'force-https',
                    title: 'Force HTTPS',
                    category: 'Security',
                    severity: 'high',
                    status: 'WARN',
                    affectsDesign: false,
                    mode: 'hybrid',
                    summary: 'Live URL uses HTTPS, but Strict-Transport-Security (HSTS) header is missing.',
                    findings: [
                        {
                            url: finalUrl,
                            message: `HSTS header missing on ${finalUrl}.`,
                            suggestion: 'Add Strict-Transport-Security: max-age=63072000; includeSubDomains; preload.',
                        },
                    ],
                };
            }
            else if (!isLocalhost) {
                liveHttpsOverride = {
                    id: 4,
                    key: 'force-https',
                    title: 'Force HTTPS',
                    category: 'Security',
                    severity: 'high',
                    status: 'FAIL',
                    affectsDesign: false,
                    mode: 'hybrid',
                    summary: `Live URL (${finalUrl}) is served over HTTP without redirecting to HTTPS.`,
                    findings: [
                        {
                            url: finalUrl,
                            message: `Insecure HTTP response from ${finalUrl}.`,
                            suggestion: 'Enable automatic HTTP-to-HTTPS redirect and HSTS headers.',
                        },
                    ],
                };
            }
        }
        // #12 Measure LCP + #25 Full Core Web Vitals (CLS, INP, TTFB)
        const vitals = await page.evaluate(() => {
            const w = window;
            const nav = performance.getEntriesByType('navigation')[0];
            const lcpMs = w.__plwcLcp && w.__plwcLcp > 0
                ? Math.round(w.__plwcLcp)
                : nav
                    ? Math.round(nav.domContentLoadedEventEnd)
                    : 0;
            const cls = typeof w.__plwcCls === 'number' ? Math.round(w.__plwcCls * 1000) / 1000 : 0;
            const inpMs = typeof w.__plwcInp === 'number' ? Math.round(w.__plwcInp) : 0;
            const ttfbMs = nav
                ? Math.max(0, Math.round(nav.responseStart - (nav.requestStart || 0)))
                : null;
            return { lcpMs, cls, inpMs, ttfbMs };
        });
        const lcpMs = vitals.lcpMs;
        const coreWebVitals = (0, webVitals_1.evaluateCoreWebVitals)({
            url: finalUrl,
            cls: vitals.cls,
            inpMs: vitals.inpMs,
            ttfbMs: vitals.ttfbMs,
            thresholds: { clsThreshold, inpThresholdMs, ttfbThresholdMs },
        });
        // #26 Asset Compression & Caching Headers
        const compressionCaching = (0, compressionCaching_1.evaluateCompressionAndCaching)({
            url: finalUrl,
            documentHeaders: responseHeaders || {},
            assets: observedAssets,
        });
        // #27 Live Indexability & Canonical Tags
        const liveHeadMeta = await page.evaluate(() => {
            const metaRobotsValues = Array.from(document.querySelectorAll('meta[name="robots" i], meta[name="googlebot" i]')).map((el) => el.getAttribute('content') || '');
            const canonicalHrefs = Array.from(document.querySelectorAll('link[rel="canonical" i]')).map((el) => el.getAttribute('href') || '');
            return { metaRobotsValues, canonicalHrefs };
        });
        let liveRobotsTxt;
        try {
            const rCtrl = new AbortController();
            const rTimer = setTimeout(() => rCtrl.abort(), 4000);
            const rRes = await fetch(new URL('/robots.txt', finalUrl).toString(), {
                signal: rCtrl.signal,
            });
            clearTimeout(rTimer);
            if (rRes.ok)
                liveRobotsTxt = await rRes.text();
        }
        catch {
            // Ignore unreachable robots.txt
        }
        const liveIndexabilityFindings = (0, indexability_1.evaluateLiveIndexability)({
            url: finalUrl,
            xRobotsTag: responseHeaders?.['x-robots-tag'],
            metaRobotsValues: liveHeadMeta.metaRobotsValues,
            canonicalHrefs: liveHeadMeta.canonicalHrefs,
            robotsTxtContent: liveRobotsTxt,
        });
        // #28 Cookie Security Flags (from response headersArray or fetch fallback)
        let setCookieHeaders = [];
        if (response?.headersArray) {
            const arr = await response.headersArray();
            setCookieHeaders = arr
                .filter((h) => h.name.toLowerCase() === 'set-cookie')
                .map((h) => h.value);
        }
        else if (responseHeaders?.['set-cookie']) {
            setCookieHeaders = responseHeaders['set-cookie'].split(/\r?\n/).filter(Boolean);
        }
        if (setCookieHeaders.length === 0) {
            setCookieHeaders = await (0, cookieSecurity_1.fetchSetCookieHeaders)(finalUrl, Math.min(timeoutMs, 6000));
        }
        const cookieSecurity = (0, cookieSecurity_1.evaluateCookieSecurity)({
            url: finalUrl,
            setCookieHeaders,
        });
        // #29 Live Mixed Content & Exposed Sensitive Files + #30 TLS/SSL & Redirect Sanity
        const liveMixedContentFindings = (0, mixedContentAndExposure_1.evaluateMixedContentUrls)(finalUrl, observedResourceUrls);
        const [liveExposureFindings, tlsAndRedirects] = await Promise.all([
            (0, mixedContentAndExposure_1.probeExposedSensitiveFiles)(finalUrl, Math.min(timeoutMs, 6000)),
            (0, tlsAndRedirects_1.checkTlsAndRedirects)(finalUrl, {
                minDaysRemaining: tlsMinDaysRemaining,
                timeoutMs: Math.min(timeoutMs, 8000),
            }),
        ]);
        const loadSpeed = lcpMs <= lcpThresholdMs
            ? {
                id: 12,
                key: 'load-speed-lcp',
                title: `Load speed (LCP <= ${(lcpThresholdMs / 1000).toFixed(1)}s)`,
                category: 'Media & Performance',
                severity: 'high',
                status: 'PASS',
                affectsDesign: false,
                mode: 'browser',
                summary: `Largest Contentful Paint (LCP) measured at ${lcpMs}ms (<= ${lcpThresholdMs}ms).`,
                findings: [],
            }
            : {
                id: 12,
                key: 'load-speed-lcp',
                title: `Load speed (LCP <= ${(lcpThresholdMs / 1000).toFixed(1)}s)`,
                category: 'Media & Performance',
                severity: 'high',
                status: 'FAIL',
                affectsDesign: false,
                mode: 'browser',
                summary: `Largest Contentful Paint (LCP) measured at ${lcpMs}ms (exceeds ${lcpThresholdMs}ms budget).`,
                findings: [
                    {
                        url: finalUrl,
                        message: `LCP is ${lcpMs}ms on ${finalUrl} (target <= ${lcpThresholdMs}ms).`,
                        suggestion: 'Preload hero images, compress large assets, defer non-critical scripts, and reduce server TTFB.',
                    },
                ],
            };
        // #13 Computed WCAG AA color contrast on homepage
        const homeContrast = await evaluatePageContrast(page, finalUrl);
        if (captureScreenshots && homeContrast.findings.length > 0) {
            const shot = await tryCaptureScreenshot(page, 'Contrast failure (desktop)', finalUrl, '1280x800');
            if (shot)
                screenshots.push(shot);
        }
        const colorContrast = homeContrast.findings.length === 0
            ? {
                id: 13,
                key: 'color-contrast',
                title: 'Color contrast (Autonomous WCAG AA)',
                category: 'Accessibility & Mobile',
                severity: 'high',
                status: 'PASS',
                affectsDesign: true,
                mode: 'browser',
                summary: `Inspected ${homeContrast.totalChecked} visible text element(s); all meet WCAG 2.1 AA contrast.`,
                findings: [],
            }
            : {
                id: 13,
                key: 'color-contrast',
                title: 'Color contrast (Autonomous WCAG AA)',
                category: 'Accessibility & Mobile',
                severity: 'high',
                status: 'FAIL',
                affectsDesign: true,
                mode: 'browser',
                summary: `${homeContrast.findings.length} visible text element(s) failed WCAG 2.1 AA color contrast.`,
                findings: homeContrast.findings.slice(0, 25),
            };
        // #10 Live DOM images missing alt
        const liveImgAltFindings = await page.evaluate(() => {
            const missing = [];
            const imgs = Array.from(document.querySelectorAll('img'));
            for (const img of imgs) {
                if (!img.hasAttribute('alt')) {
                    const src = img.getAttribute('src') || '(no src)';
                    const selector = img.id ? `img#${img.id}` : `img[src="${src.slice(0, 60)}"]`;
                    missing.push({
                        selector,
                        message: `Live DOM <img> missing alt attribute (src="${src.slice(0, 80)}")`,
                        suggestion: 'Add an alt attribute to this image element.',
                    });
                }
            }
            return missing;
        });
        // #16 Live links collection + HTTP verification
        const collectedLinks = await page.evaluate(() => {
            const anchors = Array.from(document.querySelectorAll('a[href]'));
            return anchors.map((a) => ({
                href: a.getAttribute('href') || '',
                resolved: a.href,
                text: (a.textContent || '').trim().slice(0, 40),
            }));
        });
        const liveLinkFindings = [...staticLinkFindings];
        const checkedUrls = new Set();
        const httpLinks = collectedLinks
            .filter((l) => /^https?:\/\//i.test(l.resolved))
            .slice(0, 40);
        for (const link of httpLinks) {
            if (checkedUrls.has(link.resolved))
                continue;
            checkedUrls.add(link.resolved);
            const res = await checkUrlStatus(link.resolved, 6000);
            if (!res.ok) {
                liveLinkFindings.push({
                    url: finalUrl,
                    selector: `a[href="${link.href}"]`,
                    message: `Broken link (${res.status || 'network error'}): ${link.resolved}`,
                    suggestion: 'Fix or remove the broken destination URL.',
                });
            }
        }
        const brokenLinks = liveLinkFindings.length === 0
            ? {
                id: 16,
                key: 'broken-links',
                title: 'Broken links',
                category: 'UX, Links & Forms',
                severity: 'high',
                status: 'PASS',
                affectsDesign: false,
                mode: 'hybrid',
                summary: `Verified ${checkedUrls.size} live link(s) and static markup; no broken links detected.`,
                findings: [],
            }
            : {
                id: 16,
                key: 'broken-links',
                title: 'Broken links',
                category: 'UX, Links & Forms',
                severity: 'high',
                status: 'FAIL',
                affectsDesign: false,
                mode: 'hybrid',
                summary: `Detected ${liveLinkFindings.length} broken or placeholder link(s).`,
                findings: liveLinkFindings,
            };
        // #14 Mobile viewport test at 375x812
        const mobileEval = await evaluatePageMobileOverflow(page);
        const mobileFindings = [];
        if (!mobileEval.hasViewportMeta && !staticViewport.hasViewport) {
            mobileFindings.push({
                url: finalUrl,
                message: 'Missing <meta name="viewport" content="width=device-width, initial-scale=1">.',
                suggestion: 'Add the responsive viewport meta tag in <head>.',
            });
        }
        if (mobileEval.scrollWidth > mobileEval.innerWidth) {
            mobileFindings.push({
                url: finalUrl,
                selector: mobileEval.overflowingSelectors[0] || 'html',
                message: `Horizontal overflow detected at 375x812 (scrollWidth=${mobileEval.scrollWidth}px > innerWidth=${mobileEval.innerWidth}px).${mobileEval.overflowingSelectors.length > 0
                    ? ` Offending elements: ${mobileEval.overflowingSelectors.join(', ')}`
                    : ''}`,
                suggestion: 'Ensure containers use responsive widths (max-w-full) and avoid fixed pixel widths wider than 375px.',
            });
            if (captureScreenshots) {
                const shot = await tryCaptureScreenshot(page, 'Mobile overflow (375x812)', finalUrl, '375x812');
                if (shot)
                    screenshots.push(shot);
            }
        }
        const mobileTest = mobileFindings.length === 0
            ? {
                id: 14,
                key: 'test-on-mobile',
                title: 'Test on mobile',
                category: 'Accessibility & Mobile',
                severity: 'high',
                status: 'PASS',
                affectsDesign: true,
                mode: 'hybrid',
                summary: `Viewport meta present and no horizontal overflow at 375x812 (scrollWidth=${mobileEval.scrollWidth}px).`,
                findings: [],
            }
            : {
                id: 14,
                key: 'test-on-mobile',
                title: 'Test on mobile',
                category: 'Accessibility & Mobile',
                severity: 'high',
                status: 'FAIL',
                affectsDesign: true,
                mode: 'hybrid',
                summary: 'Mobile responsiveness check failed at 375x812 viewport.',
                findings: mobileFindings,
            };
        // #21 Multi-Page Crawling (--crawl [maxPages])
        let crawledUrls = [finalUrl];
        let multiPageCrawl;
        if (!crawl) {
            multiPageCrawl = {
                id: 21,
                key: 'multi-page-crawl',
                title: 'Multi-page crawl audit',
                category: 'Production Readiness & Runtime',
                severity: 'high',
                status: 'WARN',
                affectsDesign: false,
                mode: 'browser',
                extended: true,
                summary: 'Multi-page crawl not enabled (pass --crawl [maxPages] alongside --url to audit multiple routes).',
                findings: [
                    {
                        message: 'Only the entry URL was audited. Pass --crawl to audit discovered routes.',
                    },
                ],
            };
        }
        else {
            crawledUrls = await (0, crawler_1.discoverCrawlUrls)(finalUrl, collectedLinks.map((l) => l.resolved), maxCrawlPages);
            const crawlFindings = [];
            const seenTitles = new Map();
            const seenDescriptions = new Map();
            for (const routeUrl of crawledUrls) {
                activeUrlRef.value = routeUrl;
                await page.setViewportSize({ width: 1280, height: 800 });
                try {
                    await page.goto(routeUrl, { waitUntil: 'networkidle', timeout: timeoutMs });
                    await page.waitForTimeout(250);
                }
                catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    crawlFindings.push({
                        url: routeUrl,
                        message: `Failed to load crawled route: ${msg}`,
                    });
                    continue;
                }
                // Meta title, description, and CTA check per page
                const pageMeta = await page.evaluate(() => {
                    const title = (document.title || '').trim();
                    const descEl = document.querySelector('meta[name="description"]');
                    const description = (descEl?.getAttribute('content') || '').trim();
                    const hasCta = Boolean(document.querySelector('button, [role="button"], input[type="submit"], a[class*="cta" i], a[class*="btn" i]'));
                    return { title, description, hasCta };
                });
                if (!pageMeta.title) {
                    crawlFindings.push({
                        url: routeUrl,
                        message: `Route is missing a <title> tag.`,
                        suggestion: 'Add a unique, descriptive <title> for this route.',
                    });
                }
                else if (seenTitles.has(pageMeta.title)) {
                    crawlFindings.push({
                        url: routeUrl,
                        message: `Duplicate <title> "${pageMeta.title}" (also used on ${seenTitles.get(pageMeta.title)}).`,
                        suggestion: 'Give each route a unique page title for SEO.',
                    });
                }
                else {
                    seenTitles.set(pageMeta.title, routeUrl);
                }
                if (!pageMeta.description) {
                    crawlFindings.push({
                        url: routeUrl,
                        message: `Route is missing <meta name="description">.`,
                        suggestion: 'Add a unique meta description for this route.',
                    });
                }
                else if (seenDescriptions.has(pageMeta.description)) {
                    crawlFindings.push({
                        url: routeUrl,
                        message: `Duplicate meta description (also used on ${seenDescriptions.get(pageMeta.description)}).`,
                        suggestion: 'Write a unique meta description tailored to this route.',
                    });
                }
                else {
                    seenDescriptions.set(pageMeta.description, routeUrl);
                }
                if (!pageMeta.hasCta) {
                    crawlFindings.push({
                        url: routeUrl,
                        message: 'No clear primary CTA button/link detected on this route.',
                        suggestion: 'Add a primary call-to-action guiding visitors to the next step.',
                    });
                }
                // Per-page WCAG AA contrast
                const pageContrast = await evaluatePageContrast(page, routeUrl);
                if (pageContrast.findings.length > 0) {
                    crawlFindings.push(...pageContrast.findings.slice(0, 3));
                }
                // Per-page mobile overflow
                const pageMobile = await evaluatePageMobileOverflow(page);
                if (pageMobile.scrollWidth > pageMobile.innerWidth) {
                    crawlFindings.push({
                        url: routeUrl,
                        selector: pageMobile.overflowingSelectors[0] || 'html',
                        message: `Mobile horizontal overflow at 375x812 (scrollWidth=${pageMobile.scrollWidth}px > ${pageMobile.innerWidth}px).`,
                        suggestion: 'Fix overflowing elements on this route.',
                    });
                    if (captureScreenshots && screenshots.length < 6) {
                        const shot = await tryCaptureScreenshot(page, `Mobile overflow — ${new URL(routeUrl).pathname}`, routeUrl, '375x812');
                        if (shot)
                            screenshots.push(shot);
                    }
                }
            }
            multiPageCrawl =
                crawlFindings.length === 0
                    ? {
                        id: 21,
                        key: 'multi-page-crawl',
                        title: 'Multi-page crawl audit',
                        category: 'Production Readiness & Runtime',
                        severity: 'high',
                        status: 'PASS',
                        affectsDesign: false,
                        mode: 'browser',
                        extended: true,
                        summary: `Crawled ${crawledUrls.length} route(s); unique metadata, WCAG AA contrast, mobile layout, and CTAs passed.`,
                        findings: [],
                    }
                    : {
                        id: 21,
                        key: 'multi-page-crawl',
                        title: 'Multi-page crawl audit',
                        category: 'Production Readiness & Runtime',
                        severity: 'high',
                        status: 'FAIL',
                        affectsDesign: true,
                        mode: 'browser',
                        extended: true,
                        summary: `Crawled ${crawledUrls.length} route(s) and found ${crawlFindings.length} route-level issue(s).`,
                        findings: crawlFindings.slice(0, 30),
                    };
        }
        // #22 Runtime Console & Network Error Detection
        const runtimeErrors = runtimeErrorFindings.length === 0
            ? {
                id: 22,
                key: 'runtime-console-network-errors',
                title: 'Runtime console & network errors',
                category: 'Production Readiness & Runtime',
                severity: 'blocker',
                status: 'PASS',
                affectsDesign: false,
                mode: 'browser',
                extended: true,
                summary: `Zero uncaught page errors, console errors, or failed 4xx/5xx asset requests across ${crawledUrls.length} page(s).`,
                findings: [],
            }
            : {
                id: 22,
                key: 'runtime-console-network-errors',
                title: 'Runtime console & network errors',
                category: 'Production Readiness & Runtime',
                severity: 'blocker',
                status: 'FAIL',
                affectsDesign: false,
                mode: 'browser',
                extended: true,
                summary: `Detected ${runtimeErrorFindings.length} runtime console/page/network error(s).`,
                findings: runtimeErrorFindings.slice(0, 30),
            };
        await page.close();
        return {
            playwrightAvailable: true,
            probedLive: true,
            loadSpeed,
            colorContrast,
            mobileTest,
            brokenLinks,
            multiPageCrawl,
            runtimeErrors,
            securityHeaders,
            coreWebVitals,
            compressionCaching,
            cookieSecurity,
            tlsAndRedirects,
            liveHttpsOverride,
            liveImgAltFindings,
            liveIndexabilityFindings,
            liveMixedContentFindings,
            liveExposureFindings,
            crawledUrls,
            screenshots,
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return fallbackOutput(`browser audit error: ${message}`, true);
    }
    finally {
        if (browser) {
            await browser.close().catch(() => { });
        }
    }
}
