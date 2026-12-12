export interface GitRepoSpec {
    originalInput: string;
    cloneUrl: string;
    displayName: string;
    owner?: string;
    repo?: string;
    branch?: string;
    subdir?: string;
}
export interface ClonedRepo {
    spec: GitRepoSpec;
    cloneDir: string;
    targetDir: string;
}
export declare function cleanupClonedRepos(): void;
/**
 * Returns true if the input looks like a GitHub or Git repository URL/shorthand
 * rather than a local filesystem path.
 */
export declare function isGitRepoUrl(rawInput: string): boolean;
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
export declare function parseGitRepoSpec(rawInput: string): GitRepoSpec;
/**
 * Shallow-clones a Git/GitHub repository into a temporary directory for auditing.
 * Registers automatic cleanup on process exit.
 */
export declare function cloneGitRepo(spec: GitRepoSpec): ClonedRepo;
