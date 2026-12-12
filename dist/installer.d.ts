import { AgentTarget } from './types';
export interface SkillInstallEntry {
    agent: Exclude<AgentTarget, 'all'>;
    destination: string;
    filesCopied: string[];
}
export interface SkillInstallResult {
    sourceDir: string;
    scope: 'project' | 'global';
    installed: SkillInstallEntry[];
}
export declare function resolveBundledSkillDir(): string;
export declare function isValidAgentTarget(value: string): value is AgentTarget;
/**
 * Installs the bundled AI Agent Skill (SKILL.md + references/) into one or all
 * coding agent skill directories, either project-locally or globally in the user home directory.
 */
export declare function installAgentSkill(options: {
    targetDir: string;
    agent?: AgentTarget;
    global?: boolean;
    homeDir?: string;
}): SkillInstallResult;
