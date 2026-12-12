export type CheckStatus = 'PASS' | 'FAIL' | 'WARN' | 'SKIPPED';
export type CheckSeverity = 'blocker' | 'high' | 'polish';
export type CheckCategory = 'Legal & Privacy' | 'Security' | 'SEO & Metadata' | 'Media & Performance' | 'Accessibility & Mobile' | 'UX, Links & Forms' | 'Production Readiness & Runtime';
export type CheckMode = 'static' | 'browser' | 'hybrid';
export interface Finding {
    message: string;
    file?: string;
    line?: number;
    selector?: string;
    url?: string;
    suggestion?: string;
}
export interface CheckResult {
    id: number;
    key: string;
    title: string;
    category: CheckCategory;
    severity?: CheckSeverity;
    status: CheckStatus;
    affectsDesign: boolean;
    mode: CheckMode;
    summary: string;
    findings: Finding[];
    skippedReason?: string;
    extended?: boolean;
}
export interface IgnoreCheckRule {
    check: string | number;
    reason?: string;
}
export interface PrelaunchConfig {
    maxImageSizeKb: number;
    lcpThresholdMs: number;
    clsThreshold: number;
    inpThresholdMs: number;
    ttfbThresholdMs: number;
    tlsMinDaysRemaining: number;
    maxCrawlPages: number;
    ignoreChecks: Array<string | number | IgnoreCheckRule>;
    ignorePaths: string[];
    runNpmAudit?: boolean;
}
export type CLICommand = 'audit' | 'install-skill' | 'agent';
export type AgentTarget = 'all' | 'claude' | 'cursor' | 'antigravity' | 'gemini' | 'codex' | 'copilot' | 'windsurf';
export interface CLIOptions {
    command?: CLICommand;
    dir: string;
    dirExplicit?: boolean;
    repoUrl?: string;
    repoLabel?: string;
    url?: string;
    json: boolean;
    timeoutMs: number;
    crawl?: boolean;
    maxCrawlPages?: number;
    configPath?: string;
    fix?: boolean;
    reportFormat?: 'terminal' | 'json' | 'html';
    outPath?: string;
    baselinePath?: string;
    installAgent?: AgentTarget;
    installGlobal?: boolean;
    promptOnly?: boolean;
    handoffAgent?: string;
}
export interface CapturedScreenshot {
    label: string;
    url: string;
    viewport: string;
    mimeType: 'image/png' | 'image/jpeg';
    base64: string;
}
export interface BaselineDiff {
    baselinePath: string;
    newFailures: CheckResult[];
    fixedItems: CheckResult[];
    preExistingFailures: CheckResult[];
}
export interface FixAction {
    file: string;
    description: string;
}
export interface FixResult {
    applied: FixAction[];
    skippedDesignItems: Array<{
        id: number;
        key: string;
        title: string;
    }>;
}
export interface AuditSummary {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
    skipped: number;
    designImpactingFailures: number;
}
export interface AuditReport {
    attribution: string;
    tool: string;
    version: string;
    timestamp: string;
    targetDir: string;
    targetUrl?: string;
    frameworks: string[];
    playwrightAvailable: boolean;
    score: number;
    configPath?: string;
    crawledUrls?: string[];
    screenshots?: CapturedScreenshot[];
    summary: AuditSummary;
    checks: CheckResult[];
    missingTasks: CheckResult[];
    baselineDiff?: BaselineDiff;
    fixResult?: FixResult;
}
export interface ProjectFile {
    /** Absolute path on disk */
    absPath: string;
    /** Normalized POSIX-style path relative to targetDir */
    relPath: string;
    /** Lowercase file extension including dot (e.g., '.tsx') */
    ext: string;
    /** File size in bytes */
    size: number;
}
export interface ProjectContext {
    rootDir: string;
    files: ProjectFile[];
    frameworks: string[];
    packageJson: Record<string, unknown> | null;
    readText(relPath: string): string;
}
