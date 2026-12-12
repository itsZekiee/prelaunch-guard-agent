"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatHtmlReport = exports.formatJsonReport = exports.formatTerminalReport = void 0;
// Backward-compatible re-exports from modular reporters
var terminal_1 = require("./reporters/terminal");
Object.defineProperty(exports, "formatTerminalReport", { enumerable: true, get: function () { return terminal_1.formatTerminalReport; } });
var json_1 = require("./reporters/json");
Object.defineProperty(exports, "formatJsonReport", { enumerable: true, get: function () { return json_1.formatJsonReport; } });
var html_1 = require("./reporters/html");
Object.defineProperty(exports, "formatHtmlReport", { enumerable: true, get: function () { return html_1.formatHtmlReport; } });
