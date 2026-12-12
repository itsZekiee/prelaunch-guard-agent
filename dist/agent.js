"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_CLI_AGENTS = void 0;
exports.sortChecksBySeverity = sortChecksBySeverity;
exports.detectInstalledCliAgents = detectInstalledCliAgents;
exports.resolveUserPath = resolveUserPath;
exports.formatMainMenu = formatMainMenu;
exports.buildAgentPrompt = buildAgentPrompt;
exports.runAgentCommand = runAgentCommand;
const child_process_1 = require("child_process");
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
const readline_1 = __importDefault(require("readline"));
const banner_1 = require("./banner");
const fixer_1 = require("./fixer");
const installer_1 = require("./installer");
const html_1 = require("./reporters/html");
const terminal_1 = require("./reporters/terminal");
const utils_1 = require("./utils");
const SEVERITY_ORDER = {
    blocker: 0,
    high: 1,
    polish: 2,
};
const MENU_ANSI = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    mint: '\x1b[38;2;159;238;166m',
    emerald: '\x1b[38;2;88;201;107m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
};
function style(text, code, useColor) {
    return useColor ? `${code}${text}${MENU_ANSI.reset}` : text;
}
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
            (0, child_process_1.execFileSync)(locator, [bin], { stdio: 'ignore', timeout: 1500 });
            found.push(bin);
        }
        catch {
            // Not installed on PATH
        }
    }
    return found;
}
/**
 * Normalizes a user-typed directory path (strips surrounding quotes, expands leading `~`).
 */
function resolveUserPath(rawInput, baseDir = process.cwd()) {
    let cleaned = rawInput.trim();
    if ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
        cleaned = cleaned.slice(1, -1).trim();
    }
    if (cleaned === '~') {
        return os_1.default.homedir();
    }
    if (cleaned.startsWith('~/') || cleaned.startsWith('~\\')) {
        return path_1.default.join(os_1.default.homedir(), cleaned.slice(2));
    }
    return path_1.default.resolve(baseDir, cleaned);
}
/**
 * Formats the immediate interactive main menu displayed right under the banner.
 */
