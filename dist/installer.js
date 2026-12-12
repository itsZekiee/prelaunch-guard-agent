"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveBundledSkillDir = resolveBundledSkillDir;
exports.isValidAgentTarget = isValidAgentTarget;
exports.installAgentSkill = installAgentSkill;
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const path_1 = __importDefault(require("path"));
const ALL_AGENTS = [
    'antigravity',
    'claude',
    'cursor',
    'gemini',
    'codex',
    'copilot',
    'windsurf',
];
const AGENT_RELATIVE_PATHS = {
    antigravity: {
        project: path_1.default.join('.agents', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.agents', 'skills', 'pre-launch-web-checker'),
    },
    claude: {
        project: path_1.default.join('.claude', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.claude', 'skills', 'pre-launch-web-checker'),
    },
    cursor: {
        project: path_1.default.join('.cursor', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.cursor', 'skills', 'pre-launch-web-checker'),
    },
    gemini: {
        project: path_1.default.join('.gemini', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.gemini', 'skills', 'pre-launch-web-checker'),
    },
    codex: {
        project: path_1.default.join('.codex', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.codex', 'skills', 'pre-launch-web-checker'),
    },
    copilot: {
        project: path_1.default.join('.github', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.copilot', 'skills', 'pre-launch-web-checker'),
    },
    windsurf: {
        project: path_1.default.join('.windsurf', 'skills', 'pre-launch-web-checker'),
        global: path_1.default.join('.windsurf', 'skills', 'pre-launch-web-checker'),
    },
};
function resolveBundledSkillDir() {
    // Works from both dist/installer.js (published/built) and dist-tests/src/installer.js (test build)
    const candidates = [
        path_1.default.resolve(__dirname, '..', 'skill'),
        path_1.default.resolve(__dirname, '..', '..', 'skill'),
        path_1.default.resolve(process.cwd(), 'skill'),
    ];
    for (const dir of candidates) {
        if (fs_1.default.existsSync(path_1.default.join(dir, 'SKILL.md'))) {
            return dir;
        }
    }
    throw new Error(`Could not locate bundled skill/ directory (checked: ${candidates.join(', ')}).`);
}
function copyDirRecursive(srcDir, destDir, baseDest = destDir) {
    fs_1.default.mkdirSync(destDir, { recursive: true });
    const copied = [];
    const entries = fs_1.default.readdirSync(srcDir, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path_1.default.join(srcDir, entry.name);
        const destPath = path_1.default.join(destDir, entry.name);
        if (entry.isDirectory()) {
            copied.push(...copyDirRecursive(srcPath, destPath, baseDest));
        }
        else if (entry.isFile()) {
            fs_1.default.copyFileSync(srcPath, destPath);
            copied.push(path_1.default.relative(baseDest, destPath).replace(/\\/g, '/'));
        }
    }
    return copied;
}
function isValidAgentTarget(value) {
    return value === 'all' || ALL_AGENTS.includes(value);
}
/**
 * Installs the bundled AI Agent Skill (SKILL.md + references/) into one or all
 * coding agent skill directories, either project-locally or globally in the user home directory.
 */
function installAgentSkill(options) {
    const sourceDir = resolveBundledSkillDir();
    const scope = options.global ? 'global' : 'project';
    const baseRoot = scope === 'global' ? options.homeDir || os_1.default.homedir() : path_1.default.resolve(options.targetDir);
    let targets;
    if (!options.agent) {
        // Auto-detect existing agent config directories; fall back to the top 3 standard locations
        const detected = ALL_AGENTS.filter((agent) => {
            const topFolder = AGENT_RELATIVE_PATHS[agent][scope].split(path_1.default.sep)[0];
            return fs_1.default.existsSync(path_1.default.join(baseRoot, topFolder));
        });
        targets = detected.length > 0 ? detected : ['antigravity', 'claude', 'cursor'];
    }
    else if (options.agent === 'all') {
        targets = [...ALL_AGENTS];
    }
    else {
        targets = [options.agent];
    }
    const installed = [];
    for (const agent of targets) {
        const rel = AGENT_RELATIVE_PATHS[agent][scope];
        const destination = path_1.default.join(baseRoot, rel);
        const filesCopied = copyDirRecursive(sourceDir, destination);
        installed.push({ agent, destination, filesCopied });
    }
    return { sourceDir, scope, installed };
}
