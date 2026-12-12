"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.THEME_ANSI = exports.DETECTIVE_ART = exports.BANNER_TAGLINE = exports.ATTRIBUTION_TEXT = void 0;
exports.supportsTrueColor = supportsTrueColor;
exports.supportsColor = supportsColor;
exports.formatBanner = formatBanner;
exports.printBanner = printBanner;
exports.ATTRIBUTION_TEXT = 'developed by buildwithzeke & zypher studio - developer group';
exports.BANNER_TAGLINE = 'Autonomous 30-Point Pre-Launch Diagnostics  ·  Strict Severity-First & Design Safeguard';
/**
 * Razor-sharp 12x32 half-block pixel-art Investigator emblem (24x32 effective pixel resolution):
 * fedora with hatband & wide brim, dark sunglasses, upturned trenchcoat collar, tie, and magnifying glass.
 */
exports.DETECTIVE_ART = [
    '        ▄████▄▄▄▄████▄          ',
    '       ████████████████         ',
    '    ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄      ',
    '  ▀▀▀████████████████████▀▀▀    ',
    '       ▄▄            ▄▄         ',
    '       ▀█▄▄▄▄▀██▀▄▄▄▄█▀ ▄█▀▀▀█▄ ',
    '    ▄██▄ ▀██████████▀  ██     ██',
    '     ▀███▄ ▀██████▀    ▀█▄   ▄█▀',
    '   ▄███████  ▀██▀  ████▄ ▀▀██▀  ',
    '  █████████  ████  ██████   ▀█▄ ',
    ' ██████████  ▀██▀  ███████    ▀█',
    ' ██████████        ███████      ',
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
const BADGE_LABEL = 'I N V E S T I G A T O R';
const BADGE_INNER_WIDTH = BADGE_LABEL.length + 2; // 25
exports.THEME_ANSI = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    white: '\x1b[97m',
    gray: '\x1b[90m',
    brightGreen: '\x1b[92m',
    green: '\x1b[32m',
    yellow: '\x1b[93m',
    // Truecolor Mint -> Emerald gradient matching Investigator System palette
    mintLight: '\x1b[38;2;184;248;190m', // #B8F8BE
    mintMid: '\x1b[38;2;126;235;139m', // #7EEB8B
    emerald: '\x1b[38;2;73;201;94m', // #49C95E
    shadow: '\x1b[38;2;45;138;67m', // #2D8A43
    accent: '\x1b[38;2;159;238;166m', // #9FEEA6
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
function getGradientFill(rowIndex, totalRows, trueColor) {
    if (!trueColor)
        return rowIndex < totalRows / 2 ? exports.THEME_ANSI.brightGreen : exports.THEME_ANSI.green;
    const ratio = rowIndex / Math.max(1, totalRows - 1);
    if (ratio < 0.34)
        return exports.THEME_ANSI.mintLight;
    if (ratio < 0.68)
        return exports.THEME_ANSI.mintMid;
    return exports.THEME_ANSI.emerald;
}
function colorizeBlockRow(row, fillColor, shadowColor, useColor) {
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
    return mode === 'none' ? out : `${out}${exports.THEME_ANSI.reset}`;
}
function renderBadgeRow(rowIdx, useColor, trueColor) {
    const borderColor = trueColor ? exports.THEME_ANSI.emerald : exports.THEME_ANSI.green;
    const textColor = trueColor ? exports.THEME_ANSI.mintLight : exports.THEME_ANSI.brightGreen;
    const h = '─'.repeat(BADGE_INNER_WIDTH);
    if (rowIdx === 1) {
        const raw = `   ╭${h}╮`;
        return useColor ? `${borderColor}${raw}${exports.THEME_ANSI.reset}` : raw;
    }
    if (rowIdx === 2) {
        if (!useColor)
            return `   │ ${BADGE_LABEL} │`;
        return (`   ${borderColor}│${exports.THEME_ANSI.reset} ` +
            `${textColor}${exports.THEME_ANSI.bold}${BADGE_LABEL}${exports.THEME_ANSI.reset}` +
            ` ${borderColor}│${exports.THEME_ANSI.reset}`);
    }
    if (rowIdx === 3) {
        const raw = `   ╰${h}╯`;
        return useColor ? `${borderColor}${raw}${exports.THEME_ANSI.reset}` : raw;
    }
    return '';
}
function centerLine(text, width) {
    if (text.length >= width)
        return text;
    const left = Math.floor((width - text.length) / 2);
    return ' '.repeat(left) + text;
}
function formatBanner(useColor = supportsColor(), maxWidth, version = '3.0.0') {
    const trueColor = supportsTrueColor();
    const shadowColor = trueColor ? exports.THEME_ANSI.shadow : exports.THEME_ANSI.green;
    const primaryColor = trueColor ? exports.THEME_ANSI.mintMid : exports.THEME_ANSI.brightGreen;
    const accentColor = trueColor ? exports.THEME_ANSI.emerald : exports.THEME_ANSI.green;
    const sideBySideWidth = 2 + exports.DETECTIVE_ART[0].length + 3 + TITLE_PRELAUNCH[0].length; // 110
    const useSideBySide = maxWidth === undefined || maxWidth >= sideBySideWidth;
    const ruleWidth = useSideBySide
        ? Math.min(maxWidth ? maxWidth - 2 : sideBySideWidth, sideBySideWidth)
        : Math.max(TITLE_PRELAUNCH[0].length, 75);
    const lines = [];
    // 1. Compact Workbench header + mandatory attribution
    if (useColor) {
        lines.push(`${exports.THEME_ANSI.white}${exports.THEME_ANSI.bold}Welcome to ${primaryColor}Prelaunch Guard${exports.THEME_ANSI.reset} ` +
            `${exports.THEME_ANSI.dim}v${version}  ·  ${exports.THEME_ANSI.reset}${accentColor}Investigator Workbench${exports.THEME_ANSI.reset}`);
        lines.push(`${exports.THEME_ANSI.dim}${exports.ATTRIBUTION_TEXT}${exports.THEME_ANSI.reset}`);
    }
    else {
        lines.push(`Welcome to Prelaunch Guard v${version}  ·  Investigator Workbench`);
        lines.push(exports.ATTRIBUTION_TEXT);
    }
    lines.push('');
    // 2. Hero: Detective emblem + gradient PRELAUNCH / GUARD + rounded INVESTIGATOR badge
    if (useSideBySide) {
        for (let i = 0; i < 12; i++) {
            const artFill = getGradientFill(i, 12, trueColor);
            const leftArt = useColor
                ? `  ${artFill}${exports.DETECTIVE_ART[i]}${exports.THEME_ANSI.reset}`
                : `  ${exports.DETECTIVE_ART[i]}`;
            let rightTitle;
            if (i < 6) {
                const fill = getGradientFill(i, 6, trueColor);
                rightTitle = colorizeBlockRow(TITLE_PRELAUNCH[i], fill, shadowColor, useColor);
            }
            else {
                const gIdx = i - 6;
                const fill = getGradientFill(gIdx, 6, trueColor);
                const guardColored = colorizeBlockRow(TITLE_GUARD[gIdx], fill, shadowColor, useColor);
                const badgePart = renderBadgeRow(gIdx, useColor, trueColor);
                rightTitle = `${guardColored}${badgePart}`;
            }
            lines.push(`${leftArt}   ${rightTitle}`);
        }
    }
    else {
        // Narrow terminal (< 110 cols): stack emblem above PRELAUNCH and GUARD + badge
        for (let i = 0; i < exports.DETECTIVE_ART.length; i++) {
            const centered = centerLine(exports.DETECTIVE_ART[i], ruleWidth).trimEnd();
            const fill = getGradientFill(i, exports.DETECTIVE_ART.length, trueColor);
            lines.push(useColor ? `${fill}${centered}${exports.THEME_ANSI.reset}` : centered);
        }
        lines.push('');
        for (let i = 0; i < TITLE_PRELAUNCH.length; i++) {
            const fill = getGradientFill(i, 6, trueColor);
            lines.push(colorizeBlockRow(TITLE_PRELAUNCH[i], fill, shadowColor, useColor));
        }
        for (let i = 0; i < TITLE_GUARD.length; i++) {
            const fill = getGradientFill(i, 6, trueColor);
            const guardColored = colorizeBlockRow(TITLE_GUARD[i], fill, shadowColor, useColor);
            const badgePart = renderBadgeRow(i, useColor, trueColor);
            lines.push(`${guardColored}${badgePart}`);
        }
    }
    lines.push('');
    // 3. Clean thin divider + tagline (matching Bullet ANT bottom strip)
    const divider = '─'.repeat(ruleWidth);
    if (useColor) {
        lines.push(`${exports.THEME_ANSI.dim}${divider}${exports.THEME_ANSI.reset}`);
        lines.push(`${exports.THEME_ANSI.white}${exports.THEME_ANSI.bold}${exports.BANNER_TAGLINE}${exports.THEME_ANSI.reset}`);
    }
    else {
        lines.push(divider);
        lines.push(exports.BANNER_TAGLINE);
    }
    return lines.join('\n');
}
function printBanner(stream = process.stdout) {
    const columns = typeof stream.columns === 'number' && stream.columns > 0 ? stream.columns : undefined;
    stream.write(`${formatBanner(supportsColor(stream), columns)}\n\n`);
}
