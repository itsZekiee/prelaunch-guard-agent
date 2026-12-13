"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateTlsAndRedirects = evaluateTlsAndRedirects;
exports.checkTlsAndRedirects = checkTlsAndRedirects;
const tls_1 = __importDefault(require("tls"));
const OUTDATED_TLS_PROTOCOLS = new Set(['SSLv2', 'SSLv3', 'TLSv1', 'TLSv1.1']);
function isLocalOrIpHost(hostname) {
    if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|\[::1\])$/i.test(hostname))
        return true;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname))
        return true;
    return false;
}
/**
 * Pure evaluator for Check #30: TLS/SSL & Domain Redirect Sanity.
 */
function evaluateTlsAndRedirects(input) {
    const { url, tls: cert, minDaysRemaining = 14, nowMs = Date.now(), targetRedirectHops = [], httpUpgradeResult, altHostResult, } = input;
    const hardFindings = [];
    const warnFindings = [];
    const notes = [];
    // 1. TLS certificate & protocol checks
    if (cert) {
        if (!cert.authorized) {
            hardFindings.push({
                url,
                message: `TLS certificate validation failed: ${cert.authorizationError || 'untrusted certificate'}.`,
                suggestion: 'Install a valid, trusted TLS certificate (e.g., Let’s Encrypt / Cloudflare / managed hosting SSL).',
            });
        }
        if (cert.protocol && OUTDATED_TLS_PROTOCOLS.has(cert.protocol)) {
            hardFindings.push({
                url,
                message: `Outdated TLS protocol negotiated (${cert.protocol}); minimum required is TLSv1.2.`,
                suggestion: 'Disable TLS 1.0/1.1 and enable TLS 1.2 & TLS 1.3 on your server or CDN.',
            });
        }
        else if (cert.protocol) {
            notes.push(cert.protocol);
        }
        if (cert.validTo) {
            const expiryMs = Date.parse(cert.validTo);
            if (!Number.isNaN(expiryMs)) {
                const daysLeft = Math.floor((expiryMs - nowMs) / (1000 * 60 * 60 * 24));
                notes.push(`cert expires in ${daysLeft}d`);
                if (daysLeft < 0) {
                    hardFindings.push({
                        url,
                        message: `TLS certificate expired ${Math.abs(daysLeft)} day(s) ago (${cert.validTo}).`,
                        suggestion: 'Renew the SSL/TLS certificate immediately before launch.',
                    });
                }
                else if (daysLeft < minDaysRemaining) {
                    hardFindings.push({
                        url,
                        message: `TLS certificate expires in ${daysLeft} day(s) (< ${minDaysRemaining}-day threshold, validTo: ${cert.validTo}).`,
                        suggestion: 'Renew the certificate and ensure automatic renewal (ACME / Let’s Encrypt) is active.',
                    });
                }
                else if (daysLeft < 30) {
                    warnFindings.push({
                        url,
                        message: `TLS certificate expires soon (${daysLeft} day(s) remaining; validTo: ${cert.validTo}).`,
                        suggestion: 'Confirm automatic certificate renewal is functioning.',
                    });
                }
            }
        }
    }
    // 2. Target URL redirect chain check
    if (targetRedirectHops.length > 2) {
        hardFindings.push({
            url,
            message: `Excessive redirect chain (${targetRedirectHops.length} hops) on target URL.`,
            suggestion: 'Collapse multi-hop redirects into a single direct 301/308 redirect to the canonical URL.',
        });
    }
    const seenUrls = new Set();
    for (const hop of targetRedirectHops) {
        if (seenUrls.has(hop.url)) {
            hardFindings.push({
                url: hop.url,
                message: `Redirect loop detected involving ${hop.url}.`,
                suggestion: 'Fix conflicting redirect rules between CDN, reverse proxy, and app middleware.',
            });
            break;
        }
        seenUrls.add(hop.url);
        if (hop.url.startsWith('https://') && hop.location && hop.location.startsWith('http://')) {
            hardFindings.push({
                url: hop.url,
                message: `HTTPS-to-HTTP downgrade redirect detected (${hop.url} -> ${hop.location}).`,
                suggestion: 'Ensure all redirect targets preserve https://.',
            });
        }
    }
    // 3. HTTP -> HTTPS upgrade check
    if (httpUpgradeResult && !httpUpgradeResult.error) {
        const { testedUrl, status, location } = httpUpgradeResult;
        if (status >= 200 && status < 300) {
            hardFindings.push({
                url: testedUrl,
                message: `Plain HTTP endpoint (${testedUrl}) returned HTTP ${status} instead of redirecting to HTTPS.`,
                suggestion: 'Configure a 301/308 permanent redirect from http:// to https://.',
            });
        }
        else if (status >= 300 && status < 400) {
            if (!location || !location.startsWith('https://')) {
                hardFindings.push({
                    url: testedUrl,
                    message: `HTTP endpoint redirects to non-HTTPS destination (${location || 'missing Location'}).`,
                    suggestion: 'Redirect http:// requests directly to the https:// canonical URL.',
                });
            }
            else if (status === 302 || status === 307) {
                warnFindings.push({
                    url: testedUrl,
                    message: `HTTP-to-HTTPS redirect uses temporary status ${status} instead of permanent 301/308.`,
                    suggestion: 'Use HTTP 301 or 308 for permanent HTTPS redirects to help search engines and HSTS.',
                });
            }
        }
    }
    // 4. Canonical www vs apex redirect sanity
    if (altHostResult && !altHostResult.error) {
        if (altHostResult.hops.length > 2) {
            warnFindings.push({
                url: altHostResult.testedUrl,
                message: `Alternate host (${altHostResult.testedUrl}) has a multi-hop redirect chain (${altHostResult.hops.length} hops).`,
                suggestion: 'Point the alternate www/apex host directly to the canonical domain in a single 301/308 redirect.',
            });
        }
        for (const hop of altHostResult.hops) {
            if (hop.url.startsWith('https://') && hop.location && hop.location.startsWith('http://')) {
                hardFindings.push({
                    url: hop.url,
                    message: `Alternate host downgrades HTTPS to HTTP (${hop.url} -> ${hop.location}).`,
                    suggestion: 'Ensure www/apex redirects stay on HTTPS.',
                });
            }
        }
    }
    const noteSuffix = notes.length > 0 ? ` (${notes.join(', ')})` : '';
    if (hardFindings.length > 0) {
        return {
            id: 30,
            key: 'tls-ssl-redirect-sanity',
            title: 'TLS/SSL & domain redirect sanity',
            category: 'Security',
            severity: 'high',
            status: 'FAIL',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `TLS/SSL or domain redirect check failed with ${hardFindings.length} issue(s)${noteSuffix}.`,
            findings: [...hardFindings, ...warnFindings],
        };
    }
    if (warnFindings.length > 0) {
        return {
            id: 30,
            key: 'tls-ssl-redirect-sanity',
            title: 'TLS/SSL & domain redirect sanity',
            category: 'Security',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `TLS/SSL passed with ${warnFindings.length} advisory warning(s)${noteSuffix}.`,
            findings: warnFindings,
        };
    }
    return {
        id: 30,
        key: 'tls-ssl-redirect-sanity',
        title: 'TLS/SSL & domain redirect sanity',
        category: 'Security',
        severity: 'high',
        status: 'PASS',
        affectsDesign: false,
        mode: 'browser',
        extended: true,
        summary: `TLS certificate, protocol, and HTTPS/domain redirects verified${noteSuffix}.`,
        findings: [],
    };
}
const TLS_CERT_ERROR_CODES = new Set([
    'UNABLE_TO_GET_ISSUER_CERT',
    'UNABLE_TO_GET_CRL',
    'UNABLE_TO_DECRYPT_CERT_SIGNATURE',
    'UNABLE_TO_DECRYPT_CRL_SIGNATURE',
    'UNABLE_TO_DECODE_ISSUER_PUBLIC_KEY',
    'CERT_SIGNATURE_FAILURE',
    'CRL_SIGNATURE_FAILURE',
    'CERT_NOT_YET_VALID',
    'CERT_HAS_EXPIRED',
    'CRL_NOT_YET_VALID',
    'CRL_HAS_EXPIRED',
    'ERROR_IN_CERT_NOT_BEFORE_FIELD',
    'ERROR_IN_CERT_NOT_AFTER_FIELD',
    'ERROR_IN_CRL_LAST_UPDATE_FIELD',
    'ERROR_IN_CRL_NEXT_UPDATE_FIELD',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'SELF_SIGNED_CERT_IN_CHAIN',
    'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
    'CERT_CHAIN_TOO_LONG',
    'CERT_REVOKED',
    'INVALID_CA',
    'PATH_LENGTH_EXCEEDED',
    'INVALID_PURPOSE',
    'CERT_UNTRUSTED',
    'CERT_REJECTED',
    'HOSTNAME_MISMATCH',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    'ERR_TLS_CERT_ALTNAME_FORMAT',
    'ERR_SSL_UNSUPPORTED_PROTOCOL',
]);
function isTlsVerificationError(err, authorizationError) {
    if (authorizationError)
        return true;
    const code = err?.code || '';
    if (TLS_CERT_ERROR_CODES.has(code))
        return true;
    if (/^(ERR_TLS_CERT_|CERT_|SELF_SIGNED_CERT|DEPTH_ZERO_SELF_SIGNED|UNABLE_TO_VERIFY|UNABLE_TO_GET_ISSUER)/i.test(code)) {
        return true;
    }
    if (/unsupported protocol/i.test(err?.message || '')) {
        return true;
    }
    return false;
}
function inspectTlsCertificate(hostname, port, timeoutMs) {
    return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
            if (!settled) {
                settled = true;
                resolve(val);
            }
        };
        try {
            const socket = tls_1.default.connect({
                host: hostname,
                port,
                servername: hostname,
                rejectUnauthorized: true,
                timeout: timeoutMs,
            }, () => {
                try {
                    const peer = socket.getPeerCertificate();
                    const protocol = socket.getProtocol();
                    const authorized = socket.authorized;
                    const authorizationError = socket.authorizationError
                        ? String(socket.authorizationError)
                        : undefined;
                    socket.end();
                    finish({
                        authorized,
                        authorizationError,
                        protocol,
                        validTo: peer?.valid_to,
                        validFrom: peer?.valid_from,
                        subjectCN: typeof peer?.subject?.CN === 'string' ? peer.subject.CN : undefined,
                        issuerO: typeof peer?.issuer?.O === 'string' ? peer.issuer.O : undefined,
                    });
                }
                catch {
                    socket.destroy();
                    finish(null);
                }
            });
            socket.on('timeout', () => {
                socket.destroy();
                finish(null);
            });
            socket.on('error', (err) => {
                const authErr = socket.authorizationError;
                if (isTlsVerificationError(err, authErr)) {
                    let peer;
                    let protocol = null;
                    try {
                        peer = socket.getPeerCertificate();
                        protocol = socket.getProtocol();
                    }
                    catch {
                        // Peer certificate metadata may be unavailable after handshake rejection
                    }
                    socket.destroy();
                    finish({
                        authorized: false,
                        authorizationError: authErr ? String(authErr) : err.code || err.message || 'TLS certificate verification failed',
                        protocol,
                        validTo: peer?.valid_to,
                        validFrom: peer?.valid_from,
                        subjectCN: typeof peer?.subject?.CN === 'string' ? peer.subject.CN : undefined,
                        issuerO: typeof peer?.issuer?.O === 'string' ? peer.issuer.O : undefined,
                    });
                    return;
                }
                socket.destroy();
                finish(null);
            });
        }
        catch {
            finish(null);
        }
    });
}
async function traceRedirectChain(startUrl, timeoutMs, maxHops = 6) {
    const hops = [];
    let current = startUrl;
    for (let i = 0; i < maxHops; i++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 5000));
        try {
            const res = await fetch(current, {
                method: 'GET',
                redirect: 'manual',
                signal: controller.signal,
            });
            clearTimeout(timer);
            if (res.status >= 300 && res.status < 400) {
                const rawLoc = res.headers.get('location') || undefined;
                let resolvedLoc = rawLoc;
                if (rawLoc) {
                    try {
                        resolvedLoc = new URL(rawLoc, current).toString();
                    }
                    catch {
                        // keep rawLoc
                    }
                }
                hops.push({ url: current, status: res.status, location: resolvedLoc });
                if (!resolvedLoc)
                    break;
                current = resolvedLoc;
            }
            else {
                break;
            }
        }
        catch (err) {
            clearTimeout(timer);
            return {
                hops,
                finalUrl: current,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    }
    return { hops, finalUrl: current };
}
/**
 * Live network runner for Check #30: TLS/SSL & Domain Redirect Sanity.
 */
