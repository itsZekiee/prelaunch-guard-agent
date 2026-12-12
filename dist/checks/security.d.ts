import { CheckResult, Finding, ProjectContext } from '../types';
export interface SecretPattern {
    name: string;
    regex: RegExp;
}
export declare const SECRET_PATTERNS: SecretPattern[];
/**
 * Pure scanner function (exported for unit testing) that scans a single file's content for exposed secrets.
 */
export declare function scanContentForSecrets(relPath: string, content: string): Finding[];
/**
 * Check #3: API keys off the front end
 */
export declare function checkApiKeysOffFrontend(ctx: ProjectContext): CheckResult;
/**
 * Check #4: Force HTTPS (static config check; upgraded with live protocol/HSTS in runtime.ts)
 */
export declare function checkForceHttpsStatic(ctx: ProjectContext): CheckResult;
