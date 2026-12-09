export const ATTRIBUTION_TEXT =
  'developed by buildwithzeke & zypher studio - developer group';

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  magenta: '\x1b[35m',
};

export function supportsColor(stream: NodeJS.WriteStream = process.stdout): boolean {
  if (process.env.NO_COLOR !== undefined) return false;
  if (process.env.FORCE_COLOR !== undefined && process.env.FORCE_COLOR !== '0') return true;
  return Boolean(stream.isTTY);
}

export function formatBanner(useColor: boolean = supportsColor()): string {
  const title = 'PRE-LAUNCH WEB CHECKER — 20-Point Autonomous Audit';
  const width = Math.max(title.length, ATTRIBUTION_TEXT.length) + 4;
  const border = '═'.repeat(width);
  const pad = (text: string) => {
    const left = Math.floor((width - text.length) / 2);
    const right = width - text.length - left;
    return ' '.repeat(left) + text + ' '.repeat(right);
  };

  if (!useColor) {
    return [
      `╔${border}╗`,
      `║${pad(title)}║`,
      `║${pad(ATTRIBUTION_TEXT)}║`,
      `╚${border}╝`,
    ].join('\n');
  }

  return [
    `${ANSI.cyan}╔${border}╗${ANSI.reset}`,
    `${ANSI.cyan}║${ANSI.reset}${ANSI.bold}${pad(title)}${ANSI.reset}${ANSI.cyan}║${ANSI.reset}`,
    `${ANSI.cyan}║${ANSI.reset}${ANSI.magenta}${ANSI.bold}${pad(ATTRIBUTION_TEXT)}${ANSI.reset}${ANSI.cyan}║${ANSI.reset}`,
    `${ANSI.cyan}╚${border}╝${ANSI.reset}`,
  ].join('\n');
}

export function printBanner(stream: NodeJS.WriteStream = process.stdout): void {
  stream.write(`${formatBanner(supportsColor(stream))}\n\n`);
}
