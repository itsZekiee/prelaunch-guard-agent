export const ATTRIBUTION_TEXT =
  'developed by buildwithzeke & zypher studio - developer group';

export const STATUS_LINE_TEXT =
  'INVESTIGATOR SYSTEM  •  PRELAUNCH GUARD // ACTIVE';

/**
 * Compact 16x38 scaled version of the original 22x50 Investigator emblem
 * (preserving the exact fedora, brim, dark sunglasses, upturned collar, tie, and magnifying glass).
 */
export const DETECTIVE_ART: readonly string[] = [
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

function supportsTrueColor(): boolean {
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

function centerLine(text: string, width: number): string {
  if (text.length >= width) return text;
  const left = Math.floor((width - text.length) / 2);
  return ' '.repeat(left) + text;
}

function colorizeTitleRow(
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
  return mode === 'none' ? out : `${out}${ANSI.reset}`;
}

export function formatBanner(useColor: boolean = supportsColor()): string {
  const trueColor = supportsTrueColor();
  const fillColor = trueColor ? ANSI.mintTrue : ANSI.brightGreen;
  const shadowColor = trueColor ? ANSI.shadowTrue : ANSI.green;
  const dividerColor = trueColor ? ANSI.dividerTrue : ANSI.green;
  const subtleColor = trueColor ? ANSI.subtleTrue : ANSI.dim + ANSI.green;

  const bannerWidth = TITLE_PRELAUNCH[0].length; // 75 cols (fits cleanly inside 80-col CMD)
  const lines: string[] = [];

  // 1. Enhanced Investigator detective emblem (centered)
  for (const artRow of DETECTIVE_ART) {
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
  const statusLine = centerLine(STATUS_LINE_TEXT, bannerWidth);
  const attrLine = centerLine(ATTRIBUTION_TEXT, bannerWidth);

  if (useColor) {
    lines.push(`${dividerColor}${rule}${ANSI.reset}`);
    lines.push(`${fillColor}${ANSI.bold}${statusLine}${ANSI.reset}`);
    lines.push(`${subtleColor}${attrLine}${ANSI.reset}`);
  } else {
    lines.push(rule);
    lines.push(statusLine);
    lines.push(attrLine);
  }

  return lines.join('\n');
}

export function printBanner(stream: NodeJS.WriteStream = process.stdout): void {
  stream.write(`${formatBanner(supportsColor(stream))}\n\n`);
}
