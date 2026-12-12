"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateCompressionAndCaching = evaluateCompressionAndCaching;
exports.checkCompressionAndCachingFallback = checkCompressionAndCachingFallback;
const VALID_ENCODINGS = new Set(['br', 'gzip', 'zstd', 'deflate']);
const COMPRESSIBLE_TYPES = new Set(['script', 'stylesheet', 'document', 'xhr', 'fetch']);
const STATIC_CACHEABLE_TYPES = new Set(['script', 'stylesheet', 'image', 'font']);
function getHeader(headers, name) {
    const lower = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
        if (k.toLowerCase() === lower)
            return v;
    }
    return undefined;
}
function isLocalhostUrl(rawUrl) {
    return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/i.test(rawUrl);
}
function isTextCompressibleUrl(rawUrl, contentType) {
    if (contentType) {
        if (/(text\/|javascript|json|xml|svg\+xml)/i.test(contentType))
            return true;
        if (/(image\/(png|jpeg|jpg|webp|avif|gif)|font\/|woff2|video\/|audio\/)/i.test(contentType)) {
            return false;
        }
    }
    return /\.(?:js|mjs|cjs|css|svg|json|html|xml|txt)(?:\?|$)/i.test(rawUrl);
}
function hasValidCompression(headers) {
    const enc = getHeader(headers, 'content-encoding');
    if (!enc)
        return false;
    return enc
        .toLowerCase()
        .split(',')
        .some((part) => VALID_ENCODINGS.has(part.trim()));
}
function parseMaxAgeSeconds(cacheControl) {
    if (!cacheControl)
        return null;
    const match = cacheControl.match(/(?:^|[,\s])(?:s-)?max-age\s*=\s*(\d+)/i);
    return match ? Number(match[1]) : null;
}
/**
 * Pure evaluator for Check #26: Asset Compression & Caching Headers.
 */
function evaluateCompressionAndCaching(input) {
    const { url, documentHeaders, documentBytes, assets = [] } = input;
    const isLocal = isLocalhostUrl(url);
    const hardFindings = [];
    const warnFindings = [];
    // 1. Document compression check (skip tiny responses < 1KB)
    const docCompressible = documentBytes === undefined || documentBytes >= 1024;
    if (docCompressible && !hasValidCompression(documentHeaders)) {
        const finding = {
            url,
            message: 'HTML document response is not compressed (missing Content-Encoding: br or gzip).',
            suggestion: 'Enable Brotli (`br`) or Gzip compression on your CDN, reverse proxy (Nginx/Cloudflare), or hosting platform.',
        };
        if (isLocal) {
            warnFindings.push(finding);
        }
        else {
            hardFindings.push(finding);
        }
    }
    // 2. Document cacheability / revalidation header
    const docCacheControl = getHeader(documentHeaders, 'cache-control');
    const docEtag = getHeader(documentHeaders, 'etag');
    const docLastMod = getHeader(documentHeaders, 'last-modified');
    if (!docCacheControl && !docEtag && !docLastMod) {
        const finding = {
            url,
            message: 'HTML document is missing Cache-Control, ETag, and Last-Modified headers.',
            suggestion: 'Set Cache-Control (e.g., `public, max-age=0, must-revalidate` or stale-while-revalidate) and ETag headers.',
        };
        if (isLocal) {
            warnFindings.push(finding);
        }
        else {
            hardFindings.push(finding);
        }
    }
    // 3. Evaluate same-origin static assets (JS, CSS, images, fonts)
    let origin = '';
    try {
        origin = new URL(url).origin;
    }
    catch {
        origin = '';
    }
    const sameOriginAssets = assets.filter((a) => {
        if (!origin)
            return true;
        try {
            return new URL(a.url).origin === origin;
        }
        catch {
            return false;
        }
    });
    let uncompressedAssetCount = 0;
    let uncachedAssetCount = 0;
    for (const asset of sameOriginAssets) {
        const contentType = getHeader(asset.headers, 'content-type');
        const contentLengthHeader = getHeader(asset.headers, 'content-length');
        const byteSize = asset.bodyBytes ?? (contentLengthHeader && /^\d+$/.test(contentLengthHeader) ? Number(contentLengthHeader) : undefined);
        const isCompressible = (COMPRESSIBLE_TYPES.has(asset.resourceType) || isTextCompressibleUrl(asset.url, contentType)) &&
            isTextCompressibleUrl(asset.url, contentType) &&
            (byteSize === undefined || byteSize >= 1024);
        if (isCompressible && !hasValidCompression(asset.headers)) {
            uncompressedAssetCount++;
            if (uncompressedAssetCount <= 5) {
                const finding = {
                    url: asset.url,
                    message: `Uncompressed ${asset.resourceType} asset (missing Content-Encoding: br/gzip).`,
                    suggestion: 'Serve JS, CSS, and SVG bundles with Brotli or Gzip compression.',
                };
                if (isLocal)
                    warnFindings.push(finding);
                else
                    hardFindings.push(finding);
            }
        }
        if (STATIC_CACHEABLE_TYPES.has(asset.resourceType)) {
            const cc = getHeader(asset.headers, 'cache-control');
            const maxAge = parseMaxAgeSeconds(cc);
            const hasNoStore = Boolean(cc && /\bno-store\b/i.test(cc));
            const hasImmutableOrLongCache = Boolean(cc && (/\bimmutable\b/i.test(cc) || (maxAge !== null && maxAge >= 3600)));
            if (!cc || hasNoStore || !hasImmutableOrLongCache) {
                uncachedAssetCount++;
                if (uncachedAssetCount <= 5) {
                    const reason = !cc
                        ? 'missing Cache-Control header'
                        : hasNoStore
                            ? `disables caching (${cc})`
                            : `short or missing max-age (${cc})`;
                    const finding = {
                        url: asset.url,
                        message: `Static ${asset.resourceType} asset has suboptimal caching: ${reason}.`,
                        suggestion: 'Serve versioned static assets with `Cache-Control: public, max-age=31536000, immutable` (or at least max-age >= 3600).',
                    };
                    if (isLocal)
                        warnFindings.push(finding);
                    else
                        hardFindings.push(finding);
                }
            }
        }
    }
    if (hardFindings.length > 0) {
        return {
            id: 26,
            key: 'asset-compression-caching',
            title: 'Asset compression & caching headers',
            category: 'Media & Performance',
            severity: 'high',
            status: 'FAIL',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: `Found ${hardFindings.length} compression or caching header issue(s) across ${sameOriginAssets.length + 1} response(s).`,
            findings: [...hardFindings, ...warnFindings],
        };
    }
    if (warnFindings.length > 0) {
        return {
            id: 26,
            key: 'asset-compression-caching',
            title: 'Asset compression & caching headers',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'browser',
            extended: true,
            summary: isLocal
                ? `Local dev server skipped production compression/caching (${warnFindings.length} item(s)); verify on staging/production.`
                : `Found ${warnFindings.length} caching/compression warning(s).`,
            findings: warnFindings,
        };
    }
    return {
        id: 26,
        key: 'asset-compression-caching',
        title: 'Asset compression & caching headers',
        category: 'Media & Performance',
        severity: 'high',
        status: 'PASS',
        affectsDesign: false,
        mode: 'browser',
        extended: true,
        summary: `Verified compression and Cache-Control headers across document and ${sameOriginAssets.length} same-origin asset(s).`,
        findings: [],
    };
}
/**
 * Direct HTTP fallback when --url is provided without Playwright.
 */
