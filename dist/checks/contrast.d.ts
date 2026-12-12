export interface RGBA {
    r: number;
    g: number;
    b: number;
    a: number;
}
export interface ContrastEvaluation {
    ratio: number;
    required: number;
    isLargeText: boolean;
    passesAA: boolean;
}
/**
 * Parses hex (#RGB, #RGBA, #RRGGBB, #RRGGBBAA), rgb(), rgba(), and common named colors.
 */
export declare function parseColor(input: string): RGBA | null;
/**
 * Alpha-composites a foreground RGBA color over an opaque (or semi-opaque) background RGBA color.
 */
export declare function compositeOver(fg: RGBA, bg: RGBA): RGBA;
/**
 * Computes WCAG 2.1 relative luminance for an sRGB color.
 * Reference: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export declare function getRelativeLuminance(color: Pick<RGBA, 'r' | 'g' | 'b'>): number;
/**
 * Computes WCAG 2.1 contrast ratio between foreground and background colors (1.0 to 21.0).
 * Composites semi-transparent foreground over background automatically.
 */
export declare function getContrastRatio(fg: RGBA, bg: RGBA): number;
/**
 * Determines whether text qualifies as "large text" under WCAG 2.1:
 * >= 18pt (24px) regular, OR >= 14pt (18.66px) bold (font-weight >= 700).
 */
export declare function isLargeText(fontSizePx: number, fontWeight: number | string): boolean;
/**
 * Evaluates WCAG 2.1 AA contrast compliance (>= 4.5:1 normal, >= 3.0:1 large text).
 */
export declare function evaluateWCAGAA(fg: RGBA, bg: RGBA, fontSizePx?: number, fontWeight?: number | string): ContrastEvaluation;
export declare function formatRgb(c: RGBA): string;
