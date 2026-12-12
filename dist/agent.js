"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SUPPORTED_CLI_AGENTS = exports.MAIN_MENU_ITEMS = void 0;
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
const repo_1 = require("./repo");
const utils_1 = require("./utils");
const SEVERITY_ORDER = {
    blocker: 0,
    high: 1,
    polish: 2,
};
exports.MAIN_MENU_ITEMS = [
    {
        id: 'audit',
        key: '1',
        label: 'Quick Audit (Folder / Repo)',
        description: '30-point audit on a local project or pasted GitHub repository link',
    },
    {
        id: 'live',
        key: '2',
        label: 'Live URL & Crawl Audit',
        description: 'Playwright runtime checks, Core Web Vitals, TLS & route crawl',
    },
    {
        id: 'dir',
        key: '3',
        label: 'Set Target (Folder / GitHub)',
        description: 'Enter a local project folder path or paste a GitHub repo link',
    },
    {
        id: 'html',
        key: '4',
        label: 'Generate HTML Report',
        description: 'Build shareable prelaunch-report.html with score & screenshots',
    },
    {
        id: 'fix',
        key: '5',
        label: 'Safe Auto-Fix (--fix)',
        description: 'Scaffold robots.txt, sitemap.xml, viewport & .gitignore safely',
    },
    {
        id: 'handoff',
        key: '6',
        label: 'AI Prompt & Agent Handoff',
        description: 'Print remediation prompt or launch claude / codex / gemini / agy',
    },
    {
        id: 'skill',
        key: '7',
        label: 'Install AI Agent Skill',
        description: 'Install SKILL.md globally or locally for your coding agents',
    },
];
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
function truncateText(text, maxLen) {
    if (maxLen <= 1)
        return text.slice(0, Math.max(0, maxLen));
    if (text.length <= maxLen)
        return text;
    return `${text.slice(0, maxLen - 1)}…`;
}
function padRight(text, width) {
    if (text.length >= width)
        return text.slice(0, width);
    return text + ' '.repeat(width - text.length);
}
function styleText(text, code, useColor) {
    return useColor ? `${code}${text}${banner_1.THEME_ANSI.reset}` : text;
}
/**
 * Renders the rounded bordered interactive Investigator Menu (matching modern workbench TUIs).
 * Every line is strictly clamped to `boxWidth` so in-place ANSI redraws never wrap.
 */