async function checkTlsAndRedirects(targetUrl, options = {}) {
    const { minDaysRemaining = 14, timeoutMs = 8000 } = options;
    if (!targetUrl) {
        return {
            id: 30,
            key: 'tls-ssl-redirect-sanity',
            title: 'TLS/SSL & domain redirect sanity',
            category: 'Security',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: 'TLS/SSL & domain redirect check skipped (no --url provided).',
            findings: [
                {
                    message: 'Pass --url <https://yourdomain.com> to audit TLS certificate expiry, protocol version, and HTTP/www redirects.',
                    suggestion: 'Run against your staging or production HTTPS domain.',
                },
            ],
        };
    }
    let parsed;
    try {
        parsed = new URL(targetUrl);
    }
    catch {
        return {
            id: 30,
            key: 'tls-ssl-redirect-sanity',
            title: 'TLS/SSL & domain redirect sanity',
            category: 'Security',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: `Invalid target URL "${targetUrl}" for TLS/redirect inspection.`,
            findings: [{ message: `Could not parse URL: ${targetUrl}` }],
        };
    }
    if (isLocalOrIpHost(parsed.hostname)) {
        return {
            id: 30,
            key: 'tls-ssl-redirect-sanity',
            title: 'TLS/SSL & domain redirect sanity',
            category: 'Security',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `Localhost/IP target (${parsed.hostname}) — run against your public HTTPS domain to verify TLS certificate and redirects.`,
            findings: [
                {
                    url: targetUrl,
                    message: 'TLS certificate and apex/www redirect checks are skipped on localhost targets.',
                    suggestion: 'Re-run with --url https://yourdomain.com on staging or production before launch.',
                },
            ],
        };
    }
    const tlsPort = parsed.protocol === 'https:' && parsed.port ? Number(parsed.port) : 443;
    const httpUrl = `http://${parsed.hostname}${parsed.pathname}${parsed.search}`;
    const altHost = parsed.hostname.startsWith('www.')
        ? parsed.hostname.slice(4)
        : `www.${parsed.hostname}`;
    const altUrl = `https://${altHost}${parsed.pathname}`;
    const [tlsSnapshot, targetChain, httpUpgrade, altChain] = await Promise.all([
        inspectTlsCertificate(parsed.hostname, tlsPort, Math.min(timeoutMs, 6000)),
        traceRedirectChain(targetUrl, timeoutMs),
        (async () => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 5000));
            try {
                const res = await fetch(httpUrl, {
                    method: 'GET',
                    redirect: 'manual',
                    signal: controller.signal,
                });
                const loc = res.headers.get('location') || undefined;
                return { testedUrl: httpUrl, status: res.status, location: loc };
            }
            catch (err) {
                return {
                    testedUrl: httpUrl,
                    status: 0,
                    error: err instanceof Error ? err.message : String(err),
                };
            }
            finally {
                clearTimeout(timer);
            }
        })(),
        traceRedirectChain(altUrl, Math.min(timeoutMs, 5000), 4),
    ]);
    return evaluateTlsAndRedirects({
        url: targetUrl,
        tls: tlsSnapshot,
        minDaysRemaining,
        targetRedirectHops: targetChain.hops,
        httpUpgradeResult: httpUpgrade,
        altHostResult: altChain.error
            ? null
            : {
                testedUrl: altUrl,
                hops: altChain.hops,
                finalUrl: altChain.finalUrl,
            },
    });
}
