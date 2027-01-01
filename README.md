<p align="center">
  <a href="https://ag.tavardt.com/au/">
    <img src="https://ag.tavardt.com/assets/img/tavardt-banner.png" alt="TAVARDT" width="1024" />
  </a>
</p>

# Consent Mode v2 & Privacy Act 1988 (APPs) Framework (`@tavardt-au/consent-mode-v2-framework`)

[![CI](https://github.com/TAVARDT-Australia/consent-mode-v2-acsc-framework/actions/workflows/ci.yml/badge.svg)](https://github.com/TAVARDT-Australia/consent-mode-v2-acsc-framework/actions/workflows/ci.yml)
[![TAVARDT Web Validator](https://img.shields.io/badge/TAVARDT-Web%20Validator-1e00ff.svg)](https://tools.tavardt.com/au/consent-mode-v2-checker/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Australian Privacy Act 1988 (Cth), 13 Australian Privacy Principles (APPs), Notifiable Data Breaches (NDB) scheme, OAIC privacy guidance, and ACSC Essential Eight baseline alignment: zero-dependency JavaScript runtime + **`npx` CLI Auditor** + **GitHub Action**.

## Local Regulatory Requirements

" + "
".join(f"* {it}" for it in r['checklist_items']) + "

***

## 1. Audit your site in 5 seconds (CLI)

Zero cloning, zero dependencies:

```bash
npx @tavardt-au/consent-mode-v2-framework https://ag.tavardt.com/au/
```

### Sample terminal output

```text
==============================================================
  TAVARDT: Consent Mode v2 & Privacy Act 1988 (APPs) Auditor
==============================================================
  Target:  https://ag.tavardt.com/au/
  Score:   [####################] 100/100 (Grade A+)
  Status:  COMPLIANT (>= 80)
--------------------------------------------------------------
  [OK]    consent default declaration present (+25 pts)
  [OK]    Execution order before GTM / gtag.js (+20 pts)
  [OK]    All 4 mandatory v2 signals set to "denied" (+25 pts)
  [OK]    ads_data_redaction & url_passthrough enabled (+10 pts)
  [OK]    No third-party pixels firing before consent (+15 pts)
  [OK]    Privacy Act 1988 (APPs) / Privacy notice reference detected (+5 pts)
--------------------------------------------------------------
  Web validator: https://tools.tavardt.com/au/consent-mode-v2-checker/
==============================================================
```

### CLI Options (CI/CD & reporting ready)

* `--markdown`: outputs a clean table ready for Pull Requests, Notion, or client reports.
* `--json`: structured output for automation and monitoring.
* `--strict`: exits with code `1` if score < `80` (fails non-compliant deploys).

***

## 2. GitHub Actions Automation (PR Gate)

Add to `.github/workflows/consent-audit.yml`:

```yaml
name: Consent Mode v2 Audit
on: [push, pull_request]

jobs:
  consent-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: TAVARDT-Australia/consent-mode-v2-acsc-framework@v1
        with:
          target: https://ag.tavardt.com/au/
          strict: 'true'
          format: 'markdown'
```

***

## 3. Runtime Setup in `<head>`

Load `consent-mode-v2.js` strictly **before** Google Tag Manager or `gtag.js`:

```html
<script src="consent-mode-v2.js"></script>
```

### Declarative blocking for third-party pixels (`Meta`, `TikTok`, `Hotjar`, etc.)

Third-party pixels without native Consent Mode support must use `type="text/plain"` and `data-tavardt-consent`:

```html
<script type="text/plain" data-tavardt-consent="marketing">
  fbq('init', 'YOUR_PIXEL_ID');
  fbq('track', 'PageView');
</script>
```

### Browser / npm API (auto-persistence & TypeScript)

```javascript
window.tavardtUpdateConsent({
  marketing: true,
  analytics: true,
  preferences: false
});

const current = window.tavardtGetConsent();
window.tavardtResetConsent();
```

Or via npm / bundler (includes `index.d.ts`):

```bash
npm install @tavardt-au/consent-mode-v2-framework
```

```ts
import TAVARDTConsent from '@tavardt-au/consent-mode-v2-framework';

TAVARDTConsent.updateConsent({ marketing: true, analytics: true, preferences: false });
```

***

## 4. Automated Tests

```bash
npm test
```

***

## 5. Frequently Asked Questions (Australian Legal & Technical FAQ)

### 1. How does this framework align with the Australian Privacy Act 1988 and APPs?

It enforces `denied` defaults before tags execute to support APP 1 and APP 5 (openness and collection notice), restricts unauthorised tracking under APP 3 and APP 6, and pairs with `tavardtResetConsent()` for immediate direct-marketing opt-out under APP 7.

### 2. What is the difference between OAIC and ACSC in this repository?

The OAIC regulates privacy and the 13 Australian Privacy Principles under the Privacy Act 1988, whereas the ACSC publishes cybersecurity guidance such as the Essential Eight. This package handles Consent Mode v2 privacy controls while supporting clean, dependency-free tag governance.

### 3. How should cross-border disclosures (APP 8) be handled for Google and Meta tags?

Under APP 8, overseas disclosures of personal information require notice and safeguards. Keeping `ad_storage` and `ad_user_data` denied by default, enabling `ads_data_redaction`, and gating third-party pixels via `data-tavardt-consent` prevents unconsented overseas telemetry.

### 4. Does Consent Mode v2 automatically block Meta, TikTok, or Hotjar scripts?

No. Non-Google pixels must use `type="text/plain" data-tavardt-consent="marketing"` so the runtime only activates them once the visitor grants marketing authorisation.

### 5. How can Australian teams validate compliance in CI/CD before release?

Run `npx @tavardt-au/consent-mode-v2-framework https://your-site.com.au --strict` or integrate the GitHub Action in Pull Requests to block deploys scoring below 80/100.

***

## Useful Links

* **Free Web Validator (Browser):** https://tools.tavardt.com/au/consent-mode-v2-checker/
* **Corporate Portal:** https://ag.tavardt.com/au/
* **Technical Checklist:** [checklist.md](checklist.md)
* **Technical Contact:** https://ag.tavardt.com/au/contact/

***

## License

Distributed under the MIT License. See [LICENSE](LICENSE).

© 2027 TAVARDT. All rights reserved.
