"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatTerminalReport = formatTerminalReport;
const banner_1 = require("../banner");
const ANSI = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
};
function colorize(text, code, useColor) {
    return useColor ? `${code}${text}${ANSI.reset}` : text;
}
function statusBadge(status, useColor) {
    if (status === 'PASS')
        return colorize(' PASS ', '\x1b[42m\x1b[30m\x1b[1m', useColor);
    if (status === 'FAIL')
        return colorize(' FAIL ', '\x1b[41m\x1b[37m\x1b[1m', useColor);
    if (status === 'SKIPPED')
        return colorize(' SKIP ', '\x1b[47m\x1b[30m\x1b[1m', useColor);
    return colorize(' WARN ', '\x1b[43m\x1b[30m\x1b[1m', useColor);
}
function formatLocation(finding) {
    if (finding.file && finding.line)
        return `${finding.file}:${finding.line}`;
    if (finding.file)
        return finding.file;
    if (finding.url && finding.selector)
        return `${finding.url} (${finding.selector})`;
    if (finding.url)
        return finding.url;
    if (finding.selector)
        return `selector: ${finding.selector}`;
    return '';
}
function formatCheckBlock(check, useColor) {
    const lines = [];
    const num = String(check.id).padStart(2, '0');
    const designTag = check.affectsDesign
        ? ` ${colorize('[AFFECTS DESIGN]', ANSI.magenta, useColor)}`
        : '';
    const modeTag = colorize(`[${check.mode}]`, ANSI.dim, useColor);
    const sevTag = check.severity
        ? ` ${colorize(`[${check.severity.toUpperCase()}]`, ANSI.dim, useColor)}`
        : '';
    lines.push(`${statusBadge(check.status, useColor)} ${colorize(`#${num}`, ANSI.bold, useColor)} ${colorize(check.title, ANSI.bold, useColor)} ${modeTag}${sevTag}${designTag}`);
    lines.push(`       ${colorize(check.summary, ANSI.dim, useColor)}`);
    if (check.status !== 'PASS' && check.status !== 'SKIPPED' && check.findings.length > 0) {
        const shown = check.findings.slice(0, 8);
        for (const f of shown) {
            const loc = formatLocation(f);
            const locPrefix = loc ? `${colorize(loc, ANSI.cyan, useColor)} — ` : '';
            lines.push(`       • ${locPrefix}${f.message}`);
            if (f.suggestion) {
                lines.push(`         ${colorize(`Fix: ${f.suggestion}`, ANSI.dim, useColor)}`);
            }
        }
        if (check.findings.length > shown.length) {
            lines.push(`       ${colorize(`...and ${check.findings.length - shown.length} more finding(s).`, ANSI.dim, useColor)}`);
        }
    }
    return lines;
}
function formatTerminalReport(report, useColor = (0, banner_1.supportsColor)()) {
    const lines = [];
    lines.push(`${colorize('Target Directory:', ANSI.bold, useColor)} ${report.targetDir}`);
    if (report.targetUrl) {
        lines.push(`${colorize('Target Live URL: ', ANSI.bold, useColor)} ${report.targetUrl}`);
    }
    if (report.configPath) {
        lines.push(`${colorize('Config File:     ', ANSI.bold, useColor)} ${report.configPath}`);
    }
    lines.push(`${colorize('Frameworks:      ', ANSI.bold, useColor)} ${report.frameworks.join(', ')}`);
    lines.push(`${colorize('Runtime Engine:  ', ANSI.bold, useColor)} ${report.targetUrl && report.playwrightAvailable
        ? colorize(`Playwright Headless Chromium (Active${report.crawledUrls && report.crawledUrls.length > 1
            ? `, ${report.crawledUrls.length} pages crawled`
            : ''})`, ANSI.green, useColor)
        : colorize('Static Analysis Only (pass --url with Playwright for runtime checks)', ANSI.yellow, useColor)}`);
    const scoreColor = report.score >= 85 ? ANSI.green : report.score >= 60 ? ANSI.yellow : ANSI.red;
    lines.push(`${colorize('Readiness Score: ', ANSI.bold, useColor)} ${colorize(`${report.score}/100`, scoreColor + ANSI.bold, useColor)}`);
    lines.push('');
    // Auto-fix summary if --fix was run
    if (report.fixResult) {
        lines.push(colorize('── Safe Auto-Scaffolding (--fix) ─────────────────────────────', ANSI.cyan + ANSI.bold, useColor));
        if (report.fixResult.applied.length > 0) {
            for (const act of report.fixResult.applied) {
                lines.push(`  ${colorize('✓', ANSI.green, useColor)} ${act.file} — ${act.description}`);
            }
        }
        else {
            lines.push(`  ${colorize('No safe non-design boilerplate needed scaffolding.', ANSI.dim, useColor)}`);
        }
        if (report.fixResult.skippedDesignItems.length > 0) {
            lines.push(`  ${colorize('⚠ Design Safeguard:', ANSI.magenta + ANSI.bold, useColor)} Skipped ${report.fixResult.skippedDesignItems.length} design-impacting failure(s) requiring developer approval: ${report.fixResult.skippedDesignItems.map((i) => `#${i.id} ${i.title}`).join(', ')}`);
        }
        lines.push('');
    }
    let currentCategory = '';
    for (const check of report.checks) {
        if (check.category !== currentCategory) {
            currentCategory = check.category;
            lines.push(colorize(`── ${currentCategory} ${'─'.repeat(Math.max(4, 58 - currentCategory.length))}`, ANSI.blue + ANSI.bold, useColor));
        }
        lines.push(...formatCheckBlock(check, useColor));
    }
    lines.push('');
    lines.push(colorize('════════════════════════════════════════════════════════════════', ANSI.cyan, useColor));
    lines.push(`${colorize('SUMMARY:', ANSI.bold, useColor)} ` +
        `${colorize(`${report.summary.passed} PASSED`, ANSI.green + ANSI.bold, useColor)} | ` +
        `${colorize(`${report.summary.failed} FAILED`, ANSI.red + ANSI.bold, useColor)} | ` +
        `${colorize(`${report.summary.warnings} WARNINGS`, ANSI.yellow + ANSI.bold, useColor)}` +
        (report.summary.skipped > 0
            ? ` | ${colorize(`${report.summary.skipped} SKIPPED`, ANSI.dim + ANSI.bold, useColor)}`
            : '') +
        ` (Total: ${report.summary.total}, Score: ${report.score}/100)`);
    // Baseline Diff summary if --baseline was active
    if (report.baselineDiff) {
        const diff = report.baselineDiff;
        lines.push('');
        lines.push(colorize(`── BASELINE DIFF (vs ${diff.baselinePath}) ──`, ANSI.cyan + ANSI.bold, useColor));
        lines.push(`  ${colorize(`New Failures (Regressions): ${diff.newFailures.length}`, diff.newFailures.length > 0 ? ANSI.red + ANSI.bold : ANSI.green, useColor)}`);
        for (const c of diff.newFailures) {
            lines.push(`    [REGRESSION] #${String(c.id).padStart(2, '0')} ${c.title} — ${c.summary}`);
        }
        lines.push(`  ${colorize(`Fixed Items:                ${diff.fixedItems.length}`, ANSI.green, useColor)}`);
        for (const c of diff.fixedItems) {
            lines.push(`    [FIXED]      #${String(c.id).padStart(2, '0')} ${c.title}`);
        }
        lines.push(`  ${colorize(`Pre-existing Failures:      ${diff.preExistingFailures.length}`, ANSI.yellow, useColor)}`);
    }
    // Explicit Missing / Failed Tasks Alert
    const failedChecks = report.checks.filter((c) => c.status === 'FAIL');
    const warnChecks = report.checks.filter((c) => c.status === 'WARN');
    if (failedChecks.length > 0) {
        lines.push('');
        lines.push(colorize(`⚠ ACTION REQUIRED — ${failedChecks.length} MISSING OR FAILED TASK(S) OUT OF ${report.summary.total}:`, ANSI.red + ANSI.bold, useColor));
        for (const c of failedChecks) {
            const num = String(c.id).padStart(2, '0');
            const designNote = c.affectsDesign
                ? colorize(' [DESIGN CONFIRMATION REQUIRED]', ANSI.magenta + ANSI.bold, useColor)
                : '';
            lines.push(`  [FAIL] #${num} ${c.title}${designNote}`);
            lines.push(`         ${c.summary}`);
            const topLocs = c.findings
                .map(formatLocation)
                .filter(Boolean)
                .slice(0, 3);
            if (topLocs.length > 0) {
                lines.push(`         Where: ${topLocs.join(', ')}`);
            }
        }
    }
    else {
        lines.push('');
        lines.push(colorize('✓ All checked pre-launch requirements passed with zero hard failures!', ANSI.green + ANSI.bold, useColor));
    }
    if (warnChecks.length > 0) {
        lines.push('');
        lines.push(colorize(`ℹ ${warnChecks.length} CHECK(S) NEED RUNTIME OR MANUAL VERIFICATION (WARN):`, ANSI.yellow + ANSI.bold, useColor));
        for (const c of warnChecks) {
            const num = String(c.id).padStart(2, '0');
            lines.push(`  [WARN] #${num} ${c.title} — ${c.summary}`);
        }
    }
    lines.push(colorize('════════════════════════════════════════════════════════════════', ANSI.cyan, useColor));
    return lines.join('\n');
}
