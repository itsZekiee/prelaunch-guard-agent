"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeBaselineDiff = computeBaselineDiff;
exports.loadAndDiffBaseline = loadAndDiffBaseline;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Compares current checks against a previous baseline report's checks.
 */
function computeBaselineDiff(currentChecks, baselineChecks, baselinePath) {
    const prevByKey = new Map();
    for (const prev of baselineChecks) {
        prevByKey.set(prev.key || String(prev.id), prev);
    }
    const newFailures = [];
    const fixedItems = [];
    const preExistingFailures = [];
    for (const curr of currentChecks) {
        const key = curr.key || String(curr.id);
        const prev = prevByKey.get(key);
        const wasFailed = prev?.status === 'FAIL';
        const isFailed = curr.status === 'FAIL';
        if (isFailed && !wasFailed) {
            newFailures.push(curr);
        }
        else if (isFailed && wasFailed) {
            preExistingFailures.push(curr);
        }
        else if (!isFailed && wasFailed && curr.status === 'PASS') {
            fixedItems.push(curr);
        }
    }
    return {
        baselinePath,
        newFailures,
        fixedItems,
        preExistingFailures,
    };
}
/**
 * Loads a saved JSON report file and computes the BaselineDiff.
 */
function loadAndDiffBaseline(currentChecks, baselineFilePath) {
    const resolved = path_1.default.resolve(baselineFilePath);
    if (!fs_1.default.existsSync(resolved)) {
        throw new Error(`Baseline report not found: ${resolved}`);
    }
    let parsed;
    try {
        const buf = fs_1.default.readFileSync(resolved);
        let rawText;
        if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
            rawText = buf.slice(2).toString('utf16le');
        }
        else if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
            rawText = buf.slice(3).toString('utf8');
        }
        else {
            rawText = buf.toString('utf8');
        }
        parsed = JSON.parse(rawText);
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Failed to parse baseline JSON ${resolved}: ${msg}`);
    }
    if (!Array.isArray(parsed.checks)) {
        throw new Error(`Invalid baseline report ${resolved}: missing "checks" array.`);
    }
    return computeBaselineDiff(currentChecks, parsed.checks, resolved);
}
