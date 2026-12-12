"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkProductionHygiene = checkProductionHygiene;
const child_process_1 = require("child_process");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const utils_1 = require("../utils");
const TEST_FILE_REGEX = /(^|\/)(?:__tests__|tests?|specs?|e2e)\/|\.(?:test|spec)\.[a-z]+$/i;
const MAX_CONSOLE_LOGS_ALLOWED = 5;
function runOptionalNpmAudit(rootDir) {
    const lockPath = path_1.default.join(rootDir, 'package-lock.json');
    if (!fs_1.default.existsSync(lockPath))
        return null;
    try {
        const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const stdout = (0, child_process_1.execFileSync)(npmBin, ['audit', '--audit-level=high', '--json'], {
            cwd: rootDir,
            encoding: 'utf8',
            timeout: 8000,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        const parsed = JSON.parse(stdout);
        const high = parsed.metadata?.vulnerabilities?.high || 0;
        const critical = parsed.metadata?.vulnerabilities?.critical || 0;
        if (high + critical > 0) {
            return {
                file: 'package-lock.json',
                message: `npm audit reported ${high} high and ${critical} critical vulnerability(ies).`,
                suggestion: 'Run `npm audit fix` or upgrade affected packages before launch.',
            };
        }
        return null;
    }
    catch (err) {
        // npm audit exits with code 1 when vulnerabilities are found and prints JSON to stdout
        const e = err;
        if (e && e.stdout) {
            try {
                const parsed = JSON.parse(String(e.stdout));
                const high = parsed.metadata?.vulnerabilities?.high || 0;
                const critical = parsed.metadata?.vulnerabilities?.critical || 0;
                if (high + critical > 0) {
                    return {
                        file: 'package-lock.json',
                        message: `npm audit reported ${high} high and ${critical} critical vulnerability(ies).`,
                        suggestion: 'Run `npm audit fix` or upgrade affected packages before launch.',
                    };
                }
            }
            catch {
                // Offline or non-JSON error — stay non-blocking
            }
        }
        return null;
    }
}
/**
 * Check #24: Production hygiene
 * - Leftover `debugger;` statements in non-test source files
 * - Excessive `console.log(` calls in non-test source files
 * - `.env` / `.env.local` entries in `.gitignore`
 * - Optional non-blocking `npm audit --audit-level=high --json`
 */
function checkProductionHygiene(ctx, options = {}) {
    const hardFindings = [];
    const warnFindings = [];
    const consoleLocations = [];
    for (const file of (0, utils_1.getSourceFiles)(ctx)) {
        if (TEST_FILE_REGEX.test(file.relPath))
            continue;
        const content = ctx.readText(file.relPath);
        if (!content)
            continue;
        // 1. debugger statements
        const debuggerRegex = /(?:^|[;\s{])debugger\s*;?/gm;
        let dbgMatch;
        while ((dbgMatch = debuggerRegex.exec(content)) !== null) {
            hardFindings.push({
                file: file.relPath,
                line: (0, utils_1.getLineNumber)(content, dbgMatch.index),
                message: 'Leftover `debugger` statement in production source code.',
                suggestion: 'Remove the `debugger` statement before shipping.',
            });
        }
        // 2. console.log calls
        const consoleRegex = /\bconsole\.log\s*\(/g;
        let cMatch;
        while ((cMatch = consoleRegex.exec(content)) !== null) {
            consoleLocations.push({
                file: file.relPath,
                line: (0, utils_1.getLineNumber)(content, cMatch.index),
            });
        }
    }
    if (consoleLocations.length > MAX_CONSOLE_LOGS_ALLOWED) {
        warnFindings.push({
            file: consoleLocations[0].file,
            line: consoleLocations[0].line,
            message: `Found ${consoleLocations.length} console.log() calls in non-test files (recommended <= ${MAX_CONSOLE_LOGS_ALLOWED}).`,
            suggestion: 'Remove debug console.log calls or replace with a structured logger.',
        });
    }
    // 3. .gitignore checks for .env and .env.local
    const gitignorePath = path_1.default.join(ctx.rootDir, '.gitignore');
    if (!fs_1.default.existsSync(gitignorePath)) {
        hardFindings.push({
            file: '.gitignore',
            message: 'No .gitignore file found; .env / .env.local secrets risk being committed.',
            suggestion: 'Create a .gitignore file containing `.env` and `.env.local` (or run with --fix).',
        });
    }
    else {
        const giContent = fs_1.default.readFileSync(gitignorePath, 'utf8');
        const ignoresEnv = /^\s*\.env(\*|\..+)?\s*$/m.test(giContent);
        const ignoresEnvLocal = /^\s*\.env(\*|\.local|\.\*\.local)\s*$/m.test(giContent);
        if (!ignoresEnv || !ignoresEnvLocal) {
            hardFindings.push({
                file: '.gitignore',
                message: '.gitignore does not explicitly exclude `.env` and `.env.local`.',
                suggestion: 'Add `.env`, `.env.local`, and `.env*.local` to .gitignore (or run with --fix).',
            });
        }
    }
    // 4. Optional non-blocking npm audit
    if (options.runNpmAudit !== false) {
        const auditFinding = runOptionalNpmAudit(ctx.rootDir);
        if (auditFinding) {
            warnFindings.push(auditFinding);
        }
    }
    const allFindings = [...hardFindings, ...warnFindings];
    if (hardFindings.length > 0) {
        return {
            id: 24,
            key: 'production-hygiene',
            title: 'Production hygiene',
            category: 'Production Readiness & Runtime',
            severity: 'polish',
            status: 'FAIL',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: `Found ${hardFindings.length} production hygiene issue(s)${warnFindings.length ? ` and ${warnFindings.length} warning(s)` : ''}.`,
            findings: allFindings,
        };
    }
    if (warnFindings.length > 0) {
        return {
            id: 24,
            key: 'production-hygiene',
            title: 'Production hygiene',
            category: 'Production Readiness & Runtime',
            severity: 'polish',
            status: 'WARN',
            affectsDesign: false,
            mode: 'static',
            extended: true,
            summary: `Production hygiene passed with ${warnFindings.length} advisory warning(s).`,
            findings: warnFindings,
        };
    }
    return {
        id: 24,
        key: 'production-hygiene',
        title: 'Production hygiene',
        category: 'Production Readiness & Runtime',
        severity: 'polish',
        status: 'PASS',
        affectsDesign: false,
        mode: 'static',
        extended: true,
        summary: 'No leftover debugger statements, excessive console.log calls, or .env .gitignore gaps detected.',
        findings: [],
    };
}
