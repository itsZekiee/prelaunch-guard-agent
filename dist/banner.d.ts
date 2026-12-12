export declare const ATTRIBUTION_TEXT = "developed by buildwithzeke & zypher studio - developer group";
export declare const BANNER_TAGLINE = "Autonomous 30-Point Pre-Launch Diagnostics  \u00B7  Strict Severity-First & Design Safeguard";
/**
 * Compact 12x30 Unicode block-shaded Investigator emblem (scaled directly from the 22x50 art)
 * designed to sit side-by-side beside the 12-row PRELAUNCH / GUARD typography.
 */
export declare const DETECTIVE_ART: readonly string[];
export declare const THEME_ANSI: {
    reset: string;
    bold: string;
    dim: string;
    white: string;
    gray: string;
    brightGreen: string;
    green: string;
    yellow: string;
    mintLight: string;
    mintMid: string;
    emerald: string;
    shadow: string;
    accent: string;
};
export declare function supportsTrueColor(): boolean;
export declare function supportsColor(stream?: NodeJS.WriteStream): boolean;
export declare function formatBanner(useColor?: boolean, maxWidth?: number, version?: string): string;
export declare function printBanner(stream?: NodeJS.WriteStream): void;