function formatMainMenu(params) {
    const useColor = params.useColor ?? (0, banner_1.supportsColor)();
    const key = (k) => style(`[${k}]`, MENU_ANSI.mint + MENU_ANSI.bold, useColor);
    const label = (t) => style(t, MENU_ANSI.bold, useColor);
    const dim = (t) => style(t, MENU_ANSI.dim, useColor);
    const rule = style('─'.repeat(75), MENU_ANSI.emerald, useColor);
    const lines = [];
    const dirWarning = params.isHomeOrRoot
        ? `  ${style('⚠ Home/system directory — choose [3] to set a web project folder', MENU_ANSI.yellow, useColor)}`
        : '';
    lines.push(`${label('Target Directory:')} ${params.targetDir}${dirWarning}`);
    if (params.targetUrl) {
        lines.push(`${label('Target Live URL: ')} ${params.targetUrl}`);
    }
    if (params.lastScore !== undefined) {
        lines.push(`${label('Last Audit Score:')} ${style(`${params.lastScore}/100`, MENU_ANSI.mint + MENU_ANSI.bold, useColor)}`);
    }
    if (params.detectedAgents.length > 0) {
        lines.push(`${label('Detected Agents: ')} ${style(params.detectedAgents.join(', '), MENU_ANSI.mint, useColor)}`);
    }
    lines.push(rule);
    lines.push(style('Select an action:', MENU_ANSI.mint + MENU_ANSI.bold, useColor));
    lines.push(`  ${key('1')} Run 30-Point Pre-Launch Audit & Interactive Walkthrough`);
    lines.push(`  ${key('2')} Run Live URL Audit (+ Optional Multi-Page Crawl)`);
    lines.push(`  ${key('3')} Change Target Project Directory`);
    lines.push(`  ${key('4')} Generate Shareable HTML Report ${dim('(prelaunch-report.html)')}`);
    lines.push(`  ${key('5')} Safe Auto-Fix Boilerplate ${dim('(--fix: robots.txt, sitemap, viewport, .gitignore)')}`);
    lines.push(`  ${key('6')} Print Copy-Paste AI Remediation Prompt`);
    lines.push(`  ${key('7')} Install AI Agent Skill ${dim('(SKILL.md for Claude, Cursor, Gemini, Antigravity, ...)')}`);
    if (params.detectedAgents.length > 0) {
        lines.push(`  ${key('8')} Hand Off to Terminal AI Agent ${dim(`(${params.detectedAgents.join(', ')})`)}`);
    }
    else {
        lines.push(`  ${key('8')} Hand Off to Terminal AI Agent ${dim('(none detected on PATH)')}`);
    }
    lines.push(`  ${key('q')} Quit`);
    lines.push(rule);
    return lines.join('\n');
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
async function runRemediationWalkthrough(params) {
    let report = params.initialReport;
    let failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
    let cursor = 0;
    process.stdout.write(`\nPre-Launch Guard — Target: ${report.targetDir}\n` +
        `Frameworks: ${report.frameworks.join(', ')} | Score: ${report.score}/100 | ` +
        `${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.warnings} WARN\n`);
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
            ...(failed.length > 1 ? ['[n] next'] : []),
            '[s] full summary',
            '[r] re-audit',
            '[f] safe auto-fix',
            '[p] AI prompt',
            '[i] install skill',
            ...(params.detectedAgents.length > 0 ? [`[l] launch ${params.detectedAgents[0]}`] : []),
            '[m] main menu',
            '[q] quit',
        ];
        const choice = (await params.ask(`\nAction (${menuParts.join(' | ')}): `)).toLowerCase();
        if (choice === 'q' || choice === 'quit' || choice === 'exit') {
            return { report, action: 'quit' };
        }
        else if (choice === 'm' || choice === 'menu' || choice === 'back') {
            return { report, action: 'menu' };
        }
        else if (choice === 'n' || choice === 'next') {
            cursor = failed.length > 0 ? (cursor + 1) % failed.length : 0;
        }
        else if (choice === 's' || choice === 'summary') {
            process.stdout.write(`\n${(0, terminal_1.formatTerminalReport)(report)}\n`);
        }
        else if (choice === 'r' || choice === 're-audit' || choice === 'refresh') {
            process.stdout.write('\nRe-running 30-point pre-launch audit...\n');
            report = await params.runAuditFn(params.activeOptions);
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
                report = await params.runAuditFn(params.activeOptions);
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
            process.stdout.write('\nInstalled Pre-Launch Guard AI Agent Skill:\n');
            for (const item of res.installed) {
                process.stdout.write(`  ✓ [${item.agent}] ${item.destination} (${item.filesCopied.length} file(s))\n`);
            }
        }
        else if (choice === 'l' || choice === 'launch') {
            if (params.detectedAgents.length === 0) {
                process.stdout.write('\nNo supported CLI agent (claude, gemini, codex, agy) detected on PATH. Use [p] to print the prompt.\n');
            }
            else {
                return { report, action: 'handoff', handoffAgent: params.detectedAgents[0] };
            }
        }
        else {
            process.stdout.write('Unrecognized choice. Press n, s, r, f, p, i, l, m, or q.\n');
        }
    }
}
/**
 * Interactive CMD Agent mode (`prelaunch-guard` / `pre-launch-web-checker agent` / `plwc agent`).
 * Shows an immediate interactive menu in TTY terminals, prevents accidental scanning of home/root
 * directories, walks the developer through failed checks in severity-first order, offers safe
 * scaffolding, HTML reporting, AI Agent Skill installation, and direct CLI agent handoff.
 */
