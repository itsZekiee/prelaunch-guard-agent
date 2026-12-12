"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkCustom404Page = checkCustom404Page;
exports.checkFormValidation = checkFormValidation;
exports.checkSpamProtection = checkSpamProtection;
exports.checkAnalytics = checkAnalytics;
exports.checkClearCtaPerPage = checkClearCtaPerPage;
const utils_1 = require("../utils");
const NOT_FOUND_FILE_PATTERN = /(^|\/)(404|not-found|\+error|error)(\/index)?\.(html|htm|tsx|jsx|ts|js|vue|svelte|astro|blade\.php)$/i;
const HOME_LINK_PATTERN = /(?:href|to)\s*=\s*['"`]\/['"`]|router\.push\(\s*['"`]\/['"`]\s*\)|navigate\(\s*['"`]\/['"`]\s*\)|url\(\s*['"`]\/['"`]\s*\)|route\(\s*['"`]home['"`]\s*\)/i;
/**
 * Check #15: Custom 404 page (with clear link/button back to Home '/')
 */
function checkCustom404Page(ctx) {
    const notFoundFiles = ctx.files.filter((f) => NOT_FOUND_FILE_PATTERN.test(f.relPath));
    if (notFoundFiles.length === 0) {
        return {
            id: 15,
            key: 'custom-404-page',
            title: 'Custom 404 page',
            category: 'UX, Links & Forms',
            status: 'FAIL',
            affectsDesign: true,
            mode: 'static',
            summary: 'No custom 404 / not-found page detected.',
            findings: [
                {
                    message: 'Missing custom 404 page (e.g., 404.html, app/not-found.tsx, pages/404.tsx, src/routes/+error.svelte).',
                    suggestion: 'Create a friendly custom 404 page with a clear link or button returning users to Home ("/").',
                },
            ],
        };
    }
    const fileWithHomeLink = notFoundFiles.find((f) => HOME_LINK_PATTERN.test(ctx.readText(f.relPath)));
    if (!fileWithHomeLink) {
        return {
            id: 15,
            key: 'custom-404-page',
            title: 'Custom 404 page',
            category: 'UX, Links & Forms',
            status: 'FAIL',
            affectsDesign: true,
            mode: 'static',
            summary: `Custom 404 page exists (${notFoundFiles[0].relPath}), but no link/button back to Home ("/") was found.`,
            findings: [
                {
                    file: notFoundFiles[0].relPath,
                    message: '404 page does not contain a clear link/button back to "/".',
                    suggestion: 'Add a prominent link or button pointing to "/" (e.g., <a href="/">Back to Home</a>).',
                },
            ],
        };
    }
    return {
        id: 15,
        key: 'custom-404-page',
        title: 'Custom 404 page',
        category: 'UX, Links & Forms',
        status: 'PASS',
        affectsDesign: true,
        mode: 'static',
        summary: `Custom 404 page with Home link found at ${fileWithHomeLink.relPath}.`,
        findings: [],
    };
}
function findFormFiles(ctx) {
    const results = [];
    for (const file of (0, utils_1.getMarkupFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        const match = /<form\b/i.exec(content);
        if (match) {
            results.push({ relPath: file.relPath, line: (0, utils_1.getLineNumber)(content, match.index) });
        }
    }
    return results;
}
const CLIENT_VALIDATION_REGEX = /\b(required|type\s*=\s*['"](?:email|url|number|tel)['"]|pattern\s*=|minLength|maxLength|react-hook-form|useForm|formik|vee-validate|superforms|zodResolver|yupResolver|checkValidity|reportValidity)\b/i;
const SERVER_HANDLER_PATH_REGEX = /(^|\/)(api|server|actions|controllers|routes|functions|backend)\//i;
const SERVER_VALIDATION_REGEX = /\b(safeParse|\.parse\(|z\.object|yup\.object|Joi\.object|Validator::make|->validate\(|express-validator|class-validator|valibot|arktype|400|422)\b/;
/**
 * Check #17: Form validation (both client-side and server-side)
 */
function checkFormValidation(ctx) {
    const formFiles = findFormFiles(ctx);
    if (formFiles.length === 0) {
        return {
            id: 17,
            key: 'form-validation',
            title: 'Form validation',
            category: 'UX, Links & Forms',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: 'No <form> elements detected; form validation check passed.',
            findings: [],
        };
    }
    const findings = [];
    let hasAnyClientValidation = false;
    for (const formFile of formFiles) {
        const content = ctx.readText(formFile.relPath);
        if (CLIENT_VALIDATION_REGEX.test(content)) {
            hasAnyClientValidation = true;
        }
        else {
            findings.push({
                file: formFile.relPath,
                line: formFile.line,
                message: 'Form lacks client-side validation (no required, type="email", pattern, or validation library detected).',
                suggestion: 'Add HTML5 constraints (required, type="email", minLength) or a schema validator like Zod + React Hook Form.',
            });
        }
    }
    // Check server-side validation across backend/API/server-action files
    let hasServerValidation = false;
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        const isServerFile = SERVER_HANDLER_PATH_REGEX.test(file.relPath) ||
            /['"]use server['"]/.test(content) ||
            /export\s+async\s+function\s+(POST|PUT|PATCH)\b/.test(content);
        if (isServerFile && SERVER_VALIDATION_REGEX.test(content)) {
            hasServerValidation = true;
            break;
        }
    }
    if (!hasServerValidation) {
        findings.push({
            file: formFiles[0].relPath,
            line: formFiles[0].line,
            message: 'No server-side form validation detected in API routes, Server Actions, or backend controllers.',
            suggestion: 'Validate and sanitize all submitted payloads on the server (e.g., Zod safeParse, Laravel $request->validate(), or Joi) and return HTTP 400/422 on invalid input.',
        });
    }
    if (findings.length === 0 && hasAnyClientValidation && hasServerValidation) {
        return {
            id: 17,
            key: 'form-validation',
            title: 'Form validation',
            category: 'UX, Links & Forms',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: `Client-side and server-side validation detected across ${formFiles.length} form file(s).`,
            findings: [],
        };
    }
    return {
        id: 17,
        key: 'form-validation',
        title: 'Form validation',
        category: 'UX, Links & Forms',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: `Form validation incomplete (${!hasAnyClientValidation ? 'missing client validation' : ''}${!hasAnyClientValidation && !hasServerValidation ? ' & ' : ''}${!hasServerValidation ? 'missing server validation' : ''}).`,
        findings,
    };
}
const SPAM_PROTECTION_REGEX = /\b(turnstile|cf-turnstile|recaptcha|g-recaptcha|hcaptcha|h-captcha|honeypot|bot-field|netlify-honeypot|@upstash\/ratelimit|express-rate-limit|rateLimit|rate-limit|throttle:|hp_field|website_url)\b/i;
/**
 * Check #18: Spam protection (honeypot, Turnstile, reCAPTCHA, hCaptcha, or server rate limiting)
 */
function checkSpamProtection(ctx) {
    const formFiles = findFormFiles(ctx);
    if (formFiles.length === 0) {
        return {
            id: 18,
            key: 'spam-protection',
            title: 'Spam protection',
            category: 'UX, Links & Forms',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: 'No <form> elements detected; spam protection not required.',
            findings: [],
        };
    }
    const pkgStr = JSON.stringify(ctx.packageJson || {});
    if (SPAM_PROTECTION_REGEX.test(pkgStr)) {
        return {
            id: 18,
            key: 'spam-protection',
            title: 'Spam protection',
            category: 'UX, Links & Forms',
            status: 'PASS',
            affectsDesign: false,
            mode: 'static',
            summary: 'Spam protection / rate-limiting dependency detected in package.json.',
            findings: [],
        };
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (SPAM_PROTECTION_REGEX.test(content)) {
            return {
                id: 18,
                key: 'spam-protection',
                title: 'Spam protection',
                category: 'UX, Links & Forms',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Spam protection mechanism detected in ${file.relPath}.`,
                findings: [],
            };
        }
    }
    return {
        id: 18,
        key: 'spam-protection',
        title: 'Spam protection',
        category: 'UX, Links & Forms',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: `Found ${formFiles.length} form(s) with no spam protection (honeypot, Turnstile, reCAPTCHA, hCaptcha, or rate limiting).`,
        findings: formFiles.map((f) => ({
            file: f.relPath,
            line: f.line,
            message: 'Form is unprotected against automated spam submissions.',
            suggestion: 'Add a hidden honeypot input, Cloudflare Turnstile / hCaptcha / reCAPTCHA, or server-side rate limiting.',
        })),
    };
}
const ANALYTICS_PATTERNS = [
    { name: 'Google Analytics 4', regex: /googletagmanager\.com\/gtag|\bG-[A-Z0-9]{6,}\b|@next\/third-parties\/google/i },
    { name: 'Plausible Analytics', regex: /plausible\.io|next-plausible/i },
    { name: 'Umami Analytics', regex: /\bumami\b.*script|data-website-id/i },
    { name: 'PostHog', regex: /\bposthog\b|posthog-js/i },
    { name: 'Vercel Analytics', regex: /@vercel\/analytics/i },
    { name: 'Microsoft Clarity', regex: /clarity\.ms/i },
    { name: 'Fathom Analytics', regex: /usefathom\.com|fathom-client/i },
    { name: 'Cloudflare Web Analytics', regex: /static\.cloudflareinsights\.com/i },
    { name: 'Mixpanel / Amplitude / Matomo', regex: /\b(mixpanel|amplitude|matomo|simpleanalytics)\b/i },
];
/**
 * Check #19: Analytics
 */
function checkAnalytics(ctx) {
    const pkgStr = JSON.stringify(ctx.packageJson || {});
    for (const provider of ANALYTICS_PATTERNS) {
        if (provider.regex.test(pkgStr)) {
            return {
                id: 19,
                key: 'analytics',
                title: 'Analytics',
                category: 'UX, Links & Forms',
                status: 'PASS',
                affectsDesign: false,
                mode: 'static',
                summary: `Analytics integration detected (${provider.name} in package.json).`,
                findings: [],
            };
        }
    }
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        for (const provider of ANALYTICS_PATTERNS) {
            if (provider.regex.test(content)) {
                return {
                    id: 19,
                    key: 'analytics',
                    title: 'Analytics',
                    category: 'UX, Links & Forms',
                    status: 'PASS',
                    affectsDesign: false,
                    mode: 'static',
                    summary: `Analytics integration detected (${provider.name} in ${file.relPath}).`,
                    findings: [],
                };
            }
        }
    }
    return {
        id: 19,
        key: 'analytics',
        title: 'Analytics',
        category: 'UX, Links & Forms',
        status: 'FAIL',
        affectsDesign: false,
        mode: 'static',
        summary: 'No analytics integration detected (GA4, Plausible, Umami, PostHog, Vercel Analytics, etc.).',
        findings: [
            {
                message: 'Missing analytics tracking script or SDK.',
                suggestion: 'Configure privacy-friendly analytics (e.g., Plausible, Umami, Vercel Analytics) or GA4 before launch.',
            },
        ],
    };
}
const CTA_PATTERN = /<(?:button|Button)\b|type\s*=\s*['"]submit['"]|role\s*=\s*['"]button['"]|class(?:Name)?\s*=\s*['"][^'"]*\b(?:cta|btn-primary|primary-btn|button-primary)\b[^'"]*['"]|>(?:\s*)(?:get started|sign up|start free|book a? ?(?:call|demo)|contact us|buy now|subscribe|try (?:it )?(?:free|now)|download|join now|request (?:demo|access)|learn more|shop now)(?:\s*)</i;
/**
 * Check #20: One clear CTA per page (affectsDesign: true)
 */
function checkClearCtaPerPage(ctx) {
    const pageFiles = (0, utils_1.getMarkupFiles)(ctx).filter((f) => (0, utils_1.isPageLikeFile)(f.relPath));
    if (pageFiles.length === 0) {
        // Fallback to checking any markup file
        const anyMarkup = (0, utils_1.getMarkupFiles)(ctx);
        const hasCta = anyMarkup.some((f) => CTA_PATTERN.test(ctx.readText(f.relPath)));
        if (hasCta) {
            return {
                id: 20,
                key: 'clear-cta-per-page',
                title: 'One clear CTA per page',
                category: 'UX, Links & Forms',
                status: 'PASS',
                affectsDesign: true,
                mode: 'static',
                summary: 'Primary call-to-action button/link detected in project markup.',
                findings: [],
            };
        }
        return {
            id: 20,
            key: 'clear-cta-per-page',
            title: 'One clear CTA per page',
            category: 'UX, Links & Forms',
            status: 'FAIL',
            affectsDesign: true,
            mode: 'static',
            summary: 'No clear primary call-to-action (CTA) button or link detected.',
            findings: [
                {
                    message: 'No clear primary CTA detected across markup files.',
                    suggestion: 'Add a prominent primary call-to-action button/link (e.g., "Get Started", "Contact Us", "Sign Up") on key pages.',
                },
            ],
        };
    }
    const missingCtaPages = [];
    for (const page of pageFiles) {
        // Skip legal pages (privacy/terms) where a primary CTA is not mandatory
        if (/(privacy|terms|tos|legal|cookie)/i.test(page.relPath))
            continue;
        const content = ctx.readText(page.relPath);
        if (!CTA_PATTERN.test(content)) {
            missingCtaPages.push({
                file: page.relPath,
                message: 'Page has no obvious primary CTA button or action link.',
                suggestion: 'Add one clear, above-the-fold primary CTA guiding the visitor to the next action.',
            });
        }
    }
    if (missingCtaPages.length === 0) {
        return {
            id: 20,
            key: 'clear-cta-per-page',
            title: 'One clear CTA per page',
            category: 'UX, Links & Forms',
            status: 'PASS',
            affectsDesign: true,
            mode: 'static',
            summary: `Primary CTA detected across ${pageFiles.length} page file(s).`,
            findings: [],
        };
    }
    return {
        id: 20,
        key: 'clear-cta-per-page',
        title: 'One clear CTA per page',
        category: 'UX, Links & Forms',
        status: 'FAIL',
        affectsDesign: true,
        mode: 'static',
        summary: `${missingCtaPages.length} page(s) lack a clear primary call-to-action.`,
        findings: missingCtaPages,
    };
}
