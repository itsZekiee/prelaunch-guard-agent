"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SECRET_PATTERNS = void 0;
exports.scanContentForSecrets = scanContentForSecrets;
exports.checkApiKeysOffFrontend = checkApiKeysOffFrontend;
exports.checkForceHttpsStatic = checkForceHttpsStatic;
const utils_1 = require("../utils");
exports.SECRET_PATTERNS = [
    { name: 'Stripe Live Secret Key', regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/g },
    { name: 'Stripe Restricted Live Key', regex: /\brk_live_[0-9a-zA-Z]{16,}\b/g },
    { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g },
    { name: 'AWS Access Key ID', regex: /\bAKIA[0-9A-Z]{16}\b/g },
    { name: 'GitHub Personal Access Token', regex: /\bghp_[A-Za-z0-9]{36}\b/g },
    { name: 'GitHub Fine-Grained PAT', regex: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
    { name: 'OpenAI API Key', regex: /\bsk-(?:proj|live|svcacct)-[A-Za-z0-9\-_]{20,}\b/g },
    { name: 'Anthropic API Key', regex: /\bsk-ant-[A-Za-z0-9\-_]{20,}\b/g },
    { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z\-]{10,}\b/g },
    {
        name: 'Private Key PEM Block',
        regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    },
];
const PUBLIC_ENV_SECRET_REGEX = /\b(?:NEXT_PUBLIC_|VITE_|REACT_APP_|NUXT_PUBLIC_)[A-Z0-9_]*(?:SECRET|PRIVATE|SERVICE_ROLE|API_SECRET|ACCESS_KEY|DB_PASS|DATABASE_URL|ADMIN_KEY|TOKEN)[A-Z0-9_]*|(?:(?:process\.env\.|import\.meta\.env\.)PUBLIC_[A-Z0-9_]*(?:SECRET|PRIVATE|SERVICE_ROLE|API_SECRET|ACCESS_KEY|DB_PASS|DATABASE_URL|ADMIN_KEY|TOKEN)[A-Z0-9_]*)/g;
const CLIENT_SCAN_EXTENSIONS = new Set([
    '.js',
    '.jsx',
    '.ts',
    '.tsx',
    '.mjs',
    '.cjs',
    '.vue',
    '.svelte',
    '.astro',
    '.html',
    '.htm',
    '.php',
    '.env',
]);
function maskSecret(raw) {
    if (raw.length <= 10)
        return `${raw.slice(0, 4)}***`;
    return `${raw.slice(0, 6)}...${raw.slice(-4)}`;
}
function isScannableForSecrets(relPath, ext) {
    const base = relPath.split('/').pop() || '';
    if (base.startsWith('.env')) {
        // Allow scanning .env, .env.local, .env.production, etc. (skip .env.example if only placeholders)
        return !/\.env\.(example|sample|template)$/i.test(base);
    }
    return CLIENT_SCAN_EXTENSIONS.has(ext);
}
function isServerOnlyPath(relPath) {
    const lower = relPath.toLowerCase();
    return (/(^|\/)(api|server|backend|actions|controllers|functions|supabase\/functions)\//.test(lower) ||
        /\.server\.(ts|js)$/.test(lower));
}
/**
 * Pure scanner function (exported for unit testing) that scans a single file's content for exposed secrets.
 */
