"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseSetCookieHeader = parseSetCookieHeader;
exports.evaluateCookieSecurity = evaluateCookieSecurity;
exports.checkCookieSecurityStatic = checkCookieSecurityStatic;
exports.fetchSetCookieHeaders = fetchSetCookieHeaders;
const utils_1 = require("../utils");
const SENSITIVE_COOKIE_NAME_REGEX = /(?:session|sess|sid|token|auth|jwt|access|refresh|connect\.sid|phpsessid|laravel_session|next-auth|__session|__host-|__secure-|id_token)/i;
const DOUBLE_SUBMIT_CSRF_REGEX = /(?:^|[_.-])(?:xsrf|csrf)[_-]?token$/i;
const TEST_FILE_REGEX = /(^|\/)(?:__tests__|tests?|specs?|e2e)\/|\.(?:test|spec)\.[a-z]+$/i;
/**
 * Parses a raw `Set-Cookie` header string into structured security flags.
 */
function parseSetCookieHeader(raw) {
    const parts = raw
        .split(';')
        .map((p) => p.trim())
        .filter(Boolean);
    if (parts.length === 0)
        return null;
    const firstEq = parts[0].indexOf('=');
    if (firstEq <= 0)
        return null;
    const name = parts[0].slice(0, firstEq).trim();
    let httpOnly = false;
    let secure = false;
    let sameSite;
    for (let i = 1; i < parts.length; i++) {
        const attr = parts[i];
        const eq = attr.indexOf('=');
        const key = (eq >= 0 ? attr.slice(0, eq) : attr).trim().toLowerCase();
        const val = eq >= 0 ? attr.slice(eq + 1).trim().toLowerCase() : '';
        if (key === 'httponly')
            httpOnly = true;
        else if (key === 'secure')
            secure = true;
        else if (key === 'samesite')
            sameSite = val || '';
    }
    return { name, httpOnly, secure, sameSite, raw };
}
/**
 * Pure evaluator for Check #28: Cookie Security Flags on live HTTP responses.
 */
function evaluateCookieSecurity(input) {
    const { url, setCookieHeaders } = input;
    const isHttps = url.startsWith('https://');
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/i.test(url);
    if (setCookieHeaders.length === 0) {
        return {
            id: 28,
            key: 'cookie-security-flags',
            title: 'Cookie security flags',
            category: 'Security',
            severity: 'high',
            status: 'PASS',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `No Set-Cookie headers emitted on ${url}; no insecure cookies detected.`,
            findings: [],
        };
    }
    const findings = [];
    let parsedCount = 0;
    for (const raw of setCookieHeaders) {
        const cookie = parseSetCookieHeader(raw);
        if (!cookie)
            continue;
        parsedCount++;
        const issues = [];
        if (!cookie.secure && (isHttps || !isLocalhost)) {
            issues.push('missing Secure');
        }
        if (!cookie.sameSite) {
            issues.push('missing SameSite (recommended Lax or Strict)');
        }
        else if (cookie.sameSite === 'none' && !cookie.secure) {
            issues.push('SameSite=None requires Secure');
        }
        else if (cookie.sameSite !== 'lax' &&
            cookie.sameSite !== 'strict' &&
            cookie.sameSite !== 'none') {
            issues.push(`invalid SameSite="${cookie.sameSite}"`);
        }
        const requiresHttpOnly = SENSITIVE_COOKIE_NAME_REGEX.test(cookie.name) &&
            !DOUBLE_SUBMIT_CSRF_REGEX.test(cookie.name);
        if (requiresHttpOnly && !cookie.httpOnly) {
            issues.push('missing HttpOnly on session/auth cookie');
        }
        if (issues.length > 0) {
            findings.push({
                url,
                message: `Cookie "${cookie.name}" has insecure attributes: ${issues.join(', ')}.`,
                suggestion: 'Set `HttpOnly; Secure; SameSite=Lax` (or `SameSite=Strict`) on session/authentication cookies.',
            });
        }
    }
    if (findings.length === 0) {
        return {
            id: 28,
            key: 'cookie-security-flags',
            title: 'Cookie security flags',
            category: 'Security',
            severity: 'high',
            status: 'PASS',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `Audited ${parsedCount} Set-Cookie header(s) on ${url}; all required security flags are present.`,
            findings: [],
        };
    }
    return {
        id: 28,
        key: 'cookie-security-flags',
        title: 'Cookie security flags',
        category: 'Security',
        severity: 'high',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'browser',
        extended: true,
        summary: `Found ${findings.length} cookie(s) missing HttpOnly, Secure, or SameSite protection.`,
        findings,
    };
}
/**
 * Static fallback scanner for Check #28 when --url is not provided.
 * Flags explicit insecure server cookie configurations (e.g., `httpOnly: false`, `secure: false`)
 * or auth cookies written via `document.cookie`.
 */
