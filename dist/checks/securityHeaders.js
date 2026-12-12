"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateSecurityHeaders = evaluateSecurityHeaders;
exports.checkSecurityHeaders = checkSecurityHeaders;
function getHeader(headers, name) {
    const lower = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
        if (k.toLowerCase() === lower)
            return v;
    }
    return undefined;
}
/**
 * Pure evaluator for HTTP security headers (Check #23).
 */
function evaluateSecurityHeaders(input) {
    const findings = [];
    const { url, headers } = input;
    const isHttps = url.startsWith('https://');
    const csp = getHeader(headers, 'content-security-policy');
    const xfo = getHeader(headers, 'x-frame-options');
    const xcto = getHeader(headers, 'x-content-type-options');
    const referrer = getHeader(headers, 'referrer-policy');
    const hsts = getHeader(headers, 'strict-transport-security');
    if (!csp) {
        findings.push({
            url,
            message: 'Missing Content-Security-Policy (CSP) header.',
            suggestion: "Add header: Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
        });
    }
    const hasFrameAncestors = Boolean(csp && /\bframe-ancestors\b/i.test(csp));
    if (!xfo && !hasFrameAncestors) {
        findings.push({
            url,
            message: 'Missing X-Frame-Options header (and no CSP frame-ancestors directive).',
            suggestion: 'Add header: X-Frame-Options: DENY (or SAMEORIGIN).',
        });
    }
    if (!xcto || xcto.toLowerCase().trim() !== 'nosniff') {
        findings.push({
            url,
            message: xcto
                ? `Invalid X-Content-Type-Options value "${xcto}" (expected "nosniff").`
                : 'Missing X-Content-Type-Options: nosniff header.',
            suggestion: 'Add header: X-Content-Type-Options: nosniff',
        });
    }
    if (!referrer) {
        findings.push({
            url,
            message: 'Missing Referrer-Policy header.',
            suggestion: 'Add header: Referrer-Policy: strict-origin-when-cross-origin',
        });
    }
    if (isHttps && !hsts) {
        findings.push({
            url,
            message: 'Missing Strict-Transport-Security (HSTS) header on HTTPS response.',
            suggestion: 'Add header: Strict-Transport-Security: max-age=63072000; includeSubDomains; preload',
        });
    }
    if (findings.length === 0) {
        return {
            id: 23,
            key: 'security-headers',
            title: 'Security headers audit',
            category: 'Production Readiness & Runtime',
            severity: 'high',
            status: 'PASS',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `All required security headers verified on ${url}.`,
            findings: [],
        };
    }
    return {
        id: 23,
        key: 'security-headers',
        title: 'Security headers audit',
        category: 'Production Readiness & Runtime',
        severity: 'high',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'browser',
        extended: true,
        summary: `Missing or misconfigured ${findings.length} security header(s) on ${url}.`,
        findings,
    };
}
/**
 * Fetches HTTP headers directly when --url is provided without Playwright, or returns WARN if no --url.
 */
async function checkSecurityHeaders(targetUrl, preFetchedHeaders, timeoutMs = 8000) {
    if (!targetUrl) {
        return {
            id: 23,
            key: 'security-headers',
            title: 'Security headers audit',
            category: 'Production Readiness & Runtime',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: 'Security headers audit skipped (no --url provided).',
            findings: [
                {
                    message: 'Pass --url <http://...> to inspect CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and HSTS.',
                    suggestion: 'Run with --url against your staging or production URL.',
                },
            ],
        };
    }
    if (preFetchedHeaders) {
        return evaluateSecurityHeaders({ url: targetUrl, headers: preFetchedHeaders });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, { method: 'GET', redirect: 'follow', signal: controller.signal });
        const headers = {};
        res.headers.forEach((value, key) => {
            headers[key.toLowerCase()] = value;
        });
        return evaluateSecurityHeaders({ url: res.url || targetUrl, headers });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
            id: 23,
            key: 'security-headers',
            title: 'Security headers audit',
            category: 'Production Readiness & Runtime',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `Could not fetch HTTP headers from ${targetUrl}: ${msg}`,
            findings: [
                {
                    url: targetUrl,
                    message: `Failed to fetch headers: ${msg}`,
                    suggestion: 'Ensure the target server is running and reachable.',
                },
            ],
        };
    }
    finally {
        clearTimeout(timer);
    }
}
