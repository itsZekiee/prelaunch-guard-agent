export declare function normalizeCrawlUrl(raw: string, baseOrigin: string): string | null;
/**
 * Parses <loc> URLs from a sitemap.xml string.
 */
export declare function parseSitemapLocs(xml: string, baseOrigin: string): string[];
/**
 * Discovers same-origin routes to crawl:
 * 1. Tries <origin>/sitemap.xml first.
 * 2. Falls back to same-origin <a href> links extracted from the homepage.
 */
export declare function discoverCrawlUrls(startUrl: string, homepageLinks: string[], maxPages?: number, timeoutMs?: number): Promise<string[]>;
