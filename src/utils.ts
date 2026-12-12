import fs from 'fs';
import os from 'os';
import path from 'path';
import { ProjectContext, ProjectFile } from './types';

export const MAX_SCAN_FILES = 25000;

export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.astro',
  '.vercel',
  '.netlify',
  '.cache',
  '.turbo',
  'dist',
  'dist-tests',
  'build',
  'out',
  'coverage',
  'vendor',
  '__pycache__',
  '.venv',
  'venv',
  // OS, user-profile, package-cache, and IDE folders
  'AppData',
  'Application Data',
  'Local Settings',
  'ProgramData',
  '$RECYCLE.BIN',
  'System Volume Information',
  '.idea',
  '.vscode',
  '.gradle',
  '.android',
  '.npm',
  '.pnpm-store',
  '.yarn',
  '.cargo',
  '.rustup',
  '.m2',
  '.gemini',
  '.claude',
  '.cursor',
  '.agents',
  '.codex',
]);

/**
 * Returns true if the target directory is the user's home directory or a filesystem root
 * (e.g., `C:\Users\hp`, `C:\`, `/`), where running an accidental recursive project scan is unsafe/slow.
 */
export function isSystemOrHomeDirectory(dirPath: string): boolean {
  const resolved = path.resolve(dirPath);
  const norm = process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  const home = path.resolve(os.homedir());
  const normHome = process.platform === 'win32' ? home.toLowerCase() : home;
  const root = path.parse(resolved).root;
  const normRoot = process.platform === 'win32' ? root.toLowerCase() : root;

  if (norm === normHome || norm === normRoot) return true;
  if (process.platform === 'win32') {
    const winRoot = normRoot.replace(/\\$/, '');
    if (
      norm === `${winRoot}\\windows` ||
      norm === `${winRoot}\\program files` ||
      norm === `${winRoot}\\program files (x86)` ||
      norm === `${winRoot}\\users`
    ) {
      return true;
    }
  }
  return false;
}

export const SOURCE_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.vue',
  '.svelte',
  '.astro',
  '.php',
  '.css',
  '.scss',
  '.sass',
  '.less',
]);

export const MARKUP_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.jsx',
  '.tsx',
  '.vue',
  '.svelte',
  '.astro',
  '.php',
]);

export const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.avif',
]);

export function normalizePath(p: string): string {
  return p.split(path.sep).join('/');
}

/**
 * Simple glob-to-RegExp matcher supporting `*`, `**`, and folder prefixes.
 */
export function matchesIgnorePattern(relPath: string, patterns: string[]): boolean {
  if (patterns.length === 0) return false;
  const norm = normalizePath(relPath).replace(/^\.\//, '');

  for (const rawPattern of patterns) {
    const pattern = normalizePath(rawPattern).replace(/^\.\//, '').replace(/\/+$/, '');
    if (!pattern) continue;

    // Direct folder prefix match (e.g., "legacy" or "src/generated")
    if (!pattern.includes('*') && (norm === pattern || norm.startsWith(`${pattern}/`))) {
      return true;
    }

    // Convert simple glob to regex
    const escaped = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '___DOUBLE_STAR___')
      .replace(/\*/g, '[^/]*')
      .replace(/___DOUBLE_STAR___/g, '.*');
    const regex = new RegExp(`^${escaped}(?:/.*)?$`, 'i');
    if (regex.test(norm)) return true;
  }

  return false;
}

function walkDir(
  rootDir: string,
  currentDir: string,
  ignorePaths: string[],
  out: ProjectFile[]
): void {
  if (out.length >= MAX_SCAN_FILES) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(currentDir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (out.length >= MAX_SCAN_FILES) return;
    if (entry.isSymbolicLink()) continue;

    const absPath = path.join(currentDir, entry.name);
    const relPath = normalizePath(path.relative(rootDir, absPath));

    if (matchesIgnorePattern(relPath, ignorePaths)) continue;

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      walkDir(rootDir, absPath, ignorePaths, out);
    } else if (entry.isFile()) {
      let size = 0;
      try {
        size = fs.statSync(absPath).size;
      } catch {
        continue;
      }
      const ext = path.extname(entry.name).toLowerCase();
      out.push({ absPath, relPath, ext, size });
    }
  }
}

