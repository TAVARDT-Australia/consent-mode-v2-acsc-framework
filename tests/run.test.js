'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const consent = require('../consent-mode-v2');
const { auditHtml, formatMarkdown } = require('../lib/auditor');

test('White-box: buildSignals returns all v2 signals denied by default and handles null safely', () => {
  for (const input of [{}, null, undefined, 'invalid']) {
    const signals = consent.buildSignals(input);
    assert.equal(signals.ad_storage, 'denied');
    assert.equal(signals.ad_user_data, 'denied');
    assert.equal(signals.ad_personalization, 'denied');
    assert.equal(signals.analytics_storage, 'denied');
    assert.equal(signals.functionality_storage, 'granted');
    assert.equal(signals.security_storage, 'granted');
  }
});

test('White-box: buildSignals grants marketing and analytics when authorized', () => {
  const signals = consent.buildSignals({ marketing: true, analytics: true, preferences: true });
  assert.equal(signals.ad_storage, 'granted');
  assert.equal(signals.ad_user_data, 'granted');
  assert.equal(signals.ad_personalization, 'granted');
  assert.equal(signals.analytics_storage, 'granted');
  assert.equal(signals.personalization_storage, 'granted');
});

test('White-box: activateDeferredScripts enforces multi-category authorization and parentNode safety', () => {
  const prevWin = global.window;
  let replaced = 0;
  const makeNode = (cat, withParent) => ({
    getAttribute: (k) => (k === 'data-tavardt-consent' ? cat : null),
    attributes: [{ name: 'type', value: 'text/plain' }, { name: 'data-tavardt-consent', value: cat }],
    textContent: 'window.__ran = true;',
    parentNode: withParent ? { replaceChild: () => { replaced++; } } : null
  });
  global.window = {
    document: {
      querySelectorAll: () => [
        makeNode('marketing', true),
        makeNode('marketing, analytics', true),
        makeNode('marketing', false)
      ],
      createElement: () => ({ setAttribute: () => {} })
    }
  };
  delete require.cache[require.resolve('../consent-mode-v2')];
  const api = require('../consent-mode-v2');
  // Only marketing granted -> multi-category "marketing, analytics" must stay blocked!
  const count = api.activateDeferredScripts({ marketing: true, analytics: false });
  assert.equal(count, 1);
  assert.equal(replaced, 1);
  global.window = prevWin;
});

test('Black-box: auditHtml scores 100/100 (A+) for compliant Consent Mode v2 HTML', () => {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <script>
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('consent', 'default', {
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'denied'
          });
          gtag('set', 'ads_data_redaction', true);
          gtag('set', 'url_passthrough', true);
        </script>
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-XXXX"></script>
      </head>
      <body><a href="/privacy">Privacy Policy</a></body>
    </html>
  `;
  const report = auditHtml(html, 'https://ag.tavardt.com/au/');
  assert.equal(report.score, 100);
  assert.equal(report.grade, 'A+');
  assert.equal(report.compliant, true);
});

test('Black-box: auditHtml detects GTM before consent default and unblocked Meta Pixel', () => {
  const html = `
    <html>
      <head>
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-XXXX"></script>
        <script src="https://connect.facebook.net/en_US/fbevents.js"></script>
        <script>
          gtag('consent', 'default', { ad_storage: 'granted', analytics_storage: 'denied' });
        </script>
      </head>
      <body></body>
    </html>
  `;
  const report = auditHtml(html, 'https://risk.example');
  assert.equal(report.compliant, false);
  assert.ok(report.score < 50);

  const md = formatMarkdown(report);
  assert.match(md, /NEEDS WORK/);
  assert.match(md, /Meta Pixel/);
});

test('Gray-box: HTML comments spoofing consent default must NOT pass', () => {
  const html = `
    <html>
      <head>
        <!-- <script>gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });</script> -->
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-XXXX"></script>
      </head>
      <body></body>
    </html>
  `;
  const report = auditHtml(html, 'https://comment-spoof.example');
  assert.equal(report.compliant, false);
  assert.equal(report.checks.find((c) => c.id === 'consent_default').passed, false);
});

test('Gray-box: properly deferred pixels (type="text/plain" data-tavardt-consent) are NOT flagged as leaks', () => {
  const html = `
    <html>
      <head>
        <script src="consent-mode-v2.js"></script>
        <script type="text/plain" data-tavardt-consent="marketing">
          fbq('init', '123456789');
        </script>
      </head>
      <body><a href="/privacy">Privacy Policy</a></body>
    </html>
  `;
  const report = auditHtml(html, 'https://deferred.example');
  assert.equal(report.score, 100);
  assert.equal(report.checks.find((c) => c.id === 'no_unblocked_pixels').passed, true);
});

test('Gray-box: nested braces in consent default & object-syntax gtag("set", Ellipsis)', () => {
  const html = `
    <html>
      <head>
        <script>
          gtag('consent', 'default', {
            region: ['US', 'EU'],
            nested: { strict: true },
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            analytics_storage: 'denied'
          });
          gtag('set', { ads_data_redaction: true, url_passthrough: true });
        </script>
      </head>
      <body><a href="/privacy">Privacy Policy</a></body>
    </html>
  `;
  const report = auditHtml(html, 'https://nested.example');
  assert.equal(report.score, 100);
  assert.equal(report.compliant, true);
});

test('Gray-box: dynamic variable assignments defaulting to denied are recognized', () => {
  const html = `
    <html>
      <head>
        <script>
          var _a=(_tc&&_tc.analytics)?'granted':'denied',_m=(_tc&&_tc.marketing)?'granted':'denied';
          gtag('consent','default',{'ad_storage':_m,'analytics_storage':_a,'ad_user_data':_m,'ad_personalization':_m,'wait_for_update':500});
        </script>
      </head>
      <body><a href="/privacy">Privacy Policy</a></body>
    </html>
  `;
  const report = auditHtml(html, 'https://dynamic.example');
  assert.equal(report.score, 90);
  assert.equal(report.compliant, true);
});

test('Black-box CLI: fails cleanly on non-existent local HTML path', () => {
  const cliPath = path.resolve(__dirname, '../bin/cli.js');
  assert.throws(() => {
    execFileSync(process.execPath, [cliPath, './does-not-exist-anywhere.html'], { stdio: 'pipe' });
  });
});
