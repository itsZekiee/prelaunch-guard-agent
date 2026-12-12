"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasBlanketRobotsDisallow = hasBlanketRobotsDisallow;
exports.evaluateLiveIndexability = evaluateLiveIndexability;
exports.checkCanonicalAndIndexabilityStatic = checkCanonicalAndIndexabilityStatic;
exports.checkLiveIndexabilityFallback = checkLiveIndexabilityFallback;
const utils_1 = require("../utils");
const TEST_FILE_REGEX = /(^|\/)(?:__tests__|tests?|specs?|e2e)\/|\.(?:test|spec)\.[a-z]+$/i;
const ROBOTS_TXT_REGEX = /(^|\/)robots\.txt$/i;
/**
 * Checks whether a robots.txt file blocks all crawlers from indexing the root site (`Disallow: /`).
 */
function hasBlanketRobotsDisallow(robotsTxt) {
    const lines = robotsTxt.split(/\r?\n/);
    let appliesToAll = false;
    let sawAnyRuleForAll = false;
    for (const rawLine of lines) {
        const line = rawLine.replace(/#.*$/, '').trim();
        if (!line) {
            if (sawAnyRuleForAll) {
                appliesToAll = false;
                sawAnyRuleForAll = false;
            }
            continue;
        }
        const uaMatch = line.match(/^user-agent\s*:\s*(.+)$/i);
        if (uaMatch) {
            if (sawAnyRuleForAll) {
                appliesToAll = false;
                sawAnyRuleForAll = false;
            }
            if (uaMatch[1].trim() === '*') {
                appliesToAll = true;
            }
            continue;
        }
        if (appliesToAll) {
            sawAnyRuleForAll = true;
            const disallowMatch = line.match(/^disallow\s*:\s*(.*)$/i);
            if (disallowMatch && disallowMatch[1].trim() === '/') {
                return true;
            }
        }
    }
    return false;
}
/**
 * Pure evaluator for live indexability & canonical checks (Check #27).
 */
function evaluateLiveIndexability(input) {
    const findings = [];
    const { url, xRobotsTag, metaRobotsValues, canonicalHrefs, robotsTxtContent } = input;
    const isTargetLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(url);
    if (xRobotsTag && /\b(noindex|none)\b/i.test(xRobotsTag)) {
        findings.push({
            url,
            message: `Accidental indexing blocker: HTTP header X-Robots-Tag contains "${xRobotsTag}".`,
            suggestion: 'Remove `noindex` / `none` from X-Robots-Tag before launching to production.',
        });
    }
    for (const content of metaRobotsValues) {
        if (/\b(noindex|none)\b/i.test(content)) {
            findings.push({
                url,
                selector: 'meta[name="robots"]',
                message: `Accidental indexing blocker: <meta name="robots"> contains "${content}".`,
                suggestion: 'Remove `noindex` from robots meta tags on public production pages.',
            });
        }
    }
    if (robotsTxtContent && hasBlanketRobotsDisallow(robotsTxtContent)) {
        findings.push({
            url: new URL('/robots.txt', url).toString(),
            message: 'Live /robots.txt blocks all search engines with `User-agent: *` and `Disallow: /`.',
            suggestion: 'Change `Disallow: /` to `Allow: /` (or restrict only private paths like `/admin`).',
        });
    }
    if (canonicalHrefs.length === 0) {
        findings.push({
            url,
            selector: 'head',
            message: 'Missing <link rel="canonical" href="..."> tag on live page.',
            suggestion: 'Add a self-referencing absolute <link rel="canonical" href="https://yourdomain.com/..."> tag.',
        });
    }
    else {
        if (canonicalHrefs.length > 1) {
            findings.push({
                url,
                selector: 'link[rel="canonical"]',
                message: `Multiple (${canonicalHrefs.length}) <link rel="canonical"> tags found on page.`,
                suggestion: 'Render exactly one canonical link tag per page to avoid conflicting search signals.',
            });
        }
        for (const href of canonicalHrefs) {
            const trimmed = href.trim();
            if (!trimmed) {
                findings.push({
                    url,
                    selector: 'link[rel="canonical"]',
                    message: 'Empty href in <link rel="canonical"> tag.',
                    suggestion: 'Set canonical href to the full absolute production URL.',
                });
            }
            else if (!/^https?:\/\//i.test(trimmed)) {
                findings.push({
                    url,
                    selector: 'link[rel="canonical"]',
                    message: `Canonical URL "${trimmed}" is relative instead of absolute.`,
                    suggestion: 'Use an absolute URL including protocol and domain (e.g., https://yourdomain.com/page).',
                });
            }
            else if (!isTargetLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1|example\.com)/i.test(trimmed)) {
                findings.push({
                    url,
                    selector: 'link[rel="canonical"]',
                    message: `Canonical URL points to placeholder/localhost domain ("${trimmed}").`,
                    suggestion: 'Update the canonical base URL / metadataBase to your live production domain.',
                });
            }
        }
    }
    return findings;
}
/**
 * Static check for Check #27: Canonical URLs & Accidental noindex Guard.
 */
