import { CheckResult, ProjectContext } from '../types';
/**
 * Check #24: Production hygiene
 * - Leftover `debugger;` statements in non-test source files
 * - Excessive `console.log(` calls in non-test source files
 * - `.env` / `.env.local` entries in `.gitignore`
 * - Optional non-blocking `npm audit --audit-level=high --json`
 */
export declare function checkProductionHygiene(ctx: ProjectContext, options?: {
    runNpmAudit?: boolean;
}): CheckResult;
