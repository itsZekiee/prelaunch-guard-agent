"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.applySafeFixes = applySafeFixes;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const utils_1 = require("./utils");
function resolveStaticAssetDir(ctx) {
    const hasPublicDir = fs_1.default.existsSync(path_1.default.join(ctx.rootDir, 'public'));
    const hasStaticDir = fs_1.default.existsSync(path_1.default.join(ctx.rootDir, 'static'));
    if (ctx.frameworks.includes('SvelteKit') && hasStaticDir) {
        return path_1.default.join(ctx.rootDir, 'static');
    }
    if (hasPublicDir ||
        ctx.frameworks.some((f) => /Next\.js|React|Vite|Astro|Nuxt|Vue|Laravel/i.test(f))) {
        const pub = path_1.default.join(ctx.rootDir, 'public');
        fs_1.default.mkdirSync(pub, { recursive: true });
        return pub;
    }
    return ctx.rootDir;
}
/**
 * Safely scaffolds missing non-design boilerplate ONLY:
 *  - robots.txt
 *  - starter sitemap.xml
 *  - missing <meta name="viewport"> in static HTML entrypoints
 *  - .env / .env.local entries in .gitignore
 *
 * STRICT SAFEGUARD: Never modifies anything with `affectsDesign: true`.
 */
function applySafeFixes(ctx, checks) {
    const applied = [];
    // Record all failed design-impacting items so the developer is explicitly alerted
    const skippedDesignItems = checks
        .filter((c) => c.status === 'FAIL' && c.affectsDesign)
        .map((c) => ({ id: c.id, key: c.key, title: c.title }));
    const staticDir = resolveStaticAssetDir(ctx);
    // 1. Scaffold missing robots.txt (non-design)
    const hasRobots = ctx.files.some((f) => /(^|\/)robots\.(txt|ts|js|mjs)$/i.test(f.relPath));
    if (!hasRobots) {
        const robotsPath = path_1.default.join(staticDir, 'robots.txt');
        if (!fs_1.default.existsSync(robotsPath)) {
            const content = [
                'User-agent: *',
                'Allow: /',
                '',
                'Sitemap: https://example.com/sitemap.xml',
                '',
            ].join('\n');
            fs_1.default.writeFileSync(robotsPath, content, 'utf8');
            applied.push({
                file: (0, utils_1.normalizePath)(path_1.default.relative(ctx.rootDir, robotsPath)),
                description: 'Created starter robots.txt',
            });
        }
    }
    // 2. Scaffold missing starter sitemap.xml (non-design)
    const pkgStr = JSON.stringify(ctx.packageJson || {});
    const hasSitemap = ctx.files.some((f) => /(^|\/)(sitemap(-index)?\.xml|sitemap\.(ts|js|mjs)|next-sitemap\.config\.(js|cjs|mjs|ts))$/i.test(f.relPath)) || /@astrojs\/sitemap|@nuxtjs\/sitemap|next-sitemap|vite-plugin-sitemap/i.test(pkgStr);
    if (!hasSitemap) {
        const sitemapPath = path_1.default.join(staticDir, 'sitemap.xml');
        if (!fs_1.default.existsSync(sitemapPath)) {
            const today = new Date().toISOString().slice(0, 10);
            const content = [
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
                '  <url>',
                '    <loc>https://example.com/</loc>',
                `    <lastmod>${today}</lastmod>`,
                '    <priority>1.0</priority>',
                '  </url>',
                '</urlset>',
                '',
            ].join('\n');
            fs_1.default.writeFileSync(sitemapPath, content, 'utf8');
            applied.push({
                file: (0, utils_1.normalizePath)(path_1.default.relative(ctx.rootDir, sitemapPath)),
                description: 'Created starter sitemap.xml (update https://example.com/ with your domain)',
            });
        }
    }
    // 3. Add missing <meta name="viewport"> in static HTML entrypoints (non-visual head tag)
    const htmlEntrypoints = ctx.files.filter((f) => /^(index\.html|public\/index\.html|src\/index\.html)$/i.test(f.relPath));
    for (const htmlFile of htmlEntrypoints) {
        const content = fs_1.default.readFileSync(htmlFile.absPath, 'utf8');
        const hasViewport = /<meta\b[^>]*name\s*=\s*['"]viewport['"]/i.test(content);
        if (!hasViewport && /<head\b[^>]*>/i.test(content)) {
            const updated = content.replace(/<head(\b[^>]*)>/i, '<head$1>\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">');
            fs_1.default.writeFileSync(htmlFile.absPath, updated, 'utf8');
            applied.push({
                file: htmlFile.relPath,
                description: 'Injected <meta name="viewport" content="width=device-width, initial-scale=1.0"> into <head>',
            });
        }
    }
    // 4. Ensure .env and .env.local are in .gitignore (non-design)
    const gitignorePath = path_1.default.join(ctx.rootDir, '.gitignore');
    if (!fs_1.default.existsSync(gitignorePath)) {
        fs_1.default.writeFileSync(gitignorePath, '.env\n.env.local\n.env*.local\n', 'utf8');
        applied.push({
            file: '.gitignore',
            description: 'Created .gitignore with .env, .env.local, and .env*.local',
        });
    }
    else {
        const existing = fs_1.default.readFileSync(gitignorePath, 'utf8');
        const toAdd = [];
        if (!/^\s*\.env(\*|\..+)?\s*$/m.test(existing)) {
            toAdd.push('.env');
        }
        if (!/^\s*\.env(\*|\.local|\.\*\.local)\s*$/m.test(existing)) {
            toAdd.push('.env.local');
        }
        if (toAdd.length > 0) {
            const suffix = (existing.endsWith('\n') ? '' : '\n') + '\n# Environment secrets\n' + toAdd.join('\n') + '\n';
            fs_1.default.writeFileSync(gitignorePath, existing + suffix, 'utf8');
            applied.push({
                file: '.gitignore',
                description: `Added ${toAdd.join(', ')} to .gitignore`,
            });
        }
    }
    return { applied, skippedDesignItems };
}
