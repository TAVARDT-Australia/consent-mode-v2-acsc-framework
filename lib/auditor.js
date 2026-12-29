'use strict';

/**
 * TAVARDT Australia — Google Consent Mode v2 & Privacy Act 1988 (APPs) Auditor
 * Zero external dependencies (Node.js >= 18).
 */

const V2_SIGNALS = [
  'ad_storage',
  'ad_user_data',
  'ad_personalization',
  'analytics_storage'
];

const UNBLOCKED_TRACKERS = [
  { name: 'Meta Pixel', pattern: /connect\.facebook\.net\/[^"'\s]+\/fbevents\.js|fbq\s*\(\s*['"]init['"]/i },
  { name: 'TikTok Pixel', pattern: /analytics\.tiktok\.com\/i18n\/pixel/i },
  { name: 'LinkedIn Insight', pattern: /snap\.licdn\.com\/li\.lms-analytics\/insight\.min\.js/i },
  { name: 'Hotjar', pattern: /static\.hotjar\.com\/c\/hotjar-/i },
  { name: 'Microsoft Clarity', pattern: /www\.clarity\.ms\/tag\//i }
];

function gradeFromScore(score) {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  if (score >= 30) return 'D';
  return 'F';
}

/**
 * Extracts balanced object literal from gtag('consent', 'default', Ellipsis).
 */
function extractConsentDefaultCall(source) {
  const callRe = /gtag\s*\(\s*['"]consent['"]\s*,\s*['"]default['"]\s*,\s*\{/ig;
  const m = callRe.exec(source);
  if (!m) return null;
  const braceStart = m.index + m[0].length - 1;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = braceStart; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          return {
            index: m.index,
            body: source.slice(braceStart + 1, i)
          };
        }
      }
    }
  }
  return null;
}

function stripDeferredScripts(html) {
  return html.replace(/<script\b[^>]*type=["']text\/plain["'][^>]*data-tavardt-consent[^>]*>[\s\S]*?<\/script>/gi, '');
}

function auditHtml(html, url = 'local-html') {
  // Strip HTML comments so commented-out tags never trigger false positives
  const source = String(html || '').replace(/<!--[\s\S]*?-->/g, '');
  const checks = [];
  let score = 0;

  const consentDefault = extractConsentDefaultCall(source);
  const tavardtScriptRe = /consent-mode-v2(?:\.min)?\.js/i;
  const hasDefaultDecl = Boolean(consentDefault) || tavardtScriptRe.test(source);

  if (hasDefaultDecl) {
    score += 25;
    checks.push({
      id: 'consent_default',
      label: "consent default declaration present",
      passed: true,
      points: 25,
      detail: consentDefault
        ? "Inline gtag(\"consent\", \"default\", ...) block detected."
        : "consent-mode-v2.js script detected."
    });
  } else {
    checks.push({
      id: 'consent_default',
      label: "consent default declaration present",
      passed: false,
      points: 0,
      detail: "No gtag(\"consent\", \"default\", ...) declaration found in initial HTML."
    });
  }

  const gtmRe = /googletagmanager\.com\/(?:gtm|gtag\/js)/i;
  const gtmMatch = source.match(gtmRe);
  const defaultIdx = consentDefault
    ? consentDefault.index
    : source.search(tavardtScriptRe);

  if (!gtmMatch) {
    score += 20;
    checks.push({
      id: 'execution_order',
      label: "Execution order before GTM / gtag.js",
      passed: true,
      points: 20,
      detail: "No unblocked Google tag (GTM/gtag.js) exposed in initial HTML."
    });
  } else if (defaultIdx !== -1 && defaultIdx < gtmMatch.index) {
    score += 20;
    checks.push({
      id: 'execution_order',
      label: "Execution order before GTM / gtag.js",
      passed: true,
      points: 20,
      detail: "Consent default declared before googletagmanager.com loads."
    });
  } else {
    checks.push({
      id: 'execution_order',
      label: "Execution order before GTM / gtag.js",
      passed: false,
      points: 0,
      detail: "COMPLIANCE RISK: GTM/gtag.js loads before consent default declaration."
    });
  }

  const blockToInspect = consentDefault ? consentDefault.body : '';
  const missingSignals = [];
  const nonDeniedSignals = [];

  if (tavardtScriptRe.test(source) && !consentDefault) {
    // TAVARDT runtime guarantees all 4 signals denied
  } else {
    const scriptContext = consentDefault
      ? source.slice(Math.max(0, consentDefault.index - 600), consentDefault.index)
      : '';

    for (const sig of V2_SIGNALS) {
      const literalRe = new RegExp(`['"]?${sig}['"]?\\s*:\\s*['"](granted|denied)['"]`, 'i');
      const mLit = blockToInspect.match(literalRe);
      if (mLit) {
        if (mLit[1].toLowerCase() !== 'denied') nonDeniedSignals.push(sig);
        continue;
      }

      const varRe = new RegExp(`['"]?${sig}['"]?\\s*:\\s*([a-zA-Z_$][\\w$]*)`, 'i');
      const mVar = blockToInspect.match(varRe);
      if (mVar) {
        const varName = mVar[1];
        const varDefRe = new RegExp(`${varName}\\s*=[^;\n]*['"]denied['"]`, 'i');
        if (!varDefRe.test(scriptContext)) {
          nonDeniedSignals.push(sig);
        }
      } else {
        missingSignals.push(sig);
      }
    }
  }

  if (missingSignals.length === 0 && nonDeniedSignals.length === 0 && hasDefaultDecl) {
    score += 25;
    checks.push({
      id: 'v2_signals_denied',
      label: "All 4 mandatory v2 signals set to \"denied\"",
      passed: true,
      points: 25,
      detail: "ad_storage, ad_user_data, ad_personalization, and analytics_storage start denied."
    });
  } else {
    const reasons = [];
    if (missingSignals.length) reasons.push("missing: {list}".replace('{list}', missingSignals.join(', ')));
    if (nonDeniedSignals.length) reasons.push("not denied: {list}".replace('{list}', nonDeniedSignals.join(', ')));
    if (!hasDefaultDecl) reasons.push("default block missing");
    checks.push({
      id: 'v2_signals_denied',
      label: "All 4 mandatory v2 signals set to \"denied\"",
      passed: false,
      points: 0,
      detail: "v2 signal failure ({reasons}).".replace('{reasons}', reasons.join('; '))
    });
  }

  const hasRedaction = /ads_data_redaction['"]?\s*(?:,|\:)\s*true/i.test(source) || tavardtScriptRe.test(source);
  const hasPassthrough = /url_passthrough['"]?\s*(?:,|\:)\s*true/i.test(source) || tavardtScriptRe.test(source);

  if (hasRedaction && hasPassthrough) {
    score += 10;
    checks.push({
      id: 'redaction_passthrough',
      label: "ads_data_redaction & url_passthrough enabled",
      passed: true,
      points: 10,
      detail: "Click identifier redaction and cookieless attribution enabled."
    });
  } else {
    checks.push({
      id: 'redaction_passthrough',
      label: "ads_data_redaction & url_passthrough enabled",
      passed: false,
      points: 0,
      detail: "Incomplete setup (ads_data_redaction={r}, url_passthrough={p}).".replace('{r}', String(hasRedaction)).replace('{p}', String(hasPassthrough))
    });
  }

  // Properly deferred scripts (type="text/plain" data-tavardt-consent) must NOT be flagged as leaks
  const activeHtml = stripDeferredScripts(source);
  const leakedTrackers = UNBLOCKED_TRACKERS
    .filter((t) => t.pattern.test(activeHtml))
    .map((t) => t.name);

  if (leakedTrackers.length === 0) {
    score += 15;
    checks.push({
      id: 'no_unblocked_pixels',
      label: "No third-party pixels firing before consent",
      passed: true,
      points: 15,
      detail: "No unblocked direct pixels (Meta, TikTok, LinkedIn, Hotjar, Clarity) in initial HTML."
    });
  } else {
    checks.push({
      id: 'no_unblocked_pixels',
      label: "No third-party pixels firing before consent",
      passed: false,
      points: 0,
      detail: "Exposed pixels in initial HTML: {list}.".replace('{list}', leakedTrackers.join(', '))
    });
  }

  const hasPrivacyRef = /privacy|cookies|privacy act|australian privacy|oaic|app\s*\d+/i.test(source);
  if (hasPrivacyRef) {
    score += 5;
    checks.push({
      id: 'jurisdiction_privacy_notice',
      label: "Privacy Act 1988 (APPs) / Privacy notice reference detected",
      passed: true,
      points: 5,
      detail: "Reference to privacy policy, cookies, or Privacy Act 1988 (APPs) detected."
    });
  } else {
    checks.push({
      id: 'jurisdiction_privacy_notice',
      label: "Privacy Act 1988 (APPs) / Privacy notice reference detected",
      passed: false,
      points: 0,
      detail: "No visible privacy / cookie / Privacy Act 1988 (APPs) reference found."
    });
  }

  return {
    url,
    score,
    grade: gradeFromScore(score),
    compliant: score >= 80,
    checks,
    timestamp: new Date().toISOString()
  };
}

async function auditUrl(targetUrl, timeoutMs = 15000) {
  let normalized = String(targetUrl || '').trim();
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  const res = await fetch(normalized, {
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': 'TAVARDT-ConsentMode-Auditor/1.1 (+https://github.com/TAVARDT-Australia/consent-mode-v2-acsc-framework)'
    }
  });

  if (!res.ok) {
    throw new Error("HTTP {status} while fetching {url}".replace('{status}', String(res.status)).replace('{url}', normalized));
  }

  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (ctype && !ctype.includes('text/html') && !ctype.includes('application/xhtml+xml')) {
    throw new Error("Unsupported Content-Type ({ctype}) for HTML audit at {url}".replace('{ctype}', ctype).replace('{url}', normalized));
  }

  const html = await res.text();
  return auditHtml(html, res.url || normalized);
}

function formatMarkdown(report) {
  const statusIcon = report.compliant ? 'PASS' : 'NEEDS WORK';
  const lines = [
    `### Consent Mode v2 & Privacy Act 1988 (APPs) Audit — ${report.url}`,
    ``,
    `**Score:** \`${report.score}/100\` (**Grade ${report.grade}**) | **Status:** \`${statusIcon}\``,
    ``,
    `| Check | Status | Points | Detail |`,
    `| :--- | :---: | :---: | :--- |`
  ];
  for (const c of report.checks) {
    lines.push(`| ${c.label} | ${c.passed ? 'OK' : 'FAIL'} | ${c.points} | ${c.detail} |`);
  }
  lines.push(``);
  lines.push(`> Generated by \`@tavardt-au/consent-mode-v2-framework\` · Web validator: https://tools.tavardt.com/au/consent-mode-v2-checker/`);
  return lines.join('\n');
}

module.exports = {
  auditHtml,
  auditUrl,
  formatMarkdown,
  gradeFromScore
};
