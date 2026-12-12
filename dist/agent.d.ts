import { AuditReport, CheckResult, CLIOptions } from './types';
export interface MenuItem {
    id: 'audit' | 'live' | 'dir' | 'html' | 'fix' | 'handoff' | 'skill';
    key: string;
    label: string;
    description: string;
}
export declare const MAIN_MENU_ITEMS: readonly MenuItem[];
export declare const SUPPORTED_CLI_AGENTS: readonly ["claude", "gemini", "codex", "agy"];
export declare function sortChecksBySeverity(checks: CheckResult[]): CheckResult[];
/**
 * Checks which terminal AI coding agents are installed on PATH so the user can hand off directly from CMD.
 */
export declare function detectInstalledCliAgents(): string[];
/**
 * Normalizes a user-typed directory path (strips surrounding quotes, expands leading `~`).
 */
export declare function resolveUserPath(rawInput: string, baseDir?: string): string;
/**
 * Renders the rounded bordered interactive Investigator Menu (matching modern workbench TUIs).
 * Every line is strictly clamped to `boxWidth` so in-place ANSI redraws never wrap.
 */
export declare function formatMainMenu(params: {
    targetDir: string;
    repoLabel?: string;
    targetUrl?: string;
    detectedAgents: string[];
    isHomeOrRoot: boolean;
    lastScore?: number;
    selectedIndex?: number;
    useColor?: boolean;
    maxWidth?: number;
}): string;
/**
 * Generates a structured, severity-ordered prompt ready to hand off to any AI coding agent.
 */
export declare function buildAgentPrompt(report: AuditReport): string;
/**
 * Interactive CMD Agent mode (`prelaunch-guard` / `pre-launch-web-checker agent` / `plwc agent`).
 * Shows an immediate interactive menu in TTY terminals, prevents accidental scanning of home/root
 * directories, walks the developer through failed checks in severity-first order, offers safe
 * scaffolding, HTML reporting, AI Agent Skill installation, and direct CLI agent handoff.
 */
export declare function runAgentCommand(options: CLIOptions, runAuditFn: (opts: CLIOptions) => Promise<AuditReport>): Promise<number>;
