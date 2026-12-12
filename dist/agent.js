"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_CLI_AGENTS = void 0;
exports.sortChecksBySeverity = sortChecksBySeverity;
exports.detectInstalledCliAgents = detectInstalledCliAgents;
exports.buildAgentPrompt = buildAgentPrompt;
exports.runAgentCommand = runAgentCommand;
const child_process_1 = require("child_process");
const readline_1 = __importDefault(require("readline"));
const banner_1 = require("./banner");
const fixer_1 = require("./fixer");
const installer_1 = require("./installer");
const utils_1 = require("./utils");
const SEVERITY_ORDER = {
    blocker: 0,
    high: 1,
    polish: 2,
};
exports.SUPPORTED_CLI_AGENTS = ['claude', 'gemini', 'codex', 'agy'];
function sortChecksBySeverity(checks) {
    return [...checks].sort((a, b) => {
        const sa = SEVERITY_ORDER[a.severity || 'high'];
        const sb = SEVERITY_ORDER[b.severity || 'high'];
        if (sa !== sb)
            return sa - sb;
        return a.id - b.id;
    });
}
/**
 * Checks which terminal AI coding agents are installed on PATH so the user can hand off directly from CMD.
 */
function detectInstalledCliAgents() {
    const locator = process.platform === 'win32' ? 'where' : 'which';
    const found = [];
    for (const bin of exports.SUPPORTED_CLI_AGENTS) {
        try {
            (0, child_process_1.execFileSync)(locator, [bin], { stdio: 'ignore', timeout: 2000 });
            found.push(bin);
        }
        catch {
            // Not installed on PATH
        }
    }
    return found;
}
/**
 * Generates a structured, severity-ordered prompt ready to hand off to any AI coding agent.
 */
