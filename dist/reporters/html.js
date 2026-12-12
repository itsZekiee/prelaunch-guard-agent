"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatHtmlReport = formatHtmlReport;
const banner_1 = require("../banner");
function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function formatLocation(f) {
    if (f.file && f.line)
        return `${f.file}:${f.line}`;
    if (f.file)
        return f.file;
    if (f.url && f.selector)
        return `${f.url} (${f.selector})`;
    if (f.url)
        return f.url;
    if (f.selector)
        return f.selector;
    return '';
}
function renderCheckRow(check) {
    const num = String(check.id).padStart(2, '0');
    const statusClass = check.status.toLowerCase();
    const designPill = check.affectsDesign
        ? '<span class="pill pill-design">DESIGN APPROVAL</span>'
        : '';
    const sevPill = check.severity
        ? `<span class="pill pill-sev">${escapeHtml(check.severity.toUpperCase())}</span>`
        : '';
    const findingsHtml = check.findings.length > 0 && check.status !== 'PASS' && check.status !== 'SKIPPED'
        ? `<ul class="findings">${check.findings
            .map((f) => {
            const loc = formatLocation(f);
            const locHtml = loc ? `<code>${escapeHtml(loc)}</code> — ` : '';
            const sugHtml = f.suggestion
                ? `<div class="suggestion">Fix: ${escapeHtml(f.suggestion)}</div>`
                : '';
            return `<li>${locHtml}${escapeHtml(f.message)}${sugHtml}</li>`;
        })
            .join('')}</ul>`
        : '';
    return `<article class="check-card" data-status="${statusClass}">
    <div class="check-head">
      <div class="check-title">
        <span class="badge badge-${statusClass}">${escapeHtml(check.status)}</span>
        <strong>#${num} ${escapeHtml(check.title)}</strong>
        <span class="meta-cat">${escapeHtml(check.category)}</span>
      </div>
      <div class="check-pills">${sevPill}${designPill}<span class="pill">${escapeHtml(check.mode)}</span></div>
    </div>
    <p class="check-summary">${escapeHtml(check.summary)}</p>
    ${findingsHtml}
  </article>`;
}
/**
 * Generates a self-contained, minimalist black-and-white HTML audit report
 * branded with the mandatory attribution statement in both header and footer.
 */
