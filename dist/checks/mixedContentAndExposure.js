"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SENSITIVE_FILE_PROBES = void 0;
exports.evaluateMixedContentUrls = evaluateMixedContentUrls;
exports.scanMixedContentAndExposureStatic = scanMixedContentAndExposureStatic;
exports.probeExposedSensitiveFiles = probeExposedSensitiveFiles;
exports.buildMixedContentAndExposureResult = buildMixedContentAndExposureResult;
const utils_1 = require("../utils");
const TEST_FILE_REGEX = /(^|\/)(?:__tests__|tests?|specs?|e2e)\/|\.(?:test|spec)\.[a-z]+$/i;
const IGNORED_HTTP_URL_REGEX = /^http:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|www\.w3\.org|w3\.org|www\.sitemaps\.org|sitemaps\.org|schema\.org|ogp\.me|xmlns\.com|example\.com|example\.org)/i;
/**
 * High-signal sensitive file probes with strict content signatures so SPA HTML catch-alls
 * (HTTP 200 returning index.html) NEVER cause false positives.
 */
exports.SENSITIVE_FILE_PROBES = [
    {
        path: '/.env',
        label: 'Environment secrets file (.env)',
        matchesContent: (body, ct) => !/text\/html/i.test(ct) &&
            !/<!doctype html|<html\b/i.test(body) &&
            /^[A-Z][A-Z0-9_]{2,}\s*=.+/m.test(body),
    },
    {
        path: '/.git/config',
        label: 'Git repository config (/.git/config)',
        matchesContent: (body, ct) => !/text\/html/i.test(ct) && /\[core\]|\[remote\s+"[^"]+"\]/i.test(body),
    },
    {
        path: '/.git/HEAD',
        label: 'Git HEAD pointer (/.git/HEAD)',
        matchesContent: (body, ct) => !/text\/html/i.test(ct) && /^ref:\s*refs\/heads\//m.test(body),
    },
    {
        path: '/phpinfo.php',
        label: 'PHP diagnostic page (/phpinfo.php)',
        matchesContent: (body) => /<title>phpinfo\(\)<\/title>|PHP Version\s+\d+\.\d+/i.test(body),
    },
    {
        path: '/backup.sql',
        label: 'Database dump (/backup.sql)',
        matchesContent: (body, ct) => !/text\/html/i.test(ct) &&
            /(?:CREATE\s+TABLE|INSERT\s+INTO|--\s*(?:MySQL|PostgreSQL|MariaDB)\s+dump)/i.test(body),
    },
    {
        path: '/wp-config.php.bak',
        label: 'WordPress config backup (/wp-config.php.bak)',
        matchesContent: (body, ct) => !/text\/html/i.test(ct) && /DB_PASSWORD|DB_USER|wp-settings\.php/i.test(body),
    },
];
const PUBLIC_EXPOSED_FILE_REGEX = /^(?:public|static|dist|out|www)\/(?:.*\/)?(?:\.env(?:\.[^/]+)?|\.git(?:\/|$)|\.htaccess\.bak|phpinfo\.php|.*\.sql|.*\.bak|.*\.pem|.*\.key|id_rsa)$/i;
/**
 * Pure helper to detect mixed-content subresource URLs loaded on an HTTPS page.
 */
function evaluateMixedContentUrls(pageUrl, resourceUrls) {
    if (!pageUrl.startsWith('https://'))
        return [];
    const findings = [];
    const seen = new Set();
    for (const resUrl of resourceUrls) {
        if (!resUrl.startsWith('http://'))
            continue;
        if (IGNORED_HTTP_URL_REGEX.test(resUrl))
            continue;
        if (seen.has(resUrl))
            continue;
        seen.add(resUrl);
        findings.push({
            url: pageUrl,
            message: `Mixed content detected: insecure HTTP subresource loaded on HTTPS page (${resUrl}).`,
            suggestion: 'Serve this subresource over HTTPS or use a protocol-relative / same-origin path.',
        });
    }
    return findings;
}
/**
 * Static scan for Check #29:
 * - Hardcoded insecure `http://` subresource URLs in markup/CSS
 * - Sensitive files placed inside `public/` / `static/` webroots
 */
