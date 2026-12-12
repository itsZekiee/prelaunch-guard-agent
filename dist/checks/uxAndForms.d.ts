import { CheckResult, ProjectContext } from '../types';
/**
 * Check #15: Custom 404 page (with clear link/button back to Home '/')
 */
export declare function checkCustom404Page(ctx: ProjectContext): CheckResult;
/**
 * Check #17: Form validation (both client-side and server-side)
 */
export declare function checkFormValidation(ctx: ProjectContext): CheckResult;
/**
 * Check #18: Spam protection (honeypot, Turnstile, reCAPTCHA, hCaptcha, or server rate limiting)
 */
export declare function checkSpamProtection(ctx: ProjectContext): CheckResult;
/**
 * Check #19: Analytics
 */
export declare function checkAnalytics(ctx: ProjectContext): CheckResult;
/**
 * Check #20: One clear CTA per page (affectsDesign: true)
 */
export declare function checkClearCtaPerPage(ctx: ProjectContext): CheckResult;
