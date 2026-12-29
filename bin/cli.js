#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { auditHtml, auditUrl, formatMarkdown } = require('../lib/auditor');

function printHelp() {
  console.log(`
TAVARDT Australia — Consent Mode v2 & Privacy Act 1988 (APPs) Auditor

Usage:
  npx @tavardt-au/consent-mode-v2-framework <url-or-html-file> [options]

Options:
  --json       Structured JSON output
  --markdown   Markdown output ready for Pull Requests / reports
  --strict     Exit with code 1 if score is below 80
  -h, --help   Show this help message

Examples:
  npx @tavardt-au/consent-mode-v2-framework https://ag.tavardt.com/au/
  npx @tavardt-au/consent-mode-v2-framework ./index.html --markdown
`);
}

function printScorecard(report) {
  const barFilled = Math.round(report.score / 5);
  const bar = '#'.repeat(barFilled) + '-'.repeat(20 - barFilled);
  console.log('');
  console.log('==============================================================');
  console.log('  TAVARDT Australia — Consent Mode v2 & Privacy Act 1988 (APPs) Auditor');
  console.log('==============================================================');
  console.log(`  Target:  ${report.url}`);
  console.log(`  Score:   [${bar}] ${report.score}/100 (Grade ${report.grade})`);
  console.log(`  Status:  ${report.compliant ? "COMPLIANT (>= 80)" : "ATTENTION — COMPLIANCE / ADS RISK (< 80)"}`);
  console.log('--------------------------------------------------------------');
  for (const c of report.checks) {
    const badge = c.passed ? '[OK]   ' : '[FAIL] ';
    console.log(`  ${badge} ${c.label} (+${c.points} pts)`);
    console.log(`           ${c.detail}`);
  }
  console.log('--------------------------------------------------------------');
  console.log('  Web validator: https://tools.tavardt.com/au/consent-mode-v2-checker/');
  console.log('==============================================================');
  console.log('');
}

function looksLikeLocalPath(target) {
  return (
    target.startsWith('./') ||
    target.startsWith('../') ||
    target.startsWith('/') ||
    /^[a-zA-Z]:[\\/]/.test(target) ||
    /\.html?$/i.test(target)
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    printHelp();
    process.exit(0);
  }

  const target = args.find((a) => !a.startsWith('-'));
  if (!target) {
    console.error("Error: provide a target URL or local HTML file path.");
    process.exit(1);
  }

  const useJson = args.includes('--json');
  const useMarkdown = args.includes('--markdown');
  const strict = args.includes('--strict');

  let report;
  const localPath = path.resolve(process.cwd(), target);
  if (fs.existsSync(localPath) && fs.statSync(localPath).isFile()) {
    const html = fs.readFileSync(localPath, 'utf8');
    report = auditHtml(html, localPath);
  } else if (!/^https?:\/\//i.test(target) && looksLikeLocalPath(target)) {
    throw new Error("Local HTML file not found: {path}".replace('{path}', localPath));
  } else {
    report = await auditUrl(target);
  }

  if (useJson) {
    console.log(JSON.stringify(report, null, 2));
  } else if (useMarkdown) {
    console.log(formatMarkdown(report));
  } else {
    printScorecard(report);
  }

  if (strict && !report.compliant) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`Audit error: ${err.message}`);
  process.exit(1);
});