function scanMixedContentAndExposureStatic(ctx) {
    const findings = [];
    // 1. Sensitive files inside public/static webroot
    for (const file of ctx.files) {
        if (PUBLIC_EXPOSED_FILE_REGEX.test(file.relPath)) {
            findings.push({
                file: file.relPath,
                message: `Sensitive file located inside public webroot: ${file.relPath}`,
                suggestion: 'Remove this file from public/static directories immediately so it is never served publicly.',
            });
        }
    }
    // 2. Hardcoded http:// subresources in HTML/JSX/CSS
    const subresourceRegex = /(?:<(?:script|img|iframe|audio|video|source|embed)\b[^>]*\bsrc|<link\b[^>]*\bhref)\s*=\s*['"](http:\/\/[^'"\s>]+)['"]|url\(\s*['"]?(http:\/\/[^'")\s]+)['"]?\s*\)/gi;
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        if (TEST_FILE_REGEX.test(file.relPath))
            continue;
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        subresourceRegex.lastIndex = 0;
        let m;
        while ((m = subresourceRegex.exec(content)) !== null) {
            const matchedUrl = m[1] || m[2];
            if (!matchedUrl || IGNORED_HTTP_URL_REGEX.test(matchedUrl))
                continue;
            findings.push({
                file: file.relPath,
                line: (0, utils_1.getLineNumber)(content, m.index),
                message: `Potential mixed content: insecure HTTP subresource URL "${matchedUrl}".`,
                suggestion: 'Upgrade the subresource URL to https://.',
            });
        }
    }
    return findings;
}
/**
 * Safely probes a live origin for accidentally exposed sensitive files (e.g., /.env, /.git/config).
 */
async function probeExposedSensitiveFiles(targetUrl, timeoutMs = 6000) {
    let origin;
    try {
        origin = new URL(targetUrl).origin;
    }
    catch {
        return [];
    }
    const findings = [];
    const probeOne = async (spec) => {
        const probeUrl = `${origin}${spec.path}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 4000));
        try {
            const res = await fetch(probeUrl, {
                method: 'GET',
                redirect: 'manual',
                signal: controller.signal,
            });
            if (res.status !== 200)
                return;
            const contentType = res.headers.get('content-type') || '';
            const body = (await res.text()).slice(0, 4096);
            if (spec.matchesContent(body, contentType)) {
                findings.push({
                    url: probeUrl,
                    message: `Exposed sensitive file publicly reachable (HTTP 200): ${spec.label}.`,
                    suggestion: `Block public access to ${spec.path} in your web server/hosting config and rotate any exposed secrets immediately.`,
                });
            }
        }
        catch {
            // Unreachable or aborted probe — not exposed
        }
        finally {
            clearTimeout(timer);
        }
    };
    await Promise.all(exports.SENSITIVE_FILE_PROBES.map((spec) => probeOne(spec)));
    return findings;
}
/**
 * Builds Check #29 result from static findings, live mixed-content URLs, and live probe findings.
 */
function buildMixedContentAndExposureResult(options) {
    const allFindings = [
        ...options.staticFindings,
        ...(options.liveMixedFindings || []),
        ...(options.liveExposureFindings || []),
    ];
    const mode = options.probedLive ? 'hybrid' : 'static';
    if (allFindings.length > 0) {
        return {
            id: 29,
            key: 'mixed-content-exposed-files',
            title: 'Mixed content & exposed sensitive files',
            category: 'Security',
            severity: 'blocker',
            status: 'FAIL',
            affectsDesign: false,
            mode,
            extended: true,
            summary: `Detected ${allFindings.length} mixed-content or sensitive-file exposure issue(s).`,
            findings: allFindings.slice(0, 25),
        };
    }
    return {
        id: 29,
        key: 'mixed-content-exposed-files',
        title: 'Mixed content & exposed sensitive files',
        category: 'Security',
        severity: 'blocker',
        status: 'PASS',
        affectsDesign: false,
        mode,
        extended: true,
        summary: options.probedLive
            ? 'No mixed content subresources and no exposed sensitive files (/.env, /.git, backups) detected.'
            : 'No hardcoded HTTP subresources or sensitive files in public/static webroots detected.',
        findings: [],
    };
}
