"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCrawlUrl = normalizeCrawlUrl;
exports.parseSitemapLocs = parseSitemapLocs;
exports.discoverCrawlUrls = discoverCrawlUrls;
const ASSET_EXTENSION_REGEX = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|pdf|zip|tar|gz|mp4|mp3|wav|woff2?|ttf|eot|css|js|json|xml)$/i;
function normalizeCrawlUrl(raw, baseOrigin) {
    try {
        const parsed = new URL(raw, baseOrigin);
        if (parsed.origin !== baseOrigin)
            return null;
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
            return null;
        if (ASSET_EXTENSION_REGEX.test(parsed.pathname))
            return null;
        parsed.hash = '';
        // Normalize trailing slash (keep root '/')
        let normalized = parsed.toString();
        if (parsed.pathname.length > 1 && normalized.endsWith('/')) {
            normalized = normalized.slice(0, -1);
        }
        return normalized;
    }
    catch {
        return null;
    }
}
/**
 * Parses <loc> URLs from a sitemap.xml string.
 */
function parseSitemapLocs(xml, baseOrigin) {
    const urls = [];
    const locRegex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
    let match;
    while ((match = locRegex.exec(xml)) !== null) {
        const normalized = normalizeCrawlUrl(match[1].trim(), baseOrigin);
        if (normalized)
            urls.push(normalized);
    }
    return urls;
}
/**
 * Discovers same-origin routes to crawl:
 * 1. Tries <origin>/sitemap.xml first.
 * 2. Falls back to same-origin <a href> links extracted from the homepage.
 */
async function discoverCrawlUrls(startUrl, homepageLinks, maxPages = 10, timeoutMs = 5000) {
    const base = new URL(startUrl);
    const baseOrigin = base.origin;
    const startNormalized = normalizeCrawlUrl(startUrl, baseOrigin) || startUrl;
    const discovered = new Set([startNormalized]);
    // 1. Try sitemap.xml first
    try {
        const sitemapUrl = `${baseOrigin}/sitemap.xml`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const res = await fetch(sitemapUrl, { signal: controller.signal });
            if (res.ok) {
                const xml = await res.text();
                if (xml.includes('<loc>')) {
                    for (const loc of parseSitemapLocs(xml, baseOrigin)) {
                        if (discovered.size >= maxPages)
                            break;
                        discovered.add(loc);
                    }
                }
            }
        }
        finally {
            clearTimeout(timer);
        }
    }
    catch {
        // Sitemap not reachable; fall back to homepage links
    }
    // 2. Supplement / fall back to same-origin homepage links
    for (const href of homepageLinks) {
        if (discovered.size >= maxPages)
            break;
        const normalized = normalizeCrawlUrl(href, baseOrigin);
        if (normalized) {
            discovered.add(normalized);
        }
    }
    return Array.from(discovered).slice(0, maxPages);
}