function formatMainMenu(params) {
    const useColor = params.useColor ?? (0, banner_1.supportsColor)();
    const trueColor = (0, banner_1.supportsTrueColor)();
    const borderCol = trueColor ? banner_1.THEME_ANSI.emerald : banner_1.THEME_ANSI.green;
    const titleCol = trueColor ? banner_1.THEME_ANSI.mintLight : banner_1.THEME_ANSI.brightGreen;
    const pointerCol = trueColor ? banner_1.THEME_ANSI.mintMid : banner_1.THEME_ANSI.brightGreen;
    const terminalCols = params.maxWidth ??
        (typeof process.stdout.columns === 'number' && process.stdout.columns > 0
            ? process.stdout.columns
            : 114);
    const boxWidth = Math.min(112, Math.max(76, terminalCols - 2));
    const innerWidth = boxWidth - 2; // excludes left/right │ borders
    const selectedIdx = Math.max(0, Math.min(exports.MAIN_MENU_ITEMS.length - 1, params.selectedIndex ?? 0));
    const b = (s) => styleText(s, borderCol, useColor);
    const boxRow = (visibleLen, renderedContent) => {
        const pad = Math.max(0, innerWidth - visibleLen);
        return `${b('│')}${renderedContent}${' '.repeat(pad)}${b('│')}`;
    };
    const lines = [];
    // Top rounded border with embedded centered title
    const headerTitle = ' Prelaunch Guard – Investigator Menu ';
    const dashesTotal = Math.max(2, innerWidth - headerTitle.length);
    const leftDashes = Math.floor(dashesTotal / 2);
    const rightDashes = dashesTotal - leftDashes;
    lines.push(`${b(`╭${'─'.repeat(leftDashes)}`)}${styleText(headerTitle, titleCol + banner_1.THEME_ANSI.bold, useColor)}${b(`${'─'.repeat(rightDashes)}╮`)}`);
    // Top breathing row
    lines.push(boxRow(0, ''));
    // Two-column aligned menu items
    const leftMargin = '  ';
    const pointerColWidth = 5; // "▸    " or "     "
    const labelColWidth = boxWidth >= 96 ? 33 : 28;
    const gapWidth = 2;
    const descMaxWidth = Math.max(16, innerWidth - leftMargin.length - pointerColWidth - labelColWidth - gapWidth - 2);
    exports.MAIN_MENU_ITEMS.forEach((item, idx) => {
        const isActive = idx === selectedIdx;
        const pointerRaw = isActive ? '▸    ' : '     ';
        const numPrefix = `${item.key}. `;
        const labelText = truncateText(item.label, labelColWidth - numPrefix.length);
        const labelCellRaw = padRight(`${numPrefix}${labelText}`, labelColWidth);
        const descRaw = truncateText(item.description, descMaxWidth);
        const visibleLen = leftMargin.length + pointerRaw.length + labelCellRaw.length + gapWidth + descRaw.length;
        const renderedPointer = isActive
            ? styleText(pointerRaw, pointerCol + banner_1.THEME_ANSI.bold, useColor)
            : pointerRaw;
        const renderedNum = isActive
            ? styleText(numPrefix, pointerCol + banner_1.THEME_ANSI.bold, useColor)
            : styleText(numPrefix, banner_1.THEME_ANSI.dim, useColor);
        const labelPaddedRest = labelCellRaw.slice(numPrefix.length);
        const renderedLabel = isActive
            ? styleText(labelPaddedRest, banner_1.THEME_ANSI.white + banner_1.THEME_ANSI.bold, useColor)
            : styleText(labelPaddedRest, banner_1.THEME_ANSI.white, useColor);
        const renderedDesc = isActive
            ? styleText(descRaw, banner_1.THEME_ANSI.white, useColor)
            : styleText(descRaw, banner_1.THEME_ANSI.dim, useColor);
        const content = `${leftMargin}${renderedPointer}${renderedNum}${renderedLabel}${' '.repeat(gapWidth)}${renderedDesc}`;
        lines.push(boxRow(visibleLen, content));
    });
    // Blank separator row before status & key legend
    lines.push(boxRow(0, ''));
    // Status line (Target / URL / Score / Detected Agents)
    const statusPieces = [];
    const targetDisplay = params.repoLabel
        ? `${params.repoLabel} (GitHub clone)`
        : params.isHomeOrRoot
            ? `${params.targetDir} (home/system — pick #3)`
            : params.targetDir;
    statusPieces.push(`Target: ${targetDisplay}`);
    if (params.targetUrl) {
        statusPieces.push(`URL: ${params.targetUrl}`);
    }
    if (params.lastScore !== undefined) {
        statusPieces.push(`Score: ${params.lastScore}/100`);
    }
    if (params.detectedAgents.length > 0) {
        statusPieces.push(`Agents: ${params.detectedAgents.join(', ')}`);
    }
    const maxStatusLen = innerWidth - 4;
    const statusRaw = truncateText(statusPieces.join('  ·  '), maxStatusLen);
    const statusStyled = params.isHomeOrRoot
        ? styleText(statusRaw, banner_1.THEME_ANSI.yellow, useColor)
        : styleText(statusRaw, banner_1.THEME_ANSI.dim, useColor);
    lines.push(boxRow(2 + statusRaw.length, `  ${statusStyled}`));
    // Color-coded keyboard shortcut legend (↑/↓ Move · 1-7 Jump · Enter Select · Q Exit)
    const legendSegments = [
        { text: '↑/↓', color: pointerCol + banner_1.THEME_ANSI.bold },
        { text: ' Move   ·   ', color: banner_1.THEME_ANSI.dim },
        { text: `1-${exports.MAIN_MENU_ITEMS.length}`, color: pointerCol + banner_1.THEME_ANSI.bold },
        { text: ' Jump   ·   ', color: banner_1.THEME_ANSI.dim },
        { text: 'Enter', color: titleCol + banner_1.THEME_ANSI.bold },
        { text: ' Select   ·   ', color: banner_1.THEME_ANSI.dim },
        { text: 'Q', color: banner_1.THEME_ANSI.yellow + banner_1.THEME_ANSI.bold },
        { text: ' Exit', color: banner_1.THEME_ANSI.dim },
    ];
    const legendVisible = legendSegments.map((s) => s.text).join('');
    const legendRendered = legendSegments
        .map((s) => (s.color ? styleText(s.text, s.color, useColor) : s.text))
        .join('');
    lines.push(boxRow(2 + legendVisible.length, `  ${legendRendered}`));
    // Bottom rounded border
    lines.push(b(`╰${'─'.repeat(innerWidth)}╯`));
    return lines.join('\n');
}
/**
 * Prompts for a single line of text using a short-lived readline interface
 * (so raw-mode keypress listeners and readline never conflict on Windows).
 */
