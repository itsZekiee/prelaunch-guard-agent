"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkMetaTitleAndDescription = checkMetaTitleAndDescription;
exports.checkSocialPreviewImage = checkSocialPreviewImage;
exports.checkFavicon = checkFavicon;
exports.checkSitemapAndRobots = checkSitemapAndRobots;
const utils_1 = require("../utils");
/**
 * Check #6: Meta title & description
 */
function checkMetaTitleAndDescription(ctx) {
    let hasTitle = false;
    let hasDescription = false;
    const titleSources = [];
    const descSources = [];
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        // HTML / JSX / Astro / Svelte / Vue / Blade <title>
        if (/<title\b[^>]*>[^<]+<\/title>/i.test(content)) {
            hasTitle = true;
            titleSources.push(file.relPath);
        }
        // Next.js metadata / Nuxt useSeoMeta / useHead
        if (/(?:export\s+(?:const|async\s+function)\s+(?:metadata|generateMetadata)|useSeoMeta|useHead)\b[\s\S]{0,600}\btitle\s*:/i.test(content)) {
            hasTitle = true;
            titleSources.push(file.relPath);
        }
        // <meta name="description" content="...">
        if (/<meta\b[^>]*name\s*=\s*['"]description['"][^>]*content\s*=\s*['"][^'"]+['"]/i.test(content) ||
            /<meta\b[^>]*content\s*=\s*['"][^'"]+['"][^>]*name\s*=\s*['"]description['"]/i.test(content)) {
            hasDescription = true;
            descSources.push(file.relPath);
        }
        // Framework metadata object description
        if (/(?:export\s+(?:const|async\s+function)\s+(?:metadata|generateMetadata)|useSeoMeta|useHead)\b[\s\S]{0,800}\bdescription\s*:/i.test(content)) {
            hasDescription = true;
            descSources.push(file.relPath);
        }
    }
    const findings = [];
    if (!hasTitle) {
        findings.push({
            message: 'Missing <title> tag or framework metadata title export.',
            suggestion: 'Add a descriptive <title> in your root layout/index.html or export `metadata = { title: "..." }`.',
        });
    }
    if (!hasDescription) {
        findings.push({
            message: 'Missing <meta name="description"> tag or framework metadata description.',
            suggestion: 'Add <meta name="description" content="..."> (120–160 characters) for search engine snippets.',
        });
    }
    if (findings.length === 0) {
        return {
            id: 6,
            key: 'meta-title-description',
            title: 'Meta title & description',
            category: 'SEO & Metadata',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Meta title (${titleSources[0]}) and description (${descSources[0]}) detected.`,
            findings: [],
        };
    }
    return {
        id: 6,
        key: 'meta-title-description',
        title: 'Meta title & description',
        category: 'SEO & Metadata',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: `Missing ${!hasTitle && !hasDescription ? 'both meta title and description' : !hasTitle ? 'meta title' : 'meta description'}.`,
        findings,
    };
}
/**
 * Check #7: Social preview image (og:image / twitter:image / opengraph-image.*)
 */
function checkSocialPreviewImage(ctx) {
    const ogFile = ctx.files.find((f) => /(^|\/)(opengraph-image|twitter-image|og-image)\.(png|jpe?g|webp|gif|tsx|jsx|ts|js)$/i.test(f.relPath));
    if (ogFile) {
        return {
            id: 7,
            key: 'social-preview-image',
            title: 'Social preview image',
            category: 'SEO & Metadata',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Social preview image asset found at ${ogFile.relPath}.`,
            findings: [],
        };
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (/property\s*=\s*['"]og:image['"]/i.test(content) ||
            /name\s*=\s*['"]twitter:image['"]/i.test(content) ||
            /\bopenGraph\s*:\s*\{[\s\S]{0,600}\bimages\s*:/i.test(content) ||
            /\bogImage\s*:/i.test(content)) {
            return {
                id: 7,
                key: 'social-preview-image',
                title: 'Social preview image',
                category: 'SEO & Metadata',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Open Graph / Twitter image metadata found in ${file.relPath}.`,
                findings: [],
            };
        }
    }
    return {
        id: 7,
        key: 'social-preview-image',
        title: 'Social preview image',
        category: 'SEO & Metadata',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'No og:image, twitter:image, or opengraph-image.* asset detected.',
        findings: [
            {
                message: 'Missing social preview image metadata or asset.',
                suggestion: 'Add <meta property="og:image" content="https://yourdomain.com/og-image.png"> (1200x630px) or Next.js app/opengraph-image.png.',
            },
        ],
    };
}
/**
 * Check #8: Favicon
 */
function checkFavicon(ctx) {
    const faviconFile = ctx.files.find((f) => /(^|\/)(favicon\.(ico|svg|png)|icon\.(ico|svg|png)|apple-icon\.(png|jpg))$/i.test(f.relPath));
    if (faviconFile) {
        return {
            id: 8,
            key: 'favicon',
            title: 'Favicon',
            category: 'SEO & Metadata',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Favicon asset found at ${faviconFile.relPath}.`,
            findings: [],
        };
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (/<link\b[^>]*rel\s*=\s*['"](?:shortcut\s+)?icon['"]/i.test(content)) {
            return {
                id: 8,
                key: 'favicon',
                title: 'Favicon',
                category: 'SEO & Metadata',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Favicon <link rel="icon"> tag found in ${file.relPath}.`,
                findings: [],
            };
        }
    }
    return {
        id: 8,
        key: 'favicon',
        title: 'Favicon',
        category: 'SEO & Metadata',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'No favicon file or <link rel="icon"> tag detected.',
        findings: [
            {
                message: 'Missing favicon.ico / icon.svg / <link rel="icon">.',
                suggestion: 'Add a favicon.ico or icon.svg to public/ (or app/) and reference it with <link rel="icon" href="/favicon.ico">.',
            },
        ],
    };
}
/**
 * Check #9: Sitemap & robots.txt
 */
function checkSitemapAndRobots(ctx) {
    const pkgStr = JSON.stringify(ctx.packageJson || {});
    const sitemapFile = ctx.files.find((f) => /(^|\/)(sitemap(-index)?\.xml|sitemap\.(ts|js|mjs)|next-sitemap\.config\.(js|cjs|mjs|ts))$/i.test(f.relPath));
    const hasSitemapPlugin = /@astrojs\/sitemap|@nuxtjs\/sitemap|next-sitemap|vite-plugin-sitemap/i.test(pkgStr);
    const hasSitemap = Boolean(sitemapFile) || hasSitemapPlugin;
    const robotsFile = ctx.files.find((f) => /(^|\/)robots\.(txt|ts|js|mjs)$/i.test(f.relPath));
    const hasRobots = Boolean(robotsFile);
    const findings = [];
    if (!hasSitemap) {
        findings.push({
            message: 'Missing sitemap (sitemap.xml or dynamic sitemap.ts/js).',
            suggestion: 'Add public/sitemap.xml, Next.js app/sitemap.ts, or configure a sitemap generator plugin.',
        });
    }
    if (!hasRobots) {
        findings.push({
            message: 'Missing robots.txt (or dynamic robots.ts/js).',
            suggestion: 'Add public/robots.txt (or Next.js app/robots.ts) with User-agent and Sitemap directives.',
        });
    }
    if (findings.length === 0) {
        return {
            id: 9,
            key: 'sitemap-and-robots',
            title: 'Sitemap & robots.txt',
            category: 'SEO & Metadata',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Found sitemap (${sitemapFile?.relPath || 'plugin'}) and robots (${robotsFile?.relPath}).`,
            findings: [],
        };
    }
    return {
        id: 9,
        key: 'sitemap-and-robots',
        title: 'Sitemap & robots.txt',
        category: 'SEO & Metadata',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: `Missing ${!hasSitemap && !hasRobots ? 'both sitemap and robots.txt' : !hasSitemap ? 'sitemap' : 'robots.txt'}.`,
        findings,
    };
}
