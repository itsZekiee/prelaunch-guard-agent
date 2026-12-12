import fs from 'fs';
import os from 'os';
import path from 'path';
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

const ALL_AGENTS: Array<Exclude<AgentTarget, 'all'>> = [
  'antigravity',
  'claude',
  'cursor',
  'gemini',
  'codex',
  'copilot',
  'windsurf',
];

const AGENT_RELATIVE_PATHS: Record<
  Exclude<AgentTarget, 'all'>,
  { project: string; global: string }
> = {
  antigravity: {
    project: path.join('.agents', 'skills', 'pre-launch-web-checker'),
    global: path.join('.agents', 'skills', 'pre-launch-web-checker'),
  },
  claude: {
    project: path.join('.claude', 'skills', 'pre-launch-web-checker'),
    global: path.join('.claude', 'skills', 'pre-launch-web-checker'),
  },
  cursor: {
    project: path.join('.cursor', 'skills', 'pre-launch-web-checker'),
    global: path.join('.cursor', 'skills', 'pre-launch-web-checker'),
  },
  gemini: {
    project: path.join('.gemini', 'skills', 'pre-launch-web-checker'),
    global: path.join('.gemini', 'skills', 'pre-launch-web-checker'),
  },
  codex: {
    project: path.join('.codex', 'skills', 'pre-launch-web-checker'),
    global: path.join('.codex', 'skills', 'pre-launch-web-checker'),
  },
  copilot: {
    project: path.join('.github', 'skills', 'pre-launch-web-checker'),
    global: path.join('.copilot', 'skills', 'pre-launch-web-checker'),
  },
  windsurf: {
    project: path.join('.windsurf', 'skills', 'pre-launch-web-checker'),
    global: path.join('.windsurf', 'skills', 'pre-launch-web-checker'),
  },
};

export function resolveBundledSkillDir(): string {
  // Works from both dist/installer.js (published/built) and dist-tests/src/installer.js (test build)
  const candidates = [
    path.resolve(__dirname, '..', 'skill'),
    path.resolve(__dirname, '..', '..', 'skill'),
    path.resolve(process.cwd(), 'skill'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'SKILL.md'))) {
      return dir;
    }
  }
  throw new Error(
    `Could not locate bundled skill/ directory (checked: ${candidates.join(', ')}).`
  );
}

function copyDirRecursive(srcDir: string, destDir: string, baseDest: string = destDir): string[] {
  fs.mkdirSync(destDir, { recursive: true });
  const copied: string[] = [];
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copied.push(...copyDirRecursive(srcPath, destPath, baseDest));
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copied.push(path.relative(baseDest, destPath).replace(/\\/g, '/'));
    }
  }
  return copied;
}

export function isValidAgentTarget(value: string): value is AgentTarget {
  return value === 'all' || (ALL_AGENTS as string[]).includes(value);
}

/**
 * Installs the bundled AI Agent Skill (SKILL.md + references/) into one or all
 * coding agent skill directories, either project-locally or globally in the user home directory.
 */
export function installAgentSkill(options: {
  targetDir: string;
  agent?: AgentTarget;
  global?: boolean;
  homeDir?: string;
}): SkillInstallResult {
  const sourceDir = resolveBundledSkillDir();
  const scope: 'project' | 'global' = options.global ? 'global' : 'project';
  const baseRoot = scope === 'global' ? options.homeDir || os.homedir() : path.resolve(options.targetDir);

  let targets: Array<Exclude<AgentTarget, 'all'>>;
  if (!options.agent) {
    // Auto-detect existing agent config directories; fall back to the top 3 standard locations
    const detected = ALL_AGENTS.filter((agent) => {
      const topFolder = AGENT_RELATIVE_PATHS[agent][scope].split(path.sep)[0];
      return fs.existsSync(path.join(baseRoot, topFolder));
    });
    targets = detected.length > 0 ? detected : ['antigravity', 'claude', 'cursor'];
  } else if (options.agent === 'all') {
    targets = [...ALL_AGENTS];
  } else {
    targets = [options.agent];
  }

  const installed: SkillInstallEntry[] = [];
  for (const agent of targets) {
    const rel = AGENT_RELATIVE_PATHS[agent][scope];
    const destination = path.join(baseRoot, rel);
    const filesCopied = copyDirRecursive(sourceDir, destination);
    installed.push({ agent, destination, filesCopied });
  }

  return { sourceDir, scope, installed };
}
