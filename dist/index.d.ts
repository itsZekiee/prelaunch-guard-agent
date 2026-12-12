import { AuditReport, CheckResult, CLIOptions } from './types';
export declare const TOOL_NAME = "prelaunch-guard";
export declare const TOOL_VERSION = "3.0.0";
/**
 * Computes weighted 0-100 Launch Readiness Score (Blockers weighted highest).
 */
export declare function calculateLaunchScore(checks: CheckResult[]): number;
export declare function runAudit(options: CLIOptions): Promise<AuditReport>;
export interface ParsedCLI {
    options: CLIOptions;
    showHelp: boolean;
    showVersion: boolean;
}
export declare function parseArgs(argv: string[], defaultCommand?: CLIOptions['command']): ParsedCLI;
export declare function runCli(argv: string[], defaultCommand?: CLIOptions['command']): Promise<number>;
export * from './types';
export * from './banner';
export * from './config';
export * from './baseline';
export * from './fixer';
export * from './installer';
export * from './agent';
export * from './repo';
export * from './checks/contrast';
export * from './checks/security';
export * from './checks/securityHeaders';
export * from './checks/hygiene';
export * from './checks/crawler';
export * from './checks/webVitals';
export * from './checks/compressionCaching';
export * from './checks/indexability';
export * from './checks/cookieSecurity';
export * from './checks/mixedContentAndExposure';
export * from './checks/tlsAndRedirects';
export * from './reporters/html';
export * from './reporters/json';
export * from './reporters/terminal';
