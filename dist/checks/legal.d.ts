import { CheckResult, ProjectContext } from '../types';
/**
 * Check #1: Privacy policy page
 */
export declare function checkPrivacyPolicy(ctx: ProjectContext): CheckResult;
/**
 * Check #2: Terms page
 */
export declare function checkTermsPage(ctx: ProjectContext): CheckResult;
/**
 * Check #5: Cookie banner (required when tracking/advertising scripts exist)
 */
export declare function checkCookieBanner(ctx: ProjectContext): CheckResult;