async function runAgentCommand(options, runAuditFn) {
    // Direct non-interactive flags (--prompt / --handoff) run immediately
    if (options.promptOnly) {
        const report = await runAuditFn(options);
        process.stdout.write(`${buildAgentPrompt(report)}\n`);
        return 0;
    }
    if (options.handoffAgent) {
        process.stdout.write(`Scanning ${options.dir}...\n`);
        const report = await runAuditFn(options);
        const prompt = buildAgentPrompt(report);
        return launchCliAgentHandoff(options.handoffAgent, prompt, report.targetDir);
    }
    const detectedAgents = detectInstalledCliAgents();
    // Non-interactive environment (piped / CI): print severity-first queue and exit cleanly
    if (!process.stdin.isTTY) {
        if (!options.dirExplicit && (0, utils_1.isSystemOrHomeDirectory)(options.dir)) {
            process.stderr.write(`Refusing to scan system/home directory "${options.dir}" automatically.\n` +
                `Pass a web project directory with: prelaunch-guard --dir ./your-web-project\n`);
            return 1;
        }
        const report = await runAuditFn(options);
        const failed = sortChecksBySeverity(report.checks.filter((c) => c.status === 'FAIL'));
        process.stdout.write(`\nPre-Launch Guard CMD Agent — Target: ${report.targetDir}\n` +
            `Frameworks: ${report.frameworks.join(', ')} | Score: ${report.score}/100 | ` +
            `${report.summary.passed} PASS, ${report.summary.failed} FAIL, ${report.summary.warnings} WARN\n`);
        if (detectedAgents.length > 0) {
            process.stdout.write(`Detected Terminal AI Agents on PATH: ${detectedAgents.join(', ')}\n`);
        }
        if (failed.length === 0) {
            process.stdout.write('\n✓ Zero hard failures! Your project is ready for launch.\n');
            return 0;
        }
        process.stdout.write(`\nSeverity-First Remediation Queue (${failed.length} failed check(s)):\n`);
        failed.forEach((c, idx) => printCheckWalkthrough(c, idx, failed.length));
        process.stdout.write('\nTip: Run `prelaunch-guard --prompt` to output a copy-paste AI agent prompt, or `prelaunch-guard install-skill` to install SKILL.md.\n');
        return 1;
    }
    // Interactive TTY terminal mode: show choices immediately (never freeze scanning home dir)
    const rl = readline_1.default.createInterface({
        input: process.stdin,
        output: process.stdout,
    });
    let rlClosed = false;
    rl.on('close', () => {
        rlClosed = true;
    });
    const ask = (q) => new Promise((resolve) => {
        if (rlClosed) {
            resolve('q');
            return;
        }
        const onClose = () => resolve('q');
        rl.once('close', onClose);
        rl.question(q, (ans) => {
            rl.removeListener('close', onClose);
            resolve(ans.trim());
        });
    });
    const activeOptions = { ...options };
    let lastReport = null;
    let pendingHandoff = null;
    const promptForProjectDir = async (promptLabel) => {
        const raw = await ask(promptLabel);
        if (!raw)
            return false;
        const candidate = resolveUserPath(raw, activeOptions.dir);
        if (!fs_1.default.existsSync(candidate) || !fs_1.default.statSync(candidate).isDirectory()) {
            process.stdout.write(`✗ Directory not found: ${candidate}\n`);
            return false;
        }
        activeOptions.dir = candidate;
        activeOptions.dirExplicit = true;
        lastReport = null;
        process.stdout.write(`✓ Target directory set to: ${activeOptions.dir}\n`);
        return true;
    };
    const ensureSafeTargetDir = async () => {
        if (!(0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir))
            return true;
        process.stdout.write(`\n⚠ "${activeOptions.dir}" is your Home/system directory (scanning it can be very slow).\n`);
        const raw = await ask('Enter your web project folder path (or leave blank to cancel): ');
        if (!raw) {
            process.stdout.write('Cancelled. Use [3] to pick a project directory.\n');
            return false;
        }
        const candidate = resolveUserPath(raw, activeOptions.dir);
        if (!fs_1.default.existsSync(candidate) || !fs_1.default.statSync(candidate).isDirectory()) {
            process.stdout.write(`✗ Directory not found: ${candidate}\n`);
            return false;
        }
        activeOptions.dir = candidate;
        activeOptions.dirExplicit = true;
        lastReport = null;
        process.stdout.write(`✓ Target directory set to: ${activeOptions.dir}\n`);
        return true;
    };
    const executeAudit = async (overrides) => {
        const runOpts = { ...activeOptions, ...overrides };
        const urlNote = runOpts.url ? ` + ${runOpts.url}` : '';
        process.stdout.write(`\nScanning ${runOpts.dir}${urlNote}...\n`);
        const rep = await runAuditFn(runOpts);
        lastReport = rep;
        return rep;
    };
    try {
        let shouldQuit = false;
        // If the user explicitly passed --dir or --url to a real project, run right into the walkthrough
        if ((activeOptions.dirExplicit || Boolean(activeOptions.url)) &&
            !(0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir)) {
            const report = await executeAudit();
            const outcome = await runRemediationWalkthrough({
                initialReport: report,
                activeOptions,
                detectedAgents,
                ask,
                runAuditFn,
            });
            lastReport = outcome.report;
            if (outcome.action === 'quit') {
                shouldQuit = true;
            }
            else if (outcome.action === 'handoff' && outcome.handoffAgent) {
                pendingHandoff = { agent: outcome.handoffAgent, report: outcome.report };
            }
        }
        // Main Investigator interactive choice loop
        while (!shouldQuit && !pendingHandoff) {
            process.stdout.write(`\n${formatMainMenu({
                targetDir: activeOptions.dir,
                targetUrl: activeOptions.url,
                detectedAgents,
                isHomeOrRoot: (0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir),
                lastScore: lastReport?.score,
            })}\n`);
            const choice = (await ask('prelaunch-guard > ')).toLowerCase();
            if (choice === 'q' || choice === 'quit' || choice === 'exit') {
                break;
            }
            else if (choice === '1' || choice === 'audit' || choice === 'scan') {
                if (!(await ensureSafeTargetDir()))
                    continue;
                const report = await executeAudit();
                const outcome = await runRemediationWalkthrough({
                    initialReport: report,
                    activeOptions,
                    detectedAgents,
                    ask,
                    runAuditFn,
                });
                lastReport = outcome.report;
                if (outcome.action === 'quit')
                    break;
                if (outcome.action === 'handoff' && outcome.handoffAgent) {
                    pendingHandoff = { agent: outcome.handoffAgent, report: outcome.report };
                    break;
                }
            }
            else if (choice === '2' || choice === 'url' || choice === 'live') {
                if (!(await ensureSafeTargetDir()))
                    continue;
                const urlInput = await ask(`Enter live URL${activeOptions.url ? ` [${activeOptions.url}]` : ' (e.g. http://localhost:3000)'}: `);
                const chosenUrl = urlInput || activeOptions.url;
                if (!chosenUrl) {
                    process.stdout.write('No URL entered. Returning to menu.\n');
                    continue;
                }
                const crawlInput = await ask('Max pages to crawl [10, or 0 for single page]: ');
                const parsedCrawl = crawlInput === '' ? 10 : Number(crawlInput);
                activeOptions.url = chosenUrl;
                activeOptions.crawl = !Number.isNaN(parsedCrawl) && parsedCrawl > 0;
                activeOptions.maxCrawlPages = activeOptions.crawl ? parsedCrawl : undefined;
                const report = await executeAudit();
                const outcome = await runRemediationWalkthrough({
                    initialReport: report,
                    activeOptions,
                    detectedAgents,
                    ask,
                    runAuditFn,
                });
                lastReport = outcome.report;
                if (outcome.action === 'quit')
                    break;
                if (outcome.action === 'handoff' && outcome.handoffAgent) {
                    pendingHandoff = { agent: outcome.handoffAgent, report: outcome.report };
                    break;
                }
            }
            else if (choice === '3' || choice === 'dir' || choice === 'cd' || choice === 'folder') {
                await promptForProjectDir('Enter web project directory path: ');
            }
            else if (choice === '4' || choice === 'html' || choice === 'report') {
                if (!(await ensureSafeTargetDir()))
                    continue;
                const defaultOut = path_1.default.join(activeOptions.dir, 'prelaunch-report.html');
                const outInput = await ask(`Output HTML path [${defaultOut}]: `);
                const outPath = outInput ? resolveUserPath(outInput, activeOptions.dir) : defaultOut;
                const report = await executeAudit({ reportFormat: 'html', outPath });
                fs_1.default.mkdirSync(path_1.default.dirname(outPath), { recursive: true });
                fs_1.default.writeFileSync(outPath, (0, html_1.formatHtmlReport)(report), 'utf8');
                process.stdout.write(`\n✓ HTML report generated (Score: ${report.score}/100): ${outPath}\n`);
            }
            else if (choice === '5' || choice === 'fix') {
                if (!(await ensureSafeTargetDir()))
                    continue;
                const report = lastReport || (await executeAudit());
                const ctx = (0, utils_1.createProjectContext)(report.targetDir);
                const fixRes = (0, fixer_1.applySafeFixes)(ctx, report.checks);
                if (fixRes.applied.length > 0) {
                    process.stdout.write('\nApplied safe non-design boilerplate fixes:\n');
                    for (const a of fixRes.applied) {
                        process.stdout.write(`  ✓ ${a.file} — ${a.description}\n`);
                    }
                    await executeAudit();
                    process.stdout.write(`Updated Score: ${lastReport?.score}/100\n`);
                }
                else {
                    process.stdout.write('\nNo safe non-design boilerplate needed scaffolding.\n');
                }
                if (fixRes.skippedDesignItems.length > 0) {
                    process.stdout.write(`⚠ Design Safeguard: Skipped ${fixRes.skippedDesignItems.map((i) => `#${i.id} ${i.title}`).join(', ')}.\n`);
                }
            }
            else if (choice === '6' || choice === 'prompt') {
                if (!(await ensureSafeTargetDir()))
                    continue;
                const report = lastReport || (await executeAudit());
                process.stdout.write('\n══════════ COPY-PASTE AI AGENT PROMPT ══════════\n');
                process.stdout.write(`${buildAgentPrompt(report)}\n`);
                process.stdout.write('════════════════════════════════════════════════\n');
            }
            else if (choice === '7' || choice === 'install' || choice === 'skill') {
                const agentInput = (await ask('Target agent (all | antigravity | claude | cursor | gemini | codex | copilot | windsurf) [all]: ')).toLowerCase();
                const chosenAgent = agentInput || 'all';
                if (!(0, installer_1.isValidAgentTarget)(chosenAgent)) {
                    process.stdout.write(`✗ Invalid agent "${chosenAgent}".\n`);
                    continue;
                }
                const scopeInput = (await ask('Install scope (global | project) [global]: ')).toLowerCase();
                const isGlobal = scopeInput !== 'project';
                if (!isGlobal && !(await ensureSafeTargetDir()))
                    continue;
                const res = (0, installer_1.installAgentSkill)({
                    targetDir: activeOptions.dir,
                    agent: chosenAgent,
                    global: isGlobal,
                });
                process.stdout.write(`\n✓ Installed Pre-Launch Guard AI Agent Skill (${res.scope} scope):\n`);
                for (const item of res.installed) {
                    process.stdout.write(`  ✓ [${item.agent}] ${item.destination} (${item.filesCopied.length} file(s))\n`);
                }
            }
            else if (choice === '8' || choice === 'handoff' || choice === 'launch') {
                if (detectedAgents.length === 0) {
                    process.stdout.write('\nNo supported CLI agent (claude, gemini, codex, agy) detected on PATH. Use [6] to copy the AI prompt.\n');
                    continue;
                }
                let chosen = detectedAgents[0];
                if (detectedAgents.length > 1) {
                    const picked = (await ask(`Choose CLI agent (${detectedAgents.join(' | ')}) [${detectedAgents[0]}]: `)).toLowerCase();
                    if (picked) {
                        if (!detectedAgents.includes(picked)) {
                            process.stdout.write(`✗ "${picked}" is not among detected agents.\n`);
                            continue;
                        }
                        chosen = picked;
                    }
                }
                if (!(await ensureSafeTargetDir()))
                    continue;
                const report = lastReport || (await executeAudit());
                pendingHandoff = { agent: chosen, report };
                break;
            }
            else if (choice === '') {
                continue;
            }
            else {
                process.stdout.write('Unrecognized choice. Enter 1-8 or q to quit.\n');
            }
        }
    }
    finally {
        rl.close();
    }
    if (pendingHandoff) {
        return launchCliAgentHandoff(pendingHandoff.agent, buildAgentPrompt(pendingHandoff.report), pendingHandoff.report.targetDir);
    }
    return 0;
}
