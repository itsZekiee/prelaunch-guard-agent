import { CheckResult, FixResult, ProjectContext } from './types';
/**
 * Safely scaffolds missing non-design boilerplate ONLY:
 *  - robots.txt
 *  - starter sitemap.xml
 *  - missing <meta name="viewport"> in static HTML entrypoints
 *  - .env / .env.local entries in .gitignore
 *
 * STRICT SAFEGUARD: Never modifies anything with `affectsDesign: true`.
 */
export declare function applySafeFixes(ctx: ProjectContext, checks: CheckResult[]): FixResult;