function checkCookieSecurityStatic(ctx) {
    const findings = [];
    const insecureServerCookieOption = /(?:res\.cookie|cookies\(\)\.set|setCookie|cookie\s*:\s*\{)[\s\S]{0,240}\b(httpOnly\s*:\s*false|secure\s*:\s*false|sameSite\s*:\s*['"]?none['"]?)/g;
    const clientAuthCookieRegex = /document\.cookie\s*=\s*['"`][^'"`\n]*(?:token|session|auth|jwt|sid)[^'"`\n]*['"`]/gi;
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        if (TEST_FILE_REGEX.test(file.relPath))
            continue;
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        insecureServerCookieOption.lastIndex = 0;
        let m;
        while ((m = insecureServerCookieOption.exec(content)) !== null) {
            const snippet = m[0];
            // Allow `sameSite: 'none'` when `secure: true` is also explicitly present
            if (/sameSite\s*:\s*['"]?none['"]?/i.test(m[1]) && /\bsecure\s*:\s*true\b/i.test(snippet)) {
                continue;
            }
            // Allow dev-guarded `secure: process.env.NODE_ENV === 'production'`
            if (/secure\s*:\s*false/i.test(m[1]) && /NODE_ENV|development|isDev/i.test(snippet)) {
                continue;
            }
            findings.push({
                file: file.relPath,
                line: (0, utils_1.getLineNumber)(content, m.index),
                message: `Potentially insecure cookie option detected (${m[1].trim()}).`,
                suggestion: 'Enable `httpOnly: true`, `secure: true` in production, and `sameSite: "lax"` or `"strict"`.',
            });
        }
        clientAuthCookieRegex.lastIndex = 0;
        while ((m = clientAuthCookieRegex.exec(content)) !== null) {
            findings.push({
                file: file.relPath,
                line: (0, utils_1.getLineNumber)(content, m.index),
                message: 'Sensitive auth/session cookie written via `document.cookie` (cannot use HttpOnly).',
                suggestion: 'Issue session/auth tokens via server-side `Set-Cookie` headers with `HttpOnly; Secure; SameSite=Lax`.',
            });
        }
    }
    if (findings.length > 0) {
        return {
            id: 28,
            key: 'cookie-security-flags',
            title: 'Cookie security flags',
            category: 'Security',
            severity: 'high',
            status: 'FAIL',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: `Found ${findings.length} insecure cookie configuration(s) in source code.`,
            findings: findings.slice(0, 20),
        };
    }
    return {
        id: 28,
        key: 'cookie-security-flags',
        title: 'Cookie security flags',
        category: 'Security',
        severity: 'high',
        status: 'WARN',
        affectsDesign: false,
        mode: 'static',
        extended: true,
        summary: 'No insecure cookie code detected statically; pass --url to inspect live Set-Cookie headers.',
        findings: [
            {
                message: 'Live Set-Cookie inspection skipped (no --url provided).',
                suggestion: 'Pass --url <https://...> to verify HttpOnly, Secure, and SameSite flags on live responses.',
            },
        ],
    };
}
/**
 * Fetches live Set-Cookie headers via standard Node fetch (Node 18+ `headers.getSetCookie()`).
 */
async function fetchSetCookieHeaders(targetUrl, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, {
            method: 'GET',
            redirect: 'follow',
            signal: controller.signal,
        });
        const hdrs = res.headers;
        if (typeof hdrs.getSetCookie === 'function') {
            return hdrs.getSetCookie();
        }
        const single = res.headers.get('set-cookie');
        return single ? [single] : [];
    }
    catch {
        return [];
    }
    finally {
        clearTimeout(timer);
    }
}
