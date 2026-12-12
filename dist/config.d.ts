import { CheckResult, PrelaunchConfig } from './types';
export declare const DEFAULT_CONFIG: PrelaunchConfig;
export interface LoadedConfig {
    config: PrelaunchConfig;
    configPath?: string;
}
export declare function parseConfigObject(raw: unknown): PrelaunchConfig;
/**
 * Loads and validates .prelaunchrc.json from an explicit path or auto-discovers it in targetDir.
 */
export declare function loadConfig(targetDir: string, explicitConfigPath?: string): LoadedConfig;
/**
 * Finds whether a check is waived via config.ignoreChecks, returning the optional reason.
 */
export declare function findIgnoreRule(check: Pick<CheckResult, 'id' | 'key'>, ignoreChecks: PrelaunchConfig['ignoreChecks']): {
    ignored: boolean;
    reason?: string;
};
/**
 * Applies ignoreChecks rules to an array of CheckResults, marking waived checks as SKIPPED.
 */
export declare function applyIgnoreChecks(checks: CheckResult[], ignoreChecks: PrelaunchConfig['ignoreChecks']): CheckResult[];
