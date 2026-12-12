import { AuditReport, CheckResult, CLIOptions } from './types';
export declare const SUPPORTED_CLI_AGENTS: readonly ["claude", "gemini", "codex", "agy"];
export declare function sortChecksBySeverity(checks: CheckResult[]): CheckResult[];
/**
 * Checks which terminal AI coding agents are installed on PATH so the user can hand off directly from CMD.
 */
export declare function detectInstalledCliAgents(): string[];
/**
 * Generates a structured, severity-ordered prompt ready to hand off to any AI coding agent.
 */
export declare function buildAgentPrompt(report: AuditReport): string;
/**
 * Interactive CMD Agent mode (`prelaunch-guard` / `pre-launch-web-checker agent` / `plwc agent`).
 * Runs the full audit, walks the developer through failed checks in severity-first order,
 * offers safe scaffolding, installs the AI Agent Skill, or hands off directly to a CLI agent.
 */
export declare function runAgentCommand(options: CLIOptions, runAuditFn: (opts: CLIOptions) => Promise<AuditReport>): Promise<number>;
