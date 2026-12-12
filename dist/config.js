"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_CONFIG = void 0;
exports.parseConfigObject = parseConfigObject;
exports.loadConfig = loadConfig;
exports.findIgnoreRule = findIgnoreRule;
exports.applyIgnoreChecks = applyIgnoreChecks;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
exports.DEFAULT_CONFIG = {
    maxImageSizeKb: 250,
    lcpThresholdMs: 2500,
    clsThreshold: 0.1,
    inpThresholdMs: 200,
    ttfbThresholdMs: 800,
    tlsMinDaysRemaining: 14,
    maxCrawlPages: 10,
    ignoreChecks: [],
    ignorePaths: [],
    runNpmAudit: true,
};
function validateNumber(value, name, fallback) {
    if (value === undefined)
        return fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new Error(`Invalid .prelaunchrc.json option "${name}": expected a positive number.`);
    }
    return value;
}
function validateIgnoreChecks(value) {
    if (value === undefined)
        return [];
    if (!Array.isArray(value)) {
        throw new Error('Invalid .prelaunchrc.json option "ignoreChecks": expected an array.');
    }
    const result = [];
    for (const item of value) {
        if (typeof item === 'string' || typeof item === 'number') {
            result.push(item);
        }
        else if (item && typeof item === 'object') {
            const obj = item;
            const checkId = obj.check ?? obj.id ?? obj.key;
            if (typeof checkId !== 'string' && typeof checkId !== 'number') {
                throw new Error('Invalid .prelaunchrc.json ignoreChecks entry: object must have a "check" (or "id"/"key") field.');
            }
            result.push({
                check: checkId,
                reason: typeof obj.reason === 'string' ? obj.reason : undefined,
            });
        }
        else {
            throw new Error('Invalid entry in .prelaunchrc.json "ignoreChecks".');
        }
    }
    return result;
}
function validateIgnorePaths(value) {
    if (value === undefined)
        return [];
    if (!Array.isArray(value) || !value.every((p) => typeof p === 'string')) {
        throw new Error('Invalid .prelaunchrc.json option "ignorePaths": expected an array of strings.');
    }
    return value;
}
function parseConfigObject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('Invalid .prelaunchrc.json: root must be a JSON object.');
    }
    const obj = raw;
    return {
        maxImageSizeKb: validateNumber(obj.maxImageSizeKb, 'maxImageSizeKb', exports.DEFAULT_CONFIG.maxImageSizeKb),
        lcpThresholdMs: validateNumber(obj.lcpThresholdMs, 'lcpThresholdMs', exports.DEFAULT_CONFIG.lcpThresholdMs),
        clsThreshold: validateNumber(obj.clsThreshold, 'clsThreshold', exports.DEFAULT_CONFIG.clsThreshold),
        inpThresholdMs: validateNumber(obj.inpThresholdMs, 'inpThresholdMs', exports.DEFAULT_CONFIG.inpThresholdMs),
        ttfbThresholdMs: validateNumber(obj.ttfbThresholdMs, 'ttfbThresholdMs', exports.DEFAULT_CONFIG.ttfbThresholdMs),
        tlsMinDaysRemaining: validateNumber(obj.tlsMinDaysRemaining, 'tlsMinDaysRemaining', exports.DEFAULT_CONFIG.tlsMinDaysRemaining),
        maxCrawlPages: validateNumber(obj.maxCrawlPages, 'maxCrawlPages', exports.DEFAULT_CONFIG.maxCrawlPages),
        ignoreChecks: validateIgnoreChecks(obj.ignoreChecks),
        ignorePaths: validateIgnorePaths(obj.ignorePaths),
        runNpmAudit: typeof obj.runNpmAudit === 'boolean' ? obj.runNpmAudit : exports.DEFAULT_CONFIG.runNpmAudit,
    };
}
/**
 * Loads and validates .prelaunchrc.json from an explicit path or auto-discovers it in targetDir.
 */
function loadConfig(targetDir, explicitConfigPath) {
    const candidate = explicitConfigPath
        ? path_1.default.resolve(explicitConfigPath)
        : path_1.default.join(path_1.default.resolve(targetDir), '.prelaunchrc.json');
    if (!fs_1.default.existsSync(candidate)) {
        if (explicitConfigPath) {
            throw new Error(`Configuration file not found: ${candidate}`);
        }
        return { config: { ...exports.DEFAULT_CONFIG } };
    }
    let parsed;
    try {
        parsed = JSON.parse(fs_1.default.readFileSync(candidate, 'utf8'));
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Failed to parse config file ${candidate}: ${msg}`);
    }
    return {
        config: parseConfigObject(parsed),
        configPath: candidate,
    };
}
/**
 * Finds whether a check is waived via config.ignoreChecks, returning the optional reason.
 */
function findIgnoreRule(check, ignoreChecks) {
    for (const entry of ignoreChecks) {
        if (typeof entry === 'number' && entry === check.id) {
            return { ignored: true };
        }
        if (typeof entry === 'string' &&
            (entry.toLowerCase() === check.key.toLowerCase() || entry === String(check.id))) {
            return { ignored: true };
        }
        if (typeof entry === 'object' && entry !== null) {
            const target = entry.check;
            if ((typeof target === 'number' && target === check.id) ||
                (typeof target === 'string' &&
                    (target.toLowerCase() === check.key.toLowerCase() || target === String(check.id)))) {
                return { ignored: true, reason: entry.reason };
            }
        }
    }
    return { ignored: false };
}
/**
 * Applies ignoreChecks rules to an array of CheckResults, marking waived checks as SKIPPED.
 */
function applyIgnoreChecks(checks, ignoreChecks) {
    if (!ignoreChecks || ignoreChecks.length === 0)
        return checks;
    return checks.map((check) => {
        const rule = findIgnoreRule(check, ignoreChecks);
        if (!rule.ignored)
            return check;
        const reason = rule.reason || 'Waived via .prelaunchrc.json ignoreChecks';
        return {
            ...check,
            status: 'SKIPPED',
            skippedReason: reason,
            summary: `Skipped — ${reason}`,
            findings: [],
        };
    });
}
