"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatJsonReport = formatJsonReport;
function formatJsonReport(report) {
    return JSON.stringify(report, null, 2);
}