function formatHtmlReport(report) {
    const screenshotsHtml = report.screenshots && report.screenshots.length > 0
        ? `<section class="section">
          <h2>Captured Viewport Screenshots</h2>
          <div class="shot-grid">
            ${report.screenshots
            .map((s) => `<figure class="shot-card">
                  <img src="data:${s.mimeType};base64,${s.base64}" alt="${escapeHtml(s.label)}" />
                  <figcaption><strong>${escapeHtml(s.label)}</strong> · ${escapeHtml(s.viewport)} · <code>${escapeHtml(s.url)}</code></figcaption>
                </figure>`)
            .join('')}
          </div>
        </section>`
        : '';
    const baselineHtml = report.baselineDiff
        ? `<section class="section baseline-box">
        <h2>Baseline Diff Summary</h2>
        <p>Compared against <code>${escapeHtml(report.baselineDiff.baselinePath)}</code></p>
        <div class="stat-row">
          <div><strong>${report.baselineDiff.newFailures.length}</strong><span>New Regressions</span></div>
          <div><strong>${report.baselineDiff.fixedItems.length}</strong><span>Fixed</span></div>
          <div><strong>${report.baselineDiff.preExistingFailures.length}</strong><span>Pre-existing Failures</span></div>
        </div>
      </section>`
        : '';
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pre-Launch Audit Report — ${report.score}/100</title>
  <style>
    :root { --bg: #ffffff; --fg: #0a0a0a; --muted: #525252; --border: #e5e5e5; --subtle: #f5f5f5; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif; background: var(--bg); color: var(--fg); line-height: 1.5; }
    .container { max-width: 980px; margin: 0 auto; padding: 32px 20px 64px; }
    header { border-bottom: 2px solid var(--fg); padding-bottom: 20px; margin-bottom: 28px; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; flex-wrap: wrap; }
    .attribution { font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; font-weight: 700; color: var(--fg); margin-bottom: 6px; }
    h1 { margin: 0; font-size: 26px; letter-spacing: -0.02em; }
    .sub { color: var(--muted); font-size: 13px; margin-top: 6px; }
    .score-box { text-align: right; border: 2px solid var(--fg); padding: 12px 18px; min-width: 140px; }
    .score-num { font-size: 36px; font-weight: 800; line-height: 1; }
    .score-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); margin-top: 4px; }
    .stat-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; margin: 20px 0; }
    .stat-row > div { border: 1px solid var(--border); padding: 12px 14px; background: var(--subtle); }
    .stat-row strong { display: block; font-size: 22px; }
    .stat-row span { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; margin: 24px 0 16px; }
    .filter-btn { border: 1px solid var(--fg); background: var(--bg); color: var(--fg); padding: 6px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .filter-btn.active { background: var(--fg); color: var(--bg); }
    .check-card { border: 1px solid var(--border); padding: 14px 16px; margin-bottom: 10px; }
    .check-card.hidden { display: none; }
    .check-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .check-title { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .meta-cat { font-size: 12px; color: var(--muted); }
    .badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; letter-spacing: 0.05em; border: 1px solid var(--fg); }
    .badge-pass { background: var(--bg); color: var(--fg); }
    .badge-fail { background: var(--fg); color: var(--bg); }
    .badge-warn { background: var(--subtle); color: var(--fg); border-style: dashed; }
    .badge-skipped { background: var(--subtle); color: var(--muted); border-color: var(--border); }
    .pill { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; border: 1px solid var(--border); padding: 2px 6px; margin-left: 4px; color: var(--muted); }
    .pill-design { border-color: var(--fg); color: var(--fg); font-weight: 700; }
    .check-summary { margin: 8px 0 0; font-size: 14px; color: var(--muted); }
    .findings { margin: 10px 0 0; padding-left: 18px; font-size: 13px; }
    .findings li { margin-bottom: 6px; }
    .suggestion { color: var(--muted); font-size: 12px; margin-top: 2px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; background: var(--subtle); padding: 1px 4px; }
    .section { margin-top: 32px; }
    .section h2 { font-size: 16px; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
    .shot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 12px; }
    .shot-card { margin: 0; border: 1px solid var(--border); padding: 8px; }
    .shot-card img { width: 100%; height: auto; display: block; border: 1px solid var(--border); }
    .shot-card figcaption { font-size: 12px; color: var(--muted); margin-top: 8px; }
    footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid var(--fg); display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); flex-wrap: wrap; gap: 8px; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <div class="attribution">${escapeHtml(banner_1.ATTRIBUTION_TEXT)}</div>
        <h1>Pre-Launch Web Checker — Audit Report</h1>
        <div class="sub">
          Target: <code>${escapeHtml(report.targetDir)}</code>
          ${report.targetUrl ? ` · URL: <code>${escapeHtml(report.targetUrl)}</code>` : ''}
          · Frameworks: ${escapeHtml(report.frameworks.join(', '))}
          · Generated: ${escapeHtml(report.timestamp)}
        </div>
      </div>
      <div class="score-box">
        <div class="score-num">${report.score}</div>
        <div class="score-label">Launch Score / 100</div>
      </div>
    </header>

    <div class="stat-row">
      <div><strong>${report.summary.passed}</strong><span>Passed</span></div>
      <div><strong>${report.summary.failed}</strong><span>Failed</span></div>
      <div><strong>${report.summary.warnings}</strong><span>Warnings</span></div>
      <div><strong>${report.summary.skipped}</strong><span>Skipped</span></div>
      <div><strong>${report.summary.designImpactingFailures}</strong><span>Design Approval Needed</span></div>
    </div>

    ${baselineHtml}

    <div class="filters" role="group" aria-label="Filter audit checks">
      <button class="filter-btn active" data-filter="all">All (${report.summary.total})</button>
      <button class="filter-btn" data-filter="fail">Failed (${report.summary.failed})</button>
      <button class="filter-btn" data-filter="warn">Warnings (${report.summary.warnings})</button>
      <button class="filter-btn" data-filter="pass">Passed (${report.summary.passed})</button>
      <button class="filter-btn" data-filter="skipped">Skipped (${report.summary.skipped})</button>
    </div>

    <main id="checks-list">
      ${report.checks.map(renderCheckRow).join('\n')}
    </main>

    ${screenshotsHtml}

    <footer>
      <strong>${escapeHtml(banner_1.ATTRIBUTION_TEXT)}</strong>
      <span>${escapeHtml(report.tool)} v${escapeHtml(report.version)}</span>
    </footer>
  </div>

  <script>
    (function () {
      var buttons = document.querySelectorAll('.filter-btn');
      var cards = document.querySelectorAll('.check-card');
      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          buttons.forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          var filter = btn.getAttribute('data-filter');
          cards.forEach(function (card) {
            var status = card.getAttribute('data-status');
            if (filter === 'all' || status === filter) {
              card.classList.remove('hidden');
            } else {
              card.classList.add('hidden');
            }
          });
        });
      });
    })();
  </script>
</body>
</html>`;
}