async function checkCompressionAndCachingFallback(targetUrl, timeoutMs = 8000) {
    if (!targetUrl) {
        return {
            id: 26,
            key: 'asset-compression-caching',
            title: 'Asset compression & caching headers',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: 'Asset compression & caching audit skipped (no --url provided).',
            findings: [
                {
                    message: 'Pass --url <http://...> to inspect Content-Encoding (br/gzip) and Cache-Control headers.',
                    suggestion: 'Run with --url against your staging or production URL.',
                },
            ],
        };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(targetUrl, {
            method: 'GET',
            redirect: 'follow',
            headers: { 'Accept-Encoding': 'br, gzip, deflate' },
            signal: controller.signal,
        });
        const finalUrl = res.url || targetUrl;
        const html = await res.text();
        const documentHeaders = {};
        res.headers.forEach((v, k) => {
            documentHeaders[k.toLowerCase()] = v;
        });
        // Discover up to 5 same-origin script/stylesheet assets from HTML
        const assetRefs = [];
        const seen = new Set();
        const origin = new URL(finalUrl).origin;
        const tagRegex = /<(?:script\b[^>]*\bsrc|link\b[^>]*\brel=['"]stylesheet['"][^>]*\bhref)=['"]([^'"]+)['"]/gi;
        let match;
        while ((match = tagRegex.exec(html)) !== null && assetRefs.length < 5) {
            try {
                const resolved = new URL(match[1], finalUrl).toString();
                if (new URL(resolved).origin === origin && !seen.has(resolved)) {
                    seen.add(resolved);
                    const isCss = /\.css(?:\?|$)/i.test(resolved) || /^<link/i.test(match[0]);
                    assetRefs.push({ url: resolved, resourceType: isCss ? 'stylesheet' : 'script' });
                }
            }
            catch {
                // Ignore malformed asset URLs
            }
        }
        const assets = [];
        for (const ref of assetRefs) {
            try {
                const aRes = await fetch(ref.url, {
                    method: 'GET',
                    redirect: 'follow',
                    headers: { 'Accept-Encoding': 'br, gzip, deflate' },
                    signal: controller.signal,
                });
                const aHeaders = {};
                aRes.headers.forEach((v, k) => {
                    aHeaders[k.toLowerCase()] = v;
                });
                const text = await aRes.text();
                assets.push({
                    url: ref.url,
                    resourceType: ref.resourceType,
                    headers: aHeaders,
                    bodyBytes: Buffer.byteLength(text, 'utf8'),
                });
            }
            catch {
                // Skip unreachable asset
            }
        }
        return evaluateCompressionAndCaching({
            url: finalUrl,
            documentHeaders,
            documentBytes: Buffer.byteLength(html, 'utf8'),
            assets,
        });
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
            id: 26,
            key: 'asset-compression-caching',
            title: 'Asset compression & caching headers',
            category: 'Media & Performance',
            severity: 'high',
            status: 'WARN',
            affectsDesign: false,
            mode: 'hybrid',
            extended: true,
            summary: `Could not inspect compression/caching headers on ${targetUrl}: ${msg}`,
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