export function detectFrameworks(
  files: ProjectFile[],
  packageJson: Record<string, unknown> | null
): string[] {
  const detected = new Set<string>();
  const deps: Record<string, unknown> = {
    ...((packageJson?.dependencies as Record<string, unknown>) || {}),
    ...((packageJson?.devDependencies as Record<string, unknown>) || {}),
  };

  const relSet = new Set(files.map((f) => f.relPath.toLowerCase()));

  if (deps['next'] || [...relSet].some((p) => /^next\.config\./.test(p))) {
    const hasAppRouter = files.some((f) => /^(src\/)?app\/layout\.(tsx|jsx|ts|js)$/i.test(f.relPath));
    detected.add(hasAppRouter ? 'Next.js (App Router)' : 'Next.js');
  }
  if (deps['nuxt'] || [...relSet].some((p) => /^nuxt\.config\./.test(p))) {
    detected.add('Nuxt');
  }
  if (deps['astro'] || [...relSet].some((p) => /^astro\.config\./.test(p))) {
    detected.add('Astro');
  }
  if (deps['@sveltejs/kit'] || [...relSet].some((p) => /^svelte\.config\./.test(p))) {
    detected.add('SvelteKit');
  } else if (deps['svelte']) {
    detected.add('Svelte');
  }
  if (deps['vue'] && !detected.has('Nuxt')) {
    detected.add('Vue');
  }
  if (deps['react'] && !detected.has('Next.js') && !detected.has('Next.js (App Router)')) {
    if (deps['vite'] || [...relSet].some((p) => /^vite\.config\./.test(p))) {
      detected.add('React + Vite');
    } else {
      detected.add('React');
    }
  } else if (deps['vite'] && detected.size === 0) {
    detected.add('Vite');
  }
  if (
    relSet.has('artisan') ||
    relSet.has('composer.json') ||
    files.some((f) => f.relPath.endsWith('.blade.php'))
  ) {
    detected.add('Laravel / Blade');
  }
  if (detected.size === 0 && files.some((f) => f.ext === '.html' || f.ext === '.htm')) {
    detected.add('Static HTML/CSS/JS');
  }
  if (detected.size === 0) {
    detected.add('Generic Web Project');
  }

  return Array.from(detected);
}

export function createProjectContext(
  targetDir: string,
  ignorePaths: string[] = []
): ProjectContext {
  const rootDir = path.resolve(targetDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    throw new Error(`Target directory does not exist or is not a directory: ${rootDir}`);
  }

  const files: ProjectFile[] = [];
  walkDir(rootDir, rootDir, ignorePaths, files);

  const textCache = new Map<string, string>();
  const fileMap = new Map<string, ProjectFile>();
  for (const file of files) {
    fileMap.set(file.relPath, file);
  }

  const readText = (relPath: string): string => {
    const cached = textCache.get(relPath);
    if (cached !== undefined) return cached;
    const file = fileMap.get(relPath);
    if (!file || file.size > 2 * 1024 * 1024) {
      textCache.set(relPath, '');
      return '';
    }
    try {
      const content = fs.readFileSync(file.absPath, 'utf8');
      textCache.set(relPath, content);
      return content;
    } catch {
      textCache.set(relPath, '');
      return '';
    }
  };

  let packageJson: Record<string, unknown> | null = null;
  const pkgFile = fileMap.get('package.json');
  if (pkgFile) {
    try {
      packageJson = JSON.parse(readText('package.json')) as Record<string, unknown>;
    } catch {
      packageJson = null;
    }
  }

  const frameworks = detectFrameworks(files, packageJson);

  return {
    rootDir,
    files,
    frameworks,
    packageJson,
    readText,
  };
}

export function getLineNumber(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i++) {
    if (content.charCodeAt(i) === 10) line++;
  }
  return line;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function getSourceFiles(ctx: ProjectContext): ProjectFile[] {
  return ctx.files.filter((f) => SOURCE_EXTENSIONS.has(f.ext));
}

export function getMarkupFiles(ctx: ProjectContext): ProjectFile[] {
  return ctx.files.filter((f) => MARKUP_EXTENSIONS.has(f.ext));
}

export function isPageLikeFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return !lower.includes('404') && !lower.includes('email');
  }
  if (/(^|\/)(app|pages|routes)\/.*(page|index|\+page)\.(tsx|jsx|ts|js|vue|svelte|astro)$/.test(lower)) {
    return true;
  }
  if (/^resources\/views\/.*\.blade\.php$/.test(lower) && !lower.includes('layouts/') && !lower.includes('components/') && !lower.includes('partials/')) {
    return true;
  }
  if (/^src\/(app|pages|views)\/.*\.(tsx|jsx|vue|astro)$/.test(lower) && !lower.includes('layout') && !lower.includes('404') && !lower.includes('not-found')) {
    return true;
  }
  return false;
}
