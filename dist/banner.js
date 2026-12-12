"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DETECTIVE_ART = exports.STATUS_LINE_TEXT = exports.ATTRIBUTION_TEXT = void 0;
exports.supportsColor = supportsColor;
exports.formatBanner = formatBanner;
exports.printBanner = printBanner;
exports.ATTRIBUTION_TEXT = 'developed by buildwithzeke & zypher studio - developer group';
exports.STATUS_LINE_TEXT = 'INVESTIGATOR SYSTEM  •  PRELAUNCH GUARD // ACTIVE';
/**
 * Compact 16x38 scaled version of the original 22x50 Investigator emblem
 * (preserving the exact fedora, brim, dark sunglasses, upturned collar, tie, and magnifying glass).
 */
exports.DETECTIVE_ART = [
    '             ▒██▒    ▒█▓▒             ',
    '            █▓▓▓█▒▒▒█▓░░░█            ',
    '           █▓▓▓▓▓▓▒░░░░░▒▒█           ',
    '      ▒▒█▓▒  ░▓            ░▓▓▒▒      ',
    '    ▒█▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░░▒▒█     ',
    '      ▒▒███▓▓▓▓▓▓▓▓▓▓▓▓▒▒░▓▓▓▓▒▒      ',
    '          █░              ░█          ',
    '           ▒█▒   ▒██     █    ▒███▒▒  ',
    '         ▒▒ ████████░▓▓▓░█  ▒█ ▒▒  ▒█▒',
    '     ▒██▓▓▒░  ███▒▒▒▓▒▒▓  ░██       ██',
    '      ▒██▓▓░  ▒███▓▒▒▓▒ ░░ ██      ▒██',
    '        ▒██░░ █▒  ▒▒▒▒  ▒█ ░░▒█    ▒█▒',
    '    ▒▒██░ ▒▓░ ███▒  ▒███ ░▓▒▒█▒███▒▒  ',
    '  █▒░▓▓▓ ▒█▓▓▓░▒▒█  █▒▒ ░▒██▒ ░░▒▒ ▒█ ',
    ' █▓▓░ ▓▓▓▓▒ █▓▓░██  ██ ░██▒ ░░░▒▒ ░░▓█',
    '█▓▓▓▓ ▓▓▓▓▓▓  █▒ █   █ ░░█  ░░░░▒▒░▒▓█',
];
const TITLE_PRELAUNCH = [
    '██████╗ ██████╗ ███████╗██╗      █████╗ ██╗   ██╗███╗   ██╗ ██████╗██╗  ██╗',
    '██╔══██╗██╔══██╗██╔════╝██║     ██╔══██╗██║   ██║████╗  ██║██╔════╝██║  ██║',
    '██████╔╝██████╔╝█████╗  ██║     ███████║██║   ██║██╔██╗ ██║██║     ███████║',
    '██╔═══╝ ██╔══██╗██╔══╝  ██║     ██╔══██║██║   ██║██║╚██╗██║██║     ██╔══██║',
    '██║     ██║  ██║███████╗███████╗██║  ██║╚██████╔╝██║ ╚████║╚██████╗██║  ██║',
    '╚═╝     ╚═╝  ╚═╝╚══════╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝ ╚═════╝╚═╝  ╚═╝',
];
const TITLE_GUARD = [
    ' ██████╗ ██╗   ██╗ █████╗ ██████╗ ██████╗ ',
    '██╔════╝ ██║   ██║██╔══██╗██╔══██╗██╔══██╗',
    '██║  ███╗██║   ██║███████║██████╔╝██║  ██║',
    '██║   ██║██║   ██║██╔══██║██╔══██╗██║  ██║',
    '╚██████╔╝╚██████╔╝██║  ██║██║  ██║██████╔╝',
    ' ╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚═════╝ ',
];
const ANSI = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    brightGreen: '\x1b[92m',
    green: '\x1b[32m',
    // Truecolor palette sampled directly from the Investigator System artwork (#9FEEA6)
    mintTrue: '\x1b[38;2;159;238;166m',
    shadowTrue: '\x1b[38;2;88;201;107m',
    dividerTrue: '\x1b[38;2;116;216;132m',
    subtleTrue: '\x1b[38;2;111;200;125m',
};
function supportsTrueColor() {
    if (process.env.COLORTERM === 'truecolor' || process.env.COLORTERM === '24bit')
        return true;
    if (process.env.WT_SESSION || process.env.TERM_PROGRAM === 'vscode')
        return true;
    if (process.env.TERM_PROGRAM === 'Apple_Terminal')
        return false;
    return process.platform === 'win32' || Boolean(process.env.TERM && process.env.TERM !== 'dumb');
}
function supportsColor(stream = process.stdout) {
    if (process.env.NO_COLOR !== undefined)
        return false;
    if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0')
        return true;
    return Boolean(stream.isTTY);
}
function centerLine(text, width) {
    if (text.length >= width)
        return text;
    const left = Math.floor((width - text.length) / 2);
    return ' '.repeat(left) + text;
}
function colorizeTitleRow(row, fillColor, shadowColor, useColor) {
    if (!useColor)
        return row;
    let out = '';
    let mode = 'none';
    for (const ch of row) {
        if (ch === '█') {
            if (mode !== 'fill') {
                out += fillColor;
                mode = 'fill';
            }
            out += ch;
        }
        else if (ch === ' ') {
            out += ch;
        }
        else {
            if (mode !== 'shadow') {
                out += shadowColor;
                mode = 'shadow';
            }
            out += ch;
        }
    }
    return mode === 'none' ? out : `${out}${ANSI.reset}`;
}
function formatBanner(useColor = supportsColor()) {
    const trueColor = supportsTrueColor();
    const fillColor = trueColor ? ANSI.mintTrue : ANSI.brightGreen;
    const shadowColor = trueColor ? ANSI.shadowTrue : ANSI.green;
    const dividerColor = trueColor ? ANSI.dividerTrue : ANSI.green;
    const subtleColor = trueColor ? ANSI.subtleTrue : ANSI.dim + ANSI.green;
    const bannerWidth = TITLE_PRELAUNCH[0].length; // 75 cols (fits cleanly inside 80-col CMD)
    const lines = [];
    // 1. Enhanced Investigator detective emblem (centered)
    for (const artRow of exports.DETECTIVE_ART) {
        const centered = centerLine(artRow, bannerWidth).trimEnd();
        lines.push(useColor ? `${fillColor}${centered}${ANSI.reset}` : centered);
    }
    lines.push('');
    // 2. Crisp shadowed ANSI-block title: PRELAUNCH over GUARD
    for (const row of TITLE_PRELAUNCH) {
        lines.push(colorizeTitleRow(row, fillColor, shadowColor, useColor));
    }
    for (const row of TITLE_GUARD) {
        const centered = centerLine(row, bannerWidth).trimEnd();
        lines.push(colorizeTitleRow(centered, fillColor, shadowColor, useColor));
    }
    // 3. Double-line horizontal rule + Investigator System status + mandatory attribution
    const rule = '═'.repeat(bannerWidth);
    const statusLine = centerLine(exports.STATUS_LINE_TEXT, bannerWidth);
    const attrLine = centerLine(exports.ATTRIBUTION_TEXT, bannerWidth);
    if (useColor) {
        lines.push(`${dividerColor}${rule}${ANSI.reset}`);
        lines.push(`${fillColor}${ANSI.bold}${statusLine}${ANSI.reset}`);
        lines.push(`${subtleColor}${attrLine}${ANSI.reset}`);
    }
    else {
        lines.push(rule);
        lines.push(statusLine);
        lines.push(attrLine);
    }
    return lines.join('\n');
}
function printBanner(stream = process.stdout) {
    stream.write(`${formatBanner(supportsColor(stream))}\n\n`);
}