function askLine(question) {
    return new Promise((resolve) => {
        const rl = readline_1.default.createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        let done = false;
        const finish = (value) => {
            if (done)
                return;
            done = true;
            rl.close();
            resolve(value);
        };
        rl.once('close', () => finish(''));
        rl.question(question, (ans) => finish(ans.trim()));
    });
}
/**
 * Interactive in-place arrow-key menu selector (↑/↓ move, 1-7 jump, Enter select, Q/Esc/Ctrl+C quit).
 */
async function selectMainMenuItem(params) {
    let selectedIndex = params.initialIndex ?? 0;
    const useColor = (0, banner_1.supportsColor)();
    const render = () => formatMainMenu({
        ...params,
        selectedIndex,
        useColor,
    });
    // Fallback for non-raw TTY environments
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
        process.stdout.write(`${render()}\n`);
        const raw = (await askLine('prelaunch-guard > ')).toLowerCase();
        if (!raw || raw === 'q' || raw === 'quit' || raw === 'exit') {
            return { action: 'quit', selectedIndex };
        }
        const found = exports.MAIN_MENU_ITEMS.find((item) => item.key === raw || item.id === raw);
        if (found) {
            const idx = exports.MAIN_MENU_ITEMS.indexOf(found);
            return { action: found.id, selectedIndex: idx };
        }
        return { action: exports.MAIN_MENU_ITEMS[selectedIndex].id, selectedIndex };
    }
    return new Promise((resolve) => {
        let rendered = render();
        let lineCount = rendered.split('\n').length;
        const writeMenu = (redraw) => {
            rendered = render();
            const lines = rendered.split('\n');
            if (redraw) {
                process.stdout.write(`\x1b[${lineCount}A\r`);
                for (const line of lines) {
                    process.stdout.write(`\x1b[2K${line}\n`);
                }
            }
            else {
                process.stdout.write(`${rendered}\n`);
            }
            lineCount = lines.length;
        };
        const cleanup = () => {
            process.stdin.removeListener('keypress', onKeypress);
            try {
                process.stdin.setRawMode(false);
            }
            catch {
                // ignore
            }
            process.stdin.pause();
            process.stdout.write('\x1b[?25h'); // restore cursor
        };
        const onKeypress = (str, key) => {
            const name = key?.name;
            if ((key?.ctrl && name === 'c') || name === 'escape' || str === 'q' || str === 'Q') {
                cleanup();
                resolve({ action: 'quit', selectedIndex });
                return;
            }
            if (name === 'up' || str === 'k' || str === 'K') {
                selectedIndex = (selectedIndex - 1 + exports.MAIN_MENU_ITEMS.length) % exports.MAIN_MENU_ITEMS.length;
                writeMenu(true);
                return;
            }
            if (name === 'down' || str === 'j' || str === 'J') {
                selectedIndex = (selectedIndex + 1) % exports.MAIN_MENU_ITEMS.length;
                writeMenu(true);
                return;
            }
            if (str && /^[1-9]$/.test(str)) {
                const idx = Number(str) - 1;
                if (idx >= 0 && idx < exports.MAIN_MENU_ITEMS.length) {
                    selectedIndex = idx;
                    writeMenu(true);
                }
                return;
            }
            if (name === 'return' || name === 'enter' || name === 'space') {
                cleanup();
                resolve({ action: exports.MAIN_MENU_ITEMS[selectedIndex].id, selectedIndex });
            }
        };
        readline_1.default.emitKeypressEvents(process.stdin);
        process.stdout.write('\x1b[?25l'); // hide cursor while navigating
        writeMenu(false);
        process.stdin.setRawMode(true);
        process.stdin.resume();
        process.stdin.on('keypress', onKeypress);
    });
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
        const choice = (await askLine(`\nAction (${menuParts.join(' | ')}): `)).toLowerCase();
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
    // Interactive TTY terminal mode: show arrow-key boxed menu immediately
    const activeOptions = { ...options };
    let lastReport = null;
    let lastSelectedIndex = 0;
    const applyTargetInput = (raw) => {
        if (!raw)
            return false;
        if ((0, repo_1.isGitRepoUrl)(raw)) {
            try {
                const spec = (0, repo_1.parseGitRepoSpec)(raw);
                process.stdout.write(`Cloning ${spec.displayName} (shallow clone)...\n`);
                const cloned = (0, repo_1.cloneGitRepo)(spec);
                activeOptions.dir = cloned.targetDir;
                activeOptions.repoUrl = spec.cloneUrl;
                activeOptions.repoLabel = spec.displayName;
                activeOptions.dirExplicit = true;
                lastReport = null;
                process.stdout.write(`✓ Ready to audit GitHub repo: ${spec.displayName}\n`);
                return true;
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                process.stdout.write(`✗ ${msg}\n`);
                return false;
            }
        }
        const candidate = resolveUserPath(raw, activeOptions.dir);
        if (!fs_1.default.existsSync(candidate) || !fs_1.default.statSync(candidate).isDirectory()) {
            process.stdout.write(`✗ Directory not found (and not a valid GitHub repo URL): ${candidate}\n`);
            return false;
        }
        activeOptions.dir = candidate;
        activeOptions.repoUrl = undefined;
        activeOptions.repoLabel = undefined;
        activeOptions.dirExplicit = true;
        lastReport = null;
        process.stdout.write(`✓ Target directory set to: ${activeOptions.dir}\n`);
        return true;
    };
    const promptForProjectDir = async (promptLabel) => {
        const raw = await askLine(promptLabel);
        return applyTargetInput(raw);
    };
    const ensureSafeTargetDir = async () => {
        if (!(0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir))
            return true;
        process.stdout.write(`\n⚠ "${activeOptions.dir}" is your Home/system directory (scanning it can be very slow).\n`);
        const raw = await askLine('Enter project folder path OR GitHub repo URL (or press Enter to cancel): ');
        if (!raw) {
            process.stdout.write('Cancelled. Select "Set Target (Folder / GitHub)" to choose a project.\n\n');
            return false;
        }
        return applyTargetInput(raw);
    };
    const executeAudit = async (overrides) => {
        const runOpts = { ...activeOptions, ...overrides };
        const targetDisplay = runOpts.repoLabel || runOpts.dir;
        const urlNote = runOpts.url ? ` + ${runOpts.url}` : '';
        process.stdout.write(`\nScanning ${targetDisplay}${urlNote}...\n`);
        const rep = await runAuditFn(runOpts);
        lastReport = rep;
        return rep;
    };
    // If the user explicitly passed --dir or --url to a real project, run right into the walkthrough
    if ((activeOptions.dirExplicit || Boolean(activeOptions.url)) &&
        !(0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir)) {
        const report = await executeAudit();
        const outcome = await runRemediationWalkthrough({
            initialReport: report,
            activeOptions,
            detectedAgents,
            runAuditFn,
        });
        lastReport = outcome.report;
        if (outcome.action === 'quit') {
            process.stdout.write('\nExiting Prelaunch Guard — Investigator.\n');
            return 0;
        }
        if (outcome.action === 'handoff' && outcome.handoffAgent) {
            return launchCliAgentHandoff(outcome.handoffAgent, buildAgentPrompt(outcome.report), outcome.report.targetDir);
        }
    }
    // Interactive Investigator Workbench Menu Loop
    while (true) {
        const selection = await selectMainMenuItem({
            targetDir: activeOptions.dir,
            repoLabel: activeOptions.repoLabel,
            targetUrl: activeOptions.url,
            detectedAgents,
            isHomeOrRoot: !activeOptions.repoLabel && (0, utils_1.isSystemOrHomeDirectory)(activeOptions.dir),
            lastScore: lastReport?.score,
            initialIndex: lastSelectedIndex,
        });
        lastSelectedIndex = selection.selectedIndex;
        if (selection.action === 'quit') {
            process.stdout.write('\nExiting Prelaunch Guard — Investigator.\n');
            return 0;
        }
        if (selection.action === 'audit') {
            if (!(await ensureSafeTargetDir()))
                continue;
            const report = await executeAudit();
            const outcome = await runRemediationWalkthrough({
                initialReport: report,
                activeOptions,
                detectedAgents,
                runAuditFn,
            });
            lastReport = outcome.report;
            if (outcome.action === 'quit') {
                process.stdout.write('\nExiting Prelaunch Guard — Investigator.\n');
                return 0;
            }
            if (outcome.action === 'handoff' && outcome.handoffAgent) {
                return launchCliAgentHandoff(outcome.handoffAgent, buildAgentPrompt(outcome.report), outcome.report.targetDir);
            }
            process.stdout.write('\n');
        }
        else if (selection.action === 'live') {
            if (!(await ensureSafeTargetDir()))
                continue;
            const urlInput = await askLine(`\nEnter live URL${activeOptions.url ? ` [${activeOptions.url}]` : ' (e.g. http://localhost:3000)'}: `);
            const chosenUrl = urlInput || activeOptions.url;
            if (!chosenUrl) {
                process.stdout.write('No URL entered. Returning to menu.\n\n');
                continue;
            }
            const crawlInput = await askLine('Max pages to crawl [10, or 0 for single page]: ');
            const parsedCrawl = crawlInput === '' ? 10 : Number(crawlInput);
            activeOptions.url = chosenUrl;
            activeOptions.crawl = !Number.isNaN(parsedCrawl) && parsedCrawl > 0;
            activeOptions.maxCrawlPages = activeOptions.crawl ? parsedCrawl : undefined;
            const report = await executeAudit();
            const outcome = await runRemediationWalkthrough({
                initialReport: report,
                activeOptions,
                detectedAgents,
                runAuditFn,
            });
            lastReport = outcome.report;
            if (outcome.action === 'quit') {
                process.stdout.write('\nExiting Prelaunch Guard — Investigator.\n');
                return 0;
            }
            if (outcome.action === 'handoff' && outcome.handoffAgent) {
                return launchCliAgentHandoff(outcome.handoffAgent, buildAgentPrompt(outcome.report), outcome.report.targetDir);
            }
            process.stdout.write('\n');
        }
        else if (selection.action === 'dir') {
            await promptForProjectDir('\nEnter local folder path OR GitHub repo URL (e.g. https://github.com/owner/repo): ');
            process.stdout.write('\n');
        }
        else if (selection.action === 'html') {
            if (!(await ensureSafeTargetDir()))
                continue;
            const defaultOutDir = activeOptions.repoLabel ? process.cwd() : activeOptions.dir;
            const defaultOut = path_1.default.join(defaultOutDir, 'prelaunch-report.html');
            const outInput = await askLine(`\nOutput HTML path [${defaultOut}]: `);
            const outPath = outInput ? resolveUserPath(outInput, defaultOutDir) : defaultOut;
            const report = await executeAudit({ reportFormat: 'html', outPath });
            fs_1.default.mkdirSync(path_1.default.dirname(outPath), { recursive: true });
            fs_1.default.writeFileSync(outPath, (0, html_1.formatHtmlReport)(report), 'utf8');
            process.stdout.write(`\n✓ HTML report generated (Score: ${report.score}/100): ${outPath}\n\n`);
        }
        else if (selection.action === 'fix') {
            if (!(await ensureSafeTargetDir()))
                continue;
            if (activeOptions.repoLabel) {
                process.stdout.write(`\n⚠ "${activeOptions.repoLabel}" is a temporary GitHub clone — auto-fix edits are discarded on exit.\n` +
                    `  Clone the repo locally and target that folder with #3 to persist --fix changes.\n\n`);
                continue;
            }
            const report = lastReport || (await executeAudit());
            const ctx = (0, utils_1.createProjectContext)(report.targetDir);
            const fixRes = (0, fixer_1.applySafeFixes)(ctx, report.checks);
            if (fixRes.applied.length > 0) {
                process.stdout.write('\nApplied safe non-design boilerplate fixes:\n');
                for (const a of fixRes.applied) {
                    process.stdout.write(`  ✓ ${a.file} — ${a.description}\n`);
                }
                await executeAudit();
                process.stdout.write(`Updated Score: ${lastReport?.score}/100\n\n`);
            }
            else {
                process.stdout.write('\nNo safe non-design boilerplate needed scaffolding.\n\n');
            }
            if (fixRes.skippedDesignItems.length > 0) {
                process.stdout.write(`⚠ Design Safeguard: Skipped ${fixRes.skippedDesignItems.map((i) => `#${i.id} ${i.title}`).join(', ')}.\n\n`);
            }
        }
        else if (selection.action === 'handoff') {
            if (!(await ensureSafeTargetDir()))
                continue;
            const report = lastReport || (await executeAudit());
            if (detectedAgents.length === 0) {
                process.stdout.write('\n══════════ COPY-PASTE AI AGENT PROMPT ══════════\n');
                process.stdout.write(`${buildAgentPrompt(report)}\n`);
                process.stdout.write('════════════════════════════════════════════════\n\n');
                continue;
            }
            const mode = (await askLine(`\nAction: [p] print prompt | [l] launch CLI agent (${detectedAgents.join(', ')}) [p]: `)).toLowerCase();
            if (mode === 'l' || mode === 'launch') {
                let chosen = detectedAgents[0];
                if (detectedAgents.length > 1) {
                    const picked = (await askLine(`Choose CLI agent (${detectedAgents.join(' | ')}) [${detectedAgents[0]}]: `)).toLowerCase();
                    if (picked) {
                        if (!detectedAgents.includes(picked)) {
                            process.stdout.write(`✗ "${picked}" is not among detected agents.\n\n`);
                            continue;
                        }
                        chosen = picked;
                    }
                }
                return launchCliAgentHandoff(chosen, buildAgentPrompt(report), report.targetDir);
            }
            process.stdout.write('\n══════════ COPY-PASTE AI AGENT PROMPT ══════════\n');
            process.stdout.write(`${buildAgentPrompt(report)}\n`);
            process.stdout.write('════════════════════════════════════════════════\n\n');
        }
        else if (selection.action === 'skill') {
            const agentInput = (await askLine('\nTarget agent (all | antigravity | claude | cursor | gemini | codex | copilot | windsurf) [all]: ')).toLowerCase();
            const chosenAgent = agentInput || 'all';
            if (!(0, installer_1.isValidAgentTarget)(chosenAgent)) {
                process.stdout.write(`✗ Invalid agent "${chosenAgent}".\n\n`);
                continue;
            }
            const scopeInput = (await askLine('Install scope (global | project) [global]: ')).toLowerCase();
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
            process.stdout.write('\n');
        }
    }
}