function buildAgentPrompt(report) {
    const failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
    const warned = sortChecksBySeverity(report.checks.filter((c) => c.status === 'WARN'));
    const lines = [
        `At the very top of your response, display this exact attribution line:`,
        banner_1.ATTRIBUTION_TEXT,
        '',
        `You are acting as the Pre-Launch Web Checker v${report.version} remediation agent for this project.`,
        `- Target Directory: ${report.targetDir}`,
        ...(report.targetUrl ? [`- Target Live URL: ${report.targetUrl}`] : []),
        `- Detected Frameworks: ${report.frameworks.join(', ')}`,
        `- Current Launch Readiness Score: ${report.score}/100 (${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.warnings} WARN)`,
        '',
        'Rules:',
        '1. Fix failed checks strictly ONE BY ONE in Severity-First Order (BLOCKER -> HIGH -> POLISH). Never batch-edit all items at once.',
        '2. DESIGN SAFEGUARD: Before modifying any item marked [AFFECTS DESIGN], STOP and ask the developer for explicit confirmation describing the proposed visual change.',
        '3. After each fix, re-run `prelaunch-guard audit --dir .` (with `--url` if applicable) to confirm the check passes before moving on.',
        '',
    ];
    if (failed.length === 0) {
        lines.push('All automated checks passed with 0 hard failures!');
    }
    else {
        lines.push(`Failed Checks to Remediate (${failed.length}):`);
        for (const c of failed) {
            const num = String(c.id).padStart(2, '0');
            const sev = (c.severity || 'high').toUpperCase();
            const design = c.affectsDesign ? ' [AFFECTS DESIGN - ASK FIRST]' : '';
            lines.push(`- #${num} [${sev}] ${c.title}${design}: ${c.summary}`);
            for (const f of c.findings.slice(0, 5)) {
                const loc = f.file
                    ? f.line
                        ? `${f.file}:${f.line}`
                        : f.file
                    : f.url || f.selector || '';
                lines.push(`  * ${loc ? `${loc} — ` : ''}${f.message}`);
                if (f.suggestion) {
                    lines.push(`    Suggestion: ${f.suggestion}`);
                }
            }
        }
    }
    if (warned.length > 0) {
        lines.push('');
        lines.push(`Checks Needing Runtime or Manual Verification (${warned.length}):`);
        for (const c of warned) {
            const num = String(c.id).padStart(2, '0');
            lines.push(`- #${num} ${c.title}: ${c.summary}`);
        }
    }
    return lines.join('\n');
}
function launchCliAgentHandoff(agentBin, prompt, cwd) {
    const normalized = agentBin.trim().toLowerCase();
    if (!exports.SUPPORTED_CLI_AGENTS.includes(normalized)) {
        process.stderr.write(`Unsupported CLI agent "${agentBin}". Supported: ${exports.SUPPORTED_CLI_AGENTS.join(', ')}\n`);
        return 1;
    }
    process.stdout.write(`\nLaunching "${normalized}" in ${cwd} with your pre-launch audit brief...\n\n`);
    const result = (0, child_process_1.spawnSync)(normalized, [prompt], {
        cwd,
        stdio: 'inherit',
        shell: process.platform === 'win32',
    });
    if (result.error) {
        process.stderr.write(`Failed to launch "${normalized}": ${result.error.message}\nMake sure "${normalized}" is installed and available on your PATH.\n`);
        return 1;
    }
    return result.status ?? 0;
}
function printCheckWalkthrough(check, index, total) {
    const num = String(check.id).padStart(2, '0');
    const sev = (check.severity || 'high').toUpperCase();
    const designNote = check.affectsDesign
        ? '  ⚠ [AFFECTS DESIGN — confirm visual changes before editing]'
        : '';
    process.stdout.write('\n────────────────────────────────────────────────────────────────\n');
    process.stdout.write(`[${index + 1}/${total}] #${num} [${sev}] ${check.title}${designNote}\n`);
    process.stdout.write(`Summary: ${check.summary}\n`);
    for (const f of check.findings.slice(0, 6)) {
        const loc = f.file
            ? f.line
                ? `${f.file}:${f.line}`
                : f.file
            : f.url || f.selector || '';
        process.stdout.write(`  • ${loc ? `${loc} — ` : ''}${f.message}\n`);
        if (f.suggestion) {
            process.stdout.write(`    Fix: ${f.suggestion}\n`);
        }
    }
    if (check.findings.length > 6) {
        process.stdout.write(`  ...and ${check.findings.length - 6} more finding(s).\n`);
    }
    process.stdout.write('────────────────────────────────────────────────────────────────\n');
}
/**
 * Interactive CMD Agent mode (`prelaunch-guard` / `pre-launch-web-checker agent` / `plwc agent`).
 * Runs the full audit, walks the developer through failed checks in severity-first order,
 * offers safe scaffolding, installs the AI Agent Skill, or hands off directly to a CLI agent.
 */