function scanContentForSecrets(relPath, content) {
    const findings = [];
    const serverOnly = isServerOnlyPath(relPath);
    // 1. Public env var prefixes containing sensitive names
    PUBLIC_ENV_SECRET_REGEX.lastIndex = 0;
    let envMatch;
    while ((envMatch = PUBLIC_ENV_SECRET_REGEX.exec(content)) !== null) {
        findings.push({
            file: relPath,
            line: (0, utils_1.getLineNumber)(content, envMatch.index),
            message: `Sensitive key exposed via client-bundled env prefix: ${envMatch[0]}`,
            suggestion: 'Remove the public prefix and access this secret strictly inside server-side API routes or Server Actions.',
        });
    }
    // 2. Hardcoded secret token patterns
    for (const pattern of exports.SECRET_PATTERNS) {
        pattern.regex.lastIndex = 0;
        let match;
        while ((match = pattern.regex.exec(content)) !== null) {
            // Skip obvious placeholder/example credentials (e.g., strings containing EXAMPLE, PLACEHOLDER, YOUR_, DUMMY, or TEST_KEY)
            if (/EXAMPLE|PLACEHOLDER|YOUR_|DUMMY|TEST_KEY/i.test(match[0]))
                continue;
            findings.push({
                file: relPath,
                line: (0, utils_1.getLineNumber)(content, match.index),
                message: `${pattern.name} detected (${maskSecret(match[0])})${serverOnly ? ' — hardcoded in server file' : ' — exposed in client-accessible code'}`,
                suggestion: 'Rotate this credential immediately and load it exclusively from a server-side environment variable.',
            });
        }
    }
    // 3. Direct reference to SUPABASE_SERVICE_ROLE_KEY or similar in client code
    if (!serverOnly && !relPath.startsWith('.env')) {
        const serviceRoleMatch = /\b(SUPABASE_SERVICE_ROLE_KEY|STRIPE_SECRET_KEY|AWS_SECRET_ACCESS_KEY)\b/.exec(content);
        if (serviceRoleMatch) {
            findings.push({
                file: relPath,
                line: (0, utils_1.getLineNumber)(content, serviceRoleMatch.index),
                message: `Server-only secret variable referenced in client-side file: ${serviceRoleMatch[0]}`,
                suggestion: 'Move all calls requiring this secret to a server-side endpoint.',
            });
        }
    }
    return findings;
}
/**
 * Check #3: API keys off the front end
 */
function checkApiKeysOffFrontend(ctx) {
    const findings = [];
    for (const file of ctx.files) {
        if (!isScannableForSecrets(file.relPath, file.ext))
            continue;
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        findings.push(...scanContentForSecrets(file.relPath, content));
    }
    if (findings.length === 0) {
        return {
            id: 3,
            key: 'api-keys-off-frontend',
            title: 'API keys off the front end',
            category: 'Security',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: 'No exposed API keys, private keys, or sensitive public env vars detected.',
            findings: [],
        };
    }
    return {
        id: 3,
        key: 'api-keys-off-frontend',
        title: 'API keys off the front end',
        category: 'Security',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: `Found ${findings.length} potential exposed secret(s) or sensitive public env variable(s).`,
        findings,
    };
}
const HTTPS_CONFIG_FILES = [
    /^vercel\.json$/i,
    /^netlify\.toml$/i,
    /^next\.config\.(js|mjs|cjs|ts)$/i,
    /^(public\/)?\.htaccess$/i,
    /(^|\/)nginx\.conf$/i,
    /^(src\/)?middleware\.(ts|js)$/i,
    /^(public\/)?_headers$/i,
    /^(public\/)?_redirects$/i,
    /^firebase\.json$/i,
    /^fly\.toml$/i,
    /^app\/Providers\/AppServiceProvider\.php$/i,
];
const HTTPS_ENFORCEMENT_REGEX = /Strict-Transport-Security|force_https\s*=\s*true|RewriteRule.*https:\/\/|return\s+301\s+https:\/\/|x-forwarded-proto|URL::forceScheme\(\s*['"]https['"]\s*\)|https:\/\/.*301|upgrade-insecure-requests/i;
/**
 * Check #4: Force HTTPS (static config check; upgraded with live protocol/HSTS in runtime.ts)
 */
function checkForceHttpsStatic(ctx) {
    const matchedConfigs = [];
    for (const file of ctx.files) {
        if (!HTTPS_CONFIG_FILES.some((re) => re.test(file.relPath)))
            continue;
        const content = ctx.readText(file.relPath);
        if (HTTPS_ENFORCEMENT_REGEX.test(content)) {
            matchedConfigs.push(file.relPath);
        }
    }
    if (matchedConfigs.length > 0) {
        return {
            id: 4,
            key: 'force-https',
            title: 'Force HTTPS',
            category: 'Security',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `HTTPS redirect or HSTS header configured in: ${matchedConfigs.join(', ')}.`,
            findings: [],
        };
    }
    return {
        id: 4,
        key: 'force-https',
        title: 'Force HTTPS',
        category: 'Security',
        status: 'WARN',
        affectsDesign: false,
        mode: 'static',
        summary: 'No explicit HTTPS redirect or HSTS header found in project config files (verify host enforces HTTPS or pass --url).',
        findings: [
            {
                message: 'No Strict-Transport-Security (HSTS) header or HTTP-to-HTTPS redirect rule detected in hosting/server configs.',
                suggestion: 'Configure HSTS headers (e.g., Strict-Transport-Security: max-age=63072000; includeSubDomains; preload) in vercel.json, netlify.toml, next.config.*, .htaccess, or nginx.conf.',
            },
        ],
    };
}
