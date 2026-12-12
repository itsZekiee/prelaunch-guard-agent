import { ProjectContext, ProjectFile } from './types';
export declare const MAX_SCAN_FILES = 25000;
export declare const IGNORED_DIRS: Set<string>;
/**
 * Returns true if the target directory is the user's home directory or a filesystem root
 * (e.g., `C:\Users\hp`, `C:\`, `/`), where running an accidental recursive project scan is unsafe/slow.
 */
export declare function isSystemOrHomeDirectory(dirPath: string): boolean;
export declare const SOURCE_EXTENSIONS: Set<string>;
export declare const MARKUP_EXTENSIONS: Set<string>;
export declare const IMAGE_EXTENSIONS: Set<string>;
export declare function normalizePath(p: string): string;
/**
 * Simple glob-to-RegExp matcher supporting `*`, `**`, and folder prefixes.
 */
export declare function matchesIgnorePattern(relPath: string, patterns: string[]): boolean;
export declare function detectFrameworks(files: ProjectFile[], packageJson: Record<string, unknown> | null): string[];
export declare function createProjectContext(targetDir: string, ignorePaths?: string[]): ProjectContext;
export declare function getLineNumber(content: string, index: number): number;
export declare function formatBytes(bytes: number): string;
export declare function getSourceFiles(ctx: ProjectContext): ProjectFile[];
export declare function getMarkupFiles(ctx: ProjectContext): ProjectFile[];
export declare function isPageLikeFile(relPath: string): boolean;
