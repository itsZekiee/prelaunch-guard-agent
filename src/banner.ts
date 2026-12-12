export const ATTRIBUTION_TEXT =
  'developed by buildwithzeke & zypher studio - developer group';

export const BANNER_TAGLINE =
  'Autonomous 30-Point Pre-Launch Diagnostics  ·  Strict Severity-First & Design Safeguard';

/**
 * Razor-sharp 12x32 half-block pixel-art Investigator emblem (24x32 effective pixel resolution):
 * fedora with hatband & wide brim, dark sunglasses, upturned trenchcoat collar, tie, and magnifying glass.
 */
export const DETECTIVE_ART: readonly string[] = [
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

const TITLE_PRELAUNCH: readonly string[] = [
  '██████╗ ██████╗ ███████╗██╗      █████╗ ██╗   ██╗███╗   ██╗ ██████╗██╗  ██╗',
  '██╔══██╗██╔══██╗██╔════╝██║     ██╔══██╗██║   ██║████╗  ██║██╔════╝██║  ██║',
  '██████╔╝██████╔╝█████╗  ██║     ███████║██║   ██║██╔██╗ ██║██║     ███████║',
  '██╔═══╝ ██╔══██╗██╔══╝  ██║     ██╔══██║██║   ██║██║╚██╗██║██║     ██╔══██║',
  '██║     ██║  ██║███████╗███████╗██║  ██║╚██████╔╝██║ ╚████║╚██████╗██║  ██║',
  '╚═╝     ╚═╝  ╚═╝╚══════╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝ ╚═════╝╚═╝  ╚═╝',
];

const TITLE_GUARD: readonly string[] = [
  ' ██████╗ ██╗   ██╗ █████╗ ██████╗ ██████╗ ',
  '██╔════╝ ██║   ██║██╔══██╗██╔══██╗██╔══██╗',
  '██║  ███╗██║   ██║███████║██████╔╝██║  ██║',
  '██║   ██║██║   ██║██╔══██║██╔══██╗██║  ██║',
  '╚██████╔╝╚██████╔╝██║  ██║██║  ██║██████╔╝',
  ' ╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚═════╝ ',
];

const BADGE_LABEL = 'I N V E S T I G A T O R';
const BADGE_INNER_WIDTH = BADGE_LABEL.length + 2; // 25

export const THEME_ANSI = {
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
  mintMid: '\x1b[38;2;126;235;139m',   // #7EEB8B
  emerald: '\x1b[38;2;73;201;94m',     // #49C95E
  shadow: '\x1b[38;2;45;138;67m',      // #2D8A43
  accent: '\x1b[38;2;159;238;166m',    // #9FEEA6
};

export function supportsTrueColor(): boolean {
  if (process.env.COLORTERM === 'truecolor' || process.env.COLORTERM === '24bit') return true;
  if (process.env.WT_SESSION || process.env.TERM_PROGRAM === 'vscode') return true;
  if (process.env.TERM_PROGRAM === 'Apple_Terminal') return false;
  return process.platform === 'win32' || Boolean(process.env.TERM && process.env.TERM !== 'dumb');
}

export function supportsColor(stream: NodeJS.WriteStream = process.stdout): boolean {
  if (process.env.NO_COLOR !== undefined) return false;
  if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0') return true;
  return Boolean(stream.isTTY);
}

function getGradientFill(rowIndex: number, totalRows: number, trueColor: boolean): string {
  if (!trueColor) return rowIndex < totalRows / 2 ? THEME_ANSI.brightGreen : THEME_ANSI.green;
  const ratio = rowIndex / Math.max(1, totalRows - 1);
  if (ratio < 0.34) return THEME_ANSI.mintLight;
  if (ratio < 0.68) return THEME_ANSI.mintMid;
  return THEME_ANSI.emerald;
}

function colorizeBlockRow(
  row: string,
  fillColor: string,
  shadowColor: string,
  useColor: boolean
): string {
  if (!useColor) return row;
  let out = '';
  let mode: 'none' | 'fill' | 'shadow' = 'none';
  for (const ch of row) {
    if (ch === '█') {
      if (mode !== 'fill') {
        out += fillColor;
        mode = 'fill';
      }
      out += ch;
    } else if (ch === ' ') {
      out += ch;
    } else {
      if (mode !== 'shadow') {
        out += shadowColor;
        mode = 'shadow';
      }
      out += ch;
    }
  }
  return mode === 'none' ? out : `${out}${THEME_ANSI.reset}`;
}

function renderBadgeRow(rowIdx: number, useColor: boolean, trueColor: boolean): string {
  const borderColor = trueColor ? THEME_ANSI.emerald : THEME_ANSI.green;
  const textColor = trueColor ? THEME_ANSI.mintLight : THEME_ANSI.brightGreen;
  const h = '─'.repeat(BADGE_INNER_WIDTH);
  if (rowIdx === 1) {
    const raw = `   ╭${h}╮`;
    return useColor ? `${borderColor}${raw}${THEME_ANSI.reset}` : raw;
  }
  if (rowIdx === 2) {
    if (!useColor) return `   │ ${BADGE_LABEL} │`;
    return (
      `   ${borderColor}│${THEME_ANSI.reset} ` +
      `${textColor}${THEME_ANSI.bold}${BADGE_LABEL}${THEME_ANSI.reset}` +
      ` ${borderColor}│${THEME_ANSI.reset}`
    );
  }
  if (rowIdx === 3) {
    const raw = `   ╰${h}╯`;
    return useColor ? `${borderColor}${raw}${THEME_ANSI.reset}` : raw;
  }
  return '';
}

function centerLine(text: string, width: number): string {
  if (text.length >= width) return text;
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text;
}

export function formatBanner(
  useColor: boolean = supportsColor(),
  maxWidth?: number,
  version: string = '3.0.0'
): string {
  const trueColor = supportsTrueColor();
  const shadowColor = trueColor ? THEME_ANSI.shadow : THEME_ANSI.green;
  const primaryColor = trueColor ? THEME_ANSI.mintMid : THEME_ANSI.brightGreen;
  const accentColor = trueColor ? THEME_ANSI.emerald : THEME_ANSI.green;

  const sideBySideWidth = 2 + DETECTIVE_ART[0].length + 3 + TITLE_PRELAUNCH[0].length; // 110
  const useSideBySide = maxWidth === undefined || maxWidth >= sideBySideWidth;
  const ruleWidth = useSideBySide
    ? Math.min(maxWidth ? maxWidth - 2 : sideBySideWidth, sideBySideWidth)
    : Math.max(TITLE_PRELAUNCH[0].length, 75);

  const lines: string[] = [];

  // 1. Compact Workbench header + mandatory attribution
  if (useColor) {
    lines.push(
      `${THEME_ANSI.white}${THEME_ANSI.bold}Welcome to ${primaryColor}Prelaunch Guard${THEME_ANSI.reset} ` +
        `${THEME_ANSI.dim}v${version}  ·  ${THEME_ANSI.reset}${accentColor}Investigator Workbench${THEME_ANSI.reset}`
    );
    lines.push(`${THEME_ANSI.dim}${ATTRIBUTION_TEXT}${THEME_ANSI.reset}`);
  } else {
    lines.push(`Welcome to Prelaunch Guard v${version}  ·  Investigator Workbench`);
    lines.push(ATTRIBUTION_TEXT);
  }

  lines.push('');

  // 2. Hero: Detective emblem + gradient PRELAUNCH / GUARD + rounded INVESTIGATOR badge
  if (useSideBySide) {
    for (let i = 0; i < 12; i++) {
      const artFill = getGradientFill(i, 12, trueColor);
      const leftArt = useColor
        ? `  ${artFill}${DETECTIVE_ART[i]}${THEME_ANSI.reset}`
        : `  ${DETECTIVE_ART[i]}`;

      let rightTitle: string;
      if (i < 6) {
        const fill = getGradientFill(i, 6, trueColor);
        rightTitle = colorizeBlockRow(TITLE_PRELAUNCH[i], fill, shadowColor, useColor);
      } else {
        const gIdx = i - 6;
        const fill = getGradientFill(gIdx, 6, trueColor);
        const guardColored = colorizeBlockRow(TITLE_GUARD[gIdx], fill, shadowColor, useColor);
        const badgePart = renderBadgeRow(gIdx, useColor, trueColor);
        rightTitle = `${guardColored}${badgePart}`;
      }

      lines.push(`${leftArt}   ${rightTitle}`);
    }
  } else {
    // Narrow terminal (< 110 cols): stack emblem above PRELAUNCH and GUARD + badge
    for (let i = 0; i < DETECTIVE_ART.length; i++) {
      const centered = centerLine(DETECTIVE_ART[i], ruleWidth).trimEnd();
      const fill = getGradientFill(i, DETECTIVE_ART.length, trueColor);
      lines.push(useColor ? `${fill}${centered}${THEME_ANSI.reset}` : centered);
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
    lines.push(`${THEME_ANSI.dim}${divider}${THEME_ANSI.reset}`);
    lines.push(`${THEME_ANSI.white}${THEME_ANSI.bold}${BANNER_TAGLINE}${THEME_ANSI.reset}`);
  } else {
    lines.push(divider);
    lines.push(BANNER_TAGLINE);
  }

  return lines.join('\n');
}

export function printBanner(stream: NodeJS.WriteStream = process.stdout): void {
  const columns =
    typeof stream.columns === 'number' && stream.columns > 0 ? stream.columns : undefined;
  stream.write(`${formatBanner(supportsColor(stream), columns)}\n\n`);
}
