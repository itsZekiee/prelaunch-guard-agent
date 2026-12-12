"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseColor = parseColor;
exports.compositeOver = compositeOver;
exports.getRelativeLuminance = getRelativeLuminance;
exports.getContrastRatio = getContrastRatio;
exports.isLargeText = isLargeText;
exports.evaluateWCAGAA = evaluateWCAGAA;
exports.formatRgb = formatRgb;
const NAMED_COLORS = {
    white: { r: 255, g: 255, b: 255, a: 1 },
    black: { r: 0, g: 0, b: 0, a: 1 },
    transparent: { r: 0, g: 0, b: 0, a: 0 },
    red: { r: 255, g: 0, b: 0, a: 1 },
    green: { r: 0, g: 128, b: 0, a: 1 },
    blue: { r: 0, g: 0, b: 255, a: 1 },
    gray: { r: 128, g: 128, b: 128, a: 1 },
    grey: { r: 128, g: 128, b: 128, a: 1 },
    silver: { r: 192, g: 192, b: 192, a: 1 },
    lightgray: { r: 211, g: 211, b: 211, a: 1 },
    lightgrey: { r: 211, g: 211, b: 211, a: 1 },
    yellow: { r: 255, g: 255, b: 0, a: 1 },
};
function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
}
function clampAlpha(n) {
    return Math.max(0, Math.min(1, n));
}
/**
 * Parses hex (#RGB, #RGBA, #RRGGBB, #RRGGBBAA), rgb(), rgba(), and common named colors.
 */
function parseColor(input) {
    const raw = input.trim().toLowerCase();
    if (!raw)
        return null;
    if (NAMED_COLORS[raw]) {
        return { ...NAMED_COLORS[raw] };
    }
    if (raw.startsWith('#')) {
        const hex = raw.slice(1);
        if (hex.length === 3 || hex.length === 4) {
            const r = parseInt(hex[0] + hex[0], 16);
            const g = parseInt(hex[1] + hex[1], 16);
            const b = parseInt(hex[2] + hex[2], 16);
            const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
            if ([r, g, b, a].some(Number.isNaN))
                return null;
            return { r, g, b, a };
        }
        if (hex.length === 6 || hex.length === 8) {
            const r = parseInt(hex.slice(0, 2), 16);
            const g = parseInt(hex.slice(2, 4), 16);
            const b = parseInt(hex.slice(4, 6), 16);
            const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
            if ([r, g, b, a].some(Number.isNaN))
                return null;
            return { r, g, b, a };
        }
        return null;
    }
    const rgbMatch = raw.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (rgbMatch) {
        const r = clampByte(Number(rgbMatch[1]));
        const g = clampByte(Number(rgbMatch[2]));
        const b = clampByte(Number(rgbMatch[3]));
        let a = 1;
        if (rgbMatch[4] !== undefined) {
            a = rgbMatch[4].endsWith('%')
                ? clampAlpha(Number(rgbMatch[4].slice(0, -1)) / 100)
                : clampAlpha(Number(rgbMatch[4]));
        }
        if ([r, g, b, a].some(Number.isNaN))
            return null;
        return { r, g, b, a };
    }
    return null;
}
/**
 * Alpha-composites a foreground RGBA color over an opaque (or semi-opaque) background RGBA color.
 */
function compositeOver(fg, bg) {
    const alpha = fg.a + bg.a * (1 - fg.a);
    if (alpha <= 0) {
        return { r: 255, g: 255, b: 255, a: 0 };
    }
    const r = (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / alpha;
    const g = (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / alpha;
    const b = (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / alpha;
    return {
        r: clampByte(r),
        g: clampByte(g),
        b: clampByte(b),
        a: clampAlpha(alpha),
    };
}
/**
 * Computes WCAG 2.1 relative luminance for an sRGB color.
 * Reference: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
function getRelativeLuminance(color) {
    const toLinear = (channel) => {
        const sRGB = channel / 255;
        return sRGB <= 0.04045
            ? sRGB / 12.92
            : Math.pow((sRGB + 0.055) / 1.055, 2.4);
    };
    const R = toLinear(color.r);
    const G = toLinear(color.g);
    const B = toLinear(color.b);
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}
/**
 * Computes WCAG 2.1 contrast ratio between foreground and background colors (1.0 to 21.0).
 * Composites semi-transparent foreground over background automatically.
 */
function getContrastRatio(fg, bg) {
    const opaqueBg = bg.a < 1 ? compositeOver(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
    const effectiveFg = fg.a < 1 ? compositeOver(fg, opaqueBg) : fg;
    const L1 = getRelativeLuminance(effectiveFg);
    const L2 = getRelativeLuminance(opaqueBg);
    const lighter = Math.max(L1, L2);
    const darker = Math.min(L1, L2);
    return (lighter + 0.05) / (darker + 0.05);
}
/**
 * Determines whether text qualifies as "large text" under WCAG 2.1:
 * >= 18pt (24px) regular, OR >= 14pt (18.66px) bold (font-weight >= 700).
 */
function isLargeText(fontSizePx, fontWeight) {
    const numericWeight = typeof fontWeight === 'number'
        ? fontWeight
        : fontWeight === 'bold' || fontWeight === 'bolder'
            ? 700
            : parseInt(fontWeight, 10) || 400;
    if (fontSizePx >= 24)
        return true;
    if (fontSizePx >= 18.66 && numericWeight >= 700)
        return true;
    return false;
}
/**
 * Evaluates WCAG 2.1 AA contrast compliance (>= 4.5:1 normal, >= 3.0:1 large text).
 */
function evaluateWCAGAA(fg, bg, fontSizePx = 16, fontWeight = 400) {
    const large = isLargeText(fontSizePx, fontWeight);
    const required = large ? 3.0 : 4.5;
    const ratio = getContrastRatio(fg, bg);
    return {
        ratio: Math.round(ratio * 100) / 100,
        required,
        isLargeText: large,
        passesAA: ratio >= required,
    };
}
function formatRgb(c) {
    return c.a < 1
        ? `rgba(${c.r}, ${c.g}, ${c.b}, ${Number(c.a.toFixed(2))})`
        : `rgb(${c.r}, ${c.g}, ${c.b})`;
}
