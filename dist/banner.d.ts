export declare const ATTRIBUTION_TEXT = "developed by buildwithzeke & zypher studio - developer group";
export declare const BANNER_TAGLINE = "Autonomous 30-Point Pre-Launch Diagnostics  \u00B7  Strict Severity-First & Design Safeguard";
/**
 * Razor-sharp 12x32 half-block pixel-art Investigator emblem (24x32 effective pixel resolution):
 * fedora with hatband & wide brim, dark sunglasses, upturned trenchcoat collar, tie, and magnifying glass.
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