async function runAgentCommand(options, runAuditFn) {
    let report = await runAuditFn(options);
    if (options.promptOnly) {
        process.stdout.write(`${buildAgentPrompt(report)}\n`);
        return 0;
    }
    if (options.handoffAgent) {
        const prompt = buildAgentPrompt(report);
        return launchCliAgentHandoff(options.handoffAgent, prompt, report.targetDir);
    }
    const detectedAgents = detectInstalledCliAgents();
    let failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
    process.stdout.write(`\nPre-Launch Guard CMD Agent — Target: ${report.targetDir}\n` +
        `Frameworks: ${report.frameworks.join(', ')} | Score: ${report.score}/100 | ` +
        `${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.warnings} WARN\n`);
    if (detectedAgents.length > 0) {
        process.stdout.write(`Detected Terminal AI Agents on PATH: ${detectedAgents.join(', ')}\n`);
    }
    // Non-interactive environment (piped / CI): print severity-first guide and exit cleanly
    if (!process.stdin.isTTY) {
        if (failed.length === 0) {
            process.stdout.write('\n✓ Zero hard failures! Your project is ready for launch.\n');
            return 0;
        }
        process.stdout.write(`\nSeverity-First Remediation Queue (${failed.length} failed check(s)):\n`);
        failed.forEach((c, idx) => printCheckWalkthrough(c, idx, failed.length));
        process.stdout.write('\nTip: Run `prelaunch-guard --prompt` to output a copy-paste AI agent prompt, or `prelaunch-guard install-skill` to install SKILL.md.\n');
        return 1;
    }
    const rl = readline_1.default.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    const ask = (q) => new Promise((resolve) => rl.question(q, (ans) => resolve(ans.trim().toLowerCase())));
    let cursor = 0;
    try {
        while (true) {
            if (failed.length === 0) {
                process.stdout.write(`\n✓ All hard checks pass! Launch Readiness Score: ${report.score}/100.\n`);
            }
            else {
                if (cursor >= failed.length)
                    cursor = 0;
                printCheckWalkthrough(failed[cursor], cursor, failed.length);
            }
            const menuParts = [
                ...(failed.length > 1 ? ['[n] next issue'] : []),
                '[r] re-audit',
                '[f] safe auto-fix',
                '[p] print AI prompt',
                '[i] install agent skill',
                ...(detectedAgents.length > 0 ? [`[l] launch ${detectedAgents[0]}`] : []),
                '[q] quit',
            ];
            const choice = await ask(`\nAction (${menuParts.join(' | ')}): `);
            if (choice === 'q' || choice === 'quit' || choice === 'exit') {
                break;
            }
            else if (choice === 'n' || choice === 'next') {
                cursor = failed.length > 0 ? (cursor + 1) % failed.length : 0;
            }
            else if (choice === 'r' || choice === 're-audit' || choice === 'refresh') {
                process.stdout.write('\nRe-running 30-point pre-launch audit...\n');
                report = await runAuditFn(options);
                failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
                cursor = 0;
                process.stdout.write(`Updated Score: ${report.score}/100 (${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.warnings} WARN)\n`);
            }
            else if (choice === 'f' || choice === 'fix') {
                const ctx = (0, utils_1.createProjectContext)(report.targetDir);
                const fixRes = (0, fixer_1.applySafeFixes)(ctx, report.checks);
                if (fixRes.applied.length > 0) {
                    process.stdout.write('\nApplied safe non-design boilerplate fixes:\n');
                    for (const a of fixRes.applied) {
                        process.stdout.write(`  ✓ ${a.file} — ${a.description}\n`);
                    }
                    report = await runAuditFn(options);
                    failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
                    cursor = 0;
                    process.stdout.write(`Updated Score: ${report.score}/100\n`);
                }
                else {
                    process.stdout.write('\nNo safe non-design boilerplate needed scaffolding.\n');
                }
                if (fixRes.skippedDesignItems.length > 0) {
                    process.stdout.write(`⚠ Design Safeguard: Skipped ${fixRes.skippedDesignItems.map((i) => `#${i.id} ${i.title}`).join(', ')}.\n`);
                }
            }
            else if (choice === 'p' || choice === 'prompt') {
                process.stdout.write('\n══════════ COPY-PASTE AI AGENT PROMPT ══════════\n');
                process.stdout.write(`${buildAgentPrompt(report)}\n`);
                process.stdout.write('════════════════════════════════════════════════\n');
            }
            else if (choice === 'i' || choice === 'install') {
                const res = (0, installer_1.installAgentSkill)({ targetDir: report.targetDir });
                process.stdout.write('\nInstalled Pre-Launch Web Checker AI Agent Skill:\n');
                for (const item of res.installed) {
                    process.stdout.write(`  ✓ [${item.agent}] ${item.destination} (${item.filesCopied.length} file(s))\n`);
                }
            }
            else if (choice === 'l' || choice === 'launch') {
                if (detectedAgents.length === 0) {
                    process.stdout.write('\nNo supported CLI agent (claude, gemini, codex, agy) detected on PATH. Use [p] to print the prompt.\n');
                }
                else {
                    rl.close();
                    return launchCliAgentHandoff(detectedAgents[0], buildAgentPrompt(report), report.targetDir);
                }
            }
            else {
                process.stdout.write('Unrecognized choice. Press n, r, f, p, i, l, or q.\n');
            }
        }
    }
    finally {
        rl.close();
    }
    return failed.length > 0 ? 1 : 0;
}
