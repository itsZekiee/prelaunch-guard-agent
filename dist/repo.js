"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanupClonedRepos = cleanupClonedRepos;
exports.isGitRepoUrl = isGitRepoUrl;
exports.parseGitRepoSpec = parseGitRepoSpec;
exports.cloneGitRepo = cloneGitRepo;
const child_process_1 = require("child_process");
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
const activeCloneDirs = new Set();
let cleanupHookRegistered = false;
function registerCleanupHook() {
    if (cleanupHookRegistered)
        return;
    cleanupHookRegistered = true;
    process.once('exit', () => {
        cleanupClonedRepos();
    });
}
function cleanupClonedRepos() {
    for (const dir of activeCloneDirs) {
        try {
            fs_1.default.rmSync(dir, { recursive: true, force: true });
        }
        catch {
            // Best-effort temp cleanup
        }
    }
    activeCloneDirs.clear();
}
function stripQuotes(raw) {
    const trimmed = raw.trim();
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
        return trimmed.slice(1, -1).trim();
    }
    return trimmed;
}
/**
 * Returns true if the input looks like a GitHub or Git repository URL/shorthand
 * rather than a local filesystem path.
 */
function isGitRepoUrl(rawInput) {
    const input = stripQuotes(rawInput);
    if (!input || input.startsWith('-'))
        return false;
    // github:owner/repo[#branch]
    if (/^github:[a-z0-9_.-]+\/[a-z0-9_.-]+(#[^\s]+)?$/i.test(input))
        return true;
    // SSH git URL: git@github.com:owner/repo(.git)
    if (/^git@[a-z0-9.-]+:[a-z0-9_.-]+\/[a-z0-9_.-]+(\.git)?$/i.test(input))
        return true;
    // Bare github.com/owner/repo without protocol
    if (/^(?:www\.)?github\.com\/[a-z0-9_.-]+\/[a-z0-9_.-]+/i.test(input))
        return true;
    // HTTPS / HTTP git hosting URLs
    if (/^https?:\/\//i.test(input)) {
        try {
            const parsed = new URL(input);
            const host = parsed.hostname.toLowerCase();
            const segs = parsed.pathname.split('/').filter(Boolean);
            if ((host === 'github.com' ||
                host === 'www.github.com' ||
                host === 'gitlab.com' ||
                host === 'bitbucket.org') &&
                segs.length >= 2) {
                return true;
            }
            if (parsed.pathname.toLowerCase().endsWith('.git') && segs.length >= 2) {
                return true;
            }
        }
        catch {
            return false;
        }
    }
    return false;
}
/**
 * Parses a GitHub or Git repository link into a normalized clone specification.
 * Supports:
 *  - https://github.com/owner/repo
 *  - https://github.com/owner/repo.git
 *  - https://github.com/owner/repo/tree/branch[/subdir]
 *  - github.com/owner/repo
 *  - github:owner/repo[#branch]
 *  - git@github.com:owner/repo.git
 */
function parseGitRepoSpec(rawInput) {
    const input = stripQuotes(rawInput);
    if (!isGitRepoUrl(input)) {
        throw new Error(`Not a valid Git/GitHub repository URL: "${rawInput}"`);
    }
    // Shorthand: github:owner/repo[#branch]
    const ghShort = input.match(/^github:([a-z0-9_.-]+)\/([a-z0-9_.-]+?)(?:\.git)?(?:#([^\s]+))?$/i);
    if (ghShort) {
        const [, owner, repo, branch] = ghShort;
        const displayName = `github.com/${owner}/${repo}${branch ? `@${branch}` : ''}`;
        return {
            originalInput: input,
            cloneUrl: `https://github.com/${owner}/${repo}.git`,
            displayName,
            owner,
            repo,
            branch,
        };
    }
    // SSH URL: git@host:owner/repo(.git)
    const sshMatch = input.match(/^git@([a-z0-9.-]+):([a-z0-9_.-]+)\/([a-z0-9_.-]+?)(?:\.git)?$/i);
    if (sshMatch) {
        const [, host, owner, repo] = sshMatch;
        return {
            originalInput: input,
            cloneUrl: input,
            displayName: `${host}/${owner}/${repo}`,
            owner,
            repo,
        };
    }
    // HTTP(S) or bare github.com/...
    const normalizedUrl = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const parsed = new URL(normalizedUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const segments = parsed.pathname.split('/').filter(Boolean);
    const owner = segments[0];
    const repo = segments[1].replace(/\.git$/i, '');
    let branch;
    let subdir;
    if ((segments[2] === 'tree' || segments[2] === 'blob') && segments[3]) {
        branch = decodeURIComponent(segments[3]);
        if (segments.length > 4) {
            const subParts = segments.slice(4).map((s) => decodeURIComponent(s));
            if (subParts.some((p) => p === '..' || p.includes('\0'))) {
                throw new Error(`Invalid repository subdirectory path in URL: "${rawInput}"`);
            }
            subdir = subParts.join('/');
        }
    }
    const cloneUrl = `${parsed.protocol}//${parsed.host}/${owner}/${repo}.git`;
    const displayName = `${host}/${owner}/${repo}${branch ? `@${branch}` : ''}${subdir ? `/${subdir}` : ''}`;
    return {
        originalInput: input,
        cloneUrl,
        displayName,
        owner,
        repo,
        branch,
        subdir,
    };
}
/**
 * Shallow-clones a Git/GitHub repository into a temporary directory for auditing.
 * Registers automatic cleanup on process exit.
 */
function cloneGitRepo(spec) {
    const cloneDir = fs_1.default.mkdtempSync(path_1.default.join(os_1.default.tmpdir(), 'prelaunch-guard-repo-'));
    const args = ['clone', '--depth', '1'];
    if (spec.branch) {
        args.push('--branch', spec.branch);
    }
    args.push('--', spec.cloneUrl, cloneDir);
    const res = (0, child_process_1.spawnSync)('git', args, {
        encoding: 'utf8',
        timeout: 120000,
        env: {
            ...process.env,
            GIT_TERMINAL_PROMPT: '0',
        },
    });
    if (res.error || res.status !== 0) {
        try {
            fs_1.default.rmSync(cloneDir, { recursive: true, force: true });
        }
        catch {
            // ignore cleanup error
        }
        const detail = res.error
            ? res.error.message
            : (res.stderr || res.stdout || '').trim().split('\n').slice(-3).join(' ');
        throw new Error(`Failed to clone ${spec.displayName}: ${detail || 'ensure git is installed and the repository is accessible.'}`);
    }
    let targetDir = cloneDir;
    if (spec.subdir) {
        const resolvedSub = path_1.default.resolve(cloneDir, spec.subdir);
        const relCheck = path_1.default.relative(cloneDir, resolvedSub);
        if (relCheck.startsWith('..') || path_1.default.isAbsolute(relCheck)) {
            fs_1.default.rmSync(cloneDir, { recursive: true, force: true });
            throw new Error(`Subdirectory "${spec.subdir}" escapes repository root.`);
        }
        if (!fs_1.default.existsSync(resolvedSub) || !fs_1.default.statSync(resolvedSub).isDirectory()) {
            fs_1.default.rmSync(cloneDir, { recursive: true, force: true });
            throw new Error(`Subdirectory "${spec.subdir}" was not found in ${spec.displayName}.`);
        }
        targetDir = resolvedSub;
    }
    activeCloneDirs.add(cloneDir);
    registerCleanupHook();
    return { spec, cloneDir, targetDir };
}
