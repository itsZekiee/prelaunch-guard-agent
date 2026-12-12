"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkPrivacyPolicy = checkPrivacyPolicy;
exports.checkTermsPage = checkTermsPage;
exports.checkCookieBanner = checkCookieBanner;
const utils_1 = require("../utils");
const PRIVACY_FILE_PATTERN = /(^|\/)(privacy|privacy-policy|privacypolicy|data-privacy)(\/index|\/page|\/\+?page)?\.(html|htm|tsx|jsx|ts|js|vue|svelte|astro|mdx?|blade\.php)$/i;
const TERMS_FILE_PATTERN = /(^|\/)(terms|terms-of-service|terms-and-conditions|terms-of-use|tos)(\/index|\/page|\/\+?page)?\.(html|htm|tsx|jsx|ts|js|vue|svelte|astro|mdx?|blade\.php)$/i;
const PRIVACY_ROUTE_PATTERN = /(?:path|href|to|Route::get)\s*[:=(]\s*['"`]\/?(?:legal\/)?(?:privacy|privacy-policy|data-privacy)['"`]/i;
const TERMS_ROUTE_PATTERN = /(?:path|href|to|Route::get)\s*[:=(]\s*['"`]\/?(?:legal\/)?(?:terms|terms-of-service|terms-and-conditions|tos)['"`]/i;
const TRACKING_SIGNATURES = [
    { name: 'Google Analytics / gtag', regex: /\bgtag\s*\(|googletagmanager\.com\/gtag/i },
    { name: 'Google Tag Manager', regex: /googletagmanager\.com\/gtm\.js|\bGTM-[A-Z0-9]+/i },
    { name: 'Meta / Facebook Pixel', regex: /\bfbq\s*\(|connect\.facebook\.net/i },
    { name: 'Google AdSense', regex: /\badsbygoogle\b|pagead2\.googlesyndication\.com/i },
    { name: 'Microsoft Clarity', regex: /clarity\.ms\/tag/i },
    { name: 'Hotjar', regex: /static\.hotjar\.com|\bhj\s*\(/i },
    { name: 'TikTok Pixel', regex: /analytics\.tiktok\.com|\bttq\./i },
    { name: 'LinkedIn Insight Tag', regex: /snap\.licdn\.com|_linkedin_partner_id/i },
];
const COOKIE_CONSENT_PATTERNS = [
    /cookie[-_ ]?(banner|consent|notice|policy|modal|bar|popup)/i,
    /\b(CookieBanner|CookieConsent|ConsentBanner|ConsentManager)\b/,
    /\b(cookiebot|onetrust|osano|klaro|termly|iubenda|cookieyes|silktide|vanilla-cookieconsent|react-cookie-consent)\b/i,
    /localStorage\.(get|set)Item\s*\(\s*['"`][^'"`]*cookie[^'"`]*consent/i,
];
/**
 * Check #1: Privacy policy page
 */
function checkPrivacyPolicy(ctx) {
    const matchedFiles = ctx.files.filter((f) => PRIVACY_FILE_PATTERN.test(f.relPath));
    if (matchedFiles.length > 0) {
        const file = matchedFiles[0];
        const content = ctx.readText(file.relPath);
        const hasSubstance = content.trim().length >= 120;
        if (!hasSubstance) {
            return {
                id: 1,
                key: 'privacy-policy',
                title: 'Privacy policy page',
                category: 'Legal & Privacy',
                status: 'WARN',
                affectsDesign: false,
                mode: 'static',
                summary: `Privacy policy file exists (${file.relPath}) but appears to be a stub.`,
                findings: [
                    {
                        file: file.relPath,
                        message: 'Privacy policy page has very little content (< 120 chars).',
                        suggestion: 'Document what user data is collected, why it is collected, retention, and user rights (Data Privacy Act compliance).',
                    },
                ],
            };
        }
        return {
            id: 1,
            key: 'privacy-policy',
            title: 'Privacy policy page',
            category: 'Legal & Privacy',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Privacy policy page found at ${file.relPath}.`,
            findings: [],
        };
    }
    // Fallback: check SPA / Laravel route definitions
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (PRIVACY_ROUTE_PATTERN.test(content)) {
            return {
                id: 1,
                key: 'privacy-policy',
                title: 'Privacy policy page',
                category: 'Legal & Privacy',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Privacy policy route detected in ${file.relPath}.`,
                findings: [],
            };
        }
    }
    return {
        id: 1,
        key: 'privacy-policy',
        title: 'Privacy policy page',
        category: 'Legal & Privacy',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'No Privacy Policy page or route was detected.',
        findings: [
            {
                message: 'Missing Privacy Policy route (e.g., /privacy or /privacy-policy).',
                suggestion: 'Create a Privacy Policy page explaining what personal data is collected, why it is processed, and how users can contact you (Data Privacy Act compliance).',
            },
        ],
    };
}
/**
 * Check #2: Terms page
 */
function checkTermsPage(ctx) {
    const matchedFiles = ctx.files.filter((f) => TERMS_FILE_PATTERN.test(f.relPath));
    if (matchedFiles.length > 0) {
        const file = matchedFiles[0];
        const content = ctx.readText(file.relPath);
        if (content.trim().length < 120) {
            return {
                id: 2,
                key: 'terms-page',
                title: 'Terms page',
                category: 'Legal & Privacy',
                status: 'WARN',
                affectsDesign: false,
                mode: 'static',
                summary: `Terms page exists (${file.relPath}) but appears to be a stub.`,
                findings: [
                    {
                        file: file.relPath,
                        message: 'Terms page has very little content (< 120 chars).',
                        suggestion: 'Populate the Terms of Service page with usage rules, liability limitations, and governing law.',
                    },
                ],
            };
        }
        return {
            id: 2,
            key: 'terms-page',
            title: 'Terms page',
            category: 'Legal & Privacy',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Terms of Service page found at ${file.relPath}.`,
            findings: [],
        };
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (TERMS_ROUTE_PATTERN.test(content)) {
            return {
                id: 2,
                key: 'terms-page',
                title: 'Terms page',
                category: 'Legal & Privacy',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Terms of Service route detected in ${file.relPath}.`,
                findings: [],
            };
        }
    }
    return {
        id: 2,
        key: 'terms-page',
        title: 'Terms page',
        category: 'Legal & Privacy',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'No Terms of Service / Terms & Conditions page or route was detected.',
        findings: [
            {
                message: 'Missing Terms page (e.g., /terms or /terms-of-service).',
                suggestion: 'Create a Terms of Service page outlining acceptable use, disclaimers, and site rules, and link it in the footer.',
            },
        ],
    };
}
/**
 * Check #5: Cookie banner (required when tracking/advertising scripts exist)
 */
function checkCookieBanner(ctx) {
    const trackerFindings = [];
    let hasConsentBanner = false;
    // Check package.json for consent libraries
    const pkgDeps = JSON.stringify({
        ...ctx.packageJson?.dependencies,
        ...ctx.packageJson?.devDependencies,
    });
    if (/cookie-consent|cookieconsent|cookiebot|onetrust|klaro|c15t/i.test(pkgDeps)) {
        hasConsentBanner = true;
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        if (/cookie[-_ ]?(banner|consent)/i.test(file.relPath)) {
            hasConsentBanner = true;
        }
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        if (!hasConsentBanner && COOKIE_CONSENT_PATTERNS.some((re) => re.test(content))) {
            hasConsentBanner = true;
        }
        for (const sig of TRACKING_SIGNATURES) {
            const match = sig.regex.exec(content);
            if (match) {
                trackerFindings.push({
                    file: file.relPath,
                    line: (0, utils_1.getLineNumber)(content, match.index),
                    message: `Detected tracking/advertising script: ${sig.name}`,
                    suggestion: 'Add a cookie consent banner that blocks non-essential tracking scripts until the user opts in.',
                });
            }
        }
    }
    if (trackerFindings.length === 0) {
        return {
            id: 5,
            key: 'cookie-banner',
            title: 'Cookie banner',
            category: 'Legal & Privacy',
            status: 'PASS',
            affectsDesign: true,
            mode: 'static',
            summary: 'No tracking or advertising scripts detected; cookie banner is not required.',
            findings: [],
        };
    }
    if (hasConsentBanner) {
        return {
            id: 5,
            key: 'cookie-banner',
            title: 'Cookie banner',
            category: 'Legal & Privacy',
            status: 'PASS',
            affectsDesign: true,
            mode: 'static',
            summary: `Tracking scripts detected (${trackerFindings.length}) and cookie consent banner/mechanism found.`,
            findings: [],
        };
    }
    return {
        id: 5,
        key: 'cookie-banner',
        title: 'Cookie banner',
        category: 'Legal & Privacy',
        status: 'FAIL',
        affectsDesign: true,
        mode: 'static',
        summary: `Found ${trackerFindings.length} tracking/advertising script(s) without a cookie consent banner.`,
        findings: trackerFindings,
    };
}