function checkCanonicalAndIndexabilityStatic(ctx) {
    const findings = [];
    let hasCanonical = false;
    // 1. Check robots.txt files for blanket Disallow: /
    for (const file of ctx.files) {
        if (ROBOTS_TXT_REGEX.test(file.relPath)) {
            const content = ctx.readText(file.relPath);
            if (content && hasBlanketRobotsDisallow(content)) {
                findings.push({
                    file: file.relPath,
                    message: 'robots.txt contains blanket `User-agent: *` + `Disallow: /`, blocking all search engines.',
                    suggestion: 'Replace `Disallow: /` with `Allow: /` before production launch.',
                });
            }
        }
    }
    // 2. Scan source files for accidental noindex & canonical presence
    const metaNoindexRegex = /<meta\b[^>]*name\s*=\s*['"](?:robots|googlebot)['"][^>]*content\s*=\s*['"][^'"]*\b(?:noindex|none)\b[^'"]*['"]/gi;
    const metaNoindexAltRegex = /<meta\b[^>]*content\s*=\s*['"][^'"]*\b(?:noindex|none)\b[^'"]*['"][^>]*name\s*=\s*['"](?:robots|googlebot)['"]/gi;
    const nextRobotsNoindexRegex = /\brobots\s*:\s*\{[^}]{0,200}\bindex\s*:\s*false\b/g;
    const headerNoindexRegex = /['"]X-Robots-Tag['"]\s*[,:]\s*['"][^'"]*\b(?:noindex|none)\b/gi;
    const canonicalTagRegex = /<link\b[^>]*rel\s*=\s*['"]canonical['"][^>]*>/gi;
    const frameworkCanonicalRegex = /\b(?:alternates\s*:\s*\{[\s\S]{0,200}\bcanonical\b|rel\s*:\s*['"]canonical['"]|canonicalUrl|link\s*:\s*\[[\s\S]{0,200}canonical)/i;
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        if (TEST_FILE_REGEX.test(file.relPath))
            continue;
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        // Skip intentionally non-indexed pages (404, admin, login, auth)
        const isIntentionallyPrivate = /(^|\/)(404|not-found|admin|dashboard|login|signin|auth|checkout|reset-password)/i.test(file.relPath);
        if (!isIntentionallyPrivate) {
            for (const rx of [metaNoindexRegex, metaNoindexAltRegex, nextRobotsNoindexRegex, headerNoindexRegex]) {
                rx.lastIndex = 0;
                let match;
                while ((match = rx.exec(content)) !== null) {
                    findings.push({
                        file: file.relPath,
                        line: (0, utils_1.getLineNumber)(content, match.index),
                        message: 'Accidental `noindex` directive detected in public source file.',
                        suggestion: 'Remove `noindex` / `robots: { index: false }` on public pages before launch.',
                    });
                }
            }
        }
        // Detect canonical tag or framework canonical config
        canonicalTagRegex.lastIndex = 0;
        let cMatch;
        while ((cMatch = canonicalTagRegex.exec(content)) !== null) {
            hasCanonical = true;
            const hrefMatch = cMatch[0].match(/\bhref\s*=\s*['"]([^'"]*)['"]/i);
            if (hrefMatch) {
                const href = hrefMatch[1].trim();
                if (!href) {
                    findings.push({
                        file: file.relPath,
                        line: (0, utils_1.getLineNumber)(content, cMatch.index),
                        message: 'Empty href in <link rel="canonical"> tag.',
                        suggestion: 'Provide an absolute canonical URL.',
                    });
                }
                else if (/^https?:\/\/(localhost|127\.0\.0\.1|example\.com)/i.test(href)) {
                    findings.push({
                        file: file.relPath,
                        line: (0, utils_1.getLineNumber)(content, cMatch.index),
                        message: `Placeholder or localhost canonical URL detected ("${href}").`,
                        suggestion: 'Replace with your production domain before launching.',
                    });
                }
            }
        }
        if (!hasCanonical && frameworkCanonicalRegex.test(content)) {
            hasCanonical = true;
        }
    }
    if (!hasCanonical) {
        findings.push({
            message: 'No <link rel="canonical"> tag or framework canonical metadata (`alternates.canonical`) detected.',
            suggestion: 'Add `<link rel="canonical" href="https://yourdomain.com/">` (or Next.js `metadataBase` + `alternates: { canonical: "/" }`) to prevent duplicate-content SEO issues.',
        });
    }
    if (findings.length === 0) {
        return {
            id: 27,
            key: 'canonical-and-indexability',
            title: 'Canonical URLs & accidental noindex guard',
            category: 'SEO & Metadata',
            severity: 'blocker',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: 'Canonical metadata detected and no accidental `noindex` or blanket `Disallow: /` blockers found.',
            findings: [],
        };
    }
    return {
        id: 27,
        key: 'canonical-and-indexability',
        title: 'Canonical URLs & accidental noindex guard',
        category: 'SEO & Metadata',
        severity: 'blocker',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        extended: true,
        summary: `Found ${findings.length} canonical or indexability issue(s) that could hurt search indexing.`,
        findings,
    };
}
/**
 * Fetches live headers, HTML meta/canonical tags, and /robots.txt when --url is provided without Playwright.
 */
async function checkLiveIndexabilityFallback(targetUrl, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, { method: 'GET', redirect: 'follow', signal: controller.signal });
        const finalUrl = res.url || targetUrl;
        const html = await res.text();
        const xRobotsTag = res.headers.get('x-robots-tag') || undefined;
        const metaRobotsValues = [];
        const metaRegex = /<meta\b[^>]*>/gi;
        let m;
        while ((m = metaRegex.exec(html)) !== null) {
            const tag = m[0];
            if (/\bname\s*=\s*['"](?:robots|googlebot)['"]/i.test(tag)) {
                const c = tag.match(/\bcontent\s*=\s*['"]([^'"]*)['"]/i);
                if (c)
                    metaRobotsValues.push(c[1]);
            }
        }
        const canonicalHrefs = [];
        const linkRegex = /<link\b[^>]*rel\s*=\s*['"]canonical['"][^>]*>/gi;
        while ((m = linkRegex.exec(html)) !== null) {
            const h = m[0].match(/\bhref\s*=\s*['"]([^'"]*)['"]/i);
            canonicalHrefs.push(h ? h[1] : '');
        }
        let robotsTxtContent;
        try {
            const rRes = await fetch(new URL('/robots.txt', finalUrl).toString(), {
                method: 'GET',
                signal: controller.signal,
            });
            if (rRes.ok) {
                robotsTxtContent = await rRes.text();
            }
        }
        catch {
            // Ignore unreachable robots.txt
        }
        return evaluateLiveIndexability({
            url: finalUrl,
            xRobotsTag,
            metaRobotsValues,
            canonicalHrefs,
            robotsTxtContent,
        });
    }
    catch {
        return [];
    }
    finally {
        clearTimeout(timer);
    }
}
